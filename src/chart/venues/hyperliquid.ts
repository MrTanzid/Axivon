import { MARKET_DATA_HTTP_URL, MARKET_DATA_WS_URL } from '../constants';
import { normalizeHyperliquidCandle } from '../candles';
import type { ChartTimeframe, MarketSymbol, OhlcCandle, StreamStatus, TickerQuote } from '../types';
import { openReconnectingSocket } from './shared';
import type { CandleRequest, VenueAdapter } from './types';

interface RawCandle {
  t?: number | string;
  o?: string | number;
  h?: string | number;
  l?: string | number;
  c?: string | number;
  v?: string | number;
  s?: string;
  i?: string;
}

function parseHyperliquidCandles(payload: unknown, coin: string): OhlcCandle[] {
  if (!Array.isArray(payload)) throw new Error('Unexpected Hyperliquid candle response.');
  const byTime = new Map<number, OhlcCandle>();
  for (const item of payload) {
    const raw = item as RawCandle;
    if (raw && raw.s && raw.s !== coin) continue;
    const candle = normalizeHyperliquidCandle(raw);
    if (candle) byTime.set(candle.time, candle);
  }
  return Array.from(byTime.values()).sort((a, b) => a.time - b.time);
}

async function fetchCandles(request: CandleRequest): Promise<OhlcCandle[]> {
  const { symbol, timeframe, startTimeMs, endTimeMs, signal } = request;
  const coin = symbol.venues.hyperliquid;
  if (!coin) return [];

  const response = await fetch(MARKET_DATA_HTTP_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      type: 'candleSnapshot',
      req: { coin, interval: timeframe, startTime: startTimeMs, endTime: endTimeMs },
    }),
    signal,
  });
  if (!response.ok) throw new Error(`Hyperliquid request failed (${response.status})`);
  return parseHyperliquidCandles(await response.json(), coin);
}

function subscribe(
  symbol: MarketSymbol,
  timeframe: ChartTimeframe,
  onCandle: (candle: OhlcCandle) => void,
  onStatus?: (status: StreamStatus) => void
): () => void {
  const coin = symbol.venues.hyperliquid;
  if (!coin) {
    onStatus?.('offline');
    return () => {};
  }
  return openReconnectingSocket({
    url: MARKET_DATA_WS_URL,
    heartbeatMs: 30_000,
    heartbeat: { method: 'ping' },
    onStatus,
    onOpen: (_socket, send) => {
      send({ method: 'subscribe', subscription: { type: 'candle', coin, interval: timeframe } });
    },
    onMessage: (data) => {
      const msg = JSON.parse(data) as { channel?: string; data?: RawCandle };
      if (msg.channel !== 'candle' || !msg.data) return;
      if (msg.data.s && msg.data.s !== coin) return;
      if (msg.data.i && msg.data.i !== timeframe) return;
      const candle = normalizeHyperliquidCandle(msg.data);
      if (candle) onCandle(candle);
    },
  });
}

interface RawAssetCtx {
  markPx?: string | number;
  midPx?: string | number;
  oraclePx?: string | number;
  prevDayPx?: string | number;
  dayNtlVlm?: string | number;
}

function parseMetaAndAssetCtxs(payload: unknown, out: Record<string, TickerQuote>) {
  if (!Array.isArray(payload) || payload.length < 2) return;
  const meta = payload[0] as { universe?: Array<{ name?: string }> } | undefined;
  const ctxs = payload[1] as RawAssetCtx[] | undefined;
  const universe = meta?.universe;
  if (!Array.isArray(universe) || !Array.isArray(ctxs)) return;

  const limit = Math.min(universe.length, ctxs.length);
  for (let i = 0; i < limit; i++) {
    const coin = universe[i]?.name;
    const ctx = ctxs[i];
    if (!coin || !ctx) continue;

    const price = Number(ctx.midPx ?? ctx.markPx ?? ctx.oraclePx);
    const prevDayPrice = Number(ctx.prevDayPx);
    const dayVolume = Number(ctx.dayNtlVlm ?? 0);
    if (!Number.isFinite(price) || price <= 0) continue;

    const changePct =
      Number.isFinite(prevDayPrice) && prevDayPrice > 0
        ? ((price - prevDayPrice) / prevDayPrice) * 100
        : null;

    out[coin] = {
      coin,
      price,
      prevDayPrice: Number.isFinite(prevDayPrice) ? prevDayPrice : price,
      changePct,
      dayVolume: Number.isFinite(dayVolume) && dayVolume >= 0 ? dayVolume : 0,
    };
  }
}

export async function fetchHyperliquidQuotes(
  signal?: AbortSignal
): Promise<Record<string, TickerQuote>> {
  const fetchDex = async (dex?: 'xyz') => {
    const res = await fetch(MARKET_DATA_HTTP_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(dex ? { type: 'metaAndAssetCtxs', dex } : { type: 'metaAndAssetCtxs' }),
      signal,
    });
    if (!res.ok) throw new Error(`Hyperliquid quotes request failed (${res.status})`);
    return (await res.json()) as unknown;
  };

  const results = await Promise.allSettled([fetchDex('xyz'), fetchDex()]);
  const quotes: Record<string, TickerQuote> = {};
  for (const result of results) {
    if (result.status === 'fulfilled') parseMetaAndAssetCtxs(result.value, quotes);
  }
  return quotes;
}

export const hyperliquidAdapter: VenueAdapter = {
  id: 'hyperliquid',
  label: 'Hyperliquid',
  supports: (symbol) => Boolean(symbol.venues.hyperliquid),
  fetchCandles,
  subscribe,
};
