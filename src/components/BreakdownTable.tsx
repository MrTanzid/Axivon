import type React from 'react';
import { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, ArrowUpRight, Download, Lock, Search } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import type { BreakdownRow } from '../domain/breakdowns';
import { buildBreakdownCsv, triggerCsvDownload } from '../domain/csvExport';
import { useApp } from '../data/AppContext';
import { hasProAccess } from '../domain/planLimits';
import { ProfitLossValue } from './ProfitLossValue';

interface BreakdownTableProps {
  rows: BreakdownRow[];
  currency: string;
  hidePnlForMixedCurrency?: boolean;
  exportFilename?: string;
  onRowClick?: (row: BreakdownRow) => void;
  headerTabs?: React.ReactNode;
  embedded?: boolean;
}

type SortKey = 'label' | 'trades' | 'winRate' | 'profitFactor' | 'averageR' | 'netPnl';

export function BreakdownTable({
  rows,
  currency,
  hidePnlForMixedCurrency = false,
  exportFilename = 'axivon-breakdown.csv',
  onRowClick,
  headerTabs,
  embedded = false,
}: BreakdownTableProps) {
  const navigate = useNavigate();
  const { user, profile, pushToast } = useApp();
  const isPro = hasProAccess(profile, user?.email);
  const [query, setQuery] = useState('');
  const [sortKey, setSortKey] = useState<SortKey>('netPnl');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');

  const visibleRows = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = q ? rows.filter((r) => r.label.toLowerCase().includes(q)) : rows.slice();
    filtered.sort((a, b) => {
      if (sortKey === 'label') {
        return sortDir === 'asc'
          ? a.label.localeCompare(b.label)
          : b.label.localeCompare(a.label);
      }
      const valA = a[sortKey] ?? -Infinity;
      const valB = b[sortKey] ?? -Infinity;
      return sortDir === 'asc' ? Number(valA) - Number(valB) : Number(valB) - Number(valA);
    });
    return filtered;
  }, [rows, query, sortKey, sortDir]);

  function toggleSort(key: SortKey) {
    if (sortKey === key) {
      setSortDir((d) => (d === 'desc' ? 'asc' : 'desc'));
    } else {
      setSortKey(key);
      setSortDir(key === 'label' ? 'asc' : 'desc');
    }
  }

  function renderSortIcon(key: SortKey) {
    if (sortKey !== key) return null;
    return sortDir === 'desc' ? (
      <ArrowDown className="inline h-3 w-3" aria-hidden="true" />
    ) : (
      <ArrowUp className="inline h-3 w-3" aria-hidden="true" />
    );
  }

  if (rows.length === 0) {
    return (
      <div
        className={embedded ? 'p-6 text-center text-sm' : 'rounded-2xl border p-6 text-center text-sm'}
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: embedded ? undefined : 'var(--border)',
          color: 'var(--text-secondary)',
        }}
      >
        No closed trades match the current filters.
      </div>
    );
  }

  const maxAbsPnl = Math.max(1, ...visibleRows.map((r) => Math.abs(r.netPnl)));

  return (
    <section
      className={embedded ? 'overflow-hidden' : 'overflow-hidden rounded-2xl border'}
      style={{ backgroundColor: 'var(--bg-surface)', borderColor: embedded ? undefined : 'var(--border)' }}
    >
      {/* Unified single toolbar row */}
      <div
        className="flex flex-col gap-3 border-b px-4 py-3.5 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:px-5 sm:py-4"
        style={{ borderColor: 'var(--border)' }}
      >
        {headerTabs && <div className="max-w-full overflow-x-auto">{headerTabs}</div>}

        <div className="flex w-full items-center gap-2 sm:w-auto">
          <div className="relative flex-1 sm:w-52 sm:flex-none">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2"
              style={{ color: 'var(--text-muted)' }}
              aria-hidden="true"
            />
            <input
              type="search"
              aria-label="Filter breakdown categories"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter category..."
              className="h-[38px] w-full rounded-xl border pr-3 pl-8 text-xs sm:h-9"
              style={{
                backgroundColor: 'var(--bg-input)',
                borderColor: 'var(--border)',
                color: 'var(--text-primary)',
              }}
            />
          </div>

          <button
            type="button"
            onClick={() => {
              if (!isPro) {
                pushToast('CSV exports require Axivon Pro. Upgrade to export without limits.', 'info');
                navigate('/app/billing');
                return;
              }
              triggerCsvDownload(exportFilename, buildBreakdownCsv(visibleRows));
            }}
            className="btn-press inline-flex h-[38px] shrink-0 items-center gap-1.5 rounded-xl border px-3.5 text-xs font-medium sm:h-9"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border)',
              color: 'var(--text-primary)',
            }}
          >
            {isPro ? (
              <Download className="h-3.5 w-3.5" style={{ color: 'var(--accent)' }} aria-hidden="true" />
            ) : (
              <Lock className="h-3.5 w-3.5" style={{ color: 'var(--text-muted)' }} aria-hidden="true" />
            )}
            <span>{isPro ? 'CSV' : 'CSV (Pro)'}</span>
          </button>
        </div>
      </div>

      {/* Mobile card list */}
      <div className="divide-y md:hidden" style={{ borderColor: 'var(--border)' }}>
        {visibleRows.map((row) => (
          <button
            key={row.key}
            type="button"
            onClick={onRowClick ? () => onRowClick(row) : undefined}
            className="flex w-full items-center justify-between gap-3 px-5 py-4 text-left"
          >
            <div className="min-w-0">
              <div className="truncate text-sm font-semibold">{row.label}</div>
              <div className="mt-1 text-xs tabular-nums" style={{ color: 'var(--text-muted)' }}>
                {row.trades} {row.trades === 1 ? 'trade' : 'trades'} · {row.winRate.toFixed(0)}% win
                {row.averageR !== null ? ` · ${row.averageR}R` : ''}
              </div>
            </div>
            <div className="shrink-0 text-right text-sm font-bold">
              {hidePnlForMixedCurrency && !row.currency ? (
                <span className="text-xs font-normal" style={{ color: 'var(--text-muted)' }}>Mixed</span>
              ) : (
                <ProfitLossValue amount={row.netPnl} currency={row.currency || currency} />
              )}
            </div>
          </button>
        ))}
      </div>

      {/* Desktop structured table */}
      <div className="hidden overflow-x-auto md:block">
        <table className="w-full text-left text-sm">
          <thead
            className="border-b text-[11px] font-medium uppercase tracking-wider"
            style={{
              borderColor: 'var(--border)',
              color: 'var(--text-muted)',
            }}
          >
            <tr>
              <th className="px-5 py-3 font-medium">
                <button type="button" onClick={() => toggleSort('label')} className="inline-flex items-center gap-1 font-medium">
                  Category {renderSortIcon('label')}
                </button>
              </th>
              <th className="px-4 py-3 text-right font-medium">
                <button type="button" onClick={() => toggleSort('winRate')} className="inline-flex items-center gap-1 font-medium">
                  Win Rate {renderSortIcon('winRate')}
                </button>
              </th>
              <th className="px-4 py-3 text-right font-medium">
                <button type="button" onClick={() => toggleSort('profitFactor')} className="inline-flex items-center gap-1 font-medium">
                  Profit Factor {renderSortIcon('profitFactor')}
                </button>
              </th>
              <th className="px-4 py-3 text-right font-medium">
                <button type="button" onClick={() => toggleSort('averageR')} className="inline-flex items-center gap-1 font-medium">
                  Avg R {renderSortIcon('averageR')}
                </button>
              </th>
              <th className="px-5 py-3 text-right font-medium">
                <button type="button" onClick={() => toggleSort('netPnl')} className="inline-flex items-center gap-1 font-medium">
                  Net P&amp;L {renderSortIcon('netPnl')}
                </button>
              </th>
            </tr>
          </thead>
          <tbody>
            {visibleRows.map((row) => {
              const winPct = Math.max(0, Math.min(100, row.winRate));
              const pnlShare = Math.max(6, Math.round((Math.abs(row.netPnl) / maxAbsPnl) * 100));
              const positive = row.netPnl >= 0;

              return (
                <tr
                  key={row.key}
                  onClick={onRowClick ? () => onRowClick(row) : undefined}
                  className={`group surface-row-hover border-b last:border-b-0 ${onRowClick ? 'cursor-pointer' : ''}`}
                  style={{ borderColor: 'var(--border)' }}
                >
                  <td className="px-5 py-4">
                    <div className="flex items-center gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-semibold">{row.label}</div>
                        <div className="mt-0.5 text-xs tabular-nums" style={{ color: 'var(--text-muted)' }}>
                          {row.trades} {row.trades === 1 ? 'trade' : 'trades'} · {row.wins}W / {row.losses}L
                          {row.breakeven > 0 ? ` / ${row.breakeven}BE` : ''}
                        </div>
                      </div>
                      {visibleRows.length > 1 && (
                        <div
                          className="hidden h-1.5 w-20 overflow-hidden rounded-full lg:block"
                          style={{ backgroundColor: 'var(--bg-elevated)' }}
                          aria-hidden="true"
                        >
                          <div
                            className="h-full rounded-full"
                            style={{
                              width: `${pnlShare}%`,
                              backgroundColor: positive ? 'var(--profit)' : 'var(--loss)',
                            }}
                          />
                        </div>
                      )}
                    </div>
                  </td>

                  <td className="px-4 py-4 text-right tabular-nums">
                    <div className="inline-flex items-center justify-end gap-2.5">
                      <span
                        className="h-1.5 w-16 overflow-hidden rounded-full"
                        style={{ backgroundColor: 'var(--bg-elevated)' }}
                        aria-hidden="true"
                      >
                        <span
                          className="block h-full rounded-full"
                          style={{
                            width: `${winPct}%`,
                            backgroundColor: winPct >= 50 ? 'var(--accent)' : 'var(--highlight)',
                          }}
                        />
                      </span>
                      <span className="text-xs font-medium">{row.winRate.toFixed(1)}%</span>
                    </div>
                  </td>

                  <td className="px-4 py-4 text-right text-xs font-medium tabular-nums" style={{ color: 'var(--text-secondary)' }}>
                    {row.profitFactor !== null ? row.profitFactor.toFixed(2) : 'N/A'}
                  </td>

                  <td className="px-4 py-4 text-right text-xs font-medium tabular-nums" style={{ color: 'var(--highlight)' }}>
                    {row.averageR !== null ? `${row.averageR}R` : '-'}
                  </td>

                  <td className="px-5 py-4 text-right">
                    <div className="inline-flex items-center justify-end gap-2 text-[15px] font-bold">
                      {hidePnlForMixedCurrency && !row.currency ? (
                        <span className="text-xs font-normal" style={{ color: 'var(--text-muted)' }}>
                          Mixed
                        </span>
                      ) : (
                        <ProfitLossValue amount={row.netPnl} currency={row.currency || currency} />
                      )}
                      {onRowClick && (
                        <ArrowUpRight
                          className="h-3.5 w-3.5 opacity-40 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:opacity-100"
                          style={{ color: 'var(--text-muted)' }}
                          aria-hidden="true"
                        />
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
