-- Supabase PostgreSQL Migration (Part 6: AI Screenshot Import Source Type)

do $$
declare
  rec record;
begin
  for rec in
    select c.conname
    from pg_constraint c
    where c.conrelid = 'public.import_batches'::regclass
      and c.contype = 'c'
      and pg_get_constraintdef(c.oid) ilike '%source_type%'
  loop
    execute format('alter table public.import_batches drop constraint if exists %I', rec.conname);
  end loop;

  alter table public.import_batches
    add constraint import_batches_source_type_check
    check (source_type in ('mt5_html', 'csv', 'mt5_screenshot'));
end $$;
