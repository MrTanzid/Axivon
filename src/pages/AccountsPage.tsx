import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Plus, Wallet } from 'lucide-react';
import { useApp } from '../data/AppContext';
import {
  archiveAccount,
  deleteAccount,
  listAccountTransactions,
  restoreAccount,
} from '../data/accountData';
import { listTrades } from '../data/tradeData';
import { calculateAccountMetrics } from '../domain/metrics';
import { canCreateActiveAccount } from '../domain/planLimits';
import { PageHeader } from '../components/MetricCard';
import { EmptyState } from '../components/EmptyState';
import { SegmentedControl } from '../components/SegmentedControl';
import { AccountCard } from '../components/AccountCard';
import { ConfirmDialog } from '../components/ConfirmDialog';

export function AccountsPage() {
  const navigate = useNavigate();
  const { user, profile, accounts, preferences, setActiveAccountId, refresh, pushToast } = useApp();
  const [filter, setFilter] = useState<'active' | 'archived'>('active');
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);

  if (!user) return null;

  const numFmt = preferences?.numberFormat ?? 'en-US';
  const activeCount = accounts.filter((a) => a.status === 'active').length;
  const archivedCount = accounts.filter((a) => a.status === 'archived').length;
  const canCreate = canCreateActiveAccount(profile, activeCount);
  const visibleAccounts = accounts.filter((a) => a.status === filter);
  const allTrades = listTrades(user.id);
  const allTx = listAccountTransactions(user.id);

  function handleOpen(id: string) {
    setActiveAccountId(id);
    navigate('/app/dashboard');
  }

  function handleArchiveToggle(id: string, currentStatus: 'active' | 'archived') {
    if (!user) return;
    if (currentStatus === 'active') {
      archiveAccount(user.id, id);
      pushToast('Account archived', 'info', {
        label: 'Undo',
        onClick: () => {
          restoreAccount(user.id, id);
          refresh();
        },
      });
    } else {
      restoreAccount(user.id, id);
      pushToast('Account restored', 'success');
    }
    refresh();
  }

  async function handleConfirmDelete() {
    if (!user || !deleteTargetId) return;
    const synced = await deleteAccount(user.id, deleteTargetId);
    setDeleteTargetId(null);
    if (synced) {
      pushToast('Account and its related records deleted.', 'info');
    }
    refresh();
  }

  const gridColsClass =
    visibleAccounts.length <= 2
      ? 'grid gap-5 md:grid-cols-2'
      : 'grid gap-5 md:grid-cols-2 xl:grid-cols-3';

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <PageHeader
        title="My Accounts"
        description="Separate personal, challenge, and funded ledgers cleanly."
        actions={
          <div className="flex w-full flex-col gap-2.5 sm:w-auto sm:flex-row sm:items-center sm:gap-3">
            <SegmentedControl
              ariaLabel="Account status filter"
              size="md"
              value={filter}
              onChange={setFilter}
              options={[
                { key: 'active', label: `Active (${activeCount})` },
                { key: 'archived', label: `Archived (${archivedCount})` },
              ]}
            />
                        <Link
              to={canCreate ? '/app/accounts/new' : '/app/billing?plan=pro'}
              className="btn-press inline-flex h-[42px] w-full items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold no-underline sm:h-10 sm:w-auto"
              style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>{canCreate ? 'Create Account' : 'Upgrade for More Accounts'}</span>
            </Link>
          </div>
        }
      />

      {visibleAccounts.length === 0 ? (
        <EmptyState
          icon={Wallet}
          title={filter === 'active' ? 'No active account profiles' : 'No archived accounts'}
          description={
            filter === 'active'
              ? 'Create an account profile for your personal, challenge, or funded trading account.'
              : 'Archived account profiles appear here and can be restored anytime.'
          }
          actions={
            filter === 'active' ? (
              <Link
                to="/app/accounts/new"
                className="btn-press inline-flex h-10 items-center gap-1.5 rounded-xl px-5 text-sm font-semibold no-underline"
                style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Create Account</span>
              </Link>
            ) : undefined
          }
        />
      ) : (
        <div className={gridColsClass}>
          {visibleAccounts.map((acc) => {
            const accTrades = allTrades.filter((t) => t.accountId === acc.id);
            const accTx = allTx.filter((tx) => tx.accountId === acc.id);
            const metrics = calculateAccountMetrics(accTrades, acc.startingBalance, accTx);

            return (
              <AccountCard
                key={acc.id}
                account={acc}
                metrics={metrics}
                numFmt={numFmt}
                onOpen={handleOpen}
                onArchiveToggle={handleArchiveToggle}
                onDelete={setDeleteTargetId}
              />
            );
          })}

          {visibleAccounts.length === 1 && filter === 'active' && (
            <Link
              to="/app/accounts/new"
              className="group flex flex-col items-center justify-center rounded-2xl border border-dashed p-8 text-center no-underline transition-colors hover:border-[var(--accent)]"
              style={{ borderColor: 'var(--border-strong)', backgroundColor: 'var(--bg-app)' }}
            >
              <span
                className="flex h-11 w-11 items-center justify-center rounded-2xl transition-transform group-hover:-translate-y-0.5"
                style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
              >
                <Plus className="h-5 w-5" aria-hidden="true" />
              </span>
              <span className="mt-3 text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                Add Another Account
              </span>
              <span className="mt-1 max-w-xs text-xs" style={{ color: 'var(--text-muted)' }}>
                Track a personal, challenge, or funded ledger in its own isolated currency and curve.
              </span>
            </Link>
          )}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTargetId)}
        title="Delete account profile?"
        description="Deleting this profile permanently removes all trades, executions, screenshots, and import batches associated with it. Consider archiving instead if you want to keep history."
        confirmLabel="Delete Permanently"
        destructive
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTargetId(null)}
      />

    </div>
  );
}
