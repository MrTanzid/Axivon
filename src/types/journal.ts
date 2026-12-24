export type AccountType = 'personal' | 'challenge' | 'funded' | 'demo' | 'other';
export type AccountStatus = 'active' | 'archived';
export type TradeSide = 'buy' | 'sell';
export type TradeSource = 'manual' | 'mt5_import';
export type TradeOutcome = 'win' | 'loss' | 'breakeven';
export type ThemeMode = 'dark' | 'light' | 'system';
export type DateFormatOption = 'MMM d, yyyy' | 'yyyy-MM-dd' | 'dd/MM/yyyy' | 'MM/dd/yyyy';
export type NumberFormatOption = 'en-US' | 'de-DE' | 'en-GB';
export type TagCategory = 'setup' | 'mistake' | 'emotion' | 'custom';
export type AttachmentKind = 'before' | 'after' | 'chart' | 'other';
export type TransactionType = 'deposit' | 'withdrawal' | 'credit' | 'fee' | 'adjustment' | 'other';
export type UserPlan = 'free' | 'pro';
export type PlanInterval = 'monthly' | 'yearly';

export interface AuthUser {
  id: string;
  email: string;
  passwordHash: string;
  emailVerified: boolean;
  createdAt: string;
}

export interface UserProfile {
  id: string;
  email?: string | null;
  displayName: string;
  timezone: string;
  plan?: UserPlan;
  planInterval?: PlanInterval | null;
  planExpiresAt?: string | null;
  isSuspended?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface UserPreferences {
  id: string;
  userId: string;
  defaultAccountId: string | null;
  theme: ThemeMode;
  dateFormat: DateFormatOption;
  numberFormat: NumberFormatOption;
  createdAt: string;
  updatedAt: string;
}

export interface AccountProfile {
  id: string;
  userId: string;
  name: string;
  brokerName: string | null;
  accountType: AccountType;
  accountSize: number | null;
  startingBalance: number;
  profitTarget: number | null;
  dailyDrawdown: number | null;
  maxDrawdown: number | null;
  currency: string;
  timezone: string;
  status: AccountStatus;
  colorKey: string;
  iconKey: string | null;
  notes: string | null;
  archivedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Strategy {
  id: string;
  userId: string;
  name: string;
  description: string | null;
  entryRules: string | null;
  exitRules: string | null;
  colorKey: string;
  isArchived: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Tag {
  id: string;
  userId: string;
  name: string;
  category: TagCategory;
  colorKey: string;
  createdAt: string;
}

export interface Trade {
  id: string;
  userId: string;
  accountId: string;
  strategyId: string | null;
  importBatchId: string | null;
  source: TradeSource;
  symbol: string;
  side: TradeSide;
  status: 'closed';
  openedAt: string;
  closedAt: string;
  sourceTimezone: string | null;
  entryPrice: number;
  exitPrice: number;
  volumeLots: number;
  stopLoss: number | null;
  takeProfit: number | null;
  grossPnl: number;
  commission: number;
  swap: number;
  fees: number;
  netPnl: number;
  plannedRiskAmount: number | null;
  rMultiple: number | null;
  preTradeEmotion: string | null;
  postTradeEmotion: string | null;
  disciplineScore: number | null;
  sessionLabel: string | null;
  notes: string | null;
  externalPositionId: string | null;
  externalTradeRef: string | null;
  editedAfterImport: boolean;
  tagIds: string[];
  deletedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface TradeExecution {
  id: string;
  userId: string;
  tradeId: string;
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
  createdAt: string;
}

export interface TradeAttachment {
  id: string;
  userId: string;
  tradeId: string;
  storagePath: string;
  fileName: string;
  contentType: string;
  fileSizeBytes: number;
  attachmentKind: AttachmentKind;
  dataUrl: string;
  createdAt: string;
}

export interface JournalEntry {
  id: string;
  userId: string;
  accountId: string | null;
  entryDate: string;
  mood: string | null;
  disciplineScore: number | null;
  content: string;
  createdAt: string;
  updatedAt: string;
}

export interface AccountTransaction {
  id: string;
  userId: string;
  accountId: string;
  importBatchId: string | null;
  transactionType: TransactionType;
  occurredAt: string;
  amount: number;
  currency: string;
  externalReference: string | null;
  description: string | null;
  rawPayload: Record<string, unknown>;
  createdAt: string;
}
