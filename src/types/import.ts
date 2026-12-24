import type { TradeSide, TransactionType } from './journal';

export type ImportSourceType = 'mt5_html' | 'csv' | 'mt5_screenshot';
export type ImportBatchStatus =
  | 'created'
  | 'file_uploaded'
  | 'queued'
  | 'parsing'
  | 'needs_review'
  | 'ready_to_commit'
  | 'committing'
  | 'completed'
  | 'failed'
  | 'cancelled';

export type StagingRowStatus = 'valid' | 'duplicate' | 'warning' | 'invalid' | 'ignored';
export type StagingRecordType = 'deal' | 'order' | 'position' | 'balance_event' | 'unknown';

export interface CsvColumnMapping {
  timestamp: string;
  symbol: string;
  side: string;
  volume: string;
  price: string;
  profit?: string;
  commission?: string;
  swap?: string;
  fees?: string;
  dealId?: string;
  positionId?: string;
  entryType?: string;
  comment?: string;
  decimalSeparator: '.' | ',';
}

export interface NormalizedDeal {
  rowNumber: number;
  externalDealId: string | null;
  externalOrderId: string | null;
  externalPositionId: string | null;
  occurredAt: string;
  symbol: string;
  side: TradeSide;
  entryKind: 'in' | 'out' | 'in_out' | 'unknown';
  volumeLots: number;
  price: number;
  grossPnl: number;
  commission: number;
  swap: number;
  fees: number;
  comment: string | null;
  raw: Record<string, unknown>;
}

export interface StagedTradeCandidate {
  tempId: string;
  symbol: string;
  side: TradeSide;
  openedAt: string;
  closedAt: string;
  entryPrice: number;
  exitPrice: number;
  volumeLots: number;
  grossPnl: number;
  commission: number;
  swap: number;
  fees: number;
  netPnl: number;
  externalPositionId: string | null;
  externalDealIds: string[];
  duplicateFingerprint: string;
  rowStatus: StagingRowStatus;
  confidence?: 'high' | 'medium' | 'low';
  warnings: string[];
  errors: string[];
  executions: Array<{
    externalDealId: string | null;
    externalOrderId: string | null;
    externalPositionId: string | null;
    executionRole: 'entry' | 'exit' | 'partial_exit' | 'other';
    side: TradeSide;
    occurredAt: string;
    price: number;
    volumeLots: number;
    grossPnl: number;
    commission: number;
    swap: number;
    fees: number;
    sourceComment: string | null;
    rawPayload: Record<string, unknown>;
  }>;
}

export interface StagedTransactionCandidate {
  tempId: string;
  transactionType: TransactionType;
  occurredAt: string;
  amount: number;
  externalReference: string | null;
  description: string | null;
  duplicateFingerprint: string;
  rowStatus: StagingRowStatus;
  confidence?: 'high' | 'medium' | 'low';
  warnings: string[];
  rawPayload: Record<string, unknown>;
}

export interface ImportStagingRow {
  id: string;
  userId: string;
  importBatchId: string;
  rowNumber: number;
  recordType: StagingRecordType;
  rawData: Record<string, unknown>;
  normalizedData: Record<string, unknown>;
  rowStatus: StagingRowStatus;
  duplicateFingerprint: string | null;
  warnings: string[];
  errors: string[];
  linkedTradeId: string | null;
  createdAt: string;
}

export interface ImportBatch {
  id: string;
  userId: string;
  accountId: string;
  sourceType: ImportSourceType;
  originalFileName: string;
  storagePath: string;
  fileChecksum: string;
  parserName: string;
  parserVersion: string;
  selectedTimezone: string;
  status: ImportBatchStatus;
  attemptCount: number;
  totalRows: number;
  validTradeCount: number;
  importedCount: number;
  duplicateCount: number;
  skippedCount: number;
  failedCount: number;
  reportedClosedPnl: number | null;
  parsedClosedPnl: number;
  errorSummary: string | null;
  csvHeaders: string[];
  csvSampleRows: Record<string, string>[];
  csvMapping: CsvColumnMapping | null;
  rawFileText: string;
  stagedTrades: StagedTradeCandidate[];
  stagedTransactions: StagedTransactionCandidate[];
  startedAt: string;
  completedAt: string | null;
  createdAt: string;
}
