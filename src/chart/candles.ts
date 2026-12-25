import type { UTCTimestamp } from 'lightweight-charts';
import type { OhlcCandle } from './types';

export interface CandleFields {
  timeMs: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume?: number;
}

/** Validate and normalize OHLC values into the chart's Unix-seconds candle shape. */
export function createCandle(fields: CandleFields): OhlcCandle | null {
  const { timeMs, open, high, low, close } = fields;
  const volume = Number.isFinite(fields.volume) && (fields.volume as number) >= 0 ? (fields.volume as number) : 0;

  if (
    !Number.isFinite(timeMs) ||
    timeMs <= 0 ||
    !Number.isFinite(open) ||
    !Number.isFinite(high) ||
    !Number.isFinite(low) ||
    !Number.isFinite(close) ||
    open <= 0 ||
    high <= 0 ||
    low <= 0 ||
    close <= 0
  ) {
    return null;
  }

  return {
    time: Math.floor(timeMs / 1000) as UTCTimestamp,
    open,
    high: Math.max(high, open, close),
    low: Math.min(low, open, close),
    close,
    volume,
  };
}

/** Accepts Hyperliquid's short keys (t/o/h/l/c/v with millisecond timestamps). */
export function normalizeHyperliquidCandle(raw: {
  t?: number | string;
  o?: string | number;
  h?: string | number;
  l?: string | number;
  c?: string | number;
  v?: string | number;
}): OhlcCandle | null {
  const t = Number(raw.t);
  // Hyperliquid uses milliseconds. Some cached payloads use seconds.
  const timeMs = t > 0 && t < 100_000_000_000 ? t * 1000 : t;
  return createCandle({
    timeMs,
    open: Number(raw.o),
    high: Number(raw.h),
    low: Number(raw.l),
    close: Number(raw.c),
    volume: Number(raw.v ?? 0),
  });
}

/** Merge candles by timestamp, later values win, sorted ascending. */
export function mergeCandles(existing: readonly OhlcCandle[], incoming: readonly OhlcCandle[]): OhlcCandle[] {
  const byTime = new Map<number, OhlcCandle>();
  for (const c of existing) byTime.set(c.time, c);
  for (const c of incoming) byTime.set(c.time, c);
  return Array.from(byTime.values()).sort((a, b) => a.time - b.time);
}

/** Aggregate 1-hour rows into 4-hour buckets (used by the Coinbase venue adapter). */
export function aggregateCandles(candles: readonly OhlcCandle[], bucketSeconds: number): OhlcCandle[] {
  if (bucketSeconds <= 1) return [...candles];
  const buckets = new Map<number, OhlcCandle>();
  for (const candle of candles) {
    const bucketTime = Math.floor(candle.time / bucketSeconds) * bucketSeconds;
    const existing = buckets.get(bucketTime);
    if (!existing) {
      buckets.set(bucketTime, {
        time: bucketTime as UTCTimestamp,
        open: candle.open,
        high: candle.high,
        low: candle.low,
        close: candle.close,
        volume: candle.volume,
      });
    } else {
      existing.high = Math.max(existing.high, candle.high);
      existing.low = Math.min(existing.low, candle.low);
      existing.close = candle.close;
      existing.volume += candle.volume;
    }
  }
  return Array.from(buckets.values()).sort((a, b) => a.time - b.time);
}
