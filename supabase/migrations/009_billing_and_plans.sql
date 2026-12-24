-- Subscription plans on user_profiles and PassimPay billing_orders table

alter table public.user_profiles
  add column if not exists plan text not null default 'free' check (plan in ('free', 'pro')),
  add column if not exists plan_interval text check (plan_interval is null or plan_interval in ('monthly', 'yearly')),
  add column if not exists plan_expires_at timestamptz;

create table if not exists public.billing_orders (
  id uuid primary key default gen_random_uuid(),
  order_id text not null unique,
  user_id uuid references auth.users(id) on delete cascade,
  buyer_email text,
  plan text not null check (plan in ('pro')),
  billing_interval text not null check (billing_interval in ('monthly', 'yearly')),
  amount_usd numeric(12, 2) not null check (amount_usd > 0),
  status text not null default 'pending' check (status in ('pending', 'paid', 'failed', 'expired')),
  passimpay_payment_id text,
  payment_url text,
  raw_payload jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.billing_orders
  add column if not exists buyer_email text,
  alter column user_id drop not null;

create index if not exists idx_billing_orders_user_id on public.billing_orders(user_id);
create index if not exists idx_billing_orders_buyer_email on public.billing_orders(buyer_email);
create index if not exists idx_billing_orders_order_id on public.billing_orders(order_id);

alter table public.billing_orders enable row level security;

drop policy if exists "Users can view own billing orders" on public.billing_orders;
create policy "Users can view own billing orders"
  on public.billing_orders
  for select
  using (auth.uid() = user_id);
