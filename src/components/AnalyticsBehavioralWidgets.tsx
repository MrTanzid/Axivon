import { useEffect, useState } from 'react';
import type { BreakdownRow } from '../domain/breakdowns';
import type { Trade } from '../types/journal';

function inferTradingSession(trade: Trade): 'New York' | 'London' | 'Asia' {
  const label = (trade.sessionLabel ?? '').toLowerCase();
  if (label.includes('new york') || label.includes('ny')) return 'New York';
  if (label.includes('london')) return 'London';
  if (label.includes('asia') || label.includes('tokyo') || label.includes('sydney')) return 'Asia';

  const hour = new Date(trade.openedAt).getUTCHours();
  if (hour >= 13 && hour < 22) return 'New York';
  if (hour >= 8 && hour < 13) return 'London';
  return 'Asia';
}

function AnimatedRingGauge({
  percent,
  label,
  subtitle,
  color,
}: {
  percent: number;
  label: string;
  subtitle: string;
  color: string;
}) {
  const clamped = Math.max(0, Math.min(100, percent));
  const [filledPct, setFilledPct] = useState(0);

  useEffect(() => {
    const id = requestAnimationFrame(() => setFilledPct(clamped));
    return () => cancelAnimationFrame(id);
  }, [clamped]);

  const size = 92;
  const strokeWidth = 6;
  const r = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * r;
  const offset = circumference - (filledPct / 100) * circumference;

  return (
    <div className="flex flex-col items-center text-center">
      <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size }}>
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90" aria-hidden="true">
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke="var(--bg-elevated)"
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
        <span className="absolute text-sm font-bold tracking-tight tabular-nums" style={{ color: 'var(--text-primary)' }}>
          {clamped.toFixed(2)}%
        </span>
      </div>
      <div className="mt-2.5 text-xs font-semibold tracking-tight" style={{ color: 'var(--text-primary)' }}>
        {label}
      </div>
      <div className="mt-0.5 text-[11px] tabular-nums" style={{ color: 'var(--text-muted)' }}>
        {subtitle}
      </div>
    </div>
  );
}

export function AnalyticsBehavioralWidgets({
  trades,
  symbolRows,
}: {
  trades: Trade[];
  symbolRows: BreakdownRow[];
}) {
  const [animated, setAnimated] = useState(false);

  useEffect(() => {
    const id = requestAnimationFrame(() => setAnimated(true));
    return () => cancelAnimationFrame(id);
  }, [trades.length]);

  const longCount = trades.filter((t) => t.side === 'buy').length;
  const shortCount = trades.filter((t) => t.side === 'sell').length;
  const totalDir = longCount + shortCount;
  const longPct = totalDir > 0 ? Math.round((longCount / totalDir) * 100) : 0;
  const shortPct = totalDir > 0 ? 100 - longPct : 0;

  const sessionOrder: Array<'New York' | 'London' | 'Asia'> = ['New York', 'London', 'Asia'];
  const sessionStats = sessionOrder.map((session) => {
    const list = trades.filter((t) => inferTradingSession(t) === session);
    const wins = list.filter((t) => t.netPnl > 0.000001).length;
    const winRate = list.length > 0 ? (wins / list.length) * 100 : 0;
    return { session, count: list.length, winRate };
  });

  const topInstruments = symbolRows
    .toSorted((a, b) => b.trades - a.trades)
    .slice(0, 4);

  return (
    <div className="space-y-3">
      {/* Behavioral Bias */}
      <section
        className="rounded-2xl border p-6"
        style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border)' }}
      >
        <div className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
          Behavioral Bias
        </div>

        <div className="mt-4 flex flex-wrap items-baseline justify-between gap-4">
          <div className="flex items-baseline gap-2.5">
            <span className="text-3xl font-bold tracking-tight tabular-nums" style={{ color: 'var(--profit)' }}>
              {longPct}%
            </span>
            <div className="text-xs leading-tight">
              <div className="font-semibold" style={{ color: 'var(--text-primary)' }}>Bull</div>
              <div style={{ color: 'var(--text-muted)' }}>Long Bias</div>
            </div>
          </div>

          <span className="hidden text-lg font-normal sm:inline" style={{ color: 'var(--border-strong)' }}>
            /
          </span>

          <div className="flex items-baseline gap-2.5 text-right">
            <div className="text-xs leading-tight">
              <div className="font-semibold" style={{ color: 'var(--text-primary)' }}>Bear</div>
              <div style={{ color: 'var(--text-muted)' }}>Short Bias</div>
            </div>
            <span className="text-3xl font-bold tracking-tight tabular-nums" style={{ color: 'var(--loss)' }}>
              {shortPct}%
            </span>
          </div>
        </div>

        <div
          className="mt-4 flex h-2 w-full overflow-hidden rounded-full"
          style={{ backgroundColor: 'var(--bg-elevated)' }}
        >
          <div
            className="h-full"
            style={{
              width: animated ? `${longPct}%` : '0%',
              backgroundColor: 'var(--profit)',
              transition: 'width 1050ms cubic-bezier(0.22, 1, 0.36, 1)',
            }}
          />
          <div
            className="h-full"
            style={{
              width: animated ? `${shortPct}%` : '0%',
              backgroundColor: 'var(--loss)',
              transition: 'width 1050ms cubic-bezier(0.22, 1, 0.36, 1)',
            }}
          />
        </div>

        <div className="mt-2 flex items-center justify-between text-xs font-medium tabular-nums" style={{ color: 'var(--text-muted)' }}>
          <span>{longCount} long</span>
          <span>{shortCount} short</span>
        </div>
      </section>

      {/* Session Win Rates + Most Traded Instruments */}
      <div className="grid gap-3 lg:grid-cols-12">
        <section
          className="rounded-2xl border p-6 lg:col-span-6"
          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border)' }}
        >
          <div className="mb-5 text-[11px] font-semibold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
            Session Win Rates
          </div>

          <div className="space-y-4">
            {sessionStats.map((item) => (
              <div key={item.session}>
                <div className="mb-1.5 flex items-baseline justify-between gap-2">
                  <span className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                    {item.session}
                    <span className="ml-1.5 tabular-nums" style={{ color: 'var(--text-muted)' }}>
                      ({item.count})
                    </span>
                  </span>
                  <span className="text-sm font-bold tabular-nums" style={{ color: 'var(--text-primary)' }}>
                    {item.winRate.toFixed(1)}%
                  </span>
                </div>
                <div
                  className="h-3.5 w-full overflow-hidden rounded-md"
                  style={{ backgroundColor: 'var(--bg-elevated)' }}
                >
                  <div
                    className="h-full rounded-md"
                    style={{
                      width: animated ? `${item.winRate}%` : '0%',
                      backgroundColor: item.winRate >= 50 ? 'var(--accent)' : 'var(--signal)',
                      transition: 'width 1050ms cubic-bezier(0.22, 1, 0.36, 1)',
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>

        <section
          className="flex flex-col rounded-2xl border p-6 lg:col-span-6"
          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border)' }}
        >
          <div className="mb-5 text-[11px] font-semibold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
            Most Traded Instruments
          </div>

          <div className="my-auto flex flex-wrap items-center justify-around gap-6 py-2">
            {topInstruments.map((inst) => (
              <AnimatedRingGauge
                key={inst.key}
                percent={inst.winRate}
                label={inst.label}
                subtitle={`${inst.trades} ${inst.trades === 1 ? 'trade' : 'trades'}`}
                color={inst.netPnl >= 0 ? 'var(--accent)' : 'var(--loss)'}
              />
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
