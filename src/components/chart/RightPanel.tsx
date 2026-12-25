import { useMemo, useState } from 'react';
import {
  Bell,
  BellPlus,
  Info,
  List,
  Search,
  Star,
  StickyNote,
  Trash2,
  X,
} from 'lucide-react';
import type { PaneRuntimeState } from './paneUtils';
import { INDICATOR_CATALOG } from '../../chart/indicators';
import {
  formatChartPrice,
  formatCompactVolume,
  formatPercent,
  getMarketSymbol,
  MARKET_CATEGORIES,
  MARKET_SYMBOLS,
  VENUE_LABELS,
} from '../../chart/symbols';
import type {
  ChartTimeframe,
  ChartType,
  IndicatorsState,
  MarketSymbol,
  PriceAlert,
  RightPanelTab,
  TickerQuote,
} from '../../chart/types';

export interface RightPanelProps {
  tab: RightPanelTab;
  onTabChange: (tab: RightPanelTab) => void;
  activeSymbol: MarketSymbol;
  activeTimeframe: ChartTimeframe;
  activeChartType: ChartType;
  activePaneState: PaneRuntimeState | null;
  activeDrawingCount: number;
  indicators: IndicatorsState;
  quotes: Record<string, TickerQuote>;
  favorites: string[];
  alerts: PriceAlert[];
  notes: Record<string, string>;
  onSelectSymbol: (id: string) => void;
  onToggleFavorite: (id: string) => void;
  onNewAlert: () => void;
  onRemoveAlert: (id: string) => void;
  onNoteChange: (symbolId: string, value: string) => void;
  onClose: () => void;
}

const TABS: ReadonlyArray<{ id: RightPanelTab; label: string; Icon: typeof List }> = [
  { id: 'watchlist', label: 'Watchlist', Icon: List },
  { id: 'alerts', label: 'Alerts', Icon: Bell },
  { id: 'details', label: 'Details', Icon: Info },
  { id: 'notes', label: 'Notes', Icon: StickyNote },
];

const CHART_TYPE_LABELS: Record<ChartType, string> = {
  candles: 'Candlesticks',
  heikinAshi: 'Heikin Ashi',
  bars: 'OHLC bars',
  line: 'Line',
  area: 'Area',
};

function statusLabel(status: PaneRuntimeState['streamStatus'] | undefined): string {
  switch (status) {
    case 'live':
      return 'Live';
    case 'connecting':
      return 'Connecting';
    case 'reconnecting':
      return 'Reconnecting';
    case 'offline':
      return 'Delayed';
    default:
      return '—';
  }
}

export function RightPanel({
  tab,
  onTabChange,
  activeSymbol,
  activeTimeframe,
  activeChartType,
  activePaneState,
  activeDrawingCount,
  indicators,
  quotes,
  favorites,
  alerts,
  notes,
  onSelectSymbol,
  onToggleFavorite,
  onNewAlert,
  onRemoveAlert,
  onNoteChange,
  onClose,
}: RightPanelProps) {
  const [watchQuery, setWatchQuery] = useState('');

  const filteredSymbols = useMemo(() => {
    const q = watchQuery.trim().toLowerCase();
    if (!q) return MARKET_SYMBOLS;
    return MARKET_SYMBOLS.filter(
      (item) =>
        item.id.toLowerCase().includes(q) ||
        item.label.toLowerCase().includes(q) ||
        item.name.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q)
    );
  }, [watchQuery]);

  const favoriteSet = useMemo(() => new Set(favorites), [favorites]);
  const activeAlertsCount = alerts.filter((alert) => !alert.triggeredAt).length;
  const enabledIndicators = INDICATOR_CATALOG.filter((meta) => indicators[meta.id]?.enabled);
  const activeQuote = quotes[activeSymbol.coin];

  const renderSymbolRow = (item: MarketSymbol) => {
    const quote = quotes[item.coin];
    const active = item.id === activeSymbol.id;
    const pct = quote?.changePct ?? null;
    const pctUp = (pct ?? 0) >= 0;
    const isFavorite = favoriteSet.has(item.id);
    return (
      <div
        key={item.id}
        className="flex items-center gap-0.5 rounded-lg border pr-1 transition-colors"
        style={{
          backgroundColor: active ? 'var(--highlight-soft)' : 'transparent',
          borderColor: active ? 'var(--highlight-border)' : 'transparent',
        }}
      >
        <button
          type="button"
          onClick={() => onSelectSymbol(item.id)}
          className="btn-press flex min-w-0 flex-1 items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-left"
          title={`${item.label} · ${item.name}`}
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
          <span className="shrink-0 text-right tabular-nums">
            <span className="block text-xs font-medium" style={{ color: 'var(--text-primary)' }}>
              {formatChartPrice(quote?.price, item.decimals)}
            </span>
            <span
              className="block text-[10.5px] font-medium"
              style={{
                color: pct === null ? 'var(--text-muted)' : pctUp ? 'var(--profit)' : 'var(--loss)',
              }}
            >
              {pct === null ? '—' : formatPercent(pct, 2)}
            </span>
          </span>
        </button>
        <button
          type="button"
          aria-label={isFavorite ? `Remove ${item.label} from favorites` : `Add ${item.label} to favorites`}
          title={isFavorite ? 'Remove from favorites' : 'Add to favorites'}
          aria-pressed={isFavorite}
          onClick={() => onToggleFavorite(item.id)}
          className="btn-press flex h-7 w-7 shrink-0 items-center justify-center rounded-md"
          style={{ color: isFavorite ? 'var(--caution)' : 'var(--text-muted)', opacity: isFavorite ? 1 : 0.55 }}
        >
          <Star className="h-3.5 w-3.5" fill={isFavorite ? 'currentColor' : 'none'} />
        </button>
      </div>
    );
  };

  return (
    <div className="flex h-full min-h-0 flex-col" style={{ backgroundColor: 'var(--bg-app)' }}>
      <div
        className="flex h-11 shrink-0 items-center justify-between gap-1 border-b px-2"
        style={{ borderColor: 'var(--border)' }}
      >
        <div className="flex min-w-0 items-center gap-0.5 overflow-x-auto no-scrollbar" role="tablist" aria-label="Side panel">
          {TABS.map(({ id, label, Icon }) => {
            const active = tab === id;
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onTabChange(id)}
                className="btn-press inline-flex h-8 items-center gap-1.5 rounded-lg px-2 text-[11px] font-medium whitespace-nowrap transition-colors"
                style={{
                  backgroundColor: active ? 'var(--highlight-soft)' : 'transparent',
                  color: active ? 'var(--highlight)' : 'var(--text-secondary)',
                  border: `1px solid ${active ? 'var(--highlight-border)' : 'transparent'}`,
                }}
              >
                <Icon className="h-3.5 w-3.5" />
                {label}
                {id === 'alerts' && activeAlertsCount > 0 && (
                  <span
                    className="rounded-full px-1 text-[9px] font-bold tabular-nums"
                    style={{ backgroundColor: 'var(--highlight)', color: '#052e1c' }}
                  >
                    {activeAlertsCount}
                  </span>
                )}
              </button>
            );
          })}
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close side panel"
          title="Close side panel"
          className="btn-press flex h-7 w-7 shrink-0 items-center justify-center rounded-lg"
          style={{ color: 'var(--text-muted)' }}
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {tab === 'watchlist' && (
        <div className="flex min-h-0 flex-1 flex-col">
          <div className="border-b p-2.5" style={{ borderColor: 'var(--border)' }}>
            <label className="relative flex items-center">
              <Search
                className="pointer-events-none absolute left-2.5 h-3.5 w-3.5"
                style={{ color: 'var(--text-muted)' }}
                aria-hidden="true"
              />
              <input
                type="text"
                value={watchQuery}
                onChange={(event) => setWatchQuery(event.target.value)}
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
            {!watchQuery.trim() && favorites.length > 0 && (
              <div className="mb-3">
                <div
                  className="px-2 pb-1 text-[10.5px] font-semibold tracking-wider uppercase"
                  style={{ color: 'var(--text-muted)' }}
                >
                  Favorites
                </div>
                <div className="flex flex-col gap-0.5">
                  {MARKET_SYMBOLS.filter((item) => favoriteSet.has(item.id)).map(renderSymbolRow)}
                </div>
              </div>
            )}
            {MARKET_CATEGORIES.map((category) => {
              const items = filteredSymbols.filter(
                (item) => item.category === category && (watchQuery.trim() ? true : !favoriteSet.has(item.id))
              );
              if (items.length === 0) return null;
              return (
                <div key={category} className="mb-3 last:mb-0">
                  <div
                    className="px-2 pb-1 text-[10.5px] font-semibold tracking-wider uppercase"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    {category}
                  </div>
                  <div className="flex flex-col gap-0.5">{items.map(renderSymbolRow)}</div>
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
      )}

      {tab === 'alerts' && (
        <div className="flex min-h-0 flex-1 flex-col">
          <div
            className="flex items-center justify-between gap-2 border-b px-3 py-2.5"
            style={{ borderColor: 'var(--border)' }}
          >
            <span className="text-[11px] font-medium" style={{ color: 'var(--text-secondary)' }}>
              {alerts.length === 0
                ? 'No price alerts'
                : `${activeAlertsCount} active · ${alerts.length - activeAlertsCount} triggered`}
            </span>
            <button
              type="button"
              onClick={onNewAlert}
              className="btn-press inline-flex h-7 items-center gap-1 rounded-lg border px-2 text-[11px] font-medium"
              style={{
                borderColor: 'var(--highlight-border)',
                backgroundColor: 'var(--highlight-soft)',
                color: 'var(--highlight)',
              }}
            >
              <BellPlus className="h-3.5 w-3.5" />
              New alert
            </button>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto p-2">
            {alerts.length === 0 && (
              <div className="flex flex-col items-center gap-2 px-4 py-10 text-center">
                <Bell className="h-6 w-6" style={{ color: 'var(--text-muted)' }} />
                <p className="text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                  Create price alerts for {activeSymbol.label} and any other symbol. Alerts trigger on live ticks.
                </p>
                <button
                  type="button"
                  onClick={onNewAlert}
                  className="btn-press rounded-lg border px-3 py-1.5 text-xs font-medium"
                  style={{
                    borderColor: 'var(--highlight-border)',
                    color: 'var(--highlight)',
                    backgroundColor: 'var(--highlight-soft)',
                  }}
                >
                  Create an alert
                </button>
              </div>
            )}
            <div className="flex flex-col gap-1.5">
              {[...alerts]
                .sort((a, b) => {
                  if (Boolean(a.triggeredAt) !== Boolean(b.triggeredAt)) return a.triggeredAt ? 1 : -1;
                  return b.createdAt - a.createdAt;
                })
                .map((alert) => {
                  const alertSymbol = getMarketSymbol(alert.symbolId);
                  const triggered = Boolean(alert.triggeredAt);
                  return (
                    <div
                      key={alert.id}
                      className="rounded-xl border px-2.5 py-2"
                      style={{
                        borderColor: triggered ? 'var(--border)' : 'var(--border-strong)',
                        backgroundColor: 'var(--bg-surface)',
                        opacity: triggered ? 0.62 : 1,
                      }}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="text-xs font-semibold" style={{ color: 'var(--text-primary)' }}>
                              {alertSymbol.label}
                            </span>
                            <span
                              className="rounded px-1 py-0.5 text-[9.5px] font-semibold uppercase"
                              style={{
                                backgroundColor: triggered ? 'var(--bg-elevated)' : 'var(--highlight-soft)',
                                color: triggered ? 'var(--text-muted)' : 'var(--highlight)',
                              }}
                            >
                              {triggered ? 'Triggered' : alert.direction}
                            </span>
                          </div>
                          <div className="mt-0.5 text-[11px] tabular-nums" style={{ color: 'var(--text-secondary)' }}>
                            {alert.direction === 'above' ? 'Crosses above' : 'Crosses below'}{' '}
                            <span className="font-semibold" style={{ color: 'var(--text-primary)' }}>
                              {formatChartPrice(alert.price, alertSymbol.decimals)}
                            </span>
                          </div>
                          {alert.note && (
                            <div className="mt-0.5 truncate text-[10.5px]" style={{ color: 'var(--text-muted)' }}>
                              {alert.note}
                            </div>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => onRemoveAlert(alert.id)}
                          aria-label={`Delete ${alertSymbol.label} alert at ${formatChartPrice(alert.price, alertSymbol.decimals)}`}
                          title="Delete alert"
                          className="btn-press flex h-7 w-7 shrink-0 items-center justify-center rounded-md"
                          style={{ color: 'var(--text-muted)' }}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
            </div>
          </div>
        </div>
      )}

      {tab === 'details' && (
        <div className="min-h-0 flex-1 overflow-y-auto p-3">
          <div className="rounded-xl border p-3" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg-surface)' }}>
            <div className="flex items-baseline justify-between gap-2">
              <div>
                <div className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                  {activeSymbol.label}
                </div>
                <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                  {activeSymbol.name}
                </div>
              </div>
              <span
                className="rounded-full border px-2 py-0.5 text-[10px] font-medium"
                style={{ borderColor: 'var(--border)', color: 'var(--text-secondary)' }}
              >
                {activeSymbol.category}
              </span>
            </div>
            <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2 text-[11px]">
              <div>
                <dt style={{ color: 'var(--text-muted)' }}>Last price</dt>
                <dd className="font-medium tabular-nums" style={{ color: 'var(--text-primary)' }}>
                  {formatChartPrice(activeQuote?.price, activeSymbol.decimals)}
                </dd>
              </div>
              <div>
                <dt style={{ color: 'var(--text-muted)' }}>24h change</dt>
                <dd
                  className="font-medium tabular-nums"
                  style={{
                    color:
                      activeQuote?.changePct == null
                        ? 'var(--text-muted)'
                        : activeQuote.changePct >= 0
                          ? 'var(--profit)'
                          : 'var(--loss)',
                  }}
                >
                  {activeQuote?.changePct == null ? '—' : formatPercent(activeQuote.changePct, 2)}
                </dd>
              </div>
              <div>
                <dt style={{ color: 'var(--text-muted)' }}>Route</dt>
                <dd className="truncate font-mono text-[10.5px]" style={{ color: 'var(--text-secondary)' }}>
                  {activeSymbol.route}
                </dd>
              </div>
              <div>
                <dt style={{ color: 'var(--text-muted)' }}>Price source</dt>
                <dd style={{ color: 'var(--text-secondary)' }}>
                  {activeSymbol.priceSource === 'oracle' ? 'Oracle (REF)' : 'Spot exchange'}
                </dd>
              </div>
              <div>
                <dt style={{ color: 'var(--text-muted)' }}>Venue</dt>
                <dd style={{ color: 'var(--text-secondary)' }}>
                  {activePaneState?.venue
                    ? VENUE_LABELS[activePaneState.venue as keyof typeof VENUE_LABELS] ?? activePaneState.venue
                    : '—'}
                </dd>
              </div>
              <div>
                <dt style={{ color: 'var(--text-muted)' }}>Feed</dt>
                <dd style={{ color: 'var(--text-secondary)' }}>{statusLabel(activePaneState?.streamStatus)}</dd>
              </div>
              <div>
                <dt style={{ color: 'var(--text-muted)' }}>Timeframe</dt>
                <dd style={{ color: 'var(--text-secondary)' }}>{activeTimeframe}</dd>
              </div>
              <div>
                <dt style={{ color: 'var(--text-muted)' }}>Chart type</dt>
                <dd style={{ color: 'var(--text-secondary)' }}>{CHART_TYPE_LABELS[activeChartType]}</dd>
              </div>
              <div>
                <dt style={{ color: 'var(--text-muted)' }}>Loaded bars</dt>
                <dd className="tabular-nums" style={{ color: 'var(--text-secondary)' }}>
                  {activePaneState?.barCount ?? 0}
                  {activePaneState?.replayActive ? ` (${activePaneState.visibleBarCount} visible)` : ''}
                </dd>
              </div>
              <div>
                <dt style={{ color: 'var(--text-muted)' }}>Drawings</dt>
                <dd className="tabular-nums" style={{ color: 'var(--text-secondary)' }}>
                  {activeDrawingCount}
                </dd>
              </div>
              <div>
                <dt style={{ color: 'var(--text-muted)' }}>Precision</dt>
                <dd className="tabular-nums" style={{ color: 'var(--text-secondary)' }}>
                  {activeSymbol.decimals} decimals
                </dd>
              </div>
              <div>
                <dt style={{ color: 'var(--text-muted)' }}>Last volume</dt>
                <dd className="tabular-nums" style={{ color: 'var(--text-secondary)' }}>
                  {formatCompactVolume(activePaneState?.lastCandle?.volume)}
                </dd>
              </div>
            </dl>
          </div>

          <div className="mt-3">
            <div
              className="mb-1.5 px-1 text-[10.5px] font-semibold tracking-wider uppercase"
              style={{ color: 'var(--text-muted)' }}
            >
              Active indicators ({enabledIndicators.length})
            </div>
            <div className="flex flex-col gap-1">
              {enabledIndicators.length === 0 && (
                <p className="px-1 text-[11px]" style={{ color: 'var(--text-muted)' }}>
                  No indicators enabled.
                </p>
              )}
              {enabledIndicators.map((meta) => (
                <div
                  key={meta.id}
                  className="rounded-lg border px-2.5 py-1.5"
                  style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg-surface)' }}
                >
                  <div className="text-[11px] font-medium" style={{ color: 'var(--text-primary)' }}>
                    {meta.name}
                  </div>
                  <div className="text-[10px] leading-snug" style={{ color: 'var(--text-muted)' }}>
                    {meta.description}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {tab === 'notes' && (
        <div className="flex min-h-0 flex-1 flex-col p-3">
          <div className="mb-2 flex items-center justify-between gap-2">
            <span className="text-xs font-semibold" style={{ color: 'var(--text-primary)' }}>
              {activeSymbol.label} notes
            </span>
            <span className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
              Saved locally
            </span>
          </div>
          <textarea
            value={notes[activeSymbol.id] ?? ''}
            onChange={(event) => onNoteChange(activeSymbol.id, event.target.value)}
            placeholder={`Thesis, levels and observations for ${activeSymbol.label}…`}
            className="min-h-0 flex-1 resize-none rounded-xl border p-2.5 text-xs leading-relaxed outline-none"
            style={{
              backgroundColor: 'var(--bg-input)',
              borderColor: 'var(--border)',
              color: 'var(--text-primary)',
            }}
          />
        </div>
      )}
    </div>
  );
}
