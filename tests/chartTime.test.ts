import { describe, expect, it } from 'vitest';
import { candleRemainingMs, formatCandleCountdown, formatCandleCountdownCompact } from '../src/chart/time';

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

describe('candle countdown helpers', () => {
  it('counts down to the next epoch-aligned intraday boundary', () => {
    const fifteen = 15 * MINUTE;
    expect(candleRemainingMs(fifteen, 0)).toBe(fifteen);
    expect(candleRemainingMs(fifteen, MINUTE)).toBe(14 * MINUTE);
    expect(candleRemainingMs(fifteen, 14 * MINUTE + 30_000)).toBe(30_000);
    expect(candleRemainingMs(fifteen, fifteen)).toBe(fifteen);
  });

  it('counts down daily candles and handles non-finite input', () => {
    expect(candleRemainingMs(DAY, 6 * HOUR)).toBe(18 * HOUR);
    expect(candleRemainingMs(DAY, DAY - 1)).toBe(1);
    expect(candleRemainingMs(0, 1234)).toBe(0);
    expect(candleRemainingMs(Number.NaN, 1234)).toBe(0);
  });

  it('formats intraday as MM:SS and longer spans as HH:MM:SS', () => {
    expect(formatCandleCountdown(0)).toBe('00:00');
    expect(formatCandleCountdown(59_001)).toBe('01:00');
    expect(formatCandleCountdown(14 * MINUTE + 5_000)).toBe('14:05');
    expect(formatCandleCountdown(HOUR + 2 * MINUTE + 3_000)).toBe('01:02:03');
    expect(formatCandleCountdown(DAY - 1_000)).toBe('23:59:59');
  });

  it('offers a compact HH:MM countdown when hours are shown', () => {
    expect(formatCandleCountdownCompact(0)).toBe('00:00');
    expect(formatCandleCountdownCompact(59_001)).toBe('01:00');
    expect(formatCandleCountdownCompact(14 * MINUTE + 5_000)).toBe('14:05');
    expect(formatCandleCountdownCompact(HOUR + 2 * MINUTE + 3_000)).toBe('01:02');
    expect(formatCandleCountdownCompact(DAY - 1_000)).toBe('23:59');
    expect(formatCandleCountdownCompact(DAY)).toBe('24:00');
  });
});
