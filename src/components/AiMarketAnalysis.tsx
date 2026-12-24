import { useEffect, useState, useCallback, useRef, type FormEvent } from 'react';
import { AlertTriangle, CalendarClock, ChevronDown, LayoutGrid, Loader2, Play, RefreshCw, TrendingDown, TrendingUp, Minus } from 'lucide-react';
import { getSupabaseClient } from '../data/supabaseClient';
import { useApp } from '../data/AppContext';
import { hasProAccess } from '../domain/planLimits';
import { ProGateCard } from './ProGateCard';
import { SelectMenu, type SelectMenuOption } from './SelectMenu';

type MarketDirection = 'bullish' | 'bearish' | 'neutral';
type InstrumentCategory = 'forex' | 'commodities' | 'indices' | 'custom';

interface DirectionReason {
  factor: string;
  impact: MarketDirection;
  point: string;
}

interface InstrumentAnalysis {
  symbol: string;
  direction: MarketDirection;
  confidence: 'high' | 'medium' | 'low';
  headline?: string;
  reasons?: DirectionReason[];
  flipRisk?: string;
  keyDrivers: string[];
  summary: string;
}

interface HighImpactEvent {
  date: string;
  time: string;
  currency: string;
  event: string;
  actual: string;
  forecast: string;
  previous: string;
}

interface AiMarketAnalysisResponse {
  overallDirection?: MarketDirection;
  overallReasoning?: string;
  forexAnalysis?: InstrumentAnalysis[];
  commoditiesAnalysis?: InstrumentAnalysis[];
  goldAnalysis?: InstrumentAnalysis;
  indicesAnalysis?: InstrumentAnalysis[];
  customAnalysis?: InstrumentAnalysis[];
  riskFactors?: string[];
  analysisDate?: string;
  modelUsed?: string;
  latestHighImpactNews?: { date: string; events: HighImpactEvent[] } | null;
}

const DEFAULT_FOREX_SYMBOLS = ['EURUSD', 'GBPUSD', 'USDJPY', 'AUDUSD', 'USDCAD', 'USDCHF', 'NZDUSD'];
const DEFAULT_COMMODITY_SYMBOLS = ['XAUUSD', 'XAGUSD', 'USOIL', 'UKOIL'];
const DEFAULT_INDEX_SYMBOLS = ['US30', 'SPX500', 'NAS100', 'GER40', 'UK100', 'JPN225'];

const directionColors: Record<MarketDirection, { bg: string; text: string; border: string; bar: string; label: string }> = {
  bullish: {
    bg: 'var(--profit-bg)',
    text: 'var(--profit)',
    border: 'color-mix(in srgb, var(--profit) 36%, transparent)',
    bar: 'var(--profit)',
    label: 'Bullish',
  },
  bearish: {
    bg: 'var(--loss-bg)',
    text: 'var(--loss)',
    border: 'color-mix(in srgb, var(--loss) 36%, transparent)',
    bar: 'var(--loss)',
    label: 'Bearish',
  },
  neutral: {
    bg: 'var(--bg-surface)',
    text: 'var(--text-secondary)',
    border: 'var(--border)',
    bar: 'var(--text-muted)',
    label: 'Neutral',
  },
};

const confidenceLevels: Record<'high' | 'medium' | 'low', { bars: number; label: string; color: string }> = {
  high: { bars: 3, label: 'High', color: 'var(--profit)' },
  medium: { bars: 2, label: 'Med', color: 'var(--caution)' },
  low: { bars: 1, label: 'Low', color: 'var(--text-muted)' },
};

const CATEGORY_TABS: ReadonlyArray<{ key: InstrumentCategory; label: string }> = [
  { key: 'forex', label: 'Forex' },
  { key: 'commodities', label: 'Metals/Oil' },
  { key: 'indices', label: 'Indices' },
  { key: 'custom', label: 'Custom' },
];

function getCompactHeadline(item: InstrumentAnalysis): { headline: string; hasExtraSummary: boolean } {
  const cleanSummary = item.summary.trim();
  if (item.headline && item.headline.trim()) {
    const cleanHeadline = item.headline.trim();
    return {
      headline: cleanHeadline,
      hasExtraSummary: cleanSummary.length > 0 && cleanSummary.toLowerCase() !== cleanHeadline.toLowerCase(),
    };
  }
  if (!cleanSummary) {
    return { headline: 'No clear catalyst to bias price.', hasExtraSummary: false };
  }
  // Extract the first crisp sentence as the visual thesis so legacy responses stay concise
  const sentenceMatch = cleanSummary.match(/^([^.!?]+[.!?])/);
  const firstSentence = (sentenceMatch ? sentenceMatch[1] : cleanSummary).trim();
  const shortHeadline = firstSentence.length > 92 ? `${firstSentence.slice(0, 89).trimEnd()}…` : firstSentence;
  return {
    headline: shortHeadline,
    hasExtraSummary: cleanSummary.length > shortHeadline.length + 4,
  };
}

function getStructuredReasons(item: InstrumentAnalysis): DirectionReason[] {
  if (item.reasons && item.reasons.length > 0) {
    return item.reasons.slice(0, 3);
  }
  // Gracefully map legacy keyDrivers strings into compact hierarchical rows
  return item.keyDrivers
    .map((raw) => raw.trim())
    .filter(Boolean)
    .slice(0, 3)
    .map((text, idx) => ({
      factor: idx === 0 ? 'Catalyst' : idx === 1 ? 'Driver' : 'Context',
      impact: item.direction,
      point: text,
    }));
}

function getCategoryLabel(symbol: string): string {
  if (DEFAULT_FOREX_SYMBOLS.includes(symbol)) return 'Forex';
  if (DEFAULT_COMMODITY_SYMBOLS.includes(symbol)) return 'Commodity';
  if (DEFAULT_INDEX_SYMBOLS.includes(symbol)) return 'Index';
  return 'Custom';
}

function buildSelectOptions(
  symbols: string[],
  analyzedMap: Record<string, InstrumentAnalysis>
): SelectMenuOption[] {
  return symbols.map((sym) => {
    const analyzed = analyzedMap[sym];
    return analyzed
      ? {
          value: sym,
          label: sym,
          meta: `${analyzed.direction.charAt(0).toUpperCase() + analyzed.direction.slice(1)} · ${analyzed.confidence.toUpperCase()}`,
          dotColor: directionColors[analyzed.direction].text,
        }
      : {
          value: sym,
          label: sym,
        };
  });
}

export function AiMarketAnalysis({
  currencyFilter = '',
  refreshTrigger = 0,
}: {
  currencyFilter?: string;
  refreshTrigger?: number;
}) {
  const { user, profile } = useApp();
  const isPro = hasProAccess(profile, user?.email);
  const [category, setCategory] = useState<InstrumentCategory>('forex');
  const [selectedSymbol, setSelectedSymbol] = useState<string>('EURUSD');
  const [customInput, setCustomInput] = useState<string>('');
  const [analyzedMap, setAnalyzedMap] = useState<Record<string, InstrumentAnalysis>>({});
  const [customSymbols, setCustomSymbols] = useState<string[]>([]);
  const [latestNews, setLatestNews] = useState<{ date: string; events: HighImpactEvent[] } | null>(null);
  const [lastFetched, setLastFetched] = useState<Date | null>(null);
  const [loadingSymbol, setLoadingSymbol] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showAllAnalyzed, setShowAllAnalyzed] = useState<boolean>(false);
  const [showAllEvents, setShowAllEvents] = useState<boolean>(false);
  const [expandedDetails, setExpandedDetails] = useState<Record<string, boolean>>({});

  const isLoadingRef = useRef(false);
  const prevRefreshRef = useRef(refreshTrigger);
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  const getAccessToken = useCallback(async (): Promise<string | undefined> => {
    try {
      const supabase = getSupabaseClient();
      if (!supabase) return undefined;
      const { data } = await supabase.auth.getSession();
      return data.session?.access_token;
    } catch {
      return undefined;
    }
  }, []);

  const analyzeSinglePair = useCallback(
    async (symbolToAnalyze: string, isCustom = false) => {
      const clean = symbolToAnalyze.trim().toUpperCase().replace(/[^A-Z0-9._/-]/g, '');
      if (!clean || isLoadingRef.current) return;

      isLoadingRef.current = true;
      setLoadingSymbol(clean);
      setError(null);
      setSelectedSymbol(clean);

      try {
        const accessToken = await getAccessToken();
        const response = await fetch('/api/ai-market-analysis', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
          },
          body: JSON.stringify({ currencyFilter, symbols: [clean] }),
        });

        if (!response.ok) {
          const errData = await response.json().catch(() => ({}));
          if (response.status === 504 && !errData.error) {
            throw new Error('Market analysis timed out (504). Please retry in a moment.');
          }
          throw new Error(errData.error || `HTTP ${response.status}`);
        }

        const data = (await response.json()) as AiMarketAnalysisResponse;
        const result = data.customAnalysis?.[0];
        if (!result) {
          throw new Error(`No analysis returned for ${clean}.`);
        }

        setAnalyzedMap((prev) => ({ ...prev, [result.symbol]: result }));
        if (isCustom || getCategoryLabel(result.symbol) === 'Custom') {
          setCustomSymbols((prev) =>
            prev.includes(result.symbol) ? prev : [result.symbol, ...prev]
          );
        }
        if (data.latestHighImpactNews !== undefined) {
          setLatestNews(data.latestHighImpactNews ?? null);
        }
        setLastFetched(new Date());
      } catch (err) {
        setError(err instanceof Error ? err.message : `Failed to analyze ${clean}`);
      } finally {
        isLoadingRef.current = false;
        setLoadingSymbol(null);
      }
    },
    [currencyFilter, getAccessToken]
  );

  // Only re-run if the user explicitly clicks the page-level Refresh button *after* having analyzed a pair.
  useEffect(() => {
    if (refreshTrigger > prevRefreshRef.current) {
      prevRefreshRef.current = refreshTrigger;
      if (Object.keys(analyzedMap).length > 0 && selectedSymbol) {
        analyzeSinglePair(selectedSymbol);
      }
    }
  }, [refreshTrigger, analyzedMap, selectedSymbol, analyzeSinglePair]);

  const handleCustomSubmit = (e: FormEvent) => {
    e.preventDefault();
    const clean = customInput.trim().toUpperCase().replace(/[^A-Z0-9._/-]/g, '');
    if (!clean) return;
    setCustomInput('');
    setShowAllAnalyzed(false);
    analyzeSinglePair(clean, true);
  };

  const handleDropdownSelect = (sym: string) => {
    setSelectedSymbol(sym);
    setShowAllAnalyzed(false);
    setError(null);
  };

  const handleCategoryChange = (nextCategory: InstrumentCategory) => {
    setCategory(nextCategory);
    setShowAllAnalyzed(false);
    setError(null);
    if (nextCategory === 'forex' && !DEFAULT_FOREX_SYMBOLS.includes(selectedSymbol)) {
      setSelectedSymbol(DEFAULT_FOREX_SYMBOLS[0]);
    } else if (nextCategory === 'commodities' && !DEFAULT_COMMODITY_SYMBOLS.includes(selectedSymbol)) {
      setSelectedSymbol(DEFAULT_COMMODITY_SYMBOLS[0]);
    } else if (nextCategory === 'indices' && !DEFAULT_INDEX_SYMBOLS.includes(selectedSymbol)) {
      setSelectedSymbol(DEFAULT_INDEX_SYMBOLS[0]);
    }
  };

  const categorySymbols =
    category === 'forex'
      ? DEFAULT_FOREX_SYMBOLS
      : category === 'commodities'
        ? DEFAULT_COMMODITY_SYMBOLS
        : DEFAULT_INDEX_SYMBOLS;

  const trimmedCustom = customInput.trim().toUpperCase().replace(/[^A-Z0-9._/-]/g, '');
  const targetSymbol = category === 'custom' ? trimmedCustom || selectedSymbol : selectedSymbol;
  const targetIsCustom = category === 'custom' && Boolean(trimmedCustom);
  const activeResult = analyzedMap[selectedSymbol] ?? null;
  const analyzedList = Object.values(analyzedMap);
  const newsEvents = latestNews?.events ?? [];
  const visibleEvents = showAllEvents ? newsEvents : newsEvents.slice(0, 4);
  const newsDateLabel = latestNews?.date
    ? new Date(`${latestNews.date}T00:00:00Z`).toLocaleDateString('en-US', {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
        timeZone: 'UTC',
      })
    : null;

  const renderDirectionBadge = (direction: MarketDirection, confidence: 'high' | 'medium' | 'low') => {
    const colors = directionColors[direction];
    const conf = confidenceLevels[confidence];
    const Icon = direction === 'bullish' ? TrendingUp : direction === 'bearish' ? TrendingDown : Minus;
    return (
      <div className="flex shrink-0 items-center gap-2.5 text-xs">
        <span
          className="inline-flex items-center gap-1 font-semibold"
          style={{ color: colors.text }}
        >
          <Icon className="h-3.5 w-3.5 shrink-0" strokeWidth={2.25} aria-hidden="true" />
          <span>{colors.label}</span>
        </span>
        <span aria-hidden="true" style={{ color: 'var(--border)' }}>|</span>
        <span
          className="inline-flex items-center gap-1.5 font-medium"
          style={{ color: 'var(--text-secondary)' }}
          title={`${conf.label} conviction`}
          aria-label={`Confidence: ${conf.label}`}
        >
          <span className="inline-flex items-end gap-[2px]" aria-hidden="true">
            {[1, 2, 3].map((step) => (
              <span
                key={step}
                className="w-[2.5px] rounded-full"
                style={{
                  height: `${step * 2.5 + 3}px`,
                  backgroundColor: step <= conf.bars ? conf.color : 'var(--border)',
                }}
              />
            ))}
          </span>
          <span>{conf.label}</span>
        </span>
      </div>
    );
  };

  const renderInstrumentCard = (item: InstrumentAnalysis) => {
    const colors = directionColors[item.direction];
    const categoryLabel = getCategoryLabel(item.symbol);
    const { headline, hasExtraSummary } = getCompactHeadline(item);
    const reasons = getStructuredReasons(item);
    const isExpanded = Boolean(expandedDetails[item.symbol]);

    return (
      <article
        className="relative overflow-hidden rounded-xl border px-4 py-3 transition-colors"
        style={{
          backgroundColor: 'var(--bg-input)',
          borderColor: 'var(--border)',
        }}
      >
        {/* Subtle left semantic direction accent line */}
        <span
          aria-hidden="true"
          className="absolute inset-y-3 left-0 w-[2.5px] rounded-r-full"
          style={{ backgroundColor: colors.bar }}
        />

        <div className="pl-1.5">
          {/* Row 1: Symbol + headline on left | Clean inline verdict on right */}
          <div className="flex flex-col gap-1.5 sm:flex-row sm:items-baseline sm:justify-between sm:gap-4">
            <div className="min-w-0 flex-1">
              <div className="flex items-baseline gap-2">
                <span
                  className="font-mono text-sm font-bold tracking-tight"
                  style={{ color: 'var(--text-primary)' }}
                >
                  {item.symbol}
                </span>
                <span
                  className="text-[11px] font-medium"
                  style={{ color: 'var(--text-muted)' }}
                >
                  {categoryLabel}
                </span>
              </div>
              <p
                className="mt-0.5 text-[13px] font-medium leading-snug"
                style={{ color: 'var(--text-primary)' }}
              >
                {headline}
              </p>
            </div>

            {renderDirectionBadge(item.direction, item.confidence)}
          </div>

          {/* Row 2: Clean minimal bullet drivers (no nested icon boxes) */}
          {reasons.length > 0 && (
            <ul
              className="mt-2.5 space-y-1 border-t pt-2.5"
              style={{ borderColor: 'var(--border)' }}
            >
              {reasons.map((reason, idx) => {
                const rc = directionColors[reason.impact];
                return (
                  <li key={`${reason.factor}-${idx}`} className="flex items-baseline gap-2 text-xs leading-snug">
                    <span
                      className="inline-block h-1.5 w-1.5 shrink-0 translate-y-[-1px] rounded-full"
                      style={{ backgroundColor: rc.bar }}
                      aria-hidden="true"
                    />
                    <span className="min-w-0 flex-1">
                      {reason.factor.trim() && (
                        <>
                          <span className="font-medium" style={{ color: 'var(--text-primary)' }}>
                            {reason.factor}:
                          </span>{' '}
                        </>
                      )}
                      <span style={{ color: 'var(--text-secondary)' }}>{reason.point}</span>
                    </span>
                  </li>
                );
              })}
            </ul>
          )}

          {/* Row 3: Quiet inline footer */}
          {(item.flipRisk || hasExtraSummary) && (
            <div className="mt-2.5 flex items-center justify-between gap-3 text-[11px]">
              {item.flipRisk ? (
                <span className="inline-flex min-w-0 flex-1 items-center gap-1.5" style={{ color: 'var(--text-muted)' }}>
                  <AlertTriangle className="h-3 w-3 shrink-0" aria-hidden="true" />
                  <span className="truncate">
                    <span className="font-medium" style={{ color: 'var(--text-secondary)' }}>
                      Flip if:
                    </span>{' '}
                    {item.flipRisk}
                  </span>
                </span>
              ) : (
                <span />
              )}

              {hasExtraSummary && (
                <button
                  type="button"
                  onClick={() =>
                    setExpandedDetails((prev) => ({ ...prev, [item.symbol]: !prev[item.symbol] }))
                  }
                  className="-mr-1 inline-flex h-6 shrink-0 items-center gap-1 rounded px-1.5 font-medium transition-opacity hover:opacity-80"
                  style={{ color: 'var(--text-muted)' }}
                  aria-expanded={isExpanded}
                >
                  <span>{isExpanded ? 'Hide note' : 'Full note'}</span>
                  <ChevronDown
                    className={`h-3 w-3 transition-transform duration-150 ${isExpanded ? 'rotate-180' : ''}`}
                    aria-hidden="true"
                  />
                </button>
              )}
            </div>
          )}

          {hasExtraSummary && isExpanded && (
            <p
              className="mt-2 border-t pt-2 text-xs leading-relaxed"
              style={{
                borderColor: 'var(--border)',
                color: 'var(--text-secondary)',
              }}
            >
              {item.summary}
            </p>
          )}
        </div>
      </article>
    );
  };

  if (!isPro) {
    return (
      <ProGateCard
        compact
        title="AI Market Bias Analysis"
        description="Get automated directional bias for Major FX, Commodities, Indices, and custom pairs from upcoming high-impact news."
      />
    );
  }

  return (
    <section
      aria-label="AI Market Bias Analysis"
      className="space-y-3 rounded-2xl border p-3.5 sm:p-4"
      style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border)' }}
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h2 className="text-sm font-semibold tracking-tight" style={{ color: 'var(--text-primary)' }}>
            AI Market Bias
          </h2>
          <span
            className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider"
            style={{
              backgroundColor: 'var(--accent-soft)',
              color: 'var(--accent)',
            }}
          >
            <CalendarClock className="h-3 w-3" aria-hidden="true" />
            Upcoming News
          </span>
        </div>

        <div className="flex items-center gap-2">
          {lastFetched && (
            <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
              {lastFetched.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
            </span>
          )}
          {analyzedList.length > 1 && (
            <button
              type="button"
              onClick={() => setShowAllAnalyzed((v) => !v)}
              className="inline-flex min-h-[30px] items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors"
              style={{
                backgroundColor: showAllAnalyzed ? 'var(--accent-soft)' : 'var(--bg-input)',
                borderColor: showAllAnalyzed ? 'var(--accent)' : 'var(--border)',
                color: showAllAnalyzed ? 'var(--accent)' : 'var(--text-primary)',
              }}
            >
              <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{showAllAnalyzed ? 'Focused' : `All (${analyzedList.length})`}</span>
            </button>
          )}
        </div>
      </div>

      {/* Streamlined Controls: Category Tabs + Pair Picker + Action */}
      <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center">
        <div
          className="grid grid-cols-2 items-center gap-1 rounded-xl border p-1 sm:inline-grid sm:h-10 sm:grid-cols-4 lg:shrink-0"
          role="tablist"
          aria-label="Instrument category"
          style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border)' }}
        >
          {CATEGORY_TABS.map((tab, idx) => {
            const active = category === tab.key;
            return (
              <button
                key={tab.key}
                ref={(node) => {
                  tabRefs.current[tab.key] = node;
                }}
                type="button"
                role="tab"
                tabIndex={active ? 0 : -1}
                aria-selected={active}
                onClick={() => handleCategoryChange(tab.key)}
                onKeyDown={(e) => {
                  if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
                  e.preventDefault();
                  const nextIdx =
                    e.key === 'ArrowRight'
                      ? (idx + 1) % CATEGORY_TABS.length
                      : (idx - 1 + CATEGORY_TABS.length) % CATEGORY_TABS.length;
                  const nextTab = CATEGORY_TABS[nextIdx];
                  handleCategoryChange(nextTab.key);
                  tabRefs.current[nextTab.key]?.focus();
                }}
                className="flex h-9 items-center justify-center rounded-lg px-2.5 text-xs font-medium transition-colors sm:h-[30px]"
                style={{
                  backgroundColor: active ? 'var(--accent-soft)' : 'transparent',
                  color: active ? 'var(--accent)' : 'var(--text-secondary)',
                }}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="flex flex-1 flex-col gap-2 sm:flex-row sm:items-center">
          {category === 'custom' ? (
            <form onSubmit={handleCustomSubmit} className="flex-1">
              <input
                id="custom-ai-pair-input"
                type="text"
                aria-label="Custom pair symbol"
                value={customInput}
                onChange={(e) => setCustomInput(e.target.value)}
                placeholder="Type symbol (e.g. GBPJPY, BTCUSD)..."
                className="h-11 w-full rounded-xl border px-3 text-xs font-mono uppercase sm:h-10"
                style={{
                  backgroundColor: 'var(--bg-input)',
                  borderColor: 'var(--border)',
                  color: 'var(--text-primary)',
                }}
              />
            </form>
          ) : (
            <div className="flex-1">
              <SelectMenu
                size="md"
                value={selectedSymbol}
                options={buildSelectOptions(categorySymbols, analyzedMap)}
                onChange={handleDropdownSelect}
              />
            </div>
          )}

          <button
            type="button"
            onClick={() => {
              if (targetIsCustom) setCustomInput('');
              analyzeSinglePair(targetSymbol, targetIsCustom);
            }}
            disabled={Boolean(loadingSymbol) || !targetSymbol}
            className="btn-press inline-flex h-11 w-full shrink-0 items-center justify-center gap-1.5 rounded-xl px-4 text-xs font-semibold transition-colors disabled:opacity-50 sm:h-10 sm:w-auto"
            style={{
              backgroundColor: 'var(--accent)',
              color: 'var(--accent-fg)',
            }}
          >
            {!targetIsCustom && activeResult ? (
              <RefreshCw className={`h-3.5 w-3.5 ${loadingSymbol ? 'animate-spin' : ''}`} aria-hidden="true" />
            ) : (
              <Play className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>
              {loadingSymbol === targetSymbol
                ? `Analyzing ${targetSymbol}...`
                : !targetIsCustom && activeResult
                  ? `Refresh ${targetSymbol}`
                  : `Analyze ${targetSymbol}`}
            </span>
          </button>
        </div>
      </div>

      {/* Custom Analyzed Pair Quick Chips */}
      {customSymbols.length > 0 && !showAllAnalyzed && (
        <div className="flex flex-wrap items-center gap-1.5">
          {customSymbols.map((sym) => {
            const cp = analyzedMap[sym];
            const isSelected = sym === selectedSymbol;
            return (
              <button
                key={sym}
                type="button"
                onClick={() => {
                  setCategory('custom');
                  setSelectedSymbol(sym);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border px-2 py-0.5 text-[11px] font-mono font-medium transition-colors"
                style={{
                  backgroundColor: isSelected ? 'var(--accent-soft)' : 'var(--bg-input)',
                  borderColor: isSelected ? 'var(--accent)' : 'var(--border)',
                  color: isSelected ? 'var(--accent)' : 'var(--text-primary)',
                }}
              >
                {cp && (
                  <span
                    className="h-1.5 w-1.5 rounded-full"
                    style={{ backgroundColor: directionColors[cp.direction].text }}
                  />
                )}
                {sym}
              </button>
            );
          })}
        </div>
      )}

      {/* Loading / Error / Result */}
      {loadingSymbol && (
        <div
          className="motion-shimmer-organic flex items-center gap-2 rounded-xl border px-3 py-2.5 text-xs"
          style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border)' }}
        >
          <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" style={{ color: 'var(--accent)' }} aria-hidden="true" />
          <span className="motion-shimmer-text font-medium">
            Analyzing upcoming catalysts for <strong className="font-mono">{loadingSymbol}</strong>...
          </span>
        </div>
      )}

      {error && (
        <div
          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs"
          style={{ backgroundColor: 'var(--loss-bg)', borderColor: 'var(--loss)', color: 'var(--text-primary)' }}
        >
          <span>{error}</span>
          <button
            type="button"
            onClick={() => analyzeSinglePair(selectedSymbol)}
            className="rounded-lg border px-2.5 py-1 text-xs font-medium"
            style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border)' }}
          >
            Retry
          </button>
        </div>
      )}

      {!showAllAnalyzed && activeResult && renderInstrumentCard(activeResult)}

      {showAllAnalyzed && analyzedList.length > 0 && (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {analyzedList.map((item) => (
            <div key={item.symbol}>{renderInstrumentCard(item)}</div>
          ))}
        </div>
      )}

      {/* Upcoming Catalysts Strip (shown after analysis) */}
      {newsDateLabel && newsEvents.length > 0 && (
        <div
          className="flex flex-wrap items-center gap-1.5 rounded-xl border px-3 py-2"
          style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border)' }}
        >
          <span className="mr-1 text-[11px] font-semibold uppercase tracking-wide" style={{ color: 'var(--text-muted)' }}>
            {newsDateLabel}:
          </span>
          {visibleEvents.map((e, idx) => (
            <span
              key={`${e.currency}-${e.event}-${idx}`}
              className="inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px]"
              style={{
                backgroundColor: 'var(--bg-surface)',
                color: 'var(--text-primary)',
                borderColor: 'var(--border)',
              }}
              title={[e.time && `Time: ${e.time}`, e.forecast && `Fcst: ${e.forecast}`, e.previous && `Prev: ${e.previous}`]
                .filter(Boolean)
                .join(' · ')}
            >
              <span className="font-mono font-semibold" style={{ color: 'var(--loss)' }}>
                {e.currency}
              </span>
              <span>{e.event}</span>
              {e.time && (
                <span className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                  {e.time}
                </span>
              )}
            </span>
          ))}
          {newsEvents.length > 4 && (
            <button
              type="button"
              onClick={() => setShowAllEvents((v) => !v)}
              className="min-h-[30px] rounded-md px-2 py-1 text-[11px] font-medium"
              style={{ color: 'var(--accent)' }}
            >
              {showAllEvents ? 'Less' : `+${newsEvents.length - 4} more`}
            </button>
          )}
        </div>
      )}
    </section>
  );
}
