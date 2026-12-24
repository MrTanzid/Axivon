import { formatInTimeZone } from 'date-fns-tz';
import type { DateFormatOption, NumberFormatOption } from '../types/journal';

export function formatMoney(
  amount: number,
  currency: string,
  numberFormat: NumberFormatOption = 'en-US',
  showPlus = false
): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const absFormatted = new Intl.NumberFormat(numberFormat, {
    style: 'currency',
    currency: currency || 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Math.abs(safe));

  if (safe < 0) return `-${absFormatted}`;
  if (safe > 0 && showPlus) return `+${absFormatted}`;
  return absFormatted;
}

export function formatNumber(
  value: number,
  decimals = 2,
  numberFormat: NumberFormatOption = 'en-US'
): string {
  if (!Number.isFinite(value)) return '0';
  return new Intl.NumberFormat(numberFormat, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value);
}

export function formatPrice(value: number): string {
  if (!Number.isFinite(value)) return '-';
  return Number(value.toFixed(5)).toString();
}

export function formatDateTime(
  isoUtc: string,
  timezone = 'UTC',
  dateFormat: DateFormatOption = 'MMM d, yyyy'
): string {
  const date = new Date(isoUtc);
  if (Number.isNaN(date.getTime())) return isoUtc;
  try {
    return formatInTimeZone(date, timezone || 'UTC', `${dateFormat} HH:mm`);
  } catch {
    return formatInTimeZone(date, 'UTC', `${dateFormat} HH:mm`);
  }
}

export function formatDateOnly(
  isoUtc: string,
  timezone = 'UTC',
  dateFormat: DateFormatOption = 'MMM d, yyyy'
): string {
  const date = new Date(isoUtc);
  if (Number.isNaN(date.getTime())) return isoUtc;
  try {
    return formatInTimeZone(date, timezone || 'UTC', dateFormat);
  } catch {
    return formatInTimeZone(date, 'UTC', dateFormat);
  }
}

export function toDateKeyInTimezone(isoUtc: string, timezone = 'UTC'): string {
  const date = new Date(isoUtc);
  if (Number.isNaN(date.getTime())) return '';
  try {
    return formatInTimeZone(date, timezone || 'UTC', 'yyyy-MM-dd');
  } catch {
    return formatInTimeZone(date, 'UTC', 'yyyy-MM-dd');
  }
}

export function formatDuration(openedAt: string, closedAt: string): string {
  const diffMs = Math.max(0, new Date(closedAt).getTime() - new Date(openedAt).getTime());
  const totalMinutes = Math.floor(diffMs / 60000);
  const days = Math.floor(totalMinutes / 1440);
  const hours = Math.floor((totalMinutes % 1440) / 60);
  const mins = totalMinutes % 60;
  if (days > 0) return `${days}d ${hours}h`;
  if (hours > 0) return `${hours}h ${mins}m`;
  return `${mins}m`;
}

export function normalizeCostToNegative(value: number): number {
  if (!Number.isFinite(value) || value === 0) return 0;
  return -Math.abs(value);
}
