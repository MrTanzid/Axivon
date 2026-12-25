import { getTimeframeOption } from './symbols';
import type {
  ChartTimeframe,
  MarketSymbol,
  OhlcCandle,
  StreamStatus,
  TickerQuote,
  VenueId,
} from './types';
import { fetchBinanceQuotes } from './venues/binance';
import { fetchHyperliquidQuotes } from './venues/hyperliquid';
import { getLiveVenueOrder, getVenueOrder, VENUE_ADAPTERS } from './venues/index';

export interface FetchCandlesOptions {
  startTimeMs?: number;
  endTimeMs?: number;
  signal?: AbortSignal;
  preferredVenue?: VenueId | null;
}

export interface CandlesResult {
  candles: OhlcCandle[];
  venue: VenueId;
}

function isAbortError(error: unknown): boolean {
  return (
    (typeof DOMException !== 'undefined' && error instanceof DOMException && error.name === 'AbortError') ||
    (error instanceof Error && error.name === 'AbortError')
  );
}

/**
 * Fetch candles by trying each supported venue in fallback order.
 * The first venue returning usable data wins; the chosen venue is reported so the
 * live subscription can stay on the same feed.
 */
export async function fetchCandlesWithMeta(
  symbol: MarketSymbol,
  timeframe: ChartTimeframe,
  options?: FetchCandlesOptions
): Promise<CandlesResult> {
  const tf = getTimeframeOption(timeframe);
  const endTimeMs = options?.endTimeMs ?? Date.now();
  const startTimeMs = options?.startTimeMs ?? Math.max(0, endTimeMs - tf.initialSpanMs);

  const baseOrder = getVenueOrder(symbol);
  const order = options?.preferredVenue
    ? [options.preferredVenue, ...baseOrder.filter((venue) => venue !== options.preferredVenue)].filter(
        (venue) => baseOrder.includes(venue)
      )
    : baseOrder;

  if (order.length === 0) {
    throw new Error(`No data venues configured for ${symbol.label}.`);
  }

  let lastError: unknown = null;
  for (const venueId of order) {
    const adapter = VENUE_ADAPTERS[venueId];
    if (!adapter.supports(symbol, timeframe)) continue;
    try {
      const candles = await adapter.fetchCandles({
        symbol,
        timeframe,
        startTimeMs,
        endTimeMs,
        signal: options?.signal,
      });
      if (candles.length > 0) return { candles, venue: venueId };
      lastError = new Error(`${adapter.label} returned no candles for ${symbol.label}.`);
    } catch (error) {
      if (isAbortError(error) || options?.signal?.aborted) throw error;
      lastError = error;
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error(`No candles returned for ${symbol.label} (${timeframe}).`);
}

export async function fetchCandles(
  symbol: MarketSymbol,
  timeframe: ChartTimeframe,
  options?: FetchCandlesOptions
): Promise<OhlcCandle[]> {
  const result = await fetchCandlesWithMeta(symbol, timeframe, options);
  return result.candles;
}

/** Quotes for the whole watchlist: Hyperliquid ctxs (REF + crypto) merged with Binance 24h tickers. */
export async function fetchWatchlistQuotes(signal?: AbortSignal): Promise<Record<string, TickerQuote>> {
  const results = await Promise.allSettled([
    fetchHyperliquidQuotes(signal),
    fetchBinanceQuotes(signal),
  ]);
  const quotes: Record<string, TickerQuote> = {};
  if (results[0].status === 'fulfilled') Object.assign(quotes, results[0].value);
  if (results[1].status === 'fulfilled') Object.assign(quotes, results[1].value);
  return quotes;
}

/**
 * Subscribe to live candles. Prefers the venue that seeded the chart; otherwise falls
 * back to the first live-capable venue for the symbol (e.g. Coinbase seed → Binance WS).
 */
export function subscribeLiveCandles(
  symbol: MarketSymbol,
  timeframe: ChartTimeframe,
  onCandle: (candle: OhlcCandle) => void,
  onStatus?: (status: StreamStatus) => void,
  preferredVenue?: VenueId | null
): () => void {
  const order = getLiveVenueOrder(symbol, preferredVenue);
  for (const venueId of order) {
    const adapter = VENUE_ADAPTERS[venueId];
    if (!adapter.subscribe) continue;
    try {
      return adapter.subscribe(symbol, timeframe, onCandle, onStatus);
    } catch {
      // Try the next live-capable venue.
    }
  }
  onStatus?.('offline');
  return () => {};
}

/** Backwards-compatible alias used by older callers. */
export function subscribeLiveCandle(
  symbol: MarketSymbol,
  timeframe: ChartTimeframe,
  onCandle: (candle: OhlcCandle) => void,
  onStatus?: (status: StreamStatus) => void
): () => void {
  return subscribeLiveCandles(symbol, timeframe, onCandle, onStatus);
}
