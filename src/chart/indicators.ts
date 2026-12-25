import type { UTCTimestamp } from 'lightweight-charts';
import type {
  BollingerBandsResult,
  HistogramPoint,
  IndicatorComputation,
  IndicatorId,
  IndicatorMeta,
  IndicatorsState,
  LinePoint,
  OhlcCandle,
  PaneIndicatorId,
} from './types';

export const INDICATOR_CATALOG: readonly IndicatorMeta[] = [
  {
    id: 'volume',
    name: 'Volume',
    shortName: 'Vol',
    pane: 'main',
    description: 'Per-bar traded volume, coloured by candle direction.',
    params: [],
    defaultParams: {},
  },
  {
    id: 'ema20',
    name: 'EMA 20',
    shortName: 'EMA 20',
    pane: 'overlay',
    description: 'Fast exponential moving average of the close.',
    params: [{ key: 'period', label: 'Period', min: 1, max: 400, step: 1 }],
    defaultParams: { period: 20 },
  },
  {
    id: 'ema50',
    name: 'EMA 50',
    shortName: 'EMA 50',
    pane: 'overlay',
    description: 'Slow exponential moving average of the close.',
    params: [{ key: 'period', label: 'Period', min: 1, max: 400, step: 1 }],
    defaultParams: { period: 50 },
  },
  {
    id: 'sma200',
    name: 'SMA 200',
    shortName: 'SMA 200',
    pane: 'overlay',
    description: 'Long-term simple moving average of the close.',
    params: [{ key: 'period', label: 'Period', min: 1, max: 500, step: 1 }],
    defaultParams: { period: 200 },
  },
  {
    id: 'bb',
    name: 'Bollinger Bands',
    shortName: 'BB',
    pane: 'overlay',
    description: 'Moving average with standard-deviation volatility bands.',
    params: [
      { key: 'period', label: 'Period', min: 2, max: 200, step: 1 },
      { key: 'stdDev', label: 'Std dev', min: 0.5, max: 5, step: 0.1 },
    ],
    defaultParams: { period: 20, stdDev: 2 },
  },
  {
    id: 'vwap',
    name: 'VWAP',
    shortName: 'VWAP',
    pane: 'overlay',
    description: 'Volume-weighted average price, reset each UTC day.',
    params: [],
    defaultParams: {},
  },
  {
    id: 'rsi',
    name: 'RSI',
    shortName: 'RSI',
    pane: 'sub',
    description: 'Relative Strength Index with 70/30 guide levels.',
    params: [{ key: 'period', label: 'Period', min: 2, max: 100, step: 1 }],
    defaultParams: { period: 14 },
  },
  {
    id: 'macd',
    name: 'MACD',
    shortName: 'MACD',
    pane: 'sub',
    description: 'Moving Average Convergence Divergence with signal line and histogram.',
    params: [
      { key: 'fast', label: 'Fast', min: 1, max: 100, step: 1 },
      { key: 'slow', label: 'Slow', min: 2, max: 200, step: 1 },
      { key: 'signal', label: 'Signal', min: 1, max: 100, step: 1 },
    ],
    defaultParams: { fast: 12, slow: 26, signal: 9 },
  },
  {
    id: 'atr',
    name: 'ATR',
    shortName: 'ATR',
    pane: 'sub',
    description: 'Average True Range volatility gauge (Wilder smoothing).',
    params: [{ key: 'period', label: 'Period', min: 2, max: 100, step: 1 }],
    defaultParams: { period: 14 },
  },
  {
    id: 'stoch',
    name: 'Stochastic',
    shortName: 'Stoch',
    pane: 'sub',
    description: 'Stochastic oscillator with smoothed %K and %D lines.',
    params: [
      { key: 'k', label: '%K period', min: 2, max: 100, step: 1 },
      { key: 'smooth', label: '%K smoothing', min: 1, max: 20, step: 1 },
      { key: 'd', label: '%D period', min: 1, max: 20, step: 1 },
    ],
    defaultParams: { k: 14, smooth: 3, d: 3 },
  },
];

export const INDICATOR_MAP: Record<IndicatorId, IndicatorMeta> = INDICATOR_CATALOG.reduce(
  (acc, meta) => {
    acc[meta.id] = meta;
    return acc;
  },
  {} as Record<IndicatorId, IndicatorMeta>
);

export const OVERLAY_INDICATOR_IDS = ['ema20', 'ema50', 'sma200', 'bb', 'vwap'] as const;
export const PANE_INDICATOR_IDS: readonly PaneIndicatorId[] = ['rsi', 'macd', 'atr', 'stoch'];

export function createDefaultIndicators(): IndicatorsState {
  const result = {} as IndicatorsState;
  for (const meta of INDICATOR_CATALOG) {
    result[meta.id] = {
      enabled: meta.id === 'volume' || meta.id === 'ema20' || meta.id === 'ema50',
      params: { ...meta.defaultParams },
    };
  }
  return result;
}

export function cloneIndicators(state: IndicatorsState): IndicatorsState {
  const result = {} as IndicatorsState;
  for (const meta of INDICATOR_CATALOG) {
    const current = state[meta.id];
    result[meta.id] = {
      enabled: current?.enabled ?? false,
      params: { ...meta.defaultParams, ...(current?.params ?? {}) },
    };
  }
  return result;
}

function safePeriod(value: unknown, fallback: number, max = 500): number {
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) return fallback;
  return Math.max(1, Math.min(max, Math.round(numeric)));
}

function safeNumber(value: unknown, fallback: number, min: number, max: number): number {
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) return fallback;
  return Math.max(min, Math.min(max, numeric));
}

export function calculateSMA(candles: readonly OhlcCandle[], period: number): LinePoint[] {
  if (period <= 0 || candles.length < period) return [];
  const out: LinePoint[] = [];
  let sum = 0;
  for (let i = 0; i < candles.length; i++) {
    sum += candles[i].close;
    if (i >= period) sum -= candles[i - period].close;
    if (i >= period - 1) out.push({ time: candles[i].time, value: sum / period });
  }
  return out;
}

export function calculateEMA(candles: readonly OhlcCandle[], period: number): LinePoint[] {
  if (period <= 0 || candles.length < period) return [];
  const out: LinePoint[] = [];
  const multiplier = 2 / (period + 1);
  let sum = 0;
  for (let i = 0; i < period; i++) sum += candles[i].close;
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
    for (let j = i - period + 1; j <= i; j++) sum += candles[j].close;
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

export function calculateRSI(candles: readonly OhlcCandle[], period = 14): LinePoint[] {
  if (period < 1 || candles.length <= period) return [];
  let gainSum = 0;
  let lossSum = 0;
  for (let i = 1; i <= period; i++) {
    const change = candles[i].close - candles[i - 1].close;
    if (change >= 0) gainSum += change;
    else lossSum -= change;
  }
  let avgGain = gainSum / period;
  let avgLoss = lossSum / period;
  const out: LinePoint[] = [];
  const pushValue = (index: number) => {
    const value =
      avgLoss === 0 ? (avgGain === 0 ? 50 : 100) : 100 - 100 / (1 + avgGain / avgLoss);
    out.push({ time: candles[index].time, value });
  };
  pushValue(period);
  for (let i = period + 1; i < candles.length; i++) {
    const change = candles[i].close - candles[i - 1].close;
    const gain = change > 0 ? change : 0;
    const loss = change < 0 ? -change : 0;
    avgGain = (avgGain * (period - 1) + gain) / period;
    avgLoss = (avgLoss * (period - 1) + loss) / period;
    pushValue(i);
  }
  return out;
}

function emaSeries(values: readonly number[], period: number): Array<number | null> {
  const out: Array<number | null> = new Array(values.length).fill(null);
  if (period < 1 || values.length < period) return out;
  let sum = 0;
  for (let i = 0; i < period; i++) sum += values[i];
  let ema = sum / period;
  out[period - 1] = ema;
  const multiplier = 2 / (period + 1);
  for (let i = period; i < values.length; i++) {
    ema = (values[i] - ema) * multiplier + ema;
    out[i] = ema;
  }
  return out;
}

export interface MacdResult {
  macd: LinePoint[];
  signal: LinePoint[];
  histogram: HistogramPoint[];
}

export function calculateMACD(
  candles: readonly OhlcCandle[],
  fastPeriod = 12,
  slowPeriod = 26,
  signalPeriod = 9
): MacdResult {
  const fast = safePeriod(fastPeriod, 12, 200);
  const slow = safePeriod(slowPeriod, 26, 300);
  const signal = safePeriod(signalPeriod, 9, 100);
  if (candles.length < Math.max(fast, slow) + signal - 1) {
    return { macd: [], signal: [], histogram: [] };
  }

  const closes = candles.map((c) => c.close);
  const fastEma = emaSeries(closes, fast);
  const slowEma = emaSeries(closes, slow);

  const start = Math.max(fast, slow) - 1;
  const compactMacd: number[] = [];
  const compactTimes: UTCTimestamp[] = [];
  for (let i = start; i < closes.length; i++) {
    const f = fastEma[i];
    const s = slowEma[i];
    if (f !== null && s !== null) {
      compactMacd.push(f - s);
      compactTimes.push(candles[i].time);
    }
  }

  const signalValues = emaSeries(compactMacd, signal);
  const macd: LinePoint[] = [];
  const signalLine: LinePoint[] = [];
  const histogram: HistogramPoint[] = [];
  for (let j = 0; j < compactMacd.length; j++) {
    const sig = signalValues[j];
    if (sig === null) continue;
    const time = compactTimes[j];
    macd.push({ time, value: compactMacd[j] });
    signalLine.push({ time, value: sig });
    histogram.push({ time, value: compactMacd[j] - sig });
  }
  return { macd, signal: signalLine, histogram };
}

export function calculateVWAP(candles: readonly OhlcCandle[]): LinePoint[] {
  const out: LinePoint[] = [];
  let currentDay = -1;
  let cumulativePV = 0;
  let cumulativeVolume = 0;

  for (const candle of candles) {
    const day = Math.floor(candle.time / 86_400);
    if (day !== currentDay) {
      currentDay = day;
      cumulativePV = 0;
      cumulativeVolume = 0;
    }
    const typical = (candle.high + candle.low + candle.close) / 3;
    if (candle.volume > 0) {
      cumulativePV += typical * candle.volume;
      cumulativeVolume += candle.volume;
    }
    out.push({
      time: candle.time,
      value: cumulativeVolume > 0 ? cumulativePV / cumulativeVolume : typical,
    });
  }
  return out;
}

export function calculateATR(candles: readonly OhlcCandle[], period = 14): LinePoint[] {
  if (period < 1 || candles.length <= period) return [];
  const trueRanges: number[] = [candles[0].high - candles[0].low];
  for (let i = 1; i < candles.length; i++) {
    const prevClose = candles[i - 1].close;
    const tr = Math.max(
      candles[i].high - candles[i].low,
      Math.abs(candles[i].high - prevClose),
      Math.abs(candles[i].low - prevClose)
    );
    trueRanges.push(tr);
  }

  let sum = 0;
  for (let i = 1; i <= period; i++) sum += trueRanges[i];
  let atr = sum / period;
  const out: LinePoint[] = [{ time: candles[period].time, value: atr }];
  for (let i = period + 1; i < candles.length; i++) {
    atr = (atr * (period - 1) + trueRanges[i]) / period;
    out.push({ time: candles[i].time, value: atr });
  }
  return out;
}

function smaPoints(points: readonly LinePoint[], period: number): LinePoint[] {
  if (period <= 1) return [...points];
  if (points.length < period) return [];
  const out: LinePoint[] = [];
  let sum = 0;
  for (let i = 0; i < points.length; i++) {
    sum += points[i].value;
    if (i >= period) sum -= points[i - period].value;
    if (i >= period - 1) out.push({ time: points[i].time, value: sum / period });
  }
  return out;
}

export function calculateStochastic(
  candles: readonly OhlcCandle[],
  kPeriod = 14,
  smoothPeriod = 3,
  dPeriod = 3
): { k: LinePoint[]; d: LinePoint[] } {
  const k = safePeriod(kPeriod, 14, 200);
  const smooth = safePeriod(smoothPeriod, 3, 50);
  const d = safePeriod(dPeriod, 3, 50);
  if (candles.length < k) return { k: [], d: [] };

  const rawK: LinePoint[] = [];
  for (let i = k - 1; i < candles.length; i++) {
    let highest = -Infinity;
    let lowest = Infinity;
    for (let j = i - k + 1; j <= i; j++) {
      if (candles[j].high > highest) highest = candles[j].high;
      if (candles[j].low < lowest) lowest = candles[j].low;
    }
    const range = highest - lowest;
    const value = range > 0 ? ((candles[i].close - lowest) / range) * 100 : 50;
    rawK.push({ time: candles[i].time, value });
  }

  const kLine = smooth > 1 ? smaPoints(rawK, smooth) : rawK;
  const dLine = smaPoints(kLine, d);
  return { k: kLine, d: dLine };
}

/** Convert candles into Heikin Ashi candles. */
export function calculateHeikinAshi(candles: readonly OhlcCandle[]): OhlcCandle[] {
  const out: OhlcCandle[] = [];
  let prevOpen = 0;
  let prevClose = 0;
  for (let i = 0; i < candles.length; i++) {
    const c = candles[i];
    const haClose = (c.open + c.high + c.low + c.close) / 4;
    const haOpen = i === 0 ? (c.open + c.close) / 2 : (prevOpen + prevClose) / 2;
    out.push({
      time: c.time,
      open: haOpen,
      high: Math.max(c.high, haOpen, haClose),
      low: Math.min(c.low, haOpen, haClose),
      close: haClose,
      volume: c.volume,
    });
    prevOpen = haOpen;
    prevClose = haClose;
  }
  return out;
}

export const EMPTY_INDICATOR_COMPUTATION: IndicatorComputation = { overlays: {}, panes: {} };

/** Compute every enabled indicator. Pure — safe to run in the worker or in tests. */
export function computeIndicators(
  candles: readonly OhlcCandle[],
  configs: IndicatorsState
): IndicatorComputation {
  const output: IndicatorComputation = { overlays: {}, panes: {} };
  if (candles.length === 0) return output;

  const { ema20, ema50, sma200, bb, vwap, rsi, macd, atr, stoch } = configs;

  if (ema20?.enabled) {
    output.overlays.ema20 = calculateEMA(candles, safePeriod(ema20.params.period, 20, 400));
  }
  if (ema50?.enabled) {
    output.overlays.ema50 = calculateEMA(candles, safePeriod(ema50.params.period, 50, 400));
  }
  if (sma200?.enabled) {
    output.overlays.sma200 = calculateSMA(candles, safePeriod(sma200.params.period, 200, 500));
  }
  if (bb?.enabled) {
    const period = safePeriod(bb.params.period, 20, 200);
    const bands = calculateBollingerBands(
      candles,
      Math.max(2, period),
      safeNumber(bb.params.stdDev, 2, 0.25, 10)
    );
    output.overlays.bbUpper = bands.upper;
    output.overlays.bbMiddle = bands.middle;
    output.overlays.bbLower = bands.lower;
  }
  if (vwap?.enabled) {
    output.overlays.vwap = calculateVWAP(candles);
  }

  const panes: Partial<Record<PaneIndicatorId, IndicatorComputation['panes'][PaneIndicatorId]>> = {};
  if (rsi?.enabled) {
    panes.rsi = {
      lines: [{ key: 'rsi', data: calculateRSI(candles, safePeriod(rsi.params.period, 14, 100)) }],
    };
  }
  if (macd?.enabled) {
    const result = calculateMACD(
      candles,
      safePeriod(macd.params.fast, 12, 100),
      safePeriod(macd.params.slow, 26, 200),
      safePeriod(macd.params.signal, 9, 100)
    );
    panes.macd = {
      lines: [
        { key: 'macd', data: result.macd },
        { key: 'signal', data: result.signal },
      ],
      histogram: { key: 'histogram', data: result.histogram },
    };
  }
  if (atr?.enabled) {
    panes.atr = {
      lines: [{ key: 'atr', data: calculateATR(candles, safePeriod(atr.params.period, 14, 100)) }],
    };
  }
  if (stoch?.enabled) {
    const result = calculateStochastic(
      candles,
      safePeriod(stoch.params.k, 14, 100),
      safePeriod(stoch.params.smooth, 3, 20),
      safePeriod(stoch.params.d, 3, 20)
    );
    panes.stoch = {
      lines: [
        { key: 'k', data: result.k },
        { key: 'd', data: result.d },
      ],
    };
  }
  output.panes = panes;
  return output;
}

export interface IndicatorWorkerRequest {
  id: number;
  candles: OhlcCandle[];
  configs: IndicatorsState;
}

export interface IndicatorWorkerResponse {
  id: number;
  output: IndicatorComputation;
}
