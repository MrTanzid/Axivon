import { COINBASE_REST_URL } from '../constants';
import { aggregateCandles, createCandle } from '../candles';
import type { ChartTimeframe, OhlcCandle } from '../types';
import type { CandleRequest, VenueAdapter } from './types';

function granularityFor(timeframe: ChartTimeframe): number | null {
  switch (timeframe) {
    case '1m':
      return 60;
    case '5m':
      return 300;
    case '15m':
      return 900;
    case '1h':
    case '4h':
      return 3600;
    case '1d':
      return 86400;
  }
}

async function fetchCandles(request: CandleRequest): Promise<OhlcCandle[]> {
  const productId = request.symbol.venues.coinbase;
  const granularity = granularityFor(request.timeframe);
  if (!productId || !granularity) return [];

  // Coinbase caps each request at 300 candles. For 4h we fetch 1h rows and aggregate.
  const effectiveGranularity = request.timeframe === '4h' ? 3600 : granularity;
  const maxSpan = 300 * effectiveGranularity * 1000;
  const endMs = request.endTimeMs;
  const startMs = Math.max(request.startTimeMs, endMs - maxSpan);

  const params = new URLSearchParams({
    granularity: String(effectiveGranularity),
    start: new Date(startMs).toISOString(),
    end: new Date(Math.min(endMs, startMs + maxSpan)).toISOString(),
  });

  const res = await fetch(
    `${COINBASE_REST_URL}/products/${encodeURIComponent(productId)}/candles?${params.toString()}`,
    { signal: request.signal }
  );
  if (!res.ok) throw new Error(`Coinbase request failed (${res.status})`);
  const payload = (await res.json()) as unknown;
  if (!Array.isArray(payload)) throw new Error('Unexpected Coinbase candle response.');

  const byTime = new Map<number, OhlcCandle>();
  for (const row of payload) {
    if (!Array.isArray(row) || row.length < 6) continue;
    // Coinbase rows are [time(sec), low, high, open, close, volume].
    const candle = createCandle({
      timeMs: Number(row[0]) * 1000,
      open: Number(row[3]),
      high: Number(row[2]),
      low: Number(row[1]),
      close: Number(row[4]),
      volume: Number(row[5]),
    });
    if (candle) byTime.set(candle.time, candle);
  }
  const sorted = Array.from(byTime.values()).sort((a, b) => a.time - b.time);
  return request.timeframe === '4h' ? aggregateCandles(sorted, 4 * 3600) : sorted;
}

// Coinbase's public ws feed is trade-based; the data router uses Binance/Hyperliquid
// for live candles when Coinbase was selected for the REST seed. Keeping subscribe
// undefined also exercises the venue fallback path in the router.
export const coinbaseAdapter: VenueAdapter = {
  id: 'coinbase',
  label: 'Coinbase',
  supports: (symbol) => Boolean(symbol.venues.coinbase),
  fetchCandles,
};
