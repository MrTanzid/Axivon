import { Link } from 'react-router-dom';
import { Image as ImageIcon, Pencil, Trash2 } from 'lucide-react';
import type { AccountProfile, DateFormatOption, NumberFormatOption, Trade } from '../types/journal';
import { formatDateTime, formatPrice } from '../domain/formatters';
import { ProfitLossValue } from './ProfitLossValue';
import { TradeDirectionBadge, TradeSourceBadge } from './Badges';

interface TradeMobileCardsProps {
  rows: Trade[];
  accountMap: Map<string, AccountProfile>;
  strategyMap: Map<string, string>;
  attCounts: Record<string, number>;
  fallbackTz: string;
  dateFmt: DateFormatOption;
  numFmt: NumberFormatOption;
  onDelete: (target: { id: string; symbol: string }) => void;
}

export function TradeMobileCards({
  rows,
  accountMap,
  strategyMap,
  attCounts,
  fallbackTz,
  dateFmt,
  numFmt,
  onDelete,
}: TradeMobileCardsProps) {
  return (
    <div className="divide-y md:hidden" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg-surface)' }}>
      {rows.map((t) => {
        const acc = accountMap.get(t.accountId);
        const tz = acc?.timezone ?? fallbackTz;
        const shotCount = attCounts[t.id] ?? 0;
        const stratName = t.strategyId ? strategyMap.get(t.strategyId) : null;

        return (
          <article
            key={t.id}
            className="p-4"
            style={{ borderColor: 'var(--border)' }}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <Link to={`/app/trades/${t.id}`} className="text-base font-bold tracking-tight hover:underline">
                    {t.symbol}
                  </Link>
                  <TradeDirectionBadge side={t.side} />
                  <TradeSourceBadge source={t.source} editedAfterImport={t.editedAfterImport} />
                </div>
                <div className="mt-1 text-xs tabular-nums" style={{ color: 'var(--text-muted)' }}>
                  <span style={{ color: 'var(--text-secondary)' }}>{acc?.name ?? 'Account'}</span> ·{' '}
                  {formatDateTime(t.closedAt, tz, dateFmt)}
                </div>
              </div>

              <div className="shrink-0 text-right">
                <div className="text-lg font-bold tracking-tight tabular-nums">
                  <ProfitLossValue amount={t.netPnl} currency={acc?.currency ?? 'USD'} numberFormat={numFmt} />
                </div>
                <div className="mt-0.5 text-xs tabular-nums" style={{ color: 'var(--text-muted)' }}>
                  {t.rMultiple !== null ? `${t.rMultiple}R` : 'No R'}
                </div>
              </div>
            </div>

            <div className="mt-2.5 text-xs tabular-nums" style={{ color: 'var(--text-muted)' }}>
              {t.volumeLots.toFixed(2)} lots · {formatPrice(t.entryPrice)} &rarr; {formatPrice(t.exitPrice)}
              {stratName ? ` · ${stratName}` : ''}
            </div>

            <div
              className="mt-3 flex flex-wrap items-center gap-2 border-t pt-3"
              style={{ borderColor: 'var(--border)' }}
            >
              {shotCount > 0 && (
                <Link
                  to={`/app/trades/${t.id}`}
                  className="btn-press inline-flex h-[40px] flex-1 items-center justify-center gap-1.5 rounded-xl border px-3 text-xs font-medium no-underline"
                  style={{
                    borderColor: 'var(--border)',
                    backgroundColor: 'var(--bg-elevated)',
                    color: 'var(--signal)',
                  }}
                >
                  <ImageIcon className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{shotCount === 1 ? 'View Photo' : `Photos (${shotCount})`}</span>
                </Link>
              )}
              <Link
                to={`/app/trades/${t.id}/edit`}
                className="btn-press inline-flex h-[40px] flex-1 items-center justify-center gap-1.5 rounded-xl border px-3.5 text-xs font-medium no-underline"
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
                onClick={() => onDelete({ id: t.id, symbol: t.symbol })}
                aria-label={`Delete ${t.symbol} trade`}
                className="btn-press inline-flex h-[40px] flex-1 items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-medium"
                style={{ backgroundColor: 'var(--loss-bg)', color: 'var(--loss)' }}
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Delete</span>
              </button>
            </div>
          </article>
        );
      })}
    </div>
  );
}
