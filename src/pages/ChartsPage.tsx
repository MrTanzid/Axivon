import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  CandlestickSeries,
  ColorType,
  createChart,
  CrosshairMode,
  HistogramSeries,
  LineSeries,
  LineStyle,
  type IChartApi,
  type ISeriesApi,
  type LogicalRange,
  type MouseEventParams,
  type Time,
} from 'lightweight-charts';
import {
  AlertTriangle,
  ArrowLeft,
  Maximize2,
  Minimize2,
  PanelRightClose,
  PanelRightOpen,
  RefreshCw,
  RotateCcw,
  Search,
  X,
} from 'lucide-react';
import { useApp } from '../data/AppContext';
import {
  calculateBollingerBands,
  calculateEMA,
  calculateSMA,
  DEFAULT_SYMBOL_ID,
  DEFAULT_TIMEFRAME,
  fetchCandles,
  fetchWatchlistQuotes,
  formatChartPrice,
  formatCompactVolume,
  getMarketSymbol,
  getTimeframeOption,
  MARKET_CATEGORIES,
  MARKET_SYMBOLS,
  mergeCandles,
  RANGE_PRESETS,
  subscribeLiveCandle,
  TIMEFRAME_OPTIONS,
  type ChartTimeframe,
  type MarketSymbol,
  type OhlcCandle,
  type StreamStatus,
  type TickerQuote,
} from '../data/marketData';

const STORAGE_KEY = 'axivon_chart_prefs_v1';

interface IndicatorState {
  volume: boolean;
  ema20: boolean;
  ema50: boolean;
  sma200: boolean;
  bb: boolean;
}

interface ChartPrefs {
  symbolId: string;
  timeframe: ChartTimeframe;
  indicators: IndicatorState;
  watchlistOpen: boolean;
}

const DEFAULT_INDICATORS: IndicatorState = {
  volume: true,
  ema20: false,
  ema50: false,
  sma200: false,
  bb: false,
};

function loadChartPrefs(): ChartPrefs {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<ChartPrefs>;
      return {
        symbolId: getMarketSymbol(parsed.symbolId).id,
        timeframe: getTimeframeOption(parsed.timeframe).id,
        indicators: {
          ...DEFAULT_INDICATORS,
          ...(parsed.indicators ?? {}),
        },
        watchlistOpen: typeof parsed.watchlistOpen === 'boolean' ? parsed.watchlistOpen : true,
      };
    }
  } catch {
    // Ignore storage errors in restricted environments.
  }
  return {
    symbolId: DEFAULT_SYMBOL_ID,
    timeframe: DEFAULT_TIMEFRAME,
    indicators: DEFAULT_INDICATORS,
    watchlistOpen: true,
  };
}

function saveChartPrefs(prefs: ChartPrefs) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage errors.
  }
}

function getThemePalette(theme: 'dark' | 'light') {
  if (theme === 'light') {
    return {
      background: '#fcfcfd',
      text: '#3f3f46',
      grid: 'rgba(0, 0, 0, 0.06)',
      border: 'rgba(0, 0, 0, 0.1)',
      crosshair: 'rgba(63, 63, 70, 0.45)',
      crosshairLabel: '#18181b',
      up: '#0f8a5f',
      down: '#c93b46',
      volUp: 'rgba(15, 138, 95, 0.28)',
      volDown: 'rgba(201, 59, 70, 0.28)',
      ema20: '#059669',
      ema50: '#d97706',
      sma200: '#2563eb',
      bbLine: 'rgba(100, 116, 139, 0.65)',
      bbMid: 'rgba(100, 116, 139, 0.4)',
    };
  }
  return {
    background: '#08080b',
    text: '#a1a1aa',
    grid: 'rgba(255, 255, 255, 0.055)',
    border: 'rgba(255, 255, 255, 0.09)',
    crosshair: 'rgba(212, 212, 216, 0.35)',
    crosshairLabel: '#18181b',
    up: '#10b981',
    down: '#f43f5e',
    volUp: 'rgba(16, 185, 129, 0.24)',
    volDown: 'rgba(244, 63, 94, 0.24)',
    ema20: '#34d399',
    ema50: '#fbbf24',
    sma200: '#60a5fa',
    bbLine: 'rgba(148, 163, 184, 0.55)',
    bbMid: 'rgba(148, 163, 184, 0.35)',
  };
}

function formatClock(now: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  const offsetMin = -now.getTimezoneOffset();
  const sign = offsetMin >= 0 ? '+' : '-';
  const absH = Math.floor(Math.abs(offsetMin) / 60);
  const absM = Math.abs(offsetMin) % 60;
  const tz = absM === 0 ? `UTC${sign}${absH}` : `UTC${sign}${absH}:${pad(absM)}`;
  return `${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())} ${tz}`;
}

export function ChartsPage() {
  const { resolvedTheme } = useApp();
  const [searchParams, setSearchParams] = useSearchParams();

  const initialPrefs = useMemo(() => {
    const stored = loadChartPrefs();
    const urlSym = searchParams.get('symbol') ?? searchParams.get('s');
    const urlTf = searchParams.get('tf') ?? searchParams.get('i');
    return {
      ...stored,
      symbolId: urlSym ? getMarketSymbol(urlSym).id : stored.symbolId,
      timeframe: urlTf ? getTimeframeOption(urlTf).id : stored.timeframe,
    };
    // Only evaluate initial URL params on mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const [symbolId, setSymbolId] = useState<string>(initialPrefs.symbolId);
  const [timeframe, setTimeframe] = useState<ChartTimeframe>(initialPrefs.timeframe);
  const [indicators, setIndicators] = useState<IndicatorState>(initialPrefs.indicators);
  const [watchlistOpen, setWatchlistOpen] = useState<boolean>(initialPrefs.watchlistOpen);
  const [mobileWatchlistOpen, setMobileWatchlistOpen] = useState(false);
  const [watchlistQuery, setWatchlistQuery] = useState('');

  const [quotes, setQuotes] = useState<Record<string, TickerQuote>>({});
  const [loading, setLoading] = useState(true);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [streamStatus, setStreamStatus] = useState<StreamStatus>('connecting');
  const [reloadNonce, setReloadNonce] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [clockText, setClockText] = useState(() => formatClock(new Date()));

  const [displayCandle, setDisplayCandle] = useState<OhlcCandle | null>(null);
  const [hasCandles, setHasCandles] = useState(false);

  const rootRef = useRef<HTMLElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const candleSeriesRef = useRef<ISeriesApi<'Candlestick'> | null>(null);
  const volumeSeriesRef = useRef<ISeriesApi<'Histogram'> | null>(null);
  const ema20SeriesRef = useRef<ISeriesApi<'Line'> | null>(null);
  const ema50SeriesRef = useRef<ISeriesApi<'Line'> | null>(null);
  const sma200SeriesRef = useRef<ISeriesApi<'Line'> | null>(null);
  const bbUpperSeriesRef = useRef<ISeriesApi<'Line'> | null>(null);
  const bbMiddleSeriesRef = useRef<ISeriesApi<'Line'> | null>(null);
  const bbLowerSeriesRef = useRef<ISeriesApi<'Line'> | null>(null);

  const candlesRef = useRef<OhlcCandle[]>([]);
  const symbolRef = useRef<MarketSymbol>(getMarketSymbol(symbolId));
  const timeframeRef = useRef<ChartTimeframe>(timeframe);
  const indicatorsRef = useRef<IndicatorState>(indicators);
  const themeRef = useRef<'dark' | 'light'>(resolvedTheme);
  const loadingOlderRef = useRef(false);
  const noMoreOlderRef = useRef(false);
  const hoveringRef = useRef(false);
  const pendingRangeRef = useRef<number | null>(null);

  const symbol = useMemo(() => getMarketSymbol(symbolId), [symbolId]);
  const palette = useMemo(() => getThemePalette(resolvedTheme), [resolvedTheme]);

  useEffect(() => {
    symbolRef.current = symbol;
  }, [symbol]);

  useEffect(() => {
    timeframeRef.current = timeframe;
  }, [timeframe]);

  useEffect(() => {
    indicatorsRef.current = indicators;
  }, [indicators]);

  useEffect(() => {
    themeRef.current = resolvedTheme;
  }, [resolvedTheme]);

  // Persist user preferences and keep URL shareable.
  useEffect(() => {
    saveChartPrefs({ symbolId, timeframe, indicators, watchlistOpen });
  }, [symbolId, timeframe, indicators, watchlistOpen]);

  useEffect(() => {
    const next = new URLSearchParams(searchParams);
    if (next.get('symbol') !== symbolId || next.get('tf') !== timeframe) {
      next.delete('s');
      next.delete('i');
      next.set('symbol', symbolId);
      next.set('tf', timeframe);
      setSearchParams(next, { replace: true });
    }
  }, [symbolId, timeframe, searchParams, setSearchParams]);

  // Live clock tick.
  useEffect(() => {
    const timer = window.setInterval(() => setClockText(formatClock(new Date())), 1_000);
    return () => window.clearInterval(timer);
  }, []);

  // Fullscreen listener.
  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const syncIndicators = useCallback((candles: OhlcCandle[]) => {
    const ind = indicatorsRef.current;
    const pal = getThemePalette(themeRef.current);

    if (volumeSeriesRef.current) {
      volumeSeriesRef.current.setData(
        ind.volume
          ? candles.map((c) => ({
              time: c.time,
              value: c.volume,
              color: c.close >= c.open ? pal.volUp : pal.volDown,
            }))
          : []
      );
    }
    if (ema20SeriesRef.current) {
      ema20SeriesRef.current.setData(ind.ema20 ? calculateEMA(candles, 20) : []);
    }
    if (ema50SeriesRef.current) {
      ema50SeriesRef.current.setData(ind.ema50 ? calculateEMA(candles, 50) : []);
    }
    if (sma200SeriesRef.current) {
      sma200SeriesRef.current.setData(ind.sma200 ? calculateSMA(candles, 200) : []);
    }
    if (bbUpperSeriesRef.current && bbMiddleSeriesRef.current && bbLowerSeriesRef.current) {
      if (ind.bb) {
        const bands = calculateBollingerBands(candles, 20, 2);
        bbUpperSeriesRef.current.setData(bands.upper);
        bbMiddleSeriesRef.current.setData(bands.middle);
        bbLowerSeriesRef.current.setData(bands.lower);
      } else {
        bbUpperSeriesRef.current.setData([]);
        bbMiddleSeriesRef.current.setData([]);
        bbLowerSeriesRef.current.setData([]);
      }
    }
  }, []);

  const loadOlderCandles = useCallback(async () => {
    if (loadingOlderRef.current || noMoreOlderRef.current || candlesRef.current.length === 0) {
      return;
    }
    const activeSym = symbolRef.current;
    const activeTf = timeframeRef.current;
    const tfOption = getTimeframeOption(activeTf);
    const earliestTimeMs = candlesRef.current[0].time * 1000;
    const endTimeMs = earliestTimeMs - 1;
    const startTimeMs = Math.max(0, endTimeMs - tfOption.pageSpanMs);

    loadingOlderRef.current = true;
    setLoadingOlder(true);

    try {
      const older = await fetchCandles(activeSym, activeTf, { startTimeMs, endTimeMs });
      if (symbolRef.current.id !== activeSym.id || timeframeRef.current !== activeTf) {
        return;
      }
      if (older.length === 0) {
        noMoreOlderRef.current = true;
        return;
      }
      const prevLen = candlesRef.current.length;
      const merged = mergeCandles(older, candlesRef.current);
      if (merged.length <= prevLen) {
        noMoreOlderRef.current = true;
        return;
      }
      candlesRef.current = merged;
      candleSeriesRef.current?.setData(merged);
      syncIndicators(merged);
    } catch {
      // Keep existing candles intact on transient pagination errors.
    } finally {
      loadingOlderRef.current = false;
      setLoadingOlder(false);
    }
  }, [syncIndicators]);

  // Create chart instance once.
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const pal = getThemePalette(themeRef.current);
    const chart = createChart(container, {
      width: container.clientWidth || 800,
      height: container.clientHeight || 500,
      autoSize: false,
      layout: {
        background: { type: ColorType.Solid, color: pal.background },
        textColor: pal.text,
        fontFamily: 'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
        fontSize: 12,
        attributionLogo: true,
      },
      grid: {
        vertLines: { color: pal.grid },
        horzLines: { color: pal.grid },
      },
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
      },
      timeScale: {
        borderColor: pal.border,
        timeVisible: true,
        secondsVisible: false,
        rightOffset: 6,
        minBarSpacing: 1.5,
      },
    });

    const candleSeries = chart.addSeries(CandlestickSeries, {
      upColor: pal.up,
      downColor: pal.down,
      borderVisible: false,
      wickUpColor: pal.up,
      wickDownColor: pal.down,
      priceFormat: {
        type: 'price',
        precision: symbolRef.current.decimals,
        minMove: symbolRef.current.minMove,
      },
    });

    const volumeSeries = chart.addSeries(HistogramSeries, {
      priceFormat: { type: 'volume' },
      priceScaleId: 'volume',
      lastValueVisible: false,
      priceLineVisible: false,
    });
    chart.priceScale('volume').applyOptions({
      scaleMargins: { top: 0.82, bottom: 0 },
    });

    const ema20Series = chart.addSeries(LineSeries, {
      color: pal.ema20,
      lineWidth: 2,
      priceLineVisible: false,
      lastValueVisible: false,
      crosshairMarkerVisible: false,
    });
    const ema50Series = chart.addSeries(LineSeries, {
      color: pal.ema50,
      lineWidth: 2,
      priceLineVisible: false,
      lastValueVisible: false,
      crosshairMarkerVisible: false,
    });
    const sma200Series = chart.addSeries(LineSeries, {
      color: pal.sma200,
      lineWidth: 2,
      priceLineVisible: false,
      lastValueVisible: false,
      crosshairMarkerVisible: false,
    });
    const bbUpperSeries = chart.addSeries(LineSeries, {
      color: pal.bbLine,
      lineWidth: 1,
      priceLineVisible: false,
      lastValueVisible: false,
      crosshairMarkerVisible: false,
    });
    const bbMiddleSeries = chart.addSeries(LineSeries, {
      color: pal.bbMid,
      lineWidth: 1,
      lineStyle: LineStyle.Dashed,
      priceLineVisible: false,
      lastValueVisible: false,
      crosshairMarkerVisible: false,
    });
    const bbLowerSeries = chart.addSeries(LineSeries, {
      color: pal.bbLine,
      lineWidth: 1,
      priceLineVisible: false,
      lastValueVisible: false,
      crosshairMarkerVisible: false,
    });

    chartRef.current = chart;
    candleSeriesRef.current = candleSeries;
    volumeSeriesRef.current = volumeSeries;
    ema20SeriesRef.current = ema20Series;
    ema50SeriesRef.current = ema50Series;
    sma200SeriesRef.current = sma200Series;
    bbUpperSeriesRef.current = bbUpperSeries;
    bbMiddleSeriesRef.current = bbMiddleSeries;
    bbLowerSeriesRef.current = bbLowerSeries;

    const handleCrosshairMove = (param: MouseEventParams<Time>) => {
      if (!param.point || !param.time || param.point.x < 0 || param.point.y < 0) {
        hoveringRef.current = false;
        const last = candlesRef.current[candlesRef.current.length - 1] ?? null;
        setDisplayCandle(last);
        return;
      }
      const timeSec = Number(param.time);
      const match = candlesRef.current.find((c) => c.time === timeSec);
      if (match) {
        hoveringRef.current = true;
        setDisplayCandle(match);
      }
    };

    const handleLogicalRange = (range: LogicalRange | null) => {
      if (!range || candlesRef.current.length < 20) return;
      if (range.from < 20) {
        void loadOlderCandles();
      }
    };

    chart.subscribeCrosshairMove(handleCrosshairMove);
    chart.timeScale().subscribeVisibleLogicalRangeChange(handleLogicalRange);

    const resizeObserver = new ResizeObserver((entries) => {
      const rect = entries[0]?.contentRect;
      if (!rect || rect.width <= 0 || rect.height <= 0) return;
      chart.applyOptions({
        width: Math.floor(rect.width),
        height: Math.floor(rect.height),
      });
    });
    resizeObserver.observe(container);

    return () => {
      resizeObserver.disconnect();
      chart.unsubscribeCrosshairMove(handleCrosshairMove);
      chart.timeScale().unsubscribeVisibleLogicalRangeChange(handleLogicalRange);
      chart.remove();
      chartRef.current = null;
      candleSeriesRef.current = null;
      volumeSeriesRef.current = null;
      ema20SeriesRef.current = null;
      ema50SeriesRef.current = null;
      sma200SeriesRef.current = null;
      bbUpperSeriesRef.current = null;
      bbMiddleSeriesRef.current = null;
      bbLowerSeriesRef.current = null;
    };
  }, [loadOlderCandles]);

  // Apply theme updates cleanly to existing chart & series.
  useEffect(() => {
    const chart = chartRef.current;
    if (!chart) return;
    chart.applyOptions({
      layout: {
        background: { type: ColorType.Solid, color: palette.background },
        textColor: palette.text,
      },
      grid: {
        vertLines: { color: palette.grid },
        horzLines: { color: palette.grid },
      },
      crosshair: {
        vertLine: { color: palette.crosshair, labelBackgroundColor: palette.crosshairLabel },
        horzLine: { color: palette.crosshair, labelBackgroundColor: palette.crosshairLabel },
      },
      rightPriceScale: { borderColor: palette.border },
      timeScale: { borderColor: palette.border },
    });
    candleSeriesRef.current?.applyOptions({
      upColor: palette.up,
      downColor: palette.down,
      wickUpColor: palette.up,
      wickDownColor: palette.down,
    });
    ema20SeriesRef.current?.applyOptions({ color: palette.ema20 });
    ema50SeriesRef.current?.applyOptions({ color: palette.ema50 });
    sma200SeriesRef.current?.applyOptions({ color: palette.sma200 });
    bbUpperSeriesRef.current?.applyOptions({ color: palette.bbLine });
    bbMiddleSeriesRef.current?.applyOptions({ color: palette.bbMid });
    bbLowerSeriesRef.current?.applyOptions({ color: palette.bbLine });

    if (candlesRef.current.length > 0 && indicatorsRef.current.volume) {
      volumeSeriesRef.current?.setData(
        candlesRef.current.map((c) => ({
          time: c.time,
          value: c.volume,
          color: c.close >= c.open ? palette.volUp : palette.volDown,
        }))
      );
    }
  }, [palette]);

  // Update indicator overlays when toggled.
  useEffect(() => {
    if (candlesRef.current.length > 0) {
      syncIndicators(candlesRef.current);
    }
  }, [indicators, syncIndicators]);

  // Fetch initial candles and subscribe to live WebSocket updates for the active symbol + timeframe.
  useEffect(() => {
    const controller = new AbortController();
    let cancelled = false;
    noMoreOlderRef.current = false;
    hoveringRef.current = false;

    setLoading(true);
    setError(null);
    setStreamStatus('connecting');

    candleSeriesRef.current?.applyOptions({
      priceFormat: {
        type: 'price',
        precision: symbol.decimals,
        minMove: symbol.minMove,
      },
    });

    const loadInitial = async () => {
      try {
        const data = await fetchCandles(symbol, timeframe, { signal: controller.signal });
        if (cancelled) return;
        if (data.length === 0) {
          throw new Error(`No candles returned for ${symbol.label} (${timeframe}).`);
        }

        candlesRef.current = data;
        setHasCandles(true);
        candleSeriesRef.current?.setData(data);
        syncIndicators(data);
        setDisplayCandle(data[data.length - 1]);

        const chart = chartRef.current;
        if (chart) {
          const spanMs = pendingRangeRef.current;
          pendingRangeRef.current = null;
          if (spanMs !== null) {
            const lastTime = data[data.length - 1].time;
            const fromTime = (lastTime - Math.floor(spanMs / 1000)) as Time;
            chart.timeScale().setVisibleRange({
              from: fromTime,
              to: lastTime as Time,
            });
          } else {
            const visibleCount = Math.min(data.length, 140);
            chart.timeScale().setVisibleLogicalRange({
              from: Math.max(0, data.length - visibleCount),
              to: data.length + 4,
            });
          }
          chart.timeScale().applyOptions({
            timeVisible: timeframe !== '1d',
          });
        }
      } catch (err) {
        if (cancelled || (err instanceof DOMException && err.name === 'AbortError')) return;
        setError(err instanceof Error ? err.message : 'Unable to load market data.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    void loadInitial();

    const unsubscribe = subscribeLiveCandle(
      symbol,
      timeframe,
      (live) => {
        if (cancelled || candlesRef.current.length === 0) return;

        const current = candlesRef.current;
        const last = current[current.length - 1];
        if (live.time < last.time) return;

        if (live.time === last.time) {
          current[current.length - 1] = live;
        } else {
          current.push(live);
        }

        candleSeriesRef.current?.update(live);
        const pal = getThemePalette(themeRef.current);
        if (indicatorsRef.current.volume && volumeSeriesRef.current) {
          volumeSeriesRef.current.update({
            time: live.time,
            value: live.volume,
            color: live.close >= live.open ? pal.volUp : pal.volDown,
          });
        }
        // Keep indicator tails fresh on live updates.
        if (
          indicatorsRef.current.ema20 ||
          indicatorsRef.current.ema50 ||
          indicatorsRef.current.sma200 ||
          indicatorsRef.current.bb
        ) {
          syncIndicators(current);
        }

        if (!hoveringRef.current) {
          setDisplayCandle(live);
        }
        setQuotes((prev) => {
          const existing = prev[symbol.coin];
          if (!existing) return prev;
          const changePct =
            existing.prevDayPrice > 0
              ? ((live.close - existing.prevDayPrice) / existing.prevDayPrice) * 100
              : existing.changePct;
          return {
            ...prev,
            [symbol.coin]: {
              ...existing,
              price: live.close,
              changePct,
            },
          };
        });
      },
      (status) => {
        if (!cancelled) setStreamStatus(status);
      }
    );

    return () => {
      cancelled = true;
      controller.abort();
      unsubscribe();
    };
  }, [symbol, timeframe, reloadNonce, syncIndicators]);

  // Periodically refresh watchlist quotes.
  useEffect(() => {
    const controller = new AbortController();
    let mounted = true;

    const loadQuotes = async () => {
      try {
        const next = await fetchWatchlistQuotes(controller.signal);
        if (mounted && Object.keys(next).length > 0) {
          setQuotes(next);
        }
      } catch {
        // Keep last known quotes on transient error.
      }
    };

    void loadQuotes();
    const timer = window.setInterval(loadQuotes, 15_000);
    return () => {
      mounted = false;
      controller.abort();
      window.clearInterval(timer);
    };
  }, []);

  const toggleIndicator = (key: keyof IndicatorState) => {
    setIndicators((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleSelectSymbol = (id: string) => {
    setSymbolId(id);
    setMobileWatchlistOpen(false);
  };

  const handleRangePreset = (spanMs: number | null, suggestedTf: ChartTimeframe) => {
    if (timeframe !== suggestedTf) {
      pendingRangeRef.current = spanMs;
      setTimeframe(suggestedTf);
      return;
    }
    const chart = chartRef.current;
    const data = candlesRef.current;
    if (!chart || data.length === 0) return;
    if (spanMs === null) {
      chart.timeScale().fitContent();
      return;
    }
    const lastTime = data[data.length - 1].time;
    const fromTime = (lastTime - Math.floor(spanMs / 1000)) as Time;
    chart.timeScale().setVisibleRange({ from: fromTime, to: lastTime as Time });
  };

  const handleResetView = () => {
    const chart = chartRef.current;
    const data = candlesRef.current;
    if (!chart || data.length === 0) return;
    const visibleCount = Math.min(data.length, 140);
    chart.timeScale().setVisibleLogicalRange({
      from: Math.max(0, data.length - visibleCount),
      to: data.length + 4,
    });
    chart.priceScale('right').applyOptions({ autoScale: true });
  };

  const handleToggleFullscreen = async () => {
    const el = rootRef.current;
    if (!el) return;
    try {
      if (!document.fullscreenElement) {
        await el.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // Fullscreen may be unavailable in some browsers.
    }
  };

  const filteredSymbols = useMemo(() => {
    const q = watchlistQuery.trim().toLowerCase();
    if (!q) return MARKET_SYMBOLS;
    return MARKET_SYMBOLS.filter(
      (s) =>
        s.label.toLowerCase().includes(q) ||
        s.name.toLowerCase().includes(q) ||
        s.category.toLowerCase().includes(q)
    );
  }, [watchlistQuery]);

  const activeQuote = quotes[symbol.coin];
  const changeValue = displayCandle ? displayCandle.close - displayCandle.open : null;
  const changePct =
    displayCandle && displayCandle.open > 0
      ? ((displayCandle.close - displayCandle.open) / displayCandle.open) * 100
      : null;
  const isUp = (changeValue ?? 0) >= 0;

  const statusMeta =
    streamStatus === 'live'
      ? { label: 'Live', color: 'var(--profit)' }
      : streamStatus === 'connecting' || streamStatus === 'reconnecting'
        ? { label: streamStatus === 'connecting' ? 'Connecting' : 'Reconnecting', color: 'var(--caution)' }
        : { label: 'Delayed', color: 'var(--text-muted)' };

  const watchlistPanel = (
    <div className="flex h-full flex-col">
      <div
        className="flex h-12 shrink-0 items-center justify-between border-b px-3"
        style={{ borderColor: 'var(--border)' }}
      >
        <span className="text-xs font-semibold tracking-wide uppercase" style={{ color: 'var(--text-secondary)' }}>
          Watchlist
        </span>
        <button
          type="button"
          onClick={() => {
            setWatchlistOpen(false);
            setMobileWatchlistOpen(false);
          }}
          aria-label="Close watchlist"
          className="btn-press flex h-7 w-7 items-center justify-center rounded-lg"
          style={{ color: 'var(--text-muted)' }}
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="border-b p-2.5" style={{ borderColor: 'var(--border)' }}>
        <label className="relative flex items-center">
          <Search
            className="pointer-events-none absolute left-2.5 h-3.5 w-3.5"
            style={{ color: 'var(--text-muted)' }}
            aria-hidden="true"
          />
          <input
            type="text"
            value={watchlistQuery}
            onChange={(e) => setWatchlistQuery(e.target.value)}
            placeholder="Filter symbols..."
            className="h-8 w-full rounded-lg border pr-2.5 pl-8 text-xs outline-none"
            style={{
              backgroundColor: 'var(--bg-input)',
              borderColor: 'var(--border)',
              color: 'var(--text-primary)',
            }}
          />
        </label>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-2 py-2">
        {MARKET_CATEGORIES.map((category) => {
          const items = filteredSymbols.filter((s) => s.category === category);
          if (items.length === 0) return null;
          return (
            <div key={category} className="mb-3 last:mb-0">
              <div
                className="px-2 pb-1 text-[10.5px] font-semibold tracking-wider uppercase"
                style={{ color: 'var(--text-muted)' }}
              >
                {category}
              </div>
              <div className="flex flex-col gap-0.5">
                {items.map((item) => {
                  const q = quotes[item.coin];
                  const active = item.id === symbolId;
                  const pct = q?.changePct ?? null;
                  const pctUp = (pct ?? 0) >= 0;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleSelectSymbol(item.id)}
                      className="flex w-full items-center justify-between rounded-lg border px-2 py-1.5 text-left transition-colors"
                      style={{
                        backgroundColor: active ? 'var(--highlight-soft)' : 'transparent',
                        borderColor: active ? 'var(--highlight-border)' : 'transparent',
                      }}
                    >
                      <div className="min-w-0 pr-2">
                        <div
                          className="truncate text-xs font-semibold"
                          style={{ color: active ? 'var(--highlight)' : 'var(--text-primary)' }}
                        >
                          {item.label}
                        </div>
                        <div className="truncate text-[10.5px]" style={{ color: 'var(--text-muted)' }}>
                          {item.name}
                        </div>
                      </div>
                      <div className="shrink-0 text-right tabular-nums">
                        <div className="text-xs font-medium" style={{ color: 'var(--text-primary)' }}>
                          {formatChartPrice(q?.price, item.decimals)}
                        </div>
                        <div
                          className="text-[10.5px] font-medium"
                          style={{
                            color: pct === null ? 'var(--text-muted)' : pctUp ? 'var(--profit)' : 'var(--loss)',
                          }}
                        >
                          {pct === null ? '—' : `${pctUp ? '+' : ''}${pct.toFixed(2)}%`}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
        {filteredSymbols.length === 0 && (
          <p className="px-2 py-6 text-center text-xs" style={{ color: 'var(--text-muted)' }}>
            No matching symbols.
          </p>
        )}
      </div>
    </div>
  );

  return (
    <section
      ref={rootRef}
      aria-label="AXIVON Live Market Charts"
      className="flex h-full min-h-0 w-full flex-col overflow-hidden"
      style={{ backgroundColor: 'var(--bg-surface)', color: 'var(--text-primary)' }}
    >
      {/* Top toolbar */}
      <header
        className="flex h-12 shrink-0 items-center gap-2 overflow-x-auto border-b px-2.5 sm:px-3 no-scrollbar"
        style={{ backgroundColor: 'var(--bg-app)', borderColor: 'var(--border)' }}
      >
        <Link
          to="/app/dashboard"
          aria-label="Back to dashboard"
          className="btn-press inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border md:hidden"
          style={{ borderColor: 'var(--border)', color: 'var(--text-secondary)' }}
        >
          <ArrowLeft className="h-4 w-4" />
        </Link>

        {/* Active symbol pill */}
        <button
          type="button"
          onClick={() => {
            if (window.innerWidth < 1024) {
              setMobileWatchlistOpen(true);
            } else {
              setWatchlistOpen((prev) => !prev);
            }
          }}
          className="btn-press inline-flex h-8 shrink-0 items-center gap-2 rounded-lg border px-2.5 text-xs font-semibold"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border)',
            color: 'var(--text-primary)',
          }}
          title="Switch symbol"
        >
          <span>{symbol.label}</span>
          {activeQuote && (
            <span
              className="tabular-nums text-[11px] font-medium"
              style={{
                color:
                  activeQuote.changePct === null
                    ? 'var(--text-muted)'
                    : activeQuote.changePct >= 0
                      ? 'var(--profit)'
                      : 'var(--loss)',
              }}
            >
              {formatChartPrice(activeQuote.price, symbol.decimals)}
            </span>
          )}
        </button>

        <div className="h-5 w-px shrink-0" style={{ backgroundColor: 'var(--border)' }} />

        {/* Timeframe buttons */}
        <div className="flex shrink-0 items-center gap-0.5" role="tablist" aria-label="Timeframe">
          {TIMEFRAME_OPTIONS.map((opt) => {
            const active = opt.id === timeframe;
            return (
              <button
                key={opt.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setTimeframe(opt.id)}
                className="btn-press h-7 rounded-md px-2 text-xs font-medium tabular-nums transition-colors"
                style={{
                  backgroundColor: active ? 'var(--highlight-soft)' : 'transparent',
                  color: active ? 'var(--highlight)' : 'var(--text-secondary)',
                  border: `1px solid ${active ? 'var(--highlight-border)' : 'transparent'}`,
                }}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        <div className="h-5 w-px shrink-0" style={{ backgroundColor: 'var(--border)' }} />

        {/* Indicator toggles */}
        <div className="flex shrink-0 items-center gap-1" aria-label="Indicators">
          {(
            [
              { key: 'volume', label: 'Vol', color: 'var(--text-primary)' },
              { key: 'ema20', label: 'EMA 20', color: palette.ema20 },
              { key: 'ema50', label: 'EMA 50', color: palette.ema50 },
              { key: 'sma200', label: 'SMA 200', color: palette.sma200 },
              { key: 'bb', label: 'BB', color: palette.bbLine },
            ] as const
          ).map((item) => {
            const active = indicators[item.key];
            return (
              <button
                key={item.key}
                type="button"
                aria-pressed={active}
                onClick={() => toggleIndicator(item.key)}
                className="btn-press inline-flex h-7 items-center gap-1.5 rounded-md border px-2 text-[11px] font-medium"
                style={{
                  backgroundColor: active ? 'var(--bg-elevated)' : 'transparent',
                  borderColor: active ? 'var(--border-strong)' : 'var(--border)',
                  color: active ? 'var(--text-primary)' : 'var(--text-muted)',
                }}
              >
                <span
                  className="h-1.5 w-1.5 rounded-full"
                  style={{ backgroundColor: active ? item.color : 'var(--text-muted)' }}
                  aria-hidden="true"
                />
                {item.label}
              </button>
            );
          })}
        </div>

        <div className="flex-1" />

        {/* Stream status badge */}
        <span
          className="hidden shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium sm:inline-flex"
          style={{
            borderColor: 'var(--border)',
            color: 'var(--text-secondary)',
            backgroundColor: 'var(--bg-surface)',
          }}
        >
          <span
            className="h-1.5 w-1.5 rounded-full"
            style={{ backgroundColor: statusMeta.color }}
            aria-hidden="true"
          />
          {statusMeta.label}
        </span>

        {/* Action icons */}
        <button
          type="button"
          onClick={() => setReloadNonce((n) => n + 1)}
          title="Refresh candles"
          aria-label="Refresh candles"
          className="btn-press inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border"
          style={{ borderColor: 'var(--border)', color: 'var(--text-secondary)' }}
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
        </button>

        <button
          type="button"
          onClick={handleResetView}
          title="Reset zoom and auto-scale"
          aria-label="Reset zoom and auto-scale"
          className="btn-press inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border"
          style={{ borderColor: 'var(--border)', color: 'var(--text-secondary)' }}
        >
          <RotateCcw className="h-3.5 w-3.5" />
        </button>

        <button
          type="button"
          onClick={handleToggleFullscreen}
          title={isFullscreen ? 'Exit fullscreen' : 'Fullscreen'}
          aria-label={isFullscreen ? 'Exit fullscreen' : 'Fullscreen'}
          className="btn-press hidden h-8 w-8 shrink-0 items-center justify-center rounded-lg border sm:inline-flex"
          style={{ borderColor: 'var(--border)', color: 'var(--text-secondary)' }}
        >
          {isFullscreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
        </button>

        <button
          type="button"
          onClick={() => {
            if (window.innerWidth < 1024) {
              setMobileWatchlistOpen((prev) => !prev);
            } else {
              setWatchlistOpen((prev) => !prev);
            }
          }}
          title="Toggle watchlist"
          aria-label="Toggle watchlist"
          className="btn-press inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border"
          style={{
            borderColor: watchlistOpen ? 'var(--highlight-border)' : 'var(--border)',
            color: watchlistOpen ? 'var(--highlight)' : 'var(--text-secondary)',
            backgroundColor: watchlistOpen ? 'var(--highlight-soft)' : 'transparent',
          }}
        >
          {watchlistOpen ? <PanelRightClose className="h-3.5 w-3.5" /> : <PanelRightOpen className="h-3.5 w-3.5" />}
        </button>
      </header>

      {/* Main content area: Chart + Watchlist */}
      <div className="relative flex min-h-0 flex-1 overflow-hidden">
        {/* Chart canvas wrapper */}
        <div className="relative min-h-0 min-w-0 flex-1 overflow-hidden">
          <div ref={containerRef} className="h-full w-full" />

          {/* OHLC Legend overlay */}
          <div
            className="pointer-events-none absolute top-2.5 left-3 z-10 flex max-w-[calc(100%-6rem)] flex-wrap items-center gap-x-2.5 gap-y-0.5 rounded-lg px-2 py-1 text-xs"
            style={{
              backgroundColor:
                resolvedTheme === 'dark' ? 'rgba(8, 8, 11, 0.72)' : 'rgba(252, 252, 253, 0.8)',
              backdropFilter: 'blur(4px)',
            }}
          >
            <span className="font-semibold" style={{ color: 'var(--text-primary)' }}>
              {symbol.name}
            </span>
            <span style={{ color: 'var(--text-muted)' }}>·</span>
            <span className="font-medium tabular-nums" style={{ color: 'var(--text-secondary)' }}>
              {timeframe}
            </span>
            {displayCandle && (
              <div className="flex flex-wrap items-center gap-x-2 tabular-nums text-[11.5px]">
                <span>
                  <span style={{ color: 'var(--text-muted)' }}>O </span>
                  <span style={{ color: isUp ? 'var(--profit)' : 'var(--loss)' }}>
                    {formatChartPrice(displayCandle.open, symbol.decimals)}
                  </span>
                </span>
                <span>
                  <span style={{ color: 'var(--text-muted)' }}>H </span>
                  <span style={{ color: isUp ? 'var(--profit)' : 'var(--loss)' }}>
                    {formatChartPrice(displayCandle.high, symbol.decimals)}
                  </span>
                </span>
                <span>
                  <span style={{ color: 'var(--text-muted)' }}>L </span>
                  <span style={{ color: isUp ? 'var(--profit)' : 'var(--loss)' }}>
                    {formatChartPrice(displayCandle.low, symbol.decimals)}
                  </span>
                </span>
                <span>
                  <span style={{ color: 'var(--text-muted)' }}>C </span>
                  <span style={{ color: isUp ? 'var(--profit)' : 'var(--loss)' }}>
                    {formatChartPrice(displayCandle.close, symbol.decimals)}
                  </span>
                </span>
                {changeValue !== null && changePct !== null && (
                  <span style={{ color: isUp ? 'var(--profit)' : 'var(--loss)' }}>
                    {isUp ? '+' : ''}
                    {formatChartPrice(changeValue, symbol.decimals)} ({isUp ? '+' : ''}
                    {changePct.toFixed(2)}%)
                  </span>
                )}
                {indicators.volume && (
                  <span style={{ color: 'var(--text-muted)' }}>
                    Vol <span style={{ color: 'var(--text-secondary)' }}>{formatCompactVolume(displayCandle.volume)}</span>
                  </span>
                )}
              </div>
            )}
          </div>

          {loadingOlder && (
            <div
              className="pointer-events-none absolute top-2.5 right-20 z-10 rounded-md border px-2 py-0.5 text-[11px]"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border)',
                color: 'var(--text-muted)',
              }}
            >
              Loading history...
            </div>
          )}

          {/* Initial loading overlay */}
          {loading && !hasCandles && (
            <div
              className="absolute inset-0 z-20 flex items-center justify-center gap-2 text-sm"
              style={{ backgroundColor: palette.background, color: 'var(--text-secondary)' }}
            >
              <span
                className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent"
                aria-hidden="true"
              />
              <span>Loading {symbol.label} candles...</span>
            </div>
          )}

          {/* Error banner (preserves candles if any are already rendered) */}
          {error && (
            <div
              role="alert"
              className="absolute inset-x-4 bottom-4 z-20 flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-xs sm:inset-x-auto sm:left-4 sm:max-w-md"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--loss)',
                color: 'var(--text-primary)',
              }}
            >
              <div className="flex items-center gap-2 min-w-0">
                <AlertTriangle className="h-4 w-4 shrink-0" style={{ color: 'var(--loss)' }} />
                <span className="truncate">{error}</span>
              </div>
              <button
                type="button"
                onClick={() => setReloadNonce((n) => n + 1)}
                className="btn-press shrink-0 rounded-lg border px-2.5 py-1 text-xs font-medium"
                style={{
                  borderColor: 'var(--border-strong)',
                  color: 'var(--highlight)',
                }}
              >
                Retry
              </button>
            </div>
          )}
        </div>

        {/* Desktop Watchlist rail */}
        {watchlistOpen && (
          <aside
            aria-label="Market watchlist"
            className="hidden h-full w-64 shrink-0 border-l lg:block"
            style={{ backgroundColor: 'var(--bg-app)', borderColor: 'var(--border)' }}
          >
            {watchlistPanel}
          </aside>
        )}

        {/* Mobile Watchlist drawer */}
        {mobileWatchlistOpen && (
          <div className="fixed inset-0 z-40 flex justify-end lg:hidden" role="dialog" aria-modal="true" aria-label="Watchlist">
            <div
              className="fixed inset-0 bg-black/55 backdrop-blur-xs"
              onClick={() => setMobileWatchlistOpen(false)}
              aria-hidden="true"
            />
            <aside
              className="relative z-10 h-full w-72 max-w-[85vw] border-l"
              style={{ backgroundColor: 'var(--bg-app)', borderColor: 'var(--border)' }}
            >
              {watchlistPanel}
            </aside>
          </div>
        )}
      </div>

      {/* Bottom range & attribution bar */}
      <footer
        className="flex h-9 shrink-0 items-center justify-between gap-2 border-t px-3 text-[11px]"
        style={{
          backgroundColor: 'var(--bg-app)',
          borderColor: 'var(--border)',
          color: 'var(--text-muted)',
        }}
      >
        <div className="flex items-center gap-0.5 overflow-x-auto no-scrollbar">
          {RANGE_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => handleRangePreset(preset.spanMs, preset.suggestedTf)}
              className="btn-press rounded px-2 py-0.5 font-medium transition-colors hover:opacity-100"
              style={{ color: 'var(--text-secondary)' }}
            >
              {preset.label}
            </button>
          ))}
        </div>
        <div className="flex shrink-0 items-center gap-3 tabular-nums">
          <span className="hidden md:inline">
            Data: Hyperliquid public API · Charts: TradingView Lightweight Charts (Apache-2.0)
          </span>
          <span style={{ color: 'var(--text-secondary)' }}>{clockText}</span>
        </div>
      </footer>
    </section>
  );
}
