import { BarChart3, Check, Download, FileSpreadsheet, Wallet } from 'lucide-react';
import type { AccountTransaction, NumberFormatOption, Trade } from '../types/journal';
import type { BreakdownRow } from '../domain/breakdowns';
import { formatMoney } from '../domain/formatters';
import { MotionIconSwap } from './MotionIconSwap';
import { SelectMenu } from './SelectMenu';
import { BreakdownBars, CashflowBars } from './ReportVisualCharts';

export type BreakdownDimension = 'symbol' | 'strategy' | 'weekday' | 'month';

interface ReportExportGridProps {
  trades: Trade[];
  breakdownRows: BreakdownRow[];
  transactions: AccountTransaction[];
  netPnl: number;
  winRate: number;
  wins: number;
  losses: number;
  currency: string;
  mixedCurrencies: boolean;
  numFmt: NumberFormatOption;
  dimension: BreakdownDimension;
  onDimensionChange: (next: BreakdownDimension) => void;
  exportedKey: string | null;
  onExportTrades: () => void;
  onExportBreakdown: () => void;
  onExportTransactions: () => void;
}

export function ReportExportGrid({
  trades,
  breakdownRows,
  transactions,
  netPnl,
  winRate,
  wins,
  losses,
  currency,
  mixedCurrencies,
  numFmt,
  dimension,
  onDimensionChange,
  exportedKey,
  onExportTrades,
  onExportBreakdown,
  onExportTransactions,
}: ReportExportGridProps) {
  const tradesDone = exportedKey === 'trades';
  const breakdownDone = exportedKey === 'breakdown';
  const txDone = exportedKey === 'tx';

  return (
    <div className="space-y-3">
      <article
        className="interactive-card flex flex-col justify-between gap-4 rounded-2xl border p-4 sm:p-5 lg:flex-row lg:items-center"
        style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border)' }}
      >
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <span
              className="inline-flex h-7 w-7 items-center justify-center rounded-lg"
              style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
            >
              <FileSpreadsheet className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
            <h2 className="text-sm font-semibold">Trade History</h2>
            <span
              className="rounded-md px-1.5 py-0.5 text-[10px] font-medium uppercase"
              style={{ backgroundColor: 'var(--bg-elevated)', color: 'var(--text-muted)' }}
            >
              CSV
            </span>
          </div>

          <div className="flex flex-wrap items-baseline gap-2.5">
            <span
              className="text-2xl font-bold tracking-tight tabular-nums"
              style={{
                color: mixedCurrencies
                  ? 'var(--text-primary)'
                  : netPnl >= 0
                    ? 'var(--profit)'
                    : 'var(--loss)',
              }}
            >
              {mixedCurrencies ? `${trades.length} trades` : formatMoney(netPnl, currency, numFmt, true)}
            </span>
            <span
              className="rounded-md px-2 py-0.5 text-xs font-medium tabular-nums"
              style={{ backgroundColor: 'var(--bg-elevated)', color: 'var(--text-secondary)' }}
            >
              {trades.length} {trades.length === 1 ? 'trade' : 'trades'} · {winRate.toFixed(0)}% win ({wins}W/{losses}L)
            </span>
          </div>
        </div>

        <button
          type="button"
          disabled={trades.length === 0}
          onClick={onExportTrades}
          className="btn-press inline-flex h-[40px] w-full shrink-0 items-center justify-center gap-2 rounded-xl px-5 text-sm font-semibold disabled:opacity-40 lg:w-auto"
          style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
        >
          <MotionIconSwap
            active={tradesDone}
            defaultIcon={<Download className="h-4 w-4" />}
            activeIcon={<Check className="h-4 w-4" />}
          />
          <span>{tradesDone ? 'Exported' : 'Export CSV'}</span>
        </button>
      </article>

      <div className="grid gap-3 md:grid-cols-2">
        <article
          className="interactive-card flex flex-col justify-between gap-4 rounded-2xl border p-4 sm:p-5"
          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border)' }}
        >
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <span
                  className="inline-flex h-7 w-7 items-center justify-center rounded-lg"
                  style={{ backgroundColor: 'var(--signal-soft)', color: 'var(--signal)' }}
                >
                  <BarChart3 className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
                <h2 className="text-sm font-semibold">Breakdown</h2>
              </div>
              <span
                className="rounded-md px-2 py-0.5 text-xs font-medium tabular-nums"
                style={{ backgroundColor: 'var(--bg-elevated)', color: 'var(--text-secondary)' }}
              >
                {breakdownRows.length}
              </span>
            </div>

            <BreakdownBars
              rows={breakdownRows}
              currency={currency}
              mixedCurrencies={mixedCurrencies}
              numFmt={numFmt}
            />
          </div>

          <div className="flex flex-col items-stretch gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
            <div className="w-full sm:w-44">
              <SelectMenu
                size="sm"
                value={dimension}
                onChange={(v) => onDimensionChange(v as BreakdownDimension)}
                options={[
                  { value: 'symbol', label: 'By Symbol' },
                  { value: 'strategy', label: 'By Strategy' },
                  { value: 'weekday', label: 'By Weekday' },
                  { value: 'month', label: 'By Month' },
                ]}
              />
            </div>

            <button
              type="button"
              disabled={breakdownRows.length === 0}
              onClick={onExportBreakdown}
              className="btn-press inline-flex h-[42px] w-full items-center justify-center gap-1.5 rounded-xl border px-4 text-xs font-semibold disabled:opacity-40 sm:h-9 sm:w-auto"
              style={{
                borderColor: 'var(--border-strong)',
                backgroundColor: 'var(--bg-elevated)',
                color: 'var(--text-primary)',
              }}
            >
              <MotionIconSwap
                active={breakdownDone}
                defaultIcon={<Download className="h-3.5 w-3.5" />}
                activeIcon={<Check className="h-3.5 w-3.5" />}
              />
              <span>{breakdownDone ? 'Exported' : 'Export CSV'}</span>
            </button>
          </div>
        </article>

        <article
          className="interactive-card flex flex-col justify-between gap-5 rounded-2xl border p-4 sm:p-6"
          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border)' }}
        >
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span
                  className="inline-flex h-8 w-8 items-center justify-center rounded-xl"
                  style={{ backgroundColor: 'var(--bg-elevated)', color: 'var(--text-secondary)' }}
                >
                  <Wallet className="h-4 w-4" aria-hidden="true" />
                </span>
                <h2 className="text-base font-semibold">Account Ledger</h2>
              </div>
              <span
                className="rounded-md px-2 py-0.5 text-xs font-medium tabular-nums"
                style={{ backgroundColor: 'var(--bg-elevated)', color: 'var(--text-secondary)' }}
              >
                {transactions.length}
              </span>
            </div>

            <CashflowBars
              transactions={transactions}
              currency={currency}
              mixedCurrencies={mixedCurrencies}
              numFmt={numFmt}
            />
          </div>

          <div className="flex items-center sm:justify-end">
            <button
              type="button"
              disabled={transactions.length === 0}
              onClick={onExportTransactions}
              className="btn-press inline-flex h-[42px] w-full items-center justify-center gap-1.5 rounded-xl border px-4 text-xs font-semibold disabled:opacity-40 sm:h-9 sm:w-auto"
              style={{
                borderColor: 'var(--border-strong)',
                backgroundColor: 'var(--bg-elevated)',
                color: 'var(--text-primary)',
              }}
            >
              <MotionIconSwap
                active={txDone}
                defaultIcon={<Download className="h-3.5 w-3.5" />}
                activeIcon={<Check className="h-3.5 w-3.5" />}
              />
              <span>{txDone ? 'Exported' : 'Export CSV'}</span>
            </button>
          </div>
        </article>
      </div>
    </div>
  );
}
