import { describe, expect, it } from 'vitest';
import {
  buildPeriodComparison,
  calculateDisciplineScore,
  generateLedgerInsights,
} from '../src/domain/analyticsInsights';
import { answerLedgerQuestion } from '../src/domain/ledgerAnalyst';
import { buildAllBreakdowns } from '../src/domain/breakdowns';
import { calculateAccountMetrics } from '../src/domain/metrics';
import type { AccountProfile, Trade } from '../src/types/journal';

function makeTrade(overrides: Partial<Trade>): Trade {
  const now = new Date('2026-11-25T12:00:00Z').toISOString();
  return {
    id: 't1',
    userId: 'u1',
    accountId: 'a1',
    importBatchId: null,
    externalTradeRef: null,
    symbol: 'EURUSD',
    side: 'buy',
    status: 'closed',
    sourceTimezone: 'UTC',
    sessionLabel: null,
    externalPositionId: null,
    volumeLots: 1,
    openedAt: now,
    closedAt: now,
    entryPrice: 1.1,
    exitPrice: 1.105,
    stopLoss: null,
    takeProfit: null,
    grossPnl: 200,
    commission: -5,
    swap: 0,
    fees: 0,
    netPnl: 195,
    plannedRiskAmount: 100,
    rMultiple: 1.95,
    strategyId: 's1',
    tagIds: [],
    preTradeEmotion: 'Calm',
    postTradeEmotion: 'Calm',
    disciplineScore: 4,
    notes: '',
    source: 'manual',
    editedAfterImport: false,
    deletedAt: null,
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

describe('analyticsInsights domain module', () => {
  const nowMs = new Date('2026-11-27T12:00:00Z').getTime();

  it('computes period-over-period comparison across 30d windows', () => {
    const trades: Trade[] = [
      makeTrade({ id: 'old', closedAt: '2026-10-15T12:00:00Z', grossPnl: -100, netPnl: -100 }),
      makeTrade({ id: 'cur1', closedAt: '2026-11-20T12:00:00Z', grossPnl: 300, netPnl: 295 }),
    ];

    const comp = buildPeriodComparison(trades, '30d', 10000, nowMs);
    expect(comp.currentMetrics.totalTrades).toBe(1);
    expect(comp.previousMetrics.totalTrades).toBe(1);
    expect(comp.netPnlDelta).toBe(395);
    expect(comp.status).toBe('improving');
  });

  it('scores edge consistency and produces actionable ledger insights and answers', () => {
    const account: AccountProfile = {
      id: 'a1',
      userId: 'u1',
      name: 'Main USD',
      brokerName: null,
      accountType: 'funded',
      accountSize: 10000,
      startingBalance: 10000,
      profitTarget: null,
      dailyDrawdown: null,
      maxDrawdown: null,
      currency: 'USD',
      timezone: 'UTC',
      status: 'active',
      colorKey: 'emerald',
      iconKey: null,
      notes: null,
      archivedAt: null,
      createdAt: '2026-11-01T00:00:00Z',
      updatedAt: '2026-11-01T00:00:00Z',
    };
    const trades: Trade[] = [
      makeTrade({ id: 'w1', symbol: 'EURUSD', grossPnl: 400, netPnl: 390, strategyId: 's1' }),
      makeTrade({ id: 'l1', symbol: 'GBPUSD', grossPnl: -600, netPnl: -610, strategyId: null }),
    ];

    const metrics = calculateAccountMetrics(trades, 10000, []);
    const discipline = calculateDisciplineScore(metrics, trades);
    expect(discipline.score).toBeGreaterThan(0);
    expect(discipline.score).toBeLessThanOrEqual(100);

    const breakdowns = buildAllBreakdowns(trades, [], [account], 'UTC');
    const comp = buildPeriodComparison(trades, '30d', 10000, nowMs);
    const insights = generateLedgerInsights(metrics, breakdowns, comp, 'USD');
    expect(insights.length).toBeGreaterThan(0);
    expect(insights.some((i) => i.id === 'top-symbol')).toBe(true);

    const reply = answerLedgerQuestion('What needs attention?', metrics, comp, insights, 'USD', false);
    expect(reply).toContain('Recommended action');
  });
});
