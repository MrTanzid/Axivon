-- Supabase PostgreSQL Migration (Part 5: Fix delete foreign-key constraints & admin cascade coverage)

-- PostgreSQL evaluates multi-column `ON DELETE SET NULL` by nulling EVERY column in the key,
-- which fails when `user_id` is NOT NULL. Also `user_preferences(default_account_id, user_id)`
-- lacked an ON DELETE action, blocking account deletion whenever a default account was set.
-- Replacing these with single-column `id` FKs using `ON DELETE SET NULL` preserves cascade
-- deletes while allowing parent accounts, strategies, and import batches to be deleted cleanly.

do $$
declare
  rec record;
begin
  -- 1. user_preferences -> account_profiles (default_account_id)
  for rec in
    select c.conname
    from pg_constraint c
    where c.conrelid = 'public.user_preferences'::regclass
      and c.confrelid = 'public.account_profiles'::regclass
      and c.contype = 'f'
  loop
    execute format('alter table public.user_preferences drop constraint if exists %I', rec.conname);
  end loop;

  alter table public.user_preferences
    add constraint user_preferences_default_account_id_fkey
    foreign key (default_account_id) references public.account_profiles(id) on delete set null;

  -- 2. trades -> strategies (strategy_id)
  for rec in
    select c.conname
    from pg_constraint c
    where c.conrelid = 'public.trades'::regclass
      and c.confrelid = 'public.strategies'::regclass
      and c.contype = 'f'
  loop
    execute format('alter table public.trades drop constraint if exists %I', rec.conname);
  end loop;

  alter table public.trades
    add constraint trades_strategy_id_fkey
    foreign key (strategy_id) references public.strategies(id) on delete set null;

  -- 3. trades -> import_batches (import_batch_id)
  for rec in
    select c.conname
    from pg_constraint c
    where c.conrelid = 'public.trades'::regclass
      and c.confrelid = 'public.import_batches'::regclass
      and c.contype = 'f'
  loop
    execute format('alter table public.trades drop constraint if exists %I', rec.conname);
  end loop;

  alter table public.trades
    add constraint trades_import_batch_id_fkey
    foreign key (import_batch_id) references public.import_batches(id) on delete set null;

  -- 4. journal_entries -> account_profiles (account_id)
  for rec in
    select c.conname
    from pg_constraint c
    where c.conrelid = 'public.journal_entries'::regclass
      and c.confrelid = 'public.account_profiles'::regclass
      and c.contype = 'f'
  loop
    execute format('alter table public.journal_entries drop constraint if exists %I', rec.conname);
  end loop;

  alter table public.journal_entries
    add constraint journal_entries_account_id_fkey
    foreign key (account_id) references public.account_profiles(id) on delete set null;

  -- 5. account_transactions -> import_batches (import_batch_id)
  for rec in
    select c.conname
    from pg_constraint c
    where c.conrelid = 'public.account_transactions'::regclass
      and c.confrelid = 'public.import_batches'::regclass
      and c.contype = 'f'
  loop
    execute format('alter table public.account_transactions drop constraint if exists %I', rec.conname);
  end loop;

  alter table public.account_transactions
    add constraint account_transactions_import_batch_id_fkey
    foreign key (import_batch_id) references public.import_batches(id) on delete set null;
end $$;

-- 6. Admin policies for child tables so admin deletes work directly as well as via cascade
drop policy if exists "admin trade_executions all" on public.trade_executions;
create policy "admin trade_executions all"
  on public.trade_executions for all to authenticated
  using (public.is_axivon_admin())
  with check (public.is_axivon_admin());

drop policy if exists "admin trade_tag_links all" on public.trade_tag_links;
create policy "admin trade_tag_links all"
  on public.trade_tag_links for all to authenticated
  using (public.is_axivon_admin())
  with check (public.is_axivon_admin());

drop policy if exists "admin trade_attachments all" on public.trade_attachments;
create policy "admin trade_attachments all"
  on public.trade_attachments for all to authenticated
  using (public.is_axivon_admin())
  with check (public.is_axivon_admin());

drop policy if exists "admin import_staging_rows all" on public.import_staging_rows;
create policy "admin import_staging_rows all"
  on public.import_staging_rows for all to authenticated
  using (public.is_axivon_admin())
  with check (public.is_axivon_admin());
