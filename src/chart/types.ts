import type { UTCTimestamp } from 'lightweight-charts';

export type MarketCategory = 'Metals' | 'Forex' | 'Indices' | 'Energy' | 'Crypto';

export type ChartTimeframe = '1m' | '5m' | '15m' | '1h' | '4h' | '1d';

export type VenueId = 'hyperliquid' | 'binance' | 'bybit' | 'okx' | 'coinbase' | 'kraken';

export type ChartType = 'candles' | 'heikinAshi' | 'bars' | 'line' | 'area';

export type ChartLayout = '1' | '2v' | '2h' | '4';

export type PriceScaleMode = 'normal' | 'log' | 'percent';

export type TimezoneId =
  | 'UTC'
  | 'America/New_York'
  | 'Europe/London'
  | 'Asia/Tokyo'
  | 'Asia/Dubai'
  | 'Asia/Singapore';

export type RightPanelTab = 'watchlist' | 'alerts' | 'details' | 'notes';

export type StreamStatus = 'connecting' | 'live' | 'reconnecting' | 'offline';

export interface MarketSymbol {
  id: string;
  label: string;
  name: string;
  category: MarketCategory;
  /** Hyperliquid coin identifier (also the quote-map key for REF symbols). */
  coin: string;
  /** Hyperliquid builder dex, when the coin is not on the default dex. */
  dex?: 'xyz';
  /** Canonical, human-readable route shown in the UI, e.g. REF:XAUUSD. */
  route: string;
  /** Where the reference price originates. */
  priceSource: 'oracle' | 'exchange';
  /** Venue-specific instruments used by the multi-venue router. */
  venues: Partial<Record<VenueId, string>>;
  decimals: number;
  minMove: number;
}

export interface TimeframeOption {
  id: ChartTimeframe;
  label: string;
  description: string;
  ms: number;
  /** Initial history span requested on load (ms). */
  initialSpanMs: number;
  /** Chunk span when lazily loading older candles on left scroll (ms). */
  pageSpanMs: number;
}

export interface OhlcCandle {
  /** Candle open time in Unix seconds for lightweight-charts. */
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

export interface LinePoint {
  time: UTCTimestamp;
  value: number;
}

export interface HistogramPoint {
  time: UTCTimestamp;
  value: number;
}

export interface BollingerBandsResult {
  upper: LinePoint[];
  middle: LinePoint[];
  lower: LinePoint[];
}

export type IndicatorId =
  | 'volume'
  | 'ema20'
  | 'ema50'
  | 'sma200'
  | 'bb'
  | 'vwap'
  | 'rsi'
  | 'macd'
  | 'atr'
  | 'stoch';

export type OverlayIndicatorId = 'ema20' | 'ema50' | 'sma200' | 'bb' | 'vwap';
export type PaneIndicatorId = 'rsi' | 'macd' | 'atr' | 'stoch';

export interface IndicatorSetting {
  enabled: boolean;
  params: Record<string, number>;
}

export type IndicatorsState = Record<IndicatorId, IndicatorSetting>;

export interface IndicatorParamDef {
  key: string;
  label: string;
  min: number;
  max: number;
  step: number;
}

export interface IndicatorMeta {
  id: IndicatorId;
  name: string;
  shortName: string;
  pane: 'main' | 'overlay' | 'sub';
  description: string;
  params: IndicatorParamDef[];
  defaultParams: Record<string, number>;
}

export interface IndicatorPaneResult {
  lines: Array<{ key: string; data: LinePoint[] }>;
  histogram?: { key: string; data: HistogramPoint[] };
}

export interface IndicatorComputation {
  overlays: Record<string, LinePoint[]>;
  panes: Partial<Record<PaneIndicatorId, IndicatorPaneResult>>;
}

export interface ChartSettings {
  priceScaleMode: PriceScaleMode;
  showGrid: boolean;
  showWatermark: boolean;
  lastPriceLine: boolean;
  timezone: TimezoneId;
}

export interface ChartPaneConfig {
  id: string;
  symbolId: string;
  timeframe: ChartTimeframe;
  chartType: ChartType;
  compareSymbolId: string | null;
}

export interface PriceAlert {
  id: string;
  symbolId: string;
  price: number;
  direction: 'above' | 'below';
  note: string;
  createdAt: number;
  triggeredAt: number | null;
}

export type DrawingKind =
  | 'trendline'
  | 'ray'
  | 'hline'
  | 'vline'
  | 'fib'
  | 'rect'
  | 'text'
  | 'brush'
  | 'measure'
  | 'position';

export type DrawingTool = 'cursor' | DrawingKind;

export interface DrawingAnchor {
  /** Unix seconds (aligned to a candle). */
  time: number;
  price: number;
}

export interface Drawing {
  id: string;
  kind: DrawingKind;
  points: DrawingAnchor[];
  color: string;
  text?: string;
  lineWidth?: number;
  createdAt: number;
}
