import { useEffect, useMemo, useRef, useState } from 'react';
import {
  BarChart3,
  Bell,
  BellRing,
  Camera,
  CandlestickChart,
  ChartArea,
  ChartLine,
  Check,
  ChevronDown,
  GitCompareArrows,
  History,
  LayoutGrid,
  Maximize2,
  Minimize2,
  PanelRightClose,
  PanelRightOpen,
  RefreshCw,
  RotateCcw,
  Search,
  Settings,
  SlidersHorizontal,
  Undo2,
  Redo2,
} from 'lucide-react';
import { INDICATOR_CATALOG } from '../../chart/indicators';
import type { ChartPalette } from '../../chart/palette';
import {
  formatChartPrice,
  formatPercent,
  getMarketSymbol,
  MARKET_CATEGORIES,
  MARKET_SYMBOLS,
  TIMEFRAME_OPTIONS,
} from '../../chart/symbols';
import type {
  ChartLayout,
  ChartTimeframe,
  ChartType,
  IndicatorId,
  IndicatorsState,
  MarketSymbol,
  TickerQuote,
} from '../../chart/types';

type MenuId = 'symbol' | 'type' | 'indicators' | 'compare' | 'layout' | null;
type OpenMenuId = Exclude<MenuId, null>;

const MENU_WIDTHS: Record<OpenMenuId, number> = {
  symbol: 320,
  type: 176,
  indicators: 256,
  compare: 224,
  layout: 176,
};

interface MenuAnchor {
  top: number;
  left: number;
  maxHeight: number;
}

export interface ChartTopBarProps {
  symbol: MarketSymbol;
  timeframe: ChartTimeframe;
  chartType: ChartType;
  compareSymbolId: string | null;
  indicators: IndicatorsState;
  layout: ChartLayout;
  quote: TickerQuote | undefined;
  alertCount: number;
  isFullscreen: boolean;
  replayActive: boolean;
  rightPanelOpen: boolean;
  canUndo: boolean;
  canRedo: boolean;
  palette: ChartPalette;
  onSelectSymbol: (id: string) => void;
  onSelectTimeframe: (tf: ChartTimeframe) => void;
  onSelectChartType: (type: ChartType) => void;
  onToggleIndicator: (id: IndicatorId) => void;
  onOpenIndicators: () => void;
  onSetCompare: (symbolId: string | null) => void;
  onOpenAlerts: () => void;
  onOpenSettings: () => void;
  onOpenShortcuts: () => void;
  onLayoutChange: (layout: ChartLayout) => void;
  onReplayToggle: () => void;
  onScreenshot: () => void;
  onToggleFullscreen: () => void;
  onToggleRightPanel: () => void;
  onRefresh: () => void;
  onResetView: () => void;
  onUndo: () => void;
  onRedo: () => void;
}

const CHART_TYPES: ReadonlyArray<{ id: ChartType; label: string; Icon: typeof CandlestickChart }> = [
  { id: 'candles', label: 'Candles', Icon: CandlestickChart },
  { id: 'heikinAshi', label: 'Heikin Ashi', Icon: CandlestickChart },
  { id: 'bars', label: 'Bars', Icon: BarChart3 },
  { id: 'line', label: 'Line', Icon: ChartLine },
  { id: 'area', label: 'Area', Icon: ChartArea },
];

const LAYOUTS: ReadonlyArray<{ id: ChartLayout; label: string }> = [
  { id: '1', label: 'Single chart' },
  { id: '2v', label: 'Two columns' },
  { id: '2h', label: 'Two rows' },
  { id: '4', label: 'Four charts' },
];

function LayoutGlyph({ layout }: { layout: ChartLayout }) {
  if (layout === '1') {
    return (
      <span className="grid h-3.5 w-4 grid-cols-1 grid-rows-1 gap-0.5">
        <span className="rounded-[2px] bg-current" />
      </span>
    );
  }
  if (layout === '2v') {
    return (
      <span className="grid h-3.5 w-4 grid-cols-2 grid-rows-1 gap-0.5">
        <span className="rounded-[2px] bg-current" />
        <span className="rounded-[2px] bg-current" />
      </span>
    );
  }
  if (layout === '2h') {
    return (
      <span className="grid h-3.5 w-4 grid-cols-1 grid-rows-2 gap-0.5">
        <span className="rounded-[2px] bg-current" />
        <span className="rounded-[2px] bg-current" />
      </span>
    );
  }
  return (
    <span className="grid h-3.5 w-4 grid-cols-2 grid-rows-2 gap-0.5">
      <span className="rounded-[2px] bg-current" />
      <span className="rounded-[2px] bg-current" />
      <span className="rounded-[2px] bg-current" />
      <span className="rounded-[2px] bg-current" />
    </span>
  );
}

export function ChartTopBar({
  symbol,
  timeframe,
  chartType,
  compareSymbolId,
  indicators,
  layout,
  quote,
  alertCount,
  isFullscreen,
  replayActive,
  rightPanelOpen,
  canUndo,
  canRedo,
  palette,
  onSelectSymbol,
  onSelectTimeframe,
  onSelectChartType,
  onToggleIndicator,
  onOpenIndicators,
  onSetCompare,
  onOpenAlerts,
  onOpenSettings,
  onOpenShortcuts,
  onLayoutChange,
  onReplayToggle,
  onScreenshot,
  onToggleFullscreen,
  onToggleRightPanel,
  onRefresh,
  onResetView,
  onUndo,
  onRedo,
}: ChartTopBarProps) {
  const [openMenu, setOpenMenu] = useState<MenuId>(null);
  const [menuAnchor, setMenuAnchor] = useState<MenuAnchor | null>(null);
  const [search, setSearch] = useState('');
  const headerRef = useRef<HTMLElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!openMenu) return;
    const close = () => {
      setOpenMenu(null);
      setMenuAnchor(null);
    };
    const onDown = (event: PointerEvent) => {
      if (headerRef.current && !headerRef.current.contains(event.target as Node)) {
        close();
      }
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close();
    };
    const onScroll = (event: Event) => {
      const target = event.target instanceof Node ? event.target : null;
      // Scrolling the open dropdown's own list must not dismiss it; scrolling
      // the page or the horizontally scrollable top bar should.
      if (target && headerRef.current && target !== headerRef.current && headerRef.current.contains(target)) {
        return;
      }
      close();
    };
    window.addEventListener('pointerdown', onDown);
    window.addEventListener('keydown', onKey);
    window.addEventListener('resize', close);
    window.addEventListener('scroll', onScroll, true);
    return () => {
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('resize', close);
      window.removeEventListener('scroll', onScroll, true);
    };
  }, [openMenu]);

  useEffect(() => {
    if (openMenu === 'symbol') {
      const timer = window.setTimeout(() => searchRef.current?.focus(), 20);
      return () => window.clearTimeout(timer);
    }
    setSearch('');
    return undefined;
  }, [openMenu]);

  const filteredSymbols = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return MARKET_SYMBOLS;
    return MARKET_SYMBOLS.filter(
      (item) =>
        item.id.toLowerCase().includes(q) ||
        item.label.toLowerCase().includes(q) ||
        item.name.toLowerCase().includes(q) ||
        item.route.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q)
    );
  }, [search]);

  const activeChartType = CHART_TYPES.find((item) => item.id === chartType) ?? CHART_TYPES[0];
  const compareSymbol = compareSymbolId ? getMarketSymbol(compareSymbolId) : null;
  const quotePct = quote?.changePct ?? null;
  const quoteUp = (quotePct ?? 0) >= 0;
  const enabledIndicatorCount = INDICATOR_CATALOG.filter((meta) => indicators[meta.id]?.enabled).length;

  const closeMenu = () => {
    setOpenMenu(null);
    setMenuAnchor(null);
  };

  // Menus are position: fixed so the header's horizontal scroll container cannot
  // clip them (overflow-x: auto also clips vertical overflow). Keep them inside
  // the viewport and sized to the space left below the trigger.
  const toggleMenu = (menu: OpenMenuId, trigger: HTMLElement) => {
    if (openMenu === menu) {
      closeMenu();
      return;
    }
    const rect = trigger.getBoundingClientRect();
    const margin = 8;
    const width = Math.min(MENU_WIDTHS[menu], window.innerWidth - margin * 2);
    const top = rect.bottom + 6;
    const available = Math.max(120, window.innerHeight - top - margin);
    const maxHeight =
      menu === 'symbol'
        ? Math.min(window.innerHeight * 0.7, available)
        : menu === 'compare'
          ? Math.min(320, available)
          : available;
    setMenuAnchor({
      top,
      left: Math.max(margin, Math.min(rect.left, window.innerWidth - width - margin)),
      maxHeight,
    });
    setOpenMenu(menu);
  };

  const menuStyle = {
    backgroundColor: 'var(--bg-elevated)',
    borderColor: 'var(--border)',
    color: 'var(--text-primary)',
  } as const;

  const iconButtonClass =
    'btn-press inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border transition-colors';
  const iconButtonStyle = { borderColor: 'var(--border)', color: 'var(--text-secondary)' } as const;

  const menuItemClass =
    'btn-press flex w-full items-center justify-between gap-3 rounded-md px-2 py-1.5 text-left text-xs transition-colors';

  return (
    <header
      ref={headerRef}
      className="relative z-40 flex h-12 shrink-0 items-center gap-1.5 overflow-x-auto border-b px-2 sm:gap-2 sm:px-3 no-scrollbar"
      style={{ backgroundColor: 'var(--bg-app)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
    >
      {/* Symbol picker */}
      <div className="relative shrink-0">
        <button
          type="button"
          onClick={(event) => toggleMenu('symbol', event.currentTarget)}
          aria-haspopup="listbox"
          aria-expanded={openMenu === 'symbol'}
          className="btn-press inline-flex h-8 items-center gap-2 rounded-lg border px-2.5 text-xs font-semibold"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: openMenu === 'symbol' ? 'var(--highlight-border)' : 'var(--border)',
            color: 'var(--text-primary)',
          }}
          title="Search and switch symbol"
        >
          <Search className="h-3.5 w-3.5" style={{ color: 'var(--text-muted)' }} />
          <span>{symbol.label}</span>
          {quote && (
            <span
              className="hidden text-[11px] font-medium tabular-nums sm:inline"
              style={{
                color: quotePct === null ? 'var(--text-muted)' : quoteUp ? 'var(--profit)' : 'var(--loss)',
              }}
            >
              {formatChartPrice(quote.price, symbol.decimals)}
              {quotePct !== null && ` ${formatPercent(quotePct, 2)}`}
            </span>
          )}
          <ChevronDown className="h-3 w-3" style={{ color: 'var(--text-muted)' }} />
        </button>

        {openMenu === 'symbol' && menuAnchor && (
          <div
            className="fixed z-50 flex w-80 max-w-[calc(100vw-1rem)] flex-col overflow-hidden rounded-xl border shadow-2xl"
            style={{ ...menuStyle, top: menuAnchor.top, left: menuAnchor.left, maxHeight: menuAnchor.maxHeight }}
            role="listbox"
            aria-label="Symbols"
          >
            <div className="border-b p-2" style={{ borderColor: 'var(--border)' }}>
              <label className="relative flex items-center">
                <Search
                  className="pointer-events-none absolute left-2.5 h-3.5 w-3.5"
                  style={{ color: 'var(--text-muted)' }}
                />
                <input
                  ref={searchRef}
                  type="text"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search markets, e.g. XAUUSD, BTC, NAS100..."
                  className="h-8 w-full rounded-lg border pr-2.5 pl-8 text-xs outline-none"
                  style={{
                    backgroundColor: 'var(--bg-input)',
                    borderColor: 'var(--border)',
                    color: 'var(--text-primary)',
                  }}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' && filteredSymbols.length > 0) {
                      onSelectSymbol(filteredSymbols[0].id);
                      closeMenu();
                    }
                  }}
                />
              </label>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto p-1.5">
              {MARKET_CATEGORIES.map((category) => {
                const items = filteredSymbols.filter((item) => item.category === category);
                if (items.length === 0) return null;
                return (
                  <div key={category} className="mb-1.5 last:mb-0">
                    <div
                      className="px-2 py-1 text-[10px] font-semibold tracking-wider uppercase"
                      style={{ color: 'var(--text-muted)' }}
                    >
                      {category}
                    </div>
                    {items.map((item) => {
                      const active = item.id === symbol.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          role="option"
                          aria-selected={active}
                          className={menuItemClass}
                          style={{
                            backgroundColor: active ? 'var(--highlight-soft)' : 'transparent',
                          }}
                          onClick={() => {
                            onSelectSymbol(item.id);
                            closeMenu();
                          }}
                        >
                          <span className="min-w-0">
                            <span
                              className="block truncate text-xs font-semibold"
                              style={{ color: active ? 'var(--highlight)' : 'var(--text-primary)' }}
                            >
                              {item.label}
                            </span>
                            <span className="block truncate text-[10.5px]" style={{ color: 'var(--text-muted)' }}>
                              {item.name}
                            </span>
                          </span>
                          <span
                            className="shrink-0 rounded px-1.5 py-0.5 text-[10px]"
                            style={{ backgroundColor: 'var(--bg-app)', color: 'var(--text-muted)' }}
                          >
                            {item.priceSource === 'oracle' ? 'Oracle' : 'Spot'}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                );
              })}
              {filteredSymbols.length === 0 && (
                <p className="px-2 py-5 text-center text-xs" style={{ color: 'var(--text-muted)' }}>
                  No matching symbols.
                </p>
              )}
            </div>
          </div>
        )}
      </div>

      <div className="h-5 w-px shrink-0" style={{ backgroundColor: 'var(--border)' }} />

      {/* Timeframes */}
      <div className="flex shrink-0 items-center gap-0.5" role="tablist" aria-label="Timeframe">
        {TIMEFRAME_OPTIONS.map((option) => {
          const active = option.id === timeframe;
          return (
            <button
              key={option.id}
              type="button"
              role="tab"
              aria-selected={active}
              title={option.description}
              onClick={() => onSelectTimeframe(option.id)}
              className="btn-press h-7 rounded-md px-2 text-xs font-medium tabular-nums transition-colors"
              style={{
                backgroundColor: active ? 'var(--highlight-soft)' : 'transparent',
                color: active ? 'var(--highlight)' : 'var(--text-secondary)',
                border: `1px solid ${active ? 'var(--highlight-border)' : 'transparent'}`,
              }}
            >
              {option.label}
            </button>
          );
        })}
      </div>

      <div className="h-5 w-px shrink-0" style={{ backgroundColor: 'var(--border)' }} />

      {/* Chart type */}
      <div className="relative shrink-0">
        <button
          type="button"
          onClick={(event) => toggleMenu('type', event.currentTarget)}
          aria-haspopup="menu"
          aria-expanded={openMenu === 'type'}
          title="Chart type"
          className="btn-press inline-flex h-8 items-center gap-1.5 rounded-lg border px-2 text-[11px] font-medium"
          style={{
            borderColor: openMenu === 'type' ? 'var(--highlight-border)' : 'var(--border)',
            color: 'var(--text-secondary)',
          }}
        >
          <activeChartType.Icon className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">{activeChartType.label}</span>
          <ChevronDown className="h-3 w-3" />
        </button>
        {openMenu === 'type' && menuAnchor && (
          <div
            className="fixed z-50 w-44 overflow-y-auto rounded-xl border p-1 shadow-2xl"
            style={{ ...menuStyle, top: menuAnchor.top, left: menuAnchor.left, maxHeight: menuAnchor.maxHeight }}
            role="menu"
          >
            {CHART_TYPES.map(({ id, label, Icon }) => (
              <button
                key={id}
                type="button"
                role="menuitemradio"
                aria-checked={chartType === id}
                className={menuItemClass}
                style={{ backgroundColor: chartType === id ? 'var(--highlight-soft)' : 'transparent' }}
                onClick={() => {
                  onSelectChartType(id);
                  closeMenu();
                }}
              >
                <span className="inline-flex items-center gap-2">
                  <Icon className="h-3.5 w-3.5" />
                  {label}
                </span>
                {chartType === id && <Check className="h-3.5 w-3.5" style={{ color: 'var(--highlight)' }} />}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Indicators */}
      <div className="relative shrink-0">
        <button
          type="button"
          onClick={(event) => toggleMenu('indicators', event.currentTarget)}
          aria-haspopup="menu"
          aria-expanded={openMenu === 'indicators'}
          title="Indicators"
          className="btn-press inline-flex h-8 items-center gap-1.5 rounded-lg border px-2 text-[11px] font-medium"
          style={{
            borderColor: openMenu === 'indicators' ? 'var(--highlight-border)' : 'var(--border)',
            color: 'var(--text-secondary)',
          }}
        >
          <SlidersHorizontal className="h-3.5 w-3.5" />
          <span className="hidden md:inline">Indicators</span>
          <span
            className="rounded px-1 text-[10px] font-semibold tabular-nums"
            style={{ backgroundColor: 'var(--highlight-soft)', color: 'var(--highlight)' }}
          >
            {enabledIndicatorCount}
          </span>
        </button>
        {openMenu === 'indicators' && menuAnchor && (
          <div
            className="fixed z-50 w-64 overflow-y-auto rounded-xl border p-1.5 shadow-2xl"
            style={{ ...menuStyle, top: menuAnchor.top, left: menuAnchor.left, maxHeight: menuAnchor.maxHeight }}
            role="menu"
          >
            {INDICATOR_CATALOG.map((meta) => {
              const active = indicators[meta.id]?.enabled ?? false;
              return (
                <button
                  key={meta.id}
                  type="button"
                  role="menuitemcheckbox"
                  aria-checked={active}
                  className={menuItemClass}
                  title={meta.description}
                  onClick={() => onToggleIndicator(meta.id)}
                >
                  <span className="flex items-center gap-2">
                    <span
                      className="flex h-4 w-4 items-center justify-center rounded border"
                      style={{
                        borderColor: active ? 'var(--highlight)' : 'var(--border)',
                        backgroundColor: active ? 'var(--highlight)' : 'transparent',
                        color: '#ffffff',
                      }}
                    >
                      {active && <Check className="h-3 w-3" />}
                    </span>
                    <span>{meta.name}</span>
                  </span>
                  <span className="text-[10px] uppercase" style={{ color: 'var(--text-muted)' }}>
                    {meta.pane === 'sub' ? 'pane' : meta.pane === 'overlay' ? 'overlay' : 'main'}
                  </span>
                </button>
              );
            })}
            <div className="mt-1 border-t pt-1" style={{ borderColor: 'var(--border)' }}>
              <button
                type="button"
                className={menuItemClass}
                style={{ color: 'var(--highlight)' }}
                onClick={() => {
                  closeMenu();
                  onOpenIndicators();
                }}
              >
                <span>All indicators & parameters…</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Compare */}
      <div className="relative hidden shrink-0 sm:block">
        <button
          type="button"
          onClick={(event) => toggleMenu('compare', event.currentTarget)}
          aria-haspopup="menu"
          aria-expanded={openMenu === 'compare'}
          title="Overlay a comparison symbol"
          className="btn-press inline-flex h-8 items-center gap-1.5 rounded-lg border px-2 text-[11px] font-medium"
          style={{
            borderColor: compareSymbolId
              ? 'var(--highlight-border)'
              : openMenu === 'compare'
                ? 'var(--highlight-border)'
                : 'var(--border)',
            color: compareSymbolId ? 'var(--highlight)' : 'var(--text-secondary)',
            backgroundColor: compareSymbolId ? 'var(--highlight-soft)' : 'transparent',
          }}
        >
          <GitCompareArrows className="h-3.5 w-3.5" />
          <span className="hidden md:inline">{compareSymbol ? compareSymbol.label : 'Compare'}</span>
        </button>
        {openMenu === 'compare' && menuAnchor && (
          <div
            className="fixed z-50 w-56 overflow-y-auto rounded-xl border p-1 shadow-2xl"
            style={{ ...menuStyle, top: menuAnchor.top, left: menuAnchor.left, maxHeight: menuAnchor.maxHeight }}
            role="menu"
          >
            <button
              type="button"
              role="menuitemradio"
              aria-checked={compareSymbolId === null}
              className={menuItemClass}
              style={{ backgroundColor: compareSymbolId === null ? 'var(--highlight-soft)' : 'transparent' }}
              onClick={() => {
                onSetCompare(null);
                closeMenu();
              }}
            >
              <span>None</span>
              {compareSymbolId === null && <Check className="h-3.5 w-3.5" style={{ color: 'var(--highlight)' }} />}
            </button>
            <div className="my-1 h-px" style={{ backgroundColor: 'var(--border)' }} />
            {MARKET_SYMBOLS.filter((item) => item.id !== symbol.id).map((item) => (
              <button
                key={item.id}
                type="button"
                role="menuitemradio"
                aria-checked={compareSymbolId === item.id}
                className={menuItemClass}
                style={{ backgroundColor: compareSymbolId === item.id ? 'var(--highlight-soft)' : 'transparent' }}
                onClick={() => {
                  onSetCompare(item.id);
                  closeMenu();
                }}
              >
                <span className="truncate">
                  {item.label}
                  <span className="ml-1.5 text-[10px]" style={{ color: 'var(--text-muted)' }}>
                    {item.name}
                  </span>
                </span>
                {compareSymbolId === item.id && <Check className="h-3.5 w-3.5" style={{ color: 'var(--highlight)' }} />}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Layouts */}
      <div className="relative shrink-0">
        <button
          type="button"
          onClick={(event) => toggleMenu('layout', event.currentTarget)}
          aria-haspopup="menu"
          aria-expanded={openMenu === 'layout'}
          title="Chart layout"
          className="btn-press inline-flex h-8 items-center gap-1 rounded-lg border px-2"
          style={{
            borderColor: openMenu === 'layout' ? 'var(--highlight-border)' : 'var(--border)',
            color: 'var(--text-secondary)',
          }}
        >
          <LayoutGrid className="h-3.5 w-3.5" />
          <ChevronDown className="h-3 w-3" />
        </button>
        {openMenu === 'layout' && menuAnchor && (
          <div
            className="fixed z-50 w-44 overflow-y-auto rounded-xl border p-1 shadow-2xl"
            style={{ ...menuStyle, top: menuAnchor.top, left: menuAnchor.left, maxHeight: menuAnchor.maxHeight }}
            role="menu"
          >
            {LAYOUTS.map((item) => (
              <button
                key={item.id}
                type="button"
                role="menuitemradio"
                aria-checked={layout === item.id}
                className={menuItemClass}
                style={{ backgroundColor: layout === item.id ? 'var(--highlight-soft)' : 'transparent' }}
                onClick={() => {
                  onLayoutChange(item.id);
                  closeMenu();
                }}
              >
                <span className="inline-flex items-center gap-2">
                  <span style={{ color: 'var(--text-secondary)' }}>
                    <LayoutGlyph layout={item.id} />
                  </span>
                  {item.label}
                </span>
                {layout === item.id && <Check className="h-3.5 w-3.5" style={{ color: 'var(--highlight)' }} />}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="flex-1" />

      {/* Replay */}
      <button
        type="button"
        onClick={onReplayToggle}
        title={replayActive ? 'Exit bar replay' : 'Bar replay'}
        aria-label="Toggle bar replay"
        aria-pressed={replayActive}
        className={iconButtonClass}
        style={{
          borderColor: replayActive ? 'var(--highlight-border)' : 'var(--border)',
          color: replayActive ? 'var(--highlight)' : 'var(--text-secondary)',
          backgroundColor: replayActive ? 'var(--highlight-soft)' : 'transparent',
        }}
      >
        <History className="h-3.5 w-3.5" />
      </button>

      {/* Alerts */}
      <button
        type="button"
        onClick={onOpenAlerts}
        title="Price alerts"
        aria-label="Price alerts"
        className={`${iconButtonClass} relative`}
        style={iconButtonStyle}
      >
        {alertCount > 0 ? <BellRing className="h-3.5 w-3.5" /> : <Bell className="h-3.5 w-3.5" />}
        {alertCount > 0 && (
          <span
            className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full px-0.5 text-[9px] font-bold"
            style={{ backgroundColor: palette.compare, color: '#09090b' }}
          >
            {alertCount}
          </span>
        )}
      </button>

      {/* Screenshot */}
      <button
        type="button"
        onClick={onScreenshot}
        title="Save chart screenshot"
        aria-label="Save chart screenshot"
        className={`${iconButtonClass} hidden sm:inline-flex`}
        style={iconButtonStyle}
      >
        <Camera className="h-3.5 w-3.5" />
      </button>

      {/* Undo / redo */}
      <button
        type="button"
        onClick={onUndo}
        disabled={!canUndo}
        title="Undo drawing change"
        aria-label="Undo drawing change"
        className={`${iconButtonClass} hidden lg:inline-flex`}
        style={{ ...iconButtonStyle, opacity: canUndo ? 1 : 0.35 }}
      >
        <Undo2 className="h-3.5 w-3.5" />
      </button>
      <button
        type="button"
        onClick={onRedo}
        disabled={!canRedo}
        title="Redo drawing change"
        aria-label="Redo drawing change"
        className={`${iconButtonClass} hidden lg:inline-flex`}
        style={{ ...iconButtonStyle, opacity: canRedo ? 1 : 0.35 }}
      >
        <Redo2 className="h-3.5 w-3.5" />
      </button>

      <button
        type="button"
        onClick={onRefresh}
        title="Refresh market data"
        aria-label="Refresh market data"
        className={iconButtonClass}
        style={iconButtonStyle}
      >
        <RefreshCw className="h-3.5 w-3.5" />
      </button>
      <button
        type="button"
        onClick={onResetView}
        title="Reset chart view (Alt+R)"
        aria-label="Reset chart view"
        className={`${iconButtonClass} hidden md:inline-flex`}
        style={iconButtonStyle}
      >
        <RotateCcw className="h-3.5 w-3.5" />
      </button>
      <button
        type="button"
        onClick={onOpenSettings}
        title="Chart settings"
        aria-label="Chart settings"
        className={iconButtonClass}
        style={iconButtonStyle}
      >
        <Settings className="h-3.5 w-3.5" />
      </button>
      <button
        type="button"
        onClick={onOpenShortcuts}
        title="Keyboard shortcuts"
        aria-label="Keyboard shortcuts"
        className={`${iconButtonClass} hidden xl:inline-flex`}
        style={iconButtonStyle}
      >
        <span className="text-[10px] font-bold">?</span>
      </button>
      <button
        type="button"
        onClick={onToggleFullscreen}
        title={isFullscreen ? 'Exit fullscreen' : 'Fullscreen'}
        aria-label={isFullscreen ? 'Exit fullscreen' : 'Fullscreen'}
        className={`${iconButtonClass} hidden sm:inline-flex`}
        style={iconButtonStyle}
      >
        {isFullscreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
      </button>
      <button
        type="button"
        onClick={onToggleRightPanel}
        title="Toggle side panel"
        aria-label="Toggle side panel"
        className={iconButtonClass}
        style={{
          borderColor: rightPanelOpen ? 'var(--highlight-border)' : 'var(--border)',
          color: rightPanelOpen ? 'var(--highlight)' : 'var(--text-secondary)',
          backgroundColor: rightPanelOpen ? 'var(--highlight-soft)' : 'transparent',
        }}
      >
        {rightPanelOpen ? (
          <PanelRightClose className="h-3.5 w-3.5" />
        ) : (
          <PanelRightOpen className="h-3.5 w-3.5" />
        )}
      </button>
    </header>
  );
}
