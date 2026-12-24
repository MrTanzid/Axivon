-- Supabase PostgreSQL Migration (Part 10: Billing & Privilege Escalation Security Hardening)
-- Idempotent migration that closes client-side Pro plan spoofing, hardens billing_orders,
-- verifies admin email confirmation in auth.users, and enforces Free plan limits server-side.

-- 1. Add idempotency / claim audit timestamps to billing_orders
alter table public.billing_orders
  add column if not exists paid_at timestamptz,
  add column if not exists claimed_at timestamptz;

create index if not exists idx_billing_orders_unclaimed_email
  on public.billing_orders(buyer_email)
  where status = 'paid' and user_id is null and claimed_at is null;

-- 2. Tighten admin verification: confirm email is verified in auth.users, not just present in JWT
create or replace function public.is_axivon_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from auth.users u
    where u.id = auth.uid()
      and lower(coalesce(u.email, '')) = 'admin@axivon.cfd'
      and u.email_confirmed_at is not null
  );
$$;

revoke all on function public.is_axivon_admin() from public;
grant execute on function public.is_axivon_admin() to authenticated, service_role;

-- 3. Prevent non-admin / non-service-role clients from modifying protected profile or billing fields
--    (is_suspended, email, plan, plan_interval, plan_expires_at) on INSERT or UPDATE.
create or replace function public.prevent_non_admin_profile_escalation()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  jwt_role text := coalesce(auth.jwt() ->> 'role', '');
begin
  -- Allow server-side service_role (PassimPay webhook / claim-purchase) and direct DB owners
  if jwt_role = 'service_role' or session_user in ('postgres', 'supabase_admin') or public.is_axivon_admin() then
    return new;
  end if;

  if tg_op = 'INSERT' then
    new.plan := 'free';
    new.plan_interval := null;
    new.plan_expires_at := null;
    new.is_suspended := false;
    return new;
  end if;

  if tg_op = 'UPDATE' then
    if new.is_suspended is distinct from old.is_suspended then
      raise exception 'Unauthorized: cannot modify suspension status.';
    end if;
    if new.email is distinct from old.email then
      raise exception 'Unauthorized: cannot modify verified account email.';
    end if;
    if new.plan is distinct from old.plan
       or new.plan_interval is distinct from old.plan_interval
       or new.plan_expires_at is distinct from old.plan_expires_at then
      raise exception 'Unauthorized: subscription plan can only be updated by verified billing.';
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_prevent_non_admin_profile_escalation on public.user_profiles;
create trigger trg_prevent_non_admin_profile_escalation
  before insert or update on public.user_profiles
  for each row
  execute function public.prevent_non_admin_profile_escalation();

-- 4. Lock down billing_orders: clients may only SELECT their own rows; zero client writes
alter table public.billing_orders enable row level security;

revoke insert, update, delete, truncate on public.billing_orders from anon, authenticated;
grant select on public.billing_orders to authenticated;

drop policy if exists "Users can view own billing orders" on public.billing_orders;
create policy "Users can view own billing orders"
  on public.billing_orders
  for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "admin billing_orders select" on public.billing_orders;
create policy "admin billing_orders select"
  on public.billing_orders
  for select
  to authenticated
  using (public.is_axivon_admin());

-- 5. Enforce the 1 active account profile limit for Free users on the server (database trigger)
create or replace function public.enforce_free_account_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  jwt_role text := coalesce(auth.jwt() ->> 'role', '');
  user_plan text;
  user_plan_expires timestamptz;
  active_count integer;
begin
  if new.status <> 'active' then
    return new;
  end if;

  if jwt_role = 'service_role' or session_user in ('postgres', 'supabase_admin') or public.is_axivon_admin() then
    return new;
  end if;

  select p.plan, p.plan_expires_at
    into user_plan, user_plan_expires
  from public.user_profiles p
  where p.id = new.user_id;

  if user_plan = 'pro' and (user_plan_expires is null or user_plan_expires > now()) then
    return new;
  end if;

  select count(*)
    into active_count
  from public.account_profiles a
  where a.user_id = new.user_id
    and a.status = 'active'
    and a.id is distinct from new.id;

  if active_count >= 1 then
    raise exception 'Free plan allows 1 active account profile. Upgrade to Pro for unlimited accounts.';
  end if;

  return new;
end;
$$;

drop trigger if exists trg_enforce_free_account_limit on public.account_profiles;
create trigger trg_enforce_free_account_limit
  before insert or update of status on public.account_profiles
  for each row
  execute function public.enforce_free_account_limit();
