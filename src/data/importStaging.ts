import type { ImportBatch } from '../types/import';
import { markImportDuplicates } from '../domain/importPipeline';
import { inspectCsvStructure, parseCsvWithMapping } from '../domain/mt5CsvParser';
import { parseMt5HtmlReport, type ParsedMt5Report } from '../domain/mt5HtmlParser';
import type { JournalDatabase } from './storage';

export function applyParsedResultToBatch(
  batch: ImportBatch,
  parsed: Omit<ParsedMt5Report, 'reportedClosedPnl'> & { reportedClosedPnl?: number | null },
  db: JournalDatabase,
  emptyFailureMessage: string
): ImportBatch {
  const dedup = markImportDuplicates(
    batch.accountId,
    parsed.trades,
    parsed.transactions,
    db.trades,
    db.executions,
    db.transactions
  );
  batch.parserName = parsed.parserName;
  batch.parserVersion = parsed.parserVersion;
  batch.totalRows = parsed.totalRows;
  batch.skippedCount = parsed.skippedCount;
  batch.failedCount = parsed.failedCount;
  batch.reportedClosedPnl = parsed.reportedClosedPnl ?? null;
  batch.parsedClosedPnl = parsed.parsedClosedPnl;
  batch.stagedTrades = dedup.trades;
  batch.stagedTransactions = dedup.transactions;
  batch.duplicateCount = dedup.duplicateCount;
  batch.validTradeCount = dedup.trades.filter(
    (t) => t.rowStatus !== 'duplicate' && t.rowStatus !== 'invalid' && t.rowStatus !== 'ignored'
  ).length;
  batch.errorSummary = parsed.warnings.length > 0 ? parsed.warnings.slice(0, 3).join(' ') : null;
  batch.status =
    dedup.trades.length === 0 && parsed.transactions.length === 0 ? 'failed' : 'needs_review';
  if (batch.status === 'failed' && !batch.errorSummary) {
    batch.errorSummary = emptyFailureMessage;
  }
  return batch;
}

export function stageImportBatch(batch: ImportBatch, db: JournalDatabase): ImportBatch {
  if (batch.sourceType === 'mt5_screenshot') {
    return batch;
  }

  if (batch.sourceType === 'mt5_html') {
    const parsed = parseMt5HtmlReport(batch.rawFileText, batch.accountId, batch.selectedTimezone);
    return applyParsedResultToBatch(
      batch,
      parsed,
      db,
      'No executed MT5 deals or balance events were found in this HTML report.'
    );
  }

  const inspection = inspectCsvStructure(batch.rawFileText);
  batch.csvHeaders = inspection.headers;
  batch.csvSampleRows = inspection.sampleRows;
  const mapping = batch.csvMapping ?? inspection.suggestedMapping;
  batch.csvMapping = mapping;

  if (!mapping) {
    batch.status = 'needs_review';
    batch.errorSummary = 'Could not auto-detect all required CSV columns. Map your columns below.';
    batch.stagedTrades = [];
    batch.stagedTransactions = [];
    return batch;
  }

  const parsed = parseCsvWithMapping(
    batch.rawFileText,
    batch.accountId,
    mapping,
    batch.selectedTimezone
  );
  applyParsedResultToBatch(
    batch,
    parsed,
    db,
    'No trades or transactions were parsed from this CSV file.'
  );
  batch.status = 'needs_review';
  return batch;
}
