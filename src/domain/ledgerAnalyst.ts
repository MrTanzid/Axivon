import { formatInTimeZone } from 'date-fns-tz';
import type { SummaryMetrics } from './metrics';
import { roundMoney } from './metrics';
import { formatMoney } from './formatters';
import type { NumberFormatOption, Trade } from '../types/journal';
import type { LedgerInsight, PeriodComparison } from './analyticsInsights';

export interface HeatmapDayBucket {
  day: string;
  short: string;
  trades: number;
  wins: number;
  netPnl: number;
}

export function buildHeatmapDays(trades: Trade[], timezone = 'UTC'): HeatmapDayBucket[] {
  const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
  const map = new Map<string, HeatmapDayBucket>();
  for (const d of days) {
    map.set(d, { day: d, short: d.slice(0, 3), trades: 0, wins: 0, netPnl: 0 });
  }
  for (const t of trades) {
    if (t.deletedAt) continue;
    const dayName = formatInTimeZone(new Date(t.closedAt), timezone, 'EEEE');
    const row = map.get(dayName);
    if (!row) continue;
    row.trades += 1;
    if (t.netPnl > 0) row.wins += 1;
    row.netPnl = roundMoney(row.netPnl + t.netPnl);
  }
  return Array.from(map.values());
}

export function answerLedgerQuestion(
  question: string,
  metrics: SummaryMetrics,
  comparison: PeriodComparison,
  insights: LedgerInsight[],
  currency: string,
  mixedCurrencies: boolean,
  numFmt: NumberFormatOption = 'en-US'
): string {
  if (metrics.totalTrades === 0) {
    return 'No closed trades in this scope yet.';
  }

  const q = question.toLowerCase();
  const moneyStr = (v: number, signed = false) =>
    mixedCurrencies ? 'separated by currency' : formatMoney(v, currency, numFmt, signed);
  const tradeNoun = metrics.totalTrades === 1 ? 'trade' : 'trades';

  if (q.includes('change') || q.includes('why') || q.includes('compare') || q.includes('trend')) {
    if (comparison.previousMetrics.totalTrades === 0) {
      return `${metrics.totalTrades} closed ${tradeNoun} (${metrics.winRate.toFixed(0)}% win rate) in ${comparison.rangeLabel.toLowerCase()}; no prior window data yet.`;
    }
    return `Net P&L ${comparison.netPnlDelta >= 0 ? 'up' : 'down'} ${moneyStr(comparison.netPnlDelta, true)} and Win Rate ${comparison.winRateDeltaPts >= 0 ? '+' : ''}${comparison.winRateDeltaPts} pts vs ${comparison.prevLabel}.`;
  }

  if (q.includes('attention') || q.includes('risk') || q.includes('problem') || q.includes('next') || q.includes('do')) {
    const warn = insights.find((i) => i.kind === 'warning') ?? insights[0];
    if (warn) return `${warn.title}. Recommended action: ${warn.recommendation}`;
    return `Drawdown ${metrics.realizedDrawdownPercent}% from peak. Log planned risk to track R-multiples.`;
  }

  if (q.includes('fee') || q.includes('cost') || q.includes('commission') || q.includes('swap')) {
    const drag = roundMoney(metrics.grossPnl - metrics.netPnl);
    return `Costs: ${moneyStr(-drag)} (Gross ${moneyStr(metrics.grossPnl, true)} vs Net ${moneyStr(metrics.netPnl, true)}).`;
  }

  return `${metrics.totalTrades} ${tradeNoun} · ${metrics.winRate.toFixed(0)}% win · PF ${metrics.profitFactor !== null ? metrics.profitFactor.toFixed(2) : 'N/A'} · Net ${moneyStr(metrics.netPnl, true)}.`;
}
