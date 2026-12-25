import {
  PriceScaleMode as LwcPriceScaleMode,
  type IChartApi,
  type ISeriesApi,
  type Time,
} from 'lightweight-charts';
import { calculateHeikinAshi } from '../../chart/indicators';
import type { ChartPalette } from '../../chart/palette';
import type {
  ChartType,
  LinePoint,
  OhlcCandle,
  PriceScaleMode,
  StreamStatus,
} from '../../chart/types';

export type MainSeriesApi =
  | ISeriesApi<'Candlestick'>
  | ISeriesApi<'Bar'>
  | ISeriesApi<'Line'>
  | ISeriesApi<'Area'>;

export interface SubSeriesApi {
  lines: Record<string, ISeriesApi<'Line'>>;
  histogram?: ISeriesApi<'Histogram'>;
}

export interface LogicalRangeLike {
  from: number;
  to: number;
}

export interface CrosshairSync {
  time: number;
  source: string;
}

export interface RangeSync {
  range: LogicalRangeLike;
  source: string;
  timeframe: string;
}

export interface PaneRangeRequest {
  id: number;
  key: string;
  spanMs: number | null;
  /** Force exiting replay before applying this range (footer presets). */
  exitReplay?: boolean;
}

export interface PaneRuntimeState {
  venue: string | null;
  streamStatus: StreamStatus;
  loading: boolean;
  loadingOlder: boolean;
  error: string | null;
  barCount: number;
  visibleBarCount: number;
  lastCandle: OhlcCandle | null;
  replayActive: boolean;
  replayIndex: number;
  replayTotal: number;
  replayPlaying: boolean;
}

export function toLwcPriceScaleMode(mode: PriceScaleMode): LwcPriceScaleMode {
  if (mode === 'log') return LwcPriceScaleMode.Logarithmic;
  if (mode === 'percent') return LwcPriceScaleMode.Percentage;
  return LwcPriceScaleMode.Normal;
}

/** Push OHLC / line / area / Heikin Ashi data into whichever main series is mounted. */
export function setMainSeriesData(
  series: MainSeriesApi,
  chartType: ChartType,
  candles: readonly OhlcCandle[]
): void {
  if (chartType === 'line' || chartType === 'area') {
    const data = candles.map((candle) => ({ time: candle.time as Time, value: candle.close }));
    if (chartType === 'line') (series as ISeriesApi<'Line'>).setData(data);
    else (series as ISeriesApi<'Area'>).setData(data);
    return;
  }

  const source = chartType === 'heikinAshi' ? calculateHeikinAshi(candles) : candles;
  const data = source.map((candle) => ({
    time: candle.time as Time,
    open: candle.open,
    high: candle.high,
    low: candle.low,
    close: candle.close,
  }));

  if (chartType === 'bars') (series as ISeriesApi<'Bar'>).setData(data);
  else (series as ISeriesApi<'Candlestick'>).setData(data);
}

/**
 * Apply a span to the visible time range, clamping to the loaded history so the
 * chart never ends up showing a blank left half.
 */
export function applySpanToChart(
  chart: IChartApi,
  spanMs: number | null,
  candles: readonly OhlcCandle[]
): void {
  if (candles.length === 0) return;
  const timeScale = chart.timeScale();
  if (spanMs === null) {
    timeScale.fitContent();
    return;
  }

  const firstSec = Number(candles[0].time);
  const lastSec = Number(candles[candles.length - 1].time);
  const spanSec = Math.max(1, Math.floor(spanMs / 1000));

  if (lastSec - firstSec <= spanSec) {
    timeScale.setVisibleLogicalRange({ from: 0, to: candles.length + 4 });
    return;
  }

  timeScale.setVisibleRange({
    from: (lastSec - spanSec) as Time,
    to: lastSec as Time,
  });
}

export function rangeToTimeframeMs(timeframe: string): number {
  switch (timeframe) {
    case '1m':
      return 60_000;
    case '5m':
      return 5 * 60_000;
    case '15m':
      return 15 * 60_000;
    case '1h':
      return 60 * 60_000;
    case '4h':
      return 4 * 60 * 60_000;
    case '1d':
    default:
      return 24 * 60 * 60_000;
  }
}

export function findValueAt(points: readonly LinePoint[] | undefined, time: number): number | null {
  if (!points || points.length === 0) return null;
  let low = 0;
  let high = points.length - 1;
  let found = -1;
  while (low <= high) {
    const mid = (low + high) >> 1;
    if (Number(points[mid].time) <= time) {
      found = mid;
      low = mid + 1;
    } else {
      high = mid - 1;
    }
  }
  return found >= 0 ? points[found].value : null;
}

export function getStreamStatusMeta(status: StreamStatus): { label: string; color: string } {
  switch (status) {
    case 'live':
      return { label: 'Live', color: 'var(--profit, #10b981)' };
    case 'connecting':
      return { label: 'Connecting', color: 'var(--caution, #f59e0b)' };
    case 'reconnecting':
      return { label: 'Reconnecting', color: 'var(--caution, #f59e0b)' };
    case 'offline':
    default:
      return { label: 'Delayed', color: 'var(--text-muted, #71717a)' };
  }
}

export function rangeEquals(a: LogicalRangeLike | null | undefined, b: LogicalRangeLike | null | undefined): boolean {
  if (!a || !b) return a === b;
  return Math.abs(a.from - b.from) < 0.001 && Math.abs(a.to - b.to) < 0.001;
}

export function copyRange(range: { from: number; to: number }): LogicalRangeLike {
  return { from: range.from, to: range.to };
}

export function statusMetaFromPalette(
  status: StreamStatus,
  palette: ChartPalette
): { label: string; color: string } {
  switch (status) {
    case 'live':
      return { label: 'Live', color: palette.up };
    case 'connecting':
      return { label: 'Connecting', color: '#f59e0b' };
    case 'reconnecting':
      return { label: 'Reconnecting', color: '#f59e0b' };
    case 'offline':
    default:
      return { label: 'Delayed', color: palette.textMuted };
  }
}
