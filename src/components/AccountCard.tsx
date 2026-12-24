import { Link } from 'react-router-dom';
import { Archive, ArchiveRestore, ArrowUpRight, Pencil, Trash2 } from 'lucide-react';
import type { SummaryMetrics } from '../domain/metrics';
import { formatMoney } from '../domain/formatters';
import type { AccountProfile, NumberFormatOption } from '../types/journal';
import { AccountStatusBadge } from './Badges';

const COLOR_DOT: Record<string, string> = {
  emerald: 'var(--accent)',
  blue: 'var(--signal)',
  amber: 'var(--highlight)',
  rose: 'var(--loss)',
  slate: 'var(--text-secondary)',
};

interface AccountCardProps {
  account: AccountProfile;
  metrics: SummaryMetrics;
  numFmt: NumberFormatOption;
  onOpen: (id: string) => void;
  onArchiveToggle: (id: string, status: 'active' | 'archived') => void;
  onDelete: (id: string) => void;
}

export function AccountCard({
  account,
  metrics,
  numFmt,
  onOpen,
  onArchiveToggle,
  onDelete,
}: AccountCardProps) {
  const dotColor = COLOR_DOT[account.colorKey] ?? 'var(--accent)';

  return (
      <article
        className="interactive-card flex flex-col justify-between rounded-2xl border p-5 sm:p-6"
      style={{
        backgroundColor: 'var(--bg-surface)',
        backgroundImage: 'radial-gradient(120% 90% at 100% 0%, rgba(255, 255, 255, 0.025), transparent 60%)',
        borderColor: 'var(--border)',
      }}
    >
      <div>
        {/* Tier 1: Identity header */}
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2.5">
              <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: dotColor }} aria-hidden="true" />
              <h2 className="truncate text-lg font-bold tracking-tight">{account.name}</h2>
            </div>
            <p className="mt-1 text-xs capitalize" style={{ color: 'var(--text-muted)' }}>
              {account.accountType}
              {account.brokerName ? ` · ${account.brokerName}` : ''} · {account.currency}
            </p>
          </div>
          <AccountStatusBadge status={account.status} />
        </div>

        {/* Tier 2: Hero balance & P&L */}
        <div className="mt-6">
          <div className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
            Realized Balance
          </div>
          <div className="mt-1">
            <span className="text-3xl font-bold tracking-tight tabular-nums" style={{ color: 'var(--text-primary)' }}>
              {formatMoney(metrics.currentRealizedBalance, account.currency, numFmt)}
            </span>
          </div>
        </div>

        {/* Tier 3: Supporting strip */}
        <dl
          className="mt-5 grid grid-cols-3 gap-2 rounded-xl px-3 py-3 text-xs sm:gap-3 sm:px-4"
          style={{ backgroundColor: 'var(--bg-elevated)' }}
        >
          <div className="min-w-0">
            <dt style={{ color: 'var(--text-muted)' }}>Starting</dt>
            <dd className="mt-0.5 truncate font-semibold tabular-nums" style={{ color: 'var(--text-secondary)' }}>
              {formatMoney(account.startingBalance, account.currency, numFmt)}
            </dd>
          </div>
          <div className="min-w-0">
            <dt style={{ color: 'var(--text-muted)' }}>Trades</dt>
            <dd className="mt-0.5 font-semibold tabular-nums" style={{ color: 'var(--text-primary)' }}>
              {metrics.totalTrades}
            </dd>
          </div>
          <div className="min-w-0">
            <dt style={{ color: 'var(--text-muted)' }}>Win Rate</dt>
            <dd className="mt-0.5 font-semibold tabular-nums" style={{ color: 'var(--text-primary)' }}>
              {metrics.totalTrades > 0 ? `${metrics.winRate.toFixed(0)}%` : '-'}
            </dd>
          </div>
        </dl>
      </div>

      {/* Tier 4: Primary CTA + tactile secondary buttons */}
      <div
        className="mt-6 flex flex-col gap-2.5 border-t pt-4 min-[420px]:flex-row min-[420px]:items-center min-[420px]:justify-between"
        style={{ borderColor: 'var(--border)' }}
      >
        <button
          type="button"
          onClick={() => onOpen(account.id)}
          className="btn-press inline-flex h-[42px] w-full items-center justify-center gap-1.5 rounded-xl px-4 text-xs font-semibold min-[420px]:h-9 min-[420px]:w-auto"
          style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
        >
          <span>Open Account</span>
          <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
        </button>

        <div className="grid grid-cols-3 gap-2 min-[420px]:flex min-[420px]:items-center">
          <Link
            to={`/app/accounts/${account.id}/edit`}
            className="btn-press inline-flex h-[40px] items-center justify-center gap-1.5 rounded-xl border px-3 text-xs font-medium no-underline transition-colors hover:border-[var(--border-strong)] min-[420px]:h-9"
            style={{
              borderColor: 'var(--border)',
              backgroundColor: 'var(--bg-elevated)',
              color: 'var(--text-primary)',
            }}
          >
            <Pencil className="h-3.5 w-3.5" style={{ color: 'var(--text-secondary)' }} aria-hidden="true" />
            <span>Edit</span>
          </Link>

          <button
            type="button"
            onClick={() => onArchiveToggle(account.id, account.status)}
            aria-label={account.status === 'active' ? `Archive ${account.name}` : `Restore ${account.name}`}
            className="btn-press inline-flex h-[40px] items-center justify-center gap-1.5 rounded-xl border px-3 text-xs font-medium transition-colors hover:border-[var(--border-strong)] min-[420px]:h-9"
            style={{
              borderColor: 'var(--border)',
              backgroundColor: 'var(--bg-elevated)',
              color: 'var(--text-secondary)',
            }}
          >
            {account.status === 'active' ? (
              <>
                <Archive className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Archive</span>
              </>
            ) : (
              <>
                <ArchiveRestore className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Restore</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => onDelete(account.id)}
            aria-label={`Delete ${account.name}`}
            title="Delete account"
            className="btn-press inline-flex h-[40px] items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-medium transition-colors min-[420px]:h-9"
            style={{ backgroundColor: 'var(--loss-bg)', color: 'var(--loss)' }}
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden xl:inline">Delete</span>
          </button>
        </div>
      </div>
    </article>
  );
}
