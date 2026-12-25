import type { BusinessDay, Time } from 'lightweight-charts';
import type { TimezoneId } from './types';

export const TIMEZONE_OPTIONS: readonly { id: TimezoneId; label: string }[] = [
  { id: 'UTC', label: 'UTC' },
  { id: 'America/New_York', label: 'New York' },
  { id: 'Europe/London', label: 'London' },
  { id: 'Asia/Tokyo', label: 'Tokyo' },
  { id: 'Asia/Dubai', label: 'Dubai' },
  { id: 'Asia/Singapore', label: 'Singapore' },
];

const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const partsFormatterCache = new Map<string, Intl.DateTimeFormat>();
const zoneFormatterCache = new Map<string, Intl.DateTimeFormat>();

function partsFormatter(timeZone: string): Intl.DateTimeFormat {
  let formatter = partsFormatterCache.get(timeZone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('en-US', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23',
    });
    partsFormatterCache.set(timeZone, formatter);
  }
  return formatter;
}

function zoneFormatter(timeZone: string): Intl.DateTimeFormat {
  let formatter = zoneFormatterCache.get(timeZone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('en-US', { timeZone, timeZoneName: 'short' });
    zoneFormatterCache.set(timeZone, formatter);
  }
  return formatter;
}

export interface ZonedParts {
  year: string;
  month: string;
  day: string;
  hour: string;
  minute: string;
  second: string;
  monthShort: string;
}

export function getZonedParts(date: Date, timeZone: string): ZonedParts {
  const map: Record<string, string> = {};
  for (const part of partsFormatter(timeZone).formatToParts(date)) {
    if (part.type !== 'literal') map[part.type] = part.value;
  }
  const month = map.month ?? '01';
  return {
    year: map.year ?? '1970',
    month,
    day: map.day ?? '01',
    hour: map.hour ?? '00',
    minute: map.minute ?? '00',
    second: map.second ?? '00',
    monthShort: MONTHS_SHORT[Math.max(0, Math.min(11, Number(month) - 1))],
  };
}

export function getZoneAbbreviation(date: Date, timeZone: string): string {
  const part = zoneFormatter(timeZone)
    .formatToParts(date)
    .find((item) => item.type === 'timeZoneName');
  return part?.value ?? timeZone;
}

export function formatClock(date: Date, timeZone: string): string {
  const p = getZonedParts(date, timeZone);
  const zone = timeZone === 'UTC' ? 'UTC' : getZoneAbbreviation(date, timeZone);
  return `${p.hour}:${p.minute}:${p.second} ${zone}`;
}

export function timeToDate(time: Time): Date {
  if (typeof time === 'number') return new Date(time * 1000);
  if (typeof time === 'string') return new Date(`${time}T00:00:00Z`);
  const bd = time as BusinessDay;
  return new Date(Date.UTC(bd.year, bd.month - 1, bd.day));
}

export function formatCrosshairTime(time: Time, timeZone: string): string {
  const p = getZonedParts(timeToDate(time), timeZone);
  return `${p.monthShort} ${Number(p.day)}, ${p.year} ${p.hour}:${p.minute}`;
}

/** tickMarkType follows lightweight-charts TickMarkType: 0 Year, 1 Month, 2 Day, 3 Time, 4 TimeWithSeconds. */
export function formatTickMark(time: Time, tickMarkType: number, timeZone: string): string {
  const p = getZonedParts(timeToDate(time), timeZone);
  switch (tickMarkType) {
    case 0:
      return p.year;
    case 1:
      return p.monthShort;
    case 2:
      return `${Number(p.day)}`;
    case 4:
      return `${p.hour}:${p.minute}:${p.second}`;
    case 3:
    default:
      return `${p.hour}:${p.minute}`;
  }
}

export function formatCandleTime(timeSec: number, timeZone: string): string {
  const p = getZonedParts(new Date(timeSec * 1000), timeZone);
  return `${p.monthShort} ${Number(p.day)} ${p.hour}:${p.minute}`;
}

/** Milliseconds left until the current timeframe candle closes (aligned to the epoch). */
export function candleRemainingMs(timeframeMs: number, nowMs = Date.now()): number {
  if (!Number.isFinite(timeframeMs) || timeframeMs <= 0) return 0;
  const elapsed = ((nowMs % timeframeMs) + timeframeMs) % timeframeMs;
  return Math.max(0, timeframeMs - elapsed);
}

/** Format a candle countdown as MM:SS, or HH:MM:SS for daily candles. */
export function formatCandleCountdown(ms: number): string {
  const totalSeconds = Math.max(0, Math.ceil(ms / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const mm = String(minutes).padStart(2, '0');
  const ss = String(seconds).padStart(2, '0');
  return hours > 0 ? `${String(hours).padStart(2, '0')}:${mm}:${ss}` : `${mm}:${ss}`;
}

/** Shorter countdown for narrow price axes: MM:SS under an hour, HH:MM otherwise. */
export function formatCandleCountdownCompact(ms: number): string {
  const totalSeconds = Math.max(0, Math.ceil(ms / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const mm = String(minutes).padStart(2, '0');
  if (hours > 0) return `${String(hours).padStart(2, '0')}:${mm}`;
  return `${mm}:${String(totalSeconds % 60).padStart(2, '0')}`;
}
