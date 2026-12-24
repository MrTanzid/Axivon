import { beforeEach, describe, expect, it, vi } from 'vitest';

type RecordedOp = {
  table: string;
  action: 'select' | 'update' | 'delete' | 'upsert' | 'insert' | 'storage_remove' | 'storage_upload';
  payload?: unknown;
  filters: Record<string, unknown>;
};

const state = {
  ops: [] as RecordedOp[],
  remoteData: {} as Record<string, unknown[]>,
  storageError: null as { message: string } | null,
  signOutCalled: false,
};

function createQueryBuilder(table: string) {
  const filters: Record<string, unknown> = {};
  let action: RecordedOp['action'] = 'select';
  let payload: unknown;

  const builder = {
    select: () => {
      action = 'select';
      return builder;
    },
    update: (vals: unknown) => {
      action = 'update';
      payload = vals;
      return builder;
    },
    delete: () => {
      action = 'delete';
      return builder;
    },
    upsert: (vals: unknown) => {
      action = 'upsert';
      payload = vals;
      return builder;
    },
    insert: (vals: unknown) => {
      action = 'insert';
      payload = vals;
      return builder;
    },
    eq: (col: string, val: unknown) => {
      filters[col] = val;
      return builder;
    },
    then: (resolve: (value: { data: unknown; error: null }) => void) => {
      state.ops.push({ table, action, payload, filters: { ...filters } });
      const data = action === 'select' ? state.remoteData[table] ?? [] : null;
      return Promise.resolve({ data, error: null }).then(resolve);
    },
  };
  return builder;
}

const mockSupabase = {
  from: (table: string) => createQueryBuilder(table),
  storage: {
    from: (bucket: string) => ({
      upload: async (path: string) => {
        state.ops.push({
          table: bucket,
          action: 'storage_upload',
          payload: path,
          filters: {},
        });
        return { data: null, error: null };
      },
      remove: async (paths: string[]) => {
        state.ops.push({
          table: bucket,
          action: 'storage_remove',
          payload: paths,
          filters: {},
        });
        return { data: null, error: state.storageError };
      },
    }),
  },
  auth: {
    signOut: async () => {
      state.signOutCalled = true;
      return { error: null };
    },
  },
};

vi.mock('../src/data/supabaseClient', () => ({
  isSupabaseConfigured: () => true,
  getSupabaseClient: () => mockSupabase,
  setSupabaseDisabledForTests: () => undefined,
}));

import { resetDatabaseForTests, loadDatabase, saveDatabase } from '../src/data/storage';
import { setActiveSupabaseUserId, setSyncErrorHandler } from '../src/data/supabaseSync';
import { createAccount, deleteAccount } from '../src/data/accountData';
import { createManualTrade, deleteTrade, purgeDeletedTrade, restoreTrade } from '../src/data/tradeData';
import { createStrategy, createTag, deleteStrategy, deleteTag } from '../src/data/strategyTagData';
import {
  addTradeAttachment,
  deleteJournalEntry,
  deleteTradeAttachment,
  saveJournalEntry,
} from '../src/data/journalAttachmentData';
import {
  confirmImportBatch,
  createAndAnalyzeImportBatch,
  undoImportBatch,
} from '../src/data/importData';
import { deleteUserAccount, signUpUser, updateUserPreferences } from '../src/data/authData';
import { ADMIN_EMAIL, deleteUserWorkspaceByAdmin } from '../src/data/adminData';
import { SAMPLE_MT5_HTML } from '../src/data/seedData';

describe('Supabase delete synchronization', () => {
  beforeEach(() => {
    resetDatabaseForTests();
    state.ops = [];
    state.remoteData = {};
    state.storageError = null;
    state.signOutCalled = false;
    setSyncErrorHandler(null);
  });

  it('clears default_account_id and deletes child rows before deleting account_profiles even when storage removal fails', async () => {
    const syncErrors: string[] = [];
    setSyncErrorHandler((msg) => syncErrors.push(msg));

    const session = signUpUser('trader@example.com', 'password123');
    setActiveSupabaseUserId(session.user.id);

    const account = createAccount(session.user.id, {
      name: 'Main Account',
      accountType: 'personal',
      startingBalance: 10000,
      currency: 'USD',
      timezone: 'UTC',
      colorKey: 'emerald',
    });
    updateUserPreferences(session.user.id, { defaultAccountId: account.id });

    const trade = createManualTrade(session.user.id, {
      accountId: account.id,
      symbol: 'EURUSD',
      side: 'buy',
      openedAt: '2026-11-01T09:00:00Z',
      closedAt: '2026-11-01T10:00:00Z',
      entryPrice: 1.1,
      exitPrice: 1.11,
      volumeLots: 1,
      grossPnl: 100,
    });
    addTradeAttachment(
      session.user.id,
      trade.id,
      { name: 'chart.png', type: 'image/png', size: 1200 },
      'data:image/png;base64,iVBORw0KGgo=',
      'chart'
    );

    // Wait for queued create ops then reset op log for delete assertion
    await new Promise((r) => setTimeout(r, 10));
    state.ops = [];
    state.storageError = { message: 'bucket missing' };

    const synced = await deleteAccount(session.user.id, account.id);
    expect(synced).toBe(true);
    expect(syncErrors).toEqual([]);

    const db = loadDatabase();
    expect(db.accounts).toHaveLength(0);
    expect(db.preferences.find((p) => p.userId === session.user.id)?.defaultAccountId).toBeNull();

    const deleteOrder = state.ops.map((op) => `${op.table}:${op.action}`);
    expect(deleteOrder.indexOf('user_preferences:update')).toBeLessThan(
      deleteOrder.indexOf('account_profiles:delete')
    );
    expect(deleteOrder.indexOf('journal_entries:delete')).toBeLessThan(
      deleteOrder.indexOf('account_profiles:delete')
    );
    expect(deleteOrder.indexOf('account_transactions:delete')).toBeLessThan(
      deleteOrder.indexOf('account_profiles:delete')
    );
    expect(deleteOrder.indexOf('trades:delete')).toBeLessThan(
      deleteOrder.indexOf('account_profiles:delete')
    );
    expect(deleteOrder.indexOf('import_batches:delete')).toBeLessThan(
      deleteOrder.indexOf('account_profiles:delete')
    );
    expect(deleteOrder).toContain('account_profiles:delete');
    expect(deleteOrder).toContain('trade-attachments:storage_remove');
  });

  it('immediately deletes trades from Supabase on deleteTrade, supports restoreTrade, and purges blobs after undo window', async () => {
    const session = signUpUser('trader@example.com', 'password123');
    setActiveSupabaseUserId(session.user.id);

    const account = createAccount(session.user.id, {
      name: 'Prop Account',
      accountType: 'funded',
      startingBalance: 10000,
      currency: 'USD',
      timezone: 'UTC',
      colorKey: 'emerald',
    });
    const tag = createTag(session.user.id, 'Breakout', 'setup');
    const trade = createManualTrade(session.user.id, {
      accountId: account.id,
      symbol: 'XAUUSD',
      side: 'buy',
      openedAt: '2026-11-01T09:00:00Z',
      closedAt: '2026-11-01T10:00:00Z',
      entryPrice: 2650,
      exitPrice: 2660,
      volumeLots: 0.5,
      grossPnl: 500,
      tagIds: [tag.id],
    });
    addTradeAttachment(
      session.user.id,
      trade.id,
      { name: 'entry.png', type: 'image/png', size: 1000 },
      'data:image/png;base64,iVBORw0KGgo=',
      'before'
    );

    state.ops = [];
    const deletedOk = await deleteTrade(session.user.id, trade.id);
    expect(deletedOk).toBe(true);

    // Trade DB rows must be deleted immediately, while storage blobs remain for Undo window
    const deleteOps = state.ops.map((o) => `${o.table}:${o.action}`);
    expect(deleteOps).toContain('trade_tag_links:delete');
    expect(deleteOps).toContain('trade_executions:delete');
    expect(deleteOps).toContain('trade_attachments:delete');
    expect(deleteOps).toContain('trades:delete');
    expect(deleteOps).not.toContain('trade-attachments:storage_remove');

    state.ops = [];
    const restoredOk = await restoreTrade(session.user.id, trade.id);
    expect(restoredOk).toBe(true);
    const restoreOps = state.ops.map((o) => `${o.table}:${o.action}`);
    expect(restoreOps).toContain('trades:upsert');
    expect(restoreOps).toContain('trade_tag_links:upsert');
    expect(restoreOps).toContain('trade_attachments:upsert');

    state.ops = [];
    await deleteTrade(session.user.id, trade.id);
    await purgeDeletedTrade(session.user.id, trade.id);
    expect(state.ops.some((o) => o.table === 'trade-attachments' && o.action === 'storage_remove')).toBe(
      true
    );
  });

  it('unlinks strategies and tags before deleting parent rows and deletes journal/attachment/import records cleanly', async () => {
    const session = signUpUser('trader@example.com', 'password123');
    setActiveSupabaseUserId(session.user.id);

    const account = createAccount(session.user.id, {
      name: 'Swing Account',
      accountType: 'personal',
      startingBalance: 5000,
      currency: 'USD',
      timezone: 'UTC',
      colorKey: 'blue',
    });
    const strategy = createStrategy(session.user.id, { name: 'ORB', colorKey: 'emerald' });
    const tag = createTag(session.user.id, 'FOMO', 'mistake');
    const trade = createManualTrade(session.user.id, {
      accountId: account.id,
      strategyId: strategy.id,
      symbol: 'GBPUSD',
      side: 'sell',
      openedAt: '2026-11-02T09:00:00Z',
      closedAt: '2026-11-02T10:00:00Z',
      entryPrice: 1.3,
      exitPrice: 1.295,
      volumeLots: 1,
      grossPnl: 50,
      tagIds: [tag.id],
    });
    const att = addTradeAttachment(
      session.user.id,
      trade.id,
      { name: 'shot.png', type: 'image/png', size: 900 },
      'data:image/png;base64,iVBORw0KGgo=',
      'after'
    );
    const journal = saveJournalEntry(session.user.id, {
      accountId: account.id,
      entryDate: '2026-11-02',
      content: 'Solid execution',
    });

    await new Promise((r) => setTimeout(r, 10));
    state.ops = [];
    await deleteStrategy(session.user.id, strategy.id);
    expect(state.ops.map((o) => `${o.table}:${o.action}`)).toEqual([
      'trades:update',
      'strategies:delete',
    ]);

    state.ops = [];
    await deleteTag(session.user.id, tag.id);
    expect(state.ops.map((o) => `${o.table}:${o.action}`)).toEqual([
      'trade_tag_links:delete',
      'tags:delete',
    ]);

    state.ops = [];
    await deleteTradeAttachment(session.user.id, att.id);
    expect(state.ops.map((o) => `${o.table}:${o.action}`)).toEqual([
      'trade_attachments:delete',
      'trade-attachments:storage_remove',
    ]);

    state.ops = [];
    await deleteJournalEntry(session.user.id, journal.id);
    expect(state.ops.map((o) => `${o.table}:${o.action}`)).toEqual(['journal_entries:delete']);

    const batch = createAndAnalyzeImportBatch(
      session.user.id,
      account.id,
      'report.html',
      SAMPLE_MT5_HTML,
      'UTC'
    );
    await confirmImportBatch(session.user.id, batch.id);
    await new Promise((r) => setTimeout(r, 10));

    state.ops = [];
    await undoImportBatch(session.user.id, batch.id);
    expect(state.ops.map((o) => `${o.table}:${o.action}`)).toEqual([
      'account_transactions:delete',
      'trades:delete',
      'import_batches:update',
    ]);
  });

  it('deletes user_preferences before account_profiles on self-delete and admin workspace delete', async () => {
    const admin = signUpUser(ADMIN_EMAIL, 'password123');
    const trader = signUpUser('user2@example.com', 'password123');
    setActiveSupabaseUserId(trader.user.id);

    const acc = createAccount(trader.user.id, {
      name: 'Live',
      accountType: 'personal',
      startingBalance: 1000,
      currency: 'USD',
      timezone: 'UTC',
      colorKey: 'emerald',
    });
    updateUserPreferences(trader.user.id, { defaultAccountId: acc.id });

    state.ops = [];
    const selfDeleted = await deleteUserAccount(trader.user.id);
    expect(selfDeleted).toBe(true);
    expect(state.signOutCalled).toBe(true);

    const selfOps = state.ops.map((o) => `${o.table}:${o.action}`);
    expect(selfOps.indexOf('user_preferences:delete')).toBeLessThan(
      selfOps.indexOf('account_profiles:delete')
    );
    expect(selfOps.indexOf('account_profiles:delete')).toBeLessThan(
      selfOps.indexOf('user_profiles:delete')
    );

    const trader2 = signUpUser('user3@example.com', 'password123');
    saveDatabase({ ...loadDatabase(), sessionUserId: admin.user.id });

    state.ops = [];
    await deleteUserWorkspaceByAdmin(admin.user.email, trader2.user.id, trader2.user.email);
    const adminOps = state.ops.map((o) => `${o.table}:${o.action}`);
    expect(adminOps.indexOf('user_preferences:delete')).toBeLessThan(
      adminOps.indexOf('account_profiles:delete')
    );
    expect(adminOps.indexOf('account_profiles:delete')).toBeLessThan(
      adminOps.indexOf('user_profiles:delete')
    );
  });
});
