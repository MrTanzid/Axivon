-- Prop firm target and drawdown limits on account_profiles
alter table public.account_profiles
  add column if not exists profit_target numeric(20, 8) check (profit_target is null or profit_target > 0),
  add column if not exists daily_drawdown numeric(20, 8) check (daily_drawdown is null or daily_drawdown > 0),
  add column if not exists max_drawdown numeric(20, 8) check (max_drawdown is null or max_drawdown > 0);
