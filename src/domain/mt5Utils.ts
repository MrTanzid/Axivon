import { fromZonedTime } from 'date-fns-tz';
import type {
  NormalizedDeal,
  StagedTradeCandidate,
} from '../types/import';
import type { TradeSide, TransactionType } from '../types/journal';
import { calculateNetPnl, roundMoney } from './metrics';

export function parseLocaleNumber(raw: string | undefined | null, decimalHint?: '.' | ','): number {
  if (!raw) return 0;
  let cleaned = raw.replace(/\u00a0/g, ' ').replace(/\s+/g, '').trim();
  if (!cleaned || cleaned === '-') return 0;

  if (decimalHint === ',') {
    cleaned = cleaned.replace(/\./g, '').replace(',', '.');
  } else if (decimalHint === '.') {
    cleaned = cleaned.replace(/,/g, '');
  } else if (cleaned.includes(',') && cleaned.includes('.')) {
    if (cleaned.lastIndexOf(',') > cleaned.lastIndexOf('.')) {
      cleaned = cleaned.replace(/\./g, '').replace(',', '.');
    } else {
      cleaned = cleaned.replace(/,/g, '');
    }
  } else if (cleaned.includes(',')) {
    const parts = cleaned.split(',');
    cleaned = parts.length === 2 && parts[1].length <= 5 ? cleaned.replace(',', '.') : cleaned.replace(/,/g, '');
  }

  const num = Number(cleaned);
  return Number.isFinite(num) ? num : 0;
}

export function parseMt5Timestamp(raw: string, timezone = 'UTC'): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  const isoMatch = /^(\d{4})[.\-/](\d{2})[.\-/](\d{2})(?:[ T](\d{2}):(\d{2})(?::(\d{2}))?)?/.exec(
    trimmed
  );
  if (isoMatch) {
    const [, y, m, d, hh = '00', mm = '00', ss = '00'] = isoMatch;
    const localStr = `${y}-${m}-${d} ${hh}:${mm}:${ss}`;
    try {
      return fromZonedTime(localStr, timezone || 'UTC').toISOString();
    } catch {
      return new Date(`${y}-${m}-${d}T${hh}:${mm}:${ss}Z`).toISOString();
    }
  }

  const dmyMatch = /^(\d{2})[.\-/](\d{2})[.\-/](\d{4})(?:[ T](\d{2}):(\d{2})(?::(\d{2}))?)?/.exec(
    trimmed
  );
  if (dmyMatch) {
    const [, d, m, y, hh = '00', mm = '00', ss = '00'] = dmyMatch;
    const localStr = `${y}-${m}-${d} ${hh}:${mm}:${ss}`;
    try {
      return fromZonedTime(localStr, timezone || 'UTC').toISOString();
    } catch {
      return new Date(`${y}-${m}-${d}T${hh}:${mm}:${ss}Z`).toISOString();
    }
  }

  const parsed = new Date(trimmed);
  return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
}

export function normalizeSide(raw: string): TradeSide | null {
  const v = raw.trim().toLowerCase();
  if (v === 'buy' || v === 'long' || v === '0') return 'buy';
  if (v === 'sell' || v === 'short' || v === '1') return 'sell';
  return null;
}

export function normalizeEntryKind(raw: string): NormalizedDeal['entryKind'] {
  const v = raw.trim().toLowerCase();
  if (v === 'in' || v === 'entry') return 'in';
  if (v === 'out' || v === 'exit') return 'out';
  if (v === 'in/out' || v === 'inout') return 'in_out';
  return 'unknown';
}

export function classifyBalanceType(rawText: string, amount: number): TransactionType {
  const lower = rawText.toLowerCase();
  if (lower.includes('withdraw')) return 'withdrawal';
  if (lower.includes('deposit')) return 'deposit';
  if (lower.includes('credit')) return 'credit';
  if (lower.includes('fee') || lower.includes('charge')) return 'fee';
  if (lower.includes('adjust') || lower.includes('correction')) return 'adjustment';
  return amount >= 0 ? 'deposit' : 'withdrawal';
}

export function buildTradeFingerprint(
  accountId: string,
  symbol: string,
  side: TradeSide,
  openedAt: string,
  closedAt: string,
  volumeLots: number,
  entryPrice: number,
  exitPrice: number,
  externalPositionId?: string | null
): string {
  const parts = [
    accountId,
    externalPositionId || 'no-pos',
    symbol.toUpperCase(),
    side,
    openedAt.slice(0, 19),
    closedAt.slice(0, 19),
    volumeLots.toFixed(4),
    entryPrice.toFixed(5),
    exitPrice.toFixed(5),
  ];
  return parts.join('|');
}

function weightedAveragePrice(deals: NormalizedDeal[]): number {
  const totalVol = deals.reduce((s, d) => s + d.volumeLots, 0);
  if (totalVol <= 0) return deals[0]?.price ?? 0;
  const weighted = deals.reduce((s, d) => s + d.price * d.volumeLots, 0);
  return Number((weighted / totalVol).toFixed(6));
}

export function groupDealsIntoTrades(
  deals: NormalizedDeal[],
  accountId: string
): StagedTradeCandidate[] {
  const sorted = deals.toSorted(
    (a, b) => new Date(a.occurredAt).getTime() - new Date(b.occurredAt).getTime()
  );

  const byPosition = new Map<string, NormalizedDeal[]>();
  const orphanDeals: NormalizedDeal[] = [];

  for (const deal of sorted) {
    if (deal.externalPositionId) {
      const list = byPosition.get(deal.externalPositionId) ?? [];
      list.push(deal);
      byPosition.set(deal.externalPositionId, list);
    } else {
      orphanDeals.push(deal);
    }
  }

  const candidates: StagedTradeCandidate[] = [];

  for (const [positionId, posDeals] of byPosition.entries()) {
    let entries = posDeals.filter((d) => d.entryKind === 'in');
    let exits = posDeals.filter((d) => d.entryKind === 'out' || d.entryKind === 'in_out');

    if (entries.length === 0 && exits.length === 0 && posDeals.length >= 2) {
      const openingSide = posDeals[0].side;
      const inferredEntries = posDeals.filter((d) => d.side === openingSide);
      const inferredExits = posDeals.filter((d) => d.side !== openingSide);
      if (inferredEntries.length > 0 && inferredExits.length > 0) {
        entries = inferredEntries;
        exits = inferredExits;
      }
    }

    if (entries.length > 0 && exits.length > 0) {
      const firstEntry = entries[0];
      const lastExit = exits[exits.length - 1];
      const entryVol = entries.reduce((s, d) => s + d.volumeLots, 0);
      const exitVol = exits.reduce((s, d) => s + d.volumeLots, 0);
      const grossPnl = roundMoney(posDeals.reduce((s, d) => s + d.grossPnl, 0));
      const commission = roundMoney(posDeals.reduce((s, d) => s + d.commission, 0));
      const swap = roundMoney(posDeals.reduce((s, d) => s + d.swap, 0));
      const fees = roundMoney(posDeals.reduce((s, d) => s + d.fees, 0));
      const entryPrice = weightedAveragePrice(entries);
      const exitPrice = weightedAveragePrice(exits);
      const volumeLots = Number(Math.max(entryVol, exitVol).toFixed(4));
      const warnings: string[] = [];

      if (Math.abs(entryVol - exitVol) > 0.0001) {
        warnings.push(
          `Partial or mismatched position volume (${entryVol} in vs ${exitVol} out).`
        );
      }

      candidates.push({
        tempId: `pos-${positionId}`,
        symbol: firstEntry.symbol,
        side: firstEntry.side,
        openedAt: firstEntry.occurredAt,
        closedAt: lastExit.occurredAt,
        entryPrice,
        exitPrice,
        volumeLots,
        grossPnl,
        commission,
        swap,
        fees,
        netPnl: calculateNetPnl(grossPnl, commission, swap, fees),
        externalPositionId: positionId,
        externalDealIds: posDeals.map((d) => d.externalDealId).filter(Boolean) as string[],
        duplicateFingerprint: buildTradeFingerprint(
          accountId,
          firstEntry.symbol,
          firstEntry.side,
          firstEntry.occurredAt,
          lastExit.occurredAt,
          volumeLots,
          entryPrice,
          exitPrice,
          positionId
        ),
        rowStatus: warnings.length > 0 ? 'warning' : 'valid',
        warnings,
        errors: [],
        executions: posDeals.map((d, idx) => ({
          externalDealId: d.externalDealId,
          externalOrderId: d.externalOrderId,
          externalPositionId: positionId,
          executionRole:
            d.entryKind === 'in'
              ? 'entry'
              : exits.length > 1 && idx < posDeals.length - 1
                ? 'partial_exit'
                : 'exit',
          side: d.side,
          occurredAt: d.occurredAt,
          price: d.price,
          volumeLots: d.volumeLots,
          grossPnl: d.grossPnl,
          commission: d.commission,
          swap: d.swap,
          fees: d.fees,
          sourceComment: d.comment,
          rawPayload: d.raw,
        })),
      });
    } else {
      for (const deal of posDeals) {
        orphanDeals.push(deal);
      }
    }
  }

  for (const deal of orphanDeals) {
    const warnings = ['Missing linked entry/exit pair or position ID; review before import.'];
    const netPnl = calculateNetPnl(deal.grossPnl, deal.commission, deal.swap, deal.fees);
    candidates.push({
      tempId: `deal-${deal.rowNumber}`,
      symbol: deal.symbol,
      side: deal.side,
      openedAt: deal.occurredAt,
      closedAt: deal.occurredAt,
      entryPrice: deal.price,
      exitPrice: deal.price,
      volumeLots: deal.volumeLots,
      grossPnl: deal.grossPnl,
      commission: deal.commission,
      swap: deal.swap,
      fees: deal.fees,
      netPnl,
      externalPositionId: deal.externalPositionId,
      externalDealIds: deal.externalDealId ? [deal.externalDealId] : [],
      duplicateFingerprint: buildTradeFingerprint(
        accountId,
        deal.symbol,
        deal.side,
        deal.occurredAt,
        deal.occurredAt,
        deal.volumeLots,
        deal.price,
        deal.price,
        deal.externalPositionId
      ),
      rowStatus: 'warning',
      warnings,
      errors: [],
      executions: [
        {
          externalDealId: deal.externalDealId,
          externalOrderId: deal.externalOrderId,
          externalPositionId: deal.externalPositionId,
          executionRole: deal.entryKind === 'in' ? 'entry' : deal.entryKind === 'out' ? 'exit' : 'other',
          side: deal.side,
          occurredAt: deal.occurredAt,
          price: deal.price,
          volumeLots: deal.volumeLots,
          grossPnl: deal.grossPnl,
          commission: deal.commission,
          swap: deal.swap,
          fees: deal.fees,
          sourceComment: deal.comment,
          rawPayload: deal.raw,
        },
      ],
    });
  }

  return candidates.sort(
    (a, b) => new Date(a.closedAt).getTime() - new Date(b.closedAt).getTime()
  );
}
