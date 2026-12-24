-- Supabase PostgreSQL Schema (Part 2: Executions, Tags, Attachments, Journal, Transactions, Staging, RLS)

create table if not exists public.trade_executions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  trade_id uuid not null,
  external_deal_id text,
  external_order_id text,
  external_position_id text,
  execution_role text not null check (execution_role in ('entry', 'exit', 'partial_exit', 'other')),
  side text not null check (side in ('buy', 'sell')),
  occurred_at timestamptz not null,
  price numeric(24, 10) not null check (price > 0),
  volume_lots numeric(20, 8) not null check (volume_lots > 0),
  gross_pnl numeric(20, 8) not null default 0,
  commission numeric(20, 8) not null default 0,
  swap numeric(20, 8) not null default 0,
  fees numeric(20, 8) not null default 0,
  source_comment text,
  raw_payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  foreign key (trade_id, user_id) references public.trades(id, user_id) on delete cascade
);

create table if not exists public.tags (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  category text not null check (category in ('setup', 'mistake', 'emotion', 'custom')),
  color_key text not null default 'info',
  created_at timestamptz not null default now(),
  unique (id, user_id)
);

create unique index if not exists idx_tags_user_lower_name on public.tags (user_id, lower(name));

create table if not exists public.trade_tag_links (
  user_id uuid not null references auth.users(id) on delete cascade,
  trade_id uuid not null,
  tag_id uuid not null,
  created_at timestamptz not null default now(),
  primary key (trade_id, tag_id),
  foreign key (trade_id, user_id) references public.trades(id, user_id) on delete cascade,
  foreign key (tag_id, user_id) references public.tags(id, user_id) on delete cascade
);

create table if not exists public.trade_attachments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  trade_id uuid not null,
  storage_path text not null,
  file_name text not null,
  content_type text not null,
  file_size_bytes bigint not null check (file_size_bytes > 0),
  attachment_kind text not null check (attachment_kind in ('before', 'after', 'chart', 'other')),
  created_at timestamptz not null default now(),
  foreign key (trade_id, user_id) references public.trades(id, user_id) on delete cascade
);

create table if not exists public.journal_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  account_id uuid,
  entry_date date not null,
  mood text,
  discipline_score smallint check (discipline_score is null or (discipline_score between 1 and 5)),
  content text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (account_id, user_id) references public.account_profiles(id, user_id) on delete set null
);

create table if not exists public.account_transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  account_id uuid not null,
  import_batch_id uuid,
  transaction_type text not null check (transaction_type in ('deposit', 'withdrawal', 'credit', 'fee', 'adjustment', 'other')),
  occurred_at timestamptz not null,
  amount numeric(20, 8) not null,
  currency char(3) not null check (currency ~ '^[A-Z]{3}$'),
  external_reference text,
  description text,
  raw_payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  foreign key (account_id, user_id) references public.account_profiles(id, user_id) on delete cascade,
  foreign key (import_batch_id, user_id) references public.import_batches(id, user_id) on delete set null
);

create table if not exists public.import_staging_rows (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  import_batch_id uuid not null,
  row_number integer not null,
  record_type text not null check (record_type in ('deal', 'order', 'position', 'balance_event', 'unknown')),
  raw_data jsonb not null default '{}'::jsonb,
  normalized_data jsonb not null default '{}'::jsonb,
  row_status text not null check (row_status in ('valid', 'duplicate', 'warning', 'invalid', 'ignored')),
  duplicate_fingerprint text,
  warnings jsonb not null default '[]'::jsonb,
  errors jsonb not null default '[]'::jsonb,
  linked_trade_id uuid,
  created_at timestamptz not null default now(),
  foreign key (import_batch_id, user_id) references public.import_batches(id, user_id) on delete cascade
);

create index if not exists idx_accounts_user_status on public.account_profiles (user_id, status, created_at);
create index if not exists idx_trades_user_account_closed on public.trades (user_id, account_id, closed_at desc);
create index if not exists idx_trades_user_symbol_closed on public.trades (user_id, symbol, closed_at desc);
create index if not exists idx_trades_user_strategy_closed on public.trades (user_id, strategy_id, closed_at desc);
create index if not exists idx_trades_user_source_closed on public.trades (user_id, source, closed_at desc);
create index if not exists idx_exec_trade_occurred on public.trade_executions (trade_id, occurred_at);
create index if not exists idx_exec_user_deal on public.trade_executions (user_id, external_deal_id) where external_deal_id is not null;
create index if not exists idx_tx_user_account_occurred on public.account_transactions (user_id, account_id, occurred_at);
create index if not exists idx_batches_user_account_created on public.import_batches (user_id, account_id, created_at desc);
create index if not exists idx_staging_batch_row on public.import_staging_rows (import_batch_id, row_number);
create index if not exists idx_tag_links_trade on public.trade_tag_links (trade_id);
create index if not exists idx_tag_links_tag on public.trade_tag_links (tag_id);

alter table public.user_profiles enable row level security;
alter table public.user_preferences enable row level security;
alter table public.account_profiles enable row level security;
alter table public.strategies enable row level security;
alter table public.trades enable row level security;
alter table public.trade_executions enable row level security;
alter table public.tags enable row level security;
alter table public.trade_tag_links enable row level security;
alter table public.trade_attachments enable row level security;
alter table public.journal_entries enable row level security;
alter table public.account_transactions enable row level security;
alter table public.import_batches enable row level security;
alter table public.import_staging_rows enable row level security;

drop policy if exists "user_profiles owner" on public.user_profiles;
create policy "user_profiles owner" on public.user_profiles for all to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));
drop policy if exists "user_preferences owner" on public.user_preferences;
create policy "user_preferences owner" on public.user_preferences for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
drop policy if exists "account_profiles owner" on public.account_profiles;
create policy "account_profiles owner" on public.account_profiles for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
drop policy if exists "strategies owner" on public.strategies;
create policy "strategies owner" on public.strategies for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
drop policy if exists "trades owner" on public.trades;
create policy "trades owner" on public.trades for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
drop policy if exists "trade_executions owner" on public.trade_executions;
create policy "trade_executions owner" on public.trade_executions for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
drop policy if exists "tags owner" on public.tags;
create policy "tags owner" on public.tags for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
drop policy if exists "trade_tag_links owner" on public.trade_tag_links;
create policy "trade_tag_links owner" on public.trade_tag_links for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
drop policy if exists "trade_attachments owner" on public.trade_attachments;
create policy "trade_attachments owner" on public.trade_attachments for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
drop policy if exists "journal_entries owner" on public.journal_entries;
create policy "journal_entries owner" on public.journal_entries for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
drop policy if exists "account_transactions owner" on public.account_transactions;
create policy "account_transactions owner" on public.account_transactions for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
drop policy if exists "import_batches owner" on public.import_batches;
create policy "import_batches owner" on public.import_batches for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
drop policy if exists "import_staging_rows owner" on public.import_staging_rows;
create policy "import_staging_rows owner" on public.import_staging_rows for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

insert into storage.buckets (id, name, public)
values ('mt5-imports', 'mt5-imports', false), ('trade-attachments', 'trade-attachments', false)
on conflict (id) do nothing;
