import { Link } from 'react-router-dom';
import { Eye, Image as ImageIcon, Pencil, Trash2 } from 'lucide-react';
import type { AccountProfile, DateFormatOption, NumberFormatOption, Trade } from '../types/journal';
import { formatDateTime, formatPrice } from '../domain/formatters';
import { ProfitLossValue } from './ProfitLossValue';
import { TradeDirectionBadge, TradeSourceBadge } from './Badges';
import { RowActionMenu, type RowActionItem } from './RowActionMenu';

interface TradeDesktopTableProps {
  rows: Trade[];
  accountMap: Map<string, AccountProfile>;
  strategyMap: Map<string, string>;
  attCounts: Record<string, number>;
  fallbackTz: string;
  dateFmt: DateFormatOption;
  numFmt: NumberFormatOption;
  onDelete: (target: { id: string; symbol: string }) => void;
}

export function TradeDesktopTable({
  rows,
  accountMap,
  strategyMap,
  attCounts,
  fallbackTz,
  dateFmt,
  numFmt,
  onDelete,
}: TradeDesktopTableProps) {
  return (
    <div className="hidden overflow-x-auto md:block" style={{ backgroundColor: 'var(--bg-surface)' }}>
      <table className="w-full border-collapse text-left text-sm">
        <thead>
          <tr
            className="border-b text-[11px] font-medium uppercase tracking-wider"
            style={{ borderColor: 'var(--border)', color: 'var(--text-muted)' }}
          >
            <th className="py-3 pl-5 pr-3 font-medium">Symbol</th>
            <th className="px-3 py-3 font-medium">Account</th>
            <th className="px-3 py-3 font-medium">Closed</th>
            <th className="px-3 py-3 text-right font-medium">Size</th>
            <th className="px-3 py-3 text-right font-medium">Entry &rarr; Exit</th>
            <th className="px-3 py-3 text-right font-medium">Net P&amp;L</th>
            <th className="py-3 pl-3 pr-5 text-right font-medium">Actions</th>
          </tr>
        </thead>
        <tbody className="divide-y" style={{ borderColor: 'var(--border)' }}>
          {rows.map((t, idx) => {
            const acc = accountMap.get(t.accountId);
            const tz = acc?.timezone ?? fallbackTz;
            const shotCount = attCounts[t.id] ?? 0;
            const strategyName = t.strategyId ? strategyMap.get(t.strategyId) : null;

            return (
              <tr
                key={t.id}
                className="surface-row-hover motion-row-enter"
                style={{
                  borderColor: 'var(--border)',
                  ['--row-index' as string]: idx,
                }}
              >
                <td className="py-3.5 pl-5 pr-3">
                  <div className="flex items-center gap-2">
                    <Link
                      to={`/app/trades/${t.id}`}
                      className="text-sm font-bold tracking-tight hover:underline"
                    >
                      {t.symbol}
                    </Link>
                    <TradeDirectionBadge side={t.side} />
                    <TradeSourceBadge source={t.source} editedAfterImport={t.editedAfterImport} />
                    {strategyName && (
                      <span
                        className="rounded-md px-2 py-0.5 text-[11px] font-medium"
                        style={{ backgroundColor: 'var(--bg-elevated)', color: 'var(--text-secondary)' }}
                      >
                        {strategyName}
                      </span>
                    )}
                  </div>
                </td>

                <td className="px-3 py-3.5 text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                  {acc?.name ?? 'Account'}
                </td>

                <td className="px-3 py-3.5 text-xs tabular-nums" style={{ color: 'var(--text-muted)' }}>
                  {formatDateTime(t.closedAt, tz, dateFmt)}
                </td>

                <td className="px-3 py-3.5 text-right text-xs tabular-nums" style={{ color: 'var(--text-secondary)' }}>
                  {t.volumeLots.toFixed(2)} lots
                </td>

                <td className="px-3 py-3.5 text-right text-xs tabular-nums" style={{ color: 'var(--text-muted)' }}>
                  {formatPrice(t.entryPrice)} &rarr; {formatPrice(t.exitPrice)}
                </td>

                <td className="px-3 py-3.5 text-right">
                  <div className="flex items-center justify-end gap-2">
                    {t.rMultiple !== null && (
                      <span className="text-xs font-medium tabular-nums" style={{ color: 'var(--text-muted)' }}>
                        {t.rMultiple}R
                      </span>
                    )}
                    <span className="text-sm font-bold tracking-tight tabular-nums">
                      <ProfitLossValue amount={t.netPnl} currency={acc?.currency ?? 'USD'} numberFormat={numFmt} />
                    </span>
                  </div>
                </td>

                <td className="py-3.5 pl-3 pr-5 text-right">
                  {(() => {
                    const actionItems: RowActionItem[] = [
                      ...(shotCount > 0
                        ? [
                            {
                              label: shotCount === 1 ? 'View Image' : `Images (${shotCount})`,
                              icon: ImageIcon,
                              to: `/app/trades/${t.id}`,
                              tone: 'accent' as const,
                            },
                          ]
                        : [
                            {
                              label: 'View Trade',
                              icon: Eye,
                              to: `/app/trades/${t.id}`,
                            },
                          ]),
                      {
                        label: 'Edit',
                        icon: Pencil,
                        to: `/app/trades/${t.id}/edit`,
                      },
                      {
                        label: 'Delete',
                        icon: Trash2,
                        tone: 'danger',
                        onClick: () => onDelete({ id: t.id, symbol: t.symbol }),
                      },
                    ];
                    return <RowActionMenu ariaLabel={`Actions for ${t.symbol} trade`} items={actionItems} />;
                  })()}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
