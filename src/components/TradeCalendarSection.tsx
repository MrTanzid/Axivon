import { useEffect, useMemo, useState } from 'react';
import {
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameMonth,
  isToday,
  startOfMonth,
  startOfWeek,
  subMonths,
} from 'date-fns';
import type { NumberFormatOption, Trade } from '../types/journal';
import { buildDailyCalendarMap } from '../domain/breakdowns';
import { formatMoney } from '../domain/formatters';
import { TradeCalendarSummaryBar, type MonthCalendarSummary } from './TradeCalendarSummaryBar';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function CalendarTradeCircle({
  count,
  maxCount,
  color,
}: {
  count: number;
  maxCount: number;
  color: string;
}) {
  const targetPct = Math.max(18, Math.min(100, (count / Math.max(1, maxCount)) * 100));
  const [filledPct, setFilledPct] = useState(0);

  useEffect(() => {
    const id = requestAnimationFrame(() => setFilledPct(targetPct));
    return () => cancelAnimationFrame(id);
  }, [targetPct]);

  const size = 24;
  const strokeWidth = 2.5;
  const r = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * r;
  const offset = circumference - (filledPct / 100) * circumference;

  return (
    <>
      <span
        className="inline-flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[9px] font-bold tabular-nums sm:hidden"
        style={{ backgroundColor: 'rgba(255, 255, 255, 0.08)', color }}
      >
        {count}
      </span>
      <span
        className="relative hidden shrink-0 items-center justify-center sm:inline-flex"
        style={{ width: size, height: size }}
        title={`${count} ${count === 1 ? 'trade' : 'trades'}`}
      >
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90" aria-hidden="true">
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke="rgba(255, 255, 255, 0.1)"
            strokeWidth={strokeWidth}
          />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke={color}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            style={{ transition: 'stroke-dashoffset 1050ms cubic-bezier(0.22, 1, 0.36, 1)' }}
          />
        </svg>
        <span
          className="absolute text-[10px] font-semibold tabular-nums"
          style={{ color: 'var(--text-primary)' }}
        >
          {count}
        </span>
      </span>
    </>
  );
}

interface TradeCalendarSectionProps {
  trades: Trade[];
  timezone: string;
  currency: string;
  mixedCurrencies: boolean;
  numFmt: NumberFormatOption;
  selectedDate: string;
  onSelectDate: (isoDate: string) => void;
}

export function TradeCalendarSection({
  trades,
  timezone,
  currency,
  mixedCurrencies,
  numFmt,
  selectedDate,
  onSelectDate,
}: TradeCalendarSectionProps) {
  const [monthDate, setMonthDate] = useState(() => startOfMonth(new Date()));

  const dailyMap = useMemo(() => buildDailyCalendarMap(trades, timezone), [trades, timezone]);
  const monthStart = startOfMonth(monthDate);
  const monthEnd = endOfMonth(monthDate);
  const days = useMemo(() => eachDayOfInterval({ start: monthStart, end: monthEnd }), [monthStart, monthEnd]);
  const isCurrentMonth = isSameMonth(monthDate, new Date());

  const weeks = useMemo(() => {
    const gridStart = startOfWeek(monthStart, { weekStartsOn: 0 });
    const gridEnd = endOfWeek(monthEnd, { weekStartsOn: 0 });
    const allGridDays = eachDayOfInterval({ start: gridStart, end: gridEnd });
    const rows: Date[][] = [];
    for (let i = 0; i < allGridDays.length; i += 7) {
      rows.push(allGridDays.slice(i, i + 7));
    }
    return rows;
  }, [monthStart, monthEnd]);

  const monthSummary = useMemo<MonthCalendarSummary>(() => {
    let netPnl = 0;
    let activeDays = 0;
    let winDays = 0;
    let lossDays = 0;
    let totalTrades = 0;
    let bestDay: { date: string; pnl: number } | null = null;

    for (const day of days) {
      const key = format(day, 'yyyy-MM-dd');
      const cell = dailyMap.get(key);
      if (cell && cell.tradeCount > 0) {
        activeDays += 1;
        totalTrades += cell.tradeCount;
        netPnl += cell.netPnl;
        if (cell.netPnl > 0.000001) winDays += 1;
        else if (cell.netPnl < -0.000001) lossDays += 1;
        if (!bestDay || cell.netPnl > bestDay.pnl) {
          bestDay = { date: key, pnl: cell.netPnl };
        }
      }
    }
    return {
      netPnl,
      activeDays,
      winDays,
      lossDays,
      totalTrades,
      bestDay,
      avgPerSession: activeDays > 0 ? netPnl / activeDays : null,
    };
  }, [days, dailyMap]);

  return (
    <section
      className="grid gap-px"
      style={{ backgroundColor: 'var(--border)' }}
    >
      <TradeCalendarSummaryBar
        monthDate={monthDate}
        isCurrentMonth={isCurrentMonth}
        timezone={timezone}
        currency={currency}
        mixedCurrencies={mixedCurrencies}
        numFmt={numFmt}
        selectedDate={selectedDate}
        summary={monthSummary}
        onPrevMonth={() => setMonthDate((d) => subMonths(d, 1))}
        onNextMonth={() => setMonthDate((d) => addMonths(d, 1))}
        onToday={() => setMonthDate(startOfMonth(new Date()))}
        onClearDate={() => onSelectDate('')}
      />

      {/* Unified hairline-framed calendar matrix */}
      <div
        className="overflow-hidden"
        style={{ backgroundColor: 'var(--border)' }}
      >
        <div
          className="grid grid-cols-7 gap-px text-[11px] font-semibold md:grid-cols-8"
          style={{ color: 'var(--text-muted)' }}
        >
          {WEEKDAYS.map((day) => (
            <div key={day} className="px-1.5 py-2 text-center sm:px-3 sm:text-left" style={{ backgroundColor: 'var(--bg-elevated)' }}>
              {day}
            </div>
          ))}
          <div className="hidden px-3 py-2 md:block" style={{ backgroundColor: 'var(--bg-elevated)' }}>
            Week
          </div>
        </div>

        <div className="mt-px space-y-px">
          {weeks.map((week, weekIdx) => {
            let weekNetPnl = 0;
            let weekTrades = 0;
            for (const d of week) {
              if (!isSameMonth(d, monthDate)) continue;
              const c = dailyMap.get(format(d, 'yyyy-MM-dd'));
              if (c && c.tradeCount > 0) {
                weekNetPnl += c.netPnl;
                weekTrades += c.tradeCount;
              }
            }
            const weekActive = weekTrades > 0;
            const weekWin = weekActive && weekNetPnl > 0.000001;
            const weekLoss = weekActive && weekNetPnl < -0.000001;

            return (
              <div key={format(week[0], 'yyyy-MM-dd')} className="grid grid-cols-7 gap-px md:grid-cols-8">
                {week.map((day) => {
                  const key = format(day, 'yyyy-MM-dd');
                  if (!isSameMonth(day, monthDate)) {
                    return (
                      <div
                        key={key}
                        className="flex h-16 items-start px-2.5 py-2 sm:h-[76px] sm:px-3 sm:py-2.5"
                        style={{ backgroundColor: 'var(--bg-app)' }}
                      >
                        <span className="text-xs tabular-nums opacity-30" style={{ color: 'var(--text-muted)' }}>
                          {format(day, 'd')}
                        </span>
                      </div>
                    );
                  }

                  const cell = dailyMap.get(key);
                  const hasTrades = Boolean(cell && cell.tradeCount > 0);
                  const isSelected = selectedDate === key;
                  const today = isToday(day);
                  const isWin = hasTrades && (cell?.netPnl ?? 0) > 0.000001;
                  const isLoss = hasTrades && (cell?.netPnl ?? 0) < -0.000001;
                  const textColor = isWin ? 'var(--profit)' : isLoss ? 'var(--loss)' : 'var(--text-secondary)';
                  const cellBg = hasTrades
                    ? isWin
                      ? 'color-mix(in srgb, var(--profit-bg) 82%, var(--bg-surface))'
                      : isLoss
                        ? 'color-mix(in srgb, var(--loss-bg) 82%, var(--bg-surface))'
                        : 'var(--bg-elevated)'
                    : 'var(--bg-surface)';

                  return (
                    <button
                      key={key}
                      type="button"
                      disabled={!hasTrades && !isSelected}
                      onClick={() => onSelectDate(isSelected ? '' : key)}
                      className={`flex h-14 flex-col items-start justify-between px-1.5 py-1.5 text-left transition-colors disabled:cursor-default sm:h-[76px] sm:px-3 sm:py-2.5 ${
                        hasTrades ? 'hover:brightness-110' : ''
                      }`}
                      style={{
                        backgroundColor: cellBg,
                        boxShadow: isSelected
                          ? 'inset 0 0 0 2px var(--accent)'
                          : hasTrades && isWin
                            ? 'inset 0 2px 0 var(--profit)'
                            : hasTrades && isLoss
                              ? 'inset 0 2px 0 var(--loss)'
                              : undefined,
                      }}
                    >
                      <div className="flex w-full items-center justify-between gap-1">
                        <span
                          className={`inline-flex h-5 min-w-5 items-center justify-center rounded-full text-xs tabular-nums ${
                            hasTrades || today ? 'font-semibold' : 'font-medium'
                          }`}
                          style={{
                            color: hasTrades ? 'var(--text-primary)' : today ? 'var(--accent)' : 'var(--text-muted)',
                            backgroundColor: !hasTrades && today ? 'var(--accent-soft)' : 'transparent',
                          }}
                        >
                          {format(day, 'd')}
                        </span>
                        {hasTrades && cell && (
                          <CalendarTradeCircle
                            count={cell.tradeCount}
                            maxCount={Math.max(1, monthSummary.totalTrades)}
                            color={isWin ? 'var(--profit)' : isLoss ? 'var(--loss)' : 'var(--accent)'}
                          />
                        )}
                      </div>

                      {hasTrades && cell && (
                        <div className="w-full truncate text-right text-[10px] font-bold tabular-nums sm:text-sm" style={{ color: textColor }}>
                          {mixedCurrencies ? `${cell.wins}W/${cell.losses}L` : formatMoney(cell.netPnl, currency, numFmt, true)}
                        </div>
                      )}
                    </button>
                  );
                })}

                <div
                  className="hidden h-16 flex-col justify-between px-3 py-2 sm:h-[76px] sm:py-2.5 md:flex"
                  style={{
                    backgroundColor: weekActive
                      ? weekWin
                        ? 'color-mix(in srgb, var(--profit-bg) 70%, var(--bg-elevated))'
                        : weekLoss
                          ? 'color-mix(in srgb, var(--loss-bg) 70%, var(--bg-elevated))'
                          : 'var(--bg-elevated)'
                      : 'var(--bg-elevated)',
                    boxShadow: weekActive && weekWin
                      ? 'inset 0 2px 0 var(--profit)'
                      : weekActive && weekLoss
                        ? 'inset 0 2px 0 var(--loss)'
                        : undefined,
                  }}
                >
                  <div className="flex items-center justify-between text-[11px] tabular-nums">
                    <span className="font-semibold" style={{ color: 'var(--text-muted)' }}>W{weekIdx + 1}</span>
                    {weekActive && (
                      <CalendarTradeCircle
                        count={weekTrades}
                        maxCount={Math.max(1, monthSummary.totalTrades)}
                        color={weekWin ? 'var(--profit)' : weekLoss ? 'var(--loss)' : 'var(--accent)'}
                      />
                    )}
                  </div>
                  <div
                    className="truncate text-right text-xs font-bold tabular-nums sm:text-sm"
                    style={{
                      color: !weekActive || mixedCurrencies
                        ? 'var(--text-muted)'
                        : weekWin
                          ? 'var(--profit)'
                          : weekLoss
                            ? 'var(--loss)'
                            : 'var(--text-secondary)',
                    }}
                  >
                    {weekActive ? (mixedCurrencies ? `${weekTrades}t` : formatMoney(weekNetPnl, currency, numFmt, true)) : '-'}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
