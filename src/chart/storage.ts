import { DEFAULT_DRAWING_COLOR, DRAWING_COLORS } from './drawings';
import { createDefaultIndicators, INDICATOR_CATALOG } from './indicators';
import {
  DEFAULT_SYMBOL_ID,
  DEFAULT_TIMEFRAME,
  getMarketSymbol,
  getTimeframeOption,
  MARKET_SYMBOLS,
  TIMEFRAME_OPTIONS,
} from './symbols';
import { TIMEZONE_OPTIONS } from './time';
import type {
  ChartLayout,
  ChartPaneConfig,
  ChartSettings,
  ChartTimeframe,
  ChartType,
  Drawing,
  DrawingAnchor,
  DrawingKind,
  IndicatorsState,
  MarketSymbol,
  PriceAlert,
  RightPanelTab,
  TimezoneId,
} from './types';

const WORKSPACE_KEY = 'axivon.chart.workspace.v2';
const LEGACY_PREFS_KEY = 'axivon_chart_prefs_v1';
const DRAWINGS_KEY = 'axivon.chart.drawings.v1';
const ALERTS_KEY = 'axivon.chart.alerts.v1';
const NOTES_KEY = 'axivon.chart.notes.v1';

export interface ChartWorkspace {
  version: 2;
  layout: ChartLayout;
  panes: ChartPaneConfig[];
  activePaneIndex: number;
  indicators: IndicatorsState;
  settings: ChartSettings;
  watchlistOpen: boolean;
  rightTab: RightPanelTab;
  favorites: string[];
  magnet: boolean;
  drawingColor: string;
}

export const DEFAULT_CHART_SETTINGS: ChartSettings = {
  priceScaleMode: 'normal',
  showGrid: true,
  showWatermark: true,
  lastPriceLine: true,
  timezone: 'UTC',
};

let paneCounter = 0;

export function createPaneId(): string {
  paneCounter += 1;
  return `pane-${Date.now().toString(36)}-${paneCounter.toString(36)}-${Math.random()
    .toString(36)
    .slice(2, 6)}`;
}

export function createDefaultPane(
  symbolId: string = DEFAULT_SYMBOL_ID,
  timeframe: ChartTimeframe = DEFAULT_TIMEFRAME
): ChartPaneConfig {
  return {
    id: createPaneId(),
    symbolId: getMarketSymbol(symbolId).id,
    timeframe: getTimeframeOption(timeframe).id,
    chartType: 'candles',
    compareSymbolId: null,
  };
}

export function createDefaultWorkspace(): ChartWorkspace {
  return {
    version: 2,
    layout: '1',
    panes: [createDefaultPane()],
    activePaneIndex: 0,
    indicators: createDefaultIndicators(),
    settings: { ...DEFAULT_CHART_SETTINGS },
    watchlistOpen: true,
    rightTab: 'watchlist',
    favorites: ['XAUUSD', 'BTCUSD', 'EURUSD'],
    magnet: false,
    drawingColor: DEFAULT_DRAWING_COLOR,
  };
}

export function requiredPaneCount(layout: ChartLayout): number {
  if (layout === '4') return 4;
  if (layout === '2v' || layout === '2h') return 2;
  return 1;
}

const LAYOUTS: readonly ChartLayout[] = ['1', '2v', '2h', '4'];
const CHART_TYPES: readonly ChartType[] = ['candles', 'heikinAshi', 'bars', 'line', 'area'];
const RIGHT_TABS: readonly RightPanelTab[] = ['watchlist', 'alerts', 'details', 'notes'];
const DRAWING_KINDS: readonly DrawingKind[] = [
  'trendline',
  'ray',
  'hline',
  'vline',
  'fib',
  'rect',
  'text',
  'brush',
  'measure',
  'position',
];

const VALID_SYMBOL_IDS = new Set(MARKET_SYMBOLS.map((symbol) => symbol.id));
const VALID_TIMEFRAMES = new Set(TIMEFRAME_OPTIONS.map((option) => option.id));
const VALID_TIMEZONES = new Set(TIMEZONE_OPTIONS.map((option) => option.id));

function mergeIndicators(input: unknown): IndicatorsState {
  const defaults = createDefaultIndicators();
  if (!input || typeof input !== 'object') return defaults;
  const record = input as Record<string, { enabled?: unknown; params?: Record<string, unknown> }>;
  for (const meta of INDICATOR_CATALOG) {
    const saved = record[meta.id];
    if (!saved) continue;
    const params = { ...meta.defaultParams };
    if (saved.params && typeof saved.params === 'object') {
      for (const def of meta.params) {
        const value = Number(saved.params[def.key]);
        if (Number.isFinite(value)) params[def.key] = Math.max(def.min, Math.min(def.max, value));
      }
    }
    defaults[meta.id] = {
      enabled: typeof saved.enabled === 'boolean' ? saved.enabled : defaults[meta.id].enabled,
      params,
    };
  }
  return defaults;
}

function sanitizeSettings(input: unknown): ChartSettings {
  const defaults = { ...DEFAULT_CHART_SETTINGS };
  if (!input || typeof input !== 'object') return defaults;
  const saved = input as Partial<Record<keyof ChartSettings, unknown>>;
  return {
    priceScaleMode:
      saved.priceScaleMode === 'log' || saved.priceScaleMode === 'percent' || saved.priceScaleMode === 'normal'
        ? saved.priceScaleMode
        : defaults.priceScaleMode,
    showGrid: typeof saved.showGrid === 'boolean' ? saved.showGrid : defaults.showGrid,
    showWatermark: typeof saved.showWatermark === 'boolean' ? saved.showWatermark : defaults.showWatermark,
    lastPriceLine: typeof saved.lastPriceLine === 'boolean' ? saved.lastPriceLine : defaults.lastPriceLine,
    timezone:
      typeof saved.timezone === 'string' && VALID_TIMEZONES.has(saved.timezone as TimezoneId)
        ? (saved.timezone as TimezoneId)
        : defaults.timezone,
  };
}

function sanitizePane(input: unknown, fallback: ChartPaneConfig): ChartPaneConfig {
  if (!input || typeof input !== 'object') return fallback;
  const raw = input as Partial<ChartPaneConfig>;
  const symbolId =
    typeof raw.symbolId === 'string' && VALID_SYMBOL_IDS.has(raw.symbolId) ? raw.symbolId : fallback.symbolId;
  const timeframe =
    typeof raw.timeframe === 'string' && VALID_TIMEFRAMES.has(raw.timeframe as ChartTimeframe)
      ? (raw.timeframe as ChartTimeframe)
      : fallback.timeframe;
  const chartType = CHART_TYPES.includes(raw.chartType as ChartType)
    ? (raw.chartType as ChartType)
    : fallback.chartType;
  const compareSymbolId =
    typeof raw.compareSymbolId === 'string' && VALID_SYMBOL_IDS.has(raw.compareSymbolId)
      ? raw.compareSymbolId
      : null;
  return {
    id: typeof raw.id === 'string' && raw.id ? raw.id : createPaneId(),
    symbolId,
    timeframe,
    chartType,
    compareSymbolId,
  };
}

function sanitizePanes(input: unknown, fallback: ChartPaneConfig): ChartPaneConfig[] {
  if (!Array.isArray(input)) return [fallback];
  const seen = new Set<string>();
  const panes: ChartPaneConfig[] = [];
  for (const item of input.slice(0, 4)) {
    const pane = sanitizePane(item, { ...fallback, id: createPaneId() });
    if (seen.has(pane.id)) pane.id = createPaneId();
    seen.add(pane.id);
    panes.push(pane);
  }
  return panes.length > 0 ? panes : [fallback];
}

function buildInitialUrlWorkspace(): ChartWorkspace {
  const workspace = createDefaultWorkspace();
  if (typeof window === 'undefined') return workspace;
  try {
    const params = new URLSearchParams(window.location.search);
    const rawSymbol = params.get('symbol') ?? params.get('s');
    const rawTf = params.get('tf') ?? params.get('i');
    if (rawSymbol) workspace.panes[0].symbolId = getMarketSymbol(rawSymbol).id;
    if (rawTf) workspace.panes[0].timeframe = getTimeframeOption(rawTf).id;
  } catch {
    // Ignore URL parsing failures.
  }
  return workspace;
}

function loadLegacyWorkspace(): ChartWorkspace | null {
  try {
    const raw = localStorage.getItem(LEGACY_PREFS_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as {
      symbolId?: string;
      timeframe?: string;
      indicators?: Record<string, boolean>;
      watchlistOpen?: boolean;
    };
    const workspace = createDefaultWorkspace();
    workspace.panes[0].symbolId = getMarketSymbol(parsed.symbolId).id;
    workspace.panes[0].timeframe = getTimeframeOption(parsed.timeframe).id;
    if (parsed.indicators && typeof parsed.indicators === 'object') {
      for (const key of ['volume', 'ema20', 'ema50', 'sma200', 'bb'] as const) {
        if (typeof parsed.indicators[key] === 'boolean') {
          workspace.indicators[key].enabled = parsed.indicators[key];
        }
      }
    }
    if (typeof parsed.watchlistOpen === 'boolean') workspace.watchlistOpen = parsed.watchlistOpen;
    return workspace;
  } catch {
    return null;
  }
}

export function loadWorkspace(): ChartWorkspace {
  const fallback = buildInitialUrlWorkspace();
  try {
    const raw = localStorage.getItem(WORKSPACE_KEY);
    if (!raw) {
      return loadLegacyWorkspace() ?? fallback;
    }
    const parsed = JSON.parse(raw) as Partial<ChartWorkspace>;
    const layout = LAYOUTS.includes(parsed.layout as ChartLayout)
      ? (parsed.layout as ChartLayout)
      : fallback.layout;
    const panes = sanitizePanes(parsed.panes, fallback.panes[0]);
    const needed = requiredPaneCount(layout);
    while (panes.length < needed) {
      panes.push({ ...panes[panes.length - 1], id: createPaneId(), compareSymbolId: null });
    }
    if (panes.length > needed) panes.length = needed;

    const rawIndex = Number(parsed.activePaneIndex);
    const activePaneIndex = Number.isFinite(rawIndex) ? Math.max(0, Math.min(panes.length - 1, Math.round(rawIndex))) : 0;

    const favorites = Array.isArray(parsed.favorites)
      ? parsed.favorites.filter((id): id is string => typeof id === 'string' && VALID_SYMBOL_IDS.has(id))
      : fallback.favorites;
    const drawingColor =
      typeof parsed.drawingColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(parsed.drawingColor)
        ? parsed.drawingColor
        : fallback.drawingColor;

    return {
      version: 2,
      layout,
      panes,
      activePaneIndex,
      indicators: mergeIndicators(parsed.indicators),
      settings: sanitizeSettings(parsed.settings),
      watchlistOpen: typeof parsed.watchlistOpen === 'boolean' ? parsed.watchlistOpen : fallback.watchlistOpen,
      rightTab: RIGHT_TABS.includes(parsed.rightTab as RightPanelTab)
        ? (parsed.rightTab as RightPanelTab)
        : fallback.rightTab,
      favorites,
      magnet: typeof parsed.magnet === 'boolean' ? parsed.magnet : fallback.magnet,
      drawingColor,
    };
  } catch {
    return fallback;
  }
}

export function saveWorkspace(workspace: ChartWorkspace): void {
  try {
    localStorage.setItem(WORKSPACE_KEY, JSON.stringify(workspace));
  } catch {
    // Ignore storage errors in restricted environments.
  }
}

export function loadAlerts(): PriceAlert[] {
  try {
    const raw = localStorage.getItem(ALERTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is PriceAlert => {
        if (!item || typeof item !== 'object') return false;
        const alert = item as Partial<PriceAlert>;
        return (
          typeof alert.id === 'string' &&
          typeof alert.symbolId === 'string' &&
          typeof alert.price === 'number' &&
          Number.isFinite(alert.price) &&
          alert.price > 0 &&
          (alert.direction === 'above' || alert.direction === 'below')
        );
      })
      .map((alert) => ({
        ...alert,
        symbolId: getMarketSymbol(alert.symbolId).id,
        note: typeof alert.note === 'string' ? alert.note : '',
        createdAt: Number.isFinite(alert.createdAt) ? alert.createdAt : Date.now(),
        triggeredAt: Number.isFinite(alert.triggeredAt) ? Number(alert.triggeredAt) : null,
      }));
  } catch {
    return [];
  }
}

export function saveAlerts(alerts: readonly PriceAlert[]): void {
  try {
    localStorage.setItem(ALERTS_KEY, JSON.stringify(alerts));
  } catch {
    // Ignore storage errors.
  }
}

export function loadNotes(): Record<string, string> {
  try {
    const raw = localStorage.getItem(NOTES_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object') return {};
    const out: Record<string, string> = {};
    for (const [key, value] of Object.entries(parsed as Record<string, unknown>)) {
      if (typeof value === 'string' && VALID_SYMBOL_IDS.has(key)) out[key] = value;
    }
    return out;
  } catch {
    return {};
  }
}

export function saveNotes(notes: Record<string, string>): void {
  try {
    localStorage.setItem(NOTES_KEY, JSON.stringify(notes));
  } catch {
    // Ignore storage errors.
  }
}

export type DrawingsMap = Record<string, Drawing[]>;

function isValidAnchor(value: unknown): value is DrawingAnchor {
  if (!value || typeof value !== 'object') return false;
  const anchor = value as Partial<DrawingAnchor>;
  return (
    typeof anchor.time === 'number' &&
    Number.isFinite(anchor.time) &&
    typeof anchor.price === 'number' &&
    Number.isFinite(anchor.price)
  );
}

function sanitizeDrawing(value: unknown): Drawing | null {
  if (!value || typeof value !== 'object') return null;
  const raw = value as Partial<Drawing>;
  if (typeof raw.id !== 'string' || !DRAWING_KINDS.includes(raw.kind as DrawingKind)) return null;
  if (!Array.isArray(raw.points) || raw.points.length === 0) return null;
  const points = raw.points.filter(isValidAnchor).map((point) => ({ time: point.time, price: point.price }));
  if (points.length === 0) return null;
  const color = typeof raw.color === 'string' && /^#[0-9a-fA-F]{3,8}$/.test(raw.color) ? raw.color : DEFAULT_DRAWING_COLOR;
  if (!DRAWING_COLORS.some((item) => item.value.toLowerCase() === color.toLowerCase()) && !/^#[0-9a-fA-F]{6}$/.test(color)) {
    return null;
  }
  return {
    id: raw.id,
    kind: raw.kind as DrawingKind,
    points,
    color,
    ...(typeof raw.text === 'string' ? { text: raw.text } : {}),
    ...(typeof raw.lineWidth === 'number' && Number.isFinite(raw.lineWidth) ? { lineWidth: raw.lineWidth } : {}),
    createdAt: Number.isFinite(raw.createdAt) ? Number(raw.createdAt) : Date.now(),
  };
}

export function loadDrawingsMap(): DrawingsMap {
  try {
    const raw = localStorage.getItem(DRAWINGS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object') return {};
    const out: DrawingsMap = {};
    for (const [key, value] of Object.entries(parsed as Record<string, unknown>)) {
      if (!Array.isArray(value)) continue;
      const [symbolId, timeframe, extra] = key.split(':');
      if (extra !== undefined || !VALID_SYMBOL_IDS.has(symbolId) || !VALID_TIMEFRAMES.has(timeframe as ChartTimeframe)) {
        continue;
      }
      const drawings = value.map(sanitizeDrawing).filter((item): item is Drawing => item !== null);
      if (drawings.length > 0) out[key] = drawings;
    }
    return out;
  } catch {
    return {};
  }
}

export function saveDrawingsMap(map: DrawingsMap): void {
  try {
    localStorage.setItem(DRAWINGS_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage errors.
  }
}

export function symbolById(symbolId: string): MarketSymbol {
  return getMarketSymbol(symbolId);
}
