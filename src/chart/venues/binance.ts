import { BINANCE_REST_FALLBACK_URL, BINANCE_REST_URL, BINANCE_WS_URL } from '../constants';
import { createCandle } from '../candles';
import { MARKET_SYMBOLS } from '../symbols';
import type { ChartTimeframe, MarketSymbol, OhlcCandle, StreamStatus, TickerQuote } from '../types';
import { openReconnectingSocket } from './shared';
import type { CandleRequest, VenueAdapter } from './types';

async function fetchWithFallback(path: string, signal?: AbortSignal): Promise<unknown> {
  let lastError: unknown;
  for (const base of [BINANCE_REST_URL, BINANCE_REST_FALLBACK_URL]) {
    try {
      const res = await fetch(`${base}${path}`, { signal });
      if (res.ok) return await res.json();
      lastError = new Error(`Binance request failed (${res.status})`);
    } catch (error) {
      if (signal?.aborted) throw error;
      lastError = error;
    }
  }
  throw lastError instanceof Error ? lastError : new Error('Binance request failed.');
}

async function fetchCandles(request: CandleRequest): Promise<OhlcCandle[]> {
  const venueSymbol = request.symbol.venues.binance;
  if (!venueSymbol) return [];
  const params = new URLSearchParams({
    symbol: venueSymbol,
    interval: request.timeframe,
    startTime: String(Math.max(0, Math.floor(request.startTimeMs))),
    endTime: String(Math.max(0, Math.floor(request.endTimeMs))),
    limit: '1000',
  });
  const payload = await fetchWithFallback(`/klines?${params.toString()}`, request.signal);
  if (!Array.isArray(payload)) throw new Error('Unexpected Binance candle response.');

  const byTime = new Map<number, OhlcCandle>();
  for (const row of payload) {
    if (!Array.isArray(row) || row.length < 6) continue;
    const candle = createCandle({
      timeMs: Number(row[0]),
      open: Number(row[1]),
      high: Number(row[2]),
      low: Number(row[3]),
      close: Number(row[4]),
      volume: Number(row[5]),
    });
    if (candle) byTime.set(candle.time, candle);
  }
  return Array.from(byTime.values()).sort((a, b) => a.time - b.time);
}

function subscribe(
  symbol: MarketSymbol,
  timeframe: ChartTimeframe,
  onCandle: (candle: OhlcCandle) => void,
  onStatus?: (status: StreamStatus) => void
): () => void {
  const venueSymbol = symbol.venues.binance;
  if (!venueSymbol) {
    onStatus?.('offline');
    return () => {};
  }
  const stream = `${venueSymbol.toLowerCase()}@kline_${timeframe}`;
  return openReconnectingSocket({
    url: `${BINANCE_WS_URL}/${stream}`,
    onStatus,
    onOpen: () => {},
    onMessage: (data) => {
      const msg = JSON.parse(data) as {
        e?: string;
        k?: { t?: number; o?: string; h?: string; l?: string; c?: string; v?: string };
      };
      if (msg.e !== 'kline' || !msg.k) return;
      const candle = createCandle({
        timeMs: Number(msg.k.t),
        open: Number(msg.k.o),
        high: Number(msg.k.h),
        low: Number(msg.k.l),
        close: Number(msg.k.c),
        volume: Number(msg.k.v),
      });
      if (candle) onCandle(candle);
    },
  });
}

export async function fetchBinanceQuotes(
  signal?: AbortSignal,
  symbols: readonly MarketSymbol[] = MARKET_SYMBOLS
): Promise<Record<string, TickerQuote>> {
  const entries = new Map<string, MarketSymbol>();
  for (const symbol of symbols) {
    const ticker = symbol.venues.binance;
    if (ticker) entries.set(ticker, symbol);
  }
  if (entries.size === 0) return {};

  const payload = await fetchWithFallback(
    `/ticker/24hr?symbols=${encodeURIComponent(JSON.stringify(Array.from(entries.keys())))}`,
    signal
  );
  if (!Array.isArray(payload)) return {};

  const out: Record<string, TickerQuote> = {};
  for (const item of payload) {
    const row = item as {
      symbol?: string;
      lastPrice?: string;
      openPrice?: string;
      priceChangePercent?: string;
      quoteVolume?: string;
    };
    if (!row.symbol) continue;
    const symbol = entries.get(row.symbol);
    if (!symbol) continue;
    const price = Number(row.lastPrice);
    const changePct = Number(row.priceChangePercent);
    const openPrice = Number(row.openPrice);
    const volume = Number(row.quoteVolume);
    if (!Number.isFinite(price) || price <= 0) continue;
    const prevDayPrice =
      Number.isFinite(openPrice) && openPrice > 0
        ? openPrice
        : Number.isFinite(changePct)
          ? price / (1 + changePct / 100)
          : price;
    out[symbol.coin] = {
      coin: symbol.coin,
      price,
      prevDayPrice,
      changePct: Number.isFinite(changePct) ? changePct : null,
      dayVolume: Number.isFinite(volume) && volume >= 0 ? volume : 0,
    };
  }
  return out;
}

export const binanceAdapter: VenueAdapter = {
  id: 'binance',
  label: 'Binance',
  supports: (symbol) => Boolean(symbol.venues.binance),
  fetchCandles,
  subscribe,
};
