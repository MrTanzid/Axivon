import type { Trade, TradeExecution, TradeOutcome, TradeSide, TradeSource } from '../types/journal';
import { calculateNetPnl, calculateRMultiple, classifyOutcome } from '../domain/metrics';
import { manualTradeSchema } from '../domain/validation';
import { createId, loadDatabase, nowIso, saveDatabase } from './storage';
import {
  syncDeleteTrade,
  syncRemoveTradeAttachmentBlobs,
  syncRestoreTrade,
  syncTrade,
} from './supabaseSync';

const pendingPurges = new Map<string, ReturnType<typeof setTimeout>>();

export interface TradeFilterOptions {
  accountId?: string | 'all';
  search?: string;
  symbol?: string;
  side?: TradeSide | 'all';
  strategyId?: string | 'all';
  outcome?: TradeOutcome | 'all';
  source?: TradeSource | 'all';
  tagId?: string | 'all';
  importBatchId?: string | null;
  dateFrom?: string;
  dateTo?: string;
}

export type ManualTradeInput = {
  accountId: string;
  symbol: string;
  side: TradeSide;
  openedAt: string;
  closedAt: string;
  entryPrice: number;
  exitPrice: number;
  volumeLots: number;
  stopLoss?: number | null;
  takeProfit?: number | null;
  grossPnl: number;
  commission?: number;
  swap?: number;
  fees?: number;
  plannedRiskAmount?: number | null;
  strategyId?: string | null;
  preTradeEmotion?: string | null;
  postTradeEmotion?: string | null;
  disciplineScore?: number | null;
  sessionLabel?: string | null;
  notes?: string | null;
  tagIds?: string[];
};

export function listTrades(userId: string, filters: TradeFilterOptions = {}): Trade[] {
  const db = loadDatabase();
  const search = filters.search?.trim().toLowerCase() ?? '';

  return db.trades
    .filter((t) => {
      if (t.userId !== userId || t.deletedAt) return false;
      if (filters.accountId && filters.accountId !== 'all' && t.accountId !== filters.accountId) {
        return false;
      }
      if (filters.symbol && filters.symbol !== 'all' && t.symbol !== filters.symbol) return false;
      if (filters.side && filters.side !== 'all' && t.side !== filters.side) return false;
      if (filters.strategyId && filters.strategyId !== 'all' && t.strategyId !== filters.strategyId) {
        return false;
      }
      if (filters.outcome && filters.outcome !== 'all' && classifyOutcome(t.netPnl) !== filters.outcome) {
        return false;
      }
      if (filters.source && filters.source !== 'all' && t.source !== filters.source) return false;
      if (filters.tagId && filters.tagId !== 'all' && !t.tagIds.includes(filters.tagId)) return false;
      if (filters.importBatchId && t.importBatchId !== filters.importBatchId) return false;
      if (filters.dateFrom && new Date(t.closedAt) < new Date(filters.dateFrom)) return false;
      if (filters.dateTo && new Date(t.closedAt) > new Date(`${filters.dateTo}T23:59:59.999Z`)) {
        return false;
      }
      if (search) {
        const hay = `${t.symbol} ${t.notes ?? ''} ${t.sessionLabel ?? ''}`.toLowerCase();
        if (!hay.includes(search)) return false;
      }
      return true;
    })
    .sort((a, b) => new Date(b.closedAt).getTime() - new Date(a.closedAt).getTime());
}

export function getTradeById(
  userId: string,
  tradeId: string
): { trade: Trade; executions: TradeExecution[] } | null {
  const db = loadDatabase();
  const trade = db.trades.find((t) => t.id === tradeId && t.userId === userId && !t.deletedAt);
  if (!trade) return null;
  const executions = db.executions
    .filter((e) => e.tradeId === trade.id && e.userId === userId)
    .sort((a, b) => new Date(a.occurredAt).getTime() - new Date(b.occurredAt).getTime());
  return { trade, executions };
}

export function createManualTrade(userId: string, input: ManualTradeInput): Trade {
  const parsed = manualTradeSchema.parse(input);
  const db = loadDatabase();
  const account = db.accounts.find((a) => a.id === parsed.accountId && a.userId === userId);
  if (!account) throw new Error('Selected account profile does not exist.');

  const netPnl = calculateNetPnl(parsed.grossPnl, parsed.commission, parsed.swap, parsed.fees);
  const rMultiple = calculateRMultiple(netPnl, parsed.plannedRiskAmount);
  const ts = nowIso();

  const trade: Trade = {
    id: createId(),
    userId,
    accountId: parsed.accountId,
    strategyId: parsed.strategyId ?? null,
    importBatchId: null,
    source: 'manual',
    symbol: parsed.symbol.toUpperCase(),
    side: parsed.side,
    status: 'closed',
    openedAt: new Date(parsed.openedAt).toISOString(),
    closedAt: new Date(parsed.closedAt).toISOString(),
    sourceTimezone: account.timezone,
    entryPrice: parsed.entryPrice,
    exitPrice: parsed.exitPrice,
    volumeLots: parsed.volumeLots,
    stopLoss: parsed.stopLoss ?? null,
    takeProfit: parsed.takeProfit ?? null,
    grossPnl: parsed.grossPnl,
    commission: parsed.commission,
    swap: parsed.swap,
    fees: parsed.fees,
    netPnl,
    plannedRiskAmount: parsed.plannedRiskAmount ?? null,
    rMultiple,
    preTradeEmotion: parsed.preTradeEmotion ?? null,
    postTradeEmotion: parsed.postTradeEmotion ?? null,
    disciplineScore: parsed.disciplineScore ?? null,
    sessionLabel: parsed.sessionLabel ?? null,
    notes: parsed.notes ?? null,
    externalPositionId: null,
    externalTradeRef: null,
    editedAfterImport: false,
    tagIds: parsed.tagIds ?? [],
    deletedAt: null,
    createdAt: ts,
    updatedAt: ts,
  };

  db.trades.push(trade);
  saveDatabase(db);
  syncTrade(trade);
  return trade;
}

export function updateTrade(userId: string, tradeId: string, input: ManualTradeInput): Trade {
  const parsed = manualTradeSchema.parse(input);
  const db = loadDatabase();
  const trade = db.trades.find((t) => t.id === tradeId && t.userId === userId && !t.deletedAt);
  if (!trade) throw new Error('Trade record not found.');

  const account = db.accounts.find((a) => a.id === parsed.accountId && a.userId === userId);
  if (!account) throw new Error('Selected account profile does not exist.');

  const coreChanged =
    trade.symbol !== parsed.symbol.toUpperCase() ||
    trade.side !== parsed.side ||
    trade.entryPrice !== parsed.entryPrice ||
    trade.exitPrice !== parsed.exitPrice ||
    trade.volumeLots !== parsed.volumeLots ||
    trade.grossPnl !== parsed.grossPnl;

  const netPnl = calculateNetPnl(parsed.grossPnl, parsed.commission, parsed.swap, parsed.fees);
  const rMultiple = calculateRMultiple(netPnl, parsed.plannedRiskAmount);

  Object.assign(trade, {
    accountId: parsed.accountId,
    strategyId: parsed.strategyId ?? null,
    symbol: parsed.symbol.toUpperCase(),
    side: parsed.side,
    openedAt: new Date(parsed.openedAt).toISOString(),
    closedAt: new Date(parsed.closedAt).toISOString(),
    entryPrice: parsed.entryPrice,
    exitPrice: parsed.exitPrice,
    volumeLots: parsed.volumeLots,
    stopLoss: parsed.stopLoss ?? null,
    takeProfit: parsed.takeProfit ?? null,
    grossPnl: parsed.grossPnl,
    commission: parsed.commission,
    swap: parsed.swap,
    fees: parsed.fees,
    netPnl,
    plannedRiskAmount: parsed.plannedRiskAmount ?? null,
    rMultiple,
    preTradeEmotion: parsed.preTradeEmotion ?? null,
    postTradeEmotion: parsed.postTradeEmotion ?? null,
    disciplineScore: parsed.disciplineScore ?? null,
    sessionLabel: parsed.sessionLabel ?? null,
    notes: parsed.notes ?? null,
    tagIds: parsed.tagIds ?? [],
    editedAfterImport: trade.source === 'mt5_import' ? trade.editedAfterImport || coreChanged : false,
    updatedAt: nowIso(),
  });

  saveDatabase(db);
  syncTrade(trade);
  return trade;
}

export function purgeDeletedTrade(userId: string, tradeId: string): Promise<boolean> {
  const timer = pendingPurges.get(tradeId);
  if (timer) {
    clearTimeout(timer);
    pendingPurges.delete(tradeId);
  }
  const db = loadDatabase();
  const trade = db.trades.find((t) => t.id === tradeId && t.userId === userId && Boolean(t.deletedAt));
  if (!trade) return Promise.resolve(true);

  const attachmentPaths = db.attachments
    .filter((a) => a.userId === userId && a.tradeId === tradeId)
    .map((a) => a.storagePath);

  db.trades = db.trades.filter((t) => !(t.id === tradeId && t.userId === userId));
  db.executions = db.executions.filter((e) => !(e.tradeId === tradeId && e.userId === userId));
  db.attachments = db.attachments.filter((a) => !(a.tradeId === tradeId && a.userId === userId));
  saveDatabase(db);
  return syncRemoveTradeAttachmentBlobs(userId, attachmentPaths);
}

export function deleteTrade(userId: string, tradeId: string): Promise<boolean> {
  const db = loadDatabase();
  const trade = db.trades.find((t) => t.id === tradeId && t.userId === userId && !t.deletedAt);
  if (!trade) throw new Error('Trade record not found.');
  trade.deletedAt = nowIso();
  trade.updatedAt = nowIso();
  saveDatabase(db);

  const existingTimer = pendingPurges.get(tradeId);
  if (existingTimer) clearTimeout(existingTimer);
  const timer = setTimeout(() => {
    pendingPurges.delete(tradeId);
    void purgeDeletedTrade(userId, tradeId);
  }, 6500);
  pendingPurges.set(tradeId, timer);

  // Immediately delete the trade record from Supabase so refreshing never brings it back;
  // attachment storage blobs stay intact until the 6.5s Undo window expires.
  return syncDeleteTrade(userId, tradeId, []);
}

export function restoreTrade(userId: string, tradeId: string): Promise<boolean> {
  const timer = pendingPurges.get(tradeId);
  if (timer) {
    clearTimeout(timer);
    pendingPurges.delete(tradeId);
  }
  const db = loadDatabase();
  const trade = db.trades.find((t) => t.id === tradeId && t.userId === userId && Boolean(t.deletedAt));
  if (!trade) throw new Error('Deleted trade record not found.');
  trade.deletedAt = null;
  trade.updatedAt = nowIso();
  const executions = db.executions.filter((e) => e.userId === userId && e.tradeId === tradeId);
  const attachments = db.attachments.filter((a) => a.userId === userId && a.tradeId === tradeId);
  saveDatabase(db);
  return syncRestoreTrade(trade, executions, attachments);
}
