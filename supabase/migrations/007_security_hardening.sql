-- Supabase PostgreSQL Migration (Part 7: Security Hardening)
-- 1. Lock search_path on is_axivon_admin() to prevent search_path hijacking
create or replace function public.is_axivon_admin()
returns boolean
language sql
stable
set search_path = ''
as $$
  select lower(coalesce(auth.jwt() ->> 'email', '')) = 'admin@axivon.cfd';
$$;

-- 2. Prevent non-admin users from escalating privileges or unsuspending themselves
--    by modifying protected columns (is_suspended, email) on user_profiles.
create or replace function public.prevent_non_admin_profile_escalation()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_axivon_admin() then
    if new.is_suspended is distinct from old.is_suspended then
      raise exception 'Unauthorized: cannot modify suspension status.';
    end if;
    if new.email is distinct from old.email then
      raise exception 'Unauthorized: cannot modify verified account email.';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_prevent_non_admin_profile_escalation on public.user_profiles;
create trigger trg_prevent_non_admin_profile_escalation
  before update on public.user_profiles
  for each row
  execute function public.prevent_non_admin_profile_escalation();

-- 3. Ensure RLS is enabled on all workspace tables (idempotent verification)
alter table if exists public.user_profiles enable row level security;
alter table if exists public.user_preferences enable row level security;
alter table if exists public.account_profiles enable row level security;
alter table if exists public.strategies enable row level security;
alter table if exists public.tags enable row level security;
alter table if exists public.trades enable row level security;
alter table if exists public.trade_executions enable row level security;
alter table if exists public.trade_tag_links enable row level security;
alter table if exists public.trade_attachments enable row level security;
alter table if exists public.journal_entries enable row level security;
alter table if exists public.account_transactions enable row level security;
alter table if exists public.import_batches enable row level security;
alter table if exists public.import_staging_rows enable row level security;
