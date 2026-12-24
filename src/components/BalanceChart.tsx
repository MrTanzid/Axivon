import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  XAxis,
  YAxis,
} from 'recharts';
import type { BalanceCurvePoint } from '../domain/metrics';
import { formatMoney } from '../domain/formatters';
import type { NumberFormatOption } from '../types/journal';

interface BalanceChartProps {
  points: BalanceCurvePoint[];
  currency: string;
  numberFormat?: NumberFormatOption;
  mode?: 'balance' | 'pnl';
}

export function BalanceChart({
  points,
  currency,
  numberFormat = 'en-US',
  mode = 'balance',
}: BalanceChartProps) {
  const dataKey = mode === 'balance' ? 'balance' : 'cumulativePnl';
  const lastPnl = points[points.length - 1]?.cumulativePnl ?? 0;
  const isPositive = lastPnl >= 0;
  const strokeColor = isPositive ? 'var(--accent)' : 'var(--loss)';
  const gradId = `axivonAreaGrad-${mode}-${isPositive ? 'pos' : 'neg'}`;

  // If the account has an initial deposit transaction before the first trade,
  // anchor the balance curve at that funded balance so the initial deposit doesn't
  // create an artificial upward spike that flattens the actual trading curve.
  const firstTradeIdx = points.findIndex((p) => p.eventType === 'trade');
  let startIdx = 0;
  if (mode === 'balance' && firstTradeIdx > 1) {
    const allLeadingTx = points
      .slice(1, firstTradeIdx)
      .every((p) => p.eventType === 'transaction');
    if (allLeadingTx) {
      startIdx = firstTradeIdx - 1;
    }
  }
  const displayPoints = startIdx > 0 ? points.slice(startIdx) : points;

  const values = displayPoints.map((p) => Number(p[dataKey] ?? 0));
  const minVal = values.length > 0 ? Math.min(...values) : 0;
  const maxVal = values.length > 0 ? Math.max(...values) : 100;
  const span = maxVal - minVal;
  const pad = span > 0 ? span * 0.14 : Math.max(10, Math.abs(maxVal) * 0.05);
  const yDomain: [number, number] = [minVal - pad, maxVal + pad];
  const baseline = mode === 'pnl' ? 0 : (displayPoints[0]?.balance ?? 0);

  return (
    <div className="h-72 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={displayPoints} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
          <defs>
            <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={strokeColor} stopOpacity={0.28} />
              <stop offset="75%" stopColor={strokeColor} stopOpacity={0.05} />
              <stop offset="100%" stopColor={strokeColor} stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} strokeOpacity={0.55} />
          <XAxis
            dataKey="index"
            tick={{ fill: 'var(--text-muted)', fontSize: 11 }}
            axisLine={{ stroke: 'var(--border)' }}
            tickLine={false}
            tickMargin={8}
          />
          <YAxis
            domain={yDomain}
            tick={{ fill: 'var(--text-muted)', fontSize: 11 }}
            axisLine={false}
            tickLine={false}
            width={82}
            tickFormatter={(v) => formatMoney(Number(v), currency, numberFormat)}
          />
          <ReferenceLine
            y={baseline}
            stroke="var(--border-strong)"
            strokeDasharray="4 4"
            strokeOpacity={0.85}
          />
          <Area
            type="monotone"
            dataKey={dataKey}
            stroke={strokeColor}
            strokeWidth={2.25}
            fill={`url(#${gradId})`}
            dot={displayPoints.length <= 25 ? { r: 2.5, fill: strokeColor, strokeWidth: 0 } : false}
            activeDot={{ r: 5, fill: strokeColor, stroke: 'var(--bg-surface)', strokeWidth: 2 }}
            animationDuration={1050}
            animationEasing="ease-out"
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

interface PeriodPnlBarChartProps {
  data: Array<{ period: string; label: string; netPnl: number; trades: number }>;
  currency: string;
  numberFormat?: NumberFormatOption;
  onBarSelect?: (period: string) => void;
}

export function PeriodPnlBarChart({
  data,
  currency,
  numberFormat = 'en-US',
  onBarSelect,
}: PeriodPnlBarChartProps) {
  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
          <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} strokeOpacity={0.7} />
          <XAxis
            dataKey="label"
            tick={{ fill: 'var(--text-muted)', fontSize: 11 }}
            axisLine={{ stroke: 'var(--border)' }}
            tickLine={false}
          />
          <YAxis
            tick={{ fill: 'var(--text-muted)', fontSize: 11 }}
            axisLine={false}
            tickLine={false}
            width={74}
            tickFormatter={(v) => formatMoney(Number(v), currency, numberFormat)}
          />
          <ReferenceLine y={0} stroke="var(--border-strong)" />
          <Bar
            dataKey="netPnl"
            maxBarSize={44}
            radius={[6, 6, 0, 0]}
            className={onBarSelect ? 'cursor-pointer' : undefined}
            onClick={(barData) => {
              const p = (barData as { period?: string } | undefined)?.period;
              if (p && onBarSelect) onBarSelect(p);
            }}
          >
            {data.map((entry) => (
              <Cell
                key={entry.period}
                fill={entry.netPnl >= 0 ? 'var(--profit)' : 'var(--loss)'}
              />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function DrawdownChart({
  points,
  currency,
  numberFormat = 'en-US',
}: {
  points: BalanceCurvePoint[];
  currency: string;
  numberFormat?: NumberFormatOption;
}) {
  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={points} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
          <defs>
            <linearGradient id="axivonDrawdownGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--loss)" stopOpacity={0.28} />
              <stop offset="95%" stopColor="var(--loss)" stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} strokeOpacity={0.7} />
          <XAxis
            dataKey="index"
            tick={{ fill: 'var(--text-muted)', fontSize: 11 }}
            axisLine={{ stroke: 'var(--border)' }}
            tickLine={false}
          />
          <YAxis
            tick={{ fill: 'var(--text-muted)', fontSize: 11 }}
            axisLine={false}
            tickLine={false}
            width={74}
            tickFormatter={(v) => formatMoney(Number(v), currency, numberFormat)}
          />
          <ReferenceLine y={0} stroke="var(--border-strong)" />
          <Area
            type="monotone"
            dataKey="drawdown"
            stroke="var(--loss)"
            strokeWidth={2}
            fill="url(#axivonDrawdownGrad)"
            activeDot={{ r: 4, fill: 'var(--loss)', stroke: 'var(--bg-app)', strokeWidth: 2 }}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
