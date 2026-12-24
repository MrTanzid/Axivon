import { Link } from 'react-router-dom';
import { ArrowUpRight, Plus, Tag as TagIcon, Trash2 } from 'lucide-react';
import type { NumberFormatOption, Tag, TagCategory, Trade } from '../types/journal';
import { calculateAccountMetrics } from '../domain/metrics';
import { EmptyState } from './EmptyState';
import { ProfitLossValue } from './ProfitLossValue';

const CATEGORY_META: Record<TagCategory, { label: string; color: string; bg: string }> = {
  setup: { label: 'Setup', color: 'var(--accent)', bg: 'var(--accent-soft)' },
  mistake: { label: 'Mistake', color: 'var(--loss)', bg: 'var(--loss-bg)' },
  emotion: { label: 'Emotion', color: 'var(--highlight)', bg: 'var(--highlight-soft)' },
  custom: { label: 'Custom', color: 'var(--signal)', bg: 'var(--signal-soft)' },
};

interface TagsPanelProps {
  tags: Tag[];
  trades: Trade[];
  currency: string;
  numFmt: NumberFormatOption;
  onOpenNewModal: () => void;
  onDeleteTag: (tag: Tag) => void;
}

export function TagsPanel({
  tags,
  trades,
  currency,
  numFmt,
  onOpenNewModal,
  onDeleteTag,
}: TagsPanelProps) {
  if (tags.length === 0) {
    return (
      <EmptyState
        icon={TagIcon}
        title="No review tags yet"
        description="Create Setup, Mistake, or Emotion tags to label trades and uncover behavioral patterns."
        actions={
          <button
            type="button"
            onClick={onOpenNewModal}
            className="btn-press inline-flex h-10 items-center gap-1.5 rounded-xl px-5 text-sm font-semibold"
            style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Create First Tag</span>
          </button>
        }
      />
    );
  }

  const gridColsClass =
    tags.length <= 2 ? 'grid gap-5 md:grid-cols-2' : 'grid gap-5 md:grid-cols-2 xl:grid-cols-3';

  return (
    <div className={gridColsClass}>
      {tags.map((tag) => {
        const meta = CATEGORY_META[tag.category] ?? CATEGORY_META.custom;
        const taggedTrades = trades.filter((t) => t.tagIds.includes(tag.id));
        const metrics = calculateAccountMetrics(taggedTrades, 0, []);
        const pnlPositive = metrics.netPnl >= 0;

        return (
          <article
            key={tag.id}
            className="interactive-card flex flex-col justify-between rounded-2xl border p-6"
            style={{
              backgroundColor: 'var(--bg-surface)',
              backgroundImage: 'radial-gradient(120% 90% at 100% 0%, rgba(125, 211, 167, 0.05), transparent 60%)',
              borderColor: 'var(--border)',
            }}
          >
            <div>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2.5">
                    <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: meta.color }} aria-hidden="true" />
                    <h2 className="truncate text-lg font-bold tracking-tight">{tag.name}</h2>
                  </div>
                  <p className="mt-1 text-xs font-medium" style={{ color: meta.color }}>
                    {meta.label} tag
                  </p>
                </div>
                <span
                  className="shrink-0 rounded-md px-2 py-0.5 text-xs font-medium tabular-nums"
                  style={{ backgroundColor: 'var(--bg-elevated)', color: 'var(--text-secondary)' }}
                >
                  {metrics.totalTrades} {metrics.totalTrades === 1 ? 'trade' : 'trades'}
                </span>
              </div>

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
            </div>

            <div
              className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t pt-4"
              style={{ borderColor: 'var(--border)' }}
            >
              <Link
                to="/app/trades"
                className="btn-press inline-flex h-9 items-center gap-1.5 rounded-xl px-4 text-xs font-semibold no-underline"
                style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
              >
                <span>View Trades</span>
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>

              <button
                type="button"
                onClick={() => onDeleteTag(tag)}
                aria-label={`Delete ${tag.name}`}
                title="Delete tag"
                className="btn-press inline-flex h-9 items-center gap-1.5 rounded-xl px-3 text-xs font-medium transition-colors"
                style={{ backgroundColor: 'var(--loss-bg)', color: 'var(--loss)' }}
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Delete</span>
              </button>
            </div>
          </article>
        );
      })}

      {tags.length === 1 && (
        <button
          type="button"
          onClick={onOpenNewModal}
          className="group flex flex-col items-center justify-center rounded-2xl border border-dashed p-8 text-center transition-colors hover:border-[var(--accent)]"
          style={{ borderColor: 'var(--border-strong)', backgroundColor: 'var(--bg-app)' }}
        >
          <span
            className="flex h-11 w-11 items-center justify-center rounded-2xl transition-transform group-hover:-translate-y-0.5"
            style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
          >
            <Plus className="h-5 w-5" aria-hidden="true" />
          </span>
          <span className="mt-3 text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
            Add Another Tag
          </span>
          <span className="mt-1 max-w-xs text-xs" style={{ color: 'var(--text-muted)' }}>
            Track Setup, Mistake, or Emotion tags to isolate what helps or hurts expectancy.
          </span>
        </button>
      )}
    </div>
  );
}
