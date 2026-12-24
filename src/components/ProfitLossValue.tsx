import {
  ArrowDownRight,
  ArrowUpRight,
  Minus,
} from 'lucide-react';
import { formatMoney } from '../domain/formatters';
import type { NumberFormatOption } from '../types/journal';

interface ProfitLossValueProps {
  amount: number;
  currency: string;
  numberFormat?: NumberFormatOption;
  showIcon?: boolean;
  className?: string;
}

export function ProfitLossValue({
  amount,
  currency,
  numberFormat = 'en-US',
  showIcon = false,
  className = '',
}: ProfitLossValueProps) {
  const isProfit = amount > 0.000001;
  const isLoss = amount < -0.000001;
  const colorVar = isProfit
    ? 'var(--profit)'
    : isLoss
      ? 'var(--loss)'
      : 'var(--text-secondary)';

  return (
    <span
      className={`inline-flex items-center gap-1 font-medium tabular-nums ${className}`}
      style={{ color: colorVar }}
    >
      {showIcon && isProfit && <ArrowUpRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
      {showIcon && isLoss && <ArrowDownRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
      {showIcon && !isProfit && !isLoss && <Minus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
      <span>{formatMoney(amount, currency, numberFormat, true)}</span>
    </span>
  );
}
