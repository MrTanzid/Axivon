import type {
  ChartTimeframe,
  MarketCategory,
  MarketSymbol,
  TimeframeOption,
  VenueId,
} from './types';

export const MARKET_CATEGORIES: readonly MarketCategory[] = [
  'Metals',
  'Forex',
  'Indices',
  'Energy',
  'Crypto',
];

export const VENUE_IDS: readonly VenueId[] = [
  'hyperliquid',
  'binance',
  'bybit',
  'okx',
  'coinbase',
  'kraken',
];

export const VENUE_LABELS: Record<VenueId, string> = {
  hyperliquid: 'Hyperliquid',
  binance: 'Binance',
  bybit: 'Bybit',
  okx: 'OKX',
  coinbase: 'Coinbase',
  kraken: 'Kraken',
};

const CRYPTO_VENUES = (base: string, options?: { coinbase?: boolean; kraken?: string }): MarketSymbol['venues'] => ({
  binance: `${base}USDT`,
  bybit: `${base}USDT`,
  okx: `${base}-USDT`,
  ...(options?.coinbase ? { coinbase: `${base}-USD` } : {}),
  ...(options?.kraken ? { kraken: options.kraken } : {}),
  hyperliquid: base,
});

const xyz = (coin: string): MarketSymbol['venues'] => ({ hyperliquid: `xyz:${coin}` });

export const MARKET_SYMBOLS: readonly MarketSymbol[] = [
  // Metals — Hyperliquid xyz builder-dex oracle perps (24/7).
  {
    id: 'XAUUSD', label: 'XAUUSD', name: 'Gold / US Dollar', category: 'Metals',
    coin: 'xyz:GOLD', dex: 'xyz', route: 'REF:XAUUSD', priceSource: 'oracle',
    venues: xyz('GOLD'), decimals: 2, minMove: 0.01,
  },
  {
    id: 'XAGUSD', label: 'XAGUSD', name: 'Silver / US Dollar', category: 'Metals',
    coin: 'xyz:SILVER', dex: 'xyz', route: 'REF:XAGUSD', priceSource: 'oracle',
    venues: xyz('SILVER'), decimals: 3, minMove: 0.001,
  },
  {
    id: 'XPTUSD', label: 'XPTUSD', name: 'Platinum / US Dollar', category: 'Metals',
    coin: 'xyz:PLATINUM', dex: 'xyz', route: 'REF:XPTUSD', priceSource: 'oracle',
    venues: xyz('PLATINUM'), decimals: 2, minMove: 0.01,
  },
  {
    id: 'COPPER', label: 'COPPER', name: 'Copper / US Dollar', category: 'Metals',
    coin: 'xyz:COPPER', dex: 'xyz', route: 'REF:COPPER', priceSource: 'oracle',
    venues: xyz('COPPER'), decimals: 3, minMove: 0.001,
  },

  // Forex — proxy perps on Hyperliquid xyz.
  {
    id: 'EURUSD', label: 'EURUSD', name: 'Euro / US Dollar', category: 'Forex',
    coin: 'xyz:EUR', dex: 'xyz', route: 'REF:EURUSD', priceSource: 'oracle',
    venues: xyz('EUR'), decimals: 5, minMove: 0.00001,
  },
  {
    id: 'GBPUSD', label: 'GBPUSD', name: 'British Pound / US Dollar', category: 'Forex',
    coin: 'xyz:GBP', dex: 'xyz', route: 'REF:GBPUSD', priceSource: 'oracle',
    venues: xyz('GBP'), decimals: 5, minMove: 0.00001,
  },
  {
    id: 'USDJPY', label: 'USDJPY', name: 'US Dollar / Japanese Yen', category: 'Forex',
    coin: 'xyz:JPY', dex: 'xyz', route: 'REF:USDJPY', priceSource: 'oracle',
    venues: xyz('JPY'), decimals: 3, minMove: 0.001,
  },
  {
    id: 'DXY', label: 'DXY', name: 'US Dollar Index', category: 'Forex',
    coin: 'xyz:DXY', dex: 'xyz', route: 'REF:DXY', priceSource: 'oracle',
    venues: xyz('DXY'), decimals: 3, minMove: 0.001,
  },

  // Indices, energy and metals.
  {
    id: 'NAS100', label: 'NAS100', name: 'US Tech 100 Index', category: 'Indices',
    coin: 'xyz:XYZ100', dex: 'xyz', route: 'REF:NAS100', priceSource: 'oracle',
    venues: xyz('XYZ100'), decimals: 1, minMove: 0.1,
  },
  {
    id: 'SP500', label: 'SP500', name: 'US S&P 500 Index', category: 'Indices',
    coin: 'xyz:SP500', dex: 'xyz', route: 'REF:SP500', priceSource: 'oracle',
    venues: xyz('SP500'), decimals: 1, minMove: 0.1,
  },
  {
    id: 'JP225', label: 'JP225', name: 'Japan 225 Index', category: 'Indices',
    coin: 'xyz:JP225', dex: 'xyz', route: 'REF:JP225', priceSource: 'oracle',
    venues: xyz('JP225'), decimals: 1, minMove: 0.1,
  },
  {
    id: 'USOIL', label: 'USOIL', name: 'WTI Crude Oil', category: 'Energy',
    coin: 'xyz:CL', dex: 'xyz', route: 'REF:USOIL', priceSource: 'oracle',
    venues: xyz('CL'), decimals: 2, minMove: 0.01,
  },
  {
    id: 'BRENT', label: 'BRENT', name: 'Brent Crude Oil', category: 'Energy',
    coin: 'xyz:BRENTOIL', dex: 'xyz', route: 'REF:BRENT', priceSource: 'oracle',
    venues: xyz('BRENTOIL'), decimals: 2, minMove: 0.01,
  },
  {
    id: 'NATGAS', label: 'NATGAS', name: 'Natural Gas', category: 'Energy',
    coin: 'xyz:NATGAS', dex: 'xyz', route: 'REF:NATGAS', priceSource: 'oracle',
    venues: xyz('NATGAS'), decimals: 3, minMove: 0.001,
  },

  // Crypto — direct public exchange APIs, routed with fallback venues.
  {
    id: 'BTCUSD', label: 'BTCUSD', name: 'Bitcoin / US Dollar', category: 'Crypto',
    coin: 'BTC', route: 'BINANCE:BTCUSDT', priceSource: 'exchange',
    venues: CRYPTO_VENUES('BTC', { coinbase: true, kraken: 'XBTUSD' }), decimals: 1, minMove: 0.1,
  },
  {
    id: 'ETHUSD', label: 'ETHUSD', name: 'Ethereum / US Dollar', category: 'Crypto',
    coin: 'ETH', route: 'BINANCE:ETHUSDT', priceSource: 'exchange',
    venues: CRYPTO_VENUES('ETH', { coinbase: true, kraken: 'ETHUSD' }), decimals: 2, minMove: 0.01,
  },
  {
    id: 'SOLUSD', label: 'SOLUSD', name: 'Solana / US Dollar', category: 'Crypto',
    coin: 'SOL', route: 'BINANCE:SOLUSDT', priceSource: 'exchange',
    venues: CRYPTO_VENUES('SOL', { coinbase: true, kraken: 'SOLUSD' }), decimals: 2, minMove: 0.01,
  },
  {
    id: 'XRPUSD', label: 'XRPUSD', name: 'XRP / US Dollar', category: 'Crypto',
    coin: 'XRP', route: 'BINANCE:XRPUSDT', priceSource: 'exchange',
    venues: CRYPTO_VENUES('XRP', { coinbase: true, kraken: 'XRPUSD' }), decimals: 4, minMove: 0.0001,
  },
  {
    id: 'DOGEUSD', label: 'DOGEUSD', name: 'Dogecoin / US Dollar', category: 'Crypto',
    coin: 'DOGE', route: 'BINANCE:DOGEUSDT', priceSource: 'exchange',
    venues: CRYPTO_VENUES('DOGE', { coinbase: true, kraken: 'XDGUSD' }), decimals: 5, minMove: 0.00001,
  },
  {
    id: 'ADAUSD', label: 'ADAUSD', name: 'Cardano / US Dollar', category: 'Crypto',
    coin: 'ADA', route: 'BINANCE:ADAUSDT', priceSource: 'exchange',
    venues: CRYPTO_VENUES('ADA', { coinbase: true, kraken: 'ADAUSD' }), decimals: 4, minMove: 0.0001,
  },
  {
    id: 'BNBUSD', label: 'BNBUSD', name: 'BNB / US Dollar', category: 'Crypto',
    coin: 'BNB', route: 'BINANCE:BNBUSDT', priceSource: 'exchange',
    venues: CRYPTO_VENUES('BNB'), decimals: 2, minMove: 0.01,
  },
];

export const DEFAULT_SYMBOL_ID = 'XAUUSD';
export const DEFAULT_TIMEFRAME: ChartTimeframe = '15m';

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

export const TIMEFRAME_OPTIONS: readonly TimeframeOption[] = [
  { id: '1m', label: '1m', description: '1 minute', ms: MINUTE, initialSpanMs: 12 * HOUR, pageSpanMs: 12 * HOUR },
  { id: '5m', label: '5m', description: '5 minutes', ms: 5 * MINUTE, initialSpanMs: 3 * DAY, pageSpanMs: 3 * DAY },
  { id: '15m', label: '15m', description: '15 minutes', ms: 15 * MINUTE, initialSpanMs: 10 * DAY, pageSpanMs: 10 * DAY },
  { id: '1h', label: '1h', description: '1 hour', ms: HOUR, initialSpanMs: 35 * DAY, pageSpanMs: 35 * DAY },
  { id: '4h', label: '4h', description: '4 hours', ms: 4 * HOUR, initialSpanMs: 120 * DAY, pageSpanMs: 120 * DAY },
  { id: '1d', label: '1D', description: '1 day', ms: DAY, initialSpanMs: 365 * DAY, pageSpanMs: 365 * DAY },
];

export interface RangePreset {
  id: string;
  label: string;
  /** Span in ms, or null for “All”. */
  spanMs: number | null;
  /** Timeframe used when the current timeframe would need too many bars. */
  suggestedTf: ChartTimeframe;
}

export const RANGE_PRESETS: readonly RangePreset[] = [
  { id: '1D', label: '1D', spanMs: DAY, suggestedTf: '5m' },
  { id: '5D', label: '5D', spanMs: 5 * DAY, suggestedTf: '15m' },
  { id: '1M', label: '1M', spanMs: 30 * DAY, suggestedTf: '1h' },
  { id: '3M', label: '3M', spanMs: 90 * DAY, suggestedTf: '4h' },
  { id: '6M', label: '6M', spanMs: 182 * DAY, suggestedTf: '4h' },
  { id: 'YTD', label: 'YTD', spanMs: null, suggestedTf: '1d' },
  { id: '1Y', label: '1Y', spanMs: 365 * DAY, suggestedTf: '1d' },
  { id: '5Y', label: '5Y', spanMs: 5 * 365 * DAY, suggestedTf: '1d' },
  { id: 'ALL', label: 'All', spanMs: null, suggestedTf: '1d' },
];

/** Resolve a range preset to milliseconds. YTD is computed from January 1 UTC. */
export function getRangeSpanMs(preset: RangePreset, now = Date.now()): number | null {
  if (preset.id === 'YTD') {
    const startOfYear = Date.UTC(new Date(now).getUTCFullYear(), 0, 1);
    return Math.max(DAY, now - startOfYear);
  }
  return preset.spanMs;
}

function normalizeSymbolInput(input?: string | null): string {
  return (input ?? '').trim();
}

function findSymbolByExactToken(token: string): MarketSymbol | undefined {
  const upper = token.toUpperCase();
  return MARKET_SYMBOLS.find(
    (s) =>
      s.id.toUpperCase() === upper ||
      s.label.toUpperCase() === upper ||
      s.coin.toUpperCase() === upper ||
      s.route.toUpperCase() === upper
  );
}

export function getMarketSymbol(id?: string | null): MarketSymbol {
  if (!id) return MARKET_SYMBOLS[0];
  const raw = normalizeSymbolInput(id);
  if (!raw) return MARKET_SYMBOLS[0];

  const direct = findSymbolByExactToken(raw);
  if (direct) return direct;

  const colonIndex = raw.indexOf(':');
  let venueHint: VenueId | null = null;
  let body = raw;
  if (colonIndex > 0) {
    const prefix = raw.slice(0, colonIndex).toUpperCase();
    body = raw.slice(colonIndex + 1);
    if (prefix === 'REF' || prefix === 'PRAVEX' || prefix === 'XYZ') {
      venueHint = 'hyperliquid';
    } else {
      const matchedVenue = VENUE_IDS.find((v) => v.toUpperCase() === prefix);
      if (matchedVenue) venueHint = matchedVenue;
    }
  }

  const upperBody = body.toUpperCase();
  const candidates = MARKET_SYMBOLS.filter((s) => {
    if (venueHint && !s.venues[venueHint]) return false;
    if (s.id.toUpperCase() === upperBody || s.label.toUpperCase() === upperBody) return true;
    if (s.coin.toUpperCase() === upperBody || s.coin.toUpperCase() === raw.toUpperCase()) return true;
    return VENUE_IDS.some((venue) => s.venues[venue]?.toUpperCase() === upperBody);
  });
  if (candidates.length > 0) {
    // Prefer an exact venue-symbol match when the caller supplied an exchange prefix.
    if (venueHint) {
      const exactVenue = candidates.find(
        (s) => s.venues[venueHint as VenueId]?.toUpperCase() === upperBody
      );
      if (exactVenue) return exactVenue;
    }
    return candidates[0];
  }

  return MARKET_SYMBOLS[0];
}

/** All venues a symbol can be routed to, in fallback order. */
export function getVenueOrder(symbol: MarketSymbol): VenueId[] {
  const order: VenueId[] = ['binance', 'bybit', 'okx', 'coinbase', 'kraken', 'hyperliquid'];
  return order.filter((venue) => Boolean(symbol.venues[venue]));
}

export function getTimeframeOption(tf?: string | null): TimeframeOption {
  const fallback = TIMEFRAME_OPTIONS.find((t) => t.id === DEFAULT_TIMEFRAME)!;
  if (!tf) return fallback;
  const normalized = tf.trim().toLowerCase();
  const exact = TIMEFRAME_OPTIONS.find((t) => t.id.toLowerCase() === normalized);
  if (exact) return exact;

  // Numeric minutes auto-convert to m/h, mirroring chart URLs like ?i=60.
  if (/^\d+$/.test(normalized)) {
    const minutes = Number(normalized);
    const byMinutes: Record<number, ChartTimeframe> = {
      1: '1m',
      5: '5m',
      15: '15m',
      30: '15m',
      60: '1h',
      240: '4h',
      1440: '1d',
      10080: '1d',
    };
    const mapped = byMinutes[minutes];
    if (mapped) return TIMEFRAME_OPTIONS.find((t) => t.id === mapped)!;
  }

  return fallback;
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

export function formatSignedPrice(value: number, decimals = 2): string {
  if (!Number.isFinite(value)) return '—';
  const sign = value > 0 ? '+' : value < 0 ? '-' : '';
  return `${sign}${formatChartPrice(Math.abs(value), decimals)}`;
}

export function formatPercent(value: number | null | undefined, digits = 2): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  const sign = value > 0 ? '+' : '';
  return `${sign}${value.toFixed(digits)}%`;
}
