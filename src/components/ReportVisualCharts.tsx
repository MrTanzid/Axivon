import type { AccountTransaction, NumberFormatOption, Trade } from '../types/journal';
import type { BreakdownRow } from '../domain/breakdowns';
import { formatMoney } from '../domain/formatters';

export function TradeSparkline({ trades, positive }: { trades: Trade[]; positive: boolean }) {
  const ordered = trades.toReversed();
  let running = 0;
  const pts = [0, ...ordered.map((t) => (running += t.netPnl))];
  const w = 220;
  const h = 56;
  const min = Math.min(...pts);
  const max = Math.max(...pts);
  const span = max - min || 1;
  const coords = pts.map((v, i) => {
    const x = pts.length <= 1 ? (i === 0 ? 0 : w) : (i / (pts.length - 1)) * w;
    const y = h - 6 - ((v - min) / span) * (h - 12);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });
  const stroke = positive ? 'var(--profit)' : 'var(--loss)';
  const areaPoints = `0,${h} ${coords.join(' ')} ${w},${h}`;

  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="h-14 w-full max-w-[240px]" aria-hidden="true">
      <defs>
        <linearGradient id="reportSparkFill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={stroke} stopOpacity="0.28" />
          <stop offset="100%" stopColor={stroke} stopOpacity="0" />
        </linearGradient>
      </defs>
      {pts.length > 1 ? (
        <>
          <polygon points={areaPoints} fill="url(#reportSparkFill)" />
          <polyline
            fill="none"
            stroke={stroke}
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
            points={coords.join(' ')}
          />
        </>
      ) : (
        <line x1="0" y1={h / 2} x2={w} y2={h / 2} stroke="var(--border-strong)" strokeDasharray="4 4" />
      )}
    </svg>
  );
}

export function BreakdownBars({
  rows,
  currency,
  mixedCurrencies,
  numFmt,
}: {
  rows: BreakdownRow[];
  currency: string;
  mixedCurrencies: boolean;
  numFmt: NumberFormatOption;
}) {
  const top = rows.slice(0, 4);
  if (top.length === 0) {
    return (
      <div
        className="flex h-16 items-center justify-center rounded-xl text-xs"
        style={{ backgroundColor: 'var(--bg-elevated)', color: 'var(--text-muted)' }}
      >
        No data in scope
      </div>
    );
  }
  const maxAbs = Math.max(1, ...top.map((r) => Math.abs(r.netPnl)));

  return (
    <div className="space-y-2.5">
      {top.map((row) => {
        const pct = Math.max(8, Math.round((Math.abs(row.netPnl) / maxAbs) * 100));
        const positive = row.netPnl >= 0;
        return (
          <div key={row.key} className="space-y-1 text-xs">
            <div className="flex items-center justify-between tabular-nums">
              <span className="truncate font-medium">{row.label}</span>
              <span style={{ color: positive ? 'var(--profit)' : 'var(--loss)' }}>
                {mixedCurrencies ? `${row.winRate.toFixed(0)}%` : formatMoney(row.netPnl, currency, numFmt, true)}
              </span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full" style={{ backgroundColor: 'var(--bg-elevated)' }}>
              <div
                className="h-full rounded-full"
                style={{ width: `${pct}%`, backgroundColor: positive ? 'var(--profit)' : 'var(--loss)' }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function CashflowBars({
  transactions,
  currency,
  mixedCurrencies,
  numFmt,
}: {
  transactions: AccountTransaction[];
  currency: string;
  mixedCurrencies: boolean;
  numFmt: NumberFormatOption;
}) {
  const inflows = transactions.filter((tx) => tx.amount > 0).reduce((s, tx) => s + tx.amount, 0);
  const outflows = transactions.filter((tx) => tx.amount < 0).reduce((s, tx) => s + Math.abs(tx.amount), 0);
  const total = inflows + outflows;
  const inflowPct = total > 0 ? Math.round((inflows / total) * 100) : 0;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 divide-x divide-[var(--border)]">
        <div className="pr-4">
          <span className="block text-xs" style={{ color: 'var(--text-muted)' }}>Inflows</span>
          <span className="mt-1 block text-lg font-semibold tracking-tight tabular-nums" style={{ color: 'var(--profit)' }}>
            {mixedCurrencies ? '-' : formatMoney(inflows, currency, numFmt, true)}
          </span>
        </div>
        <div className="pl-4">
          <span className="block text-xs" style={{ color: 'var(--text-muted)' }}>Outflows</span>
          <span className="mt-1 block text-lg font-semibold tracking-tight tabular-nums" style={{ color: 'var(--loss)' }}>
            {mixedCurrencies ? '-' : formatMoney(-outflows, currency, numFmt, true)}
          </span>
        </div>
      </div>

      <div className="h-1.5 overflow-hidden rounded-full" style={{ backgroundColor: 'var(--bg-elevated)' }}>
        {total > 0 && (
          <div className="flex h-full w-full">
            <div style={{ width: `${inflowPct}%`, backgroundColor: 'var(--profit)' }} />
            <div style={{ width: `${100 - inflowPct}%`, backgroundColor: 'var(--loss)' }} />
          </div>
        )}
      </div>
    </div>
  );
}
