import { KRAKEN_REST_URL } from '../constants';
import { createCandle } from '../candles';
import type { ChartTimeframe, OhlcCandle } from '../types';
import type { CandleRequest, VenueAdapter } from './types';

const KRAKEN_INTERVAL: Record<ChartTimeframe, number> = {
  '1m': 1,
  '5m': 5,
  '15m': 15,
  '1h': 60,
  '4h': 240,
  '1d': 1440,
};

async function fetchCandles(request: CandleRequest): Promise<OhlcCandle[]> {
  const pair = request.symbol.venues.kraken;
  if (!pair) return [];
  const params = new URLSearchParams({
    pair,
    interval: String(KRAKEN_INTERVAL[request.timeframe]),
    since: String(Math.max(0, Math.floor(request.startTimeMs / 1000) - 1)),
  });
  const res = await fetch(`${KRAKEN_REST_URL}/OHLC?${params.toString()}`, {
    signal: request.signal,
  });
  if (!res.ok) throw new Error(`Kraken request failed (${res.status})`);
  const payload = (await res.json()) as {
    error?: string[];
    result?: Record<string, unknown>;
  };
  if (Array.isArray(payload.error) && payload.error.length > 0) {
    throw new Error(`Kraken error: ${payload.error.join(', ')}`);
  }
  const result = payload.result;
  if (!result) throw new Error('Unexpected Kraken candle response.');
  const rows = Object.values(result).find((value): value is unknown[] => Array.isArray(value));
  if (!rows) return [];

  const maxTimeSec = Math.floor(request.endTimeMs / 1000) + 1;
  const byTime = new Map<number, OhlcCandle>();
  for (const row of rows) {
    if (!Array.isArray(row) || row.length < 7) continue;
    const timeSec = Number(row[0]);
    if (!Number.isFinite(timeSec) || timeSec > maxTimeSec) continue;
    const candle = createCandle({
      timeMs: timeSec * 1000,
      open: Number(row[1]),
      high: Number(row[2]),
      low: Number(row[3]),
      close: Number(row[4]),
      volume: Number(row[6]),
    });
    if (candle) byTime.set(candle.time, candle);
  }
  return Array.from(byTime.values()).sort((a, b) => a.time - b.time);
}

export const krakenAdapter: VenueAdapter = {
  id: 'kraken',
  label: 'Kraken',
  supports: (symbol) => Boolean(symbol.venues.kraken),
  fetchCandles,
};
