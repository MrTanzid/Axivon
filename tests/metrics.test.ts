import { describe, expect, it } from 'vitest';
import {
  calculateAccountMetrics,
  calculateNetPnl,
  calculatePropFirmProgress,
  calculateRMultiple,
  classifyOutcome,
  groupMetricsByCurrency,
} from '../src/domain/metrics';
import type { AccountProfile, AccountTransaction, Trade } from '../src/types/journal';

function makeTrade(overrides: Partial<Trade>): Trade {
  return {
    id: 't1',
    userId: 'u1',
    accountId: 'a1',
    strategyId: null,
    importBatchId: null,
    source: 'manual',
    symbol: 'EURUSD',
    side: 'buy',
    status: 'closed',
    openedAt: '2026-11-01T09:00:00Z',
    closedAt: '2026-11-01T10:00:00Z',
    sourceTimezone: 'UTC',
    entryPrice: 1.08,
    exitPrice: 1.09,
    volumeLots: 1,
    stopLoss: null,
    takeProfit: null,
    grossPnl: 100,
    commission: -5,
    swap: 0,
    fees: 0,
    netPnl: 95,
    plannedRiskAmount: 50,
    rMultiple: 1.9,
    preTradeEmotion: null,
    postTradeEmotion: null,
    disciplineScore: null,
    sessionLabel: null,
    notes: null,
    externalPositionId: null,
    externalTradeRef: null,
    editedAfterImport: false,
    tagIds: [],
    deletedAt: null,
    createdAt: '2026-11-01T10:00:00Z',
    updatedAt: '2026-11-01T10:00:00Z',
    ...overrides,
  };
}

describe('metrics calculations', () => {
  it('computes net P&L, outcome, and R-multiple accurately', () => {
    expect(calculateNetPnl(200, -7, -3, -2)).toBe(188);
    expect(classifyOutcome(0)).toBe('breakeven');
    expect(classifyOutcome(0.5)).toBe('win');
    expect(classifyOutcome(-0.5)).toBe('loss');
    expect(calculateRMultiple(150, 75)).toBe(2);
    expect(calculateRMultiple(150, null)).toBeNull();
    expect(calculateRMultiple(150, 0)).toBeNull();
  });

  it('excludes breakeven from win rate denominator and computes realized drawdown', () => {
    const trades = [
      makeTrade({ id: 't1', closedAt: '2026-11-01T10:00:00Z', netPnl: 300, grossPnl: 300, commission: 0 }),
      makeTrade({ id: 't2', closedAt: '2026-11-02T10:00:00Z', netPnl: -150, grossPnl: -150, commission: 0 }),
      makeTrade({ id: 't3', closedAt: '2026-11-03T10:00:00Z', netPnl: 0, grossPnl: 0, commission: 0 }),
    ];
    const tx: AccountTransaction[] = [
      {
        id: 'tx1',
        userId: 'u1',
        accountId: 'a1',
        importBatchId: null,
        transactionType: 'deposit',
        occurredAt: '2026-11-04T10:00:00Z',
        amount: 500,
        currency: 'USD',
        externalReference: null,
        description: 'Topup',
        rawPayload: {},
        createdAt: '2026-11-04T10:00:00Z',
      },
    ];

    const m = calculateAccountMetrics(trades, 1000, tx);
    expect(m.totalTrades).toBe(3);
    expect(m.breakevenTrades).toBe(1);
    expect(m.winRate).toBe(50);
    expect(m.profitFactor).toBe(2);
    expect(m.expectancy).toBe(50);
    expect(m.realizedDrawdown).toBe(150);
    expect(m.currentRealizedBalance).toBe(1650);
  });

  it('groups All Accounts totals strictly by currency without mixing', () => {
    const accounts: AccountProfile[] = [
      {
        id: 'a-usd',
        userId: 'u1',
        name: 'USD Acc',
        brokerName: null,
        accountType: 'personal',
        accountSize: null,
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
        createdAt: '',
        updatedAt: '',
      },
      {
        id: 'a-eur',
        userId: 'u1',
        name: 'EUR Acc',
        brokerName: null,
        accountType: 'funded',
        accountSize: null,
        startingBalance: 5000,
        profitTarget: null,
        dailyDrawdown: null,
        maxDrawdown: null,
        currency: 'EUR',
        timezone: 'UTC',
        status: 'active',
        colorKey: 'blue',
        iconKey: null,
        notes: null,
        archivedAt: null,
        createdAt: '',
        updatedAt: '',
      },
    ];
    const trades = [
      makeTrade({ id: 't1', accountId: 'a-usd', netPnl: 250 }),
      makeTrade({ id: 't2', accountId: 'a-eur', netPnl: 100 }),
    ];

    const buckets = groupMetricsByCurrency(accounts, trades, []);
    expect(buckets).toHaveLength(2);
    expect(buckets.find((b) => b.currency === 'USD')?.currentRealizedBalance).toBe(10250);
    expect(buckets.find((b) => b.currency === 'EUR')?.currentRealizedBalance).toBe(5100);
  });

  it('computes prop firm TP target, daily drawdown, and max drawdown progress', () => {
    const challengeAccount: AccountProfile = {
      id: 'a-prop',
      userId: 'u1',
      name: 'FTMO 10K',
      brokerName: 'FTMO',
      accountType: 'challenge',
      accountSize: 10000,
      startingBalance: 10000,
      profitTarget: 10,
      dailyDrawdown: 5,
      maxDrawdown: 10,
      currency: 'USD',
      timezone: 'UTC',
      status: 'active',
      colorKey: 'emerald',
      iconKey: null,
      notes: null,
      archivedAt: null,
      createdAt: '',
      updatedAt: '',
    };

    const trades = [
      makeTrade({ id: 't1', accountId: 'a-prop', closedAt: '2026-12-10T10:00:00Z', netPnl: 600 }),
      makeTrade({ id: 't2', accountId: 'a-prop', closedAt: '2026-12-14T08:00:00Z', netPnl: -200 }),
      makeTrade({ id: 't3', accountId: 'a-prop', closedAt: '2026-12-14T11:00:00Z', netPnl: -100 }),
    ];

    const progress = calculatePropFirmProgress(
      challengeAccount,
      trades,
      [],
      new Date('2026-12-14T12:00:00Z')
    );

    expect(progress.isPropFirm).toBe(true);
    expect(progress.hasTargets).toBe(true);
    expect(progress.netPnl).toBe(300);
    expect(progress.currentProfitPct).toBe(3);
    expect(progress.profitTargetPct).toBe(10);
    expect(progress.profitTarget).toBe(1000);
    expect(progress.profitProgressPct).toBe(30);
    expect(progress.profitRemaining).toBe(700);
    expect(progress.profitTargetReached).toBe(false);
    expect(progress.dailyLossUsed).toBe(300);
    expect(progress.dailyLossUsedPct).toBe(3);
    expect(progress.dailyDrawdownLimitPct).toBe(5);
    expect(progress.dailyDrawdownLimit).toBe(500);
    expect(progress.dailyDrawdownPct).toBe(60);
    expect(progress.dailyDrawdownRemaining).toBe(200);
    expect(progress.dailyDrawdownBreached).toBe(false);
    expect(progress.maxRealizedDrawdown).toBe(300);
    expect(progress.maxRealizedDrawdownPct).toBe(3);
    expect(progress.currentDrawdown).toBe(0);
    expect(progress.currentDrawdownPct).toBe(0);
    expect(progress.maxDrawdownLimitPct).toBe(10);
    expect(progress.maxDrawdownLimit).toBe(1000);
    expect(progress.maxDrawdownPct).toBe(0);
    expect(progress.maxDrawdownRemaining).toBe(1000);
    expect(progress.maxDrawdownBreached).toBe(false);
  });
});
