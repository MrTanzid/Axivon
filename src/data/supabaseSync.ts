import type { User } from '@supabase/supabase-js';
import type {
  AccountProfile,
  AccountTransaction,
  AttachmentKind,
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
import { createId, loadDatabase, nowIso, saveDatabase } from './storage';
import { getSupabaseClient } from './supabaseClient';

let activeSupabaseUserId: string | null = null;
let syncErrorHandler: ((message: string) => void) | null = null;

export function setActiveSupabaseUserId(userId: string | null): void {
  activeSupabaseUserId = userId;
}

export function getActiveSupabaseUserId(): string | null {
  return activeSupabaseUserId;
}

export function setSyncErrorHandler(handler: ((message: string) => void) | null): void {
  syncErrorHandler = handler;
}

function reportSyncError(context: string, err: unknown): void {
  const detail =
    err && typeof err === 'object' && 'message' in err
      ? String((err as { message: unknown }).message)
      : String(err);
  const msg = `Supabase sync error (${context}): ${detail}`;
  console.error(msg);
  syncErrorHandler?.(msg);
}

let syncQueue: Promise<unknown> = Promise.resolve();

function shouldSync(userId: string): boolean {
  return Boolean(getSupabaseClient() && activeSupabaseUserId && activeSupabaseUserId === userId);
}

function runSync(context: string, fn: () => Promise<void>): Promise<boolean> {
  const task = syncQueue.then(async () => {
    try {
      await fn();
      return true;
    } catch (err) {
      reportSyncError(context, err);
      return false;
    }
  });
  syncQueue = task.then(
    () => undefined,
    () => undefined
  );
  return task;
}

async function removeStoragePathsSafely(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
  bucket: 'trade-attachments' | 'mt5-imports',
  paths: string[]
): Promise<void> {
  const cleanPaths = Array.from(new Set(paths.filter(Boolean)));
  if (cleanPaths.length === 0) return;
  const { error } = await supabase.storage.from(bucket).remove(cleanPaths);
  if (error) {
    console.warn(`Supabase storage cleanup warning (${bucket}): ${error.message}`);
  }
}

function dataUrlToBlob(dataUrl: string, fallbackType: string): Blob {
  const [header, base64] = dataUrl.split(',');
  const mimeMatch = header?.match(/data:([^;]+);base64/);
  const mime = mimeMatch?.[1] || fallbackType || 'image/png';
  const binary = atob(base64 || '');
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mime });
}

// --- Row Mappers ---

function mapProfileRow(row: Record<string, unknown>): UserProfile {
  return {
    id: String(row.id),
    email: typeof row.email === 'string' ? row.email : null,
    displayName: typeof row.display_name === 'string' ? row.display_name : '',
    timezone: typeof row.timezone === 'string' ? row.timezone : 'UTC',
    plan: row.plan === 'pro' ? 'pro' : 'free',
    planInterval:
      row.plan_interval === 'monthly' || row.plan_interval === 'yearly'
        ? row.plan_interval
        : null,
    planExpiresAt: typeof row.plan_expires_at === 'string' ? row.plan_expires_at : null,
    isSuspended: Boolean(row.is_suspended),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

function mapPreferencesRow(row: Record<string, unknown>): UserPreferences {
  return {
    id: String(row.id),
    userId: String(row.user_id),
    defaultAccountId: row.default_account_id ? String(row.default_account_id) : null,
    theme: (row.theme as UserPreferences['theme']) ?? 'dark',
    dateFormat: (row.date_format as UserPreferences['dateFormat']) ?? 'MMM d, yyyy',
    numberFormat: (row.number_format as UserPreferences['numberFormat']) ?? 'en-US',
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

function mapAccountRow(row: Record<string, unknown>): AccountProfile {
  return {
    id: String(row.id),
    userId: String(row.user_id),
    name: String(row.name),
    brokerName: row.broker_name ? String(row.broker_name) : null,
    accountType: row.account_type as AccountProfile['accountType'],
    accountSize: row.account_size !== null && row.account_size !== undefined ? Number(row.account_size) : null,
    startingBalance: Number(row.starting_balance),
    profitTarget: row.profit_target !== null && row.profit_target !== undefined ? Number(row.profit_target) : null,
    dailyDrawdown: row.daily_drawdown !== null && row.daily_drawdown !== undefined ? Number(row.daily_drawdown) : null,
    maxDrawdown: row.max_drawdown !== null && row.max_drawdown !== undefined ? Number(row.max_drawdown) : null,
    currency: String(row.currency),
    timezone: String(row.timezone),
    status: (row.status as AccountProfile['status']) ?? 'active',
    colorKey: String(row.color_key ?? 'emerald'),
    iconKey: row.icon_key ? String(row.icon_key) : null,
    notes: row.notes ? String(row.notes) : null,
    archivedAt: row.archived_at ? String(row.archived_at) : null,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

function mapStrategyRow(row: Record<string, unknown>): Strategy {
  return {
    id: String(row.id),
    userId: String(row.user_id),
    name: String(row.name),
    description: row.description ? String(row.description) : null,
    entryRules: row.entry_rules ? String(row.entry_rules) : null,
    exitRules: row.exit_rules ? String(row.exit_rules) : null,
    colorKey: String(row.color_key ?? 'emerald'),
    isArchived: Boolean(row.is_archived),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

function mapTagRow(row: Record<string, unknown>): Tag {
  return {
    id: String(row.id),
    userId: String(row.user_id),
    name: String(row.name),
    category: row.category as Tag['category'],
    colorKey: String(row.color_key ?? 'info'),
    createdAt: String(row.created_at),
  };
}

function mapTradeRow(row: Record<string, unknown>, tagIds: string[]): Trade {
  return {
    id: String(row.id),
    userId: String(row.user_id),
    accountId: String(row.account_id),
    strategyId: row.strategy_id ? String(row.strategy_id) : null,
    importBatchId: row.import_batch_id ? String(row.import_batch_id) : null,
    source: row.source as Trade['source'],
    symbol: String(row.symbol),
    side: row.side as Trade['side'],
    status: 'closed',
    openedAt: String(row.opened_at),
    closedAt: String(row.closed_at),
    sourceTimezone: row.source_timezone ? String(row.source_timezone) : null,
    entryPrice: Number(row.entry_price),
    exitPrice: Number(row.exit_price),
    volumeLots: Number(row.volume_lots),
    stopLoss: row.stop_loss !== null && row.stop_loss !== undefined ? Number(row.stop_loss) : null,
    takeProfit: row.take_profit !== null && row.take_profit !== undefined ? Number(row.take_profit) : null,
    grossPnl: Number(row.gross_pnl),
    commission: Number(row.commission ?? 0),
    swap: Number(row.swap ?? 0),
    fees: Number(row.fees ?? 0),
    netPnl: Number(row.net_pnl),
    plannedRiskAmount:
      row.planned_risk_amount !== null && row.planned_risk_amount !== undefined
        ? Number(row.planned_risk_amount)
        : null,
    rMultiple: row.r_multiple !== null && row.r_multiple !== undefined ? Number(row.r_multiple) : null,
    preTradeEmotion: row.pre_trade_emotion ? String(row.pre_trade_emotion) : null,
    postTradeEmotion: row.post_trade_emotion ? String(row.post_trade_emotion) : null,
    disciplineScore:
      row.discipline_score !== null && row.discipline_score !== undefined
        ? Number(row.discipline_score)
        : null,
    sessionLabel: row.session_label ? String(row.session_label) : null,
    notes: row.notes ? String(row.notes) : null,
    externalPositionId: row.external_position_id ? String(row.external_position_id) : null,
    externalTradeRef: row.external_trade_ref ? String(row.external_trade_ref) : null,
    editedAfterImport: Boolean(row.edited_after_import),
    tagIds,
    deletedAt: row.deleted_at ? String(row.deleted_at) : null,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

function mapExecutionRow(row: Record<string, unknown>): TradeExecution {
  return {
    id: String(row.id),
    userId: String(row.user_id),
    tradeId: String(row.trade_id),
    externalDealId: row.external_deal_id ? String(row.external_deal_id) : null,
    externalOrderId: row.external_order_id ? String(row.external_order_id) : null,
    externalPositionId: row.external_position_id ? String(row.external_position_id) : null,
    executionRole: row.execution_role as TradeExecution['executionRole'],
    side: row.side as TradeExecution['side'],
    occurredAt: String(row.occurred_at),
    price: Number(row.price),
    volumeLots: Number(row.volume_lots),
    grossPnl: Number(row.gross_pnl ?? 0),
    commission: Number(row.commission ?? 0),
    swap: Number(row.swap ?? 0),
    fees: Number(row.fees ?? 0),
    sourceComment: row.source_comment ? String(row.source_comment) : null,
    rawPayload: (row.raw_payload as Record<string, unknown>) ?? {},
    createdAt: String(row.created_at),
  };
}

function mapJournalRow(row: Record<string, unknown>): JournalEntry {
  return {
    id: String(row.id),
    userId: String(row.user_id),
    accountId: row.account_id ? String(row.account_id) : null,
    entryDate: String(row.entry_date),
    mood: row.mood ? String(row.mood) : null,
    disciplineScore:
      row.discipline_score !== null && row.discipline_score !== undefined
        ? Number(row.discipline_score)
        : null,
    content: String(row.content ?? ''),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

function mapTransactionRow(row: Record<string, unknown>): AccountTransaction {
  return {
    id: String(row.id),
    userId: String(row.user_id),
    accountId: String(row.account_id),
    importBatchId: row.import_batch_id ? String(row.import_batch_id) : null,
    transactionType: row.transaction_type as AccountTransaction['transactionType'],
    occurredAt: String(row.occurred_at),
    amount: Number(row.amount),
    currency: String(row.currency),
    externalReference: row.external_reference ? String(row.external_reference) : null,
    description: row.description ? String(row.description) : null,
    rawPayload: (row.raw_payload as Record<string, unknown>) ?? {},
    createdAt: String(row.created_at),
  };
}

function mapImportBatchRow(row: Record<string, unknown>): ImportBatch {
  return {
    id: String(row.id),
    userId: String(row.user_id),
    accountId: String(row.account_id),
    sourceType: row.source_type as ImportBatch['sourceType'],
    originalFileName: String(row.original_file_name),
    storagePath: String(row.storage_path),
    fileChecksum: String(row.file_checksum),
    parserName: String(row.parser_name),
    parserVersion: String(row.parser_version),
    selectedTimezone: String(row.selected_timezone),
    status: row.status as ImportBatch['status'],
    attemptCount: Number(row.attempt_count ?? 1),
    totalRows: Number(row.total_rows ?? 0),
    validTradeCount: Number(row.valid_trade_count ?? 0),
    importedCount: Number(row.imported_count ?? 0),
    duplicateCount: Number(row.duplicate_count ?? 0),
    skippedCount: Number(row.skipped_count ?? 0),
    failedCount: Number(row.failed_count ?? 0),
    reportedClosedPnl:
      row.reported_closed_pnl !== null && row.reported_closed_pnl !== undefined
        ? Number(row.reported_closed_pnl)
        : null,
    parsedClosedPnl: Number(row.parsed_closed_pnl ?? 0),
    errorSummary: row.error_summary ? String(row.error_summary) : null,
    csvHeaders: [],
    csvSampleRows: [],
    csvMapping: null,
    rawFileText: '',
    stagedTrades: [],
    stagedTransactions: [],
    startedAt: row.started_at ? String(row.started_at) : String(row.created_at),
    completedAt: row.completed_at ? String(row.completed_at) : null,
    createdAt: String(row.created_at),
  };
}

// --- Full Hydration from Supabase ---

export async function hydrateUserFromSupabase(authUser: User): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) return;

  const userId = authUser.id;
  setActiveSupabaseUserId(userId);

  const [
    profileRes,
    prefsRes,
    accountsRes,
    strategiesRes,
    tagsRes,
    tradesRes,
    tagLinksRes,
    executionsRes,
    attachmentsRes,
    journalRes,
    txRes,
    batchesRes,
  ] = await Promise.all([
    supabase.from('user_profiles').select('*').eq('id', userId).maybeSingle(),
    supabase.from('user_preferences').select('*').eq('user_id', userId).maybeSingle(),
    supabase.from('account_profiles').select('*').eq('user_id', userId),
    supabase.from('strategies').select('*').eq('user_id', userId),
    supabase.from('tags').select('*').eq('user_id', userId),
    supabase.from('trades').select('*').eq('user_id', userId),
    supabase.from('trade_tag_links').select('*').eq('user_id', userId),
    supabase.from('trade_executions').select('*').eq('user_id', userId),
    supabase.from('trade_attachments').select('*').eq('user_id', userId),
    supabase.from('journal_entries').select('*').eq('user_id', userId),
    supabase.from('account_transactions').select('*').eq('user_id', userId),
    supabase.from('import_batches').select('*').eq('user_id', userId),
  ]);

  const errors = [
    profileRes.error,
    prefsRes.error,
    accountsRes.error,
    strategiesRes.error,
    tagsRes.error,
    tradesRes.error,
    tagLinksRes.error,
    executionsRes.error,
    attachmentsRes.error,
    journalRes.error,
    txRes.error,
    batchesRes.error,
  ].filter(Boolean);

  if (errors.length > 0) {
    throw errors[0];
  }

  const ts = nowIso();

  let profile: UserProfile;
  if (profileRes.data) {
    profile = mapProfileRow(profileRes.data as Record<string, unknown>);
    if (profile.isSuspended) {
      setActiveSupabaseUserId(null);
      await supabase.auth.signOut();
      throw new Error('This account has been suspended by an administrator.');
    }
    if (!profile.email && authUser.email) {
      profile.email = authUser.email;
      await supabase.from('user_profiles').update({ email: authUser.email }).eq('id', userId);
    }
  } else {
    profile = {
      id: userId,
      email: authUser.email ?? null,
      displayName: '',
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
      isSuspended: false,
      createdAt: ts,
      updatedAt: ts,
    };
    const { error } = await supabase.from('user_profiles').upsert({
      id: profile.id,
      email: profile.email,
      display_name: profile.displayName,
      timezone: profile.timezone,
      is_suspended: false,
      created_at: profile.createdAt,
      updated_at: profile.updatedAt,
    });
    if (error) reportSyncError('create user_profiles', error);
  }

  let preferences: UserPreferences;
  if (prefsRes.data) {
    preferences = mapPreferencesRow(prefsRes.data as Record<string, unknown>);
  } else {
    preferences = {
      id: createId(),
      userId,
      defaultAccountId: null,
      theme: 'dark',
      dateFormat: 'MMM d, yyyy',
      numberFormat: 'en-US',
      createdAt: ts,
      updatedAt: ts,
    };
    const { error } = await supabase.from('user_preferences').upsert(
      {
        id: preferences.id,
        user_id: preferences.userId,
        default_account_id: preferences.defaultAccountId,
        theme: preferences.theme,
        date_format: preferences.dateFormat,
        number_format: preferences.numberFormat,
        created_at: preferences.createdAt,
        updated_at: preferences.updatedAt,
      },
      { onConflict: 'user_id' }
    );
    if (error) reportSyncError('create user_preferences', error);
  }

  const tagMap = new Map<string, string[]>();
  for (const link of (tagLinksRes.data ?? []) as Array<Record<string, unknown>>) {
    const tradeId = String(link.trade_id);
    const tagId = String(link.tag_id);
    const arr = tagMap.get(tradeId) ?? [];
    arr.push(tagId);
    tagMap.set(tradeId, arr);
  }

  const attachments: TradeAttachment[] = await Promise.all(
    ((attachmentsRes.data ?? []) as Array<Record<string, unknown>>).map(async (row) => {
      const storagePath = String(row.storage_path);
      const { data: signed } = await supabase.storage
        .from('trade-attachments')
        .createSignedUrl(storagePath, 60 * 60 * 24);
      return {
        id: String(row.id),
        userId: String(row.user_id),
        tradeId: String(row.trade_id),
        storagePath,
        fileName: String(row.file_name),
        contentType: String(row.content_type),
        fileSizeBytes: Number(row.file_size_bytes),
        attachmentKind: row.attachment_kind as AttachmentKind,
        dataUrl: signed?.signedUrl ?? '',
        createdAt: String(row.created_at),
      };
    })
  );

  const db = loadDatabase();
  const safeUser: AuthUser = {
    id: userId,
    email: authUser.email ?? '',
    passwordHash: '',
    emailVerified: Boolean(authUser.email_confirmed_at),
    createdAt: authUser.created_at ?? ts,
  };

  db.sessionUserId = userId;
  db.users = [safeUser, ...db.users.filter((u) => u.id !== userId)];
  db.profiles = [profile, ...db.profiles.filter((p) => p.id !== userId)];
  db.preferences = [preferences, ...db.preferences.filter((p) => p.userId !== userId)];
  db.accounts = [
    ...db.accounts.filter((a) => a.userId !== userId),
    ...((accountsRes.data ?? []) as Array<Record<string, unknown>>).map(mapAccountRow),
  ];
  db.strategies = [
    ...db.strategies.filter((s) => s.userId !== userId),
    ...((strategiesRes.data ?? []) as Array<Record<string, unknown>>).map(mapStrategyRow),
  ];
  db.tags = [
    ...db.tags.filter((t) => t.userId !== userId),
    ...((tagsRes.data ?? []) as Array<Record<string, unknown>>).map(mapTagRow),
  ];
  const allFetchedTrades = ((tradesRes.data ?? []) as Array<Record<string, unknown>>).map((row) =>
    mapTradeRow(row, tagMap.get(String(row.id)) ?? [])
  );
  const staleDeletedTrades = allFetchedTrades.filter((t) => Boolean(t.deletedAt));
  if (staleDeletedTrades.length > 0) {
    for (const stale of staleDeletedTrades) {
      const stalePaths = attachments
        .filter((a) => a.tradeId === stale.id)
        .map((a) => a.storagePath);
      syncDeleteTrade(userId, stale.id, stalePaths);
    }
  }
  const activeTrades = allFetchedTrades.filter((t) => !t.deletedAt);
  const activeTradeIds = new Set(activeTrades.map((t) => t.id));

  const orphanedDeletedTradeIds = new Set(
    db.trades
      .filter((t) => t.userId === userId && Boolean(t.deletedAt) && !activeTradeIds.has(t.id))
      .map((t) => t.id)
  );
  if (orphanedDeletedTradeIds.size > 0) {
    const orphanedPaths = db.attachments
      .filter((a) => a.userId === userId && orphanedDeletedTradeIds.has(a.tradeId))
      .map((a) => a.storagePath)
      .filter(Boolean);
    if (orphanedPaths.length > 0) {
      void removeStoragePathsSafely(supabase, 'trade-attachments', orphanedPaths);
    }
  }

  db.trades = [
    ...db.trades.filter((t) => t.userId !== userId),
    ...activeTrades,
  ];
  db.executions = [
    ...db.executions.filter((e) => e.userId !== userId),
    ...((executionsRes.data ?? []) as Array<Record<string, unknown>>)
      .map(mapExecutionRow)
      .filter((e) => activeTradeIds.has(e.tradeId)),
  ];
  db.attachments = [
    ...db.attachments.filter((a) => a.userId !== userId),
    ...attachments.filter((a) => activeTradeIds.has(a.tradeId)),
  ];
  db.journalEntries = [
    ...db.journalEntries.filter((j) => j.userId !== userId),
    ...((journalRes.data ?? []) as Array<Record<string, unknown>>).map(mapJournalRow),
  ];
  db.transactions = [
    ...db.transactions.filter((tx) => tx.userId !== userId),
    ...((txRes.data ?? []) as Array<Record<string, unknown>>).map(mapTransactionRow),
  ];
  db.importBatches = [
    ...db.importBatches.filter((b) => b.userId !== userId),
    ...((batchesRes.data ?? []) as Array<Record<string, unknown>>).map(mapImportBatchRow),
  ];

  saveDatabase(db);
}

// --- Write-through Sync Helpers ---

export function syncProfile(profile: UserProfile): void {
  if (!shouldSync(profile.id)) return;
  const supabase = getSupabaseClient()!;
  runSync('user_profiles', async () => {
    const { error } = await supabase.from('user_profiles').upsert({
      id: profile.id,
      email: profile.email ?? undefined,
      display_name: profile.displayName,
      timezone: profile.timezone,
      created_at: profile.createdAt,
      updated_at: profile.updatedAt,
    });
    if (error) throw error;
  });
}

export function syncPreferences(prefs: UserPreferences): void {
  if (!shouldSync(prefs.userId)) return;
  const supabase = getSupabaseClient()!;
  runSync('user_preferences', async () => {
    const { error } = await supabase.from('user_preferences').upsert(
      {
        id: prefs.id,
        user_id: prefs.userId,
        default_account_id: prefs.defaultAccountId,
        theme: prefs.theme,
        date_format: prefs.dateFormat,
        number_format: prefs.numberFormat,
        created_at: prefs.createdAt,
        updated_at: prefs.updatedAt,
      },
      { onConflict: 'user_id' }
    );
    if (error) throw error;
  });
}

export function syncAccount(account: AccountProfile): void {
  if (!shouldSync(account.userId)) return;
  const supabase = getSupabaseClient()!;
  runSync('account_profiles', async () => {
    const { error } = await supabase.from('account_profiles').upsert({
      id: account.id,
      user_id: account.userId,
      name: account.name,
      broker_name: account.brokerName,
      account_type: account.accountType,
      account_size: account.accountSize,
      starting_balance: account.startingBalance,
      profit_target: account.profitTarget,
      daily_drawdown: account.dailyDrawdown,
      max_drawdown: account.maxDrawdown,
      currency: account.currency,
      timezone: account.timezone,
      status: account.status,
      color_key: account.colorKey,
      icon_key: account.iconKey,
      notes: account.notes,
      archived_at: account.archivedAt,
      created_at: account.createdAt,
      updated_at: account.updatedAt,
    });
    if (error) throw error;
  });
}

export function syncDeleteAccount(
  userId: string,
  accountId: string,
  storageCleanup?: { attachmentPaths?: string[]; importPaths?: string[] }
): Promise<boolean> {
  if (!shouldSync(userId)) return Promise.resolve(true);
  const supabase = getSupabaseClient()!;
  return runSync('delete account_profiles', async () => {
    const [remoteBatchesRes, remoteTradesRes, remoteAttachmentsRes] = await Promise.all([
      supabase
        .from('import_batches')
        .select('storage_path')
        .eq('user_id', userId)
        .eq('account_id', accountId),
      supabase
        .from('trades')
        .select('id')
        .eq('user_id', userId)
        .eq('account_id', accountId),
      supabase
        .from('trade_attachments')
        .select('trade_id, storage_path')
        .eq('user_id', userId),
    ]);

    const remoteTradeIds = new Set(
      ((remoteTradesRes.data ?? []) as Array<{ id: string }>).map((r) => r.id)
    );
    const remoteAttPaths = ((remoteAttachmentsRes.data ?? []) as Array<{ trade_id: string; storage_path: string }>)
      .filter((r) => remoteTradeIds.has(r.trade_id))
      .map((r) => r.storage_path);
    const remoteImportPaths = ((remoteBatchesRes.data ?? []) as Array<{ storage_path: string }>).map(
      (r) => r.storage_path
    );

    const attachmentPaths = [...(storageCleanup?.attachmentPaths ?? []), ...remoteAttPaths];
    const importPaths = [...(storageCleanup?.importPaths ?? []), ...remoteImportPaths];

    // Clear default_account_id before deleting account_profiles (FK may be NO ACTION on older schemas)
    const { error: prefErr } = await supabase
      .from('user_preferences')
      .update({ default_account_id: null, updated_at: nowIso() })
      .eq('user_id', userId)
      .eq('default_account_id', accountId);
    if (prefErr) throw prefErr;

    const { error: journalErr } = await supabase
      .from('journal_entries')
      .delete()
      .eq('account_id', accountId)
      .eq('user_id', userId);
    if (journalErr) throw journalErr;

    // Delete child tables before import_batches / account_profiles so composite ON DELETE SET NULL never triggers on user_id NOT NULL
    const { error: txErr } = await supabase
      .from('account_transactions')
      .delete()
      .eq('account_id', accountId)
      .eq('user_id', userId);
    if (txErr) throw txErr;

    const { error: tradesErr } = await supabase
      .from('trades')
      .delete()
      .eq('account_id', accountId)
      .eq('user_id', userId);
    if (tradesErr) throw tradesErr;

    const { error: batchesErr } = await supabase
      .from('import_batches')
      .delete()
      .eq('account_id', accountId)
      .eq('user_id', userId);
    if (batchesErr) throw batchesErr;

    const { error } = await supabase
      .from('account_profiles')
      .delete()
      .eq('id', accountId)
      .eq('user_id', userId);
    if (error) throw error;

    await Promise.all([
      removeStoragePathsSafely(supabase, 'trade-attachments', attachmentPaths),
      removeStoragePathsSafely(supabase, 'mt5-imports', importPaths),
    ]);
  });
}

export function syncStrategy(strategy: Strategy): void {
  if (!shouldSync(strategy.userId)) return;
  const supabase = getSupabaseClient()!;
  runSync('strategies', async () => {
    const { error } = await supabase.from('strategies').upsert({
      id: strategy.id,
      user_id: strategy.userId,
      name: strategy.name,
      description: strategy.description,
      entry_rules: strategy.entryRules,
      exit_rules: strategy.exitRules,
      color_key: strategy.colorKey,
      is_archived: strategy.isArchived,
      created_at: strategy.createdAt,
      updated_at: strategy.updatedAt,
    });
    if (error) throw error;
  });
}

export function syncDeleteStrategy(userId: string, strategyId: string): Promise<boolean> {
  if (!shouldSync(userId)) return Promise.resolve(true);
  const supabase = getSupabaseClient()!;
  return runSync('delete strategies', async () => {
    const { error: unlinkErr } = await supabase
      .from('trades')
      .update({ strategy_id: null, updated_at: nowIso() })
      .eq('strategy_id', strategyId)
      .eq('user_id', userId);
    if (unlinkErr) throw unlinkErr;

    const { error } = await supabase
      .from('strategies')
      .delete()
      .eq('id', strategyId)
      .eq('user_id', userId);
    if (error) throw error;
  });
}

export function syncTag(tag: Tag): void {
  if (!shouldSync(tag.userId)) return;
  const supabase = getSupabaseClient()!;
  runSync('tags', async () => {
    const { error } = await supabase.from('tags').upsert({
      id: tag.id,
      user_id: tag.userId,
      name: tag.name,
      category: tag.category,
      color_key: tag.colorKey,
      created_at: tag.createdAt,
    });
    if (error) throw error;
  });
}

export function syncDeleteTag(userId: string, tagId: string): Promise<boolean> {
  if (!shouldSync(userId)) return Promise.resolve(true);
  const supabase = getSupabaseClient()!;
  return runSync('delete tags', async () => {
    const { error: linkErr } = await supabase
      .from('trade_tag_links')
      .delete()
      .eq('tag_id', tagId)
      .eq('user_id', userId);
    if (linkErr) throw linkErr;

    const { error } = await supabase
      .from('tags')
      .delete()
      .eq('id', tagId)
      .eq('user_id', userId);
    if (error) throw error;
  });
}

function toTradeRow(trade: Trade): Record<string, unknown> {
  return {
    id: trade.id,
    user_id: trade.userId,
    account_id: trade.accountId,
    strategy_id: trade.strategyId,
    import_batch_id: trade.importBatchId,
    source: trade.source,
    symbol: trade.symbol,
    side: trade.side,
    status: trade.status,
    opened_at: trade.openedAt,
    closed_at: trade.closedAt,
    source_timezone: trade.sourceTimezone,
    entry_price: trade.entryPrice,
    exit_price: trade.exitPrice,
    volume_lots: trade.volumeLots,
    stop_loss: trade.stopLoss,
    take_profit: trade.takeProfit,
    gross_pnl: trade.grossPnl,
    commission: trade.commission,
    swap: trade.swap,
    fees: trade.fees,
    net_pnl: trade.netPnl,
    planned_risk_amount: trade.plannedRiskAmount,
    r_multiple: trade.rMultiple,
    pre_trade_emotion: trade.preTradeEmotion,
    post_trade_emotion: trade.postTradeEmotion,
    discipline_score: trade.disciplineScore,
    session_label: trade.sessionLabel,
    notes: trade.notes,
    external_position_id: trade.externalPositionId,
    external_trade_ref: trade.externalTradeRef,
    edited_after_import: trade.editedAfterImport,
    deleted_at: trade.deletedAt,
    created_at: trade.createdAt,
    updated_at: trade.updatedAt,
  };
}

export function syncTrade(trade: Trade): void {
  if (!shouldSync(trade.userId)) return;
  const supabase = getSupabaseClient()!;
  runSync('trades', async () => {
    const { error } = await supabase.from('trades').upsert(toTradeRow(trade));
    if (error) throw error;

    const { error: delErr } = await supabase
      .from('trade_tag_links')
      .delete()
      .eq('trade_id', trade.id)
      .eq('user_id', trade.userId);
    if (delErr) throw delErr;

    if (trade.tagIds.length > 0) {
      const { error: linkErr } = await supabase.from('trade_tag_links').insert(
        trade.tagIds.map((tagId) => ({
          user_id: trade.userId,
          trade_id: trade.id,
          tag_id: tagId,
        }))
      );
      if (linkErr) throw linkErr;
    }
  });
}

export function syncDeleteTrade(
  userId: string,
  tradeId: string,
  attachmentPaths: string[] = []
): Promise<boolean> {
  if (!shouldSync(userId)) return Promise.resolve(true);
  const supabase = getSupabaseClient()!;
  return runSync('delete trades', async () => {
    const { error: linkErr } = await supabase
      .from('trade_tag_links')
      .delete()
      .eq('trade_id', tradeId)
      .eq('user_id', userId);
    if (linkErr) throw linkErr;

    const { error: execErr } = await supabase
      .from('trade_executions')
      .delete()
      .eq('trade_id', tradeId)
      .eq('user_id', userId);
    if (execErr) throw execErr;

    const { error: attErr } = await supabase
      .from('trade_attachments')
      .delete()
      .eq('trade_id', tradeId)
      .eq('user_id', userId);
    if (attErr) throw attErr;

    const { error } = await supabase
      .from('trades')
      .delete()
      .eq('id', tradeId)
      .eq('user_id', userId);
    if (error) throw error;

    await removeStoragePathsSafely(supabase, 'trade-attachments', attachmentPaths);
  });
}

export function syncRemoveTradeAttachmentBlobs(
  userId: string,
  attachmentPaths: string[]
): Promise<boolean> {
  if (!shouldSync(userId) || attachmentPaths.length === 0) return Promise.resolve(true);
  const supabase = getSupabaseClient()!;
  return runSync('cleanup trade_attachments storage', async () => {
    await removeStoragePathsSafely(supabase, 'trade-attachments', attachmentPaths);
  });
}

export function syncRestoreTrade(
  trade: Trade,
  executions: TradeExecution[],
  attachments: TradeAttachment[]
): Promise<boolean> {
  if (!shouldSync(trade.userId)) return Promise.resolve(true);
  const supabase = getSupabaseClient()!;
  return runSync('restore trades', async () => {
    const { error } = await supabase.from('trades').upsert(toTradeRow(trade));
    if (error) throw error;

    if (trade.tagIds.length > 0) {
      const { error: linkErr } = await supabase.from('trade_tag_links').upsert(
        trade.tagIds.map((tagId) => ({
          user_id: trade.userId,
          trade_id: trade.id,
          tag_id: tagId,
        }))
      );
      if (linkErr) throw linkErr;
    }

    if (executions.length > 0) {
      const { error: execErr } = await supabase.from('trade_executions').upsert(
        executions.map((e) => ({
          id: e.id,
          user_id: e.userId,
          trade_id: e.tradeId,
          external_deal_id: e.externalDealId,
          external_order_id: e.externalOrderId,
          external_position_id: e.externalPositionId,
          execution_role: e.executionRole,
          side: e.side,
          occurred_at: e.occurredAt,
          price: e.price,
          volume_lots: e.volumeLots,
          gross_pnl: e.grossPnl,
          commission: e.commission,
          swap: e.swap,
          fees: e.fees,
          source_comment: e.sourceComment,
          raw_payload: e.rawPayload,
          created_at: e.createdAt,
        }))
      );
      if (execErr) throw execErr;
    }

    if (attachments.length > 0) {
      const { error: attErr } = await supabase.from('trade_attachments').upsert(
        attachments.map((att) => ({
          id: att.id,
          user_id: att.userId,
          trade_id: att.tradeId,
          storage_path: att.storagePath,
          file_name: att.fileName,
          content_type: att.contentType,
          file_size_bytes: att.fileSizeBytes,
          attachment_kind: att.attachmentKind,
          created_at: att.createdAt,
        }))
      );
      if (attErr) throw attErr;
    }
  });
}

export function syncJournalEntry(entry: JournalEntry): void {
  if (!shouldSync(entry.userId)) return;
  const supabase = getSupabaseClient()!;
  runSync('journal_entries', async () => {
    const { error } = await supabase.from('journal_entries').upsert({
      id: entry.id,
      user_id: entry.userId,
      account_id: entry.accountId,
      entry_date: entry.entryDate,
      mood: entry.mood,
      discipline_score: entry.disciplineScore,
      content: entry.content,
      created_at: entry.createdAt,
      updated_at: entry.updatedAt,
    });
    if (error) throw error;
  });
}

export function syncDeleteJournalEntry(userId: string, entryId: string): Promise<boolean> {
  if (!shouldSync(userId)) return Promise.resolve(true);
  const supabase = getSupabaseClient()!;
  return runSync('delete journal_entries', async () => {
    const { error } = await supabase
      .from('journal_entries')
      .delete()
      .eq('id', entryId)
      .eq('user_id', userId);
    if (error) throw error;
  });
}

export function syncAddAttachment(attachment: TradeAttachment): void {
  if (!shouldSync(attachment.userId)) return;
  const supabase = getSupabaseClient()!;
  runSync('trade_attachments', async () => {
    if (attachment.dataUrl.startsWith('data:')) {
      const blob = dataUrlToBlob(attachment.dataUrl, attachment.contentType);
      const { error: uploadErr } = await supabase.storage
        .from('trade-attachments')
        .upload(attachment.storagePath, blob, {
          contentType: attachment.contentType,
          upsert: true,
        });
      if (uploadErr) throw uploadErr;
    }

    const { error } = await supabase.from('trade_attachments').upsert({
      id: attachment.id,
      user_id: attachment.userId,
      trade_id: attachment.tradeId,
      storage_path: attachment.storagePath,
      file_name: attachment.fileName,
      content_type: attachment.contentType,
      file_size_bytes: attachment.fileSizeBytes,
      attachment_kind: attachment.attachmentKind,
      created_at: attachment.createdAt,
    });
    if (error) throw error;
  });
}

export function syncDeleteAttachment(
  userId: string,
  attachmentId: string,
  storagePath?: string
): Promise<boolean> {
  if (!shouldSync(userId)) return Promise.resolve(true);
  const supabase = getSupabaseClient()!;
  return runSync('delete trade_attachments', async () => {
    const { error } = await supabase
      .from('trade_attachments')
      .delete()
      .eq('id', attachmentId)
      .eq('user_id', userId);
    if (error) throw error;

    if (storagePath) {
      await removeStoragePathsSafely(supabase, 'trade-attachments', [storagePath]);
    }
  });
}

export function syncImportBatch(batch: ImportBatch, uploadRawFile = false): void {
  if (!shouldSync(batch.userId)) return;
  const supabase = getSupabaseClient()!;
  runSync('import_batches', async () => {
    if (uploadRawFile && batch.rawFileText && batch.storagePath) {
      const isXml = batch.originalFileName.toLowerCase().endsWith('.xml');
      const contentType =
        batch.sourceType === 'csv' ? 'text/csv' : isXml ? 'application/xml' : 'text/html';
      const blob = new Blob([batch.rawFileText], { type: contentType });
      const { error: uploadErr } = await supabase.storage
        .from('mt5-imports')
        .upload(batch.storagePath, blob, { contentType, upsert: true });
      if (uploadErr) throw uploadErr;
    }

    const { error } = await supabase.from('import_batches').upsert({
      id: batch.id,
      user_id: batch.userId,
      account_id: batch.accountId,
      source_type: batch.sourceType,
      original_file_name: batch.originalFileName,
      storage_path: batch.storagePath,
      file_checksum: batch.fileChecksum,
      parser_name: batch.parserName,
      parser_version: batch.parserVersion,
      selected_timezone: batch.selectedTimezone,
      status: batch.status,
      attempt_count: batch.attemptCount,
      total_rows: batch.totalRows,
      valid_trade_count: batch.validTradeCount,
      imported_count: batch.importedCount,
      duplicate_count: batch.duplicateCount,
      skipped_count: batch.skippedCount,
      failed_count: batch.failedCount,
      reported_closed_pnl: batch.reportedClosedPnl,
      parsed_closed_pnl: batch.parsedClosedPnl,
      error_summary: batch.errorSummary,
      started_at: batch.startedAt,
      completed_at: batch.completedAt,
      created_at: batch.createdAt,
    });
    if (error) throw error;
  });
}

export function syncImportCommit(
  batch: ImportBatch,
  trades: Trade[],
  executions: TradeExecution[],
  transactions: AccountTransaction[]
): void {
  if (!shouldSync(batch.userId)) return;
  const supabase = getSupabaseClient()!;
  runSync('commit import_batch', async () => {
    const { error: batchErr } = await supabase.from('import_batches').upsert({
      id: batch.id,
      user_id: batch.userId,
      account_id: batch.accountId,
      source_type: batch.sourceType,
      original_file_name: batch.originalFileName,
      storage_path: batch.storagePath,
      file_checksum: batch.fileChecksum,
      parser_name: batch.parserName,
      parser_version: batch.parserVersion,
      selected_timezone: batch.selectedTimezone,
      status: batch.status,
      attempt_count: batch.attemptCount,
      total_rows: batch.totalRows,
      valid_trade_count: batch.validTradeCount,
      imported_count: batch.importedCount,
      duplicate_count: batch.duplicateCount,
      skipped_count: batch.skippedCount,
      failed_count: batch.failedCount,
      reported_closed_pnl: batch.reportedClosedPnl,
      parsed_closed_pnl: batch.parsedClosedPnl,
      error_summary: batch.errorSummary,
      started_at: batch.startedAt,
      completed_at: batch.completedAt,
      created_at: batch.createdAt,
    });
    if (batchErr) throw batchErr;

    if (trades.length > 0) {
      const { error: tradesErr } = await supabase.from('trades').upsert(trades.map(toTradeRow));
      if (tradesErr) throw tradesErr;
    }

    if (executions.length > 0) {
      const { error: execErr } = await supabase.from('trade_executions').upsert(
        executions.map((e) => ({
          id: e.id,
          user_id: e.userId,
          trade_id: e.tradeId,
          external_deal_id: e.externalDealId,
          external_order_id: e.externalOrderId,
          external_position_id: e.externalPositionId,
          execution_role: e.executionRole,
          side: e.side,
          occurred_at: e.occurredAt,
          price: e.price,
          volume_lots: e.volumeLots,
          gross_pnl: e.grossPnl,
          commission: e.commission,
          swap: e.swap,
          fees: e.fees,
          source_comment: e.sourceComment,
          raw_payload: e.rawPayload,
          created_at: e.createdAt,
        }))
      );
      if (execErr) throw execErr;
    }

    if (transactions.length > 0) {
      const { error: txErr } = await supabase.from('account_transactions').upsert(
        transactions.map((tx) => ({
          id: tx.id,
          user_id: tx.userId,
          account_id: tx.accountId,
          import_batch_id: tx.importBatchId,
          transaction_type: tx.transactionType,
          occurred_at: tx.occurredAt,
          amount: tx.amount,
          currency: tx.currency,
          external_reference: tx.externalReference,
          description: tx.description,
          raw_payload: tx.rawPayload,
          created_at: tx.createdAt,
        }))
      );
      if (txErr) throw txErr;
    }
  });
}

export function syncUndoImportBatch(batch: ImportBatch): Promise<boolean> {
  if (!shouldSync(batch.userId)) return Promise.resolve(true);
  const supabase = getSupabaseClient()!;
  return runSync('undo import_batch', async () => {
    const { error: txErr } = await supabase
      .from('account_transactions')
      .delete()
      .eq('import_batch_id', batch.id)
      .eq('user_id', batch.userId);
    if (txErr) throw txErr;

    const { error: tradeErr } = await supabase
      .from('trades')
      .delete()
      .eq('import_batch_id', batch.id)
      .eq('user_id', batch.userId);
    if (tradeErr) throw tradeErr;

    const { error: batchErr } = await supabase
      .from('import_batches')
      .update({
        status: batch.status,
        imported_count: 0,
        completed_at: null,
        error_summary: batch.errorSummary,
      })
      .eq('id', batch.id)
      .eq('user_id', batch.userId);
    if (batchErr) throw batchErr;
  });
}

export function syncDeleteAccountTransactionsByIds(
  userId: string,
  transactionIds: string[]
): Promise<boolean> {
  if (!shouldSync(userId) || transactionIds.length === 0) return Promise.resolve(true);
  const supabase = getSupabaseClient()!;
  return runSync('delete duplicate account_transactions', async () => {
    const { error } = await supabase
      .from('account_transactions')
      .delete()
      .in('id', transactionIds)
      .eq('user_id', userId);
    if (error) throw error;
  });
}

export function syncDeleteAllUserData(userId: string): Promise<boolean> {
  if (!shouldSync(userId)) return Promise.resolve(true);
  const supabase = getSupabaseClient()!;
  return runSync('delete user_data', async () => {
    const [attPathsRes, batchPathsRes] = await Promise.all([
      supabase.from('trade_attachments').select('storage_path').eq('user_id', userId),
      supabase.from('import_batches').select('storage_path').eq('user_id', userId),
    ]);

    const attPaths = ((attPathsRes.data ?? []) as Array<{ storage_path: string }>).map(
      (r) => r.storage_path
    );
    const batchPaths = ((batchPathsRes.data ?? []) as Array<{ storage_path: string }>).map(
      (r) => r.storage_path
    );

    // Delete dependent rows before account_profiles / import_batches / strategies / user_profiles
    const step1 = await Promise.all([
      supabase.from('user_preferences').delete().eq('user_id', userId),
      supabase.from('journal_entries').delete().eq('user_id', userId),
      supabase.from('account_transactions').delete().eq('user_id', userId),
      supabase.from('trades').delete().eq('user_id', userId),
    ]);
    for (const res of step1) {
      if (res.error) throw res.error;
    }

    const step2 = await Promise.all([
      supabase.from('import_batches').delete().eq('user_id', userId),
      supabase.from('strategies').delete().eq('user_id', userId),
      supabase.from('tags').delete().eq('user_id', userId),
    ]);
    for (const res of step2) {
      if (res.error) throw res.error;
    }

    const { error: accErr } = await supabase
      .from('account_profiles')
      .delete()
      .eq('user_id', userId);
    if (accErr) throw accErr;

    const { error: profErr } = await supabase.from('user_profiles').delete().eq('id', userId);
    if (profErr) throw profErr;

    await Promise.all([
      removeStoragePathsSafely(supabase, 'trade-attachments', attPaths),
      removeStoragePathsSafely(supabase, 'mt5-imports', batchPaths),
    ]);
  });
}
