import { beforeEach, describe, expect, it } from 'vitest';
import { resetDatabaseForTests } from '../src/data/storage';
import { signUpUser } from '../src/data/authData';
import { createAccount, listAccounts } from '../src/data/accountData';
import { createManualTrade, deleteTrade, listTrades, restoreTrade, updateTrade } from '../src/data/tradeData';
import {
  canUndoImportBatch,
  confirmImportBatch,
  createAndAnalyzeImportBatch,
  undoImportBatch,
} from '../src/data/importData';
import { SAMPLE_MT5_HTML } from '../src/data/seedData';

describe('Account isolation and idempotent MT5 import', () => {
  beforeEach(() => {
    resetDatabaseForTests();
  });

  it('isolates accounts between users and between account profiles', () => {
    const userA = signUpUser('a@example.com', 'password123');
    const accA1 = createAccount(userA.user.id, {
      name: 'FTMO 10K',
      accountType: 'challenge',
      startingBalance: 10000,
      currency: 'USD',
      timezone: 'UTC',
      colorKey: 'emerald',
    });
    const accA2 = createAccount(userA.user.id, {
      name: 'Exness EUR',
      accountType: 'personal',
      startingBalance: 5000,
      currency: 'EUR',
      timezone: 'UTC',
      colorKey: 'blue',
    });

    const created = createManualTrade(userA.user.id, {
      accountId: accA1.id,
      symbol: 'EURUSD',
      side: 'buy',
      openedAt: '2026-11-01T09:00:00Z',
      closedAt: '2026-11-01T10:00:00Z',
      entryPrice: 1.08,
      exitPrice: 1.09,
      volumeLots: 0.5,
      grossPnl: 120,
      commission: -2,
    });

    expect(listTrades(userA.user.id, { accountId: accA1.id })).toHaveLength(1);
    expect(listTrades(userA.user.id, { accountId: accA2.id })).toHaveLength(0);

    deleteTrade(userA.user.id, created.id);
    expect(listTrades(userA.user.id, { accountId: accA1.id })).toHaveLength(0);
    restoreTrade(userA.user.id, created.id);
    expect(listTrades(userA.user.id, { accountId: accA1.id })).toHaveLength(1);

    const userB = signUpUser('b@example.com', 'password123');
    expect(listAccounts(userB.user.id)).toHaveLength(0);
    expect(listTrades(userB.user.id)).toHaveLength(0);
  });

  it('prevents duplicate commits on re-import and supports undo before edits', async () => {
    const session = signUpUser('trader@example.com', 'password123');
    const acc = createAccount(session.user.id, {
      name: 'Prop Account',
      accountType: 'funded',
      startingBalance: 10000,
      currency: 'USD',
      timezone: 'UTC',
      colorKey: 'emerald',
    });

    const batch1 = createAndAnalyzeImportBatch(
      session.user.id,
      acc.id,
      'report.html',
      SAMPLE_MT5_HTML,
      'UTC'
    );
    expect(batch1.validTradeCount).toBe(3);
    expect(listTrades(session.user.id, { accountId: acc.id })).toHaveLength(0);

    const committed1 = await confirmImportBatch(session.user.id, batch1.id);
    expect(committed1.status).toBe('completed');
    expect(listTrades(session.user.id, { accountId: acc.id })).toHaveLength(3);

    const batch2 = createAndAnalyzeImportBatch(
      session.user.id,
      acc.id,
      'report.html',
      SAMPLE_MT5_HTML,
      'UTC'
    );
    expect(batch2.duplicateCount).toBe(4);
    expect(batch2.validTradeCount).toBe(0);
    await confirmImportBatch(session.user.id, batch2.id);
    expect(listTrades(session.user.id, { accountId: acc.id })).toHaveLength(3);

    expect(canUndoImportBatch(session.user.id, batch1.id)).toBe(true);
    undoImportBatch(session.user.id, batch1.id);
    expect(listTrades(session.user.id, { accountId: acc.id })).toHaveLength(0);

    const batch3 = createAndAnalyzeImportBatch(
      session.user.id,
      acc.id,
      'report.html',
      SAMPLE_MT5_HTML,
      'UTC'
    );
    await confirmImportBatch(session.user.id, batch3.id);
    const importedTrades = listTrades(session.user.id, { accountId: acc.id });
    updateTrade(session.user.id, importedTrades[0].id, {
      accountId: acc.id,
      symbol: importedTrades[0].symbol,
      side: importedTrades[0].side,
      openedAt: importedTrades[0].openedAt,
      closedAt: importedTrades[0].closedAt,
      entryPrice: importedTrades[0].entryPrice,
      exitPrice: importedTrades[0].exitPrice,
      volumeLots: importedTrades[0].volumeLots,
      grossPnl: importedTrades[0].grossPnl + 10,
      commission: importedTrades[0].commission,
      swap: importedTrades[0].swap,
      fees: importedTrades[0].fees,
    });
    expect(canUndoImportBatch(session.user.id, batch3.id)).toBe(false);
  });
});
