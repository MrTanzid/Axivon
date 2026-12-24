import { Link } from 'react-router-dom';
import type { CurrencySummaryBucket, SummaryMetrics } from '../domain/metrics';
import type { BreakdownRow } from '../domain/breakdowns';
import type { NumberFormatOption } from '../types/journal';
import { formatMoney } from '../domain/formatters';
import { ProfitLossValue } from './ProfitLossValue';

interface DashboardAllAccountsSectionProps {
  metrics: SummaryMetrics;
  activeCount: number;
  currencyBuckets: CurrencySummaryBucket[];
  accountRows: BreakdownRow[];
  numberFormat: NumberFormatOption;
}

export function DashboardAllAccountsSection({
  metrics,
  activeCount,
  currencyBuckets,
  accountRows,
  numberFormat,
}: DashboardAllAccountsSectionProps) {
  return (
    <>
      {/* KPI Cards */}
      <div className="grid gap-3 sm:grid-cols-3">
        <div
          className="rounded-2xl border p-4 sm:p-5"
          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border)' }}
        >
          <div className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>Total Closed Trades</div>
          <div className="mt-2 text-2xl font-bold tracking-tight tabular-nums">{metrics.totalTrades}</div>
          <div className="mt-1 text-xs" style={{ color: 'var(--text-muted)' }}>
            {activeCount} active {activeCount === 1 ? 'account' : 'accounts'}
          </div>
        </div>
        <div
          className="rounded-2xl border p-4 sm:p-5"
          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border)' }}
        >
          <div className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>Combined Win Rate</div>
          <div className="mt-2 text-2xl font-bold tracking-tight tabular-nums">{metrics.winRate.toFixed(1)}%</div>
          <div className="mt-1 text-xs" style={{ color: 'var(--text-muted)' }}>
            {metrics.winningTrades} Wins · {metrics.losingTrades} Losses
          </div>
        </div>
        <div
          className="rounded-2xl border p-4 sm:p-5"
          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border)' }}
        >
          <div className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>Currencies Tracked</div>
          <div className="mt-2 text-2xl font-bold tracking-tight tabular-nums">{currencyBuckets.length}</div>
          <div className="mt-1 text-xs" style={{ color: 'var(--text-muted)' }}>
            Separated strictly by currency
          </div>
        </div>
      </div>

      {/* Currency Ledgers */}
      {currencyBuckets.length > 0 && (
        <div className="grid gap-3 md:grid-cols-2">
          {currencyBuckets.map((bucket) => (
            <div
              key={bucket.currency}
              className="rounded-2xl border p-4 sm:p-6"
              style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border)' }}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                    {bucket.currency} Ledger · {bucket.accountCount}{' '}
                    {bucket.accountCount === 1 ? 'account' : 'accounts'}
                  </div>
                  <div className="mt-2 text-2xl font-semibold tracking-tight tabular-nums">
                    {formatMoney(bucket.currentRealizedBalance, bucket.currency, numberFormat)}
                  </div>
                </div>
                <ProfitLossValue
                  amount={bucket.metrics.netPnl}
                  currency={bucket.currency}
                  numberFormat={numberFormat}
                  showIcon
                />
              </div>

              <div className="mt-4 h-1 w-full overflow-hidden rounded-full" style={{ backgroundColor: 'var(--bg-elevated)' }}>
                <div
                  className="h-full rounded-full"
                  style={{
                    width: `${Math.max(4, Math.min(100, bucket.metrics.winRate))}%`,
                    backgroundColor: bucket.metrics.netPnl >= 0 ? 'var(--accent)' : 'var(--highlight)',
                  }}
                />
              </div>

              <div className="mt-3 grid grid-cols-3 gap-2 text-xs" style={{ color: 'var(--text-secondary)' }}>
                <div>
                  <div style={{ color: 'var(--text-muted)' }}>Win Rate</div>
                  <div className="mt-0.5 font-medium tabular-nums" style={{ color: 'var(--text-primary)' }}>
                    {bucket.metrics.winRate.toFixed(1)}%
                  </div>
                </div>
                <div>
                  <div style={{ color: 'var(--text-muted)' }}>Profit Factor</div>
                  <div className="mt-0.5 font-medium tabular-nums" style={{ color: 'var(--text-primary)' }}>
                    {bucket.metrics.profitFactor !== null ? bucket.metrics.profitFactor.toFixed(2) : 'N/A'}
                  </div>
                </div>
                <div>
                  <div style={{ color: 'var(--text-muted)' }}>Trades</div>
                  <div className="mt-0.5 font-medium tabular-nums" style={{ color: 'var(--text-primary)' }}>
                    {bucket.metrics.totalTrades}
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Account Comparison Table */}
      <div
        className="p-4 sm:p-6"
        style={{ backgroundColor: 'var(--bg-surface)' }}
      >
        <h2 className="mb-4 text-sm font-semibold">Account Comparison</h2>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[460px] text-left text-sm">
            <thead
              className="border-b text-[11px] font-medium uppercase tracking-wider"
              style={{ borderColor: 'var(--border)', color: 'var(--text-muted)' }}
            >
              <tr>
                <th className="py-2 pr-4 font-medium">Account</th>
                <th className="px-3 py-2 text-right font-medium">Trades</th>
                <th className="px-3 py-2 text-right font-medium">Win Rate</th>
                <th className="py-2 pl-3 text-right font-medium">Net P&amp;L</th>
              </tr>
            </thead>
            <tbody>
              {accountRows.map((row) => (
                <tr key={row.key} className="surface-row-hover border-b last:border-b-0" style={{ borderColor: 'var(--border)' }}>
                  <td className="py-3 pr-4 font-medium">
                    <Link to={`/app/accounts/${row.key}`} className="hover:underline">
                      {row.label} <span style={{ color: 'var(--text-muted)' }}>({row.currency})</span>
                    </Link>
                  </td>
                  <td className="px-3 py-3 text-right tabular-nums">{row.trades}</td>
                  <td className="px-3 py-3 text-right tabular-nums">{row.winRate.toFixed(1)}%</td>
                  <td className="py-3 pl-3 text-right">
                    <ProfitLossValue
                      amount={row.netPnl}
                      currency={row.currency || 'USD'}
                      numberFormat={numberFormat}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
