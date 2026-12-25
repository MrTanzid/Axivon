import { describe, expect, it } from 'vitest';
import type { UTCTimestamp } from 'lightweight-charts';
import {
  calculateATR,
  calculateHeikinAshi,
  calculateMACD,
  calculateRSI,
  calculateStochastic,
  calculateVWAP,
  computeIndicators,
  createDefaultIndicators,
} from '../src/chart/indicators';
import type { IndicatorsState, OhlcCandle } from '../src/chart/types';

function makeSeries(closes: number[], start = 1_700_000_000, step = 900): OhlcCandle[] {
  return closes.map((close, index) => {
    const open = index === 0 ? close : closes[index - 1];
    return {
      time: (start + index * step) as UTCTimestamp,
      open,
      high: Math.max(open, close) + 1,
      low: Math.min(open, close) - 1,
      close,
      volume: 100 + index,
    };
  });
}

function flatCandles(count: number, step = 900, start = 1_700_000_000): OhlcCandle[] {
  return Array.from({ length: count }, (_, index) => ({
    time: (start + index * step) as UTCTimestamp,
    open: 100,
    high: 101,
    low: 99,
    close: 100,
    volume: 50,
  }));
}

describe('oscillators and volatility indicators', () => {
  it('computes RSI at 100 for an uninterrupted advance and 0 for a decline', () => {
    const up = calculateRSI(makeSeries(Array.from({ length: 20 }, (_, i) => 100 + i)), 14);
    expect(up).toHaveLength(6);
    expect(up.every((point) => point.value === 100)).toBe(true);

    const down = calculateRSI(
      makeSeries(Array.from({ length: 20 }, (_, i) => 200 - i)),
      14
    );
    expect(down).toHaveLength(6);
    expect(down.every((point) => point.value === 0)).toBe(true);
    expect(calculateRSI(makeSeries([1, 2, 3]), 14)).toEqual([]);
  });

  it('computes MACD lines and histogram with aligned timestamps', () => {
    const candles = makeSeries(Array.from({ length: 80 }, (_, i) => 100 + i));
    const result = calculateMACD(candles, 12, 26, 9);
    expect(result.macd.length).toBe(47);
    expect(result.signal.length).toBe(47);
    expect(result.histogram.length).toBe(47);
    expect(result.macd.every((point) => point.value > 0)).toBe(true);
    for (let i = 0; i < result.macd.length; i++) {
      expect(result.macd[i].time).toBe(result.signal[i].time);
      expect(result.histogram[i].time).toBe(result.macd[i].time);
      expect(result.histogram[i].value).toBeCloseTo(result.macd[i].value - result.signal[i].value, 8);
    }
    expect(calculateMACD(makeSeries([1, 2, 3]), 12, 26, 9)).toEqual({
      macd: [],
      signal: [],
      histogram: [],
    });
  });

  it('computes ATR equal to the constant true range', () => {
    const atr = calculateATR(flatCandles(20), 14);
    expect(atr).toHaveLength(6);
    expect(atr.every((point) => Math.abs(point.value - 2) < 1e-9)).toBe(true);
    expect(calculateATR(flatCandles(5), 14)).toEqual([]);
  });

  it('computes stochastic %K and %D', () => {
    const candles = makeSeries([1, 2, 3, 4, 5, 6]);
    const result = calculateStochastic(candles, 3, 1, 1);
    expect(result.k.length).toBe(4);
    expect(result.k.map((point) => point.value)).toEqual([75, 80, 80, 80]);
    expect(result.d.length).toBe(4);
    expect(result.d.map((point) => point.value)).toEqual([75, 80, 80, 80]);
  });

  it('resets VWAP at each UTC day boundary', () => {
    const candles: OhlcCandle[] = [
      { time: 1_700_000_000 as UTCTimestamp, open: 10, high: 10, low: 10, close: 10, volume: 2 },
      { time: 1_700_000_900 as UTCTimestamp, open: 20, high: 20, low: 20, close: 20, volume: 2 },
      { time: 1_700_086_400 as UTCTimestamp, open: 30, high: 30, low: 30, close: 30, volume: 1 },
    ];
    const vwap = calculateVWAP(candles);
    expect(vwap.map((point) => point.value)).toEqual([10, 15, 30]);
  });

  it('converts candles into Heikin Ashi values', () => {
    const candles: OhlcCandle[] = [
      { time: 60 as UTCTimestamp, open: 10, high: 12, low: 9, close: 11, volume: 1 },
      { time: 120 as UTCTimestamp, open: 11, high: 13, low: 10, close: 12, volume: 2 },
    ];
    const ha = calculateHeikinAshi(candles);
    expect(ha[0]).toMatchObject({ open: 10.5, high: 12, low: 9, close: 10.5, volume: 1 });
    expect(ha[1]).toMatchObject({ open: 10.5, high: 13, low: 10, close: 11.5, volume: 2 });
  });
});

describe('computeIndicators', () => {
  it('computes only enabled indicators from the default state', () => {
    const configs = createDefaultIndicators();
    const candles = makeSeries(Array.from({ length: 60 }, (_, i) => 100 + i));
    const output = computeIndicators(candles, configs);
    expect(Object.keys(output.overlays).sort()).toEqual(['ema20', 'ema50']);
    expect(output.overlays.ema20).toHaveLength(41);
    expect(output.overlays.ema50).toHaveLength(11);
    expect(output.panes).toEqual({});
  });

  it('produces overlay bands and sub-pane series when enabled', () => {
    const configs: IndicatorsState = {
      ...createDefaultIndicators(),
      bb: { enabled: true, params: { period: 20, stdDev: 2 } },
      vwap: { enabled: true, params: {} },
      rsi: { enabled: true, params: { period: 10 } },
      macd: { enabled: true, params: { fast: 12, slow: 26, signal: 9 } },
      atr: { enabled: true, params: { period: 14 } },
      stoch: { enabled: true, params: { k: 14, smooth: 3, d: 3 } },
    };
    const candles = makeSeries(Array.from({ length: 90 }, (_, i) => 100 + Math.sin(i / 5) * 10 + i * 0.2));
    const output = computeIndicators(candles, configs);
    expect(output.overlays.bbUpper).toHaveLength(71);
    expect(output.overlays.bbMiddle).toHaveLength(71);
    expect(output.overlays.bbLower).toHaveLength(71);
    expect(output.overlays.vwap).toHaveLength(90);
    expect(output.panes.rsi?.lines[0].key).toBe('rsi');
    expect(output.panes.rsi?.lines[0].data).toHaveLength(80);
    expect(output.panes.macd?.lines.map((line) => line.key)).toEqual(['macd', 'signal']);
    expect(output.panes.macd?.histogram?.key).toBe('histogram');
    expect(output.panes.macd?.histogram?.data.length).toBeGreaterThan(0);
    expect(output.panes.atr?.lines[0].data).toHaveLength(76);
    expect(output.panes.stoch?.lines.map((line) => line.key)).toEqual(['k', 'd']);
    expect(output.panes.stoch?.lines[0].data.length).toBeGreaterThan(0);
  });

  it('returns an empty computation when there are no candles', () => {
    const output = computeIndicators([], createDefaultIndicators());
    expect(output).toEqual({ overlays: {}, panes: {} });
  });
});
