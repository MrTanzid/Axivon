import { Link, useParams } from 'react-router-dom';
import { Pencil, Plus, Upload, Wallet } from 'lucide-react';
import { useApp } from '../data/AppContext';
import { getAccountById, listAccountTransactions } from '../data/accountData';
import { listTrades } from '../data/tradeData';
import { buildRealizedBalanceCurve, calculateAccountMetrics, calculatePropFirmProgress } from '../domain/metrics';
import { formatDateTime, formatMoney } from '../domain/formatters';
import { PageHeader } from '../components/MetricCard';
import { EmptyState } from '../components/EmptyState';
import { TradeDirectionBadge } from '../components/Badges';
import { ProfitLossValue } from '../components/ProfitLossValue';
import { BalanceChart } from '../components/BalanceChart';
import { PropFirmTargetsCard } from '../components/PropFirmTargetsCard';

export function AccountOverviewPage() {
  const { id } = useParams();
  const { user, preferences } = useApp();

  if (!user || !id) return null;

  const account = getAccountById(user.id, id);
  if (!account) {
    return (
      <div className="space-y-6">
        <PageHeader title="Account Not Found" />
        <EmptyState
          icon={Wallet}
          title="Unable to locate this account profile"
          description="It may have been deleted or belongs to a different user session."
          actions={
            <Link
              to="/app/accounts"
              className="btn-press rounded-xl px-4 py-2 text-sm font-medium no-underline"
              style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
            >
              Back to Accounts
            </Link>
          }
        />
      </div>
    );
  }

  const numFmt = preferences?.numberFormat ?? 'en-US';
  const dateFmt = preferences?.dateFormat ?? 'MMM d, yyyy';
  const trades = listTrades(user.id, { accountId: account.id });
  const transactions = listAccountTransactions(user.id, account.id);
  const metrics = calculateAccountMetrics(trades, account.startingBalance, transactions);
  const curve = buildRealizedBalanceCurve(trades, account.startingBalance, transactions);
  const propFirmProgress = calculatePropFirmProgress(account, trades, transactions);

  return (
    <div className="space-y-5">
      <PageHeader
        title={account.name}
        description={`${account.accountType.charAt(0).toUpperCase()}${account.accountType.slice(1)} account in ${account.currency}, ${account.timezone}`}
        actions={
          <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:flex-wrap sm:items-center sm:gap-2.5">
            <Link
              to="/app/trades/new"
              className="btn-press col-span-2 inline-flex h-[42px] items-center justify-center gap-1.5 rounded-xl px-4 text-sm font-medium no-underline sm:col-span-1 sm:h-10"
              style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
            >
              <Plus className="h-4 w-4" />
              <span>Add Trade</span>
            </Link>
            <Link
              to="/app/import"
              className="btn-press inline-flex h-[42px] items-center justify-center gap-1.5 rounded-xl border px-4 text-sm font-medium no-underline sm:h-10"
              style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg-surface)', color: 'var(--text-primary)' }}
            >
              <Upload className="h-4 w-4" />
              <span>Import MT5</span>
            </Link>
            <Link
              to={`/app/accounts/${account.id}/edit`}
              className="btn-press inline-flex h-[42px] items-center justify-center gap-1.5 rounded-xl border px-4 text-sm font-medium no-underline sm:h-10"
              style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg-surface)', color: 'var(--text-primary)' }}
            >
              <Pencil className="h-4 w-4" />
              <span>Edit</span>
            </Link>
          </div>
        }
      />

      <div
        className="grid gap-px overflow-hidden rounded-2xl border"
        style={{ backgroundColor: 'var(--border)', borderColor: 'var(--border)' }}
      >
        <div
          className="grid gap-px sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5"
          style={{ backgroundColor: 'var(--border)' }}
        >
          <div className="flex items-center justify-between gap-2 px-5 py-4" style={{ backgroundColor: 'var(--bg-surface)' }}>
            <span className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>Starting Balance</span>
            <span className="text-right text-lg font-bold tracking-tight tabular-nums">
              {formatMoney(account.startingBalance, account.currency, numFmt)}
            </span>
          </div>
          <div className="flex items-center justify-between gap-2 px-5 py-4" style={{ backgroundColor: 'var(--bg-surface)' }}>
            <span className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>Realized Balance</span>
            <span className="text-right text-lg font-bold tracking-tight tabular-nums">
              {formatMoney(metrics.currentRealizedBalance, account.currency, numFmt)}
            </span>
          </div>
          <div className="flex items-center justify-between gap-2 px-5 py-4" style={{ backgroundColor: 'var(--bg-surface)' }}>
            <span className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>Net P&amp;L</span>
            <span className="text-right text-lg font-bold tracking-tight tabular-nums">
              <ProfitLossValue amount={metrics.netPnl} currency={account.currency} numberFormat={numFmt} showIcon />
            </span>
          </div>
          <div className="flex items-center justify-between gap-2 px-5 py-4" style={{ backgroundColor: 'var(--bg-surface)' }}>
            <span className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>Win Rate</span>
            <span className="text-right text-lg font-bold tracking-tight tabular-nums">{metrics.winRate.toFixed(1)}%</span>
          </div>
          <div className="flex items-center justify-between gap-2 px-5 py-4" style={{ backgroundColor: 'var(--bg-surface)' }}>
            <span className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>Realized Drawdown</span>
            <span className="text-right text-lg font-bold tracking-tight tabular-nums">
              {formatMoney(metrics.realizedDrawdown, account.currency, numFmt)}
            </span>
          </div>
        </div>

        <div className="p-4 sm:p-6" style={{ backgroundColor: 'var(--bg-surface)' }}>
          <h2 className="mb-4 text-sm font-semibold">Realized Balance Curve</h2>
          <BalanceChart points={curve} currency={account.currency} numberFormat={numFmt} />
        </div>

        <div className="grid gap-px lg:grid-cols-2" style={{ backgroundColor: 'var(--border)' }}>
          <div className="p-4 sm:p-6" style={{ backgroundColor: 'var(--bg-surface)' }}>
            <h2 className="mb-3 text-sm font-semibold">Recent Trades</h2>
            {trades.length === 0 ? (
              <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>No trades recorded yet.</p>
            ) : (
              <div className="divide-y" style={{ borderColor: 'var(--border)' }}>
                {trades.slice(0, 8).map((t) => (
                  <Link
                    key={t.id}
                    to={`/app/trades/${t.id}`}
                    className="surface-row-hover -mx-2 flex items-center justify-between rounded-lg px-2 py-2.5 no-underline"
                  >
                    <div className="flex items-center gap-2">
                      <span className="font-medium">{t.symbol}</span>
                      <TradeDirectionBadge side={t.side} />
                    </div>
                    <ProfitLossValue amount={t.netPnl} currency={account.currency} numberFormat={numFmt} />
                  </Link>
                ))}
              </div>
            )}
          </div>

          <div className="p-4 sm:p-6" style={{ backgroundColor: 'var(--bg-surface)' }}>
            <h2 className="mb-3 text-sm font-semibold">Account Transactions</h2>
            {transactions.length === 0 ? (
              <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>No deposits, withdrawals, or fees recorded.</p>
            ) : (
              <div className="divide-y" style={{ borderColor: 'var(--border)' }}>
                {transactions.map((tx) => (
                  <div
                    key={tx.id}
                    className="flex items-center justify-between py-2.5 text-sm"
                  >
                    <div>
                      <div className="font-medium capitalize">{tx.transactionType}</div>
                      <div className="text-xs" style={{ color: 'var(--text-muted)' }}>
                        {formatDateTime(tx.occurredAt, account.timezone, dateFmt)}
                      </div>
                    </div>
                    <ProfitLossValue amount={tx.amount} currency={tx.currency} numberFormat={numFmt} />
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {propFirmProgress.hasTargets && (
        <PropFirmTargetsCard account={account} progress={propFirmProgress} numFmt={numFmt} />
      )}
    </div>
  );
}
