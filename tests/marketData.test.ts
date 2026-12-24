import { describe, expect, it } from 'vitest';
import {
  calculateBollingerBands,
  calculateEMA,
  calculateSMA,
  formatChartPrice,
  getMarketSymbol,
  getTimeframeOption,
  mergeCandles,
  normalizeHyperliquidCandle,
  type OhlcCandle,
} from '../src/data/marketData';
import type { UTCTimestamp } from 'lightweight-charts';

function makeCandle(timeSec: number, close: number, open = close): OhlcCandle {
  return {
    time: timeSec as UTCTimestamp,
    open,
    high: Math.max(open, close) + 1,
    low: Math.min(open, close) - 1,
    close,
    volume: 100,
  };
}

describe('marketData helpers', () => {
  it('resolves symbols including legacy REF: prefixes and defaults cleanly', () => {
    expect(getMarketSymbol('XAUUSD').coin).toBe('xyz:GOLD');
    expect(getMarketSymbol('REF:XAUUSD').id).toBe('XAUUSD');
    expect(getMarketSymbol('xyz:GOLD').id).toBe('XAUUSD');
    expect(getMarketSymbol('BTCUSD').coin).toBe('BTC');
    expect(getMarketSymbol('UNKNOWN').id).toBe('XAUUSD');
    expect(getTimeframeOption('15m').id).toBe('15m');
    expect(getTimeframeOption('invalid').id).toBe('15m');
  });

  it('normalizes valid Hyperliquid candles and rejects malformed rows', () => {
    const valid = normalizeHyperliquidCandle({
      t: 1_700_000_000_000,
      o: '100.5',
      h: '99',
      l: '101',
      c: '100.8',
      v: '250.5',
    });
    expect(valid).toEqual({
      time: 1_700_000_000,
      open: 100.5,
      high: 100.8,
      low: 100.5,
      close: 100.8,
      volume: 250.5,
    });

    expect(normalizeHyperliquidCandle({ t: 0, o: '1', h: '2', l: '1', c: '2' })).toBeNull();
    expect(normalizeHyperliquidCandle({ t: 1000, o: 'NaN', h: '2', l: '1', c: '2' })).toBeNull();
    expect(normalizeHyperliquidCandle({ t: 1000, o: '-1', h: '2', l: '1', c: '2' })).toBeNull();
  });

  it('merges and deduplicates candles in ascending timestamp order', () => {
    const a = [makeCandle(300, 30), makeCandle(100, 10)];
    const b = [makeCandle(200, 20), makeCandle(300, 35)];
    const merged = mergeCandles(a, b);
    expect(merged.map((c) => [c.time, c.close])).toEqual([
      [100, 10],
      [200, 20],
      [300, 35],
    ]);
  });

  it('computes SMA, EMA, and Bollinger Bands accurately', () => {
    const candles = [1, 2, 3, 4, 5].map((v, i) => makeCandle((i + 1) * 60, v));

    const sma = calculateSMA(candles, 3);
    expect(sma).toEqual([
      { time: 180, value: 2 },
      { time: 240, value: 3 },
      { time: 300, value: 4 },
    ]);

    const ema = calculateEMA(candles, 3);
    expect(ema[0]).toEqual({ time: 180, value: 2 });
    expect(ema[1].value).toBeCloseTo(3, 5);
    expect(ema[2].value).toBeCloseTo(4, 5);

    const bb = calculateBollingerBands(candles, 3, 2);
    expect(bb.middle.length).toBe(3);
    expect(bb.middle[0].value).toBeCloseTo(2, 5);
    // std dev of [1,2,3] = sqrt(2/3)
    expect(bb.upper[0].value).toBeCloseTo(2 + 2 * Math.sqrt(2 / 3), 5);
    expect(bb.lower[0].value).toBeCloseTo(2 - 2 * Math.sqrt(2 / 3), 5);

    expect(calculateSMA(candles, 10)).toEqual([]);
    expect(calculateEMA(candles, 10)).toEqual([]);
    expect(calculateBollingerBands(candles, 10)).toEqual({ upper: [], middle: [], lower: [] });
  });

  it('formats prices with consistent decimals and handles invalid values', () => {
    expect(formatChartPrice(3641.1, 2)).toBe('3,641.10');
    expect(formatChartPrice(1.0699, 5)).toBe('1.06990');
    expect(formatChartPrice(NaN, 2)).toBe('—');
    expect(formatChartPrice(null, 2)).toBe('—');
  });
});
