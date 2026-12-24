import { formatInTimeZone } from 'date-fns-tz';
import type { AccountProfile, Strategy, Trade } from '../types/journal';
import { calculateAccountMetrics, roundMoney } from './metrics';
import { toDateKeyInTimezone } from './formatters';

export interface BreakdownRow {
  key: string;
  label: string;
  currency?: string;
  trades: number;
  wins: number;
  losses: number;
  breakeven: number;
  winRate: number;
  netPnl: number;
  profitFactor: number | null;
  averageR: number | null;
}

export interface DailyCalendarCell {
  dateKey: string;
  tradeCount: number;
  netPnl: number;
  wins: number;
  losses: number;
}

function summarizeGroup(
  key: string,
  label: string,
  trades: Trade[],
  currency?: string
): BreakdownRow {
  const m = calculateAccountMetrics(trades, 0, []);
  return {
    key,
    label,
    currency,
    trades: m.totalTrades,
    wins: m.winningTrades,
    losses: m.losingTrades,
    breakeven: m.breakevenTrades,
    winRate: m.winRate,
    netPnl: m.netPnl,
    profitFactor: m.profitFactor,
    averageR: m.averageRMultiple,
  };
}

export function buildDimensionBreakdown(
  rawTrades: Trade[],
  getKey: (trade: Trade) => { key: string; label: string }
): BreakdownRow[] {
  const map = new Map<string, { label: string; trades: Trade[] }>();
  for (const t of rawTrades) {
    if (t.deletedAt) continue;
    const { key, label } = getKey(t);
    const bucket = map.get(key) ?? { label, trades: [] };
    bucket.trades.push(t);
    map.set(key, bucket);
  }
  return Array.from(map.entries())
    .map(([key, val]) => summarizeGroup(key, val.label, val.trades))
    .sort((a, b) => b.netPnl - a.netPnl);
}

export function buildAllBreakdowns(
  trades: Trade[],
  strategies: Strategy[],
  accounts: AccountProfile[],
  timezone = 'UTC'
) {
  const strategyMap = new Map(strategies.map((s) => [s.id, s.name]));
  const accountMap = new Map(accounts.map((a) => [a.id, a]));

  return {
    bySymbol: buildDimensionBreakdown(trades, (t) => ({ key: t.symbol, label: t.symbol })),
    byDirection: buildDimensionBreakdown(trades, (t) => ({
      key: t.side,
      label: t.side === 'buy' ? 'Buy' : 'Sell',
    })),
    byWeekday: buildDimensionBreakdown(trades, (t) => {
      const dayName = formatInTimeZone(new Date(t.closedAt), timezone, 'EEEE');
      return { key: dayName, label: dayName };
    }),
    byMonth: buildDimensionBreakdown(trades, (t) => {
      const monthKey = formatInTimeZone(new Date(t.closedAt), timezone, 'yyyy-MM');
      const monthLabel = formatInTimeZone(new Date(t.closedAt), timezone, 'MMM yyyy');
      return { key: monthKey, label: monthLabel };
    }),
    byStrategy: buildDimensionBreakdown(trades, (t) => ({
      key: t.strategyId ?? 'unassigned',
      label: t.strategyId ? (strategyMap.get(t.strategyId) ?? 'Unknown strategy') : 'No strategy',
    })),
    byEmotion: buildDimensionBreakdown(trades, (t) => ({
      key: t.preTradeEmotion ?? 'unrecorded',
      label: t.preTradeEmotion ?? 'Not recorded',
    })),
    bySource: buildDimensionBreakdown(trades, (t) => ({
      key: t.source,
      label: t.source === 'mt5_import' ? 'MT5 Import' : 'Manual Entry',
    })),
    byAccount: accounts.map((acc) => {
      const accTrades = trades.filter((t) => !t.deletedAt && t.accountId === acc.id);
      return summarizeGroup(acc.id, acc.name, accTrades, acc.currency);
    }),
    accountLookup: accountMap,
  };
}

export function buildDailyCalendarMap(
  trades: Trade[],
  timezone = 'UTC'
): Map<string, DailyCalendarCell> {
  const map = new Map<string, DailyCalendarCell>();
  for (const t of trades) {
    if (t.deletedAt) continue;
    const key = toDateKeyInTimezone(t.closedAt, timezone);
    if (!key) continue;
    const current = map.get(key) ?? {
      dateKey: key,
      tradeCount: 0,
      netPnl: 0,
      wins: 0,
      losses: 0,
    };
    current.tradeCount += 1;
    current.netPnl = roundMoney(current.netPnl + t.netPnl);
    if (t.netPnl > 0) current.wins += 1;
    else if (t.netPnl < 0) current.losses += 1;
    map.set(key, current);
  }
  return map;
}

export function buildPeriodPnlBars(
  trades: Trade[],
  timezone = 'UTC',
  granularity: 'daily' | 'monthly' = 'daily'
): Array<{ period: string; label: string; netPnl: number; trades: number }> {
  const fmt = granularity === 'daily' ? 'yyyy-MM-dd' : 'yyyy-MM';
  const displayFmt = granularity === 'daily' ? 'MMM d' : 'MMM yyyy';
  const buckets = new Map<string, { label: string; netPnl: number; trades: number }>();

  for (const t of trades) {
    if (t.deletedAt) continue;
    const dt = new Date(t.closedAt);
    const key = formatInTimeZone(dt, timezone, fmt);
    const label = formatInTimeZone(dt, timezone, displayFmt);
    const prev = buckets.get(key) ?? { label, netPnl: 0, trades: 0 };
    prev.netPnl = roundMoney(prev.netPnl + t.netPnl);
    prev.trades += 1;
    buckets.set(key, prev);
  }

  return Array.from(buckets.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([period, val]) => ({ period, ...val }));
}
