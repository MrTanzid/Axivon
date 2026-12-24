import * as cheerio from 'cheerio';
import type {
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

export interface ParsedMt5Report {
  parserName: string;
  parserVersion: string;
  totalRows: number;
  skippedCount: number;
  failedCount: number;
  reportedClosedPnl: number | null;
  parsedClosedPnl: number;
  trades: StagedTradeCandidate[];
  transactions: StagedTransactionCandidate[];
  warnings: string[];
}

function isSpreadsheetXml(input: string): boolean {
  const head = input.slice(0, 1200).toLowerCase();
  return (
    head.includes('<workbook') ||
    head.includes('schemas-microsoft-com:office:spreadsheet') ||
    (head.includes('<?xml') && head.includes('<row'))
  );
}

function extractMt5XmlRows(xml: string): string[][] {
  const $ = cheerio.load(xml, { xml: true });
  const rows: string[][] = [];

  $('Row, ss\\:Row').each((_, rowEl) => {
    const cells: string[] = [];
    $(rowEl)
      .children('Cell, ss\\:Cell')
      .each((__, cellEl) => {
        const $cell = $(cellEl);
        const indexAttr = $cell.attr('ss:Index') ?? $cell.attr('Index');
        if (indexAttr) {
          const targetIdx = Number(indexAttr) - 1;
          if (Number.isInteger(targetIdx) && targetIdx > cells.length) {
            while (cells.length < targetIdx) cells.push('');
          }
        }
        const text = $cell.text().replace(/\s+/g, ' ').trim();
        cells.push(text);
      });
    if (cells.some((c) => c.length > 0)) {
      rows.push(cells);
    }
  });

  return rows;
}

function extractMt5HtmlRows(html: string): string[][] {
  const $ = cheerio.load(html);
  const rows: string[][] = [];

  $('tr').each((_, tr) => {
    const cells = $(tr)
      .find('th, td')
      .map((__, el) => $(el).text().replace(/\s+/g, ' ').trim())
      .get();
    if (cells.length > 0) rows.push(cells);
  });

  return rows;
}

function parseMt5TableRows(
  rows: string[][],
  accountId: string,
  timezone: string,
  parserName: string
): ParsedMt5Report {
  const deals: NormalizedDeal[] = [];
  const transactions: StagedTransactionCandidate[] = [];
  const warnings: string[] = [];

  let section: 'unknown' | 'positions' | 'orders' | 'deals' | 'summary' = 'unknown';
  let headerMap: Record<string, number> = {};
  let totalRows = 0;
  let skippedCount = 0;
  let failedCount = 0;
  let reportedClosedPnl: number | null = null;

  rows.forEach((cells, rowIdx) => {
    if (cells.length === 0) return;
    const joined = cells.join(' ').toLowerCase();

    if (cells.length <= 2) {
      if (joined.includes('positions')) {
        section = 'positions';
        headerMap = {};
        return;
      }
      if (joined.includes('orders')) {
        section = 'orders';
        headerMap = {};
        return;
      }
      if (joined.includes('deals')) {
        section = 'deals';
        headerMap = {};
        return;
      }
      if (joined.includes('summary') || joined.includes('results')) {
        section = 'summary';
        headerMap = {};
        return;
      }
    }

    if (joined.includes('total net profit')) {
      const val = parseLocaleNumber(cells[cells.length - 1]);
      if (Number.isFinite(val)) reportedClosedPnl = val;
    }

    const isHeaderRow =
      cells.some((c) => c.toLowerCase() === 'time') &&
      cells.some((c) => c.toLowerCase() === 'type') &&
      (cells.some((c) => c.toLowerCase() === 'deal') ||
        cells.some((c) => c.toLowerCase() === 'order') ||
        cells.some((c) => c.toLowerCase() === 'position'));

    if (isHeaderRow) {
      headerMap = {};
      cells.forEach((col, i) => {
        headerMap[col.toLowerCase()] = i;
      });
      if (headerMap['deal'] !== undefined) section = 'deals';
      else if (headerMap['order'] !== undefined && headerMap['deal'] === undefined) section = 'orders';
      return;
    }

    if (section === 'orders' || section === 'positions') {
      if (cells.length >= 4 && headerMap['time'] !== undefined) {
        skippedCount += 1;
        totalRows += 1;
      }
      return;
    }

    if (section !== 'deals') return;

    const timeText = cells[headerMap['time'] ?? 0] ?? '';
    const dealId = cells[headerMap['deal'] ?? 1] ?? '';
    const symbol = cells[headerMap['symbol'] ?? 2] ?? '';
    const typeText = cells[headerMap['type'] ?? 3] ?? '';
    const dirText = cells[headerMap['direction'] ?? 4] ?? '';
    const volumeText = cells[headerMap['volume'] ?? 5] ?? '';
    const priceText = cells[headerMap['price'] ?? 6] ?? '';
    const orderId = headerMap['order'] !== undefined ? cells[headerMap['order']] : '';
    const commissionText = headerMap['commission'] !== undefined ? cells[headerMap['commission']] : '0';
    const feeText = headerMap['fee'] !== undefined ? cells[headerMap['fee']] : '0';
    const swapText = headerMap['swap'] !== undefined ? cells[headerMap['swap']] : '0';
    const profitText = headerMap['profit'] !== undefined ? cells[headerMap['profit']] : '0';
    const commentText = headerMap['comment'] !== undefined ? cells[headerMap['comment']] : '';

    const occurredAt = parseMt5Timestamp(timeText, timezone);
    if (!occurredAt) return;

    totalRows += 1;
    const typeLower = typeText.toLowerCase();

    if (typeLower === 'balance' || typeLower === 'credit' || typeLower === 'charge') {
      const amount = parseLocaleNumber(profitText);
      const txType = classifyBalanceType(`${typeText} ${commentText}`, amount);
      transactions.push({
        tempId: `tx-${dealId || rowIdx}`,
        transactionType: txType,
        occurredAt,
        amount: roundMoney(amount),
        externalReference: dealId || null,
        description: commentText || typeText,
        duplicateFingerprint: `${accountId}|tx|${dealId || 'none'}|${occurredAt.slice(0, 19)}|${amount.toFixed(2)}`,
        rowStatus: 'valid',
        warnings: [],
        rawPayload: { timeText, dealId, typeText, amount, commentText },
      });
      return;
    }

    const side = normalizeSide(typeText);
    const volumeLots = parseLocaleNumber(volumeText);
    const price = parseLocaleNumber(priceText);

    if (!side || !symbol || volumeLots <= 0 || price <= 0) {
      failedCount += 1;
      warnings.push(`Row ${rowIdx + 1}: could not parse deal "${typeText} ${symbol}".`);
      return;
    }

    const positionMatch = /#(\d+)/.exec(commentText);
    const positionId =
      (headerMap['position'] !== undefined ? cells[headerMap['position']] : '') ||
      positionMatch?.[1] ||
      null;

    deals.push({
      rowNumber: rowIdx + 1,
      externalDealId: dealId || null,
      externalOrderId: orderId || null,
      externalPositionId: positionId,
      occurredAt,
      symbol: symbol.trim().toUpperCase(),
      side,
      entryKind: normalizeEntryKind(dirText),
      volumeLots,
      price,
      grossPnl: roundMoney(parseLocaleNumber(profitText)),
      commission: roundMoney(normalizeCostToNegative(parseLocaleNumber(commissionText))),
      swap: roundMoney(parseLocaleNumber(swapText)),
      fees: roundMoney(normalizeCostToNegative(parseLocaleNumber(feeText))),
      comment: commentText || null,
      raw: { timeText, dealId, symbol, typeText, dirText, volumeText, priceText, profitText },
    });
  });

  const trades = groupDealsIntoTrades(deals, accountId);
  const parsedClosedPnl = roundMoney(trades.reduce((sum, t) => sum + t.netPnl, 0));

  return {
    parserName,
    parserVersion: '1.0.0',
    totalRows,
    skippedCount,
    failedCount,
    reportedClosedPnl,
    parsedClosedPnl,
    trades,
    transactions,
    warnings,
  };
}

export function parseMt5XmlReport(
  xml: string,
  accountId: string,
  timezone = 'UTC'
): ParsedMt5Report {
  return parseMt5TableRows(extractMt5XmlRows(xml), accountId, timezone, 'Mt5XmlReportAdapter');
}

export function parseMt5HtmlReport(
  htmlOrXml: string,
  accountId: string,
  timezone = 'UTC'
): ParsedMt5Report {
  if (isSpreadsheetXml(htmlOrXml)) {
    return parseMt5XmlReport(htmlOrXml, accountId, timezone);
  }
  return parseMt5TableRows(
    extractMt5HtmlRows(htmlOrXml),
    accountId,
    timezone,
    'Mt5HtmlReportAdapter'
  );
}
