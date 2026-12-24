import type {
  AccountProfile,
  AccountTransaction,
  Trade,
  TradeOutcome,
} from '../types/journal';
import { toDateKeyInTimezone } from './formatters';

export interface SummaryMetrics {
  totalTrades: number;
  winningTrades: number;
  losingTrades: number;
  breakevenTrades: number;
  winRate: number;
  grossPnl: number;
  netPnl: number;
  grossProfit: number;
  grossLoss: number;
  profitFactor: number | null;
  averageWin: number;
  averageLoss: number;
  expectancy: number;
  largestWin: number;
  largestLoss: number;
  maxConsecutiveWins: number;
  maxConsecutiveLosses: number;
  averageDurationMs: number;
  averageRMultiple: number | null;
  eligibleRCount: number;
  realizedDrawdown: number;
  realizedDrawdownPercent: number;
  currentRealizedBalance: number;
}

export interface BalanceCurvePoint {
  index: number;
  timestamp: string;
  label: string;
  balance: number;
  cumulativePnl: number;
  drawdown: number;
  eventType: 'start' | 'trade' | 'transaction';
  symbol?: string;
}

export interface CurrencySummaryBucket {
  currency: string;
  accountCount: number;
  startingBalance: number;
  currentRealizedBalance: number;
  metrics: SummaryMetrics;
}

export function calculateNetPnl(
  grossPnl: number,
  commission = 0,
  swap = 0,
  fees = 0
): number {
  return roundMoney(grossPnl + commission + swap + fees);
}

export function classifyOutcome(netPnl: number): TradeOutcome {
  if (netPnl > 0.000001) return 'win';
  if (netPnl < -0.000001) return 'loss';
  return 'breakeven';
}

export function calculateRMultiple(
  netPnl: number,
  plannedRiskAmount: number | null | undefined
): number | null {
  if (plannedRiskAmount === null || plannedRiskAmount === undefined || plannedRiskAmount <= 0) {
    return null;
  }
  return Number((netPnl / plannedRiskAmount).toFixed(2));
}

export function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function buildRealizedBalanceCurve(
  trades: Trade[],
  startingBalance: number,
  transactions: AccountTransaction[] = []
): BalanceCurvePoint[] {
  type Event =
    | { kind: 'trade'; time: string; delta: number; pnlDelta: number; symbol: string }
    | { kind: 'transaction'; time: string; delta: number; pnlDelta: 0; symbol: string };

  const events: Event[] = [
    ...trades
      .filter((t) => !t.deletedAt)
      .map((t) => ({
        kind: 'trade' as const,
        time: t.closedAt,
        delta: t.netPnl,
        pnlDelta: t.netPnl,
        symbol: t.symbol,
      })),
    ...transactions.map((tx) => ({
      kind: 'transaction' as const,
      time: tx.occurredAt,
      delta: tx.amount,
      pnlDelta: 0 as const,
      symbol: tx.transactionType,
    })),
  ].sort((a, b) => new Date(a.time).getTime() - new Date(b.time).getTime());

  const firstTradeIdx = events.findIndex((e) => e.kind === 'trade');
  const hasDuplicateInitialDeposit =
    startingBalance > 0 &&
    events.length > 0 &&
    events[0].kind === 'transaction' &&
    events[0].symbol === 'deposit' &&
    (firstTradeIdx === -1 || firstTradeIdx > 0) &&
    Math.abs(events[0].delta - startingBalance) < 0.01;

  const effectiveEvents = hasDuplicateInitialDeposit ? events.slice(1) : events;

  let balance = startingBalance;
  let cumulativePnl = 0;
  let peak = startingBalance;

  const points: BalanceCurvePoint[] = [
    {
      index: 0,
      timestamp: effectiveEvents[0]?.time ?? events[0]?.time ?? new Date().toISOString(),
      label: 'Start',
      balance: roundMoney(balance),
      cumulativePnl: 0,
      drawdown: 0,
      eventType: 'start',
    },
  ];

  effectiveEvents.forEach((ev, idx) => {
    balance += ev.delta;
    cumulativePnl += ev.pnlDelta;
    if (balance > peak) peak = balance;
    const drawdown = Math.max(0, peak - balance);
    points.push({
      index: idx + 1,
      timestamp: ev.time,
      label: ev.symbol,
      balance: roundMoney(balance),
      cumulativePnl: roundMoney(cumulativePnl),
      drawdown: roundMoney(drawdown),
      eventType: ev.kind,
      symbol: ev.symbol,
    });
  });

  return points;
}

export function calculateAccountMetrics(
  rawTrades: Trade[],
  startingBalance = 0,
  transactions: AccountTransaction[] = []
): SummaryMetrics {
  const trades = rawTrades
    .filter((t) => !t.deletedAt)
    .toSorted((a, b) => new Date(a.closedAt).getTime() - new Date(b.closedAt).getTime());

  let winningTrades = 0;
  let losingTrades = 0;
  let breakevenTrades = 0;
  let grossPnl = 0;
  let netPnl = 0;
  let grossProfit = 0;
  let grossLoss = 0;
  let largestWin = 0;
  let largestLoss = 0;
  let curWinStreak = 0;
  let curLossStreak = 0;
  let maxConsecutiveWins = 0;
  let maxConsecutiveLosses = 0;
  let totalDurationMs = 0;
  let rSum = 0;
  let eligibleRCount = 0;

  for (const t of trades) {
    grossPnl += t.grossPnl;
    netPnl += t.netPnl;
    totalDurationMs += Math.max(
      0,
      new Date(t.closedAt).getTime() - new Date(t.openedAt).getTime()
    );

    const r = calculateRMultiple(t.netPnl, t.plannedRiskAmount);
    if (r !== null) {
      rSum += r;
      eligibleRCount += 1;
    }

    const outcome = classifyOutcome(t.netPnl);
    if (outcome === 'win') {
      winningTrades += 1;
      grossProfit += t.netPnl;
      if (t.netPnl > largestWin) largestWin = t.netPnl;
      curWinStreak += 1;
      curLossStreak = 0;
      if (curWinStreak > maxConsecutiveWins) maxConsecutiveWins = curWinStreak;
    } else if (outcome === 'loss') {
      losingTrades += 1;
      grossLoss += t.netPnl;
      if (t.netPnl < largestLoss) largestLoss = t.netPnl;
      curLossStreak += 1;
      curWinStreak = 0;
      if (curLossStreak > maxConsecutiveLosses) maxConsecutiveLosses = curLossStreak;
    } else {
      breakevenTrades += 1;
      curWinStreak = 0;
      curLossStreak = 0;
    }
  }

  const decidedTrades = winningTrades + losingTrades;
  const winRate = decidedTrades > 0 ? (winningTrades / decidedTrades) * 100 : 0;
  const profitFactor =
    losingTrades > 0 && Math.abs(grossLoss) > 0
      ? Number((grossProfit / Math.abs(grossLoss)).toFixed(2))
      : null;

  const curve = buildRealizedBalanceCurve(trades, startingBalance, transactions);
  let peak = startingBalance;
  let maxDd = 0;
  let maxDdPct = 0;
  for (const pt of curve) {
    if (pt.balance > peak) peak = pt.balance;
    const dd = Math.max(0, peak - pt.balance);
    if (dd > maxDd) {
      maxDd = dd;
      maxDdPct = peak > 0 ? (dd / peak) * 100 : 0;
    }
  }

  const currentRealizedBalance = curve[curve.length - 1]?.balance ?? startingBalance;

  return {
    totalTrades: trades.length,
    winningTrades,
    losingTrades,
    breakevenTrades,
    winRate: Number(winRate.toFixed(1)),
    grossPnl: roundMoney(grossPnl),
    netPnl: roundMoney(netPnl),
    grossProfit: roundMoney(grossProfit),
    grossLoss: roundMoney(grossLoss),
    profitFactor,
    averageWin: winningTrades > 0 ? roundMoney(grossProfit / winningTrades) : 0,
    averageLoss: losingTrades > 0 ? roundMoney(grossLoss / losingTrades) : 0,
    expectancy: trades.length > 0 ? roundMoney(netPnl / trades.length) : 0,
    largestWin: roundMoney(largestWin),
    largestLoss: roundMoney(largestLoss),
    maxConsecutiveWins,
    maxConsecutiveLosses,
    averageDurationMs: trades.length > 0 ? Math.round(totalDurationMs / trades.length) : 0,
    averageRMultiple: eligibleRCount > 0 ? Number((rSum / eligibleRCount).toFixed(2)) : null,
    eligibleRCount,
    realizedDrawdown: roundMoney(maxDd),
    realizedDrawdownPercent: Number(maxDdPct.toFixed(2)),
    currentRealizedBalance: roundMoney(currentRealizedBalance),
  };
}

export function groupMetricsByCurrency(
  accounts: AccountProfile[],
  trades: Trade[],
  transactions: AccountTransaction[]
): CurrencySummaryBucket[] {
  const byCurrency = new Map<string, AccountProfile[]>();
  for (const acc of accounts) {
    const list = byCurrency.get(acc.currency) ?? [];
    list.push(acc);
    byCurrency.set(acc.currency, list);
  }

  const buckets: CurrencySummaryBucket[] = [];
  for (const [currency, accs] of byCurrency.entries()) {
    const ids = new Set(accs.map((a) => a.id));
    const bucketTrades = trades.filter((t) => ids.has(t.accountId));
    const bucketTx = transactions.filter((tx) => ids.has(tx.accountId));
    const startingBalance = accs.reduce((sum, a) => sum + a.startingBalance, 0);
    const metrics = calculateAccountMetrics(bucketTrades, startingBalance, bucketTx);
    buckets.push({
      currency,
      accountCount: accs.length,
      startingBalance: roundMoney(startingBalance),
      currentRealizedBalance: metrics.currentRealizedBalance,
      metrics,
    });
  }

  return buckets.sort((a, b) => b.accountCount - a.accountCount || a.currency.localeCompare(b.currency));
}

export interface PropFirmProgress {
  isPropFirm: boolean;
  hasTargets: boolean;
  baseBalance: number;
  netPnl: number;
  currentProfitPct: number;
  profitTargetPct: number | null;
  profitTarget: number | null;
  profitProgressPct: number;
  profitRemaining: number;
  profitTargetReached: boolean;
  todayPnl: number;
  dailyLossUsed: number;
  dailyLossUsedPct: number;
  dailyDrawdownLimitPct: number | null;
  dailyDrawdownLimit: number | null;
  dailyDrawdownPct: number;
  dailyDrawdownRemaining: number;
  dailyDrawdownBreached: boolean;
  maxRealizedDrawdown: number;
  maxRealizedDrawdownPct: number;
  currentDrawdown: number;
  currentDrawdownPct: number;
  maxDrawdownLimitPct: number | null;
  maxDrawdownLimit: number | null;
  maxDrawdownPct: number;
  maxDrawdownRemaining: number;
  maxDrawdownBreached: boolean;
}

export function calculatePropFirmProgress(
  account: AccountProfile,
  allTrades: Trade[],
  allTransactions: AccountTransaction[] = [],
  now: Date = new Date()
): PropFirmProgress {
  const isPropFirm = account.accountType === 'challenge' || account.accountType === 'funded';
  const baseBalance = account.startingBalance > 0 ? account.startingBalance : (account.accountSize ?? 0);
  const profitTargetPct = account.profitTarget ?? null;
  const dailyDrawdownLimitPct = account.dailyDrawdown ?? null;
  const maxDrawdownLimitPct = account.maxDrawdown ?? null;
  const hasTargets =
    isPropFirm && (profitTargetPct !== null || dailyDrawdownLimitPct !== null || maxDrawdownLimitPct !== null);

  const profitTarget =
    profitTargetPct !== null && baseBalance > 0 ? roundMoney(baseBalance * (profitTargetPct / 100)) : null;
  const dailyDrawdownLimit =
    dailyDrawdownLimitPct !== null && baseBalance > 0
      ? roundMoney(baseBalance * (dailyDrawdownLimitPct / 100))
      : null;
  const maxDrawdownLimit =
    maxDrawdownLimitPct !== null && baseBalance > 0
      ? roundMoney(baseBalance * (maxDrawdownLimitPct / 100))
      : null;

  const accountMetrics = calculateAccountMetrics(allTrades, account.startingBalance, allTransactions);
  const netPnl = accountMetrics.netPnl;
  const currentProfitPct = baseBalance > 0 ? Number(((netPnl / baseBalance) * 100).toFixed(2)) : 0;

  const profitProgressPct =
    profitTarget !== null && profitTarget > 0
      ? Number(Math.max(0, Math.min(100, (netPnl / profitTarget) * 100)).toFixed(1))
      : 0;
  const profitRemaining = profitTarget !== null ? Math.max(0, roundMoney(profitTarget - netPnl)) : 0;
  const profitTargetReached = profitTarget !== null && netPnl >= profitTarget;

  const todayKey = toDateKeyInTimezone(now.toISOString(), account.timezone);
  const todayPnl = roundMoney(
    allTrades
      .filter((t) => !t.deletedAt && toDateKeyInTimezone(t.closedAt, account.timezone) === todayKey)
      .reduce((sum, t) => sum + t.netPnl, 0)
  );
  const dailyLossUsed = todayPnl < 0 ? roundMoney(Math.abs(todayPnl)) : 0;
  const dailyLossUsedPct = baseBalance > 0 ? Number(((dailyLossUsed / baseBalance) * 100).toFixed(2)) : 0;
  const dailyDrawdownPct =
    dailyDrawdownLimit !== null && dailyDrawdownLimit > 0
      ? Number(Math.max(0, Math.min(100, (dailyLossUsed / dailyDrawdownLimit) * 100)).toFixed(1))
      : 0;
  const dailyDrawdownRemaining =
    dailyDrawdownLimit !== null ? Math.max(0, roundMoney(dailyDrawdownLimit - dailyLossUsed)) : 0;
  const dailyDrawdownBreached = dailyDrawdownLimit !== null && dailyLossUsed >= dailyDrawdownLimit;

  const maxRealizedDrawdown = accountMetrics.realizedDrawdown;
  const maxRealizedDrawdownPct =
    baseBalance > 0 ? Number(((maxRealizedDrawdown / baseBalance) * 100).toFixed(2)) : 0;
  const currentDrawdown = netPnl < 0 ? roundMoney(Math.abs(netPnl)) : 0;
  const currentDrawdownPct =
    baseBalance > 0 ? Number(((currentDrawdown / baseBalance) * 100).toFixed(2)) : 0;
  const maxDrawdownPct =
    maxDrawdownLimit !== null && maxDrawdownLimit > 0
      ? Number(Math.max(0, Math.min(100, (currentDrawdown / maxDrawdownLimit) * 100)).toFixed(1))
      : 0;
  const maxDrawdownRemaining =
    maxDrawdownLimit !== null ? Math.max(0, roundMoney(maxDrawdownLimit - currentDrawdown)) : 0;
  const maxDrawdownBreached = maxDrawdownLimit !== null && currentDrawdown >= maxDrawdownLimit;

  return {
    isPropFirm,
    hasTargets,
    baseBalance,
    netPnl,
    currentProfitPct,
    profitTargetPct,
    profitTarget,
    profitProgressPct,
    profitRemaining,
    profitTargetReached,
    todayPnl,
    dailyLossUsed,
    dailyLossUsedPct,
    dailyDrawdownLimitPct,
    dailyDrawdownLimit,
    dailyDrawdownPct,
    dailyDrawdownRemaining,
    dailyDrawdownBreached,
    maxRealizedDrawdown,
    maxRealizedDrawdownPct,
    currentDrawdown,
    currentDrawdownPct,
    maxDrawdownLimitPct,
    maxDrawdownLimit,
    maxDrawdownPct,
    maxDrawdownRemaining,
    maxDrawdownBreached,
  };
}
