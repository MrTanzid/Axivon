import type { Drawing, DrawingAnchor, DrawingKind } from './types';

export const DRAWING_COLORS: readonly { id: string; label: string; value: string }[] = [
  { id: 'blue', label: 'Blue', value: '#2962ff' },
  { id: 'amber', label: 'Amber', value: '#f59e0b' },
  { id: 'violet', label: 'Violet', value: '#8b5cf6' },
  { id: 'emerald', label: 'Emerald', value: '#10b981' },
  { id: 'rose', label: 'Rose', value: '#f43f5e' },
  { id: 'slate', label: 'Slate', value: '#94a3b8' },
];

export const DEFAULT_DRAWING_COLOR = DRAWING_COLORS[0].value;

export const FIB_LEVELS = [0, 0.236, 0.382, 0.5, 0.618, 0.786, 1] as const;

let drawingCounter = 0;

export function createDrawingId(): string {
  drawingCounter += 1;
  const random = Math.random().toString(36).slice(2, 8);
  return `d_${Date.now().toString(36)}_${drawingCounter.toString(36)}_${random}`;
}

export function requiredPointCount(kind: DrawingKind): number {
  switch (kind) {
    case 'hline':
    case 'vline':
    case 'text':
      return 1;
    case 'position':
      return 3;
    case 'brush':
      return 0;
    case 'trendline':
    case 'ray':
    case 'fib':
    case 'rect':
    case 'measure':
    default:
      return 2;
  }
}

export function makeDrawing(
  kind: DrawingKind,
  points: DrawingAnchor[],
  color: string,
  text?: string
): Drawing {
  return {
    id: createDrawingId(),
    kind,
    points: points.map((point) => ({ ...point })),
    color,
    ...(text !== undefined ? { text } : {}),
    createdAt: Date.now(),
  };
}

export function fibLevelPrice(p1: DrawingAnchor, p2: DrawingAnchor, level: number): number {
  return p1.price + (p2.price - p1.price) * level;
}

export interface MeasureStats {
  delta: number;
  pct: number;
  from: number;
  to: number;
}

export function measureStats(points: readonly DrawingAnchor[]): MeasureStats | null {
  if (points.length < 2) return null;
  const from = points[0].price;
  const to = points[1].price;
  if (!Number.isFinite(from) || !Number.isFinite(to) || from === 0) return null;
  return { delta: to - from, pct: ((to - from) / from) * 100, from, to };
}

export function barCountBetween(points: readonly DrawingAnchor[], timeframeMs: number): number {
  if (points.length < 2 || timeframeMs <= 0) return 0;
  return Math.max(0, Math.round(Math.abs(points[1].time - points[0].time) / (timeframeMs / 1000)));
}

export interface PositionStats {
  direction: 'long' | 'short';
  entry: number;
  stop: number;
  target: number;
  risk: number;
  reward: number;
  rMultiple: number;
  rewardPct: number;
  riskPct: number;
}

export function positionStats(points: readonly DrawingAnchor[]): PositionStats | null {
  if (points.length < 3) return null;
  const entry = points[0].price;
  const stop = points[1].price;
  const target = points[2].price;
  if (![entry, stop, target].every(Number.isFinite) || entry <= 0) return null;
  const direction: 'long' | 'short' = target >= entry ? 'long' : 'short';
  const risk = Math.abs(entry - stop);
  const reward = Math.abs(target - entry);
  return {
    direction,
    entry,
    stop,
    target,
    risk,
    reward,
    rMultiple: risk > 0 ? reward / risk : 0,
    rewardPct: (reward / entry) * 100,
    riskPct: (risk / entry) * 100,
  };
}

export interface ScreenPoint {
  x: number;
  y: number;
}

export type DrawingHit = {
  drawingId: string;
  part: 'body' | 'handle';
  handleIndex?: number;
} | null;

export function distanceToSegment(
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number
): number {
  const dx = bx - ax;
  const dy = by - ay;
  const lengthSq = dx * dx + dy * dy;
  if (lengthSq === 0) return Math.hypot(px - ax, py - ay);
  let t = ((px - ax) * dx + (py - ay) * dy) / lengthSq;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

export function pointInRect(
  px: number,
  py: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  padding = 0
): boolean {
  const left = Math.min(x1, x2) - padding;
  const right = Math.max(x1, x2) + padding;
  const top = Math.min(y1, y2) - padding;
  const bottom = Math.max(y1, y2) + padding;
  return px >= left && px <= right && py >= top && py <= bottom;
}

export function pointNearPolyline(
  px: number,
  py: number,
  points: readonly ScreenPoint[],
  tolerance = 7
): boolean {
  if (points.length === 0) return false;
  if (points.length === 1) return Math.hypot(px - points[0].x, py - points[0].y) <= tolerance;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1];
    const b = points[i];
    if (distanceToSegment(px, py, a.x, a.y, b.x, b.y) <= tolerance) return true;
  }
  return false;
}

/**
 * Hit test a single drawing in screen space.
 * `screenPoints` mirrors the drawing's anchors after chart→screen projection.
 */
export function hitTestDrawing(
  drawing: Drawing,
  screenPoints: readonly ScreenPoint[],
  x: number,
  y: number,
  options?: { selected?: boolean; textWidth?: number; plotWidth?: number }
): DrawingHit {
  if (screenPoints.length === 0) return null;
  const selected = options?.selected ?? false;
  const handleRadius = 9;

  if (selected) {
    for (let i = 0; i < screenPoints.length; i++) {
      const p = screenPoints[i];
      if (Math.hypot(x - p.x, y - p.y) <= handleRadius) {
        return { drawingId: drawing.id, part: 'handle', handleIndex: i };
      }
    }
  }

  const p0 = screenPoints[0];
  const p1 = screenPoints[1];

  switch (drawing.kind) {
    case 'hline':
      if (Math.abs(y - p0.y) <= 7) return { drawingId: drawing.id, part: 'body' };
      return null;
    case 'vline':
      if (Math.abs(x - p0.x) <= 7) return { drawingId: drawing.id, part: 'body' };
      return null;
    case 'text': {
      const width = options?.textWidth ?? Math.max(46, (drawing.text?.length ?? 4) * 7.2 + 12);
      if (pointInRect(x, y, p0.x - 4, p0.y - 16, p0.x + width, p0.y + 8)) {
        return { drawingId: drawing.id, part: 'body' };
      }
      return null;
    }
    case 'trendline':
    case 'ray':
    case 'measure':
      if (p1 && pointNearPolyline(x, y, [p0, p1], 7)) {
        return { drawingId: drawing.id, part: 'body' };
      }
      return null;
    case 'brush':
      if (pointNearPolyline(x, y, screenPoints, 7)) {
        return { drawingId: drawing.id, part: 'body' };
      }
      return null;
    case 'rect':
    case 'position': {
      if (!p1) return null;
      const last = screenPoints[2] ?? p1;
      const inside =
        pointInRect(x, y, p0.x, p0.y, p1.x, p1.y, 5) &&
        pointInRect(x, y, p0.x, p0.y, last.x, last.y, 5);
      if (inside) return { drawingId: drawing.id, part: 'body' };
      return null;
    }
    case 'fib': {
      if (!p1) return null;
      const plotWidth = options?.plotWidth ?? Number.POSITIVE_INFINITY;
      const left = Math.min(p0.x, p1.x) - 10;
      const right = Math.min(plotWidth, Math.max(p0.x, p1.x) + 28);
      // Screen y for each level is linear between the two anchors' y coordinates.
      for (const level of FIB_LEVELS) {
        const levelY = p0.y + (p1.y - p0.y) * level;
        if (x >= left && x <= right && Math.abs(y - levelY) <= 6) {
          return { drawingId: drawing.id, part: 'body' };
        }
      }
      const top = Math.min(p0.y, p1.y) - 6;
      const bottom = Math.max(p0.y, p1.y) + 6;
      if (x >= left && x <= right && y >= top && y <= bottom) {
        return { drawingId: drawing.id, part: 'body' };
      }
      return null;
    }
  }
}
