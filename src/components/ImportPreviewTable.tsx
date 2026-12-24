import { useState } from 'react';
import { Check, Pencil, Ban, RotateCcw, X } from 'lucide-react';
import type { StagedTradeCandidate } from '../types/import';
import type { TradeSide } from '../types/journal';
import { formatDateTime, formatPrice } from '../domain/formatters';
import { ProfitLossValue } from './ProfitLossValue';
import { TradeDirectionBadge } from './Badges';

interface ImportPreviewTableProps {
  trades: StagedTradeCandidate[];
  currency: string;
  timezone: string;
  editable?: boolean;
  onToggleSkip?: (tempId: string) => void;
  onEditRow?: (
    tempId: string,
    patch: {
      symbol: string;
      side: TradeSide;
      volumeLots: number;
      entryPrice: number;
      exitPrice: number;
      grossPnl: number;
    }
  ) => void;
}

export function ImportPreviewTable({
  trades,
  currency,
  timezone,
  editable = false,
  onToggleSkip,
  onEditRow,
}: ImportPreviewTableProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState<{
    symbol: string;
    side: TradeSide;
    volumeLots: string;
    entryPrice: string;
    exitPrice: string;
    grossPnl: string;
  } | null>(null);

  function startEdit(row: StagedTradeCandidate) {
    setEditingId(row.tempId);
    setDraft({
      symbol: row.symbol,
      side: row.side,
      volumeLots: String(row.volumeLots),
      entryPrice: String(row.entryPrice),
      exitPrice: String(row.exitPrice),
      grossPnl: String(row.grossPnl),
    });
  }

  function saveEdit(tempId: string) {
    if (!draft || !onEditRow) return;
    const volumeLots = Number(draft.volumeLots);
    const entryPrice = Number(draft.entryPrice);
    const exitPrice = Number(draft.exitPrice);
    const grossPnl = Number(draft.grossPnl);
    if (
      !draft.symbol.trim() ||
      !(volumeLots > 0) ||
      !(entryPrice > 0) ||
      !(exitPrice > 0) ||
      !Number.isFinite(grossPnl)
    ) {
      return;
    }
    onEditRow(tempId, {
      symbol: draft.symbol.trim().toUpperCase(),
      side: draft.side,
      volumeLots,
      entryPrice,
      exitPrice,
      grossPnl,
    });
    setEditingId(null);
    setDraft(null);
  }

  const inputStyle = {
    backgroundColor: 'var(--bg-input)',
    borderColor: 'var(--border)',
    color: 'var(--text-primary)',
  };

  return (
    <>
      {/* Mobile Card View (< md) */}
      <div className="space-y-3 md:hidden">
        {trades.map((row) => {
          const isEditing = editingId === row.tempId && draft !== null;
          const badgeStyle =
            row.rowStatus === 'valid'
              ? { bg: 'var(--profit-bg)', fg: 'var(--profit)', label: 'Ready' }
              : row.rowStatus === 'duplicate'
                ? { bg: 'var(--bg-elevated)', fg: 'var(--text-muted)', label: 'Duplicate' }
                : row.rowStatus === 'ignored'
                  ? { bg: 'var(--bg-elevated)', fg: 'var(--text-muted)', label: 'Skipped' }
                  : { bg: 'var(--warning-bg)', fg: 'var(--warning)', label: 'Review' };

          const canModify = editable && row.rowStatus !== 'duplicate' && row.rowStatus !== 'invalid';

          return (
            <div
              key={row.tempId}
              className="rounded-xl border p-4"
              style={{
                borderColor: 'var(--border)',
                backgroundColor: 'var(--bg-surface)',
                opacity: row.rowStatus === 'duplicate' || row.rowStatus === 'ignored' ? 0.65 : 1,
              }}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className="inline-flex rounded-md px-2 py-0.5 text-xs font-medium"
                    style={{ backgroundColor: badgeStyle.bg, color: badgeStyle.fg }}
                  >
                    {badgeStyle.label}
                  </span>
                  <span className="text-sm font-bold">{row.symbol}</span>
                  <TradeDirectionBadge side={row.side} />
                </div>
                <ProfitLossValue amount={row.netPnl} currency={currency} />
              </div>

              <div className="mt-2.5 grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs">
                <div style={{ color: 'var(--text-muted)' }}>
                  Closed:{' '}
                  <span className="tabular-nums" style={{ color: 'var(--text-secondary)' }}>
                    {formatDateTime(row.closedAt, timezone)}
                  </span>
                </div>
                <div className="text-right" style={{ color: 'var(--text-muted)' }}>
                  Lots:{' '}
                  <span className="tabular-nums" style={{ color: 'var(--text-secondary)' }}>
                    {row.volumeLots.toFixed(2)}
                  </span>
                </div>
                <div className="col-span-2" style={{ color: 'var(--text-muted)' }}>
                  Price:{' '}
                  <span className="tabular-nums" style={{ color: 'var(--text-secondary)' }}>
                    {formatPrice(row.entryPrice)} &rarr; {formatPrice(row.exitPrice)}
                  </span>
                </div>
              </div>

              {row.warnings.length > 0 && (
                <p className="mt-2 text-xs" style={{ color: 'var(--text-secondary)' }}>
                  {row.warnings.join(' ')}
                </p>
              )}

              {isEditing && (
                <div className="mt-3 grid grid-cols-2 gap-2.5 border-t pt-3" style={{ borderColor: 'var(--border)' }}>
                  <div>
                    <label className="mb-1 block text-[11px]" style={{ color: 'var(--text-muted)' }}>Symbol</label>
                    <input
                      type="text"
                      value={draft.symbol}
                      onChange={(e) => setDraft({ ...draft, symbol: e.target.value })}
                      className="w-full rounded-lg border px-2.5 py-1.5 text-xs uppercase"
                      style={inputStyle}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px]" style={{ color: 'var(--text-muted)' }}>Side</label>
                    <select
                      value={draft.side}
                      onChange={(e) => setDraft({ ...draft, side: e.target.value as TradeSide })}
                      className="w-full rounded-lg border px-2.5 py-1.5 text-xs"
                      style={inputStyle}
                    >
                      <option value="buy">buy</option>
                      <option value="sell">sell</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px]" style={{ color: 'var(--text-muted)' }}>Lots</label>
                    <input
                      type="number"
                      step="any"
                      value={draft.volumeLots}
                      onChange={(e) => setDraft({ ...draft, volumeLots: e.target.value })}
                      className="w-full rounded-lg border px-2.5 py-1.5 text-xs"
                      style={inputStyle}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px]" style={{ color: 'var(--text-muted)' }}>Gross P&amp;L</label>
                    <input
                      type="number"
                      step="any"
                      value={draft.grossPnl}
                      onChange={(e) => setDraft({ ...draft, grossPnl: e.target.value })}
                      className="w-full rounded-lg border px-2.5 py-1.5 text-xs"
                      style={inputStyle}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px]" style={{ color: 'var(--text-muted)' }}>Entry</label>
                    <input
                      type="number"
                      step="any"
                      value={draft.entryPrice}
                      onChange={(e) => setDraft({ ...draft, entryPrice: e.target.value })}
                      className="w-full rounded-lg border px-2.5 py-1.5 text-xs"
                      style={inputStyle}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px]" style={{ color: 'var(--text-muted)' }}>Exit</label>
                    <input
                      type="number"
                      step="any"
                      value={draft.exitPrice}
                      onChange={(e) => setDraft({ ...draft, exitPrice: e.target.value })}
                      className="w-full rounded-lg border px-2.5 py-1.5 text-xs"
                      style={inputStyle}
                    />
                  </div>
                  <div className="col-span-2 flex gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => saveEdit(row.tempId)}
                      className="btn-press inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl text-xs font-semibold"
                      style={{ backgroundColor: 'var(--profit-bg)', color: 'var(--profit)' }}
                    >
                      <Check className="h-3.5 w-3.5" />
                      <span>Save Changes</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingId(null);
                        setDraft(null);
                      }}
                      className="btn-press inline-flex h-10 items-center justify-center rounded-xl border px-4 text-xs font-medium"
                      style={{ borderColor: 'var(--border)', color: 'var(--text-secondary)' }}
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}

              {!isEditing && canModify && (
                <div className="mt-3 flex gap-2 border-t pt-3" style={{ borderColor: 'var(--border)' }}>
                  <button
                    type="button"
                    onClick={() => startEdit(row)}
                    className="btn-press inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl border text-xs font-medium"
                    style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg-elevated)', color: 'var(--text-primary)' }}
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    <span>Edit Row</span>
                  </button>
                  {onToggleSkip && (
                    <button
                      type="button"
                      onClick={() => onToggleSkip(row.tempId)}
                      className="btn-press inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl border text-xs font-medium"
                      style={{
                        borderColor: 'var(--border)',
                        backgroundColor: 'var(--bg-elevated)',
                        color: row.rowStatus === 'ignored' ? 'var(--accent)' : 'var(--text-secondary)',
                      }}
                    >
                      {row.rowStatus === 'ignored' ? (
                        <>
                          <RotateCcw className="h-3.5 w-3.5" />
                          <span>Include</span>
                        </>
                      ) : (
                        <>
                          <Ban className="h-3.5 w-3.5" />
                          <span>Skip</span>
                        </>
                      )}
                    </button>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Desktop / Tablet Table View (>= md) */}
      <div className="hidden overflow-x-auto rounded-xl border md:block" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg-surface)' }}>
        <table className="w-full text-left text-sm">
        <thead className="border-b text-xs" style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border)', color: 'var(--text-secondary)' }}>
          <tr>
            <th className="px-4 py-3 font-medium">Status</th>
            <th className="px-4 py-3 font-medium">Close Time</th>
            <th className="px-4 py-3 font-medium">Symbol</th>
            <th className="px-4 py-3 font-medium">Side</th>
            <th className="px-4 py-3 font-medium text-right">Volume</th>
            <th className="px-4 py-3 font-medium text-right">Entry</th>
            <th className="px-4 py-3 font-medium text-right">Exit</th>
            <th className="px-4 py-3 font-medium text-right">Net P&L</th>
            <th className="px-4 py-3 font-medium">Notes</th>
            {editable && <th className="px-4 py-3 font-medium text-right">Actions</th>}
          </tr>
        </thead>
        <tbody>
          {trades.map((row, idx) => {
            const isEditing = editingId === row.tempId && draft !== null;
            const badgeStyle =
              row.rowStatus === 'valid'
                ? { bg: 'var(--profit-bg)', fg: 'var(--profit)', label: 'Ready' }
                : row.rowStatus === 'duplicate'
                  ? { bg: 'var(--bg-elevated)', fg: 'var(--text-muted)', label: 'Duplicate' }
                  : row.rowStatus === 'ignored'
                    ? { bg: 'var(--bg-elevated)', fg: 'var(--text-muted)', label: 'Skipped' }
                    : { bg: 'var(--warning-bg)', fg: 'var(--warning)', label: 'Review' };

            const canModify = editable && row.rowStatus !== 'duplicate' && row.rowStatus !== 'invalid';

            return (
              <tr
                key={row.tempId}
                className="motion-row-enter border-b last:border-b-0"
                style={{
                  borderColor: 'var(--border)',
                  opacity: row.rowStatus === 'duplicate' || row.rowStatus === 'ignored' ? 0.65 : 1,
                  ['--row-index' as string]: idx,
                }}
              >
                <td className="px-4 py-3">
                  <span
                    className="inline-flex rounded-md px-2 py-0.5 text-xs font-medium"
                    style={{ backgroundColor: badgeStyle.bg, color: badgeStyle.fg }}
                  >
                    {badgeStyle.label}
                  </span>
                </td>
                <td className="whitespace-nowrap px-4 py-3 text-xs tabular-nums" style={{ color: 'var(--text-secondary)' }}>
                  {formatDateTime(row.closedAt, timezone)}
                </td>
                <td className="px-4 py-3 font-medium">
                  {isEditing ? (
                    <input
                      type="text"
                      value={draft.symbol}
                      onChange={(e) => setDraft({ ...draft, symbol: e.target.value })}
                      className="w-24 rounded-lg border px-2 py-1 text-xs uppercase"
                      style={inputStyle}
                    />
                  ) : (
                    row.symbol
                  )}
                </td>
                <td className="px-4 py-3">
                  {isEditing ? (
                    <select
                      value={draft.side}
                      onChange={(e) => setDraft({ ...draft, side: e.target.value as TradeSide })}
                      className="rounded-lg border px-2 py-1 text-xs"
                      style={inputStyle}
                    >
                      <option value="buy">buy</option>
                      <option value="sell">sell</option>
                    </select>
                  ) : (
                    <TradeDirectionBadge side={row.side} />
                  )}
                </td>
                <td className="px-4 py-3 text-right tabular-nums">
                  {isEditing ? (
                    <input
                      type="number"
                      step="any"
                      value={draft.volumeLots}
                      onChange={(e) => setDraft({ ...draft, volumeLots: e.target.value })}
                      className="w-20 rounded-lg border px-2 py-1 text-right text-xs"
                      style={inputStyle}
                    />
                  ) : (
                    row.volumeLots.toFixed(2)
                  )}
                </td>
                <td className="px-4 py-3 text-right tabular-nums">
                  {isEditing ? (
                    <input
                      type="number"
                      step="any"
                      value={draft.entryPrice}
                      onChange={(e) => setDraft({ ...draft, entryPrice: e.target.value })}
                      className="w-24 rounded-lg border px-2 py-1 text-right text-xs"
                      style={inputStyle}
                    />
                  ) : (
                    formatPrice(row.entryPrice)
                  )}
                </td>
                <td className="px-4 py-3 text-right tabular-nums">
                  {isEditing ? (
                    <input
                      type="number"
                      step="any"
                      value={draft.exitPrice}
                      onChange={(e) => setDraft({ ...draft, exitPrice: e.target.value })}
                      className="w-24 rounded-lg border px-2 py-1 text-right text-xs"
                      style={inputStyle}
                    />
                  ) : (
                    formatPrice(row.exitPrice)
                  )}
                </td>
                <td className="px-4 py-3 text-right">
                  {isEditing ? (
                    <input
                      type="number"
                      step="any"
                      value={draft.grossPnl}
                      onChange={(e) => setDraft({ ...draft, grossPnl: e.target.value })}
                      className="w-24 rounded-lg border px-2 py-1 text-right text-xs"
                      style={inputStyle}
                    />
                  ) : (
                    <ProfitLossValue amount={row.netPnl} currency={currency} />
                  )}
                </td>
                <td className="px-4 py-3 text-xs" style={{ color: 'var(--text-secondary)' }}>
                  {row.warnings.length > 0
                    ? row.warnings.join(' ')
                    : row.executions.length > 1
                      ? `${row.executions.length} deals grouped`
                      : 'Single fill'}
                </td>
                {editable && (
                  <td className="px-4 py-3 text-right">
                    {isEditing ? (
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => saveEdit(row.tempId)}
                          aria-label="Save row"
                          className="btn-press inline-flex h-7 w-7 items-center justify-center rounded-lg"
                          style={{ backgroundColor: 'var(--profit-bg)', color: 'var(--profit)' }}
                        >
                          <Check className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingId(null);
                            setDraft(null);
                          }}
                          aria-label="Cancel edit"
                          className="btn-press inline-flex h-7 w-7 items-center justify-center rounded-lg"
                          style={{ color: 'var(--text-muted)' }}
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ) : canModify ? (
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => startEdit(row)}
                          title="Edit extracted values"
                          aria-label={`Edit ${row.symbol} row`}
                          className="btn-press inline-flex h-7 w-7 items-center justify-center rounded-lg"
                          style={{ color: 'var(--text-secondary)' }}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        {onToggleSkip && (
                          <button
                            type="button"
                            onClick={() => onToggleSkip(row.tempId)}
                            title={row.rowStatus === 'ignored' ? 'Include trade' : 'Skip trade'}
                            aria-label={
                              row.rowStatus === 'ignored'
                                ? `Include ${row.symbol} row`
                                : `Skip ${row.symbol} row`
                            }
                            className="btn-press inline-flex h-7 w-7 items-center justify-center rounded-lg"
                            style={{
                              color:
                                row.rowStatus === 'ignored' ? 'var(--accent)' : 'var(--text-muted)',
                            }}
                          >
                            {row.rowStatus === 'ignored' ? (
                              <RotateCcw className="h-3.5 w-3.5" />
                            ) : (
                              <Ban className="h-3.5 w-3.5" />
                            )}
                          </button>
                        )}
                      </div>
                    ) : null}
                  </td>
                )}
              </tr>
            );
          })}
          </tbody>
        </table>
      </div>
    </>
  );
}
