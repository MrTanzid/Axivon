import type {
  AccountProfile,
  AccountTransaction,
  AuthUser,
  JournalEntry,
  Strategy,
  Tag,
  Trade,
  TradeAttachment,
  TradeExecution,
  UserPreferences,
  UserProfile,
} from '../types/journal';
import type { ImportBatch } from '../types/import';

export interface JournalDatabase {
  version: number;
  sessionUserId: string | null;
  users: AuthUser[];
  profiles: UserProfile[];
  preferences: UserPreferences[];
  accounts: AccountProfile[];
  strategies: Strategy[];
  tags: Tag[];
  trades: Trade[];
  executions: TradeExecution[];
  attachments: TradeAttachment[];
  journalEntries: JournalEntry[];
  transactions: AccountTransaction[];
  importBatches: ImportBatch[];
}

const STORAGE_KEY = 'ledgerfx_journal_db_v1';
let memoryStore: string | null = null;

export function emptyDatabase(): JournalDatabase {
  return {
    version: 1,
    sessionUserId: null,
    users: [],
    profiles: [],
    preferences: [],
    accounts: [],
    strategies: [],
    tags: [],
    trades: [],
    executions: [],
    attachments: [],
    journalEntries: [],
    transactions: [],
    importBatches: [],
  };
}

export function loadDatabase(): JournalDatabase {
  try {
    const raw =
      typeof window !== 'undefined' && window.localStorage
        ? window.localStorage.getItem(STORAGE_KEY)
        : memoryStore;
    if (!raw) return emptyDatabase();
    const parsed = JSON.parse(raw) as Partial<JournalDatabase>;
    return { ...emptyDatabase(), ...parsed };
  } catch {
    return emptyDatabase();
  }
}

export function saveDatabase(db: JournalDatabase): void {
  const serialized = JSON.stringify(db);
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.setItem(STORAGE_KEY, serialized);
    } catch {
      throw new Error(
        'Browser storage is full. Export a JSON backup in Settings or remove large screenshots before saving.'
      );
    }
  } else {
    memoryStore = serialized;
  }
}

export function resetDatabaseForTests(): void {
  memoryStore = null;
  if (typeof window !== 'undefined' && window.localStorage) {
    window.localStorage.removeItem(STORAGE_KEY);
  }
}

export function createId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `id-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function nowIso(): string {
  return new Date().toISOString();
}

export function exportUserDataSnapshot(userId: string): Record<string, unknown> {
  const db = loadDatabase();
  return {
    exportedAt: nowIso(),
    profile: db.profiles.find((p) => p.id === userId) ?? null,
    preferences: db.preferences.find((p) => p.userId === userId) ?? null,
    accounts: db.accounts.filter((a) => a.userId === userId),
    strategies: db.strategies.filter((s) => s.userId === userId),
    tags: db.tags.filter((t) => t.userId === userId),
    trades: db.trades.filter((t) => t.userId === userId),
    executions: db.executions.filter((e) => e.userId === userId),
    journalEntries: db.journalEntries.filter((j) => j.userId === userId),
    transactions: db.transactions.filter((tx) => tx.userId === userId),
    importBatches: db.importBatches
      .filter((b) => b.userId === userId)
      .map(({ rawFileText: _omit, ...meta }) => meta),
  };
}
