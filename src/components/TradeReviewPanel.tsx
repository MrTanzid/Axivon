import { Link } from 'react-router-dom';
import { Pencil, Sparkles } from 'lucide-react';
import type { Strategy, Tag, Trade } from '../types/journal';

interface TradeReviewPanelProps {
  trade: Trade;
  strategy?: Strategy;
  tagMap: Map<string, Tag>;
}

export function TradeReviewPanel({ trade, strategy, tagMap }: TradeReviewPanelProps) {
  const tags = trade.tagIds
    .map((tid) => tagMap.get(tid))
    .filter((t): t is Tag => Boolean(t));

  const hasAnyReview = Boolean(
    strategy ||
      trade.sessionLabel ||
      trade.preTradeEmotion ||
      trade.postTradeEmotion ||
      trade.disciplineScore !== null ||
      tags.length > 0 ||
      trade.notes
  );

  return (
    <section
      className="flex h-full flex-col justify-between rounded-2xl border p-6"
      style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border)' }}
    >
      <div>
        <div className="mb-4 flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold">Review &amp; Psychology</h2>
          {hasAnyReview && trade.disciplineScore !== null && (
            <span
              className="rounded-md px-2 py-0.5 text-xs font-semibold tabular-nums"
              style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
            >
              {trade.disciplineScore} / 5 discipline
            </span>
          )}
        </div>

        {!hasAnyReview ? (
          <div
            className="flex flex-col items-center justify-center rounded-xl px-4 py-6 text-center"
            style={{ backgroundColor: 'var(--bg-elevated)' }}
          >
            <Sparkles className="h-5 w-5" style={{ color: 'var(--text-muted)' }} aria-hidden="true" />
            <p className="mt-2 text-xs font-medium">No review logged yet</p>
            <p className="mt-1 text-xs" style={{ color: 'var(--text-muted)' }}>
              Tag your strategy, session, emotions, and post-trade notes.
            </p>
            <Link
              to={`/app/trades/${trade.id}/edit`}
              className="btn-press mt-3 inline-flex h-8 items-center gap-1.5 rounded-xl border px-3 text-xs font-medium no-underline"
              style={{
                borderColor: 'var(--border-strong)',
                backgroundColor: 'var(--bg-surface)',
                color: 'var(--text-primary)',
              }}
            >
              <Pencil className="h-3 w-3" aria-hidden="true" />
              <span>Add Review</span>
            </Link>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-2.5 text-xs">
              {strategy && (
                <div className="rounded-xl px-3 py-2" style={{ backgroundColor: 'var(--bg-elevated)' }}>
                  <span className="block text-[11px]" style={{ color: 'var(--text-muted)' }}>Strategy</span>
                  <span className="mt-0.5 block truncate font-semibold">{strategy.name}</span>
                </div>
              )}
              {trade.sessionLabel && (
                <div className="rounded-xl px-3 py-2" style={{ backgroundColor: 'var(--bg-elevated)' }}>
                  <span className="block text-[11px]" style={{ color: 'var(--text-muted)' }}>Session</span>
                  <span className="mt-0.5 block truncate font-semibold">{trade.sessionLabel}</span>
                </div>
              )}
              {trade.preTradeEmotion && (
                <div className="rounded-xl px-3 py-2" style={{ backgroundColor: 'var(--bg-elevated)' }}>
                  <span className="block text-[11px]" style={{ color: 'var(--text-muted)' }}>Pre-trade</span>
                  <span className="mt-0.5 block truncate font-semibold">{trade.preTradeEmotion}</span>
                </div>
              )}
              {trade.postTradeEmotion && (
                <div className="rounded-xl px-3 py-2" style={{ backgroundColor: 'var(--bg-elevated)' }}>
                  <span className="block text-[11px]" style={{ color: 'var(--text-muted)' }}>Post-trade</span>
                  <span className="mt-0.5 block truncate font-semibold">{trade.postTradeEmotion}</span>
                </div>
              )}
            </div>

            {tags.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {tags.map((tag) => (
                  <span
                    key={tag.id}
                    className="rounded-md px-2.5 py-1 text-xs font-medium"
                    style={{ backgroundColor: 'var(--bg-elevated)', color: 'var(--text-secondary)' }}
                  >
                    {tag.name}
                  </span>
                ))}
              </div>
            )}

            {trade.notes && (
              <div
                className="rounded-xl p-3.5 text-xs leading-relaxed"
                style={{ backgroundColor: 'var(--bg-elevated)', color: 'var(--text-secondary)' }}
              >
                {trade.notes}
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
