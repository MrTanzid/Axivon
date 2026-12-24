import type {
  CsvColumnMapping,
  NormalizedDeal,
  StagedTradeCandidate,
  StagedTransactionCandidate,
} from '../types/import';
import {
  classifyBalanceType,
  groupDealsIntoTrades,
  normalizeEntryKind,
  normalizeSide,
  parseLocaleNumber,
  parseMt5Timestamp,
} from './mt5Utils';
import { normalizeCostToNegative } from './formatters';
import { roundMoney } from './metrics';

export interface ParsedCsvPreview {
  headers: string[];
  sampleRows: Record<string, string>[];
  suggestedMapping: CsvColumnMapping | null;
}

export interface ParsedCsvReport {
  parserName: string;
  parserVersion: string;
  totalRows: number;
  skippedCount: number;
  failedCount: number;
  parsedClosedPnl: number;
  trades: StagedTradeCandidate[];
  transactions: StagedTransactionCandidate[];
  warnings: string[];
}

function detectDelimiter(text: string): string {
  const firstLine = text.split(/\r?\n/)[0] ?? '';
  const counts = [',', ';', '\t'].map((d) => ({ d, n: firstLine.split(d).length }));
  counts.sort((a, b) => b.n - a.n);
  return counts[0]?.n > 1 ? counts[0].d : ',';
}

export function tokenizeCsv(text: string): string[][] {
  const clean = text.replace(/^\uFEFF/, '').trim();
  if (!clean) return [];
  const delimiter = detectDelimiter(clean);
  const rows: string[][] = [];
  let current: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < clean.length; i += 1) {
    const ch = clean[i];
    const next = clean[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        field += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === delimiter) {
      current.push(field.trim());
      field = '';
    } else if (ch === '\r' || ch === '\n') {
      if (ch === '\r' && next === '\n') i += 1;
      current.push(field.trim());
      if (current.some((c) => c.length > 0)) rows.push(current);
      current = [];
      field = '';
    } else {
      field += ch;
    }
  }

  current.push(field.trim());
  if (current.some((c) => c.length > 0)) rows.push(current);
  return rows;
}

function findHeader(headers: string[], candidates: string[]): string | undefined {
  const lower = headers.map((h) => h.toLowerCase().trim());
  for (const cand of candidates) {
    const idx = lower.indexOf(cand);
    if (idx !== -1) return headers[idx];
  }
  return undefined;
}

export function inspectCsvStructure(text: string): ParsedCsvPreview {
  const rows = tokenizeCsv(text);
  if (rows.length < 2) {
    return { headers: rows[0] ?? [], sampleRows: [], suggestedMapping: null };
  }

  const headers = rows[0];
  const sampleRows = rows.slice(1, 6).map((r) => {
    const obj: Record<string, string> = {};
    headers.forEach((h, idx) => {
      obj[h] = r[idx] ?? '';
    });
    return obj;
  });

  const timestamp = findHeader(headers, ['time', 'date', 'timestamp', 'open time', 'closed at']);
  const symbol = findHeader(headers, ['symbol', 'instrument', 'pair', 'asset']);
  const side = findHeader(headers, ['type', 'side', 'direction', 'action']);
  const volume = findHeader(headers, ['volume', 'lots', 'size', 'qty', 'quantity']);
  const price = findHeader(headers, ['price', 'open price', 'entry price', 'fill price']);

  const suggestedMapping: CsvColumnMapping | null =
    timestamp && symbol && side && volume && price
      ? {
          timestamp,
          symbol,
          side,
          volume,
          price,
          profit: findHeader(headers, ['profit', 'pnl', 'gross pnl', 'net profit']),
          commission: findHeader(headers, ['commission', 'commissions']),
          swap: findHeader(headers, ['swap', 'swaps']),
          fees: findHeader(headers, ['fee', 'fees']),
          dealId: findHeader(headers, ['deal', 'deal id', 'ticket', 'id']),
          positionId: findHeader(headers, ['position', 'position id', 'pos id']),
          entryType: findHeader(headers, ['direction', 'entry', 'in/out', 'entry type']),
          comment: findHeader(headers, ['comment', 'notes']),
          decimalSeparator: '.',
        }
      : null;

  return { headers, sampleRows, suggestedMapping };
}

export function parseCsvWithMapping(
  text: string,
  accountId: string,
  mapping: CsvColumnMapping,
  timezone = 'UTC'
): ParsedCsvReport {
  const rows = tokenizeCsv(text);
  if (rows.length < 2) {
    return {
      parserName: 'GenericCsvAdapter',
      parserVersion: '1.0.0',
      totalRows: 0,
      skippedCount: 0,
      failedCount: 0,
      parsedClosedPnl: 0,
      trades: [],
      transactions: [],
      warnings: ['CSV file has no data rows.'],
    };
  }

  const headers = rows[0];
  const idxOf = (col?: string) => (col ? headers.indexOf(col) : -1);
  const deals: NormalizedDeal[] = [];
  const transactions: StagedTransactionCandidate[] = [];
  const warnings: string[] = [];
  let failedCount = 0;

  rows.slice(1).forEach((row, i) => {
    const get = (col?: string) => {
      const idx = idxOf(col);
      return idx >= 0 ? (row[idx] ?? '') : '';
    };

    const rawTime = get(mapping.timestamp);
    const occurredAt = parseMt5Timestamp(rawTime, timezone);
    const rawSide = get(mapping.side);
    const rawSymbol = get(mapping.symbol);

    if (!occurredAt) {
      failedCount += 1;
      warnings.push(`Row ${i + 2}: invalid timestamp "${rawTime}".`);
      return;
    }

    const sideLower = rawSide.toLowerCase();
    if (sideLower === 'balance' || sideLower === 'deposit' || sideLower === 'withdrawal' || sideLower === 'credit') {
      const amount = parseLocaleNumber(get(mapping.profit), mapping.decimalSeparator);
      const comment = get(mapping.comment);
      const dealId = get(mapping.dealId) || null;
      transactions.push({
        tempId: `csv-tx-${i + 2}`,
        transactionType: classifyBalanceType(`${rawSide} ${comment}`, amount),
        occurredAt,
        amount: roundMoney(amount),
        externalReference: dealId,
        description: comment || rawSide,
        duplicateFingerprint: `${accountId}|tx|${dealId || 'none'}|${occurredAt.slice(0, 19)}|${amount.toFixed(2)}`,
        rowStatus: 'valid',
        warnings: [],
        rawPayload: { rawTime, rawSide, amount, comment },
      });
      return;
    }

    const side = normalizeSide(rawSide);
    const volumeLots = parseLocaleNumber(get(mapping.volume), mapping.decimalSeparator);
    const price = parseLocaleNumber(get(mapping.price), mapping.decimalSeparator);

    if (!side || !rawSymbol || volumeLots <= 0 || price <= 0) {
      failedCount += 1;
      warnings.push(`Row ${i + 2}: invalid side, symbol, volume, or price.`);
      return;
    }

    deals.push({
      rowNumber: i + 2,
      externalDealId: get(mapping.dealId) || null,
      externalOrderId: null,
      externalPositionId: get(mapping.positionId) || null,
      occurredAt,
      symbol: rawSymbol.trim().toUpperCase(),
      side,
      entryKind: normalizeEntryKind(get(mapping.entryType)),
      volumeLots,
      price,
      grossPnl: roundMoney(parseLocaleNumber(get(mapping.profit), mapping.decimalSeparator)),
      commission: roundMoney(
        normalizeCostToNegative(parseLocaleNumber(get(mapping.commission), mapping.decimalSeparator))
      ),
      swap: roundMoney(parseLocaleNumber(get(mapping.swap), mapping.decimalSeparator)),
      fees: roundMoney(
        normalizeCostToNegative(parseLocaleNumber(get(mapping.fees), mapping.decimalSeparator))
      ),
      comment: get(mapping.comment) || null,
      raw: Object.fromEntries(headers.map((h, idx) => [h, row[idx] ?? ''])),
    });
  });

  const trades = groupDealsIntoTrades(deals, accountId);
  const parsedClosedPnl = roundMoney(trades.reduce((sum, t) => sum + t.netPnl, 0));

  return {
    parserName: 'GenericCsvAdapter',
    parserVersion: '1.0.0',
    totalRows: rows.length - 1,
    skippedCount: 0,
    failedCount,
    parsedClosedPnl,
    trades,
    transactions,
    warnings,
  };
}
