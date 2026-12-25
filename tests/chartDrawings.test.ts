import { describe, expect, it } from 'vitest';
import {
  barCountBetween,
  distanceToSegment,
  fibLevelPrice,
  hitTestDrawing,
  makeDrawing,
  measureStats,
  pointInRect,
  pointNearPolyline,
  positionStats,
  requiredPointCount,
  type ScreenPoint,
} from '../src/chart/drawings';
import type { Drawing, DrawingAnchor, DrawingKind } from '../src/chart/types';

const anchor = (time: number, price: number): DrawingAnchor => ({ time, price });

describe('drawing geometry helpers', () => {
  it('reports required anchor counts per drawing kind', () => {
    const expected: Partial<Record<DrawingKind, number>> = {
      hline: 1,
      vline: 1,
      text: 1,
      position: 3,
      brush: 0,
      trendline: 2,
      ray: 2,
      fib: 2,
      rect: 2,
      measure: 2,
    };
    for (const [kind, count] of Object.entries(expected) as Array<[DrawingKind, number]>) {
      expect(requiredPointCount(kind)).toBe(count);
    }
  });

  it('creates drawings with cloned anchors and unique ids', () => {
    const points = [anchor(100, 1), anchor(200, 2)];
    const first = makeDrawing('trendline', points, '#2962ff');
    const second = makeDrawing('trendline', points, '#2962ff');
    expect(first.id).not.toBe(second.id);
    expect(first.points).not.toBe(points);
    expect(first.points[0]).not.toBe(points[0]);
    expect(first).toMatchObject({ kind: 'trendline', color: '#2962ff' });
    expect(makeDrawing('text', points, '#f59e0b', 'Breakout').text).toBe('Breakout');
  });

  it('interpolates fib levels between anchors', () => {
    const p1 = anchor(0, 100);
    const p2 = anchor(0, 200);
    expect(fibLevelPrice(p1, p2, 0)).toBe(100);
    expect(fibLevelPrice(p1, p2, 0.5)).toBe(150);
    expect(fibLevelPrice(p1, p2, 0.618)).toBeCloseTo(161.8, 8);
    expect(fibLevelPrice(p1, p2, 1)).toBe(200);
  });

  it('computes measure stats and bar counts', () => {
    expect(measureStats([anchor(60, 100), anchor(360, 110)])).toEqual({
      delta: 10,
      pct: 10,
      from: 100,
      to: 110,
    });
    expect(measureStats([anchor(60, 100)])).toBeNull();
    expect(measureStats([anchor(60, 0), anchor(360, 50)])).toBeNull();
    expect(barCountBetween([anchor(60, 100), anchor(360, 110)], 60_000)).toBe(5);
    expect(barCountBetween([anchor(60, 100)], 60_000)).toBe(0);
  });

  it('computes long/short position risk, reward and R multiple', () => {
    const long = positionStats([anchor(0, 100), anchor(0, 95), anchor(0, 110)]);
    expect(long).toEqual({
      direction: 'long',
      entry: 100,
      stop: 95,
      target: 110,
      risk: 5,
      reward: 10,
      rMultiple: 2,
      rewardPct: 10,
      riskPct: 5,
    });
    const short = positionStats([anchor(0, 100), anchor(0, 110), anchor(0, 90)]);
    expect(short?.direction).toBe('short');
    expect(short?.risk).toBe(10);
    expect(short?.reward).toBe(10);
    expect(short?.rMultiple).toBe(1);
    expect(positionStats([anchor(0, 100), anchor(0, 95)])).toBeNull();
    expect(positionStats([anchor(0, 0), anchor(0, -1), anchor(0, 5)])).toBeNull();
  });

  it('handles segment distance, rectangles and polylines', () => {
    expect(distanceToSegment(5, 5, 0, 0, 10, 0)).toBeCloseTo(5, 8);
    expect(distanceToSegment(0, 0, 0, 0, 10, 0)).toBeCloseTo(0, 8);
    expect(distanceToSegment(0, 0, 0, 0, 0, 0)).toBeCloseTo(0, 8);
    expect(pointInRect(5, 5, 0, 0, 10, 10)).toBe(true);
    expect(pointInRect(12, 5, 0, 0, 10, 10)).toBe(false);
    expect(pointInRect(12, 5, 0, 0, 10, 10, 3)).toBe(true);
    expect(pointNearPolyline(25, 4, [{ x: 0, y: 0 }, { x: 50, y: 0 }])).toBe(true);
    expect(pointNearPolyline(25, 20, [{ x: 0, y: 0 }, { x: 50, y: 0 }])).toBe(false);
    expect(pointNearPolyline(3, 4, [{ x: 0, y: 0 }])).toBe(true);
    expect(pointNearPolyline(20, 20, [])).toBe(false);
  });
});

describe('hitTestDrawing', () => {
  const make = (kind: DrawingKind, points: DrawingAnchor[], text?: string): Drawing => ({
    id: 'drawing-1',
    kind,
    points,
    color: '#2962ff',
    createdAt: 1,
    ...(text ? { text } : {}),
  });

  it('hits horizontal, vertical and line drawings within tolerance', () => {
    const hline = make('hline', [anchor(1, 100)]);
    expect(hitTestDrawing(hline, [{ x: 50, y: 100 }], 120, 104)).toEqual({
      drawingId: 'drawing-1',
      part: 'body',
    });
    expect(hitTestDrawing(hline, [{ x: 50, y: 100 }], 120, 112)).toBeNull();

    const vline = make('vline', [anchor(1, 100)]);
    expect(hitTestDrawing(vline, [{ x: 80, y: 40 }], 84, 10)?.part).toBe('body');
    expect(hitTestDrawing(vline, [{ x: 80, y: 40 }], 100, 10)).toBeNull();

    const trendline = make('trendline', [anchor(1, 100), anchor(2, 110)]);
    const screen: ScreenPoint[] = [{ x: 0, y: 0 }, { x: 100, y: 100 }];
    expect(hitTestDrawing(trendline, screen, 50, 53)?.part).toBe('body');
    expect(hitTestDrawing(trendline, screen, 50, 70)).toBeNull();
  });

  it('prefers handles over bodies when a drawing is selected', () => {
    const hline = make('hline', [anchor(1, 100)]);
    expect(hitTestDrawing(hline, [{ x: 50, y: 100 }], 52, 103)?.part).toBe('body');
    expect(hitTestDrawing(hline, [{ x: 50, y: 100 }], 52, 103, { selected: true })).toEqual({
      drawingId: 'drawing-1',
      part: 'handle',
      handleIndex: 0,
    });
  });

  it('handles brush, text, rectangles, fibs and multi-anchor drawings', () => {
    const brush = make('brush', [anchor(1, 1), anchor(2, 2), anchor(3, 3)]);
    const brushScreen: ScreenPoint[] = [{ x: 0, y: 0 }, { x: 50, y: 0 }, { x: 100, y: 0 }];
    expect(hitTestDrawing(brush, brushScreen, 25, 5)?.part).toBe('body');
    expect(hitTestDrawing(brush, brushScreen, 25, 20)).toBeNull();

    const text = make('text', [anchor(1, 100)], 'Breakout');
    expect(hitTestDrawing(text, [{ x: 50, y: 50 }], 60, 50)?.part).toBe('body');
    expect(hitTestDrawing(text, [{ x: 50, y: 50 }], 10, 50)).toBeNull();

    const rect = make('rect', [anchor(1, 100), anchor(2, 110)]);
    expect(hitTestDrawing(rect, [{ x: 10, y: 10 }, { x: 110, y: 110 }], 60, 60)?.part).toBe('body');
    expect(hitTestDrawing(rect, [{ x: 10, y: 10 }, { x: 110, y: 110 }], 0, 0)).toBeNull();

    const fib = make('fib', [anchor(1, 100), anchor(2, 110)]);
    const fibScreen: ScreenPoint[] = [{ x: 20, y: 100 }, { x: 120, y: 0 }];
    expect(hitTestDrawing(fib, fibScreen, 60, 50, { plotWidth: 400 })?.part).toBe('body');
    expect(hitTestDrawing(fib, fibScreen, 140, 50, { plotWidth: 400 })?.part).toBe('body');
    expect(hitTestDrawing(fib, fibScreen, 200, 50, { plotWidth: 400 })).toBeNull();

    const measure = make('measure', [anchor(1, 100), anchor(2, 110)]);
    expect(hitTestDrawing(measure, [{ x: 0, y: 0 }, { x: 100, y: 100 }], 50, 50)?.part).toBe('body');

    expect(hitTestDrawing(make('hline', [anchor(1, 100)]), [], 0, 0)).toBeNull();
  });
});
