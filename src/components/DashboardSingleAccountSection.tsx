import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import type { BalanceCurvePoint, PropFirmProgress, SummaryMetrics } from '../domain/metrics';
import type { BreakdownRow } from '../domain/breakdowns';
import type { DisciplineBreakdown, PeriodComparison } from '../domain/analyticsInsights';
import type {
  AccountProfile,
  DateFormatOption,
  NumberFormatOption,
  Trade,
} from '../types/journal';
import { formatDateOnly, formatMoney } from '../domain/formatters';
import { ProfitLossValue } from './ProfitLossValue';
import { BalanceChart, DrawdownChart, PeriodPnlBarChart } from './BalanceChart';
import { TradeDirectionBadge } from './Badges';
import { SegmentedControl } from './SegmentedControl';
import { PropFirmTargetsCard } from './PropFirmTargetsCard';

interface DashboardSingleAccountSectionProps {
  activeAccount: AccountProfile;
  metrics: SummaryMetrics;
  balanceCurve: BalanceCurvePoint[];
  periodBars: Array<{ period: string; label: string; netPnl: number; trades: number }>;
  topSymbols: BreakdownRow[];
  recentTrades: Trade[];
  accountMap: Map<string, AccountProfile>;
  displayTz: string;
  dateFmt: DateFormatOption;
  numFmt: NumberFormatOption;
  chartMode: 'balance' | 'pnl' | 'drawdown';
  onChangeChartMode: (mode: 'balance' | 'pnl' | 'drawdown') => void;
  comparison30d?: PeriodComparison | null;
  comparisonLabel?: string;
  discipline?: DisciplineBreakdown | null;
  slUsagePct?: number;
  propFirmProgress?: PropFirmProgress | null;
}

function AnimatedCircleRing({
  percent,
  color,
  size = 44,
  strokeWidth = 4,
  label,
}: {
  percent: number;
  color: string;
  size?: number;
  strokeWidth?: number;
  label?: string;
}) {
  const clamped = Math.max(0, Math.min(100, percent));
  const [filledPct, setFilledPct] = useState(0);

  useEffect(() => {
    const id = requestAnimationFrame(() => setFilledPct(clamped));
    return () => cancelAnimationFrame(id);
  }, [clamped]);

  const r = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * r;
  const offset = circumference - (filledPct / 100) * circumference;

  return (
    <div className="relative inline-flex shrink-0 items-center justify-center" style={{ width: size, height: size }}>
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
      {label && (
        <span className="absolute text-[10px] font-semibold tabular-nums" style={{ color: 'var(--text-secondary)' }}>
          {label}
        </span>
      )}
    </div>
  );
}

export function DashboardSingleAccountSection({
  activeAccount,
  metrics,
  balanceCurve,
  periodBars,
  topSymbols: _topSymbols,
  recentTrades,
  accountMap,
  displayTz,
  dateFmt,
  numFmt,
  chartMode,
  onChangeChartMode,
  comparison30d,
  comparisonLabel = '30d',
  discipline,
  slUsagePct = 0,
  propFirmProgress,
}: DashboardSingleAccountSectionProps) {
  const returnPct =
    activeAccount.startingBalance > 0
      ? ((metrics.netPnl / activeAccount.startingBalance) * 100).toFixed(2)
      : null;
  const hasPrior30 = (comparison30d?.previousMetrics.totalTrades ?? 0) > 0;
  const netDelta30d =
    hasPrior30 && comparison30d
      ? `${comparison30d.netPnlDelta >= 0 ? '+' : ''}${formatMoney(comparison30d.netPnlDelta, activeAccount.currency, numFmt, true)} vs ${comparisonLabel}`
      : undefined;
  const wrDelta30d =
    hasPrior30 && comparison30d
      ? `${comparison30d.winRateDeltaPts >= 0 ? '+' : ''}${comparison30d.winRateDeltaPts} pts`
      : undefined;
  const sparkPnl = metrics.totalTrades >= 2 ? balanceCurve.map((p) => p.cumulativePnl) : [];

  const sparkSvg = (() => {
    if (sparkPnl.length < 2) return null;
    const w = 112;
    const h = 36;
    const min = Math.min(...sparkPnl);
    const max = Math.max(...sparkPnl);
    const span = max - min || 1;
    const pts = sparkPnl.map((v, i) => {
      const x = (i / (sparkPnl.length - 1)) * w;
      const y = h - 4 - ((v - min) / span) * (h - 8);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    });
    const stroke = metrics.netPnl >= 0 ? 'var(--profit)' : 'var(--loss)';
    return (
      <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden="true" className="shrink-0">
        <polyline fill="none" stroke={stroke} strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" points={pts.join(' ')} />
      </svg>
    );
  })();

  return (
    <>
      {/* Top KPI Row: 3 Individual Cards */}
      <section
        aria-label="Account performance overview"
        className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3"
      >
        {/* Lead P&L Card */}
        <div
          className="flex flex-col justify-between rounded-2xl border p-4 sm:p-5 sm:col-span-2 lg:col-span-1"
          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border)' }}
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                Net Realized P&amp;L
              </div>
              <div
                key={metrics.netPnl}
                className="motion-number-pop mt-2 text-2xl font-bold tracking-tight tabular-nums sm:text-3xl"
              >
                <ProfitLossValue
                  amount={metrics.netPnl}
                  currency={activeAccount.currency}
                  numberFormat={numFmt}
                  showIcon
                />
              </div>
            </div>
            <div className="flex flex-col items-end gap-2">
              {returnPct !== null && (
                <span
                  className="rounded-md px-2 py-0.5 text-xs font-medium tabular-nums"
                  style={{
                    backgroundColor: Number(returnPct) >= 0 ? 'var(--profit-bg)' : 'var(--loss-bg)',
                    color: Number(returnPct) >= 0 ? 'var(--profit)' : 'var(--loss)',
                  }}
                >
                  {Number(returnPct) >= 0 ? '+' : ''}
                  {returnPct}% return
                </span>
              )}
              {sparkSvg}
            </div>
          </div>

          <div
            className="mt-4 flex flex-wrap items-baseline justify-between gap-2 border-t pt-3"
            style={{ borderColor: 'var(--border)' }}
          >
            <div className="flex items-baseline gap-2">
              <span className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
                Realized Balance
              </span>
              {netDelta30d && (
                <span
                  className="text-[11px] font-medium tabular-nums"
                  style={{
                    color: (comparison30d?.netPnlDelta ?? 0) >= 0 ? 'var(--profit)' : 'var(--loss)',
                  }}
                >
                  ({netDelta30d})
                </span>
              )}
            </div>
            <span className="text-sm font-semibold tabular-nums" style={{ color: 'var(--text-primary)' }}>
              {formatMoney(metrics.currentRealizedBalance, activeAccount.currency, numFmt)}
            </span>
          </div>
        </div>

        {/* Profit Factor Card */}
        <div
          className="flex items-center justify-between gap-3 rounded-2xl border p-4 sm:gap-4 sm:p-5"
          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border)' }}
        >
          <div className="flex min-w-0 items-center gap-3 sm:gap-3.5">
            <AnimatedCircleRing
              percent={
                metrics.profitFactor !== null
                  ? Math.max(6, Math.min(100, metrics.profitFactor * 33.3))
                  : 0
              }
              color={
                metrics.expectancy > 0
                  ? 'var(--profit)'
                  : metrics.expectancy < 0
                    ? 'var(--loss)'
                    : 'var(--text-muted)'
              }
              size={48}
              strokeWidth={4.5}
            />
            <div className="min-w-0">
              <div className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                Profit Factor
              </div>
              <div className="mt-1 truncate text-xs tabular-nums" style={{ color: 'var(--text-muted)' }}>
                Expectancy {formatMoney(metrics.expectancy, activeAccount.currency, numFmt, true)}
                {metrics.averageRMultiple !== null ? ` · Avg ${metrics.averageRMultiple}R` : ''}
              </div>
            </div>
          </div>
          <div className="shrink-0 text-right text-2xl font-bold tracking-tight tabular-nums sm:text-3xl">
            {metrics.profitFactor !== null ? metrics.profitFactor.toFixed(2) : 'N/A'}
          </div>
        </div>

        {/* Win Rate Card */}
        <div
          className="flex items-center justify-between gap-3 rounded-2xl border p-4 sm:gap-4 sm:p-5"
          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border)' }}
        >
          <div className="flex min-w-0 items-center gap-3 sm:gap-3.5">
            <AnimatedCircleRing
              percent={metrics.winRate}
              color={metrics.winRate >= 50 ? 'var(--accent)' : 'var(--highlight)'}
              size={48}
              strokeWidth={4.5}
            />
            <div className="min-w-0">
              <div className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                Win Rate
              </div>
              <div className="mt-1 truncate text-xs tabular-nums" style={{ color: 'var(--text-muted)' }}>
                {wrDelta30d ?? `${metrics.winningTrades}W · ${metrics.losingTrades}L`}
              </div>
            </div>
          </div>
          <div className="shrink-0 text-right text-2xl font-bold tracking-tight tabular-nums sm:text-3xl">
            {metrics.winRate.toFixed(1)}%
          </div>
        </div>
      </section>

      {/* Secondary KPI Row: 4 Individual Cards */}
      <section aria-label="Trade statistics" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div
          className="flex flex-col justify-between gap-1.5 rounded-2xl border p-4 sm:p-5"
          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border)' }}
        >
          <span className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>Closed Trades</span>
          <span className="text-xl font-bold tracking-tight tabular-nums sm:text-2xl">{metrics.totalTrades}</span>
        </div>
        <div
          className="flex flex-col justify-between gap-1.5 rounded-2xl border p-4 sm:p-5"
          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border)' }}
        >
          <span className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>Average Win</span>
          <span className="text-xl font-bold tracking-tight tabular-nums sm:text-2xl" style={{ color: 'var(--profit)' }}>
            {formatMoney(metrics.averageWin, activeAccount.currency, numFmt, true)}
          </span>
        </div>
        <div
          className="flex flex-col justify-between gap-1.5 rounded-2xl border p-4 sm:p-5"
          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border)' }}
        >
          <span className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>Best Trade</span>
          <span className="text-xl font-bold tracking-tight tabular-nums sm:text-2xl">
            {formatMoney(metrics.largestWin, activeAccount.currency, numFmt, true)}
          </span>
        </div>
        <div
          className="flex flex-col justify-between gap-1.5 rounded-2xl border p-4 sm:p-5"
          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border)' }}
        >
          <span className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>Drawdown</span>
          <span
            className="text-xl font-bold tracking-tight tabular-nums sm:text-2xl"
            style={{ color: metrics.realizedDrawdown > 0 ? 'var(--loss)' : 'var(--text-primary)' }}
          >
            {formatMoney(metrics.realizedDrawdown, activeAccount.currency, numFmt)}
          </span>
        </div>
      </section>

      {propFirmProgress?.hasTargets && (
        <PropFirmTargetsCard account={activeAccount} progress={propFirmProgress} numFmt={numFmt} />
      )}

      {/* Main Curve & Recent Trades: Individual Cards */}
      <section
        aria-label="Equity curve and recent trades"
        className="grid gap-3 lg:grid-cols-12"
      >
        <div
          className="rounded-2xl border p-4 sm:p-6 lg:col-span-8"
          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border)' }}
        >
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-sm font-semibold">Realized Balance Curve</h2>
            <SegmentedControl
              ariaLabel="Chart display mode"
              size="sm"
              value={chartMode}
              onChange={onChangeChartMode}
              options={[
                { key: 'balance', label: 'Balance' },
                { key: 'pnl', label: 'Net P&L' },
                { key: 'drawdown', label: 'Drawdown' },
              ]}
            />
          </div>
          {chartMode === 'drawdown' ? (
            <DrawdownChart
              points={balanceCurve}
              currency={activeAccount.currency}
              numberFormat={numFmt}
            />
          ) : (
            <BalanceChart
              points={balanceCurve}
              currency={activeAccount.currency}
              numberFormat={numFmt}
              mode={chartMode}
            />
          )}
        </div>

        <div
          className="flex flex-col rounded-2xl border p-4 sm:p-6 lg:col-span-4"
          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border)' }}
        >
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold">Recent Trades</h2>
            <Link to="/app/trades" className="motion-learn-more text-xs font-medium hover:underline" style={{ color: 'var(--accent)' }}>
              <span>View all</span>
              <span className="motion-learn-more-arrow" aria-hidden="true">&rarr;</span>
            </Link>
          </div>
          <div className="divide-y" style={{ borderColor: 'var(--border)' }}>
            {recentTrades.map((t) => {
              const acc = accountMap.get(t.accountId);
              return (
                <Link
                  key={t.id}
                  to={`/app/trades/${t.id}`}
                  className="surface-row-hover -mx-2 flex min-h-[48px] items-center justify-between gap-3 rounded-lg px-2 py-2.5 no-underline"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold">{t.symbol}</span>
                      <TradeDirectionBadge side={t.side} />
                    </div>
                    <div className="mt-0.5 text-xs tabular-nums" style={{ color: 'var(--text-muted)' }}>
                      {formatDateOnly(t.closedAt, displayTz, dateFmt)}
                    </div>
                  </div>
                  <ProfitLossValue amount={t.netPnl} currency={acc?.currency ?? 'USD'} numberFormat={numFmt} />
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* Bottom Attribution: Individual Cards */}
      {periodBars.length > 0 && (
        <section
          aria-label="Daily P&L and symbol attribution"
          className="grid gap-3 lg:grid-cols-12"
        >
          <div
            className="rounded-2xl border p-4 sm:p-6 lg:col-span-7"
            style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border)' }}
          >
            <h2 className="mb-4 text-sm font-semibold">Daily Realized P&amp;L</h2>
            <PeriodPnlBarChart data={periodBars} currency={activeAccount.currency} numberFormat={numFmt} />
          </div>

          <div
            className="rounded-2xl border p-4 sm:p-6 lg:col-span-5"
            style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border)' }}
          >
            {(() => {
              const consistencyVal = Math.round(discipline?.score ?? metrics.winRate);
              const winRateVal = Math.round(metrics.winRate);
              const returnRatio =
                activeAccount.startingBalance > 0
                  ? (metrics.netPnl / activeAccount.startingBalance) * 100
                  : 0;
              const calmarRaw =
                metrics.realizedDrawdown > 0 ? metrics.netPnl / metrics.realizedDrawdown : null;

              const rows: Array<{
                label: string;
                display: string;
                pct: number;
                tone: 'good' | 'neutral' | 'warn';
              }> = [
                {
                  label: 'Consistency',
                  display: `${consistencyVal}%`,
                  pct: Math.max(0, Math.min(100, consistencyVal)),
                  tone: consistencyVal >= 60 ? 'good' : consistencyVal >= 40 ? 'neutral' : 'warn',
                },
                {
                  label: 'Win rate',
                  display: `${winRateVal}%`,
                  pct: Math.max(0, Math.min(100, winRateVal)),
                  tone: winRateVal >= 55 ? 'good' : winRateVal >= 40 ? 'neutral' : 'warn',
                },
                {
                  label: metrics.averageRMultiple !== null ? 'Avg R-multiple' : 'Profit factor',
                  display:
                    metrics.averageRMultiple !== null
                      ? `${metrics.averageRMultiple >= 0 ? '+' : ''}${metrics.averageRMultiple.toFixed(2)}R`
                      : metrics.profitFactor !== null
                        ? metrics.profitFactor.toFixed(2)
                        : '-',
                  pct:
                    metrics.averageRMultiple !== null
                      ? Math.max(0, Math.min(100, Math.round(metrics.averageRMultiple * 40)))
                      : metrics.profitFactor !== null
                        ? Math.max(0, Math.min(100, Math.round(metrics.profitFactor * 35)))
                        : 0,
                  tone:
                    (metrics.averageRMultiple ?? metrics.profitFactor ?? 0) >= 1
                      ? 'good'
                      : 'neutral',
                },
                {
                  label: 'Return',
                  display:
                    activeAccount.startingBalance > 0
                      ? `${returnRatio >= 0 ? '+' : ''}${returnRatio.toFixed(2)}%`
                      : '-',
                  pct:
                    activeAccount.startingBalance > 0
                      ? Math.max(0, Math.min(100, Math.round(50 + returnRatio * 4)))
                      : 0,
                  tone: returnRatio > 0 ? 'good' : returnRatio < 0 ? 'warn' : 'neutral',
                },
                {
                  label: 'Calmar ratio',
                  display: calmarRaw !== null ? `${calmarRaw.toFixed(2)}x` : metrics.netPnl > 0 ? 'No DD' : '-',
                  pct:
                    calmarRaw !== null
                      ? Math.max(0, Math.min(100, Math.round(calmarRaw * 35 + 40)))
                      : metrics.netPnl > 0
                        ? 85
                        : 0,
                  tone: calmarRaw !== null ? (calmarRaw >= 1 ? 'good' : 'warn') : metrics.netPnl > 0 ? 'good' : 'neutral',
                },
                {
                  label: 'Sample size',
                  display: `${metrics.totalTrades} / 30`,
                  pct: Math.max(0, Math.min(100, Math.round((metrics.totalTrades / 30) * 100))),
                  tone: metrics.totalTrades >= 20 ? 'good' : 'neutral',
                },
                {
                  label: 'SL usage',
                  display: `${slUsagePct}%`,
                  pct: Math.max(0, Math.min(100, slUsagePct)),
                  tone: slUsagePct >= 80 ? 'good' : slUsagePct >= 50 ? 'neutral' : 'warn',
                },
              ];

              return (
                <>
                  <div className="mb-4 flex items-baseline justify-between gap-2">
                    <h2 className="text-sm font-semibold">Performance profile</h2>
                    <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
                      Actuals
                    </span>
                  </div>

                  <div className="divide-y divide-[var(--border)]">
                    {rows.map((row) => {
                      const barColor =
                        row.tone === 'good'
                          ? 'var(--profit)'
                          : row.tone === 'warn'
                            ? 'var(--loss)'
                            : 'var(--text-muted)';
                      return (
                        <div key={row.label} className="space-y-1.5 py-2.5 first:pt-0 last:pb-0">
                          <div className="flex items-baseline justify-between gap-3 text-xs">
                            <span style={{ color: 'var(--text-secondary)' }}>{row.label}</span>
                            <span
                              className="font-medium tabular-nums"
                              style={{ color: 'var(--text-primary)' }}
                            >
                              {row.display}
                            </span>
                          </div>
                          <div
                            className="h-[3px] w-full overflow-hidden rounded-full"
                            style={{ backgroundColor: 'var(--bg-elevated)' }}
                          >
                            <div
                              className="h-full rounded-full transition-[width] duration-500 ease-out"
                              style={{
                                width: `${Math.max(row.pct > 0 ? 3 : 0, row.pct)}%`,
                                backgroundColor: barColor,
                              }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </>
              );
            })()}
          </div>
        </section>
      )}
    </>
  );
}
