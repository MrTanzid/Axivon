import { beforeEach, describe, expect, it } from 'vitest';
import { createAccount } from '../src/data/accountData';
import {
  addTradeAttachment,
  deleteTradeAttachment,
  listAttachmentCountsByTrade,
  listTradeAttachments,
} from '../src/data/journalAttachmentData';
import { saveDatabase } from '../src/data/storage';
import { createManualTrade, updateTrade } from '../src/data/tradeData';

describe('trade editing and screenshot attachments', () => {
  beforeEach(() => {
    const mem: Record<string, string> = {};
    Object.defineProperty(globalThis, 'localStorage', {
      value: {
        getItem: (k: string) => (k in mem ? mem[k] : null),
        setItem: (k: string, v: string) => {
          mem[k] = String(v);
        },
        removeItem: (k: string) => {
          delete mem[k];
        },
      },
      configurable: true,
    });
    saveDatabase({
      version: 1,
      sessionUserId: null,
      users: [],
      profiles: [],
      preferences: [],
      accounts: [],
      transactions: [],
      strategies: [],
      tags: [],
      importBatches: [],
      trades: [],
      executions: [],
      attachments: [],
      journalEntries: [],
    });
  });

  it('updates trade fields and persists screenshot attachments cleanly', () => {
    const account = createAccount('u1', {
      name: 'Main USD',
      accountType: 'personal',
      startingBalance: 10000,
      currency: 'USD',
      timezone: 'UTC',
      colorKey: 'emerald',
    });

    const created = createManualTrade('u1', {
      accountId: account.id,
      symbol: 'EURUSD',
      side: 'buy',
      openedAt: '2026-11-26T09:00:00Z',
      closedAt: '2026-11-26T10:00:00Z',
      entryPrice: 1.1,
      exitPrice: 1.105,
      volumeLots: 1,
      grossPnl: 100,
      commission: -5,
    });

    const updated = updateTrade('u1', created.id, {
      accountId: account.id,
      symbol: 'XAUUSD',
      side: 'sell',
      openedAt: '2026-11-26T09:00:00Z',
      closedAt: '2026-11-26T11:30:00Z',
      entryPrice: 2650,
      exitPrice: 2640,
      volumeLots: 0.5,
      grossPnl: 250,
      commission: -4,
      notes: 'Updated after review',
    });

    expect(updated.symbol).toBe('XAUUSD');
    expect(updated.side).toBe('sell');
    expect(updated.netPnl).toBe(246);
    expect(updated.notes).toBe('Updated after review');

    const att = addTradeAttachment(
      'u1',
      created.id,
      { name: 'entry-chart.png', type: 'image/png', size: 12000 },
      'data:image/png;base64,iVBORw0KGgo=',
      'chart'
    );
    expect(listTradeAttachments('u1', created.id)).toHaveLength(1);
    expect(listAttachmentCountsByTrade('u1')[created.id]).toBe(1);

    deleteTradeAttachment('u1', att.id);
    expect(listTradeAttachments('u1', created.id)).toHaveLength(0);
    expect(listAttachmentCountsByTrade('u1')[created.id]).toBeUndefined();
  });
});
