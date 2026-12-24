import type { AccountProfile, PlanInterval, UserPlan } from '../types/journal';
import { loadDatabase, nowIso, saveDatabase } from './storage';
import { getSupabaseClient } from './supabaseClient';

export const ADMIN_EMAIL = 'admin@axivon.cfd';

export function isAdminEmail(email?: string | null): boolean {
  return (email ?? '').trim().toLowerCase() === ADMIN_EMAIL;
}

function assertAdmin(callerEmail?: string | null): void {
  if (!isAdminEmail(callerEmail)) {
    throw new Error('Unauthorized: Admin access is restricted.');
  }
}

export interface AdminUserSummary {
  id: string;
  email: string;
  displayName: string;
  timezone: string;
  plan: UserPlan;
  planInterval: PlanInterval | null;
  planExpiresAt: string | null;
  effectivePlan: UserPlan;
  isSuspended: boolean;
  isAdmin: boolean;
  accountCount: number;
  activeAccountCount: number;
  tradeCount: number;
  journalCount: number;
  importCount: number;
  totalNetPnl: number;
  accounts: AccountProfile[];
  createdAt: string;
  updatedAt: string;
}

function computeEffectivePlan(plan: UserPlan, planExpiresAt: string | null): UserPlan {
  if (plan !== 'pro') return 'free';
  if (planExpiresAt) {
    const expMs = Date.parse(planExpiresAt);
    if (Number.isFinite(expMs) && expMs < Date.now()) return 'free';
  }
  return 'pro';
}

export async function listAllUsersForAdmin(callerEmail?: string | null): Promise<AdminUserSummary[]> {
  assertAdmin(callerEmail);
  const supabase = getSupabaseClient();

  if (supabase) {
    const [profilesRes, accountsRes, tradesRes, journalRes, importsRes] = await Promise.all([
      supabase.from('user_profiles').select('*').order('created_at', { ascending: false }),
      supabase.from('account_profiles').select('*'),
      supabase.from('trades').select('id, user_id, net_pnl, deleted_at').is('deleted_at', null),
      supabase.from('journal_entries').select('id, user_id'),
      supabase.from('import_batches').select('id, user_id'),
    ]);

    if (profilesRes.error) throw new Error(profilesRes.error.message);
    if (accountsRes.error) throw new Error(accountsRes.error.message);
    if (tradesRes.error) throw new Error(tradesRes.error.message);
    if (journalRes.error) throw new Error(journalRes.error.message);
    if (importsRes.error) throw new Error(importsRes.error.message);

    const accountsByUser = new Map<string, AccountProfile[]>();
    for (const row of (accountsRes.data ?? []) as Array<Record<string, unknown>>) {
      const userId = String(row.user_id);
      const list = accountsByUser.get(userId) ?? [];
      list.push({
        id: String(row.id),
        userId,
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
      });
      accountsByUser.set(userId, list);
    }

    const tradeStats = new Map<string, { count: number; netPnl: number }>();
    for (const row of (tradesRes.data ?? []) as Array<Record<string, unknown>>) {
      const userId = String(row.user_id);
      const curr = tradeStats.get(userId) ?? { count: 0, netPnl: 0 };
      curr.count += 1;
      curr.netPnl += Number(row.net_pnl ?? 0);
      tradeStats.set(userId, curr);
    }

    const journalCounts = new Map<string, number>();
    for (const row of (journalRes.data ?? []) as Array<Record<string, unknown>>) {
      const userId = String(row.user_id);
      journalCounts.set(userId, (journalCounts.get(userId) ?? 0) + 1);
    }

    const importCounts = new Map<string, number>();
    for (const row of (importsRes.data ?? []) as Array<Record<string, unknown>>) {
      const userId = String(row.user_id);
      importCounts.set(userId, (importCounts.get(userId) ?? 0) + 1);
    }

    return ((profilesRes.data ?? []) as Array<Record<string, unknown>>).map((p) => {
      const id = String(p.id);
      const email = typeof p.email === 'string' && p.email ? p.email : id;
      const userAccounts = accountsByUser.get(id) ?? [];
      const tStat = tradeStats.get(id) ?? { count: 0, netPnl: 0 };
      const plan: UserPlan = p.plan === 'pro' ? 'pro' : 'free';
      const planInterval: PlanInterval | null =
        p.plan_interval === 'monthly' || p.plan_interval === 'yearly' ? p.plan_interval : null;
      const planExpiresAt = typeof p.plan_expires_at === 'string' ? p.plan_expires_at : null;
      return {
        id,
        email,
        displayName: typeof p.display_name === 'string' ? p.display_name : '',
        timezone: typeof p.timezone === 'string' ? p.timezone : 'UTC',
        plan,
        planInterval,
        planExpiresAt,
        effectivePlan: computeEffectivePlan(plan, planExpiresAt),
        isSuspended: Boolean(p.is_suspended),
        isAdmin: isAdminEmail(email),
        accountCount: userAccounts.length,
        activeAccountCount: userAccounts.filter((a) => a.status === 'active').length,
        tradeCount: tStat.count,
        journalCount: journalCounts.get(id) ?? 0,
        importCount: importCounts.get(id) ?? 0,
        totalNetPnl: tStat.netPnl,
        accounts: userAccounts,
        createdAt: String(p.created_at),
        updatedAt: String(p.updated_at),
      };
    });
  }

  // Local fallback for tests / offline mode
  const db = loadDatabase();
  return db.profiles.map((p) => {
    const u = db.users.find((user) => user.id === p.id);
    const email = p.email ?? u?.email ?? p.id;
    const userAccounts = db.accounts.filter((a) => a.userId === p.id);
    const userTrades = db.trades.filter((t) => t.userId === p.id && !t.deletedAt);
    const plan: UserPlan = p.plan === 'pro' ? 'pro' : 'free';
    const planInterval: PlanInterval | null = p.planInterval ?? null;
    const planExpiresAt = p.planExpiresAt ?? null;
    return {
      id: p.id,
      email,
      displayName: p.displayName,
      timezone: p.timezone,
      plan,
      planInterval,
      planExpiresAt,
      effectivePlan: computeEffectivePlan(plan, planExpiresAt),
      isSuspended: Boolean(p.isSuspended),
      isAdmin: isAdminEmail(email),
      accountCount: userAccounts.length,
      activeAccountCount: userAccounts.filter((a) => a.status === 'active').length,
      tradeCount: userTrades.length,
      journalCount: db.journalEntries.filter((j) => j.userId === p.id).length,
      importCount: db.importBatches.filter((b) => b.userId === p.id).length,
      totalNetPnl: userTrades.reduce((sum, t) => sum + t.netPnl, 0),
      accounts: userAccounts,
      createdAt: p.createdAt,
      updatedAt: p.updatedAt,
    };
  });
}

export async function setUserPlanByAdmin(
  callerEmail: string | null | undefined,
  targetUserId: string,
  plan: UserPlan,
  interval: PlanInterval | null = null,
  durationDays: number | null = null
): Promise<{ plan: UserPlan; planInterval: PlanInterval | null; planExpiresAt: string | null }> {
  assertAdmin(callerEmail);
  const supabase = getSupabaseClient();
  const now = new Date();
  const ts = now.toISOString();

  const nextPlan: UserPlan = plan === 'pro' ? 'pro' : 'free';
  const nextInterval: PlanInterval | null =
    nextPlan === 'pro' ? (interval ?? 'monthly') : null;
  const nextExpiresAt: string | null =
    nextPlan === 'pro' && durationDays !== null
      ? new Date(now.getTime() + durationDays * 24 * 60 * 60 * 1000).toISOString()
      : null;

  if (supabase) {
    const { error } = await supabase
      .from('user_profiles')
      .update({
        plan: nextPlan,
        plan_interval: nextInterval,
        plan_expires_at: nextExpiresAt,
        updated_at: ts,
      })
      .eq('id', targetUserId);
    if (error) throw new Error(error.message);
  }

  const db = loadDatabase();
  const profile = db.profiles.find((p) => p.id === targetUserId);
  if (profile) {
    profile.plan = nextPlan;
    profile.planInterval = nextInterval;
    profile.planExpiresAt = nextExpiresAt;
    profile.updatedAt = ts;
    saveDatabase(db);
  }

  return { plan: nextPlan, planInterval: nextInterval, planExpiresAt: nextExpiresAt };
}

export async function setUserSuspendedByAdmin(
  callerEmail: string | null | undefined,
  targetUserId: string,
  isSuspended: boolean
): Promise<void> {
  assertAdmin(callerEmail);
  const supabase = getSupabaseClient();
  const ts = nowIso();

  if (supabase) {
    const { error } = await supabase
      .from('user_profiles')
      .update({ is_suspended: isSuspended, updated_at: ts })
      .eq('id', targetUserId);
    if (error) throw new Error(error.message);
  }

  const db = loadDatabase();
  const profile = db.profiles.find((p) => p.id === targetUserId);
  if (profile) {
    profile.isSuspended = isSuspended;
    profile.updatedAt = ts;
    saveDatabase(db);
  }
}

export async function updateUserProfileByAdmin(
  callerEmail: string | null | undefined,
  targetUserId: string,
  updates: { displayName: string; timezone: string }
): Promise<void> {
  assertAdmin(callerEmail);
  const supabase = getSupabaseClient();
  const ts = nowIso();
  const cleanName = updates.displayName.trim();

  if (supabase) {
    const { error } = await supabase
      .from('user_profiles')
      .update({ display_name: cleanName, timezone: updates.timezone, updated_at: ts })
      .eq('id', targetUserId);
    if (error) throw new Error(error.message);
  }

  const db = loadDatabase();
  const profile = db.profiles.find((p) => p.id === targetUserId);
  if (profile) {
    profile.displayName = cleanName;
    profile.timezone = updates.timezone;
    profile.updatedAt = ts;
    saveDatabase(db);
  }
}

export async function deleteUserWorkspaceByAdmin(
  callerEmail: string | null | undefined,
  targetUserId: string,
  targetEmail?: string
): Promise<void> {
  assertAdmin(callerEmail);
  if (isAdminEmail(targetEmail)) {
    throw new Error('Cannot delete the primary admin account.');
  }

  const supabase = getSupabaseClient();
  if (supabase) {
    // Delete dependent rows before account_profiles / import_batches / strategies / user_profiles
    const step1 = await Promise.all([
      supabase.from('user_preferences').delete().eq('user_id', targetUserId),
      supabase.from('journal_entries').delete().eq('user_id', targetUserId),
      supabase.from('account_transactions').delete().eq('user_id', targetUserId),
      supabase.from('trades').delete().eq('user_id', targetUserId),
    ]);
    const err1 = step1.find((r) => r.error)?.error;
    if (err1) throw new Error(err1.message);

    const step2 = await Promise.all([
      supabase.from('import_batches').delete().eq('user_id', targetUserId),
      supabase.from('strategies').delete().eq('user_id', targetUserId),
      supabase.from('tags').delete().eq('user_id', targetUserId),
    ]);
    const err2 = step2.find((r) => r.error)?.error;
    if (err2) throw new Error(err2.message);

    const { error: accErr } = await supabase
      .from('account_profiles')
      .delete()
      .eq('user_id', targetUserId);
    if (accErr) throw new Error(accErr.message);

    const { error: profErr } = await supabase
      .from('user_profiles')
      .delete()
      .eq('id', targetUserId);
    if (profErr) throw new Error(profErr.message);
  }

  const db = loadDatabase();
  db.profiles = db.profiles.filter((p) => p.id !== targetUserId);
  db.preferences = db.preferences.filter((p) => p.userId !== targetUserId);
  db.accounts = db.accounts.filter((a) => a.userId !== targetUserId);
  db.strategies = db.strategies.filter((s) => s.userId !== targetUserId);
  db.tags = db.tags.filter((t) => t.userId !== targetUserId);
  db.trades = db.trades.filter((t) => t.userId !== targetUserId);
  db.executions = db.executions.filter((e) => e.userId !== targetUserId);
  db.attachments = db.attachments.filter((a) => a.userId !== targetUserId);
  db.journalEntries = db.journalEntries.filter((j) => j.userId !== targetUserId);
  db.transactions = db.transactions.filter((tx) => tx.userId !== targetUserId);
  db.importBatches = db.importBatches.filter((b) => b.userId !== targetUserId);
  saveDatabase(db);
}
