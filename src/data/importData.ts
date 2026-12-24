import type {
  CsvColumnMapping,
  ImportBatch,
  ImportSourceType,
  StagedTradeCandidate,
} from '../types/import';
import type { AccountTransaction, Trade, TradeExecution } from '../types/journal';
import { computeTextChecksum, markImportDuplicates } from '../domain/importPipeline';
import { calculateNetPnl, roundMoney } from '../domain/metrics';
import { parseMt5ScreenshotResult } from '../domain/mt5ScreenshotParser';
import { buildTradeFingerprint } from '../domain/mt5Utils';
import { optimizeScreenshot } from '../domain/screenshotCompress';
import { validateScreenshotFiles } from '../domain/validation';
import { createId, loadDatabase, nowIso, saveDatabase } from './storage';
import { applyParsedResultToBatch, stageImportBatch } from './importStaging';
import { getSupabaseClient } from './supabaseClient';
import {
  syncImportBatch,
  syncImportCommit,
  syncUndoImportBatch,
} from './supabaseSync';
import { findDuplicateAccountTransactions, removeDuplicateAccountTransactions } from './accountData';

export function createAndAnalyzeImportBatch(
  userId: string,
  accountId: string,
  fileName: string,
  fileText: string,
  timezone: string,
  sourceTypeOverride?: ImportSourceType
): ImportBatch {
  const db = loadDatabase();
  const account = db.accounts.find((a) => a.id === accountId && a.userId === userId);
  if (!account) throw new Error('Target account profile not found.');

  const sourceType: ImportSourceType =
    sourceTypeOverride ?? (fileName.toLowerCase().endsWith('.csv') ? 'csv' : 'mt5_html');

  const id = createId();
  const ts = nowIso();
  const batch: ImportBatch = {
    id,
    userId,
    accountId,
    sourceType,
    originalFileName: fileName,
    storagePath: `${userId}/${accountId}/${id}/${fileName}`,
    fileChecksum: computeTextChecksum(fileText),
    parserName: sourceType === 'csv' ? 'GenericCsvAdapter' : 'Mt5HtmlReportAdapter',
    parserVersion: '1.0.0',
    selectedTimezone: timezone || account.timezone || 'UTC',
    status: 'parsing',
    attemptCount: 1,
    totalRows: 0,
    validTradeCount: 0,
    importedCount: 0,
    duplicateCount: 0,
    skippedCount: 0,
    failedCount: 0,
    reportedClosedPnl: null,
    parsedClosedPnl: 0,
    errorSummary: null,
    csvHeaders: [],
    csvSampleRows: [],
    csvMapping: null,
    rawFileText: fileText,
    stagedTrades: [],
    stagedTransactions: [],
    startedAt: ts,
    completedAt: null,
    createdAt: ts,
  };

  stageImportBatch(batch, db);
  db.importBatches.push(batch);
  saveDatabase(db);
  syncImportBatch(batch, true);
  return batch;
}

export async function createAndAnalyzeScreenshotImportBatch(
  userId: string,
  accountId: string,
  files: File[],
  timezone: string
): Promise<ImportBatch> {
  const validationError = validateScreenshotFiles(files);
  if (validationError) throw new Error(validationError);

  const db = loadDatabase();
  const account = db.accounts.find((a) => a.id === accountId && a.userId === userId);
  if (!account) throw new Error('Target account profile not found.');

  const selectedTimezone = timezone || account.timezone || 'UTC';
  const optimizedImages = await Promise.all(
    files.map(async (file) => {
      const opt = await optimizeScreenshot(file);
      return {
        name: file.name,
        mimeType: opt.type as 'image/png' | 'image/jpeg' | 'image/webp',
        base64Data: opt.dataUrl,
      };
    })
  );

  const supabase = getSupabaseClient();
  let accessToken: string | undefined;
  if (supabase) {
    const { data } = await supabase.auth.getSession();
    accessToken = data.session?.access_token;
  }

  const response = await fetch('/api/parse-mt5-screenshot', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
    },
    body: JSON.stringify({
      images: optimizedImages,
      timezone: selectedTimezone,
      accountCurrency: account.currency,
    }),
  });

  const payload = (await response.json().catch(() => ({}))) as Record<string, unknown>;
  if (!response.ok) {
    const msg =
      typeof payload.error === 'string' && payload.error
        ? payload.error
        : `AI screenshot analysis failed (HTTP ${response.status}).`;
    throw new Error(msg);
  }

  const parsed = parseMt5ScreenshotResult(payload, accountId, selectedTimezone);

  const id = createId();
  const ts = nowIso();
  const displayName =
    files.length === 1
      ? files[0].name
      : `${files[0].name} (+${files.length - 1} more)`;
  const checksumInput = optimizedImages
    .map((img) => `${img.name}:${img.base64Data.slice(0, 128)}:${img.base64Data.length}`)
    .join('|');

  const batch: ImportBatch = {
    id,
    userId,
    accountId,
    sourceType: 'mt5_screenshot',
    originalFileName: displayName,
    // Screenshots are ephemeral (AI extraction only) and are never stored in Storage or localStorage
    storagePath: '',
    fileChecksum: computeTextChecksum(checksumInput),
    parserName: parsed.parserName,
    parserVersion: parsed.parserVersion,
    selectedTimezone,
    status: 'parsing',
    attemptCount: 1,
    totalRows: 0,
    validTradeCount: 0,
    importedCount: 0,
    duplicateCount: 0,
    skippedCount: 0,
    failedCount: 0,
    reportedClosedPnl: null,
    parsedClosedPnl: 0,
    errorSummary: null,
    csvHeaders: [],
    csvSampleRows: [],
    csvMapping: null,
    rawFileText: '',
    stagedTrades: [],
    stagedTransactions: [],
    startedAt: ts,
    completedAt: null,
    createdAt: ts,
  };

  applyParsedResultToBatch(
    batch,
    parsed,
    db,
    'No closed MT5 trades or balance events were detected in the uploaded screenshot(s).'
  );
  db.importBatches.push(batch);
  saveDatabase(db);
  syncImportBatch(batch, false);
  return batch;
}

export function getImportBatch(userId: string, batchId: string): ImportBatch | null {
  const db = loadDatabase();
  return db.importBatches.find((b) => b.id === batchId && b.userId === userId) ?? null;
}

export function listImportBatches(userId: string, accountId?: string | 'all'): ImportBatch[] {
  const db = loadDatabase();
  return db.importBatches
    .filter((b) => b.userId === userId && (!accountId || accountId === 'all' || b.accountId === accountId))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function updateImportBatchSettings(
  userId: string,
  batchId: string,
  updates: { timezone?: string; csvMapping?: CsvColumnMapping | null; sourceType?: ImportSourceType }
): ImportBatch {
  const db = loadDatabase();
  const batch = db.importBatches.find((b) => b.id === batchId && b.userId === userId);
  if (!batch) throw new Error('Import batch not found.');
  if (batch.status === 'completed' || batch.status === 'cancelled') {
    throw new Error('Completed or cancelled imports cannot be re-staged.');
  }
  if (updates.timezone) batch.selectedTimezone = updates.timezone;
  if (updates.csvMapping !== undefined) batch.csvMapping = updates.csvMapping;
  if (updates.sourceType) batch.sourceType = updates.sourceType;
  batch.attemptCount += 1;
  stageImportBatch(batch, db);
  saveDatabase(db);
  syncImportBatch(batch, false);
  return batch;
}

export async function confirmImportBatch(userId: string, batchId: string): Promise<ImportBatch> {
  const db = loadDatabase();
  const batch = db.importBatches.find((b) => b.id === batchId && b.userId === userId);
  if (!batch) throw new Error('Import batch not found.');
  if (batch.status === 'completed') return batch;
  if (batch.status === 'cancelled') throw new Error('Cancelled import cannot be committed.');

  const account = db.accounts.find((a) => a.id === batch.accountId && a.userId === userId);
  if (!account) throw new Error('Target account no longer exists.');

  const ts = nowIso();
  const dedup = markImportDuplicates(
    batch.accountId,
    batch.stagedTrades,
    batch.stagedTransactions,
    db.trades,
    db.executions,
    db.transactions
  );

  const newTrades: Trade[] = [];
  const newExecutions: TradeExecution[] = [];
  const newTransactions: AccountTransaction[] = [];

  for (const cand of dedup.trades) {
    if (
      cand.rowStatus === 'duplicate' ||
      cand.rowStatus === 'invalid' ||
      cand.rowStatus === 'ignored'
    ) {
      continue;
    }
    const tradeId = createId();
    newTrades.push({
      id: tradeId,
      userId,
      accountId: batch.accountId,
      strategyId: null,
      importBatchId: batch.id,
      source: 'mt5_import',
      symbol: cand.symbol,
      side: cand.side,
      status: 'closed',
      openedAt: cand.openedAt,
      closedAt: cand.closedAt,
      sourceTimezone: batch.selectedTimezone,
      entryPrice: cand.entryPrice,
      exitPrice: cand.exitPrice,
      volumeLots: cand.volumeLots,
      stopLoss: null,
      takeProfit: null,
      grossPnl: cand.grossPnl,
      commission: cand.commission,
      swap: cand.swap,
      fees: cand.fees,
      netPnl: cand.netPnl,
      plannedRiskAmount: null,
      rMultiple: null,
      preTradeEmotion: null,
      postTradeEmotion: null,
      disciplineScore: null,
      sessionLabel: null,
      notes: null,
      externalPositionId: cand.externalPositionId,
      externalTradeRef: cand.externalDealIds[0] ?? null,
      editedAfterImport: false,
      tagIds: [],
      deletedAt: null,
      createdAt: ts,
      updatedAt: ts,
    });

    for (const ex of cand.executions) {
      newExecutions.push({
        id: createId(),
        userId,
        tradeId,
        externalDealId: ex.externalDealId,
        externalOrderId: ex.externalOrderId,
        externalPositionId: ex.externalPositionId,
        executionRole: ex.executionRole,
        side: ex.side,
        occurredAt: ex.occurredAt,
        price: ex.price,
        volumeLots: ex.volumeLots,
        grossPnl: ex.grossPnl,
        commission: ex.commission,
        swap: ex.swap,
        fees: ex.fees,
        sourceComment: ex.sourceComment,
        rawPayload: ex.rawPayload,
        createdAt: ts,
      });
    }
  }

  for (const tx of dedup.transactions) {
    if (tx.rowStatus === 'duplicate' || tx.rowStatus === 'invalid' || tx.rowStatus === 'ignored') {
      continue;
    }
    newTransactions.push({
      id: createId(),
      userId,
      accountId: batch.accountId,
      importBatchId: batch.id,
      transactionType: tx.transactionType,
      occurredAt: tx.occurredAt,
      amount: tx.amount,
      currency: account.currency,
      externalReference: tx.externalReference,
      description: tx.description,
      rawPayload: tx.rawPayload,
      createdAt: ts,
    });
  }

  db.trades.push(...newTrades);
  db.executions.push(...newExecutions);
  db.transactions.push(...newTransactions);

  batch.stagedTrades = dedup.trades;
  batch.stagedTransactions = dedup.transactions;
  batch.duplicateCount = dedup.duplicateCount;
  batch.importedCount = newTrades.length + newTransactions.length;
  batch.status = 'completed';
  batch.completedAt = ts;
  saveDatabase(db);
  syncImportCommit(batch, newTrades, newExecutions, newTransactions);

  // Auto-prune any pre-existing duplicate balance rows left over from earlier
  // imports so re-importing doesn't double-count the account balance.
  try {
    const dupes = findDuplicateAccountTransactions(userId, batch.accountId);
    await removeDuplicateAccountTransactions(userId, dupes);
  } catch {
    // Non-fatal: local commit already succeeded.
  }

  return batch;
}

export function toggleStagedTradeSkip(
  userId: string,
  batchId: string,
  tempId: string
): ImportBatch {
  const db = loadDatabase();
  const batch = db.importBatches.find((b) => b.id === batchId && b.userId === userId);
  if (!batch) throw new Error('Import batch not found.');
  if (batch.status === 'completed' || batch.status === 'cancelled') {
    throw new Error('Completed or cancelled imports cannot be modified.');
  }

  batch.stagedTrades = batch.stagedTrades.map((row) => {
    if (row.tempId !== tempId || row.rowStatus === 'duplicate' || row.rowStatus === 'invalid') {
      return row;
    }
    const nextStatus =
      row.rowStatus === 'ignored'
        ? row.confidence === 'low'
          ? 'warning'
          : 'valid'
        : 'ignored';
    return { ...row, rowStatus: nextStatus };
  });

  batch.validTradeCount = batch.stagedTrades.filter(
    (t) => t.rowStatus !== 'duplicate' && t.rowStatus !== 'invalid' && t.rowStatus !== 'ignored'
  ).length;
  batch.parsedClosedPnl = roundMoney(
    batch.stagedTrades
      .filter((t) => t.rowStatus !== 'duplicate' && t.rowStatus !== 'invalid' && t.rowStatus !== 'ignored')
      .reduce((sum, t) => sum + t.netPnl, 0)
  );
  saveDatabase(db);
  syncImportBatch(batch, false);
  return batch;
}

export function updateStagedTradeCandidate(
  userId: string,
  batchId: string,
  tempId: string,
  patch: Partial<
    Pick<
      StagedTradeCandidate,
      'symbol' | 'side' | 'volumeLots' | 'entryPrice' | 'exitPrice' | 'grossPnl'
    >
  >
): ImportBatch {
  const db = loadDatabase();
  const batch = db.importBatches.find((b) => b.id === batchId && b.userId === userId);
  if (!batch) throw new Error('Import batch not found.');
  if (batch.status === 'completed' || batch.status === 'cancelled') {
    throw new Error('Completed or cancelled imports cannot be modified.');
  }

  const updatedCandidates = batch.stagedTrades.map((row) => {
    if (row.tempId !== tempId) return row;
    const symbol = (patch.symbol ?? row.symbol).trim().toUpperCase();
    const side = patch.side ?? row.side;
    const volumeLots =
      patch.volumeLots !== undefined && patch.volumeLots > 0
        ? Number(patch.volumeLots.toFixed(4))
        : row.volumeLots;
    const entryPrice =
      patch.entryPrice !== undefined && patch.entryPrice > 0
        ? Number(patch.entryPrice.toFixed(6))
        : row.entryPrice;
    const exitPrice =
      patch.exitPrice !== undefined && patch.exitPrice > 0
        ? Number(patch.exitPrice.toFixed(6))
        : row.exitPrice;
    const grossPnl =
      patch.grossPnl !== undefined && Number.isFinite(patch.grossPnl)
        ? roundMoney(patch.grossPnl)
        : row.grossPnl;
    const netPnl = calculateNetPnl(grossPnl, row.commission, row.swap, row.fees);

    return {
      ...row,
      symbol,
      side,
      volumeLots,
      entryPrice,
      exitPrice,
      grossPnl,
      netPnl,
      rowStatus: row.rowStatus === 'ignored' ? ('ignored' as const) : ('valid' as const),
      duplicateFingerprint: buildTradeFingerprint(
        batch.accountId,
        symbol,
        side,
        row.openedAt,
        row.closedAt,
        volumeLots,
        entryPrice,
        exitPrice,
        row.externalPositionId
      ),
      executions: row.executions.map((ex, i) => ({
        ...ex,
        side: i === 0 ? side : side === 'buy' ? 'sell' : 'buy',
        price: i === 0 ? entryPrice : exitPrice,
        volumeLots,
        grossPnl: i === 0 ? 0 : grossPnl,
      })),
    };
  });

  const nonIgnored = updatedCandidates.filter((t) => t.rowStatus !== 'ignored');
  const dedup = markImportDuplicates(
    batch.accountId,
    nonIgnored.map((t) => ({
      ...t,
      rowStatus: t.confidence === 'low' ? ('warning' as const) : ('valid' as const),
      warnings: t.warnings.filter(
        (w) =>
          w !== 'Matches an already-imported trade in this account.' &&
          w !== 'Duplicate trade across uploaded files/screenshots.'
      ),
    })),
    batch.stagedTransactions,
    db.trades,
    db.executions,
    db.transactions
  );

  const dedupMap = new Map(dedup.trades.map((t) => [t.tempId, t]));
  batch.stagedTrades = updatedCandidates.map((t) =>
    t.rowStatus === 'ignored' ? t : dedupMap.get(t.tempId) ?? t
  );
  batch.duplicateCount = dedup.duplicateCount;
  batch.validTradeCount = batch.stagedTrades.filter(
    (t) => t.rowStatus !== 'duplicate' && t.rowStatus !== 'invalid' && t.rowStatus !== 'ignored'
  ).length;
  batch.parsedClosedPnl = roundMoney(
    batch.stagedTrades
      .filter((t) => t.rowStatus !== 'duplicate' && t.rowStatus !== 'invalid' && t.rowStatus !== 'ignored')
      .reduce((sum, t) => sum + t.netPnl, 0)
  );
  saveDatabase(db);
  syncImportBatch(batch, false);
  return batch;
}

export function cancelImportBatch(userId: string, batchId: string): ImportBatch {
  const db = loadDatabase();
  const batch = db.importBatches.find((b) => b.id === batchId && b.userId === userId);
  if (!batch) throw new Error('Import batch not found.');
  if (batch.status === 'completed') throw new Error('Completed import cannot be cancelled; use undo.');
  batch.status = 'cancelled';
  batch.completedAt = nowIso();
  saveDatabase(db);
  syncImportBatch(batch, false);
  return batch;
}

export function canUndoImportBatch(userId: string, batchId: string): boolean {
  const db = loadDatabase();
  const batchTrades = db.trades.filter((t) => t.userId === userId && t.importBatchId === batchId && !t.deletedAt);
  if (batchTrades.some((t) => t.editedAfterImport || t.notes || t.tagIds.length > 0 || t.strategyId)) {
    return false;
  }
  const tradeIds = new Set(batchTrades.map((t) => t.id));
  return !db.attachments.some((a) => tradeIds.has(a.tradeId));
}

export function undoImportBatch(userId: string, batchId: string): Promise<boolean> {
  if (!canUndoImportBatch(userId, batchId)) {
    throw new Error('Cannot undo import because one or more imported trades were edited or annotated.');
  }
  const db = loadDatabase();
  const batch = db.importBatches.find((b) => b.id === batchId && b.userId === userId);
  if (!batch) throw new Error('Import batch not found.');

  const tradeIds = new Set(
    db.trades.filter((t) => t.userId === userId && t.importBatchId === batchId).map((t) => t.id)
  );
  db.trades = db.trades.filter((t) => !(t.userId === userId && t.importBatchId === batchId));
  db.executions = db.executions.filter((e) => !tradeIds.has(e.tradeId));
  db.transactions = db.transactions.filter(
    (tx) => !(tx.userId === userId && tx.importBatchId === batchId)
  );
  batch.status = 'cancelled';
  batch.importedCount = 0;
  saveDatabase(db);
  return syncUndoImportBatch(batch);
}
