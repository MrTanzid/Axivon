import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useApp } from '../data/AppContext';
import { ChartTopBar } from '../components/chart/ChartTopBar';
import { ChartPane, type ChartPaneHandle } from '../components/chart/ChartPane';
import { DrawingToolbar } from '../components/chart/DrawingToolbar';
import { RangeFooter } from '../components/chart/RangeFooter';
import { RightPanel } from '../components/chart/RightPanel';
import {
  AlertModal,
  IndicatorsModal,
  SettingsModal,
  ShortcutsModal,
} from '../components/chart/ChartModals';
import {
  rangeEquals,
  type CrosshairSync,
  type LogicalRangeLike,
  type PaneRangeRequest,
  type PaneRuntimeState,
  type RangeSync,
} from '../components/chart/paneUtils';
import { fetchWatchlistQuotes } from '../chart/marketService';
import { getThemePalette } from '../chart/palette';
import {
  formatChartPrice,
  getMarketSymbol,
  getRangeSpanMs,
  getTimeframeOption,
  MARKET_SYMBOLS,
  TIMEFRAME_OPTIONS,
  type RangePreset,
} from '../chart/symbols';
import {
  createPaneId,
  loadAlerts,
  loadDrawingsMap,
  loadNotes,
  loadWorkspace,
  requiredPaneCount,
  saveAlerts,
  saveDrawingsMap,
  saveNotes,
  saveWorkspace,
  type ChartWorkspace,
  type DrawingsMap,
} from '../chart/storage';
import type {
  ChartLayout,
  ChartPaneConfig,
  ChartSettings,
  ChartTimeframe,
  ChartType,
  Drawing,
  DrawingTool,
  IndicatorId,
  OhlcCandle,
  PriceAlert,
  RightPanelTab,
  TickerQuote,
  TimezoneId,
} from '../chart/types';

const EMPTY_DRAWINGS: Drawing[] = [];
const EMPTY_PANES: ChartPaneConfig[] = [];

type ModalId = 'settings' | 'indicators' | 'alert' | 'shortcuts' | null;

interface DrawingSelection {
  key: string;
  id: string;
}

interface HistoryEntry {
  undo: Drawing[][];
  redo: Drawing[][];
}

function sameRuntimeState(a: PaneRuntimeState | undefined, b: PaneRuntimeState): boolean {
  if (!a) return false;
  if (
    a.venue !== b.venue ||
    a.streamStatus !== b.streamStatus ||
    a.loading !== b.loading ||
    a.loadingOlder !== b.loadingOlder ||
    a.error !== b.error ||
    a.barCount !== b.barCount ||
    a.visibleBarCount !== b.visibleBarCount ||
    a.replayActive !== b.replayActive ||
    a.replayIndex !== b.replayIndex ||
    a.replayTotal !== b.replayTotal ||
    a.replayPlaying !== b.replayPlaying
  ) {
    return false;
  }
  const ca = a.lastCandle;
  const cb = b.lastCandle;
  if (ca === cb) return true;
  if (!ca || !cb) return false;
  return (
    ca.time === cb.time &&
    ca.open === cb.open &&
    ca.high === cb.high &&
    ca.low === cb.low &&
    ca.close === cb.close &&
    ca.volume === cb.volume
  );
}

/** Apply valid `?symbol=` / `?tf=` deep-link params to the active pane before first render. */
function loadInitialWorkspace(): ChartWorkspace {
  const base = loadWorkspace();
  try {
    const params = new URLSearchParams(window.location.search);
    const symbolParam = params.get('symbol')?.trim();
    const tfParam = params.get('tf')?.trim();
    if (!symbolParam && !tfParam) return base;
    const activeIndex = Math.min(Math.max(0, base.activePaneIndex), base.panes.length - 1);
    const activePane = base.panes[activeIndex];
    if (!activePane) return base;
    const symbolMatch = symbolParam
      ? MARKET_SYMBOLS.find((symbol) => symbol.id.toUpperCase() === symbolParam.toUpperCase())
      : undefined;
    const tfMatch = tfParam
      ? TIMEFRAME_OPTIONS.find((option) => option.id.toLowerCase() === tfParam.toLowerCase())
      : undefined;
    const symbolId = symbolMatch?.id ?? activePane.symbolId;
    const timeframe = tfMatch?.id ?? activePane.timeframe;
    if (symbolId === activePane.symbolId && timeframe === activePane.timeframe) return base;
    return {
      ...base,
      panes: base.panes.map((pane, index) =>
        index === activeIndex ? { ...pane, symbolId, timeframe } : pane
      ),
    };
  } catch {
    return base;
  }
}

export function ChartsPage() {
  const { resolvedTheme, pushToast } = useApp();
  const rootRef = useRef<HTMLElement>(null);

  const [workspace, setWorkspace] = useState<ChartWorkspace>(() => loadInitialWorkspace());
  const [drawingsMap, setDrawingsMap] = useState<DrawingsMap>(() => loadDrawingsMap());
  const [alerts, setAlerts] = useState<PriceAlert[]>(() => loadAlerts());
  const [notes, setNotes] = useState<Record<string, string>>(() => loadNotes());
  const [quotes, setQuotes] = useState<Record<string, TickerQuote>>({});
  const [paneStates, setPaneStates] = useState<Record<string, PaneRuntimeState>>({});
  const [activeTool, setActiveTool] = useState<DrawingTool>('cursor');
  const [selection, setSelection] = useState<DrawingSelection | null>(null);
  const [syncCrosshair, setSyncCrosshair] = useState<CrosshairSync | null>(null);
  const [syncRange, setSyncRange] = useState<RangeSync | null>(null);
  const [rangeRequest, setRangeRequest] = useState<PaneRangeRequest | null>(null);
  const [historyTick, setHistoryTick] = useState(0);
  const [modal, setModal] = useState<ModalId>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [refreshNonce, setRefreshNonce] = useState(0);
  const [mobilePanelOpen, setMobilePanelOpen] = useState(false);
  const [isDesktop, setIsDesktop] = useState(
    () => typeof window !== 'undefined' && window.matchMedia('(min-width: 1024px)').matches
  );

  const paneRefs = useRef<Record<string, ChartPaneHandle | null>>({});
  const historyRef = useRef<Record<string, HistoryEntry>>({});
  const rangeRequestIdRef = useRef(0);

  const workspaceRef = useRef(workspace);
  workspaceRef.current = workspace;
  const drawingsMapRef = useRef(drawingsMap);
  drawingsMapRef.current = drawingsMap;
  const alertsRef = useRef(alerts);
  alertsRef.current = alerts;
  const paneStatesRef = useRef(paneStates);
  paneStatesRef.current = paneStates;
  const selectionRef = useRef(selection);
  selectionRef.current = selection;
  const activeToolRef = useRef(activeTool);
  activeToolRef.current = activeTool;

  const palette = useMemo(() => getThemePalette(resolvedTheme), [resolvedTheme]);

  const safeActiveIndex = Math.min(Math.max(0, workspace.activePaneIndex), workspace.panes.length - 1);
  const activePaneConfig = workspace.panes[safeActiveIndex] ?? workspace.panes[0];
  const activeSymbol = useMemo(() => getMarketSymbol(activePaneConfig?.symbolId), [activePaneConfig?.symbolId]);
  const activeKey = activePaneConfig ? `${activePaneConfig.symbolId}:${activePaneConfig.timeframe}` : '';
  const activeKeyRef = useRef(activeKey);
  activeKeyRef.current = activeKey;
  const activePaneIdRef = useRef(activePaneConfig?.id ?? '');
  activePaneIdRef.current = activePaneConfig?.id ?? '';

  const activePaneState = activePaneConfig ? paneStates[activePaneConfig.id] ?? null : null;
  const activeQuote = quotes[activeSymbol.coin];
  const activeDrawings = drawingsMap[activeKey] ?? EMPTY_DRAWINGS;
  const activeHistory = historyRef.current[activeKey];
  const canUndo = (activeHistory?.undo.length ?? 0) > 0;
  const canRedo = (activeHistory?.redo.length ?? 0) > 0;
  void historyTick;
  const activeSelectedId =
    selection && selection.key === activeKey && activeDrawings.some((drawing) => drawing.id === selection.id)
      ? selection.id
      : null;
  const replayActive = Boolean(activePaneState?.replayActive);
  const activeSymbolAlertCount = alerts.filter(
    (alert) => alert.symbolId === activeSymbol.id && !alert.triggeredAt
  ).length;

  // ---------------------------------------------------------------------------
  // Persistence
  // ---------------------------------------------------------------------------
  useEffect(() => {
    saveWorkspace(workspace);
  }, [workspace]);

  useEffect(() => {
    saveDrawingsMap(drawingsMap);
  }, [drawingsMap]);

  useEffect(() => {
    saveAlerts(alerts);
  }, [alerts]);

  useEffect(() => {
    saveNotes(notes);
  }, [notes]);

  // Reflect the active chart in the URL for deep-linking and reloads.
  useEffect(() => {
    if (!activePaneConfig) return;
    try {
      const url = new URL(window.location.href);
      if (
        url.searchParams.get('symbol') !== activePaneConfig.symbolId ||
        url.searchParams.get('tf') !== activePaneConfig.timeframe
      ) {
        url.searchParams.set('symbol', activePaneConfig.symbolId);
        url.searchParams.set('tf', activePaneConfig.timeframe);
        window.history.replaceState({}, '', `${url.pathname}${url.search}${url.hash}`);
      }
    } catch {
      // Ignore history failures.
    }
  }, [activePaneConfig]);

  // Desktop/mobile breakpoint tracking.
  useEffect(() => {
    const media = window.matchMedia('(min-width: 1024px)');
    const onChange = () => setIsDesktop(media.matches);
    onChange();
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    const onChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onChange);
    return () => document.removeEventListener('fullscreenchange', onChange);
  }, []);

  // Watchlist quotes: REST snapshot refreshed periodically; live candles refine it.
  useEffect(() => {
    const controller = new AbortController();
    const load = () => {
      fetchWatchlistQuotes(controller.signal)
        .then((snapshot) => {
          if (controller.signal.aborted) return;
          setQuotes((prev) => ({ ...prev, ...snapshot }));
        })
        .catch(() => {
          // Quotes are best-effort; charts still work without them.
        });
    };
    load();
    const timer = window.setInterval(load, 30_000);
    return () => {
      controller.abort();
      window.clearInterval(timer);
    };
  }, []);

  // ---------------------------------------------------------------------------
  // Workspace mutations
  // ---------------------------------------------------------------------------
  const updateActivePane = useCallback((updater: (pane: ChartPaneConfig) => ChartPaneConfig) => {
    setWorkspace((prev) => {
      const index = Math.min(Math.max(0, prev.activePaneIndex), prev.panes.length - 1);
      const pane = prev.panes[index];
      if (!pane) return prev;
      const nextPane = updater(pane);
      if (nextPane === pane) return prev;
      return {
        ...prev,
        panes: prev.panes.map((item, i) => (i === index ? nextPane : item)),
      };
    });
  }, []);

  const handleSelectSymbol = useCallback((id: string) => {
    const symbolId = getMarketSymbol(id).id;
    setRangeRequest(null);
    setWorkspace((prev) => {
      const index = Math.min(Math.max(0, prev.activePaneIndex), prev.panes.length - 1);
      const pane = prev.panes[index];
      if (!pane || pane.symbolId === symbolId) return prev;
      return {
        ...prev,
        panes: prev.panes.map((item, i) =>
          i === index
            ? {
                ...item,
                symbolId,
                compareSymbolId: item.compareSymbolId === symbolId ? null : item.compareSymbolId,
              }
            : item
        ),
      };
    });
    setMobilePanelOpen(false);
  }, []);

  const handleSelectTimeframe = useCallback(
    (tf: ChartTimeframe) => {
      const nextTf = getTimeframeOption(tf).id;
      setRangeRequest(null);
      setSyncRange(null);
      updateActivePane((pane) => (pane.timeframe === nextTf ? pane : { ...pane, timeframe: nextTf }));
    },
    [updateActivePane]
  );

  const handleSelectChartType = useCallback(
    (type: ChartType) => {
      updateActivePane((pane) => (pane.chartType === type ? pane : { ...pane, chartType: type }));
    },
    [updateActivePane]
  );

  const handleSetCompare = useCallback(
    (symbolId: string | null) => {
      const normalized = symbolId ? getMarketSymbol(symbolId).id : null;
      updateActivePane((pane) =>
        pane.compareSymbolId === normalized ? pane : { ...pane, compareSymbolId: normalized }
      );
    },
    [updateActivePane]
  );

  const handleLayoutChange = useCallback((layout: ChartLayout) => {
    setWorkspace((prev) => {
      if (prev.layout === layout) return prev;
      const needed = requiredPaneCount(layout);
      const panes = [...prev.panes];
      const activeIndex = Math.min(Math.max(0, prev.activePaneIndex), panes.length - 1);
      while (panes.length < needed) {
        const source = panes[activeIndex] ?? panes[panes.length - 1] ?? EMPTY_PANES[0];
        panes.push({
          ...(source ?? {
            id: createPaneId(),
            symbolId: 'XAUUSD',
            timeframe: '15m',
            chartType: 'candles',
            compareSymbolId: null,
          }),
          id: createPaneId(),
          compareSymbolId: null,
        });
      }
      if (panes.length > needed) panes.length = needed;
      return {
        ...prev,
        layout,
        panes,
        activePaneIndex: Math.min(activeIndex, panes.length - 1),
      };
    });
  }, []);

  const handleTimezoneChange = useCallback((timezone: TimezoneId) => {
    setWorkspace((prev) => ({ ...prev, settings: { ...prev.settings, timezone } }));
  }, []);

  const handleSettingsChange = useCallback((patch: Partial<ChartSettings>) => {
    setWorkspace((prev) => ({ ...prev, settings: { ...prev.settings, ...patch } }));
  }, []);

  const handleToggleIndicator = useCallback((id: IndicatorId) => {
    setWorkspace((prev) => {
      const current = prev.indicators[id];
      return {
        ...prev,
        indicators: {
          ...prev.indicators,
          [id]: { ...current, enabled: !current.enabled },
        },
      };
    });
  }, []);

  const handleSetIndicatorEnabled = useCallback((id: IndicatorId, enabled: boolean) => {
    setWorkspace((prev) => ({
      ...prev,
      indicators: {
        ...prev.indicators,
        [id]: { ...prev.indicators[id], enabled },
      },
    }));
  }, []);

  const handleUpdateIndicatorParams = useCallback((id: IndicatorId, params: Record<string, number>) => {
    setWorkspace((prev) => ({
      ...prev,
      indicators: {
        ...prev.indicators,
        [id]: { ...prev.indicators[id], params },
      },
    }));
  }, []);

  const handleToggleRightPanel = useCallback(() => {
    if (isDesktop) {
      setWorkspace((prev) => ({ ...prev, watchlistOpen: !prev.watchlistOpen }));
    } else {
      setMobilePanelOpen((open) => !open);
    }
  }, [isDesktop]);

  const handleCloseRightPanel = useCallback(() => {
    if (isDesktop) {
      setWorkspace((prev) => ({ ...prev, watchlistOpen: false }));
    } else {
      setMobilePanelOpen(false);
    }
  }, [isDesktop]);

  const handleRightTabChange = useCallback((tab: RightPanelTab) => {
    setWorkspace((prev) => ({ ...prev, rightTab: tab, watchlistOpen: true }));
  }, []);

  const handleToggleFavorite = useCallback((id: string) => {
    setWorkspace((prev) => {
      const exists = prev.favorites.includes(id);
      return {
        ...prev,
        favorites: exists ? prev.favorites.filter((item) => item !== id) : [...prev.favorites, id],
      };
    });
  }, []);

  const handleNoteChange = useCallback((symbolId: string, value: string) => {
    setNotes((prev) => ({ ...prev, [symbolId]: value }));
  }, []);

  // ---------------------------------------------------------------------------
  // Drawings: immutable maps + per-symbol/timeframe undo stacks
  // ---------------------------------------------------------------------------
  const commitDrawings = useCallback((key: string, updater: (current: Drawing[]) => Drawing[]) => {
    const current = drawingsMapRef.current[key] ?? EMPTY_DRAWINGS;
    const next = updater(current);
    if (next === current) return;
    if (next.length === current.length && next.every((item, i) => item === current[i])) return;
    const history = historyRef.current[key] ?? { undo: [], redo: [] };
    historyRef.current[key] = history;
    history.undo.push(current);
    if (history.undo.length > 60) history.undo.shift();
    history.redo = [];
    const nextMap = { ...drawingsMapRef.current };
    if (next.length === 0) delete nextMap[key];
    else nextMap[key] = next;
    drawingsMapRef.current = nextMap;
    setDrawingsMap(nextMap);
    setHistoryTick((tick) => tick + 1);
  }, []);

  const handleActivatePane = useCallback((paneId: string) => {
    setWorkspace((prev) => {
      const index = prev.panes.findIndex((pane) => pane.id === paneId);
      if (index < 0 || index === prev.activePaneIndex) return prev;
      return { ...prev, activePaneIndex: index };
    });
  }, []);

  const keyForPane = useCallback((paneId: string): string | null => {
    const pane = workspaceRef.current.panes.find((item) => item.id === paneId);
    return pane ? `${pane.symbolId}:${pane.timeframe}` : null;
  }, []);

  const handleSelectDrawing = useCallback(
    (paneId: string, drawingId: string | null) => {
      if (drawingId === null) {
        setSelection(null);
        return;
      }
      const key = keyForPane(paneId);
      if (!key) return;
      setSelection({ key, id: drawingId });
    },
    [keyForPane]
  );

  const handleCreateDrawing = useCallback(
    (paneId: string, drawing: Drawing) => {
      const key = keyForPane(paneId);
      if (!key) return;
      commitDrawings(key, (current) => [...current, drawing]);
      setSelection({ key, id: drawing.id });
    },
    [commitDrawings, keyForPane]
  );

  const handleUpdateDrawing = useCallback(
    (paneId: string, drawingId: string, patch: Partial<Drawing>) => {
      const key = keyForPane(paneId);
      if (!key) return;
      commitDrawings(key, (current) => {
        let changed = false;
        const next = current.map((drawing) => {
          if (drawing.id !== drawingId) return drawing;
          changed = true;
          return {
            ...drawing,
            ...patch,
            id: drawing.id,
            createdAt: drawing.createdAt,
            points: patch.points ? patch.points.map((point) => ({ ...point })) : drawing.points,
          };
        });
        return changed ? next : current;
      });
    },
    [commitDrawings, keyForPane]
  );

  const handleUndo = useCallback(() => {
    const key = activeKeyRef.current;
    const history = historyRef.current[key];
    if (!history || history.undo.length === 0) return;
    const current = drawingsMapRef.current[key] ?? EMPTY_DRAWINGS;
    const previous = history.undo.pop() as Drawing[];
    history.redo.push(current);
    const nextMap = { ...drawingsMapRef.current };
    if (previous.length === 0) delete nextMap[key];
    else nextMap[key] = previous;
    drawingsMapRef.current = nextMap;
    setDrawingsMap(nextMap);
    setHistoryTick((tick) => tick + 1);
  }, []);

  const handleRedo = useCallback(() => {
    const key = activeKeyRef.current;
    const history = historyRef.current[key];
    if (!history || history.redo.length === 0) return;
    const current = drawingsMapRef.current[key] ?? EMPTY_DRAWINGS;
    const next = history.redo.pop() as Drawing[];
    history.undo.push(current);
    const nextMap = { ...drawingsMapRef.current };
    if (next.length === 0) delete nextMap[key];
    else nextMap[key] = next;
    drawingsMapRef.current = nextMap;
    setDrawingsMap(nextMap);
    setHistoryTick((tick) => tick + 1);
  }, []);

  const handleDeleteSelected = useCallback(() => {
    const selected = selectionRef.current;
    if (!selected) return;
    commitDrawings(selected.key, (current) => {
      if (!current.some((drawing) => drawing.id === selected.id)) return current;
      return current.filter((drawing) => drawing.id !== selected.id);
    });
    setSelection(null);
  }, [commitDrawings]);

  const handleClearAll = useCallback(() => {
    const key = activeKeyRef.current;
    commitDrawings(key, (current) => (current.length === 0 ? current : []));
    setSelection(null);
  }, [commitDrawings]);

  // ---------------------------------------------------------------------------
  // Chart callbacks
  // ---------------------------------------------------------------------------
  const handleRangeRequestHandled = useCallback((requestId: number) => {
    setRangeRequest((current) => (current && current.id === requestId ? null : current));
  }, []);

  const handlePaneState = useCallback((paneId: string, state: PaneRuntimeState) => {
    setPaneStates((prev) => {
      if (sameRuntimeState(prev[paneId], state)) return prev;
      return { ...prev, [paneId]: state };
    });
  }, []);

  const handleCrosshairSync = useCallback(
    (paneId: string, time: number | null, _candle: OhlcCandle | null) => {
      if (time === null) {
        setSyncCrosshair((prev) => (prev ? null : prev));
        return;
      }
      setSyncCrosshair((prev) =>
        prev && prev.time === time && prev.source === paneId ? prev : { time, source: paneId }
      );
    },
    []
  );

  const handleVisibleRangeSync = useCallback(
    (paneId: string, timeframe: ChartTimeframe, range: LogicalRangeLike) => {
      setSyncRange((prev) => {
        if (
          prev &&
          prev.source === paneId &&
          prev.timeframe === timeframe &&
          rangeEquals(prev.range, range)
        ) {
          return prev;
        }
        return { range, source: paneId, timeframe };
      });
    },
    []
  );

  const handlePrice = useCallback(
    (symbolId: string, price: number, _time: number) => {
      const symbol = getMarketSymbol(symbolId);
      setQuotes((prev) => {
        const current = prev[symbol.coin];
        if (current && current.price === price) return prev;
        const prevDay = current?.prevDayPrice ?? price;
        return {
          ...prev,
          [symbol.coin]: {
            coin: symbol.coin,
            price,
            prevDayPrice: prevDay,
            changePct: prevDay > 0 ? ((price - prevDay) / prevDay) * 100 : current?.changePct ?? null,
            dayVolume: current?.dayVolume ?? 0,
          },
        };
      });

      const triggered: PriceAlert[] = [];
      const now = Date.now();
      const nextAlerts = alertsRef.current.map((alert) => {
        if (alert.triggeredAt || alert.symbolId !== symbolId) return alert;
        const hit = alert.direction === 'above' ? price >= alert.price : price <= alert.price;
        if (!hit) return alert;
        const updated: PriceAlert = { ...alert, triggeredAt: now };
        triggered.push(updated);
        return updated;
      });
      if (triggered.length > 0) {
        alertsRef.current = nextAlerts;
        setAlerts(nextAlerts);
        for (const alert of triggered) {
          pushToast(
            `${symbol.label} crossed ${alert.direction} ${formatChartPrice(alert.price, symbol.decimals)}${
              alert.note ? ` · ${alert.note}` : ''
            }`,
            'success'
          );
        }
      }
    },
    [pushToast]
  );

  const handleSelectRange = useCallback((preset: RangePreset) => {
    const current = workspaceRef.current;
    const index = Math.min(Math.max(0, current.activePaneIndex), current.panes.length - 1);
    const pane = current.panes[index];
    if (!pane) return;
    const spanMs = getRangeSpanMs(preset);
    let nextTf = pane.timeframe;
    if (spanMs !== null) {
      const bars = spanMs / getTimeframeOption(pane.timeframe).ms;
      if (bars > 1500) nextTf = preset.suggestedTf;
    }
    if (nextTf !== pane.timeframe) {
      setWorkspace((prev) => ({
        ...prev,
        panes: prev.panes.map((item, i) => (i === index ? { ...item, timeframe: nextTf } : item)),
      }));
    }
    rangeRequestIdRef.current += 1;
    setRangeRequest({
      id: rangeRequestIdRef.current,
      key: `${pane.symbolId}:${nextTf}`,
      spanMs,
      exitReplay: true,
    });
  }, []);

  // Alerts
  const handleCreateAlert = useCallback(
    (input: { price: number; direction: PriceAlert['direction']; note: string }) => {
      const current = workspaceRef.current;
      const index = Math.min(Math.max(0, current.activePaneIndex), current.panes.length - 1);
      const pane = current.panes[index];
      if (!pane) return;
      const symbol = getMarketSymbol(pane.symbolId);
      const alert: PriceAlert = {
        id: `al_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
        symbolId: symbol.id,
        price: input.price,
        direction: input.direction,
        note: input.note,
        createdAt: Date.now(),
        triggeredAt: null,
      };
      const next = [...alertsRef.current, alert];
      alertsRef.current = next;
      setAlerts(next);
      setModal(null);
      pushToast(
        `Alert set: ${symbol.label} ${alert.direction} ${formatChartPrice(alert.price, symbol.decimals)}`,
        'success'
      );
    },
    [pushToast]
  );

  const handleRemoveAlert = useCallback((id: string) => {
    const next = alertsRef.current.filter((alert) => alert.id !== id);
    alertsRef.current = next;
    setAlerts(next);
  }, []);

  // ---------------------------------------------------------------------------
  // Imperative chart controls
  // ---------------------------------------------------------------------------
  const getActiveHandle = useCallback((): ChartPaneHandle | null => {
    const id = activePaneIdRef.current;
    return id ? paneRefs.current[id] ?? null : null;
  }, []);

  const handleReplayToggle = useCallback(() => {
    const handle = getActiveHandle();
    const paneId = activePaneIdRef.current;
    if (!handle || !paneId) return;
    if (paneStatesRef.current[paneId]?.replayActive) handle.stopReplay();
    else handle.startReplay();
  }, [getActiveHandle]);

  const handleRefresh = useCallback(() => {
    setRangeRequest(null);
    setSyncCrosshair(null);
    setSyncRange(null);
    setRefreshNonce((nonce) => nonce + 1);
  }, []);

  const handleToggleFullscreen = useCallback(() => {
    try {
      if (document.fullscreenElement) {
        const result = document.exitFullscreen?.();
        if (result && typeof result.catch === 'function') void result.catch(() => {});
      } else {
        const result = rootRef.current?.requestFullscreen?.();
        if (result && typeof result.catch === 'function') void result.catch(() => {});
      }
    } catch {
      // Fullscreen may be blocked by the browser.
    }
  }, []);

  const handleScreenshot = useCallback(() => {
    const handle = getActiveHandle();
    const canvas = handle?.screenshot() ?? null;
    if (!canvas) {
      pushToast('Unable to capture the chart screenshot.', 'warning');
      return;
    }
    const pane = activePaneConfig;
    canvas.toBlob((blob) => {
      if (!blob) {
        pushToast('Unable to save the screenshot.', 'warning');
        return;
      }
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `${pane?.symbolId ?? 'chart'}_${pane?.timeframe ?? ''}_${new Date()
        .toISOString()
        .replace(/[:.]/g, '-')}.png`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      pushToast('Chart screenshot saved.', 'success');
    }, 'image/png');
  }, [activePaneConfig, getActiveHandle, pushToast]);

  // Keyboard shortcuts.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (modal) return;
      const target = event.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || target?.isContentEditable) return;
      const key = event.key.toLowerCase();

      if (event.altKey && !event.ctrlKey && !event.metaKey && key === 'g') {
        event.preventDefault();
        handleReplayToggle();
        return;
      }
      if (event.altKey && !event.ctrlKey && !event.metaKey && key === 'r') {
        event.preventDefault();
        getActiveHandle()?.resetView();
        return;
      }
      if (event.altKey && event.shiftKey && event.key === 'ArrowRight') {
        event.preventDefault();
        getActiveHandle()?.jumpToLatest();
        return;
      }
      if ((event.ctrlKey || event.metaKey) && key === 'z') {
        event.preventDefault();
        if (event.shiftKey) handleRedo();
        else handleUndo();
        return;
      }
      if ((event.ctrlKey || event.metaKey) && key === 'y') {
        event.preventDefault();
        handleRedo();
        return;
      }
      if (event.key === 'Escape') {
        if (activeToolRef.current !== 'cursor') setActiveTool('cursor');
        setSelection(null);
        const paneId = activePaneIdRef.current;
        if (paneId && paneStatesRef.current[paneId]?.replayActive) getActiveHandle()?.stopReplay();
        return;
      }
      if (event.key === 'Delete' || event.key === 'Backspace') {
        if (selectionRef.current) {
          event.preventDefault();
          handleDeleteSelected();
        }
        return;
      }
      if (
        (event.key === 'ArrowLeft' || event.key === 'ArrowRight') &&
        !event.altKey &&
        !event.ctrlKey &&
        !event.metaKey
      ) {
        const paneId = activePaneIdRef.current;
        if (paneId && paneStatesRef.current[paneId]?.replayActive) {
          event.preventDefault();
          getActiveHandle()?.replayStep(event.key === 'ArrowLeft' ? -1 : 1);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [modal, handleReplayToggle, getActiveHandle, handleRedo, handleUndo, handleDeleteSelected]);

  // ---------------------------------------------------------------------------
  // Render
  // ---------------------------------------------------------------------------
  const layoutClass =
    workspace.layout === '2v'
      ? 'grid grid-cols-2 grid-rows-1'
      : workspace.layout === '2h'
        ? 'grid grid-cols-1 grid-rows-2'
        : workspace.layout === '4'
          ? 'grid grid-cols-2 grid-rows-2'
          : 'grid grid-cols-1 grid-rows-1';

  const rightPanel = (
    <RightPanel
      tab={workspace.rightTab}
      onTabChange={handleRightTabChange}
      activeSymbol={activeSymbol}
      activeTimeframe={activePaneConfig?.timeframe ?? '15m'}
      activeChartType={activePaneConfig?.chartType ?? 'candles'}
      activePaneState={activePaneState}
      activeDrawingCount={activeDrawings.length}
      indicators={workspace.indicators}
      quotes={quotes}
      favorites={workspace.favorites}
      alerts={alerts}
      notes={notes}
      onSelectSymbol={handleSelectSymbol}
      onToggleFavorite={handleToggleFavorite}
      onNewAlert={() => setModal('alert')}
      onRemoveAlert={handleRemoveAlert}
      onNoteChange={handleNoteChange}
      onClose={handleCloseRightPanel}
    />
  );

  return (
    <section
      ref={rootRef}
      aria-label="AXIVON Live Market Charts"
      className="flex h-full min-h-0 w-full flex-col overflow-hidden"
      style={{ backgroundColor: 'var(--bg-surface)', color: 'var(--text-primary)' }}
    >
      <ChartTopBar
        symbol={activeSymbol}
        timeframe={activePaneConfig?.timeframe ?? '15m'}
        chartType={activePaneConfig?.chartType ?? 'candles'}
        compareSymbolId={activePaneConfig?.compareSymbolId ?? null}
        indicators={workspace.indicators}
        layout={workspace.layout}
        quote={activeQuote}
        alertCount={activeSymbolAlertCount}
        isFullscreen={isFullscreen}
        replayActive={replayActive}
        rightPanelOpen={isDesktop ? workspace.watchlistOpen : mobilePanelOpen}
        canUndo={canUndo}
        canRedo={canRedo}
        palette={palette}
        onSelectSymbol={handleSelectSymbol}
        onSelectTimeframe={handleSelectTimeframe}
        onSelectChartType={handleSelectChartType}
        onToggleIndicator={handleToggleIndicator}
        onOpenIndicators={() => setModal('indicators')}
        onSetCompare={handleSetCompare}
        onOpenAlerts={() => {
          setWorkspace((prev) => ({ ...prev, rightTab: 'alerts' }));
          if (isDesktop) setWorkspace((prev) => ({ ...prev, watchlistOpen: true }));
          else setMobilePanelOpen(true);
        }}
        onOpenSettings={() => setModal('settings')}
        onOpenShortcuts={() => setModal('shortcuts')}
        onLayoutChange={handleLayoutChange}
        onReplayToggle={handleReplayToggle}
        onScreenshot={handleScreenshot}
        onToggleFullscreen={handleToggleFullscreen}
        onToggleRightPanel={handleToggleRightPanel}
        onRefresh={handleRefresh}
        onResetView={() => getActiveHandle()?.resetView()}
        onUndo={handleUndo}
        onRedo={handleRedo}
      />

      <div className="relative flex min-h-0 flex-1 overflow-hidden">
        <div className="relative min-h-0 min-w-0 flex-1 overflow-hidden">
          <div
            className={`${layoutClass} h-full min-h-0 w-full`}
            style={{ gap: '1px', backgroundColor: 'var(--border)' }}
          >
            {workspace.panes.map((pane, index) => {
              const paneSymbol = getMarketSymbol(pane.symbolId);
              const paneKey = `${pane.symbolId}:${pane.timeframe}`;
              return (
                <div
                  key={`${pane.id}:${refreshNonce}`}
                  className="relative h-full min-h-0 min-w-0 overflow-hidden"
                  style={{ backgroundColor: palette.background }}
                >
                  <ChartPane
                    ref={(handle) => {
                      if (handle) paneRefs.current[pane.id] = handle;
                      else delete paneRefs.current[pane.id];
                    }}
                    pane={pane}
                    active={index === workspace.activePaneIndex}
                    symbol={paneSymbol}
                    indicators={workspace.indicators}
                    settings={workspace.settings}
                    palette={palette}
                    drawings={drawingsMap[paneKey] ?? EMPTY_DRAWINGS}
                    selectedDrawingId={selection && selection.key === paneKey ? selection.id : null}
                    activeTool={activeTool}
                    magnet={workspace.magnet}
                    drawingColor={workspace.drawingColor}
                    alerts={alerts}
                    rangeRequest={rangeRequest}
                    syncCrosshair={syncCrosshair}
                    syncRange={syncRange}
                    onActivate={handleActivatePane}
                    onSelectDrawing={handleSelectDrawing}
                    onCreateDrawing={handleCreateDrawing}
                    onUpdateDrawing={handleUpdateDrawing}
                    onCrosshairSync={handleCrosshairSync}
                    onVisibleRangeSync={handleVisibleRangeSync}
                    onPrice={handlePrice}
                    onRangeRequestHandled={handleRangeRequestHandled}
                    onPaneState={handlePaneState}
                  />
                </div>
              );
            })}
          </div>

          <DrawingToolbar
            activeTool={activeTool}
            onToolChange={setActiveTool}
            color={workspace.drawingColor}
            onColorChange={(color) => setWorkspace((prev) => ({ ...prev, drawingColor: color }))}
            magnet={workspace.magnet}
            onMagnetToggle={() => setWorkspace((prev) => ({ ...prev, magnet: !prev.magnet }))}
            canUndo={canUndo}
            canRedo={canRedo}
            onUndo={handleUndo}
            onRedo={handleRedo}
            hasSelection={Boolean(activeSelectedId)}
            onDeleteSelected={handleDeleteSelected}
            onClearAll={handleClearAll}
            palette={palette}
          />
        </div>

        {workspace.watchlistOpen && (
          <aside
            aria-label="Market panel"
            className="hidden h-full w-72 shrink-0 border-l lg:block"
            style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg-app)' }}
          >
            {rightPanel}
          </aside>
        )}

        {mobilePanelOpen && !isDesktop && (
          <div
            className="fixed inset-0 z-[70] flex justify-end lg:hidden"
            role="dialog"
            aria-modal="true"
            aria-label="Market panel"
          >
            <div
              className="fixed inset-0 bg-black/55 backdrop-blur-xs"
              onClick={() => setMobilePanelOpen(false)}
              aria-hidden="true"
            />
            <aside
              className="relative z-10 h-full w-80 max-w-[88vw] border-l shadow-2xl"
              style={{ backgroundColor: 'var(--bg-app)', borderColor: 'var(--border)' }}
            >
              {rightPanel}
            </aside>
          </div>
        )}
      </div>

      <RangeFooter
        onSelectPreset={handleSelectRange}
        timezone={workspace.settings.timezone}
        onTimezoneChange={handleTimezoneChange}
        activePaneState={activePaneState}
      />

      {modal === 'settings' && (
        <SettingsModal
          settings={workspace.settings}
          onChange={handleSettingsChange}
          onClose={() => setModal(null)}
        />
      )}
      {modal === 'indicators' && (
        <IndicatorsModal
          indicators={workspace.indicators}
          onToggle={handleSetIndicatorEnabled}
          onUpdateParams={handleUpdateIndicatorParams}
          onClose={() => setModal(null)}
        />
      )}
      {modal === 'alert' && (
        <AlertModal
          symbol={activeSymbol}
          currentPrice={activeQuote?.price ?? activePaneState?.lastCandle?.close ?? null}
          onClose={() => setModal(null)}
          onCreate={handleCreateAlert}
        />
      )}
      {modal === 'shortcuts' && <ShortcutsModal onClose={() => setModal(null)} />}
    </section>
  );
}
