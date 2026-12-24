-- Supabase PostgreSQL Migration (Part 3: Missing sync columns & Storage bucket RLS policies)

-- 1. Add session_label to trades to match client Trade model
alter table public.trades
  add column if not exists session_label text;

-- 2. Add reported/parsed PnL summary columns and CSV metadata to import_batches
alter table public.import_batches
  add column if not exists reported_closed_pnl numeric(20, 8),
  add column if not exists parsed_closed_pnl numeric(20, 8) not null default 0;

-- 3. Ensure storage buckets exist (private)
insert into storage.buckets (id, name, public)
values ('mt5-imports', 'mt5-imports', false), ('trade-attachments', 'trade-attachments', false)
on conflict (id) do nothing;

-- 4. Storage RLS policies: users can only read/write/delete objects inside their own <user_id>/ prefix
do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'storage' and tablename = 'objects' and policyname = 'trade_attachments_owner_select'
  ) then
    create policy "trade_attachments_owner_select"
      on storage.objects for select to authenticated
      using (bucket_id = 'trade-attachments' and (storage.foldername(name))[1] = (select auth.uid())::text);
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'storage' and tablename = 'objects' and policyname = 'trade_attachments_owner_insert'
  ) then
    create policy "trade_attachments_owner_insert"
      on storage.objects for insert to authenticated
      with check (bucket_id = 'trade-attachments' and (storage.foldername(name))[1] = (select auth.uid())::text);
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'storage' and tablename = 'objects' and policyname = 'trade_attachments_owner_update'
  ) then
    create policy "trade_attachments_owner_update"
      on storage.objects for update to authenticated
      using (bucket_id = 'trade-attachments' and (storage.foldername(name))[1] = (select auth.uid())::text)
      with check (bucket_id = 'trade-attachments' and (storage.foldername(name))[1] = (select auth.uid())::text);
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'storage' and tablename = 'objects' and policyname = 'trade_attachments_owner_delete'
  ) then
    create policy "trade_attachments_owner_delete"
      on storage.objects for delete to authenticated
      using (bucket_id = 'trade-attachments' and (storage.foldername(name))[1] = (select auth.uid())::text);
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'storage' and tablename = 'objects' and policyname = 'mt5_imports_owner_select'
  ) then
    create policy "mt5_imports_owner_select"
      on storage.objects for select to authenticated
      using (bucket_id = 'mt5-imports' and (storage.foldername(name))[1] = (select auth.uid())::text);
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'storage' and tablename = 'objects' and policyname = 'mt5_imports_owner_insert'
  ) then
    create policy "mt5_imports_owner_insert"
      on storage.objects for insert to authenticated
      with check (bucket_id = 'mt5-imports' and (storage.foldername(name))[1] = (select auth.uid())::text);
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'storage' and tablename = 'objects' and policyname = 'mt5_imports_owner_delete'
  ) then
    create policy "mt5_imports_owner_delete"
      on storage.objects for delete to authenticated
      using (bucket_id = 'mt5-imports' and (storage.foldername(name))[1] = (select auth.uid())::text);
  end if;
end $$;
