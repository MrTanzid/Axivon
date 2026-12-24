import type { NumberFormatOption, Trade } from '../types/journal';
import { formatDateTime, formatDuration, formatMoney, formatPrice } from '../domain/formatters';
import { ProfitLossValue } from './ProfitLossValue';

interface TradeExecutionHeroCardProps {
  trade: Trade;
  currency: string;
  tz: string;
  dateFmt: Parameters<typeof formatDateTime>[2];
  numFmt: NumberFormatOption;
}

export function TradeExecutionHeroCard({
  trade,
  currency,
  tz,
  dateFmt,
  numFmt,
}: TradeExecutionHeroCardProps) {
  const totalCosts = trade.commission + trade.swap + trade.fees;
  const hasAnyCost =
    Math.abs(trade.commission) > 0.0001 ||
    Math.abs(trade.swap) > 0.0001 ||
    Math.abs(trade.fees) > 0.0001;

  return (
    <section
      className="flex h-full flex-col justify-between rounded-2xl border p-6"
      style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border)' }}
    >
      {/* Tier 1: Hero P&L + key execution pills */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <span className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
            Net Realized P&amp;L
          </span>
          <div className="mt-1 flex flex-wrap items-baseline gap-3">
            <span className="text-3xl font-bold tracking-tight tabular-nums sm:text-4xl">
              <ProfitLossValue amount={trade.netPnl} currency={currency} numberFormat={numFmt} showIcon />
            </span>
            {trade.rMultiple !== null && (
              <span
                className="rounded-lg px-2.5 py-0.5 text-xs font-semibold tabular-nums"
                style={{ backgroundColor: 'var(--highlight-soft)', color: 'var(--highlight)' }}
              >
                {trade.rMultiple}R
              </span>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs tabular-nums">
          <span
            className="rounded-xl px-3 py-1.5 font-semibold"
            style={{ backgroundColor: 'var(--bg-elevated)', color: 'var(--text-primary)' }}
          >
            {trade.volumeLots.toFixed(2)} lots
          </span>
          <span
            className="rounded-xl px-3 py-1.5 font-medium"
            style={{ backgroundColor: 'var(--bg-elevated)', color: 'var(--text-secondary)' }}
          >
            {formatDuration(trade.openedAt, trade.closedAt)} hold
          </span>
        </div>
      </div>

      {/* Tier 2: Entry -> Exit price strip & risk levels */}
      <div
        className="mt-5 grid gap-4 rounded-xl p-4 sm:grid-cols-2 lg:grid-cols-4"
        style={{ backgroundColor: 'var(--bg-elevated)' }}
      >
        <div>
          <span className="block text-[11px]" style={{ color: 'var(--text-muted)' }}>
            Entry Price
          </span>
          <span className="mt-0.5 block text-sm font-semibold tabular-nums">
            {formatPrice(trade.entryPrice)}
          </span>
        </div>
        <div>
          <span className="block text-[11px]" style={{ color: 'var(--text-muted)' }}>
            Exit Price
          </span>
          <span className="mt-0.5 block text-sm font-semibold tabular-nums">
            {formatPrice(trade.exitPrice)}
          </span>
        </div>
        <div>
          <span className="block text-[11px]" style={{ color: 'var(--text-muted)' }}>
            Stop Loss / Take Profit
          </span>
          <span className="mt-0.5 block text-xs font-medium tabular-nums" style={{ color: 'var(--text-secondary)' }}>
            {trade.stopLoss ? formatPrice(trade.stopLoss) : '-'} / {trade.takeProfit ? formatPrice(trade.takeProfit) : '-'}
          </span>
        </div>
        <div>
          <span className="block text-[11px]" style={{ color: 'var(--text-muted)' }}>
            Planned Risk
          </span>
          <span className="mt-0.5 block text-sm font-semibold tabular-nums">
            {trade.plannedRiskAmount ? formatMoney(trade.plannedRiskAmount, currency, numFmt) : '-'}
          </span>
        </div>
      </div>

      {/* Tier 3: Quiet subordinate timestamps & cost breakdown */}
      <div
        className="mt-4 flex flex-wrap items-center justify-between gap-x-6 gap-y-2 text-xs tabular-nums"
        style={{ color: 'var(--text-muted)' }}
      >
        <span>
          {formatDateTime(trade.openedAt, tz, dateFmt)} &rarr; {formatDateTime(trade.closedAt, tz, dateFmt)}
        </span>
        <span>
          Gross {formatMoney(trade.grossPnl, currency, numFmt, true)} ·{' '}
          {hasAnyCost
            ? `Comm ${formatMoney(trade.commission, currency, numFmt)} / Swap ${formatMoney(trade.swap, currency, numFmt)} / Fees ${formatMoney(trade.fees, currency, numFmt)}`
            : `Costs ${formatMoney(totalCosts, currency, numFmt)}`}
        </span>
      </div>
    </section>
  );
}
