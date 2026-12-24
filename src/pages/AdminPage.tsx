import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Ban,
  CheckCircle2,
  Crown,
  Eye,
  Pencil,
  RefreshCw,
  Search,
  Shield,
  Trash2,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { useApp } from '../data/AppContext';
import {
  deleteUserWorkspaceByAdmin,
  isAdminEmail,
  listAllUsersForAdmin,
  setUserPlanByAdmin,
  setUserSuspendedByAdmin,
  updateUserProfileByAdmin,
  type AdminUserSummary,
} from '../data/adminData';
import { COMMON_TIMEZONES } from '../domain/validation';
import { formatMoney } from '../domain/formatters';
import { PageHeader } from '../components/MetricCard';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { RowActionMenu } from '../components/RowActionMenu';
import { SegmentedControl } from '../components/SegmentedControl';

export function AdminPage() {
  const { user, pushToast } = useApp();
  const [users, setUsers] = useState<AdminUserSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'suspended' | 'pro' | 'free'>('all');

  const [inspectTarget, setInspectTarget] = useState<AdminUserSummary | null>(null);
  const [editTarget, setEditTarget] = useState<AdminUserSummary | null>(null);
  const [editName, setEditName] = useState('');
  const [editTimezone, setEditTimezone] = useState('UTC');
  const [savingEdit, setSavingEdit] = useState(false);

  const [planTarget, setPlanTarget] = useState<AdminUserSummary | null>(null);
  const [savingPlan, setSavingPlan] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<AdminUserSummary | null>(null);
  const [suspendTarget, setSuspendTarget] = useState<AdminUserSummary | null>(null);

  const isAdmin = isAdminEmail(user?.email);

  const loadUsers = useCallback(async () => {
    if (!isAdmin) return;
    setLoading(true);
    setError(null);
    try {
      const list = await listAllUsersForAdmin(user?.email);
      setUsers(list);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load users.');
    } finally {
      setLoading(false);
    }
  }, [isAdmin, user?.email]);

  useEffect(() => {
    void loadUsers();
  }, [loadUsers]);

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users.filter((u) => {
      if (statusFilter === 'active' && u.isSuspended) return false;
      if (statusFilter === 'suspended' && !u.isSuspended) return false;
      if (statusFilter === 'pro' && u.effectivePlan !== 'pro') return false;
      if (statusFilter === 'free' && u.effectivePlan !== 'free') return false;
      if (!q) return true;
      return (
        u.email.toLowerCase().includes(q) ||
        u.displayName.toLowerCase().includes(q) ||
        u.id.toLowerCase().includes(q)
      );
    });
  }, [users, search, statusFilter]);

  const totals = useMemo(() => {
    const totalUsers = users.length;
    const suspendedUsers = users.filter((u) => u.isSuspended).length;
    const proUsers = users.filter((u) => u.effectivePlan === 'pro').length;
    const totalAccounts = users.reduce((s, u) => s + u.accountCount, 0);
    const totalTrades = users.reduce((s, u) => s + u.tradeCount, 0);
    return { totalUsers, suspendedUsers, proUsers, totalAccounts, totalTrades };
  }, [users]);

  if (!user || !isAdmin) return null;

  async function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editTarget || savingEdit) return;
    setSavingEdit(true);
    try {
      await updateUserProfileByAdmin(user?.email, editTarget.id, {
        displayName: editName,
        timezone: editTimezone,
      });
      pushToast(`Updated profile for ${editTarget.email}.`, 'success');
      setEditTarget(null);
      await loadUsers();
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Unable to update user.', 'error');
    } finally {
      setSavingEdit(false);
    }
  }

  async function handleSetUserPlan(
    target: AdminUserSummary,
    plan: 'free' | 'pro',
    interval: 'monthly' | 'yearly' | null,
    durationDays: number | null,
    label: string
  ) {
    if (savingPlan) return;
    setSavingPlan(true);
    try {
      await setUserPlanByAdmin(user?.email, target.id, plan, interval, durationDays);
      pushToast(`Updated ${target.email} to ${label}.`, 'success');
      setPlanTarget(null);
      await loadUsers();
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Unable to update user plan.', 'error');
    } finally {
      setSavingPlan(false);
    }
  }

  async function handleConfirmSuspend() {
    if (!suspendTarget) return;
    const nextState = !suspendTarget.isSuspended;
    try {
      await setUserSuspendedByAdmin(user?.email, suspendTarget.id, nextState);
      pushToast(
        nextState
          ? `Suspended ${suspendTarget.email}.`
          : `Reactivated ${suspendTarget.email}.`,
        'success'
      );
      setSuspendTarget(null);
      await loadUsers();
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Unable to update user status.', 'error');
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    try {
      await deleteUserWorkspaceByAdmin(user?.email, deleteTarget.id, deleteTarget.email);
      pushToast(`Deleted workspace data for ${deleteTarget.email}.`, 'success');
      if (inspectTarget?.id === deleteTarget.id) setInspectTarget(null);
      setDeleteTarget(null);
      await loadUsers();
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Unable to delete user data.', 'error');
    }
  }

  const inputStyle = {
    backgroundColor: 'var(--bg-input)',
    borderColor: 'var(--border)',
    color: 'var(--text-primary)',
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Admin Panel"
        description={`Restricted user & workspace management (${user.email}).`}
        actions={
          <button
            type="button"
            onClick={() => void loadUsers()}
            disabled={loading}
            className="btn-press inline-flex h-[42px] w-full items-center justify-center gap-2 rounded-xl border px-3.5 text-xs font-medium disabled:opacity-50 sm:h-10 sm:w-auto"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border)',
              color: 'var(--text-primary)',
            }}
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        }
      />

      <div
        className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl border xl:grid-cols-4"
        style={{ backgroundColor: 'var(--border)', borderColor: 'var(--border)' }}
      >
        <div className="p-5" style={{ backgroundColor: 'var(--bg-surface)' }}>
          <div className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>Total Users</div>
          <div className="mt-2 text-2xl font-bold tracking-tight tabular-nums">{totals.totalUsers}</div>
          <div className="mt-1 text-xs" style={{ color: 'var(--text-muted)' }}>{totals.suspendedUsers} suspended</div>
        </div>
        <div className="p-5" style={{ backgroundColor: 'var(--bg-surface)' }}>
          <div className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>Pro Users</div>
          <div className="mt-2 text-2xl font-bold tracking-tight tabular-nums" style={{ color: 'var(--profit)' }}>
            {totals.proUsers}
          </div>
          <div className="mt-1 text-xs" style={{ color: 'var(--text-muted)' }}>
            {totals.totalUsers - totals.proUsers} on Free
          </div>
        </div>
        <div className="p-5" style={{ backgroundColor: 'var(--bg-surface)' }}>
          <div className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>Trading Accounts</div>
          <div className="mt-2 text-2xl font-bold tracking-tight tabular-nums">{totals.totalAccounts}</div>
        </div>
        <div className="p-5" style={{ backgroundColor: 'var(--bg-surface)' }}>
          <div className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>Total Trades Logged</div>
          <div className="mt-2 text-2xl font-bold tracking-tight tabular-nums">{totals.totalTrades}</div>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-xl border px-4 py-3 text-sm"
          style={{
            backgroundColor: 'var(--loss-bg)',
            borderColor: 'var(--loss)',
            color: 'var(--loss)',
          }}
        >
          {error}
        </div>
      )}

      <div
        className="rounded-2xl border"
        style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border)' }}
      >
        <div
          className="flex flex-col gap-3 border-b px-5 py-4 sm:flex-row sm:items-center sm:justify-between"
          style={{ borderColor: 'var(--border)' }}
        >
          <div className="relative flex-1 sm:max-w-xs">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2"
              style={{ color: 'var(--text-muted)' }}
              aria-hidden="true"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search email, name, or ID..."
              aria-label="Search users"
              className="w-full rounded-xl border py-2 pl-9 pr-3 text-sm"
              style={inputStyle}
            />
          </div>

          <SegmentedControl
            ariaLabel="Filter users by status or plan"
            size="sm"
            value={statusFilter}
            onChange={setStatusFilter}
            options={[
              { key: 'all', label: `All (${users.length})` },
              { key: 'pro', label: `Pro (${totals.proUsers})` },
              { key: 'free', label: 'Free' },
              { key: 'active', label: 'Active' },
              { key: 'suspended', label: 'Suspended' },
            ]}
          />
        </div>

        {loading ? (
          <div className="px-5 py-12 text-center text-sm" style={{ color: 'var(--text-secondary)' }}>
            Loading user directory...
          </div>
        ) : filteredUsers.length === 0 ? (
          <div className="px-5 py-12 text-center text-sm" style={{ color: 'var(--text-secondary)' }}>
            No matching users found.
          </div>
        ) : (
          <>
            {/* Mobile & small tablet stacked cards (no horizontal scrolling) */}
            <div className="divide-y md:hidden" style={{ borderColor: 'var(--border)' }}>
              {filteredUsers.map((u) => {
                const pnlColor =
                  u.totalNetPnl > 0
                    ? 'var(--profit)'
                    : u.totalNetPnl < 0
                      ? 'var(--loss)'
                      : 'var(--text-secondary)';
                return (
                  <div key={u.id} className="space-y-3 p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="truncate text-sm font-medium" style={{ color: 'var(--text-primary)' }}>
                          {u.email}
                        </div>
                        <div className="truncate text-xs" style={{ color: 'var(--text-muted)' }}>
                          {u.displayName || 'No display name'} · {u.id.slice(0, 8)}
                        </div>
                      </div>
                      <div className="shrink-0">
                        {u.isAdmin ? (
                          <span
                            className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium"
                            style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
                          >
                            <Shield className="h-3 w-3" />
                            Admin
                          </span>
                        ) : u.isSuspended ? (
                          <span
                            className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium"
                            style={{ backgroundColor: 'var(--loss-bg)', color: 'var(--loss)' }}
                          >
                            <Ban className="h-3 w-3" />
                            Suspended
                          </span>
                        ) : (
                          <span
                            className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium"
                            style={{ backgroundColor: 'var(--profit-bg)', color: 'var(--profit)' }}
                          >
                            <CheckCircle2 className="h-3 w-3" />
                            Active
                          </span>
                        )}
                      </div>
                    </div>

                    <div
                      className="grid grid-cols-2 gap-2 rounded-xl border p-2.5 text-xs"
                      style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border)' }}
                    >
                      <div>
                        <span style={{ color: 'var(--text-muted)' }}>Accounts: </span>
                        <span className="font-medium tabular-nums" style={{ color: 'var(--text-primary)' }}>
                          {u.accountCount}
                        </span>
                      </div>
                      <div>
                        <span style={{ color: 'var(--text-muted)' }}>Trades: </span>
                        <span className="font-medium tabular-nums" style={{ color: 'var(--text-primary)' }}>
                          {u.tradeCount}
                        </span>
                      </div>
                      <div>
                        <span style={{ color: 'var(--text-muted)' }}>Net P&amp;L: </span>
                        <span className="font-medium tabular-nums" style={{ color: pnlColor }}>
                          {formatMoney(u.totalNetPnl, 'USD')}
                        </span>
                      </div>
                      <div>
                        <span style={{ color: 'var(--text-muted)' }}>Joined: </span>
                        <span className="tabular-nums" style={{ color: 'var(--text-secondary)' }}>
                          {u.createdAt.slice(0, 10)}
                        </span>
                      </div>
                      <div className="col-span-2 flex items-center justify-between gap-2">
                        <div>
                          <span style={{ color: 'var(--text-muted)' }}>Plan: </span>
                          <span
                            className="font-semibold uppercase"
                            style={{ color: u.effectivePlan === 'pro' ? 'var(--profit)' : 'var(--text-secondary)' }}
                          >
                            {u.effectivePlan === 'pro' ? 'Pro' : 'Free'}
                          </span>
                          {u.effectivePlan === 'pro' && (
                            <span className="ml-1.5" style={{ color: 'var(--text-muted)' }}>
                              {u.planExpiresAt ? `until ${u.planExpiresAt.slice(0, 10)}` : '(Lifetime)'}
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="col-span-2 truncate">
                        <span style={{ color: 'var(--text-muted)' }}>Timezone: </span>
                        <span style={{ color: 'var(--text-secondary)' }}>{u.timezone}</span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setPlanTarget(u)}
                        aria-label={`Manage plan for ${u.email}`}
                        className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium hover:opacity-80"
                        style={{
                          borderColor: 'var(--border)',
                          color: u.effectivePlan === 'pro' ? 'var(--profit)' : 'var(--text-primary)',
                        }}
                      >
                        <Crown className="h-3.5 w-3.5" />
                        <span>{u.effectivePlan === 'pro' ? 'Manage Plan' : 'Make Pro'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setInspectTarget(u)}
                        aria-label={`Inspect ${u.email}`}
                        className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium hover:opacity-80"
                        style={{ borderColor: 'var(--border)', color: 'var(--text-secondary)' }}
                      >
                        <Eye className="h-3.5 w-3.5" />
                        <span>Inspect</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditTarget(u);
                          setEditName(u.displayName);
                          setEditTimezone(u.timezone);
                        }}
                        aria-label={`Edit ${u.email}`}
                        className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium hover:opacity-80"
                        style={{ borderColor: 'var(--border)', color: 'var(--text-secondary)' }}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        <span>Edit</span>
                      </button>
                      {!u.isAdmin && (
                        <>
                          <button
                            type="button"
                            onClick={() => setSuspendTarget(u)}
                            aria-label={u.isSuspended ? `Reactivate ${u.email}` : `Suspend ${u.email}`}
                            className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium hover:opacity-80"
                            style={{
                              borderColor: 'var(--border)',
                              color: u.isSuspended ? 'var(--profit)' : 'var(--highlight)',
                            }}
                          >
                            {u.isSuspended ? (
                              <CheckCircle2 className="h-3.5 w-3.5" />
                            ) : (
                              <Ban className="h-3.5 w-3.5" />
                            )}
                            <span>{u.isSuspended ? 'Reactivate' : 'Suspend'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(u)}
                            aria-label={`Delete ${u.email}`}
                            className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium hover:opacity-80"
                            style={{ borderColor: 'var(--border)', color: 'var(--loss)' }}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            <span>Delete</span>
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desktop table */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full min-w-[760px] border-collapse text-left text-sm">
              <thead>
                <tr
                  className="border-b text-[11px] font-medium uppercase tracking-wider"
                  style={{ borderColor: 'var(--border)', color: 'var(--text-muted)' }}
                >
                  <th className="px-5 py-3 font-medium">User</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium">Plan</th>
                  <th className="px-4 py-3 font-medium">Timezone</th>
                  <th className="px-4 py-3 text-right font-medium">Accounts</th>
                  <th className="px-4 py-3 text-right font-medium">Trades</th>
                  <th className="px-4 py-3 text-right font-medium">Net P&amp;L</th>
                  <th className="px-4 py-3 font-medium">Joined</th>
                  <th className="px-5 py-3 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredUsers.map((u) => (
                  <tr
                    key={u.id}
                    className="border-b last:border-b-0"
                    style={{ borderColor: 'var(--border)' }}
                  >
                    <td className="px-5 py-3.5">
                      <div className="font-medium" style={{ color: 'var(--text-primary)' }}>
                        {u.email}
                      </div>
                      <div className="text-xs" style={{ color: 'var(--text-muted)' }}>
                        {u.displayName || 'No display name'} · {u.id.slice(0, 8)}
                      </div>
                    </td>
                    <td className="px-4 py-3.5">
                      {u.isAdmin ? (
                        <span
                          className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium"
                          style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
                        >
                          <Shield className="h-3 w-3" />
                          Admin
                        </span>
                      ) : u.isSuspended ? (
                        <span
                          className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium"
                          style={{ backgroundColor: 'var(--loss-bg)', color: 'var(--loss)' }}
                        >
                          <Ban className="h-3 w-3" />
                          Suspended
                        </span>
                      ) : (
                        <span
                          className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium"
                          style={{ backgroundColor: 'var(--profit-bg)', color: 'var(--profit)' }}
                        >
                          <CheckCircle2 className="h-3 w-3" />
                          Active
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3.5">
                      {u.effectivePlan === 'pro' ? (
                        <div>
                          <span
                            className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold"
                            style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--profit)' }}
                          >
                            <Crown className="h-3 w-3" />
                            Pro
                          </span>
                          <div className="mt-1 text-[11px] tabular-nums" style={{ color: 'var(--text-muted)' }}>
                            {u.planExpiresAt ? `Until ${u.planExpiresAt.slice(0, 10)}` : 'Lifetime'}
                          </div>
                        </div>
                      ) : (
                        <span
                          className="inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium"
                          style={{ backgroundColor: 'var(--bg-elevated)', color: 'var(--text-secondary)' }}
                        >
                          Free
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-xs" style={{ color: 'var(--text-secondary)' }}>
                      {u.timezone}
                    </td>
                    <td className="px-4 py-3.5 text-right tabular-nums">
                      {u.accountCount}
                    </td>
                    <td className="px-4 py-3.5 text-right tabular-nums">
                      {u.tradeCount}
                    </td>
                    <td
                      className="px-4 py-3.5 text-right font-medium tabular-nums"
                      style={{
                        color:
                          u.totalNetPnl > 0
                            ? 'var(--profit)'
                            : u.totalNetPnl < 0
                              ? 'var(--loss)'
                              : 'var(--text-secondary)',
                      }}
                    >
                      {formatMoney(u.totalNetPnl, 'USD')}
                    </td>
                    <td className="px-4 py-3.5 text-xs tabular-nums" style={{ color: 'var(--text-muted)' }}>
                      {u.createdAt.slice(0, 10)}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <RowActionMenu
                        ariaLabel={`Actions for ${u.email}`}
                        items={[
                          {
                            label: u.effectivePlan === 'pro' ? 'Manage plan' : 'Make Pro',
                            icon: Crown,
                            tone: 'accent',
                            onClick: () => setPlanTarget(u),
                          },
                          {
                            label: 'Inspect accounts',
                            icon: Eye,
                            onClick: () => setInspectTarget(u),
                          },
                          {
                            label: 'Edit profile',
                            icon: Pencil,
                            onClick: () => {
                              setEditTarget(u);
                              setEditName(u.displayName);
                              setEditTimezone(u.timezone);
                            },
                          },
                          ...(!u.isAdmin
                            ? [
                                {
                                  label: u.isSuspended ? 'Reactivate' : 'Suspend',
                                  icon: u.isSuspended ? CheckCircle2 : Ban,
                                  tone: (u.isSuspended ? 'accent' : 'default') as 'accent' | 'default',
                                  onClick: () => setSuspendTarget(u),
                                },
                                {
                                  label: 'Delete',
                                  icon: Trash2,
                                  tone: 'danger' as const,
                                  onClick: () => setDeleteTarget(u),
                                },
                              ]
                            : []),
                        ]}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            </div>
          </>
        )}
      </div>

      {/* Inspect User Accounts Modal */}
      {inspectTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Inspect user workspace"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
        >
          <div
            className="w-full max-w-lg rounded-2xl border p-6"
            style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border)' }}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="flex items-center gap-2 text-base font-semibold">
                  <Users className="h-4 w-4" style={{ color: 'var(--accent)' }} />
                  {inspectTarget.email}
                </h2>
                <p className="mt-0.5 text-xs" style={{ color: 'var(--text-muted)' }}>
                  {inspectTarget.journalCount} journal entries · {inspectTarget.importCount} imports ·{' '}
                  {inspectTarget.tradeCount} trades
                </p>
              </div>
              <button
                type="button"
                onClick={() => setInspectTarget(null)}
                aria-label="Close"
                className="rounded-lg p-1"
                style={{ color: 'var(--text-secondary)' }}
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-2.5 max-h-80 overflow-y-auto">
              {inspectTarget.accounts.length === 0 ? (
                <p className="rounded-xl border px-4 py-6 text-center text-xs" style={{ borderColor: 'var(--border)', color: 'var(--text-muted)' }}>
                  No trading accounts created yet.
                </p>
              ) : (
                inspectTarget.accounts.map((acc) => (
                  <div
                    key={acc.id}
                    className="flex items-center justify-between rounded-xl border px-3.5 py-2.5 text-sm"
                    style={{ backgroundColor: 'var(--bg-app)', borderColor: 'var(--border)' }}
                  >
                    <div className="flex items-center gap-2.5">
                      <Wallet className="h-4 w-4" style={{ color: 'var(--accent)' }} />
                      <div>
                        <div className="font-medium">{acc.name}</div>
                        <div className="text-xs" style={{ color: 'var(--text-muted)' }}>
                          {acc.accountType} · {acc.currency} · {acc.status}
                        </div>
                      </div>
                    </div>
                    <div className="text-right text-xs font-medium tabular-nums">
                      {formatMoney(acc.startingBalance, acc.currency)}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Edit User Profile Modal */}
      {editTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Edit user profile"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
        >
          <form
            onSubmit={handleSaveEdit}
            className="w-full max-w-md space-y-4 rounded-2xl border p-6"
            style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border)' }}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold">Edit User Profile</h2>
              <button
                type="button"
                onClick={() => setEditTarget(null)}
                aria-label="Close"
                style={{ color: 'var(--text-secondary)' }}
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
              {editTarget.email}
            </p>
            <div>
              <label className="mb-1.5 block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                Display Name
              </label>
              <input
                type="text"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                className="w-full rounded-xl border px-3 py-2 text-sm"
                style={inputStyle}
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                Timezone
              </label>
              <select
                value={editTimezone}
                onChange={(e) => setEditTimezone(e.target.value)}
                className="w-full rounded-xl border px-3 py-2 text-sm"
                style={inputStyle}
              >
                {COMMON_TIMEZONES.map((tz) => (
                  <option key={tz} value={tz}>
                    {tz}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditTarget(null)}
                className="rounded-xl border px-4 py-2 text-xs font-medium"
                style={{ borderColor: 'var(--border)', color: 'var(--text-secondary)' }}
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingEdit}
                className="btn-press rounded-xl px-4 py-2 text-xs font-medium disabled:opacity-50"
                style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
              >
                {savingEdit ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Manage User Plan Modal */}
      {planTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Manage user subscription plan"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm"
          onClick={() => !savingPlan && setPlanTarget(null)}
        >
          <div
            className="w-full max-w-md space-y-4 rounded-2xl border p-6"
            style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-strong)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="flex items-center gap-2 text-base font-bold" style={{ color: 'var(--text-primary)' }}>
                  <Crown className="h-4 w-4" style={{ color: 'var(--profit)' }} />
                  Manage Plan
                </h2>
                <p className="mt-1 text-xs" style={{ color: 'var(--text-secondary)' }}>
                  {planTarget.email} · Currently{' '}
                  <strong style={{ color: planTarget.effectivePlan === 'pro' ? 'var(--profit)' : 'var(--text-primary)' }}>
                    {planTarget.effectivePlan === 'pro' ? 'Pro' : 'Free'}
                  </strong>
                  {planTarget.effectivePlan === 'pro'
                    ? planTarget.planExpiresAt
                      ? ` (until ${planTarget.planExpiresAt.slice(0, 10)})`
                      : ' (Lifetime)'
                    : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => !savingPlan && setPlanTarget(null)}
                aria-label="Close plan modal"
                className="rounded-lg border p-1.5"
                style={{ borderColor: 'var(--border)', color: 'var(--text-secondary)' }}
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid gap-2.5">
              <button
                type="button"
                disabled={savingPlan}
                onClick={() => void handleSetUserPlan(planTarget, 'pro', 'monthly', 30, 'Pro (30 days)')}
                className="btn-press flex items-center justify-between rounded-xl border px-4 py-3 text-left text-sm font-medium disabled:opacity-50"
                style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
              >
                <span>Make Pro · Monthly</span>
                <span className="text-xs" style={{ color: 'var(--profit)' }}>30 days</span>
              </button>
              <button
                type="button"
                disabled={savingPlan}
                onClick={() => void handleSetUserPlan(planTarget, 'pro', 'yearly', 365, 'Pro (1 year)')}
                className="btn-press flex items-center justify-between rounded-xl border px-4 py-3 text-left text-sm font-medium disabled:opacity-50"
                style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
              >
                <span>Make Pro · Yearly</span>
                <span className="text-xs" style={{ color: 'var(--profit)' }}>365 days</span>
              </button>
              <button
                type="button"
                disabled={savingPlan}
                onClick={() => void handleSetUserPlan(planTarget, 'pro', 'yearly', null, 'Pro (Lifetime)')}
                className="btn-press flex items-center justify-between rounded-xl px-4 py-3 text-left text-sm font-semibold disabled:opacity-50"
                style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
              >
                <span>Make Pro · Lifetime</span>
                <span className="text-xs opacity-90">Never expires</span>
              </button>
              <button
                type="button"
                disabled={savingPlan}
                onClick={() => void handleSetUserPlan(planTarget, 'free', null, null, 'Free')}
                className="btn-press flex items-center justify-between rounded-xl border px-4 py-3 text-left text-sm font-medium disabled:opacity-50"
                style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--loss)', color: 'var(--loss)' }}
              >
                <span>Downgrade to Free</span>
                <span className="text-xs">Removes Pro access</span>
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(suspendTarget)}
        title={suspendTarget?.isSuspended ? 'Reactivate user?' : 'Suspend user?'}
        description={
          suspendTarget?.isSuspended
            ? `Allow ${suspendTarget?.email} to sign in and access their AXIVON workspace again.`
            : `Block ${suspendTarget?.email} from signing in or syncing data until reactivated.`
        }
        confirmLabel={suspendTarget?.isSuspended ? 'Reactivate' : 'Suspend'}
        destructive={!suspendTarget?.isSuspended}
        onCancel={() => setSuspendTarget(null)}
        onConfirm={() => void handleConfirmSuspend()}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete user workspace data?"
        description={`This permanently deletes all profiles, accounts, trades, journal entries, and import records for ${deleteTarget?.email}.`}
        confirmLabel="Delete User Data"
        destructive
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void handleConfirmDelete()}
      />
    </div>
  );
}
