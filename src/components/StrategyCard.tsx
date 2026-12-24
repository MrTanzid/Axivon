import { Link } from 'react-router-dom';
import { ArrowUpRight, Pencil, Trash2 } from 'lucide-react';
import type { SummaryMetrics } from '../domain/metrics';
import type { NumberFormatOption, Strategy } from '../types/journal';
import { ProfitLossValue } from './ProfitLossValue';

const COLOR_DOT: Record<string, string> = {
  emerald: 'var(--accent)',
  amber: 'var(--highlight)',
  blue: 'var(--signal)',
  rose: 'var(--loss)',
  slate: 'var(--text-secondary)',
};

interface StrategyCardProps {
  strategy: Strategy;
  metrics: SummaryMetrics;
  currency: string;
  numFmt: NumberFormatOption;
  onEdit: (strategy: Strategy) => void;
  onDelete: (strategy: Strategy) => void;
}

export function StrategyCard({
  strategy,
  metrics,
  currency,
  numFmt,
  onEdit,
  onDelete,
}: StrategyCardProps) {
  const dotColor = COLOR_DOT[strategy.colorKey] ?? 'var(--accent)';
  const hasRules = Boolean(strategy.entryRules || strategy.exitRules);
  const pnlPositive = metrics.netPnl >= 0;

  return (
    <article
      className="interactive-card flex flex-col justify-between rounded-2xl border p-6"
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
              <h2 className="truncate text-lg font-bold tracking-tight">{strategy.name}</h2>
            </div>
            {strategy.description && (
              <p className="mt-1 line-clamp-2 text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                {strategy.description}
              </p>
            )}
          </div>
          <span
            className="shrink-0 rounded-md px-2 py-0.5 text-xs font-medium tabular-nums"
            style={{ backgroundColor: 'var(--bg-elevated)', color: 'var(--text-secondary)' }}
          >
            {metrics.totalTrades} {metrics.totalTrades === 1 ? 'trade' : 'trades'}
          </span>
        </div>

        {/* Tier 2: Hero Net P&L */}
        <div className="mt-6">
          <div className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
            Realized Net P&amp;L
          </div>
          <div className="mt-1 flex flex-wrap items-baseline gap-3">
            <span className="text-3xl font-bold tracking-tight tabular-nums">
              <ProfitLossValue amount={metrics.netPnl} currency={currency} numberFormat={numFmt} />
            </span>
            {metrics.totalTrades > 0 && (
              <span
                className="inline-flex items-center rounded-lg px-2.5 py-0.5 text-xs font-semibold tabular-nums"
                style={{
                  backgroundColor: pnlPositive ? 'var(--profit-bg)' : 'var(--loss-bg)',
                  color: pnlPositive ? 'var(--profit)' : 'var(--loss)',
                }}
              >
                {metrics.winRate.toFixed(0)}% win
              </span>
            )}
          </div>
        </div>

        {/* Tier 3: Supporting strip */}
        <dl
          className="mt-5 grid grid-cols-3 gap-3 rounded-xl px-4 py-3 text-xs"
          style={{ backgroundColor: 'var(--bg-elevated)' }}
        >
          <div>
            <dt style={{ color: 'var(--text-muted)' }}>Trades</dt>
            <dd className="mt-0.5 font-semibold tabular-nums" style={{ color: 'var(--text-primary)' }}>
              {metrics.totalTrades}
            </dd>
          </div>
          <div>
            <dt style={{ color: 'var(--text-muted)' }}>Win Rate</dt>
            <dd className="mt-0.5 font-semibold tabular-nums" style={{ color: 'var(--text-primary)' }}>
              {metrics.totalTrades > 0 ? `${metrics.winRate.toFixed(0)}%` : '-'}
            </dd>
          </div>
          <div>
            <dt style={{ color: 'var(--text-muted)' }}>Profit Factor</dt>
            <dd className="mt-0.5 font-semibold tabular-nums" style={{ color: 'var(--text-primary)' }}>
              {metrics.profitFactor !== null ? metrics.profitFactor.toFixed(2) : '-'}
            </dd>
          </div>
        </dl>

        {hasRules && (
          <dl
            className="mt-3 grid gap-3 rounded-xl px-4 py-3 text-xs sm:grid-cols-2"
            style={{ backgroundColor: 'var(--bg-elevated)' }}
          >
            <div>
              <dt className="font-medium" style={{ color: 'var(--text-muted)' }}>Entry Rules</dt>
              <dd className="mt-1 line-clamp-2 whitespace-pre-line leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                {strategy.entryRules || '-'}
              </dd>
            </div>
            <div>
              <dt className="font-medium" style={{ color: 'var(--text-muted)' }}>Exit Rules</dt>
              <dd className="mt-1 line-clamp-2 whitespace-pre-line leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                {strategy.exitRules || '-'}
              </dd>
            </div>
          </dl>
        )}
      </div>

      {/* Tier 4: Primary CTA + tactile secondary buttons */}
      <div
        className="mt-6 flex flex-col gap-2.5 border-t pt-4 min-[420px]:flex-row min-[420px]:items-center min-[420px]:justify-between"
        style={{ borderColor: 'var(--border)' }}
      >
        <Link
          to="/app/trades"
          className="btn-press inline-flex h-[42px] w-full items-center justify-center gap-1.5 rounded-xl px-4 text-xs font-semibold no-underline min-[420px]:h-9 min-[420px]:w-auto"
          style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
        >
          <span>View Trades</span>
          <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>

        <div className="grid grid-cols-2 gap-2 min-[420px]:flex min-[420px]:items-center">
          <button
            type="button"
            onClick={() => onEdit(strategy)}
            className="btn-press inline-flex h-[40px] items-center justify-center gap-1.5 rounded-xl border px-3 text-xs font-medium transition-colors hover:border-[var(--border-strong)] min-[420px]:h-9"
            style={{
              borderColor: 'var(--border)',
              backgroundColor: 'var(--bg-elevated)',
              color: 'var(--text-primary)',
            }}
          >
            <Pencil className="h-3.5 w-3.5" style={{ color: 'var(--text-secondary)' }} aria-hidden="true" />
            <span>Edit</span>
          </button>

          <button
            type="button"
            onClick={() => onDelete(strategy)}
            aria-label={`Delete ${strategy.name}`}
            title="Delete strategy"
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
