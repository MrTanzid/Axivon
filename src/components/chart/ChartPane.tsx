import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  AreaSeries,
  BarSeries,
  CandlestickSeries,
  ColorType,
  createChart,
  CrosshairMode,
  HistogramSeries,
  LineSeries,
  LineStyle,
  type IChartApi,
  type IPriceLine,
  type ISeriesApi,
  type LineWidth,
  type Logical,
  type LogicalRange,
  type MouseEventParams,
  type SeriesType,
  type TickMarkType,
  type Time,
} from 'lightweight-charts';
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  ChevronsRight,
  Minus,
  Pause,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  SkipBack,
  SkipForward,
  X,
} from 'lucide-react';
import { readCachedBars, writeCachedBars } from '../../chart/barCache';
import { mergeCandles } from '../../chart/candles';
import { CandleTimerPrimitive, DEFAULT_CHART_FONT_FAMILY } from '../../chart/candleTimerPrimitive';
import { calculateHeikinAshi, PANE_INDICATOR_IDS } from '../../chart/indicators';
import { fetchCandles, fetchCandlesWithMeta, subscribeLiveCandles } from '../../chart/marketService';
import { hexToRgba, type ChartPalette } from '../../chart/palette';
import {
  formatChartPrice,
  formatCompactVolume,
  formatPercent,
  formatSignedPrice,
  getMarketSymbol,
  getTimeframeOption,
  VENUE_LABELS,
} from '../../chart/symbols';
import {
  candleRemainingMs,
  formatCandleCountdown,
  formatCandleCountdownCompact,
  formatCrosshairTime,
  formatTickMark,
} from '../../chart/time';
import type { ScreenPoint } from '../../chart/drawings';
import type {
  ChartPaneConfig,
  ChartSettings,
  ChartTimeframe,
  Drawing,
  DrawingAnchor,
  DrawingTool,
  IndicatorComputation,
  IndicatorsState,
  MarketSymbol,
  OhlcCandle,
  PaneIndicatorId,
  PriceAlert,
  StreamStatus,
  VenueId,
} from '../../chart/types';
import { useIndicatorEngine } from '../../chart/useIndicatorEngine';
import { DrawingOverlay, type OverlayProjection } from './DrawingOverlay';
import {
  applySpanToChart,
  copyRange,
  findValueAt,
  rangeToTimeframeMs,
  setMainSeriesData,
  statusMetaFromPalette,
  toLwcPriceScaleMode,
  type CrosshairSync,
  type LogicalRangeLike,
  type MainSeriesApi,
  type PaneRangeRequest,
  type PaneRuntimeState,
  type RangeSync,
  type SubSeriesApi,
} from './paneUtils';

export interface ChartPaneHandle {
  zoom: (direction: 'in' | 'out') => void;
  pan: (direction: 'left' | 'right') => void;
  resetView: () => void;
  fitContent: () => void;
  jumpToLatest: () => void;
  showRange: (spanMs: number | null) => void;
  startReplay: () => void;
  stopReplay: () => void;
  replayStep: (delta: number) => void;
  toggleReplayPlay: () => void;
  screenshot: () => HTMLCanvasElement | null;
}

export interface ChartPaneProps {
  pane: ChartPaneConfig;
  active: boolean;
  symbol: MarketSymbol;
  indicators: IndicatorsState;
  settings: ChartSettings;
  palette: ChartPalette;
  drawings: readonly Drawing[];
  selectedDrawingId: string | null;
  activeTool: DrawingTool;
  magnet: boolean;
  drawingColor: string;
  alerts: readonly PriceAlert[];
  rangeRequest: PaneRangeRequest | null;
  syncCrosshair: CrosshairSync | null;
  syncRange: RangeSync | null;
  onActivate: (paneId: string) => void;
  onSelectDrawing: (paneId: string, drawingId: string | null) => void;
  onCreateDrawing: (paneId: string, drawing: Drawing) => void;
  onUpdateDrawing: (paneId: string, drawingId: string, patch: Partial<Drawing>) => void;
  onCrosshairSync: (paneId: string, time: number | null, candle: OhlcCandle | null) => void;
  onVisibleRangeSync: (paneId: string, timeframe: ChartTimeframe, range: LogicalRangeLike) => void;
  onPrice: (symbolId: string, price: number, time: number) => void;
  onRangeRequestHandled: (requestId: number) => void;
  onPaneState: (paneId: string, state: PaneRuntimeState) => void;
}

const OVERLAY_KEYS = ['ema20', 'ema50', 'sma200', 'bb', 'vwap'] as const;

export const ChartPane = forwardRef<ChartPaneHandle, ChartPaneProps>(function ChartPane(
  {
    pane,
    active,
    symbol,
    indicators,
    settings,
    palette,
    drawings,
    selectedDrawingId,
    activeTool,
    magnet,
    drawingColor,
    alerts,
    rangeRequest,
    syncCrosshair,
    syncRange,
    onActivate,
    onSelectDrawing,
    onCreateDrawing,
    onUpdateDrawing,
    onCrosshairSync,
    onVisibleRangeSync,
    onPrice,
    onRangeRequestHandled,
    onPaneState,
  }: ChartPaneProps,
  ref
) {
  const paneId = pane.id;
  const timeframe = pane.timeframe;
  const symbolId = symbol.id;
  const currentKey = `${symbolId}:${timeframe}`;

  const [candles, setCandles] = useState<OhlcCandle[]>([]);
  const [compareCandles, setCompareCandles] = useState<OhlcCandle[]>([]);
  const [venue, setVenue] = useState<VenueId | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [streamStatus, setStreamStatus] = useState<StreamStatus>('connecting');
  const [reloadNonce, setReloadNonce] = useState(0);
  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  const [chartEpoch, setChartEpoch] = useState(0);
  const [hoverCandle, setHoverCandle] = useState<OhlcCandle | null>(null);
  const [replayIndex, setReplayIndex] = useState<number | null>(null);
  const [replayPlaying, setReplayPlaying] = useState(false);

  const wrapperRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const mainSeriesRef = useRef<MainSeriesApi | null>(null);
  const volumeSeriesRef = useRef<ISeriesApi<'Histogram'> | null>(null);
  const overlaySeriesRef = useRef<Record<string, ISeriesApi<'Line'>>>({});
  const subSeriesRef = useRef<Partial<Record<PaneIndicatorId, SubSeriesApi>>>({});
  const compareSeriesRef = useRef<ISeriesApi<'Line'> | null>(null);
  const alertLinesRef = useRef<IPriceLine[]>([]);
  const timerPrimitiveRef = useRef<CandleTimerPrimitive | null>(null);
  const timerPriceRef = useRef<number | null>(null);
  const timerColorRef = useRef<string>(palette.up);
  const timerTextRef = useRef('');
  const srTimerRef = useRef<HTMLSpanElement>(null);

  const candlesRef = useRef<OhlcCandle[]>([]);
  const compareCandlesRef = useRef<OhlcCandle[]>([]);
  const symbolRef = useRef(symbol);
  const timeframeRef = useRef(timeframe);
  const paneIdRef = useRef(paneId);
  const chartTypeRef = useRef(pane.chartType);
  const indicatorsRef = useRef(indicators);
  const settingsRef = useRef(settings);
  const alertsRef = useRef(alerts);
  const paletteRef = useRef(palette);
  const loadedKeyRef = useRef<string | null>(null);
  const venueRef = useRef<VenueId | null>(null);
  const loadingRef = useRef(true);
  const loadingOlderRef = useRef(false);
  const noMoreOlderRef = useRef(false);
  const needsInitialRangeRef = useRef(true);
  const rangeCacheRef = useRef<{ key: string; range: LogicalRangeLike } | null>(null);
  const pendingLogicalRangeRef = useRef<LogicalRangeLike | null>(null);
  const restoreRangeOnApplyRef = useRef(false);
  const suppressRangeRef = useRef(false);
  const suppressCrosshairRef = useRef(false);
  const hoveringRef = useRef(false);
  const replayIndexRef = useRef<number | null>(null);
  const lastReplayAppliedRef = useRef<number | null>(null);

  const callbacksRef = useRef({
    onActivate,
    onSelectDrawing,
    onCreateDrawing,
    onUpdateDrawing,
    onCrosshairSync,
    onVisibleRangeSync,
    onPrice,
    onRangeRequestHandled,
    onPaneState,
  });
  callbacksRef.current = {
    onActivate,
    onSelectDrawing,
    onCreateDrawing,
    onUpdateDrawing,
    onCrosshairSync,
    onVisibleRangeSync,
    onPrice,
    onRangeRequestHandled,
    onPaneState,
  };

  const replayEnd =
    replayIndex === null ? candles.length : Math.max(1, Math.min(candles.length, replayIndex));
  const visibleCandles = useMemo(
    () => (replayIndex === null ? candles : candles.slice(0, replayEnd)),
    [candles, replayIndex, replayEnd]
  );
  const latestCandle = candles.length > 0 ? candles[candles.length - 1] : null;

  const indicatorEngine = useIndicatorEngine(visibleCandles, indicators);
  const indicatorOutput = indicatorEngine.output;
  const indicatorOutputRef = useRef<IndicatorComputation>(indicatorOutput);

  const timerColor = useMemo(() => {
    if (!latestCandle) return palette.up;
    if (pane.chartType === 'line') return palette.line;
    if (pane.chartType === 'area') return palette.areaLine;
    if (pane.chartType === 'heikinAshi') {
      const heikin = calculateHeikinAshi(visibleCandles);
      const last = heikin[heikin.length - 1];
      return last && last.close >= last.open ? palette.up : palette.down;
    }
    return latestCandle.close >= latestCandle.open ? palette.up : palette.down;
  }, [latestCandle, visibleCandles, pane.chartType, palette]);

  // Live price-axis label text the timer badge sits under. The timer label pads
  // itself to this text's width so both labels line up in one full-width column.
  const timerReferenceText = useCallback(() => {
    const price = timerPriceRef.current;
    const series = mainSeriesRef.current;
    if (price === null || !series) return '';
    if (settingsRef.current.priceScaleMode === 'percent') {
      const range = chartRef.current?.timeScale().getVisibleLogicalRange();
      const bars = visibleCandlesRef.current;
      if (range && bars.length > 0) {
        const index = Math.max(0, Math.min(bars.length - 1, Math.ceil(range.from)));
        const base = bars[index]?.close;
        if (base !== undefined && Number.isFinite(base) && base !== 0) {
          const percent = ((price - base) / base) * 100;
          return `${percent < 0 ? '\u2212' : ''}${Math.abs(percent).toFixed(2)}%`;
        }
      }
    }
    return series.priceFormatter().format(price);
  }, []);

  symbolRef.current = symbol;
  timeframeRef.current = timeframe;
  paneIdRef.current = paneId;
  chartTypeRef.current = pane.chartType;
  indicatorsRef.current = indicators;
  settingsRef.current = settings;
  alertsRef.current = alerts;
  paletteRef.current = palette;
  timerPriceRef.current = latestCandle?.close ?? null;
  timerColorRef.current = timerColor;
  loadedKeyRef.current = loadedKey;
  venueRef.current = venue;
  candlesRef.current = candles;
  compareCandlesRef.current = compareCandles;
  replayIndexRef.current = replayIndex;
  indicatorOutputRef.current = indicatorOutput;
  const visibleCandlesRef = useRef<OhlcCandle[]>(visibleCandles);
  visibleCandlesRef.current = visibleCandles;

  const overlaySignature = OVERLAY_KEYS.filter((key) => indicators[key].enabled).join(',');
  const subSignature = PANE_INDICATOR_IDS.filter((id) => indicators[id].enabled).join(',');

  // ---------------------------------------------------------------------------
  // Market data: REST seed, cache fallback, live candle stream.
  // ---------------------------------------------------------------------------
  useEffect(() => {
    const controller = new AbortController();
    let cancelled = false;
    let unsubscribe: (() => void) | null = null;
    const key = `${symbol.id}:${timeframe}`;

    loadingRef.current = true;
    loadedKeyRef.current = null;
    setLoadedKey(null);
    setLoading(true);
    setError(null);
    setStreamStatus('connecting');
    candlesRef.current = [];
    setCandles([]);
    visibleCandlesRef.current = [];
    compareCandlesRef.current = [];
    venueRef.current = null;
    setVenue(null);
    setHoverCandle(null);
    hoveringRef.current = false;
    setReplayIndex(null);
    replayIndexRef.current = null;
    setReplayPlaying(false);
    loadingOlderRef.current = false;
    setLoadingOlder(false);
    noMoreOlderRef.current = false;
    needsInitialRangeRef.current = true;
    rangeCacheRef.current = null;
    pendingLogicalRangeRef.current = null;
    lastReplayAppliedRef.current = null;

    const markLoaded = (data: OhlcCandle[], loadedVenue: VenueId) => {
      candlesRef.current = data;
      setCandles(data);
      venueRef.current = loadedVenue;
      setVenue(loadedVenue);
      loadedKeyRef.current = key;
      setLoadedKey(key);
      loadingRef.current = false;
      setLoading(false);
    };

    void (async () => {
      try {
        const result = await fetchCandlesWithMeta(symbol, timeframe, {
          signal: controller.signal,
        });
        if (cancelled) return;
        markLoaded(result.candles, result.venue);
        void writeCachedBars(symbol.id, timeframe, result.venue, result.candles);
        unsubscribe = subscribeLiveCandles(
          symbol,
          timeframe,
          (live) => {
            if (cancelled) return;
            const current = candlesRef.current;
            const last = current[current.length - 1];
            if (!last || live.time < last.time) return;
            const next =
              live.time === last.time ? [...current.slice(0, -1), live] : [...current, live];
            candlesRef.current = next;
            setCandles(next);
            callbacksRef.current.onPrice(symbol.id, live.close, live.time);
          },
          (status) => {
            if (!cancelled) setStreamStatus(status);
          },
          result.venue
        );
      } catch (err) {
        if (cancelled || (err instanceof DOMException && err.name === 'AbortError')) return;
        const cached = await readCachedBars(symbol.id, timeframe).catch(() => null);
        if (cancelled) return;
        if (cached && symbol.venues[cached.venue]) {
          markLoaded(cached.candles, cached.venue);
          setError(
            `${err instanceof Error ? err.message : 'Live feed unavailable.'} Showing locally cached bars.`
          );
        } else {
          loadingRef.current = false;
          setLoading(false);
          setStreamStatus('offline');
          setError(err instanceof Error ? err.message : 'Unable to load market data.');
        }
      }
    })();

    return () => {
      cancelled = true;
      controller.abort();
      if (unsubscribe) unsubscribe();
    };
  }, [symbol, timeframe, reloadNonce]);

  // Compare overlay data (normalised to the main series inside applyData).
  useEffect(() => {
    const compareId = pane.compareSymbolId;
    if (!compareId) {
      compareCandlesRef.current = [];
      setCompareCandles([]);
      return;
    }
    const controller = new AbortController();
    let cancelled = false;
    const compareSymbol = getMarketSymbol(compareId);
    compareCandlesRef.current = [];
    setCompareCandles([]);
    fetchCandlesWithMeta(compareSymbol, timeframe, { signal: controller.signal })
      .then((result) => {
        if (cancelled) return;
        compareCandlesRef.current = result.candles;
        setCompareCandles(result.candles);
      })
      .catch(() => {
        if (cancelled) return;
        compareCandlesRef.current = [];
        setCompareCandles([]);
      });
    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [pane.compareSymbolId, timeframe]);

  // Lazily fetch one more page of older candles. Returns true when history grew.
  const loadOlderCandles = useCallback(async (): Promise<boolean> => {
    if (loadingOlderRef.current || noMoreOlderRef.current) return false;
    const key = loadedKeyRef.current;
    const current = candlesRef.current;
    if (!key || current.length === 0) return false;

    const activeSymbol = symbolRef.current;
    const activeTimeframe = timeframeRef.current;
    const tfOption = getTimeframeOption(activeTimeframe);
    const earliestMs = Number(current[0].time) * 1000;
    const endMs = Math.max(0, earliestMs - 1);
    const startMs = Math.max(0, endMs - tfOption.pageSpanMs);

    loadingOlderRef.current = true;
    setLoadingOlder(true);
    try {
      const older = await fetchCandles(activeSymbol, activeTimeframe, {
        startTimeMs: startMs,
        endTimeMs: endMs,
        preferredVenue: venueRef.current,
      });
      if (loadedKeyRef.current !== key) return false;
      const latest = candlesRef.current;
      if (older.length === 0) {
        noMoreOlderRef.current = true;
        return false;
      }
      const merged = mergeCandles(older, latest);
      if (merged.length <= latest.length) {
        noMoreOlderRef.current = true;
        return false;
      }
      const added = merged.length - latest.length;
      const chart = chartRef.current;
      const currentRange = chart?.timeScale().getVisibleLogicalRange() ?? null;
      if (currentRange) {
        const shifted = { from: currentRange.from + added, to: currentRange.to + added };
        pendingLogicalRangeRef.current = shifted;
        if (rangeCacheRef.current && rangeCacheRef.current.key === key) {
          rangeCacheRef.current = { key, range: shifted };
        }
      }
      candlesRef.current = merged;
      setCandles(merged);
      return true;
    } catch {
      return false;
    } finally {
      loadingOlderRef.current = false;
      setLoadingOlder(false);
    }
  }, []);

  // ---------------------------------------------------------------------------
  // Chart lifecycle: recreate the lightweight-charts instance when the visual
  // structure changes (chart type, enabled panes, theme). The visible logical
  // range and live data are preserved across recreations.
  // ---------------------------------------------------------------------------
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const pal = palette;
    const lwc = createChart(container, {
      autoSize: true,
      layout: {
        background: { type: ColorType.Solid, color: pal.background },
        textColor: pal.text,
        fontFamily: DEFAULT_CHART_FONT_FAMILY,
        fontSize: 12,
        attributionLogo: false,
      },
      grid: settings.showGrid
        ? { vertLines: { color: pal.grid }, horzLines: { color: pal.grid } }
        : { vertLines: { visible: false }, horzLines: { visible: false } },
      crosshair: {
        mode: CrosshairMode.Normal,
        vertLine: {
          color: pal.crosshair,
          style: LineStyle.Dashed,
          labelBackgroundColor: pal.crosshairLabel,
        },
        horzLine: {
          color: pal.crosshair,
          style: LineStyle.Dashed,
          labelBackgroundColor: pal.crosshairLabel,
        },
      },
      rightPriceScale: {
        borderColor: pal.border,
        scaleMargins: { top: 0.08, bottom: 0.2 },
        mode: toLwcPriceScaleMode(settings.priceScaleMode),
      },
      timeScale: {
        borderColor: pal.border,
        timeVisible: timeframe !== '1d',
        secondsVisible: false,
        rightOffset: 6,
        minBarSpacing: 1.2,
        tickMarkFormatter: (time: Time, tickMarkType: TickMarkType) =>
          formatTickMark(time, Number(tickMarkType), settings.timezone),
      },
    });

    const subIds = PANE_INDICATOR_IDS.filter((id) => indicators[id]?.enabled);
    subIds.forEach(() => lwc.addPane());
    lwc.panes().forEach((paneApi, index) => paneApi.setStretchFactor(index === 0 ? 1 : 0.26));

    const priceFormat = {
      type: 'price' as const,
      precision: symbol.decimals,
      minMove: symbol.minMove,
    };
    let mainSeries: MainSeriesApi;
    if (pane.chartType === 'candles' || pane.chartType === 'heikinAshi') {
      mainSeries = lwc.addSeries(CandlestickSeries, {
        upColor: pal.up,
        downColor: pal.down,
        borderVisible: false,
        wickUpColor: pal.up,
        wickDownColor: pal.down,
        priceFormat,
        lastValueVisible: settings.lastPriceLine,
        priceLineVisible: settings.lastPriceLine,
      });
    } else if (pane.chartType === 'bars') {
      mainSeries = lwc.addSeries(BarSeries, {
        upColor: pal.up,
        downColor: pal.down,
        thinBars: false,
        priceFormat,
        lastValueVisible: settings.lastPriceLine,
        priceLineVisible: settings.lastPriceLine,
      });
    } else if (pane.chartType === 'line') {
      mainSeries = lwc.addSeries(LineSeries, {
        color: pal.line,
        lineWidth: 2,
        priceFormat,
        lastValueVisible: settings.lastPriceLine,
        priceLineVisible: settings.lastPriceLine,
        crosshairMarkerVisible: true,
      });
    } else {
      mainSeries = lwc.addSeries(AreaSeries, {
        lineColor: pal.areaLine,
        topColor: pal.areaTop,
        bottomColor: pal.areaBottom,
        lineWidth: 2,
        priceFormat,
        lastValueVisible: settings.lastPriceLine,
        priceLineVisible: settings.lastPriceLine,
        crosshairMarkerVisible: true,
      });
    }

    const timerPrimitive = new CandleTimerPrimitive({
      getPrice: () => timerPriceRef.current,
      getBackgroundColor: () => timerColorRef.current,
      getPriceLabelText: timerReferenceText,
      initialText: timerTextRef.current,
      initialEnabled: streamStatus === 'live' && replayIndex === null,
    });
    mainSeries.attachPrimitive(timerPrimitive);
    timerPrimitiveRef.current = timerPrimitive;

    let volumeSeries: ISeriesApi<'Histogram'> | null = null;
    if (indicators.volume.enabled) {
      volumeSeries = lwc.addSeries(
        HistogramSeries,
        {
          priceFormat: { type: 'volume' },
          priceScaleId: 'volume',
          lastValueVisible: false,
          priceLineVisible: false,
        },
        0
      );
      lwc.priceScale('volume', 0).applyOptions({ scaleMargins: { top: 0.82, bottom: 0 } });
    }

    const overlaySeries: Record<string, ISeriesApi<'Line'>> = {};
    const addOverlay = (key: string, color: string, width: LineWidth = 1, dashed = false) => {
      overlaySeries[key] = lwc.addSeries(
        LineSeries,
        {
          color,
          lineWidth: width,
          lineStyle: dashed ? LineStyle.Dashed : LineStyle.Solid,
          priceLineVisible: false,
          lastValueVisible: false,
          crosshairMarkerVisible: false,
        },
        0
      );
    };
    if (indicators.ema20.enabled) addOverlay('ema20', pal.ema20, 2);
    if (indicators.ema50.enabled) addOverlay('ema50', pal.ema50, 2);
    if (indicators.sma200.enabled) addOverlay('sma200', pal.sma200, 2);
    if (indicators.bb.enabled) {
      addOverlay('bbUpper', pal.bbLine);
      addOverlay('bbMiddle', pal.bbMid, 1, true);
      addOverlay('bbLower', pal.bbLine);
    }
    if (indicators.vwap.enabled) addOverlay('vwap', pal.vwap, 2);

    const subSeries: Partial<Record<PaneIndicatorId, SubSeriesApi>> = {};
    let nextPaneIndex = 1;
    const addSubLine = (
      paneIndex: number,
      color: string,
      width: LineWidth = 2,
      dashed = false,
      precision?: number
    ) =>
      lwc.addSeries(
        LineSeries,
        {
          color,
          lineWidth: width,
          lineStyle: dashed ? LineStyle.Dashed : LineStyle.Solid,
          priceLineVisible: false,
          lastValueVisible: true,
          crosshairMarkerVisible: false,
          ...(precision !== undefined
            ? { priceFormat: { type: 'price' as const, precision, minMove: 10 ** -precision } }
            : {}),
        },
        paneIndex
      );

    if (indicators.rsi.enabled) {
      const paneIndex = nextPaneIndex++;
      const rsiLine = addSubLine(paneIndex, pal.rsi, 2);
      rsiLine.createPriceLine({
        price: 70,
        color: pal.guide,
        lineWidth: 1,
        lineStyle: LineStyle.Dashed,
        axisLabelVisible: false,
        title: '',
      });
      rsiLine.createPriceLine({
        price: 30,
        color: pal.guide,
        lineWidth: 1,
        lineStyle: LineStyle.Dashed,
        axisLabelVisible: false,
        title: '',
      });
      subSeries.rsi = { lines: { rsi: rsiLine } };
    }
    if (indicators.macd.enabled) {
      const paneIndex = nextPaneIndex++;
      const macdLine = addSubLine(paneIndex, pal.macd, 2, false, symbol.decimals + 2);
      const signalLine = addSubLine(paneIndex, pal.macdSignal, 2, true, symbol.decimals + 2);
      const histogram = lwc.addSeries(
        HistogramSeries,
        {
          priceLineVisible: false,
          lastValueVisible: false,
          priceFormat: { type: 'price', precision: symbol.decimals + 2, minMove: 10 ** -(symbol.decimals + 2) },
        },
        paneIndex
      );
      macdLine.createPriceLine({
        price: 0,
        color: pal.guide,
        lineWidth: 1,
        lineStyle: LineStyle.Dashed,
        axisLabelVisible: false,
        title: '',
      });
      subSeries.macd = { lines: { macd: macdLine, signal: signalLine }, histogram };
    }
    if (indicators.atr.enabled) {
      const paneIndex = nextPaneIndex++;
      const atrLine = addSubLine(paneIndex, pal.atr, 2, false, Math.min(6, symbol.decimals + 1));
      subSeries.atr = { lines: { atr: atrLine } };
    }
    if (indicators.stoch.enabled) {
      const paneIndex = nextPaneIndex++;
      const kLine = addSubLine(paneIndex, pal.stochK, 2);
      const dLine = addSubLine(paneIndex, pal.stochD, 2, true);
      for (const level of [80, 20]) {
        kLine.createPriceLine({
          price: level,
          color: pal.guide,
          lineWidth: 1,
          lineStyle: LineStyle.Dashed,
          axisLabelVisible: false,
          title: '',
        });
      }
      subSeries.stoch = { lines: { k: kLine, d: dLine } };
    }

    let compareSeries: ISeriesApi<'Line'> | null = null;
    if (pane.compareSymbolId) {
      compareSeries = lwc.addSeries(
        LineSeries,
        {
          color: pal.compare,
          lineWidth: 2,
          priceLineVisible: false,
          lastValueVisible: false,
          crosshairMarkerVisible: false,
        },
        0
      );
    }

    chartRef.current = lwc;
    mainSeriesRef.current = mainSeries;
    volumeSeriesRef.current = volumeSeries;
    overlaySeriesRef.current = overlaySeries;
    subSeriesRef.current = subSeries;
    compareSeriesRef.current = compareSeries;
    alertLinesRef.current = [];
    restoreRangeOnApplyRef.current = true;
    lastReplayAppliedRef.current = null;

    const handleCrosshairMove = (param: MouseEventParams<Time>) => {
      if (suppressCrosshairRef.current) return;
      const list = visibleCandlesRef.current;
      if (!param.point || !param.time || param.point.x < 0 || param.point.y < 0) {
        hoveringRef.current = false;
        setHoverCandle(null);
        callbacksRef.current.onCrosshairSync(paneIdRef.current, null, null);
        return;
      }
      const timeSec = Number(param.time);
      const match = list.find((candle) => Number(candle.time) === timeSec) ?? null;
      hoveringRef.current = Boolean(match);
      setHoverCandle(match);
      callbacksRef.current.onCrosshairSync(paneIdRef.current, match ? timeSec : null, match);
    };

    const handleVisibleLogicalRangeChange = (range: LogicalRange | null) => {
      if (!range || suppressRangeRef.current) return;
      const copied = copyRange(range);
      const key = loadedKeyRef.current;
      if (key) rangeCacheRef.current = { key, range: copied };
      if (
        replayIndexRef.current === null &&
        range.from < 20 &&
        !needsInitialRangeRef.current &&
        !loadingRef.current
      ) {
        void loadOlderCandles();
      }
      callbacksRef.current.onVisibleRangeSync(paneIdRef.current, timeframeRef.current, copied);
    };

    lwc.subscribeCrosshairMove(handleCrosshairMove);
    lwc.timeScale().subscribeVisibleLogicalRangeChange(handleVisibleLogicalRangeChange);
    setChartEpoch((epoch) => epoch + 1);

    return () => {
      lwc.unsubscribeCrosshairMove(handleCrosshairMove);
      lwc.timeScale().unsubscribeVisibleLogicalRangeChange(handleVisibleLogicalRangeChange);
      try {
        mainSeries.detachPrimitive(timerPrimitive);
      } catch {
        // The chart teardown below also removes attached primitives.
      }
      timerPrimitiveRef.current = null;
      lwc.remove();
      chartRef.current = null;
      mainSeriesRef.current = null;
      volumeSeriesRef.current = null;
      overlaySeriesRef.current = {};
      subSeriesRef.current = {};
      compareSeriesRef.current = null;
      alertLinesRef.current = [];
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    timeframe,
    pane.chartType,
    pane.compareSymbolId,
    palette,
    symbol.decimals,
    symbol.minMove,
    indicators.volume.enabled,
    overlaySignature,
    subSignature,
    settings.showGrid,
    settings.timezone,
    settings.priceScaleMode,
    loadOlderCandles,
    timerReferenceText,
  ]);

  // Push candles, indicator output, compare data and alert lines into the chart.
  const applyData = useCallback(() => {
    const chart = chartRef.current;
    const main = mainSeriesRef.current;
    if (!chart || !main) return;

    const pal = paletteRef.current;
    const currentCandles = visibleCandlesRef.current;
    const output = indicatorOutputRef.current;

    setMainSeriesData(main, chartTypeRef.current, currentCandles);
    main.applyOptions({
      lastValueVisible: settingsRef.current.lastPriceLine,
      priceLineVisible: settingsRef.current.lastPriceLine,
    });

    if (volumeSeriesRef.current) {
      volumeSeriesRef.current.setData(
        currentCandles.map((candle) => ({
          time: candle.time as Time,
          value: candle.volume,
          color: candle.close >= candle.open ? pal.volUp : pal.volDown,
        }))
      );
    }

    for (const [key, series] of Object.entries(overlaySeriesRef.current)) {
      series.setData(output.overlays[key] ?? []);
    }

    for (const [id, subApi] of Object.entries(subSeriesRef.current) as Array<[PaneIndicatorId, SubSeriesApi]>) {
      const paneOutput = output.panes[id];
      for (const [key, series] of Object.entries(subApi.lines)) {
        const line = paneOutput?.lines.find((item) => item.key === key);
        series.setData(line?.data ?? []);
      }
      if (subApi.histogram) {
        const histogramData = paneOutput?.histogram?.data ?? [];
        subApi.histogram.setData(
          histogramData.map((point) => ({
            time: point.time as Time,
            value: point.value,
            color: point.value >= 0 ? hexToRgba(pal.up, 0.55) : hexToRgba(pal.down, 0.55),
          }))
        );
      }
    }

    if (compareSeriesRef.current) {
      const fullMain = candlesRef.current;
      const compareData = compareCandlesRef.current;
      const lastVisibleTime = currentCandles.length
        ? Number(currentCandles[currentCandles.length - 1].time)
        : Number.NEGATIVE_INFINITY;
      if (currentCandles.length > 0 && fullMain.length > 0 && compareData.length > 0) {
        const mainBase = fullMain[0].close;
        const compareBase = compareData[0].close;
        if (mainBase > 0 && compareBase > 0) {
          compareSeriesRef.current.setData(
            compareData
              .filter((candle) => Number(candle.time) <= lastVisibleTime)
              .map((candle) => ({
                time: candle.time as Time,
                value: mainBase * (candle.close / compareBase),
              }))
          );
        } else {
          compareSeriesRef.current.setData([]);
        }
      } else {
        compareSeriesRef.current.setData([]);
      }
    }

    for (const line of alertLinesRef.current) {
      try {
        main.removePriceLine(line);
      } catch {
        // Ignore already-removed price lines.
      }
    }
    const paneSymbolId = symbolRef.current.id;
    alertLinesRef.current = [];
    for (const alert of alertsRef.current) {
      if (alert.symbolId !== paneSymbolId) continue;
      try {
        const line = main.createPriceLine({
          price: alert.price,
          color: alert.triggeredAt
            ? pal.textMuted
            : alert.direction === 'above'
              ? pal.alertAbove
              : pal.alertBelow,
          lineWidth: 1,
          lineStyle: alert.triggeredAt ? LineStyle.Dotted : LineStyle.Dashed,
          axisLabelVisible: true,
          title: `${alert.direction === 'above' ? '▲' : '▼'} ${
            alert.triggeredAt ? 'Triggered' : 'Alert'
          }${alert.note ? ` · ${alert.note}` : ''}`.slice(0, 36),
        });
        alertLinesRef.current.push(line);
      } catch {
        // Ignore malformed alert price lines.
      }
    }

    if (pendingLogicalRangeRef.current) {
      const pending = pendingLogicalRangeRef.current;
      pendingLogicalRangeRef.current = null;
      suppressRangeRef.current = true;
      chart.timeScale().setVisibleLogicalRange(pending);
      const key = loadedKeyRef.current;
      if (key) rangeCacheRef.current = { key, range: copyRange(pending) };
      window.requestAnimationFrame(() => {
        suppressRangeRef.current = false;
      });
    } else if (restoreRangeOnApplyRef.current) {
      restoreRangeOnApplyRef.current = false;
      const saved = rangeCacheRef.current;
      if (saved && saved.key === loadedKeyRef.current && !needsInitialRangeRef.current) {
        suppressRangeRef.current = true;
        chart.timeScale().setVisibleLogicalRange(saved.range);
        window.requestAnimationFrame(() => {
          suppressRangeRef.current = false;
        });
      }
    }

    if (replayIndexRef.current !== null) {
      if (lastReplayAppliedRef.current !== replayIndexRef.current) {
        lastReplayAppliedRef.current = replayIndexRef.current;
        chart.timeScale().scrollToRealTime();
      }
    } else {
      if (lastReplayAppliedRef.current !== null) {
        chart.timeScale().scrollToRealTime();
      }
      lastReplayAppliedRef.current = null;
    }
  }, []);

  useEffect(() => {
    applyData();
  }, [
    applyData,
    visibleCandles,
    indicatorOutput,
    alerts,
    palette,
    pane.chartType,
    compareCandles,
    settings.lastPriceLine,
    chartEpoch,
  ]);

  // Footer range requests: ensure enough history exists, then set the viewport.
  useEffect(() => {
    if (!rangeRequest || !loadedKey || loadedKey !== currentKey || chartEpoch === 0) return;
    if (rangeRequest.key !== loadedKey) return;
    let cancelled = false;

    const run = async () => {
      if (rangeRequest.exitReplay) {
        setReplayIndex(null);
        setReplayPlaying(false);
      }
      const spanMs = rangeRequest.spanMs;
      if (spanMs !== null) {
        const lastTimeSec = Number(candlesRef.current[candlesRef.current.length - 1]?.time ?? 0);
        const targetStartSec = lastTimeSec - Math.floor(spanMs / 1000);
        let guard = 0;
        while (
          !cancelled &&
          loadedKeyRef.current === loadedKey &&
          candlesRef.current.length > 0 &&
          Number(candlesRef.current[0].time) > targetStartSec &&
          !noMoreOlderRef.current &&
          guard < 8
        ) {
          guard += 1;
          const grew = await loadOlderCandles();
          if (!grew) break;
        }
      }
      if (cancelled || loadedKeyRef.current !== loadedKey) return;
      const activeChart = chartRef.current;
      if (activeChart) {
        suppressRangeRef.current = true;
        applySpanToChart(activeChart, spanMs, candlesRef.current);
        needsInitialRangeRef.current = false;
        const nextRange = activeChart.timeScale().getVisibleLogicalRange();
        if (nextRange) rangeCacheRef.current = { key: loadedKey, range: copyRange(nextRange) };
        window.requestAnimationFrame(() => {
          suppressRangeRef.current = false;
        });
      }
      callbacksRef.current.onRangeRequestHandled(rangeRequest.id);
    };

    void run();
    return () => {
      cancelled = true;
    };
  }, [rangeRequest, loadedKey, currentKey, chartEpoch, loadOlderCandles]);

  // First paint of a freshly loaded dataset: show the most recent ~140 bars.
  useEffect(() => {
    if (!loadedKey || loadedKey !== currentKey || chartEpoch === 0) return;
    if (rangeRequest && rangeRequest.key === loadedKey) return;
    if (!needsInitialRangeRef.current) return;
    const chart = chartRef.current;
    if (!chart || visibleCandles.length === 0) return;
    needsInitialRangeRef.current = false;
    suppressRangeRef.current = true;
    const count = Math.min(visibleCandles.length, 140);
    chart.timeScale().setVisibleLogicalRange({
      from: Math.max(0, visibleCandles.length - count),
      to: visibleCandles.length + 4,
    });
    const nextRange = chart.timeScale().getVisibleLogicalRange();
    if (nextRange) rangeCacheRef.current = { key: loadedKey, range: copyRange(nextRange) };
    window.requestAnimationFrame(() => {
      suppressRangeRef.current = false;
    });
  }, [chartEpoch, loadedKey, currentKey, visibleCandles.length, rangeRequest]);

  // Synchronised logical range across panes on the same timeframe.
  useEffect(() => {
    const chart = chartRef.current;
    if (!chart || chartEpoch === 0 || !syncRange) return;
    if (syncRange.source === paneId || syncRange.timeframe !== timeframe) return;
    const current = chart.timeScale().getVisibleLogicalRange();
    if (
      current &&
      Math.abs(current.from - syncRange.range.from) < 0.001 &&
      Math.abs(current.to - syncRange.range.to) < 0.001
    ) {
      return;
    }
    suppressRangeRef.current = true;
    chart.timeScale().setVisibleLogicalRange(syncRange.range);
    if (loadedKeyRef.current) {
      rangeCacheRef.current = { key: loadedKeyRef.current, range: copyRange(syncRange.range) };
    }
    window.requestAnimationFrame(() => {
      suppressRangeRef.current = false;
    });
  }, [syncRange, paneId, timeframe, chartEpoch]);

  // Synchronised crosshair across panes.
  useEffect(() => {
    const chart = chartRef.current;
    const series = mainSeriesRef.current;
    if (!chart || !series || chartEpoch === 0) return;
    if (!syncCrosshair) {
      chart.clearCrosshairPosition();
      return;
    }
    if (syncCrosshair.source === paneId) return;
    const match = visibleCandlesRef.current.find(
      (candle) => Number(candle.time) === syncCrosshair.time
    );
    if (!match) {
      chart.clearCrosshairPosition();
      return;
    }
    suppressCrosshairRef.current = true;
    try {
      chart.setCrosshairPosition(
        match.close,
        match.time as Time,
        series as unknown as ISeriesApi<SeriesType>
      );
    } catch {
      // Ignore crosshair sync errors when series data is mid-update.
    }
    window.requestAnimationFrame(() => {
      suppressCrosshairRef.current = false;
    });
  }, [syncCrosshair, paneId, chartEpoch]);

  // Replay playback timer: reveals one bar every 700ms until the live edge.
  useEffect(() => {
    if (!replayPlaying || replayIndex === null) return;
    if (replayIndex >= candles.length) {
      setReplayPlaying(false);
      return;
    }
    const timer = window.setTimeout(() => {
      setReplayIndex((previous) => {
        if (previous === null) return previous;
        return Math.min(candlesRef.current.length, previous + 1);
      });
    }, 700);
    return () => window.clearTimeout(timer);
  }, [replayPlaying, replayIndex, candles.length]);

  // ---------------------------------------------------------------------------
  // Imperative controls exposed to the top bar, nav overlay and keyboard.
  // ---------------------------------------------------------------------------
  const applyVisibleSpan = useCallback((spanMs: number | null) => {
    const chart = chartRef.current;
    if (!chart) return;
    applySpanToChart(chart, spanMs, visibleCandlesRef.current);
  }, []);

  const zoom = useCallback((direction: 'in' | 'out') => {
    const timeScale = chartRef.current?.timeScale();
    if (!timeScale) return;
    const current = timeScale.options().barSpacing;
    const next = Math.max(1.2, Math.min(80, current * (direction === 'in' ? 1.25 : 0.8)));
    timeScale.applyOptions({ barSpacing: next });
  }, []);

  const pan = useCallback((direction: 'left' | 'right') => {
    const timeScale = chartRef.current?.timeScale();
    if (!timeScale) return;
    const range = timeScale.getVisibleLogicalRange();
    if (!range) return;
    const width = Math.max(10, Math.round(range.to - range.from));
    const shift = Math.max(3, Math.round(width * 0.2)) * (direction === 'left' ? -1 : 1);
    timeScale.setVisibleLogicalRange({ from: range.from + shift, to: range.to + shift });
  }, []);

  const resetView = useCallback(() => {
    const chart = chartRef.current;
    if (!chart) return;
    const list = visibleCandlesRef.current;
    if (list.length > 0) {
      const count = Math.min(list.length, 140);
      chart.timeScale().setVisibleLogicalRange({
        from: Math.max(0, list.length - count),
        to: list.length + 4,
      });
    }
    try {
      chart.priceScale('right', 0).applyOptions({ autoScale: true });
    } catch {
      // Ignore price scale errors while data is loading.
    }
  }, []);

  const fitContent = useCallback(() => {
    chartRef.current?.timeScale().fitContent();
  }, []);

  const jumpToLatest = useCallback(() => {
    chartRef.current?.timeScale().scrollToRealTime();
  }, []);

  const startReplay = useCallback(() => {
    const total = candlesRef.current.length;
    if (total < 3) return;
    const start = Math.max(2, total - 60);
    replayIndexRef.current = start;
    setReplayIndex(start);
    setReplayPlaying(false);
    setHoverCandle(null);
  }, []);

  const stopReplay = useCallback(() => {
    replayIndexRef.current = null;
    setReplayIndex(null);
    setReplayPlaying(false);
    setHoverCandle(null);
  }, []);

  const replayStep = useCallback((delta: number) => {
    setReplayPlaying(false);
    setReplayIndex((previous) => {
      if (previous === null) return previous;
      const total = candlesRef.current.length;
      return Math.max(2, Math.min(total, previous + delta));
    });
  }, []);

  const toggleReplayPlay = useCallback(() => {
    const current = replayIndexRef.current;
    const total = candlesRef.current.length;
    if (!replayPlaying && current !== null && current >= total && total > 5) {
      const restart = Math.max(2, total - 60);
      replayIndexRef.current = restart;
      setReplayIndex(restart);
      setReplayPlaying(true);
      return;
    }
    setReplayPlaying((playing) => !playing);
  }, [replayPlaying]);

  const screenshot = useCallback((): HTMLCanvasElement | null => {
    const chart = chartRef.current;
    if (!chart) return null;
    try {
      const base = chart.takeScreenshot();
      const overlay = wrapperRef.current?.querySelector<HTMLCanvasElement>(
        'canvas[data-drawing-overlay="true"]'
      );
      const output = document.createElement('canvas');
      output.width = base.width;
      output.height = base.height;
      const context = output.getContext('2d');
      if (!context) return base;
      context.drawImage(base, 0, 0);
      if (overlay && overlay.width > 0 && overlay.height > 0) {
        context.drawImage(overlay, 0, 0, output.width, output.height);
      }
      return output;
    } catch {
      return null;
    }
  }, []);

  useImperativeHandle(
    ref,
    () => ({
      zoom,
      pan,
      resetView,
      fitContent,
      jumpToLatest,
      showRange: (spanMs: number | null) => {
        setReplayIndex(null);
        setReplayPlaying(false);
        applyVisibleSpan(spanMs);
      },
      startReplay,
      stopReplay,
      replayStep,
      toggleReplayPlay,
      screenshot,
    }),
    [
      zoom,
      pan,
      resetView,
      fitContent,
      jumpToLatest,
      applyVisibleSpan,
      startReplay,
      stopReplay,
      replayStep,
      toggleReplayPlay,
      screenshot,
    ]
  );

  // Chart → screen projection used by the custom drawing overlay.
  const toScreen = useCallback(
    (anchor: DrawingAnchor): ScreenPoint | null => {
      const chart = chartRef.current;
      const series = mainSeriesRef.current;
      if (!chart || !series) return null;
      const list = visibleCandlesRef.current;
      if (list.length === 0) return null;
      const timeScale = chart.timeScale();
      let x: number | null = timeScale.timeToCoordinate(anchor.time as Time);
      const y = series.priceToCoordinate(anchor.price);
      if (y === null) return null;
      if (x === null) {
        let low = 0;
        let high = list.length - 1;
        while (low < high) {
          const mid = (low + high) >> 1;
          if (Number(list[mid].time) < anchor.time) low = mid + 1;
          else high = mid;
        }
        const previousIndex = Math.max(0, low - 1);
        const index =
          Math.abs(Number(list[low].time) - anchor.time) <=
          Math.abs(Number(list[previousIndex].time) - anchor.time)
            ? low
            : previousIndex;
        const visibleRange = timeScale.getVisibleLogicalRange();
        const paneWidth = chart.paneSize(0).width || 0;
        if (visibleRange && index < visibleRange.from) x = -paneWidth;
        else if (visibleRange && index > visibleRange.to) x = paneWidth * 2;
        else x = timeScale.logicalToCoordinate(index as Logical);
      }
      return x === null ? null : { x, y };
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [chartEpoch]
  );

  const fromScreen = useCallback(
    (x: number, y: number): DrawingAnchor | null => {
      const chart = chartRef.current;
      const series = mainSeriesRef.current;
      if (!chart || !series) return null;
      const list = visibleCandlesRef.current;
      if (list.length === 0) return null;
      const price = series.coordinateToPrice(y);
      if (price === null || !Number.isFinite(price)) return null;
      const timeScale = chart.timeScale();
      const logical = timeScale.coordinateToLogical(x);
      let index: number;
      if (logical !== null && Number.isFinite(logical)) {
        index = Math.max(0, Math.min(list.length - 1, Math.round(logical)));
      } else {
        const visible = timeScale.getVisibleLogicalRange();
        if (!visible) return null;
        const width = chart.paneSize(0).width || 1;
        const approximate = visible.from + (x / width) * (visible.to - visible.from);
        index = Math.max(0, Math.min(list.length - 1, Math.round(approximate)));
      }
      return { time: Number(list[index].time), price };
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [chartEpoch]
  );

  const plotSize = useCallback(() => {
    const chart = chartRef.current;
    if (!chart) return { width: 0, height: 0 };
    const size = chart.paneSize(0);
    return { width: size.width, height: size.height };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chartEpoch]);

  const projection = useMemo<OverlayProjection>(
    () => ({ toScreen, fromScreen, plotSize }),
    [toScreen, fromScreen, plotSize]
  );

  // Publish runtime info (venue, stream state, bar count, replay status) upward.
  useEffect(() => {
    callbacksRef.current.onPaneState(paneId, {
      venue,
      streamStatus,
      loading,
      loadingOlder,
      error,
      barCount: candles.length,
      visibleBarCount: visibleCandles.length,
      lastCandle: latestCandle,
      replayActive: replayIndex !== null,
      replayIndex: replayIndex ?? 0,
      replayTotal: candles.length,
      replayPlaying,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    paneId,
    venue,
    streamStatus,
    loading,
    loadingOlder,
    error,
    candles.length,
    visibleCandles.length,
    latestCandle,
    replayIndex,
    replayPlaying,
  ]);

  // Candle-close countdown: drawn by the price-axis primitive (no React re-renders).
  // Ticks are aligned to the next wall-clock second so digits never jump or drift.
  useEffect(() => {
    const active = streamStatus === 'live' && replayIndex === null;
    const sr = srTimerRef.current;
    if (!active) {
      timerPrimitiveRef.current?.setEnabled(false);
      if (sr) {
        sr.hidden = true;
        sr.textContent = '';
      }
      return;
    }
    const timer = timerPrimitiveRef.current;
    if (!timer) return;
    const intervalMs = rangeToTimeframeMs(timeframe);
    let timeoutId: number | null = null;
    let cancelled = false;

    const tick = () => {
      if (cancelled) return;
      const now = Date.now();
      const remaining = candleRemainingMs(intervalMs, now);
      const text = formatCandleCountdown(remaining);
      const compact = formatCandleCountdownCompact(remaining);
      timerTextRef.current = text;
      timer.setText(text, compact);
      timer.setEnabled(true);
      if (sr) {
        const shown = timer.visibleText();
        sr.hidden = false;
        if (sr.textContent !== shown) sr.textContent = shown;
        sr.setAttribute('aria-label', `Candle closes in ${shown}`);
      }
      timeoutId = window.setTimeout(tick, 1000 - (now % 1000) + 10);
    };

    const handleVisibility = () => {
      if (document.visibilityState !== 'visible') return;
      if (timeoutId !== null) window.clearTimeout(timeoutId);
      tick();
    };

    tick();
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      cancelled = true;
      if (timeoutId !== null) window.clearTimeout(timeoutId);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [streamStatus, replayIndex, timeframe, chartEpoch]);

  // ---------------------------------------------------------------------------
  // Derived legend values.
  // ---------------------------------------------------------------------------
  const displayCandle = hoverCandle ?? visibleCandles[visibleCandles.length - 1] ?? null;
  const changeValue = displayCandle ? displayCandle.close - displayCandle.open : null;
  const changePct =
    displayCandle && displayCandle.open > 0
      ? ((displayCandle.close - displayCandle.open) / displayCandle.open) * 100
      : null;
  const isUp = (changeValue ?? 0) >= 0;
  const statusMeta = statusMetaFromPalette(streamStatus, palette);
  const venueLabel = venue ? VENUE_LABELS[venue] : '—';
  const compareSymbol = pane.compareSymbolId ? getMarketSymbol(pane.compareSymbolId) : null;
  const displayTimeText = displayCandle
    ? formatCrosshairTime(displayCandle.time as Time, settings.timezone)
    : null;

  const indicatorChips: Array<{ key: string; label: string; value: string; color: string }> = [];
  if (displayCandle) {
    const time = Number(displayCandle.time);
    const overlay = indicatorOutput.overlays;
    if (indicators.ema20.enabled) {
      const value = findValueAt(overlay.ema20, time);
      indicatorChips.push({
        key: 'ema20',
        label: 'EMA 20',
        value: value === null ? '—' : formatChartPrice(value, symbol.decimals),
        color: palette.ema20,
      });
    }
    if (indicators.ema50.enabled) {
      const value = findValueAt(overlay.ema50, time);
      indicatorChips.push({
        key: 'ema50',
        label: 'EMA 50',
        value: value === null ? '—' : formatChartPrice(value, symbol.decimals),
        color: palette.ema50,
      });
    }
    if (indicators.sma200.enabled) {
      const value = findValueAt(overlay.sma200, time);
      indicatorChips.push({
        key: 'sma200',
        label: 'SMA 200',
        value: value === null ? '—' : formatChartPrice(value, symbol.decimals),
        color: palette.sma200,
      });
    }
    if (indicators.bb.enabled) {
      const upper = findValueAt(overlay.bbUpper, time);
      const lower = findValueAt(overlay.bbLower, time);
      indicatorChips.push({
        key: 'bb',
        label: 'BB',
        value:
          upper === null || lower === null
            ? '—'
            : `${formatChartPrice(lower, symbol.decimals)} – ${formatChartPrice(upper, symbol.decimals)}`,
        color: palette.bbLine,
      });
    }
    if (indicators.vwap.enabled) {
      const value = findValueAt(overlay.vwap, time);
      indicatorChips.push({
        key: 'vwap',
        label: 'VWAP',
        value: value === null ? '—' : formatChartPrice(value, symbol.decimals),
        color: palette.vwap,
      });
    }
    if (indicators.rsi.enabled) {
      const value = findValueAt(indicatorOutput.panes.rsi?.lines.find((l) => l.key === 'rsi')?.data, time);
      indicatorChips.push({
        key: 'rsi',
        label: `RSI ${Math.round(indicators.rsi.params.period ?? 14)}`,
        value: value === null ? '—' : value.toFixed(2),
        color: palette.rsi,
      });
    }
    if (indicators.macd.enabled) {
      const lines = indicatorOutput.panes.macd?.lines ?? [];
      const macd = findValueAt(lines.find((l) => l.key === 'macd')?.data, time);
      const signal = findValueAt(lines.find((l) => l.key === 'signal')?.data, time);
      const digits = Math.min(6, symbol.decimals + 2);
      indicatorChips.push({
        key: 'macd',
        label: 'MACD',
        value:
          macd === null || signal === null
            ? '—'
            : `${macd.toFixed(digits)} / ${signal.toFixed(digits)}`,
        color: palette.macd,
      });
    }
    if (indicators.atr.enabled) {
      const value = findValueAt(indicatorOutput.panes.atr?.lines.find((l) => l.key === 'atr')?.data, time);
      indicatorChips.push({
        key: 'atr',
        label: `ATR ${Math.round(indicators.atr.params.period ?? 14)}`,
        value: value === null ? '—' : formatChartPrice(value, Math.min(6, symbol.decimals + 1)),
        color: palette.atr,
      });
    }
    if (indicators.stoch.enabled) {
      const lines = indicatorOutput.panes.stoch?.lines ?? [];
      const k = findValueAt(lines.find((l) => l.key === 'k')?.data, time);
      const d = findValueAt(lines.find((l) => l.key === 'd')?.data, time);
      indicatorChips.push({
        key: 'stoch',
        label: 'Stoch',
        value: k === null || d === null ? '—' : `${k.toFixed(1)} / ${d.toFixed(1)}`,
        color: palette.stochK,
      });
    }
  }

  const iconButtonClass =
    'btn-press inline-flex h-6 w-6 items-center justify-center rounded-md transition-colors';

  return (
    <div
      ref={wrapperRef}
      className="relative h-full min-h-0 w-full overflow-hidden"
      style={{
        backgroundColor: palette.background,
        boxShadow: active
          ? 'inset 0 0 0 1px var(--highlight-border, rgba(56, 189, 248, 0.55))'
          : 'none',
      }}
      aria-label={`${symbol.label} ${timeframe} chart`}
      data-pane-id={paneId}
      onPointerDownCapture={() => {
        if (!active) callbacksRef.current.onActivate(paneId);
      }}
      onWheelCapture={() => {
        if (!active) callbacksRef.current.onActivate(paneId);
      }}
    >
      <div ref={containerRef} className="absolute inset-0 z-0" />
      <span ref={srTimerRef} role="timer" className="sr-only" />

      {settings.showWatermark && (
        <div className="pointer-events-none absolute inset-y-0 left-0 right-14 z-[5] flex flex-col items-center justify-center overflow-hidden select-none">
          <div
            className="font-bold tracking-tight"
            style={{ color: palette.watermark, fontSize: 'clamp(24px, 4.8vw, 64px)' }}
          >
            {symbol.label}
          </div>
          <div
            className="mt-1 text-[10px] font-semibold tracking-[0.28em] uppercase"
            style={{ color: palette.watermark }}
          >
            {symbol.name}
          </div>
        </div>
      )}

      <DrawingOverlay
        projection={projection}
        candles={visibleCandles}
        drawings={drawings}
        activeTool={activeTool}
        selectedId={selectedDrawingId}
        magnet={magnet}
        color={drawingColor}
        palette={palette}
        timeframeMs={rangeToTimeframeMs(timeframe)}
        decimals={symbol.decimals}
        onSelect={(id) => callbacksRef.current.onSelectDrawing(paneId, id)}
        onCreate={(drawing) => callbacksRef.current.onCreateDrawing(paneId, drawing)}
        onUpdate={(id, patch) => callbacksRef.current.onUpdateDrawing(paneId, id, patch)}
      />

      {/* OHLC + indicator legend */}
      <div
        className="pointer-events-none absolute top-2.5 left-2.5 z-20 flex max-w-[calc(100%-8rem)] flex-col gap-0.5 rounded-lg px-2.5 py-1.5 text-[11px] leading-tight"
        style={{
          backgroundColor: hexToRgba(palette.background, 0.74),
          backdropFilter: 'blur(5px)',
        }}
      >
        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
          <span className="text-xs font-semibold" style={{ color: palette.textStrong }}>
            {symbol.label}
          </span>
          <span style={{ color: palette.textMuted }}>· {timeframe}</span>
          <span className="inline-flex items-center gap-1">
            <span
              className="h-1.5 w-1.5 rounded-full"
              style={{ backgroundColor: statusMeta.color }}
              aria-hidden="true"
            />
            <span style={{ color: statusMeta.color }}>{statusMeta.label}</span>
          </span>
          <span style={{ color: palette.textMuted }}>· {venueLabel}</span>
          {loadingOlder && <span style={{ color: '#f59e0b' }}>Loading history…</span>}
        </div>

        {displayCandle && (
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 tabular-nums">
            <span>
              <span style={{ color: palette.textMuted }}>O </span>
              <span style={{ color: isUp ? palette.up : palette.down }}>
                {formatChartPrice(displayCandle.open, symbol.decimals)}
              </span>
            </span>
            <span>
              <span style={{ color: palette.textMuted }}>H </span>
              <span style={{ color: isUp ? palette.up : palette.down }}>
                {formatChartPrice(displayCandle.high, symbol.decimals)}
              </span>
            </span>
            <span>
              <span style={{ color: palette.textMuted }}>L </span>
              <span style={{ color: isUp ? palette.up : palette.down }}>
                {formatChartPrice(displayCandle.low, symbol.decimals)}
              </span>
            </span>
            <span>
              <span style={{ color: palette.textMuted }}>C </span>
              <span style={{ color: isUp ? palette.up : palette.down }}>
                {formatChartPrice(displayCandle.close, symbol.decimals)}
              </span>
            </span>
            {changeValue !== null && changePct !== null && (
              <span style={{ color: isUp ? palette.up : palette.down }}>
                {formatSignedPrice(changeValue, symbol.decimals)} ({formatPercent(changePct, 2)})
              </span>
            )}
            {indicators.volume.enabled && (
              <span>
                <span style={{ color: palette.textMuted }}>Vol </span>
                <span style={{ color: palette.text }}>
                  {formatCompactVolume(displayCandle.volume)}
                </span>
              </span>
            )}
            {displayTimeText && (
              <span className="hidden sm:inline" style={{ color: palette.textMuted }}>
                {displayTimeText}
              </span>
            )}
          </div>
        )}

        {displayCandle && indicatorChips.length > 0 && (
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 tabular-nums">
            {indicatorChips.map((chip) => (
              <span key={chip.key}>
                <span style={{ color: chip.color }}>{chip.label}</span>{' '}
                <span style={{ color: palette.text }}>{chip.value}</span>
              </span>
            ))}
          </div>
        )}

        {compareSymbol && (
          <div className="flex items-center gap-1.5">
            <span
              className="h-0.5 w-3 rounded-full"
              style={{ backgroundColor: palette.compare }}
              aria-hidden="true"
            />
            <span style={{ color: palette.textMuted }}>
              Compare {compareSymbol.label} (normalised)
            </span>
          </div>
        )}
      </div>

      {/* Replay transport */}
      {replayIndex !== null && (
        <div
          className="absolute top-2.5 right-2.5 z-30 flex items-center gap-0.5 rounded-lg border px-1 py-1 text-[10.5px]"
          style={{
            backgroundColor: hexToRgba(palette.background, 0.88),
            borderColor: hexToRgba(palette.rsi, 0.5),
            color: palette.text,
            backdropFilter: 'blur(5px)',
          }}
          role="group"
          aria-label="Bar replay controls"
        >
          <button
            type="button"
            className={iconButtonClass}
            style={{ color: palette.text }}
            onClick={() => replayStep(-1)}
            title="Step one bar back"
            aria-label="Step one bar back"
          >
            <SkipBack className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            className={iconButtonClass}
            style={{ color: palette.rsi }}
            onClick={toggleReplayPlay}
            title={replayPlaying ? 'Pause replay' : 'Play replay'}
            aria-label={replayPlaying ? 'Pause replay' : 'Play replay'}
          >
            {replayPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
          </button>
          <span
            className="px-1 font-semibold tabular-nums whitespace-nowrap"
            style={{ color: palette.rsi }}
          >
            Replay {visibleCandles.length}/{candles.length}
          </span>
          <button
            type="button"
            className={iconButtonClass}
            style={{ color: palette.text }}
            onClick={() => replayStep(1)}
            title="Step one bar forward"
            aria-label="Step one bar forward"
          >
            <SkipForward className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            className={iconButtonClass}
            style={{ color: palette.textMuted }}
            onClick={stopReplay}
            title="Exit replay (Esc)"
            aria-label="Exit replay"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Floating chart navigation */}
      <div
        className="absolute right-16 bottom-8 z-30 flex items-center gap-0.5 rounded-lg border p-0.5"
        style={{
          backgroundColor: hexToRgba(palette.background, 0.82),
          borderColor: palette.border,
          color: palette.text,
          backdropFilter: 'blur(5px)',
        }}
        role="toolbar"
        aria-label="Chart navigation"
      >
        <button
          type="button"
          className={iconButtonClass}
          style={{ color: palette.text }}
          onClick={() => zoom('out')}
          title="Zoom out"
          aria-label="Zoom out"
        >
          <Minus className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          className={iconButtonClass}
          style={{ color: palette.text }}
          onClick={() => zoom('in')}
          title="Zoom in"
          aria-label="Zoom in"
        >
          <Plus className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          className={iconButtonClass}
          style={{ color: palette.text }}
          onClick={() => pan('left')}
          title="Pan left (older bars)"
          aria-label="Pan left"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          className={iconButtonClass}
          style={{ color: palette.text }}
          onClick={() => pan('right')}
          title="Pan right (newer bars)"
          aria-label="Pan right"
        >
          <ChevronRight className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          className={iconButtonClass}
          style={{ color: palette.text }}
          onClick={resetView}
          title="Reset view (Alt+R)"
          aria-label="Reset view"
        >
          <RotateCcw className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          className={iconButtonClass}
          style={{ color: palette.text }}
          onClick={jumpToLatest}
          title="Jump to latest (Alt+Shift+Right)"
          aria-label="Jump to latest"
        >
          <ChevronsRight className="h-3.5 w-3.5" />
        </button>
      </div>

      {loading && candles.length === 0 && (
        <div
          className="absolute inset-0 z-40 flex flex-col items-center justify-center gap-2 text-xs"
          style={{
            backgroundColor: hexToRgba(palette.background, 0.94),
            color: palette.text,
          }}
        >
          <span
            className="h-5 w-5 animate-spin rounded-full border-2 border-current border-t-transparent"
            aria-hidden="true"
          />
          <span>
            Loading {symbol.label} · {timeframe}…
          </span>
          <span style={{ color: palette.textMuted }}>Routing across public market venues</span>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="absolute inset-x-3 bottom-16 z-30 flex items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-[11px]"
          style={{
            backgroundColor: hexToRgba(palette.background, 0.94),
            borderColor: palette.down,
            color: palette.text,
          }}
        >
          <div className="flex min-w-0 items-center gap-1.5">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0" style={{ color: palette.down }} />
            <span className="truncate">{error}</span>
          </div>
          <button
            type="button"
            className="btn-press shrink-0 rounded-md border px-2 py-0.5 text-[11px] font-medium"
            style={{ borderColor: palette.border, color: palette.line }}
            onClick={() => setReloadNonce((nonce) => nonce + 1)}
          >
            <RefreshCw className="mr-1 inline h-3 w-3" />
            Retry
          </button>
        </div>
      )}
    </div>
  );
});
