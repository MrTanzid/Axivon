import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Cell, Pie, PieChart, ResponsiveContainer } from 'recharts';
import type { SummaryMetrics } from '../domain/metrics';
import type { HeatmapDayBucket } from '../domain/ledgerAnalyst';
import { formatMoney } from '../domain/formatters';
import type { NumberFormatOption } from '../types/journal';

export function OutcomeSplitCard({ metrics }: { metrics: SummaryMetrics }) {
  const outcomeData = [
    { name: 'Wins', value: metrics.winningTrades, color: 'var(--profit)' },
    { name: 'Losses', value: metrics.losingTrades, color: 'var(--loss)' },
    { name: 'Breakeven', value: metrics.breakevenTrades, color: 'var(--text-muted)' },
  ].filter((d) => d.value > 0);

  return (
    <div
      className="flex h-full flex-col p-6"
      style={{ backgroundColor: 'var(--bg-surface)' }}
    >
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-base font-semibold">Outcome Split</h2>
      </div>

      <div className="my-auto flex flex-col items-center gap-5 py-4 sm:flex-row lg:flex-col xl:flex-row">
        <div className="h-48 w-48 shrink-0">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={outcomeData}
                dataKey="value"
                nameKey="name"
                innerRadius={52}
                outerRadius={76}
                paddingAngle={2}
                stroke="none"
              >
                {outcomeData.map((entry) => (
                  <Cell key={entry.name} fill={entry.color} />
                ))}
              </Pie>
            </PieChart>
          </ResponsiveContainer>
        </div>
        <div className="w-full space-y-3 text-xs">
          {outcomeData.map((d) => {
            const pct = metrics.totalTrades > 0 ? ((d.value / metrics.totalTrades) * 100).toFixed(0) : '0';
            return (
              <div key={d.name} className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-2 font-medium" style={{ color: 'var(--text-secondary)' }}>
                  <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: d.color }} aria-hidden="true" />
                  {d.name}
                </span>
                <span className="font-semibold tabular-nums">
                  {d.value} ({pct}%)
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export function WeekdayHeatmapCard({
  heatmapDays,
  currency,
  mixedCurrencies,
  numFmt,
}: {
  heatmapDays: HeatmapDayBucket[];
  currency: string;
  mixedCurrencies: boolean;
  numFmt: NumberFormatOption;
}) {
  const navigate = useNavigate();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [inView, setInView] = useState(false);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setInView(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setInView(true);
          observer.disconnect();
        }
      },
      { threshold: 0.2 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const maxAbsDayPnl = Math.max(1, ...heatmapDays.map((d) => Math.abs(d.netPnl)));

  return (
    <div
      ref={containerRef}
      className="flex h-full flex-col p-6"
      style={{ backgroundColor: 'var(--bg-surface)' }}
    >
      <div className="mb-4 flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold">Weekday Activity</h2>
        <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
          Click active day to inspect
        </span>
      </div>

      <div className="grid flex-1 grid-cols-2 gap-2.5 sm:grid-cols-4 md:grid-cols-7">
        {heatmapDays.map((day, idx) => {
          const active = day.trades > 0;
          const intensity = active ? Math.min(1, Math.abs(day.netPnl) / maxAbsDayPnl) : 0;
          const winPct = active ? Math.round((day.wins / day.trades) * 100) : 0;
          const isProfit = day.netPnl > 0;
          const isLoss = day.netPnl < 0;
          const targetFillPct = !active ? 0 : Math.round(30 + intensity * 62);
          const fillHeight = inView ? `${targetFillPct}%` : '0%';

          const liquidBg = isProfit
            ? 'linear-gradient(180deg, rgba(52, 211, 153, 0.30) 0%, rgba(52, 211, 153, 0.25) 35%, rgba(52, 211, 153, 0.18) 70%, rgba(52, 211, 153, 0.14) 100%)'
            : isLoss
              ? 'linear-gradient(180deg, rgba(248, 113, 113, 0.30) 0%, rgba(248, 113, 113, 0.25) 35%, rgba(248, 113, 113, 0.18) 70%, rgba(248, 113, 113, 0.14) 100%)'
              : 'linear-gradient(180deg, rgba(161, 161, 170, 0.14) 0%, rgba(161, 161, 170, 0.11) 35%, rgba(161, 161, 170, 0.08) 70%, rgba(161, 161, 170, 0.06) 100%)';

          const waveColor = isProfit
            ? 'rgba(52, 211, 153, 0.45)'
            : isLoss
              ? 'rgba(248, 113, 113, 0.45)'
              : 'rgba(161, 161, 170, 0.25)';

          return (
            <button
              key={day.day}
              type="button"
              disabled={!active}
              onClick={() => navigate('/app/trades')}
              className={`relative flex h-full min-h-[126px] flex-col justify-between overflow-hidden rounded-xl border p-3.5 text-left transition-colors ${
                active ? 'hover:border-[var(--border-strong)]' : 'cursor-default opacity-50'
              }`}
              style={{
                backgroundColor: 'var(--bg-app)',
                borderColor: active
                  ? isProfit
                    ? 'rgba(52, 211, 153, 0.28)'
                    : isLoss
                      ? 'rgba(248, 113, 113, 0.28)'
                      : 'var(--border)'
                  : 'var(--border)',
              }}
            >
              {active && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 bottom-0 overflow-hidden"
                  style={{
                    height: fillHeight,
                    background: liquidBg,
                    transition: `height 1150ms cubic-bezier(0.22, 1, 0.36, 1) ${idx * 75}ms`,
                  }}
                >
                  <svg
                    viewBox="0 0 200 12"
                    preserveAspectRatio="none"
                    className="axivon-water-wave absolute -top-1.5 left-0 h-3 w-[200%]"
                  >
                    <path
                      d="M0,6 Q25,0 50,6 T100,6 T150,6 T200,6 L200,12 L0,12 Z"
                      fill={waveColor}
                    />
                  </svg>
                </div>
              )}

              <div className="relative z-10 flex items-center justify-between gap-1">
                <span className="text-xs font-semibold">{day.short}</span>
                {active && (
                  <span
                    className="rounded px-1.5 py-0.5 text-[10px] font-medium tabular-nums"
                    style={{ backgroundColor: 'rgba(0, 0, 0, 0.45)', color: 'var(--text-secondary)' }}
                  >
                    {day.trades}t
                  </span>
                )}
              </div>

              {active ? (
                <div className="relative z-10 space-y-2">
                  <div className="text-base font-bold tracking-tight tabular-nums sm:text-[17px]">
                    {mixedCurrencies ? (
                      <span>{winPct}%</span>
                    ) : (
                      <span style={{ color: isProfit ? 'var(--profit)' : isLoss ? 'var(--loss)' : 'var(--text-primary)' }}>
                        {formatMoney(day.netPnl, currency, numFmt, true)}
                      </span>
                    )}
                  </div>
                  <div
                    className="flex items-center justify-between gap-1.5 rounded-md border px-2 py-1 text-[11px] font-medium tabular-nums"
                    style={{
                      backgroundColor: 'rgba(0, 0, 0, 0.5)',
                      borderColor: 'rgba(255, 255, 255, 0.08)',
                      color: 'var(--text-primary)',
                    }}
                  >
                    <span style={{ color: 'var(--text-muted)' }}>Win</span>
                    <span style={{ color: winPct >= 50 ? 'var(--profit)' : 'var(--highlight)' }}>
                      {winPct}%
                    </span>
                  </div>
                </div>
              ) : (
                <div className="relative z-10 text-xs" style={{ color: 'var(--text-muted)' }}>-</div>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
