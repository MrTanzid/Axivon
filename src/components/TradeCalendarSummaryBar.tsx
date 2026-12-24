import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { format, parseISO } from 'date-fns';
import type { NumberFormatOption } from '../types/journal';
import { formatMoney } from '../domain/formatters';

export interface MonthCalendarSummary {
  netPnl: number;
  activeDays: number;
  winDays: number;
  lossDays: number;
  totalTrades: number;
  bestDay: { date: string; pnl: number } | null;
  avgPerSession: number | null;
}

interface TradeCalendarSummaryBarProps {
  monthDate: Date;
  isCurrentMonth: boolean;
  timezone: string;
  currency: string;
  mixedCurrencies: boolean;
  numFmt: NumberFormatOption;
  selectedDate: string;
  summary: MonthCalendarSummary;
  onPrevMonth: () => void;
  onNextMonth: () => void;
  onToday: () => void;
  onClearDate: () => void;
}

export function TradeCalendarSummaryBar({
  monthDate,
  isCurrentMonth,
  timezone,
  currency,
  mixedCurrencies,
  numFmt,
  selectedDate,
  summary,
  onPrevMonth,
  onNextMonth,
  onToday,
  onClearDate,
}: TradeCalendarSummaryBarProps) {
  const pnlColor = mixedCurrencies
    ? 'var(--text-primary)'
    : summary.netPnl >= 0
      ? 'var(--profit)'
      : 'var(--loss)';

  return (
    <div className="grid gap-px" style={{ backgroundColor: 'var(--border)' }}>
      {/* Row 1: Month navigation & status */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-5 sm:py-3.5" style={{ backgroundColor: 'var(--bg-surface)' }}>
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onPrevMonth}
              aria-label="Previous month"
              className="btn-press inline-flex h-9 w-9 items-center justify-center rounded-xl transition-colors sm:h-8 sm:w-8"
              style={{ backgroundColor: 'var(--bg-elevated)', color: 'var(--text-secondary)' }}
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </button>
            <h2 className="min-w-28 text-center text-sm font-bold tracking-tight sm:min-w-32 sm:text-base">
              {format(monthDate, 'MMMM yyyy')}
            </h2>
            <button
              type="button"
              onClick={onNextMonth}
              aria-label="Next month"
              className="btn-press inline-flex h-9 w-9 items-center justify-center rounded-xl transition-colors sm:h-8 sm:w-8"
              style={{ backgroundColor: 'var(--bg-elevated)', color: 'var(--text-secondary)' }}
            >
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          {!isCurrentMonth && (
            <button
              type="button"
              onClick={onToday}
              className="btn-press inline-flex h-9 items-center rounded-lg border px-2.5 text-xs font-medium sm:h-7"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border)',
                color: 'var(--text-secondary)',
              }}
            >
              Today
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {selectedDate && (
            <button
              type="button"
              onClick={onClearDate}
              className="btn-press inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-medium"
              style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
            >
              <span>{format(parseISO(selectedDate), 'MMM d, yyyy')}</span>
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
          <span
            className="rounded-lg border px-2.5 py-1 text-[11px] font-medium"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border)',
              color: 'var(--text-muted)',
            }}
          >
            {timezone}
          </span>
        </div>
      </div>

      {/* Row 2: Full-width balanced 5-cell summary strip (no middle gap) */}
      <dl
        className="grid grid-cols-2 gap-px sm:grid-cols-3 lg:grid-cols-5"
        style={{ backgroundColor: 'var(--border)' }}
      >
        <div className="col-span-2 flex items-center justify-between gap-2 px-5 py-3.5 sm:col-span-3 lg:col-span-1" style={{ backgroundColor: 'var(--bg-surface)' }}>
          <dt className="text-[11px] font-medium" style={{ color: 'var(--text-muted)' }}>
            Month Realized P&amp;L
          </dt>
          <dd className="text-right">
            <span className="text-lg font-bold tracking-tight tabular-nums sm:text-xl" style={{ color: pnlColor }}>
              {mixedCurrencies ? 'Multi-currency' : formatMoney(summary.netPnl, currency, numFmt, true)}
            </span>
          </dd>
        </div>

        <div className="flex items-center justify-between gap-2 px-5 py-3.5" style={{ backgroundColor: 'var(--bg-surface)' }}>
          <dt className="text-[11px] font-medium" style={{ color: 'var(--text-muted)' }}>
            Sessions
          </dt>
          <dd className="text-right text-base font-bold tabular-nums">
            {summary.activeDays} {summary.activeDays === 1 ? 'day' : 'days'}
          </dd>
        </div>

        <div className="flex items-center justify-between gap-2 px-5 py-3.5" style={{ backgroundColor: 'var(--bg-surface)' }}>
          <dt className="text-[11px] font-medium" style={{ color: 'var(--text-muted)' }}>
            Closed Trades
          </dt>
          <dd className="text-right text-base font-bold tabular-nums">{summary.totalTrades}</dd>
        </div>

        <div className="flex items-center justify-between gap-2 px-5 py-3.5" style={{ backgroundColor: 'var(--bg-surface)' }}>
          <dt className="text-[11px] font-medium" style={{ color: 'var(--text-muted)' }}>
            Avg / Session
          </dt>
          <dd
            className="text-right text-base font-bold tabular-nums"
            style={{
              color:
                summary.avgPerSession === null || mixedCurrencies
                  ? 'var(--text-primary)'
                  : summary.avgPerSession >= 0
                    ? 'var(--profit)'
                    : 'var(--loss)',
            }}
          >
            {summary.avgPerSession !== null && !mixedCurrencies
              ? formatMoney(summary.avgPerSession, currency, numFmt, true)
              : '-'}
          </dd>
        </div>

        <div className="col-span-2 flex items-center justify-between gap-2 px-5 py-3.5 sm:col-span-1" style={{ backgroundColor: 'var(--bg-surface)' }}>
          <dt className="text-[11px] font-medium" style={{ color: 'var(--text-muted)' }}>
            Best Session
          </dt>
          <dd
            className="truncate text-right text-base font-bold tabular-nums"
            style={{
              color:
                !summary.bestDay || mixedCurrencies
                  ? 'var(--text-primary)'
                  : summary.bestDay.pnl >= 0
                    ? 'var(--profit)'
                    : 'var(--loss)',
            }}
          >
            {summary.bestDay
              ? mixedCurrencies
                ? format(parseISO(summary.bestDay.date), 'MMM d')
                : `${format(parseISO(summary.bestDay.date), 'MMM d')} (${formatMoney(summary.bestDay.pnl, currency, numFmt, true)})`
              : '-'}
          </dd>
        </div>
      </dl>
    </div>
  );
}
