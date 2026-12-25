/**
 * Backwards-compatible facade for the charting market-data layer.
 * The implementation lives under src/chart/* (venues, router, indicators, storage).
 */
export { MARKET_DATA_HTTP_URL, MARKET_DATA_WS_URL } from '../chart/constants';

export type {
  BollingerBandsResult,
  ChartTimeframe,
  LinePoint,
  MarketCategory,
  MarketSymbol,
  OhlcCandle,
  StreamStatus,
  TickerQuote,
  TimeframeOption,
  VenueId,
} from '../chart/types';

export {
  DEFAULT_SYMBOL_ID,
  DEFAULT_TIMEFRAME,
  formatChartPrice,
  formatCompactVolume,
  getMarketSymbol,
  getRangeSpanMs,
  getTimeframeOption,
  MARKET_CATEGORIES,
  MARKET_SYMBOLS,
  RANGE_PRESETS,
  TIMEFRAME_OPTIONS,
  VENUE_IDS,
  VENUE_LABELS,
} from '../chart/symbols';

export { mergeCandles, normalizeHyperliquidCandle } from '../chart/candles';

export {
  calculateBollingerBands,
  calculateEMA,
  calculateSMA,
  createDefaultIndicators,
} from '../chart/indicators';

export {
  fetchCandles,
  fetchCandlesWithMeta,
  fetchWatchlistQuotes,
  subscribeLiveCandle,
  subscribeLiveCandles,
} from '../chart/marketService';

export type { CandlesResult, FetchCandlesOptions } from '../chart/marketService';
export type { RangePreset } from '../chart/symbols';
