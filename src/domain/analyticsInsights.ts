import type { BreakdownRow } from './breakdowns';
import { calculateAccountMetrics, roundMoney, type SummaryMetrics } from './metrics';
import { formatMoney } from './formatters';
import type { NumberFormatOption, Trade } from '../types/journal';

export type ComparisonRangeKey = '7d' | '30d' | '90d' | '1y' | 'all';

export interface PeriodComparison {
  rangeKey: ComparisonRangeKey;
  rangeLabel: string;
  prevLabel: string;
  currentMetrics: SummaryMetrics;
  previousMetrics: SummaryMetrics;
  netPnlDelta: number;
  netPnlPctChange: number | null;
  winRateDeltaPts: number;
  profitFactorDelta: number | null;
  tradeCountDelta: number;
  status: 'improving' | 'declining' | 'flat';
}

export interface LedgerInsight {
  id: string;
  kind: 'positive' | 'warning' | 'action';
  title: string;
  detail: string;
  recommendation: string;
  linkTo?: string;
  linkLabel?: string;
}

export interface DisciplineBreakdown {
  score: number;
  label: string;
  factors: Array<{ name: string; points: number; maxPoints: number; note: string }>;
}

const RANGE_DAYS: Record<Exclude<ComparisonRangeKey, 'all'>, number> = {
  '7d': 7,
  '30d': 30,
  '90d': 90,
  '1y': 365,
};

const RANGE_TITLES: Record<ComparisonRangeKey, { cur: string; prev: string }> = {
  '7d': { cur: 'Last 7 days', prev: 'prior 7 days' },
  '30d': { cur: 'Last 30 days', prev: 'prior 30 days' },
  '90d': { cur: 'Last 90 days', prev: 'prior 90 days' },
  '1y': { cur: 'Last 12 months', prev: 'prior 12 months' },
  all: { cur: 'All closed trades', prev: 'first half of history' },
};

export function filterTradesByComparisonRange(
  rawTrades: Trade[],
  rangeKey: ComparisonRangeKey,
  nowMs = Date.now()
): { current: Trade[]; previous: Trade[] } {
  const trades = rawTrades
    .filter((t) => !t.deletedAt)
    .toSorted((a, b) => new Date(a.closedAt).getTime() - new Date(b.closedAt).getTime());

  if (rangeKey === 'all') {
    const mid = Math.floor(trades.length / 2);
    return { current: trades, previous: trades.slice(0, mid) };
  }

  const windowMs = RANGE_DAYS[rangeKey] * 24 * 60 * 60 * 1000;
  const curStart = nowMs - windowMs;
  const prevStart = curStart - windowMs;

  return {
    current: trades.filter((t) => {
      const ts = new Date(t.closedAt).getTime();
      return ts >= curStart && ts <= nowMs;
    }),
    previous: trades.filter((t) => {
      const ts = new Date(t.closedAt).getTime();
      return ts >= prevStart && ts < curStart;
    }),
  };
}

export function buildPeriodComparison(
  rawTrades: Trade[],
  rangeKey: ComparisonRangeKey,
  startingBalance = 0,
  nowMs = Date.now()
): PeriodComparison {
  const { current, previous } = filterTradesByComparisonRange(rawTrades, rangeKey, nowMs);
  const currentMetrics = calculateAccountMetrics(current, startingBalance, []);
  const previousMetrics = calculateAccountMetrics(previous, startingBalance, []);

  const netPnlDelta = roundMoney(currentMetrics.netPnl - previousMetrics.netPnl);
  const prevAbs = Math.abs(previousMetrics.netPnl);
  const netPnlPctChange =
    previousMetrics.totalTrades > 0 && prevAbs > 0.01
      ? Number((((currentMetrics.netPnl - previousMetrics.netPnl) / prevAbs) * 100).toFixed(1))
      : null;

  const winRateDeltaPts = Number((currentMetrics.winRate - previousMetrics.winRate).toFixed(1));
  const profitFactorDelta =
    currentMetrics.profitFactor !== null && previousMetrics.profitFactor !== null
      ? Number((currentMetrics.profitFactor - previousMetrics.profitFactor).toFixed(2))
      : null;

  const status =
    netPnlDelta > 0.01 || winRateDeltaPts > 1
      ? 'improving'
      : netPnlDelta < -0.01 || winRateDeltaPts < -1
        ? 'declining'
        : 'flat';

  return {
    rangeKey,
    rangeLabel: RANGE_TITLES[rangeKey].cur,
    prevLabel: RANGE_TITLES[rangeKey].prev,
    currentMetrics,
    previousMetrics,
    netPnlDelta,
    netPnlPctChange,
    winRateDeltaPts,
    profitFactorDelta,
    tradeCountDelta: currentMetrics.totalTrades - previousMetrics.totalTrades,
    status,
  };
}

export function calculateDisciplineScore(metrics: SummaryMetrics, trades: Trade[]): DisciplineBreakdown {
  const active = trades.filter((t) => !t.deletedAt);
  if (active.length === 0) {
    return { score: 0, label: 'No data', factors: [] };
  }

  const pfPoints =
    metrics.profitFactor === null
      ? 15
      : Math.min(30, Math.round(Math.min(metrics.profitFactor, 2.5) * 12));

  const ddPoints =
    metrics.realizedDrawdownPercent <= 2
      ? 25
      : metrics.realizedDrawdownPercent <= 5
        ? 20
        : metrics.realizedDrawdownPercent <= 10
          ? 12
          : 5;

  const rCoverage = metrics.eligibleRCount / active.length;
  const riskLogPoints = Math.round(rCoverage * 25);

  const strategyAssigned = active.filter((t) => Boolean(t.strategyId)).length / active.length;
  const playbookPoints = Math.round(strategyAssigned * 20);

  const score = Math.min(100, pfPoints + ddPoints + riskLogPoints + playbookPoints);
  const label = score >= 80 ? 'Strong' : score >= 60 ? 'Steady' : score >= 40 ? 'Developing' : 'Needs focus';

  return {
    score,
    label,
    factors: [
      { name: 'Profit factor', points: pfPoints, maxPoints: 30, note: metrics.profitFactor ? `${metrics.profitFactor.toFixed(2)} PF` : 'No losses recorded' },
      { name: 'Drawdown control', points: ddPoints, maxPoints: 25, note: `${metrics.realizedDrawdownPercent}% from peak` },
      { name: 'Risk logging', points: riskLogPoints, maxPoints: 25, note: `${Math.round(rCoverage * 100)}% with planned risk` },
      { name: 'Playbook tagging', points: playbookPoints, maxPoints: 20, note: `${Math.round(strategyAssigned * 100)}% linked to strategy` },
    ],
  };
}

export function generateLedgerInsights(
  metrics: SummaryMetrics,
  breakdowns: {
    bySymbol: BreakdownRow[];
    byWeekday: BreakdownRow[];
    byStrategy: BreakdownRow[];
    byEmotion: BreakdownRow[];
  },
  comparison: PeriodComparison,
  currency: string,
  numFmt: NumberFormatOption = 'en-US'
): LedgerInsight[] {
  const insights: LedgerInsight[] = [];

  if (metrics.totalTrades === 0) return insights;

  const sortedSymbols = breakdowns.bySymbol.toSorted((a, b) => b.netPnl - a.netPnl);
  const bestSym = sortedSymbols[0];
  const worstSym = sortedSymbols[sortedSymbols.length - 1];

  if (bestSym && bestSym.netPnl > 0) {
    insights.push({
      id: 'top-symbol',
      kind: 'positive',
      title: `${bestSym.label} leads (${formatMoney(bestSym.netPnl, currency, numFmt, true)})`,
      detail: `${bestSym.trades} ${bestSym.trades === 1 ? 'trade' : 'trades'} · ${bestSym.winRate.toFixed(0)}% win rate.`,
      recommendation: 'Inspect highest-R entries.',
      linkTo: `/app/trades?symbol=${encodeURIComponent(bestSym.label)}`,
      linkLabel: `View ${bestSym.label}`,
    });
  }

  if (worstSym && worstSym.netPnl < 0 && worstSym.key !== bestSym?.key) {
    insights.push({
      id: 'worst-symbol',
      kind: 'warning',
      title: `${worstSym.label} drags (${formatMoney(worstSym.netPnl, currency, numFmt, true)})`,
      detail: `${worstSym.trades} ${worstSym.trades === 1 ? 'trade' : 'trades'} · ${worstSym.winRate.toFixed(0)}% win rate.`,
      recommendation: 'Review losing exits and stops.',
      linkTo: `/app/trades?symbol=${encodeURIComponent(worstSym.label)}`,
      linkLabel: `Review ${worstSym.label}`,
    });
  }

  if (metrics.realizedDrawdownPercent >= 5) {
    insights.push({
      id: 'drawdown-alert',
      kind: 'warning',
      title: `${metrics.realizedDrawdownPercent}% drawdown from peak`,
      detail: `${formatMoney(metrics.realizedDrawdown, currency, numFmt)} realized pullback.`,
      recommendation: 'Trim position size until peak recovers.',
      linkTo: '/app/trades',
      linkLabel: 'View trades',
    });
  }

  const feeDrag = roundMoney(metrics.grossPnl - metrics.netPnl);
  if (feeDrag > 0 && metrics.grossProfit > 0 && feeDrag / metrics.grossProfit > 0.12) {
    insights.push({
      id: 'cost-drag',
      kind: 'action',
      title: 'Fees exceed 12% of gross gains',
      detail: `${formatMoney(-feeDrag, currency, numFmt)} total trading costs.`,
      recommendation: 'Trim low-R scalps.',
      linkTo: '/app/dashboard',
      linkLabel: 'Compare costs',
    });
  }

  const unassigned = breakdowns.byStrategy.find((r) => r.key === 'unassigned');
  if (unassigned && unassigned.trades >= Math.max(2, Math.floor(metrics.totalTrades * 0.3))) {
    insights.push({
      id: 'tag-strategies',
      kind: 'action',
      title: `${unassigned.trades} untagged trades`,
      detail: 'Missing strategy labels.',
      recommendation: 'Tag setups for cleaner attribution.',
      linkTo: '/app/strategies',
      linkLabel: 'Tag strategies',
    });
  }

  if (comparison.previousMetrics.totalTrades > 0 && Math.abs(comparison.winRateDeltaPts) >= 5) {
    insights.push({
      id: 'period-shift',
      kind: comparison.winRateDeltaPts > 0 ? 'positive' : 'warning',
      title: `Win rate ${comparison.winRateDeltaPts > 0 ? '+' : ''}${comparison.winRateDeltaPts} pts vs ${comparison.prevLabel}`,
      detail: `${formatMoney(comparison.netPnlDelta, currency, numFmt, true)} delta (${comparison.currentMetrics.totalTrades} trades).`,
      recommendation: comparison.winRateDeltaPts > 0 ? 'Maintain steady sizing.' : 'Audit last 5 losses.',
      linkTo: '/app/journal',
      linkLabel: 'Open journal',
    });
  }

  return insights.slice(0, 4);
}
