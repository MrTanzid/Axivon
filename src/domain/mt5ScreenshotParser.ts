import { z } from 'zod';
import type {
  StagedTradeCandidate,
  StagedTransactionCandidate,
} from '../types/import';
import type { ParsedMt5Report } from './mt5HtmlParser';
import { calculateNetPnl, roundMoney } from './metrics';
import { buildTradeFingerprint, parseMt5Timestamp } from './mt5Utils';

const screenshotTradeSchema = z.object({
  symbol: z.string().trim().min(1),
  side: z.enum(['buy', 'sell']),
  volumeLots: z.number().finite().positive(),
  entryPrice: z.number().finite().positive(),
  exitPrice: z.number().finite().positive(),
  openedAtRaw: z.string().nullable().optional(),
  closedAtRaw: z.string().trim().min(1),
  grossPnl: z.number().finite(),
  commission: z.number().finite().default(0),
  swap: z.number().finite().default(0),
  fees: z.number().finite().default(0),
  stopLoss: z.number().finite().positive().nullable().optional(),
  takeProfit: z.number().finite().positive().nullable().optional(),
  positionId: z.string().trim().nullable().optional(),
  confidence: z.enum(['high', 'medium', 'low']).default('medium'),
  uncertainFields: z.array(z.string()).default([]),
});

const screenshotTransactionSchema = z.object({
  transactionType: z.enum(['deposit', 'withdrawal', 'credit', 'fee', 'adjustment', 'other']),
  occurredAtRaw: z.string().trim().min(1),
  amount: z.number().finite(),
  description: z.string().trim().nullable().optional(),
  externalReference: z.string().trim().nullable().optional(),
});

export const screenshotResponseSchema = z.object({
  reportedClosedPnl: z.number().finite().nullable().optional(),
  trades: z.array(screenshotTradeSchema).default([]),
  transactions: z.array(screenshotTransactionSchema).default([]),
  warnings: z.array(z.string()).default([]),
  modelUsed: z.string().optional(),
});

export type ParsedScreenshotResponse = z.infer<typeof screenshotResponseSchema>;

export function parseMt5ScreenshotResult(
  rawPayload: unknown,
  accountId: string,
  timezone: string
): ParsedMt5Report & { modelUsed?: string } {
  const parsed = screenshotResponseSchema.parse(rawPayload);
  const warnings = [...parsed.warnings];
  const trades: StagedTradeCandidate[] = [];
  const transactions: StagedTransactionCandidate[] = [];
  let failedCount = 0;

  parsed.trades.forEach((row, idx) => {
    const symbol = row.symbol.toUpperCase().replace(/\s+/g, '');
    const closedIso = parseMt5Timestamp(row.closedAtRaw, timezone);
    if (!closedIso) {
      failedCount += 1;
      warnings.push(`Row ${idx + 1} (${symbol}): unreadable close timestamp "${row.closedAtRaw}".`);
      return;
    }

    let openedIso = row.openedAtRaw ? parseMt5Timestamp(row.openedAtRaw, timezone) : null;
    const rowWarnings: string[] = [];
    if (!openedIso) {
      openedIso = closedIso;
      rowWarnings.push('Open time not shown in mobile view; defaulted to close time.');
    } else if (new Date(openedIso).getTime() > new Date(closedIso).getTime()) {
      openedIso = closedIso;
      rowWarnings.push('Open time appeared after close time; aligned to close time.');
    }

    const uncertain = (row.uncertainFields ?? []).filter(
      (f) => f !== 'openedAtRaw' || Boolean(row.openedAtRaw)
    );
    if (uncertain.length > 0) {
      rowWarnings.push(`Check AI-extracted fields: ${uncertain.join(', ')}.`);
    }
    if (row.confidence === 'low') {
      rowWarnings.push('Low OCR confidence: verify numbers before importing.');
    }

    const volumeLots = Number(row.volumeLots.toFixed(4));
    const entryPrice = Number(row.entryPrice.toFixed(6));
    const exitPrice = Number(row.exitPrice.toFixed(6));
    const grossPnl = roundMoney(row.grossPnl);
    const commission = row.commission > 0 ? -roundMoney(row.commission) : roundMoney(row.commission);
    const swap = roundMoney(row.swap);
    const fees = row.fees > 0 ? -roundMoney(row.fees) : roundMoney(row.fees);
    const netPnl = calculateNetPnl(grossPnl, commission, swap, fees);
    const positionId = row.positionId ? row.positionId.replace(/^#/, '').trim() || null : null;

    trades.push({
      tempId: `scr-${idx + 1}`,
      symbol,
      side: row.side,
      openedAt: openedIso,
      closedAt: closedIso,
      entryPrice,
      exitPrice,
      volumeLots,
      grossPnl,
      commission,
      swap,
      fees,
      netPnl,
      externalPositionId: positionId,
      externalDealIds: positionId ? [positionId] : [],
      duplicateFingerprint: buildTradeFingerprint(
        accountId,
        symbol,
        row.side,
        openedIso,
        closedIso,
        volumeLots,
        entryPrice,
        exitPrice,
        positionId
      ),
      rowStatus: row.confidence === 'low' || uncertain.length > 0 ? 'warning' : 'valid',
      confidence: row.confidence,
      warnings: rowWarnings,
      errors: [],
      executions: [
        {
          externalDealId: null,
          externalOrderId: null,
          externalPositionId: positionId,
          executionRole: 'entry',
          side: row.side,
          occurredAt: openedIso,
          price: entryPrice,
          volumeLots,
          grossPnl: 0,
          commission: 0,
          swap: 0,
          fees: 0,
          sourceComment: 'MT5 mobile screenshot (AI)',
          rawPayload: { source: 'mt5_screenshot', confidence: row.confidence },
        },
        {
          externalDealId: positionId,
          externalOrderId: null,
          externalPositionId: positionId,
          executionRole: 'exit',
          side: row.side === 'buy' ? 'sell' : 'buy',
          occurredAt: closedIso,
          price: exitPrice,
          volumeLots,
          grossPnl,
          commission,
          swap,
          fees,
          sourceComment: 'MT5 mobile screenshot (AI)',
          rawPayload: { source: 'mt5_screenshot', confidence: row.confidence },
        },
      ],
    });
  });

  parsed.transactions.forEach((tx, idx) => {
    const occurredIso = parseMt5Timestamp(tx.occurredAtRaw, timezone);
    if (!occurredIso) {
      failedCount += 1;
      warnings.push(`Balance entry ${idx + 1}: unreadable timestamp "${tx.occurredAtRaw}".`);
      return;
    }
    const amount = roundMoney(
      tx.transactionType === 'withdrawal' || tx.transactionType === 'fee'
        ? -Math.abs(tx.amount)
        : tx.amount
    );
    const ref = tx.externalReference ? tx.externalReference.trim() : null;
    transactions.push({
      tempId: `scr-tx-${idx + 1}`,
      transactionType: tx.transactionType,
      occurredAt: occurredIso,
      amount,
      externalReference: ref,
      description: tx.description ?? `${tx.transactionType} (screenshot)`,
      duplicateFingerprint: `${accountId}|tx|${ref || 'none'}|${occurredIso.slice(0, 19)}|${amount.toFixed(2)}`,
      rowStatus: 'valid',
      warnings: [],
      rawPayload: { source: 'mt5_screenshot' },
    });
  });

  const parsedClosedPnl = roundMoney(trades.reduce((sum, t) => sum + t.netPnl, 0));

  return {
    parserName: parsed.modelUsed ? `NvidiaNimVisionMt5Adapter (${parsed.modelUsed})` : 'NvidiaNimVisionMt5Adapter',
    parserVersion: '1.0.0',
    totalRows: parsed.trades.length + parsed.transactions.length,
    skippedCount: 0,
    failedCount,
    reportedClosedPnl: parsed.reportedClosedPnl ?? null,
    parsedClosedPnl,
    trades,
    transactions,
    warnings,
    modelUsed: parsed.modelUsed,
  };
}
