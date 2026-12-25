import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  DRAWING_COLORS,
  fibLevelPrice,
  FIB_LEVELS,
  hitTestDrawing,
  makeDrawing,
  measureStats,
  positionStats,
  requiredPointCount,
  type ScreenPoint,
} from '../../chart/drawings';
import { hexToRgba, type ChartPalette } from '../../chart/palette';
import type {
  Drawing,
  DrawingAnchor,
  DrawingKind,
  DrawingTool,
  OhlcCandle,
} from '../../chart/types';

export interface OverlayProjection {
  toScreen: (anchor: DrawingAnchor) => ScreenPoint | null;
  fromScreen: (x: number, y: number) => DrawingAnchor | null;
  plotSize: () => { width: number; height: number };
}

interface DrawingOverlayProps {
  projection: OverlayProjection;
  candles: readonly OhlcCandle[];
  drawings: readonly Drawing[];
  activeTool: DrawingTool;
  selectedId: string | null;
  magnet: boolean;
  color: string;
  palette: ChartPalette;
  timeframeMs: number;
  decimals: number;
  onSelect: (id: string | null) => void;
  onCreate: (drawing: Drawing) => void;
  onUpdate: (id: string, patch: Partial<Drawing>) => void;
}

interface DragState {
  mode: 'handle' | 'move';
  drawingId: string;
  handleIndex: number;
  pointerId: number;
  startAnchor: DrawingAnchor;
  original: DrawingAnchor[];
  preview: DrawingAnchor[];
  moved: boolean;
}

interface TextEditorState {
  drawingId?: string;
  anchor: DrawingAnchor;
  left: number;
  top: number;
  value: string;
}

const HINTS: Record<Exclude<DrawingTool, 'cursor'>, readonly [string, string?, string?]> = {
  trendline: ['Click the start of the trendline', 'Click the end of the trendline'],
  ray: ['Click the ray origin', 'Click a point to project the ray through'],
  hline: ['Click to place a horizontal level'],
  vline: ['Click to place a vertical marker'],
  fib: ['Click the first Fibonacci anchor', 'Click the second Fibonacci anchor'],
  rect: ['Click the first rectangle corner', 'Click the opposite corner'],
  text: ['Click the chart to add a text label'],
  brush: ['Click and drag to draw a freehand line'],
  measure: ['Click the measurement start', 'Click the measurement end'],
  position: ['Click the entry price', 'Click the stop-loss price', 'Click the take-profit target'],
};

function nearestCandleIndex(candles: readonly OhlcCandle[], timeSec: number): number {
  let low = 0;
  let high = candles.length - 1;
  if (high < 0) return -1;
  while (low < high) {
    const mid = (low + high) >> 1;
    if (candles[mid].time < timeSec) low = mid + 1;
    else high = mid;
  }
  const after = candles[low];
  const before = candles[Math.max(0, low - 1)];
  if (!after) return before ? Math.max(0, low - 1) : -1;
  if (!before) return low;
  return Math.abs(after.time - timeSec) <= Math.abs(before.time - timeSec) ? low : Math.max(0, low - 1);
}

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function drawPill(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  options: { bg: string; color: string; align?: 'left' | 'right' | 'center'; font?: string; padX?: number; height?: number }
): { x: number; y: number; width: number; height: number } {
  const font = options.font ?? '600 11px Inter, system-ui, sans-serif';
  const padX = options.padX ?? 7;
  const height = options.height ?? 20;
  ctx.save();
  ctx.font = font;
  const width = Math.ceil(ctx.measureText(text).width) + padX * 2;
  const align = options.align ?? 'left';
  let left = x;
  if (align === 'right') left = x - width;
  else if (align === 'center') left = x - width / 2;
  const top = y;
  roundRectPath(ctx, left, top, width, height, 5);
  ctx.fillStyle = options.bg;
  ctx.fill();
  ctx.fillStyle = options.color;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillText(text, left + padX, top + height / 2 + 0.5);
  ctx.restore();
  return { x: left, y: top, width, height };
}

function formatLevel(level: number): string {
  if (level === 0) return '0';
  if (level === 1) return '1';
  return level.toFixed(3).replace(/0+$/, '').replace(/\.$/, '');
}

function renderDrawing(
  ctx: CanvasRenderingContext2D,
  drawing: Drawing,
  points: readonly ScreenPoint[],
  options: {
    palette: ChartPalette;
    selected: boolean;
    preview: boolean;
    decimals: number;
    plotWidth: number;
    plotHeight: number;
    timeframeMs: number;
  }
): void {
  const { palette, selected, preview, decimals, plotWidth, plotHeight, timeframeMs } = options;
  if (points.length === 0) return;
  const p0 = points[0];
  const p1 = points[1];
  const color = drawing.color;
  ctx.save();
  ctx.globalAlpha = preview ? 0.82 : 1;
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = drawing.lineWidth ?? 1.6;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  switch (drawing.kind) {
    case 'trendline': {
      if (!p1) break;
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.lineTo(p1.x, p1.y);
      ctx.stroke();
      break;
    }
    case 'ray': {
      if (!p1) break;
      const dx = p1.x - p0.x;
      const dy = p1.y - p0.y;
      let endX = p1.x;
      let endY = p1.y;
      if (Math.abs(dx) > 0.001 || Math.abs(dy) > 0.001) {
        const candidates: number[] = [];
        if (dx > 0.001) candidates.push((plotWidth - p0.x) / dx);
        if (dx < -0.001) candidates.push((0 - p0.x) / dx);
        if (dy > 0.001) candidates.push((plotHeight - p0.y) / dy);
        if (dy < -0.001) candidates.push((0 - p0.y) / dy);
        const positive = candidates.filter((t) => t > 0);
        const maxT = positive.length > 0 ? Math.min(...positive) : 1;
        endX = p0.x + dx * maxT;
        endY = p0.y + dy * maxT;
      }
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.lineTo(endX, endY);
      ctx.stroke();
      break;
    }
    case 'hline': {
      ctx.beginPath();
      ctx.moveTo(0, p0.y);
      ctx.lineTo(plotWidth, p0.y);
      ctx.stroke();
      drawPill(
        ctx,
        drawing.points[0].price.toFixed(decimals),
        Math.max(4, plotWidth - 4),
        Math.max(2, p0.y - 21),
        { bg: hexToRgba(color, 0.92), color: '#ffffff', align: 'right' }
      );
      break;
    }
    case 'vline': {
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.moveTo(p0.x, 0);
      ctx.lineTo(p0.x, plotHeight);
      ctx.stroke();
      ctx.setLineDash([]);
      const label = new Date(drawing.points[0].time * 1000).toISOString().slice(5, 16).replace('T', ' ');
      drawPill(ctx, label, p0.x, Math.max(2, plotHeight - 24), {
        bg: hexToRgba(color, 0.92),
        color: '#ffffff',
        align: 'center',
      });
      break;
    }
    case 'fib': {
      if (!p1) {
        ctx.beginPath();
        ctx.arc(p0.x, p0.y, 4, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      const left = Math.min(p0.x, p1.x);
      const right = Math.min(plotWidth - 96, Math.max(p0.x, p1.x) + 42);
      const levels = FIB_LEVELS.map((level) => ({
        level,
        y: p0.y + (p1.y - p0.y) * level,
        price: fibLevelPrice(drawing.points[0], drawing.points[1], level),
      }));
      // Alternating translucent bands between levels.
      for (let i = 0; i < levels.length - 1; i++) {
        const a = levels[i];
        const b = levels[i + 1];
        ctx.fillStyle = hexToRgba(color, i % 2 === 0 ? 0.075 : 0.035);
        ctx.fillRect(left, Math.min(a.y, b.y), Math.max(1, right - left), Math.abs(b.y - a.y));
      }
      for (const item of levels) {
        ctx.strokeStyle = hexToRgba(color, 0.78);
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(left, item.y);
        ctx.lineTo(right, item.y);
        ctx.stroke();
        const labelX = Math.min(right + 6, plotWidth - 4);
        const align = labelX + 86 > plotWidth ? 'right' : 'left';
        drawPill(
          ctx,
          `${formatLevel(item.level)} (${item.price.toFixed(decimals)})`,
          align === 'right' ? Math.min(plotWidth - 4, right - 4) : labelX,
          item.y - 10,
          {
            bg: hexToRgba(color, 0.9),
            color: '#ffffff',
            align,
            height: 18,
            font: '600 10px Inter, system-ui, sans-serif',
            padX: 5,
          }
        );
      }
      ctx.strokeStyle = hexToRgba(color, 0.9);
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.lineTo(p1.x, p1.y);
      ctx.stroke();
      break;
    }
    case 'rect': {
      if (!p1) {
        ctx.beginPath();
        ctx.arc(p0.x, p0.y, 4, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      const x = Math.min(p0.x, p1.x);
      const y = Math.min(p0.y, p1.y);
      const w = Math.abs(p1.x - p0.x);
      const h = Math.abs(p1.y - p0.y);
      ctx.fillStyle = hexToRgba(color, 0.11);
      ctx.fillRect(x, y, w, h);
      ctx.strokeRect(x, y, w, h);
      break;
    }
    case 'text': {
      const text = drawing.text?.trim() || 'Text';
      ctx.font = '600 12px Inter, system-ui, sans-serif';
      ctx.textBaseline = 'middle';
      const textWidth = ctx.measureText(text).width;
      const boxW = textWidth + 18;
      const boxH = 25;
      const left = p0.x - 4;
      const top = p0.y - boxH / 2;
      roundRectPath(ctx, left, top, boxW, boxH, 5);
      ctx.fillStyle = palette.drawingLabelBg;
      ctx.fill();
      ctx.fillStyle = color;
      ctx.fillRect(left, top + 4, 3, boxH - 8);
      ctx.fillStyle = palette.drawingLabelText;
      ctx.fillText(text, left + 9, p0.y + 0.5);
      if (selected) {
        ctx.strokeStyle = hexToRgba(color, 0.85);
        ctx.lineWidth = 1;
        ctx.setLineDash([4, 3]);
        ctx.strokeRect(left - 2, top - 2, boxW + 4, boxH + 4);
        ctx.setLineDash([]);
      }
      break;
    }
    case 'brush': {
      if (points.length < 2) {
        ctx.beginPath();
        ctx.arc(p0.x, p0.y, 3, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      ctx.lineWidth = Math.max(2, drawing.lineWidth ?? 2);
      ctx.beginPath();
      ctx.moveTo(points[0].x, points[0].y);
      for (let i = 1; i < points.length - 1; i++) {
        const midX = (points[i].x + points[i + 1].x) / 2;
        const midY = (points[i].y + points[i + 1].y) / 2;
        ctx.quadraticCurveTo(points[i].x, points[i].y, midX, midY);
      }
      const last = points[points.length - 1];
      ctx.lineTo(last.x, last.y);
      ctx.stroke();
      break;
    }
    case 'measure': {
      if (!p1) {
        ctx.beginPath();
        ctx.arc(p0.x, p0.y, 4, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      const stats = measureStats(drawing.points);
      if (!stats) break;
      const up = stats.delta >= 0;
      const tone = up ? palette.up : palette.down;
      ctx.strokeStyle = tone;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.lineTo(p1.x, p1.y);
      ctx.stroke();
      ctx.fillStyle = tone;
      ctx.globalAlpha = preview ? 0.1 : 0.14;
      ctx.fillRect(Math.min(p0.x, p1.x), Math.min(p0.y, p1.y), Math.abs(p1.x - p0.x), Math.abs(p1.y - p0.y));
      ctx.globalAlpha = preview ? 0.82 : 1;
      const sign = stats.delta >= 0 ? '+' : '';
      const bars = Math.max(0, Math.round(Math.abs(drawing.points[1].time - drawing.points[0].time) / (timeframeMs / 1000)));
      const label1 = `${sign}${stats.delta.toFixed(decimals)} (${sign}${stats.pct.toFixed(2)}%)`;
      const label2 = `${bars} bar${bars === 1 ? '' : 's'}`;
      const midX = (p0.x + p1.x) / 2;
      const midY = (p0.y + p1.y) / 2;
      const box = drawPill(ctx, label1, midX, midY - 24, {
        bg: hexToRgba(tone, 0.94),
        color: '#ffffff',
        align: 'center',
        font: '600 11px Inter, system-ui, sans-serif',
        padX: 8,
        height: 21,
      });
      drawPill(ctx, label2, box.x + box.width / 2, box.y + 21, {
        bg: palette.drawingLabelBg,
        color: palette.drawingLabelText,
        align: 'center',
        height: 18,
        font: '600 10px Inter, system-ui, sans-serif',
        padX: 6,
      });
      drawAnchorDots(ctx, points, tone, palette, false);
      break;
    }
    case 'position': {
      const stats = positionStats(drawing.points);
      if (!stats || points.length < 3) {
        if (p1) {
          ctx.beginPath();
          ctx.moveTo(p0.x, p0.y);
          ctx.lineTo(p1.x, p1.y);
          ctx.stroke();
        } else {
          ctx.beginPath();
          ctx.arc(p0.x, p0.y, 4, 0, Math.PI * 2);
          ctx.fill();
        }
        break;
      }
      const p2 = points[2];
      const left = Math.min(p0.x, p2.x);
      const right = Math.max(p0.x, p2.x, left + 44);
      const yEntry = p0.y;
      const yStop = p1.y;
      const yTarget = p2.y;
      // Reward zone.
      ctx.fillStyle = hexToRgba(palette.up, 0.13);
      ctx.fillRect(left, Math.min(yEntry, yTarget), right - left, Math.abs(yTarget - yEntry));
      // Risk zone.
      ctx.fillStyle = hexToRgba(palette.down, 0.14);
      ctx.fillRect(left, Math.min(yEntry, yStop), right - left, Math.abs(yStop - yEntry));
      ctx.lineWidth = 1.2;
      ctx.strokeStyle = hexToRgba(palette.up, 0.85);
      ctx.beginPath();
      ctx.moveTo(left, yTarget);
      ctx.lineTo(right, yTarget);
      ctx.stroke();
      ctx.strokeStyle = hexToRgba(palette.down, 0.85);
      ctx.beginPath();
      ctx.moveTo(left, yStop);
      ctx.lineTo(right, yStop);
      ctx.stroke();
      ctx.strokeStyle = color;
      ctx.setLineDash([5, 3]);
      ctx.beginPath();
      ctx.moveTo(left, yEntry);
      ctx.lineTo(right, yEntry);
      ctx.stroke();
      ctx.setLineDash([]);
      const labelX = right + 6;
      const clampX = labelX + 130 > plotWidth ? plotWidth - 4 : labelX;
      const align = labelX + 130 > plotWidth ? 'right' : 'left';
      drawPill(ctx, `Target  +${stats.reward.toFixed(decimals)}`, clampX, Math.max(2, yTarget - 22), {
        bg: hexToRgba(palette.up, 0.92),
        color: '#ffffff',
        align,
        font: '600 10px Inter, system-ui, sans-serif',
      });
      drawPill(ctx, `Entry  ${stats.entry.toFixed(decimals)}`, clampX, yEntry - 10, {
        bg: hexToRgba(color, 0.92),
        color: '#ffffff',
        align,
        font: '600 10px Inter, system-ui, sans-serif',
      });
      drawPill(ctx, `Stop  ${stats.risk > 0 ? `-${stats.risk.toFixed(decimals)}` : '—'}`, clampX, yStop + 2, {
        bg: hexToRgba(palette.down, 0.92),
        color: '#ffffff',
        align,
        font: '600 10px Inter, system-ui, sans-serif',
      });
      const rrLabel = `${stats.direction.toUpperCase()} · ${stats.rMultiple.toFixed(2)}R · ${stats.rewardPct.toFixed(2)}%`;
      const box = drawPill(ctx, rrLabel, left + 6, Math.min(yEntry, yTarget, yStop) - 24 > 2 ? Math.min(yEntry, yTarget, yStop) - 24 : Math.max(yEntry, yTarget, yStop) + 4, {
        bg: palette.drawingLabelBg,
        color: palette.drawingLabelText,
        height: 20,
        font: '700 10px Inter, system-ui, sans-serif',
        padX: 7,
      });
      if (box.x < left + 6) {
        box.x = left + 6;
      }
      ctx.fillStyle = color;
      drawAnchorDots(ctx, points, color, palette, false);
      break;
    }
  }
  ctx.restore();
}

function drawAnchorDots(
  ctx: CanvasRenderingContext2D,
  points: readonly ScreenPoint[],
  color: string,
  palette: ChartPalette,
  emphatic: boolean
) {
  ctx.save();
  for (const p of points) {
    ctx.beginPath();
    ctx.arc(p.x, p.y, emphatic ? 5.5 : 3.5, 0, Math.PI * 2);
    ctx.fillStyle = emphatic ? '#ffffff' : palette.background;
    ctx.fill();
    ctx.lineWidth = emphatic ? 2 : 1.5;
    ctx.strokeStyle = color;
    ctx.stroke();
  }
  ctx.restore();
}

export function DrawingOverlay({
  projection,
  candles,
  drawings,
  activeTool,
  selectedId,
  magnet,
  color,
  palette,
  timeframeMs,
  decimals,
  onSelect,
  onCreate,
  onUpdate,
}: DrawingOverlayProps) {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const draftRef = useRef<DrawingAnchor[]>([]);
  const hoverRef = useRef<DrawingAnchor | null>(null);
  const dragRef = useRef<DragState | null>(null);
  const brushActiveRef = useRef(false);
  const lastBrushScreenRef = useRef<ScreenPoint | null>(null);
  const cancelTextRef = useRef(false);
  const [draftCount, setDraftCount] = useState(0);
  const [textEditor, setTextEditor] = useState<TextEditorState | null>(null);

  const latestRef = useRef({
    projection,
    candles,
    drawings,
    activeTool,
    selectedId,
    magnet,
    color,
    palette,
    timeframeMs,
    decimals,
    onSelect,
    onCreate,
    onUpdate,
  });
  latestRef.current = {
    projection,
    candles,
    drawings,
    activeTool,
    selectedId,
    magnet,
    color,
    palette,
    timeframeMs,
    decimals,
    onSelect,
    onCreate,
    onUpdate,
  };

  const snapAnchor = useCallback((raw: DrawingAnchor): DrawingAnchor => {
    const latest = latestRef.current;
    const candlesList = latest.candles;
    if (candlesList.length === 0) return raw;
    const index = nearestCandleIndex(candlesList, raw.time);
    if (index < 0) return raw;
    const candle = candlesList[index];
    let price = raw.price;
    if (latest.magnet) {
      const candidates = [candle.open, candle.high, candle.low, candle.close];
      let best = candidates[0];
      let bestDistance = Math.abs(best - raw.price);
      for (let i = 1; i < candidates.length; i++) {
        const distance = Math.abs(candidates[i] - raw.price);
        if (distance < bestDistance) {
          best = candidates[i];
          bestDistance = distance;
        }
      }
      price = best;
    }
    return { time: candle.time, price };
  }, []);

  const anchorAtClient = useCallback(
    (clientX: number, clientY: number): { anchor: DrawingAnchor | null; x: number; y: number } => {
      const wrapper = wrapperRef.current;
      if (!wrapper) return { anchor: null, x: 0, y: 0 };
      const rect = wrapper.getBoundingClientRect();
      const x = clientX - rect.left;
      const y = clientY - rect.top;
      const raw = latestRef.current.projection.fromScreen(x, y);
      if (!raw) return { anchor: null, x, y };
      return { anchor: snapAnchor(raw), x, y };
    },
    [snapAnchor]
  );

  const screenPointsFor = useCallback((drawing: Drawing, points?: readonly DrawingAnchor[]): ScreenPoint[] => {
    const anchors = points ?? drawing.points;
    const out: ScreenPoint[] = [];
    for (const anchor of anchors) {
      const p = latestRef.current.projection.toScreen(anchor);
      if (p) out.push(p);
    }
    return out;
  }, []);

  const hitTestAt = useCallback(
    (x: number, y: number): { drawing: Drawing; part: 'body' | 'handle'; handleIndex?: number } | null => {
      const latest = latestRef.current;
      const plotWidth = latest.projection.plotSize().width;
      const selected = latest.selectedId
        ? latest.drawings.find((item) => item.id === latest.selectedId)
        : undefined;
      const ordered = selected
        ? [selected, ...[...latest.drawings].reverse().filter((item) => item.id !== selected.id)]
        : [...latest.drawings].reverse();

      for (const drawing of ordered) {
        const screenPoints = screenPointsFor(drawing);
        if (screenPoints.length === 0) continue;
        const hit = hitTestDrawing(drawing, screenPoints, x, y, {
          selected: drawing.id === latest.selectedId,
          plotWidth,
          textWidth:
            drawing.kind === 'text'
              ? Math.max(46, (drawing.text?.length ?? 4) * 7.2 + 18)
              : undefined,
        });
        if (hit) {
          return { drawing, part: hit.part, handleIndex: hit.handleIndex };
        }
      }
      return null;
    },
    [screenPointsFor]
  );

  const openTextEditor = useCallback(
    (anchor: DrawingAnchor, screen: { x: number; y: number }, drawing?: Drawing) => {
      const plot = latestRef.current.projection.plotSize();
      const left = Math.max(8, Math.min(screen.x - 4, Math.max(8, plot.width - 190)));
      const top = Math.max(8, screen.y - 13);
      cancelTextRef.current = false;
      setTextEditor({
        drawingId: drawing?.id,
        anchor,
        left,
        top,
        value: drawing?.text ?? '',
      });
    },
    []
  );

  // Clear draft state whenever the active tool changes.
  useEffect(() => {
    draftRef.current = [];
    hoverRef.current = null;
    dragRef.current = null;
    brushActiveRef.current = false;
    lastBrushScreenRef.current = null;
    setDraftCount(0);
    setTextEditor(null);
    const canvas = canvasRef.current;
    if (canvas) {
      if (activeTool === 'cursor') {
        canvas.style.pointerEvents = 'none';
        canvas.style.cursor = 'default';
      } else {
        canvas.style.pointerEvents = 'auto';
        canvas.style.cursor = 'crosshair';
      }
    }
  }, [activeTool]);

  // Cursor-mode hover hit tests gate pointer-events so chart pan/zoom still works over empty space.
  useEffect(() => {
    if (activeTool !== 'cursor') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const onMove = (event: PointerEvent) => {
      if (dragRef.current || textEditor) return;
      const wrapper = wrapperRef.current;
      if (!wrapper) return;
      const rect = wrapper.getBoundingClientRect();
      const inside =
        event.clientX >= rect.left &&
        event.clientX <= rect.right &&
        event.clientY >= rect.top &&
        event.clientY <= rect.bottom;
      if (!inside) {
        canvas.style.pointerEvents = 'none';
        return;
      }
      const x = event.clientX - rect.left;
      const y = event.clientY - rect.top;
      const hit = hitTestAt(x, y);
      if (hit) {
        canvas.style.pointerEvents = 'auto';
        canvas.style.cursor = hit.part === 'handle' ? 'crosshair' : 'move';
      } else {
        canvas.style.pointerEvents = 'none';
        canvas.style.cursor = 'default';
      }
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    return () => window.removeEventListener('pointermove', onMove);
  }, [activeTool, hitTestAt, textEditor]);

  // Keep canvas sized to the chart wrapper with DPR awareness.
  useEffect(() => {
    const wrapper = wrapperRef.current;
    const canvas = canvasRef.current;
    if (!wrapper || !canvas) return;
    const resize = () => {
      const rect = wrapper.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const width = Math.max(1, Math.round(rect.width * dpr));
      const height = Math.max(1, Math.round(rect.height * dpr));
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(wrapper);
    window.addEventListener('resize', resize);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', resize);
    };
  }, []);

  // Continuous render loop: lightweight canvas redraws keep drawings locked to pan/zoom.
  useEffect(() => {
    let frame = 0;
    const render = () => {
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const latest = latestRef.current;
          const dpr = canvas.width / Math.max(1, canvas.clientWidth);
          const width = canvas.clientWidth;
          const height = canvas.clientHeight;
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
          ctx.clearRect(0, 0, width, height);
          const plot = latest.projection.plotSize();
          const plotWidth = plot.width || width;
          const plotHeight = plot.height || height;

          ctx.save();
          ctx.beginPath();
          ctx.rect(0, 0, plotWidth, Math.max(0, plotHeight));
          ctx.clip();

          const renderOptions = {
            palette: latest.palette,
            preview: false,
            decimals: latest.decimals,
            plotWidth,
            plotHeight,
            timeframeMs: latest.timeframeMs,
          };

          const drag = dragRef.current;
          const ordered = [...latest.drawings];
          const selectedIndex = ordered.findIndex((d) => d.id === latest.selectedId);
          if (selectedIndex >= 0) {
            const [selected] = ordered.splice(selectedIndex, 1);
            ordered.push(selected);
          }

          for (const drawing of ordered) {
            const anchors = drag && drag.drawingId === drawing.id ? drag.preview : drawing.points;
            const screenPoints = screenPointsFor(drawing, anchors);
            if (screenPoints.length === 0) continue;
            const isSelected = drawing.id === latest.selectedId;
            renderDrawing(ctx, drawing, screenPoints, {
              ...renderOptions,
              selected: isSelected,
            });
            if (isSelected) {
              drawAnchorDots(ctx, screenPoints, drawing.color, latest.palette, true);
            }
          }

          // Draft preview for the active drawing tool.
          if (latest.activeTool !== 'cursor' && latest.activeTool !== 'text') {
            const draft = draftRef.current;
            const hover = hoverRef.current;
            if (draft.length > 0) {
              const kind = latest.activeTool as DrawingKind;
              const previewPoints =
                kind === 'brush'
                  ? [...draft]
                  : [...draft, ...(hover ? [hover] : [])];
              const previewDrawing: Drawing = {
                id: 'preview',
                kind,
                points: previewPoints,
                color: latest.color,
                text: '',
                createdAt: 0,
              };
              const screenPoints = previewPoints
                .map((anchor) => latest.projection.toScreen(anchor))
                .filter((point): point is ScreenPoint => point !== null);
              if (screenPoints.length > 0) {
                renderDrawing(ctx, previewDrawing, screenPoints, {
                  ...renderOptions,
                  selected: false,
                  preview: true,
                });
                drawAnchorDots(ctx, screenPoints, latest.color, latest.palette, true);
              }
            }
          }
          ctx.restore();

          // Selected handles can extend a hair outside the plot clip; redraw inside bounds only.
          if (latest.selectedId) {
            const selected = latest.drawings.find((item) => item.id === latest.selectedId);
            if (selected) {
              const screenPoints = screenPointsFor(selected);
              ctx.save();
              ctx.beginPath();
              ctx.rect(0, 0, plotWidth, plotHeight);
              ctx.clip();
              if (selected.kind !== 'text') {
                drawAnchorDots(ctx, screenPoints, selected.color, latest.palette, true);
              }
              ctx.restore();
            }
          }
        }
      }
      frame = requestAnimationFrame(render);
    };
    frame = requestAnimationFrame(render);
    return () => cancelAnimationFrame(frame);
  }, [screenPointsFor]);

  // Focus the inline text editor when it opens.
  useEffect(() => {
    if (!textEditor) return;
    const input = inputRef.current;
    if (!input) return;
    input.focus();
    if (textEditor.drawingId) input.select();
  }, [textEditor]);

  const commitTextEditor = () => {
    const editor = textEditor;
    if (!editor) return;
    if (cancelTextRef.current) {
      cancelTextRef.current = false;
      setTextEditor(null);
      return;
    }
    const value = editor.value.trim();
    setTextEditor(null);
    if (!value) return;
    const latest = latestRef.current;
    if (editor.drawingId) {
      latest.onUpdate(editor.drawingId, { text: value });
    } else {
      const drawing = makeDrawing('text', [editor.anchor], latest.color, value);
      latest.onCreate(drawing);
      latest.onSelect(drawing.id);
    }
  };

  const placePoint = (anchor: DrawingAnchor) => {
    const latest = latestRef.current;
    const kind = latest.activeTool as DrawingKind;
    const required = requiredPointCount(kind);
    const next = [...draftRef.current, anchor];
    if (next.length >= required) {
      const drawing = makeDrawing(kind, next, latest.color);
      latest.onCreate(drawing);
      latest.onSelect(drawing.id);
      draftRef.current = [];
      setDraftCount(0);
    } else {
      draftRef.current = next;
      setDraftCount(next.length);
    }
  };

  const handleCanvasPointerDown = (event: React.PointerEvent<HTMLCanvasElement>) => {
    if (event.button !== 0) return;
    const latest = latestRef.current;
    const canvas = event.currentTarget;
    const { anchor, x, y } = anchorAtClient(event.clientX, event.clientY);

    if (latest.activeTool === 'cursor') {
      if (!anchor) return;
      const hit = hitTestAt(x, y);
      if (!hit) return;
      event.preventDefault();
      event.stopPropagation();
      const drawing = hit.drawing;
      latest.onSelect(drawing.id);
      const mode: 'handle' | 'move' = hit.part === 'handle' ? 'handle' : 'move';
      dragRef.current = {
        mode,
        drawingId: drawing.id,
        handleIndex: hit.handleIndex ?? 0,
        pointerId: event.pointerId,
        startAnchor: anchor,
        original: drawing.points.map((point) => ({ ...point })),
        preview: drawing.points.map((point) => ({ ...point })),
        moved: false,
      };
      try {
        canvas.setPointerCapture(event.pointerId);
      } catch {
        // Pointer capture may be unavailable.
      }
      return;
    }

    if (!anchor) return;
    event.preventDefault();
    const kind = latest.activeTool as DrawingKind;

    if (kind === 'text') {
      openTextEditor(anchor, { x, y });
      return;
    }

    if (kind === 'brush') {
      draftRef.current = [anchor];
      setDraftCount(1);
      brushActiveRef.current = true;
      lastBrushScreenRef.current = { x, y };
      try {
        canvas.setPointerCapture(event.pointerId);
      } catch {
        // Ignore.
      }
      return;
    }

    placePoint(anchor);
  };

  const handleCanvasPointerMove = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const latest = latestRef.current;
    const { anchor, x, y } = anchorAtClient(event.clientX, event.clientY);

    const drag = dragRef.current;
    if (drag && latest.activeTool === 'cursor') {
      if (!anchor) return;
      if (drag.mode === 'handle') {
        const next = drag.original.map((point, index) => (index === drag.handleIndex ? anchor : { ...point }));
        drag.preview = next;
        drag.moved = true;
      } else {
        const dt = anchor.time - drag.startAnchor.time;
        const dp = anchor.price - drag.startAnchor.price;
        drag.preview = drag.original.map((point) => ({
          time: point.time + dt,
          price: point.price + dp,
        }));
        drag.moved = drag.moved || Math.abs(dt) > 0 || Math.abs(dp) > 1e-12;
      }
      return;
    }

    if (latest.activeTool === 'cursor') return;
    if (anchor) hoverRef.current = anchor;

    if (brushActiveRef.current && anchor) {
      const last = lastBrushScreenRef.current;
      if (!last || Math.hypot(x - last.x, y - last.y) >= 4) {
        draftRef.current = [...draftRef.current, anchor];
        lastBrushScreenRef.current = { x, y };
        setDraftCount(draftRef.current.length);
      }
    }
  };

  const finishPointer = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const latest = latestRef.current;
    const canvas = event.currentTarget;
    const drag = dragRef.current;
    if (drag) {
      dragRef.current = null;
      try {
        canvas.releasePointerCapture(event.pointerId);
      } catch {
        // Ignore.
      }
      if (drag.moved) {
        latest.onUpdate(drag.drawingId, { points: drag.preview.map((point) => ({ ...point })) });
      }
      // Re-evaluate hover gating on the next pointer move.
      canvas.style.pointerEvents = 'none';
      return;
    }

    if (brushActiveRef.current) {
      brushActiveRef.current = false;
      lastBrushScreenRef.current = null;
      const points = draftRef.current;
      draftRef.current = [];
      setDraftCount(0);
      hoverRef.current = null;
      if (points.length >= 2) {
        const drawing = makeDrawing('brush', points, latest.color, undefined);
        drawing.lineWidth = 2.2;
        latest.onCreate(drawing);
        latest.onSelect(drawing.id);
      }
    }
  };

  const handleCanvasPointerLeave = () => {
    if (!dragRef.current && !brushActiveRef.current) hoverRef.current = null;
  };

  const handleDoubleClick = (event: React.MouseEvent<HTMLCanvasElement>) => {
    const latest = latestRef.current;
    if (latest.activeTool !== 'cursor') return;
    const wrapper = wrapperRef.current;
    if (!wrapper) return;
    const rect = wrapper.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    const hit = hitTestAt(x, y);
    if (hit && hit.drawing.kind === 'text') {
      event.preventDefault();
      event.stopPropagation();
      const screen = latest.projection.toScreen(hit.drawing.points[0]);
      if (screen) openTextEditor(hit.drawing.points[0], screen, hit.drawing);
    }
  };

  const hint = useMemo(() => {
    if (activeTool === 'cursor' || textEditor) return null;
    const lines = HINTS[activeTool];
    if (activeTool === 'position') {
      return lines[Math.min(draftCount, lines.length - 1)] ?? lines[0];
    }
    if (draftCount === 0) return lines[0];
    return lines[1] ?? lines[0];
  }, [activeTool, draftCount, textEditor]);

  return (
    <div ref={wrapperRef} className="pointer-events-none absolute inset-0 z-10 select-none">
      <canvas
        ref={canvasRef}
        data-drawing-overlay="true"
        className="absolute inset-0 h-full w-full touch-none"
        style={{ pointerEvents: activeTool === 'cursor' ? 'none' : 'auto', cursor: activeTool === 'cursor' ? 'default' : 'crosshair' }}
        onPointerDown={handleCanvasPointerDown}
        onPointerMove={handleCanvasPointerMove}
        onPointerUp={finishPointer}
        onPointerCancel={finishPointer}
        onPointerLeave={handleCanvasPointerLeave}
        onDoubleClick={handleDoubleClick}
      />

      {hint && !textEditor && (
        <div
          className="pointer-events-none absolute bottom-12 left-1/2 z-20 -translate-x-1/2 rounded-full border px-3 py-1 text-[11px] font-medium whitespace-nowrap"
          style={{
            backgroundColor: palette.drawingLabelBg,
            borderColor: hexToRgba(color, 0.45),
            color: palette.drawingLabelText,
          }}
        >
          {hint} <span style={{ color: palette.textMuted }}>· Esc to cancel</span>
        </div>
      )}

      {textEditor && (
        <div
          className="pointer-events-auto absolute z-30"
          style={{ left: textEditor.left, top: textEditor.top }}
          onPointerDown={(event) => event.stopPropagation()}
        >
          <div className="flex items-center gap-1">
            <span className="h-5 w-1 rounded-full" style={{ backgroundColor: color }} aria-hidden="true" />
            <input
              ref={inputRef}
              value={textEditor.value}
              onChange={(event) => setTextEditor((prev) => (prev ? { ...prev, value: event.target.value } : prev))}
              onBlur={commitTextEditor}
              onKeyDown={(event) => {
                event.stopPropagation();
                if (event.key === 'Enter') {
                  event.preventDefault();
                  event.currentTarget.blur();
                } else if (event.key === 'Escape') {
                  event.preventDefault();
                  cancelTextRef.current = true;
                  event.currentTarget.blur();
                }
              }}
              placeholder="Add note..."
              maxLength={120}
              className="h-7 w-44 rounded-md border px-2 text-xs font-medium outline-none"
              style={{
                backgroundColor: palette.drawingLabelBg,
                borderColor: hexToRgba(color, 0.55),
                color: palette.drawingLabelText,
              }}
              aria-label="Drawing text"
            />
          </div>
        </div>
      )}
    </div>
  );
}

export function getDrawingColor(color: string): string {
  return DRAWING_COLORS.find((item) => item.value.toLowerCase() === color.toLowerCase())?.value ?? DRAWING_COLORS[0].value;
}
