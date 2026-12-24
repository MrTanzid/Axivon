import type { AccountProfile, AccountTransaction, AccountType } from '../types/journal';
import { accountProfileSchema } from '../domain/validation';
import { createId, loadDatabase, nowIso, saveDatabase } from './storage';
import { syncAccount, syncDeleteAccount, syncDeleteAccountTransactionsByIds } from './supabaseSync';

export interface AccountInput {
  name: string;
  brokerName?: string | null;
  accountType: AccountType;
  accountSize?: number | null;
  startingBalance: number;
  profitTarget?: number | null;
  dailyDrawdown?: number | null;
  maxDrawdown?: number | null;
  currency: string;
  timezone: string;
  colorKey: string;
  notes?: string | null;
}

export function listAccounts(userId: string, includeArchived = true): AccountProfile[] {
  const db = loadDatabase();
  return db.accounts
    .filter((a) => a.userId === userId && (includeArchived || a.status === 'active'))
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

export function getAccountById(userId: string, accountId: string): AccountProfile | null {
  const db = loadDatabase();
  return db.accounts.find((a) => a.id === accountId && a.userId === userId) ?? null;
}

export function createAccount(userId: string, input: AccountInput): AccountProfile {
  const parsed = accountProfileSchema.parse(input);
  const db = loadDatabase();
  const ts = nowIso();
  const account: AccountProfile = {
    id: createId(),
    userId,
    name: parsed.name,
    brokerName: parsed.brokerName ?? null,
    accountType: parsed.accountType,
    accountSize: parsed.accountSize ?? null,
    startingBalance: parsed.startingBalance,
    profitTarget: parsed.profitTarget ?? null,
    dailyDrawdown: parsed.dailyDrawdown ?? null,
    maxDrawdown: parsed.maxDrawdown ?? null,
    currency: parsed.currency,
    timezone: parsed.timezone,
    status: 'active',
    colorKey: parsed.colorKey,
    iconKey: null,
    notes: parsed.notes ?? null,
    archivedAt: null,
    createdAt: ts,
    updatedAt: ts,
  };
  db.accounts.push(account);
  saveDatabase(db);
  syncAccount(account);
  return account;
}

export function updateAccount(
  userId: string,
  accountId: string,
  input: AccountInput
): AccountProfile {
  const parsed = accountProfileSchema.parse(input);
  const db = loadDatabase();
  const account = db.accounts.find((a) => a.id === accountId && a.userId === userId);
  if (!account) throw new Error('Account profile not found.');

  Object.assign(account, {
    name: parsed.name,
    brokerName: parsed.brokerName ?? null,
    accountType: parsed.accountType,
    accountSize: parsed.accountSize ?? null,
    startingBalance: parsed.startingBalance,
    profitTarget: parsed.profitTarget ?? null,
    dailyDrawdown: parsed.dailyDrawdown ?? null,
    maxDrawdown: parsed.maxDrawdown ?? null,
    currency: parsed.currency,
    timezone: parsed.timezone,
    colorKey: parsed.colorKey,
    notes: parsed.notes ?? null,
    updatedAt: nowIso(),
  });
  saveDatabase(db);
  syncAccount(account);
  return account;
}

export function archiveAccount(userId: string, accountId: string): AccountProfile {
  const db = loadDatabase();
  const account = db.accounts.find((a) => a.id === accountId && a.userId === userId);
  if (!account) throw new Error('Account profile not found.');
  account.status = 'archived';
  account.archivedAt = nowIso();
  account.updatedAt = nowIso();
  saveDatabase(db);
  syncAccount(account);
  return account;
}

export function restoreAccount(userId: string, accountId: string): AccountProfile {
  const db = loadDatabase();
  const account = db.accounts.find((a) => a.id === accountId && a.userId === userId);
  if (!account) throw new Error('Account profile not found.');
  account.status = 'active';
  account.archivedAt = null;
  account.updatedAt = nowIso();
  saveDatabase(db);
  syncAccount(account);
  return account;
}

export function deleteAccount(userId: string, accountId: string): Promise<boolean> {
  const db = loadDatabase();
  const owned = db.accounts.some((a) => a.id === accountId && a.userId === userId);
  if (!owned) throw new Error('Account profile not found.');

  const tradeIds = new Set(
    db.trades.filter((t) => t.userId === userId && t.accountId === accountId).map((t) => t.id)
  );
  const attachmentPaths = db.attachments
    .filter((att) => att.userId === userId && tradeIds.has(att.tradeId))
    .map((att) => att.storagePath);
  const importPaths = db.importBatches
    .filter((b) => b.accountId === accountId && b.userId === userId)
    .map((b) => b.storagePath);

  const ts = nowIso();
  db.preferences.forEach((pref) => {
    if (pref.userId === userId && pref.defaultAccountId === accountId) {
      pref.defaultAccountId = null;
      pref.updatedAt = ts;
    }
  });
  db.accounts = db.accounts.filter((a) => !(a.id === accountId && a.userId === userId));
  db.trades = db.trades.filter((t) => !(t.accountId === accountId && t.userId === userId));
  db.executions = db.executions.filter((e) => !tradeIds.has(e.tradeId));
  db.attachments = db.attachments.filter((att) => !tradeIds.has(att.tradeId));
  db.transactions = db.transactions.filter(
    (tx) => !(tx.accountId === accountId && tx.userId === userId)
  );
  db.importBatches = db.importBatches.filter(
    (b) => !(b.accountId === accountId && b.userId === userId)
  );
  db.journalEntries = db.journalEntries.filter(
    (j) => !(j.accountId === accountId && j.userId === userId)
  );
  saveDatabase(db);
  return syncDeleteAccount(userId, accountId, { attachmentPaths, importPaths });
}

// Same identity as the import dedupe: account + minute-level time + amount.
function balanceRowKey(tx: AccountTransaction): string {
  const parsed = new Date(tx.occurredAt).getTime();
  const minuteKey = Number.isFinite(parsed)
    ? new Date(Math.floor(parsed / 60_000) * 60_000).toISOString().slice(0, 16)
    : tx.occurredAt.slice(0, 16);
  return `${tx.accountId}|${minuteKey}|${tx.amount.toFixed(2)}`;
}

/**
 * Finds balance transactions that were stored more than once by earlier imports.
 * Keeps the earliest-created row in each group and returns the rest.
 * Does not modify anything.
 */
export function findDuplicateAccountTransactions(
  userId: string,
  accountId?: string | 'all'
): AccountTransaction[] {
  const db = loadDatabase();
  const rows = db.transactions.filter(
    (tx) => tx.userId === userId && (!accountId || accountId === 'all' || tx.accountId === accountId)
  );
  const groups = new Map<string, AccountTransaction[]>();
  for (const tx of rows) {
    const key = balanceRowKey(tx);
    const list = groups.get(key);
    if (list) list.push(tx);
    else groups.set(key, [tx]);
  }
  const duplicates: AccountTransaction[] = [];
  for (const list of groups.values()) {
    if (list.length < 2) continue;
    list.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    duplicates.push(...list.slice(1));
  }
  return duplicates;
}

/**
 * Deletes the given duplicate balance rows locally and in Supabase.
 * Pass the result of findDuplicateAccountTransactions after reviewing it.
 */
export function removeDuplicateAccountTransactions(
  userId: string,
  duplicates: AccountTransaction[]
): Promise<boolean> {
  if (duplicates.length === 0) return Promise.resolve(true);
  const ids = new Set(duplicates.map((tx) => tx.id));
  const db = loadDatabase();
  db.transactions = db.transactions.filter(
    (tx) => !(tx.userId === userId && ids.has(tx.id))
  );
  saveDatabase(db);
  return syncDeleteAccountTransactionsByIds(userId, [...ids]);
}

export function listAccountTransactions(
  userId: string,
  accountId?: string | 'all'
): AccountTransaction[] {
  const db = loadDatabase();
  return db.transactions
    .filter((tx) => tx.userId === userId && (!accountId || accountId === 'all' || tx.accountId === accountId))
    .sort((a, b) => new Date(b.occurredAt).getTime() - new Date(a.occurredAt).getTime());
}
