-- Supabase PostgreSQL Migration (Part 4: Admin-only RLS policies & user profile metadata)

-- 1. Add email & suspension flag on user_profiles so admin can identify & manage users
alter table public.user_profiles
  add column if not exists email text,
  add column if not exists is_suspended boolean not null default false;

-- 2. Admin check helper using verified JWT email claim (not user_metadata)
create or replace function public.is_axivon_admin()
returns boolean
language sql
stable
as $$
  select lower(coalesce(auth.jwt() ->> 'email', '')) = 'admin@axivon.cfd';
$$;

-- 3. Admin-only policies across user & workspace tables
drop policy if exists "admin user_profiles all" on public.user_profiles;
create policy "admin user_profiles all"
  on public.user_profiles for all to authenticated
  using (public.is_axivon_admin())
  with check (public.is_axivon_admin());

drop policy if exists "admin user_preferences all" on public.user_preferences;
create policy "admin user_preferences all"
  on public.user_preferences for all to authenticated
  using (public.is_axivon_admin())
  with check (public.is_axivon_admin());

drop policy if exists "admin account_profiles all" on public.account_profiles;
create policy "admin account_profiles all"
  on public.account_profiles for all to authenticated
  using (public.is_axivon_admin())
  with check (public.is_axivon_admin());

drop policy if exists "admin trades all" on public.trades;
create policy "admin trades all"
  on public.trades for all to authenticated
  using (public.is_axivon_admin())
  with check (public.is_axivon_admin());

drop policy if exists "admin strategies all" on public.strategies;
create policy "admin strategies all"
  on public.strategies for all to authenticated
  using (public.is_axivon_admin())
  with check (public.is_axivon_admin());

drop policy if exists "admin tags all" on public.tags;
create policy "admin tags all"
  on public.tags for all to authenticated
  using (public.is_axivon_admin())
  with check (public.is_axivon_admin());

drop policy if exists "admin journal_entries all" on public.journal_entries;
create policy "admin journal_entries all"
  on public.journal_entries for all to authenticated
  using (public.is_axivon_admin())
  with check (public.is_axivon_admin());

drop policy if exists "admin account_transactions all" on public.account_transactions;
create policy "admin account_transactions all"
  on public.account_transactions for all to authenticated
  using (public.is_axivon_admin())
  with check (public.is_axivon_admin());

drop policy if exists "admin import_batches all" on public.import_batches;
create policy "admin import_batches all"
  on public.import_batches for all to authenticated
  using (public.is_axivon_admin())
  with check (public.is_axivon_admin());
