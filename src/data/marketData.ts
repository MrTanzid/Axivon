import type { UTCTimestamp } from 'lightweight-charts';

export type MarketCategory = 'Metals' | 'Forex' | 'Indices' | 'Energy' | 'Crypto';

export type ChartTimeframe = '1m' | '5m' | '15m' | '1h' | '4h' | '1d';

export interface MarketSymbol {
  id: string;
  label: string;
  name: string;
  category: MarketCategory;
  /** Coin identifier used by Hyperliquid's public API and WebSocket */
  coin: string;
  /** Hyperliquid perp dex name when not on the default crypto dex */
  dex?: 'xyz';
  decimals: number;
  minMove: number;
}

export interface TimeframeOption {
  id: ChartTimeframe;
  label: string;
  ms: number;
  /** Initial history span requested on load (ms) */
  initialSpanMs: number;
  /** Chunk span when lazily loading older candles on left scroll (ms) */
  pageSpanMs: number;
}

export interface OhlcCandle {
  /** Candle open time in Unix seconds for lightweight-charts */
  time: UTCTimestamp;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface TickerQuote {
  coin: string;
  price: number;
  prevDayPrice: number;
  changePct: number | null;
  dayVolume: number;
}

export type StreamStatus = 'connecting' | 'live' | 'reconnecting' | 'offline';

export interface LinePoint {
  time: UTCTimestamp;
  value: number;
}

export interface BollingerBandsResult {
  upper: LinePoint[];
  middle: LinePoint[];
  lower: LinePoint[];
}

export const MARKET_DATA_HTTP_URL = 'https://api.hyperliquid.xyz/info';
export const MARKET_DATA_WS_URL = 'wss://api.hyperliquid.xyz/ws';

export const MARKET_CATEGORIES: readonly MarketCategory[] = [
  'Metals',
  'Forex',
  'Indices',
  'Energy',
  'Crypto',
];

export const MARKET_SYMBOLS: readonly MarketSymbol[] = [
  { id: 'XAUUSD', label: 'XAUUSD', name: 'Gold / US Dollar', category: 'Metals', coin: 'xyz:GOLD', dex: 'xyz', decimals: 2, minMove: 0.01 },
  { id: 'XAGUSD', label: 'XAGUSD', name: 'Silver / US Dollar', category: 'Metals', coin: 'xyz:SILVER', dex: 'xyz', decimals: 3, minMove: 0.001 },
  { id: 'EURUSD', label: 'EURUSD', name: 'Euro / US Dollar', category: 'Forex', coin: 'xyz:EUR', dex: 'xyz', decimals: 5, minMove: 0.00001 },
  { id: 'GBPUSD', label: 'GBPUSD', name: 'British Pound / US Dollar', category: 'Forex', coin: 'xyz:GBP', dex: 'xyz', decimals: 5, minMove: 0.00001 },
  { id: 'USDJPY', label: 'USDJPY', name: 'US Dollar / Japanese Yen', category: 'Forex', coin: 'xyz:JPY', dex: 'xyz', decimals: 3, minMove: 0.001 },
  { id: 'NAS100', label: 'NAS100', name: 'US Tech 100 Index', category: 'Indices', coin: 'xyz:XYZ100', dex: 'xyz', decimals: 1, minMove: 0.1 },
  { id: 'SP500', label: 'SP500', name: 'US S&P 500 Index', category: 'Indices', coin: 'xyz:SP500', dex: 'xyz', decimals: 1, minMove: 0.1 },
  { id: 'USOIL', label: 'USOIL', name: 'WTI Crude Oil', category: 'Energy', coin: 'xyz:CL', dex: 'xyz', decimals: 2, minMove: 0.01 },
  { id: 'BRENT', label: 'BRENT', name: 'Brent Crude Oil', category: 'Energy', coin: 'xyz:BRENTOIL', dex: 'xyz', decimals: 2, minMove: 0.01 },
  { id: 'BTCUSD', label: 'BTCUSD', name: 'Bitcoin / US Dollar', category: 'Crypto', coin: 'BTC', decimals: 1, minMove: 0.1 },
  { id: 'ETHUSD', label: 'ETHUSD', name: 'Ethereum / US Dollar', category: 'Crypto', coin: 'ETH', decimals: 2, minMove: 0.01 },
  { id: 'SOLUSD', label: 'SOLUSD', name: 'Solana / US Dollar', category: 'Crypto', coin: 'SOL', decimals: 2, minMove: 0.01 },
];

export const DEFAULT_SYMBOL_ID = 'XAUUSD';
export const DEFAULT_TIMEFRAME: ChartTimeframe = '15m';

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

export const TIMEFRAME_OPTIONS: readonly TimeframeOption[] = [
  { id: '1m', label: '1m', ms: MINUTE, initialSpanMs: 12 * HOUR, pageSpanMs: 12 * HOUR },
  { id: '5m', label: '5m', ms: 5 * MINUTE, initialSpanMs: 3 * DAY, pageSpanMs: 3 * DAY },
  { id: '15m', label: '15m', ms: 15 * MINUTE, initialSpanMs: 10 * DAY, pageSpanMs: 10 * DAY },
  { id: '1h', label: '1h', ms: HOUR, initialSpanMs: 35 * DAY, pageSpanMs: 35 * DAY },
  { id: '4h', label: '4h', ms: 4 * HOUR, initialSpanMs: 120 * DAY, pageSpanMs: 120 * DAY },
  { id: '1d', label: '1D', ms: DAY, initialSpanMs: 365 * DAY, pageSpanMs: 365 * DAY },
];

export const RANGE_PRESETS: ReadonlyArray<{ id: string; label: string; spanMs: number | null; suggestedTf: ChartTimeframe }> = [
  { id: '1D', label: '1D', spanMs: DAY, suggestedTf: '5m' },
  { id: '5D', label: '5D', spanMs: 5 * DAY, suggestedTf: '15m' },
  { id: '1M', label: '1M', spanMs: 30 * DAY, suggestedTf: '1h' },
  { id: '3M', label: '3M', spanMs: 90 * DAY, suggestedTf: '4h' },
  { id: '1Y', label: '1Y', spanMs: 365 * DAY, suggestedTf: '1d' },
  { id: 'ALL', label: 'All', spanMs: null, suggestedTf: '1d' },
];

export function getMarketSymbol(id?: string | null): MarketSymbol {
  if (!id) return MARKET_SYMBOLS[0];
  const normalized = id.trim().toUpperCase().replace(/^REF:/, '');
  return (
    MARKET_SYMBOLS.find((s) => s.id === normalized || s.coin.toUpperCase() === normalized) ??
    MARKET_SYMBOLS[0]
  );
}

export function getTimeframeOption(tf?: string | null): TimeframeOption {
  if (!tf) return TIMEFRAME_OPTIONS.find((t) => t.id === DEFAULT_TIMEFRAME)!;
  const normalized = tf.trim().toLowerCase();
  return TIMEFRAME_OPTIONS.find((t) => t.id === normalized) ?? TIMEFRAME_OPTIONS.find((t) => t.id === DEFAULT_TIMEFRAME)!;
}

interface RawHyperliquidCandle {
  t?: number;
  o?: string | number;
  h?: string | number;
  l?: string | number;
  c?: string | number;
  v?: string | number;
}

export function normalizeHyperliquidCandle(raw: RawHyperliquidCandle): OhlcCandle | null {
  const timeMs = Number(raw.t);
  const open = Number(raw.o);
  const high = Number(raw.h);
  const low = Number(raw.l);
  const close = Number(raw.c);
  const volume = Number(raw.v ?? 0);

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
    volume: Number.isFinite(volume) && volume >= 0 ? volume : 0,
  };
}

export function mergeCandles(existing: OhlcCandle[], incoming: OhlcCandle[]): OhlcCandle[] {
  const byTime = new Map<number, OhlcCandle>();
  for (const c of existing) byTime.set(c.time, c);
  for (const c of incoming) byTime.set(c.time, c);
  return Array.from(byTime.values()).sort((a, b) => a.time - b.time);
}

export async function fetchCandles(
  symbol: MarketSymbol,
  timeframe: ChartTimeframe,
  options?: {
    startTimeMs?: number;
    endTimeMs?: number;
    signal?: AbortSignal;
  }
): Promise<OhlcCandle[]> {
  const tfOption = getTimeframeOption(timeframe);
  const endTime = options?.endTimeMs ?? Date.now();
  const startTime = options?.startTimeMs ?? Math.max(0, endTime - tfOption.initialSpanMs);

  const response = await fetch(MARKET_DATA_HTTP_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      type: 'candleSnapshot',
      req: {
        coin: symbol.coin,
        interval: timeframe,
        startTime,
        endTime,
      },
    }),
    signal: options?.signal,
  });

  if (!response.ok) {
    throw new Error(`Market data request failed (${response.status})`);
  }

  const data = (await response.json()) as unknown;
  if (!Array.isArray(data)) {
    throw new Error('Unexpected market data format.');
  }

  const byTime = new Map<number, OhlcCandle>();
  for (const item of data) {
    const candle = normalizeHyperliquidCandle(item as RawHyperliquidCandle);
    if (candle) byTime.set(candle.time, candle);
  }
  return Array.from(byTime.values()).sort((a, b) => a.time - b.time);
}

interface RawMetaResponse {
  universe?: Array<{ name?: string }>;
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
  const meta = payload[0] as RawMetaResponse | undefined;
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

export async function fetchWatchlistQuotes(signal?: AbortSignal): Promise<Record<string, TickerQuote>> {
  const fetchDex = async (dex?: 'xyz') => {
    const res = await fetch(MARKET_DATA_HTTP_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(dex ? { type: 'metaAndAssetCtxs', dex } : { type: 'metaAndAssetCtxs' }),
      signal,
    });
    if (!res.ok) throw new Error(`Quotes request failed (${res.status})`);
    return (await res.json()) as unknown;
  };

  const results = await Promise.allSettled([fetchDex('xyz'), fetchDex()]);
  const quotes: Record<string, TickerQuote> = {};
  for (const r of results) {
    if (r.status === 'fulfilled') parseMetaAndAssetCtxs(r.value, quotes);
  }
  return quotes;
}

export function subscribeLiveCandle(
  symbol: MarketSymbol,
  timeframe: ChartTimeframe,
  onCandle: (candle: OhlcCandle) => void,
  onStatus?: (status: StreamStatus) => void
): () => void {
  if (typeof WebSocket === 'undefined') {
    onStatus?.('offline');
    return () => {};
  }

  let closed = false;
  let ws: WebSocket | null = null;
  let pingTimer: number | null = null;
  let reconnectTimer: number | null = null;
  let attempt = 0;

  const clearTimers = () => {
    if (pingTimer !== null) {
      window.clearInterval(pingTimer);
      pingTimer = null;
    }
    if (reconnectTimer !== null) {
      window.clearTimeout(reconnectTimer);
      reconnectTimer = null;
    }
  };

  const connect = () => {
    if (closed) return;
    onStatus?.(attempt === 0 ? 'connecting' : 'reconnecting');

    try {
      ws = new WebSocket(MARKET_DATA_WS_URL);
    } catch {
      onStatus?.('offline');
      return;
    }

    const socket = ws;

    socket.onopen = () => {
      if (closed || ws !== socket) return;
      attempt = 0;
      onStatus?.('live');
      try {
        socket.send(
          JSON.stringify({
            method: 'subscribe',
            subscription: {
              type: 'candle',
              coin: symbol.coin,
              interval: timeframe,
            },
          })
        );
      } catch {
        // Ignore send errors on closing socket.
      }
      pingTimer = window.setInterval(() => {
        if (socket.readyState === WebSocket.OPEN) {
          try {
            socket.send(JSON.stringify({ method: 'ping' }));
          } catch {
            // Ignore transient ping failure.
          }
        }
      }, 30_000);
    };

    socket.onmessage = (event) => {
      if (closed || ws !== socket || typeof event.data !== 'string') return;
      try {
        const msg = JSON.parse(event.data) as {
          channel?: string;
          data?: RawHyperliquidCandle & { s?: string; i?: string };
        };
        if (msg.channel !== 'candle' || !msg.data) return;
        if (msg.data.s && msg.data.s !== symbol.coin) return;
        if (msg.data.i && msg.data.i !== timeframe) return;
        const candle = normalizeHyperliquidCandle(msg.data);
        if (candle) onCandle(candle);
      } catch {
        // Ignore malformed messages.
      }
    };

    socket.onerror = () => {
      try {
        socket.close();
      } catch {
        // Ignore close errors.
      }
    };

    socket.onclose = () => {
      clearTimers();
      if (ws === socket) ws = null;
      if (closed) return;
      attempt += 1;
      onStatus?.(attempt > 3 ? 'offline' : 'reconnecting');
      const delay = Math.min(30_000, 1_000 * 2 ** Math.min(attempt - 1, 5)) + Math.random() * 400;
      reconnectTimer = window.setTimeout(connect, delay);
    };
  };

  connect();

  return () => {
    closed = true;
    clearTimers();
    if (ws) {
      const socket = ws;
      ws = null;
      if (socket.readyState === WebSocket.OPEN) {
        try {
          socket.send(
            JSON.stringify({
              method: 'unsubscribe',
              subscription: {
                type: 'candle',
                coin: symbol.coin,
                interval: timeframe,
              },
            })
          );
        } catch {
          // Ignore unsubscribe errors.
        }
      }
      socket.onopen = null;
      socket.onmessage = null;
      socket.onerror = null;
      socket.onclose = null;
      try {
        socket.close();
      } catch {
        // Ignore close errors.
      }
    }
  };
}

export function calculateSMA(candles: readonly OhlcCandle[], period: number): LinePoint[] {
  if (period <= 0 || candles.length < period) return [];
  const out: LinePoint[] = [];
  let sum = 0;
  for (let i = 0; i < candles.length; i++) {
    sum += candles[i].close;
    if (i >= period) sum -= candles[i - period].close;
    if (i >= period - 1) {
      out.push({ time: candles[i].time, value: sum / period });
    }
  }
  return out;
}

export function calculateEMA(candles: readonly OhlcCandle[], period: number): LinePoint[] {
  if (period <= 0 || candles.length < period) return [];
  const out: LinePoint[] = [];
  const multiplier = 2 / (period + 1);
  let sum = 0;
  for (let i = 0; i < period; i++) {
    sum += candles[i].close;
  }
  let ema = sum / period;
  out.push({ time: candles[period - 1].time, value: ema });
  for (let i = period; i < candles.length; i++) {
    ema = (candles[i].close - ema) * multiplier + ema;
    out.push({ time: candles[i].time, value: ema });
  }
  return out;
}

export function calculateBollingerBands(
  candles: readonly OhlcCandle[],
  period = 20,
  multiplier = 2
): BollingerBandsResult {
  if (period <= 1 || candles.length < period) {
    return { upper: [], middle: [], lower: [] };
  }
  const upper: LinePoint[] = [];
  const middle: LinePoint[] = [];
  const lower: LinePoint[] = [];

  for (let i = period - 1; i < candles.length; i++) {
    let sum = 0;
    for (let j = i - period + 1; j <= i; j++) {
      sum += candles[j].close;
    }
    const mean = sum / period;
    let sqDiffSum = 0;
    for (let j = i - period + 1; j <= i; j++) {
      const diff = candles[j].close - mean;
      sqDiffSum += diff * diff;
    }
    const stdDev = Math.sqrt(sqDiffSum / period);
    const time = candles[i].time;
    middle.push({ time, value: mean });
    upper.push({ time, value: mean + multiplier * stdDev });
    lower.push({ time, value: mean - multiplier * stdDev });
  }

  return { upper, middle, lower };
}

export function formatChartPrice(value: number | null | undefined, decimals = 2): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  return value.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

export function formatCompactVolume(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value) || value <= 0) return '—';
  if (value >= 1_000_000_000) return `${(value / 1_000_000_000).toFixed(2)}B`;
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(2)}M`;
  if (value >= 1_000) return `${(value / 1_000).toFixed(2)}K`;
  if (value >= 1) return value.toFixed(2);
  return value.toFixed(4);
}
