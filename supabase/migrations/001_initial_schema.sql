-- Supabase PostgreSQL Schema for Trade Journal Platform (Part 1: Profiles, Accounts, Strategies, Trades)
create extension if not exists "pgcrypto";

create table if not exists public.user_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  timezone text not null default 'UTC',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.account_profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  broker_name text,
  account_type text not null check (account_type in ('personal', 'challenge', 'funded', 'demo', 'other')),
  account_size numeric(20, 8),
  starting_balance numeric(20, 8) not null check (starting_balance >= 0),
  currency char(3) not null check (currency ~ '^[A-Z]{3}$'),
  timezone text not null default 'UTC',
  status text not null default 'active' check (status in ('active', 'archived')),
  color_key text not null default 'emerald',
  icon_key text,
  notes text,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id)
);

create table if not exists public.user_preferences (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users(id) on delete cascade,
  default_account_id uuid,
  theme text not null default 'dark' check (theme in ('dark', 'light', 'system')),
  date_format text not null default 'MMM d, yyyy',
  number_format text not null default 'en-US',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (default_account_id, user_id) references public.account_profiles(id, user_id)
);

create table if not exists public.strategies (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  description text,
  entry_rules text,
  exit_rules text,
  color_key text not null default 'emerald',
  is_archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id)
);

create table if not exists public.import_batches (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  account_id uuid not null,
  source_type text not null check (source_type in ('mt5_html', 'csv')),
  original_file_name text not null,
  storage_path text not null,
  file_checksum text not null,
  parser_name text not null,
  parser_version text not null,
  selected_timezone text not null,
  status text not null check (status in (
    'created', 'file_uploaded', 'queued', 'parsing', 'needs_review',
    'ready_to_commit', 'committing', 'completed', 'failed', 'cancelled'
  )),
  attempt_count integer not null default 0,
  locked_at timestamptz,
  locked_by text,
  total_rows integer not null default 0,
  valid_trade_count integer not null default 0,
  imported_count integer not null default 0,
  duplicate_count integer not null default 0,
  skipped_count integer not null default 0,
  failed_count integer not null default 0,
  error_summary text,
  started_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  unique (id, user_id),
  foreign key (account_id, user_id) references public.account_profiles(id, user_id) on delete cascade
);

create table if not exists public.trades (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  account_id uuid not null,
  strategy_id uuid,
  import_batch_id uuid,
  source text not null check (source in ('manual', 'mt5_import')),
  symbol text not null,
  side text not null check (side in ('buy', 'sell')),
  status text not null default 'closed' check (status in ('closed')),
  opened_at timestamptz not null,
  closed_at timestamptz not null,
  source_timezone text,
  entry_price numeric(24, 10) not null check (entry_price > 0),
  exit_price numeric(24, 10) not null check (exit_price > 0),
  volume_lots numeric(20, 8) not null check (volume_lots > 0),
  stop_loss numeric(24, 10) check (stop_loss is null or stop_loss > 0),
  take_profit numeric(24, 10) check (take_profit is null or take_profit > 0),
  gross_pnl numeric(20, 8) not null,
  commission numeric(20, 8) not null default 0,
  swap numeric(20, 8) not null default 0,
  fees numeric(20, 8) not null default 0,
  net_pnl numeric(20, 8) not null,
  planned_risk_amount numeric(20, 8) check (planned_risk_amount is null or planned_risk_amount > 0),
  r_multiple numeric(20, 8),
  pre_trade_emotion text,
  post_trade_emotion text,
  discipline_score smallint check (discipline_score is null or (discipline_score between 1 and 5)),
  notes text,
  external_position_id text,
  external_trade_ref text,
  edited_after_import boolean not null default false,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (closed_at >= opened_at),
  unique (id, user_id),
  foreign key (account_id, user_id) references public.account_profiles(id, user_id) on delete cascade,
  foreign key (strategy_id, user_id) references public.strategies(id, user_id) on delete set null,
  foreign key (import_batch_id, user_id) references public.import_batches(id, user_id) on delete set null
);
