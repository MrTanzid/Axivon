import type {
  StagedTradeCandidate,
  StagedTransactionCandidate,
} from '../types/import';
import type { AccountTransaction, Trade, TradeExecution } from '../types/journal';
import { buildTradeFingerprint } from './mt5Utils';

// Transaction identity: account + minute-level time + amount. The broker deal id
// is intentionally excluded because it is often missing or formatted differently
// between exports, which previously let the same balance row be imported twice.
function transactionIdentityKey(accountId: string, occurredAt: string, amount: number): string {
  const parsed = new Date(occurredAt).getTime();
  const minuteKey = Number.isFinite(parsed)
    ? new Date(Math.floor(parsed / 60_000) * 60_000).toISOString().slice(0, 16)
    : occurredAt.slice(0, 16);
  return `${accountId}|tx|${minuteKey}|${amount.toFixed(2)}`;
}

export function computeTextChecksum(text: string): string {
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < text.length; i += 1) {
    const ch = text.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return `${(h2 >>> 0).toString(16).padStart(8, '0')}${(h1 >>> 0).toString(16).padStart(8, '0')}`;
}

function isFuzzyTradeMatch(
  a: {
    symbol: string;
    side: string;
    volumeLots: number;
    entryPrice: number;
    exitPrice: number;
    closedAt: string;
    grossPnl: number;
  },
  b: {
    symbol: string;
    side: string;
    volumeLots: number;
    entryPrice: number;
    exitPrice: number;
    closedAt: string;
    grossPnl: number;
  }
): boolean {
  if (a.symbol.toUpperCase() !== b.symbol.toUpperCase()) return false;
  if (a.side !== b.side) return false;
  if (Math.abs(a.volumeLots - b.volumeLots) > 0.0001) return false;
  if (Math.abs(a.entryPrice - b.entryPrice) > 0.00001) return false;
  if (Math.abs(a.exitPrice - b.exitPrice) > 0.00001) return false;
  if (Math.abs(a.grossPnl - b.grossPnl) > 0.05) return false;

  const tA = new Date(a.closedAt).getTime();
  const tB = new Date(b.closedAt).getTime();
  if (!Number.isFinite(tA) || !Number.isFinite(tB)) return false;
  // Allow 90s tolerance so MT5 mobile screenshots without seconds still match desktop/CSV imports
  return Math.abs(tA - tB) <= 90_000;
}

export function markImportDuplicates(
  accountId: string,
  candidates: StagedTradeCandidate[],
  txCandidates: StagedTransactionCandidate[],
  existingTrades: Trade[],
  existingExecutions: TradeExecution[],
  existingTransactions: AccountTransaction[]
): {
  trades: StagedTradeCandidate[];
  transactions: StagedTransactionCandidate[];
  duplicateCount: number;
} {
  const accountTrades = existingTrades.filter((t) => !t.deletedAt && t.accountId === accountId);
  const accountTradeIds = new Set(accountTrades.map((t) => t.id));

  const existingDealIds = new Set(
    existingExecutions
      .filter((e) => accountTradeIds.has(e.tradeId) && e.externalDealId)
      .map((e) => e.externalDealId as string)
  );

  const existingFingerprints = new Set(
    accountTrades.map((t) =>
      buildTradeFingerprint(
        accountId,
        t.symbol,
        t.side,
        t.openedAt,
        t.closedAt,
        t.volumeLots,
        t.entryPrice,
        t.exitPrice,
        t.externalPositionId
      )
    )
  );

  // Transaction identity ignores the broker deal id (it is often missing or
  // formatted differently between exports) and uses minute-level time + amount.
  const existingTxFingerprints = new Set(
    existingTransactions
      .filter((tx) => tx.accountId === accountId)
      .map((tx) => transactionIdentityKey(accountId, tx.occurredAt, tx.amount))
  );

  let duplicateCount = 0;
  const seenBatchFingerprints = new Set<string>();
  const seenBatchDealIds = new Set<string>();
  const seenBatchTrades: StagedTradeCandidate[] = [];

  const markedTrades = candidates.map((cand) => {
    const dealCollision = cand.externalDealIds.some(
      (id) => existingDealIds.has(id) || seenBatchDealIds.has(id)
    );
    const fingerprintCollision =
      existingFingerprints.has(cand.duplicateFingerprint) ||
      seenBatchFingerprints.has(cand.duplicateFingerprint);
    const fuzzyExistingCollision = accountTrades.some((t) => isFuzzyTradeMatch(t, cand));
    const fuzzyBatchCollision = seenBatchTrades.some((t) => isFuzzyTradeMatch(t, cand));

    if (dealCollision || fingerprintCollision || fuzzyExistingCollision || fuzzyBatchCollision) {
      duplicateCount += 1;
      const reason =
        fuzzyBatchCollision ||
        seenBatchFingerprints.has(cand.duplicateFingerprint) ||
        cand.externalDealIds.some((id) => seenBatchDealIds.has(id))
          ? 'Duplicate trade across uploaded files/screenshots.'
          : 'Matches an already-imported trade in this account.';
      return {
        ...cand,
        rowStatus: 'duplicate' as const,
        warnings: [...cand.warnings, reason],
      };
    }

    seenBatchFingerprints.add(cand.duplicateFingerprint);
    cand.externalDealIds.forEach((id) => seenBatchDealIds.add(id));
    seenBatchTrades.push(cand);
    return cand;
  });

  const seenBatchTxFingerprints = new Set<string>();
  const markedTx = txCandidates.map((tx) => {
    const key = transactionIdentityKey(accountId, tx.occurredAt, tx.amount);
    if (existingTxFingerprints.has(key) || seenBatchTxFingerprints.has(key)) {
      duplicateCount += 1;
      return {
        ...tx,
        rowStatus: 'duplicate' as const,
        warnings: [...tx.warnings, 'Matches an existing account transaction.'],
      };
    }
    seenBatchTxFingerprints.add(key);
    return tx;
  });

  return {
    trades: markedTrades,
    transactions: markedTx,
    duplicateCount,
  };
}
