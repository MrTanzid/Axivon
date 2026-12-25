import { useEffect, useState } from 'react';
import { BellPlus, Keyboard, Settings, SlidersHorizontal, X } from 'lucide-react';
import { INDICATOR_CATALOG } from '../../chart/indicators';
import { TIMEZONE_OPTIONS } from '../../chart/time';
import { formatChartPrice } from '../../chart/symbols';
import type {
  ChartSettings,
  IndicatorId,
  IndicatorsState,
  MarketSymbol,
  PriceAlert,
  PriceScaleMode,
  TimezoneId,
} from '../../chart/types';

interface ModalShellProps {
  title: string;
  subtitle?: string;
  icon: React.ReactNode;
  onClose: () => void;
  children: React.ReactNode;
  footer?: React.ReactNode;
  widthClass?: string;
}

function ModalShell({ title, subtitle, icon, onClose, children, footer, widthClass = 'max-w-lg' }: ModalShellProps) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center p-3 sm:p-4" role="dialog" aria-modal="true" aria-label={title}>
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} aria-hidden="true" />
      <div
        className={`relative z-10 flex max-h-[86vh] w-full ${widthClass} flex-col overflow-hidden rounded-2xl border shadow-2xl`}
        style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
      >
        <div
          className="flex shrink-0 items-center justify-between gap-3 border-b px-4 py-3"
          style={{ borderColor: 'var(--border)' }}
        >
          <div className="flex min-w-0 items-center gap-2.5">
            <span
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg"
              style={{ backgroundColor: 'var(--highlight-soft)', color: 'var(--highlight)' }}
            >
              {icon}
            </span>
            <div className="min-w-0">
              <h2 className="truncate text-sm font-semibold">{title}</h2>
              {subtitle && (
                <p className="truncate text-[11px]" style={{ color: 'var(--text-muted)' }}>
                  {subtitle}
                </p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="btn-press flex h-8 w-8 shrink-0 items-center justify-center rounded-lg"
            style={{ color: 'var(--text-muted)' }}
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3.5">{children}</div>
        {footer && (
          <div
            className="flex shrink-0 items-center justify-end gap-2 border-t px-4 py-3"
            style={{ borderColor: 'var(--border)' }}
          >
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}

function Switch({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className="btn-press relative h-5 w-9 shrink-0 rounded-full border transition-colors"
      style={{
        backgroundColor: checked ? 'var(--highlight)' : 'var(--bg-input)',
        borderColor: checked ? 'var(--highlight)' : 'var(--border)',
      }}
    >
      <span
        className="absolute top-0.5 h-3.5 w-3.5 rounded-full bg-white shadow transition-all"
        style={{ left: checked ? '1.125rem' : '0.125rem' }}
      />
    </button>
  );
}

const selectClass =
  'h-8 rounded-lg border px-2 text-xs outline-none';
const selectStyle = {
  backgroundColor: 'var(--bg-input)',
  borderColor: 'var(--border)',
  color: 'var(--text-primary)',
} as const;

// ---------------------------------------------------------------------------
// Chart settings
// ---------------------------------------------------------------------------
export function SettingsModal({
  settings,
  onChange,
  onClose,
}: {
  settings: ChartSettings;
  onChange: (patch: Partial<ChartSettings>) => void;
  onClose: () => void;
}) {
  const rows: Array<{ key: 'showGrid' | 'showWatermark' | 'lastPriceLine'; label: string; description: string }> = [
    { key: 'showGrid', label: 'Grid lines', description: 'Show vertical and horizontal chart grid.' },
    { key: 'showWatermark', label: 'Symbol watermark', description: 'Show the faded symbol behind the candles.' },
    { key: 'lastPriceLine', label: 'Last price line', description: 'Show the live price line and axis label.' },
  ];

  return (
    <ModalShell
      title="Chart settings"
      subtitle="Applied instantly and saved to this browser"
      icon={<Settings className="h-4 w-4" />}
      onClose={onClose}
    >
      <div className="space-y-4">
        <div>
          <label className="mb-1.5 block text-[11px] font-semibold tracking-wide uppercase" style={{ color: 'var(--text-muted)' }}>
            Price scale mode
          </label>
          <select
            value={settings.priceScaleMode}
            onChange={(event) => onChange({ priceScaleMode: event.target.value as PriceScaleMode })}
            className={`${selectClass} w-full`}
            style={selectStyle}
            aria-label="Price scale mode"
          >
            <option value="normal">Normal (linear)</option>
            <option value="log">Logarithmic</option>
            <option value="percent">Percentage</option>
          </select>
        </div>

        <div>
          <label className="mb-1.5 block text-[11px] font-semibold tracking-wide uppercase" style={{ color: 'var(--text-muted)' }}>
            Chart timezone
          </label>
          <select
            value={settings.timezone}
            onChange={(event) => onChange({ timezone: event.target.value as TimezoneId })}
            className={`${selectClass} w-full`}
            style={selectStyle}
            aria-label="Chart timezone"
          >
            {TIMEZONE_OPTIONS.map((option) => (
              <option key={option.id} value={option.id}>
                {option.label} ({option.id})
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1">
          {rows.map((row) => (
            <div
              key={row.key}
              className="flex items-center justify-between gap-3 rounded-xl border px-3 py-2.5"
              style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg-surface)' }}
            >
              <div className="min-w-0">
                <div className="text-xs font-medium">{row.label}</div>
                <div className="text-[10.5px]" style={{ color: 'var(--text-muted)' }}>
                  {row.description}
                </div>
              </div>
              <Switch
                checked={settings[row.key]}
                onChange={(next) => onChange({ [row.key]: next })}
                label={row.label}
              />
            </div>
          ))}
        </div>
      </div>
    </ModalShell>
  );
}

// ---------------------------------------------------------------------------
// Indicators manager
// ---------------------------------------------------------------------------
export function IndicatorsModal({
  indicators,
  onToggle,
  onUpdateParams,
  onClose,
}: {
  indicators: IndicatorsState;
  onToggle: (id: IndicatorId, enabled: boolean) => void;
  onUpdateParams: (id: IndicatorId, params: Record<string, number>) => void;
  onClose: () => void;
}) {
  return (
    <ModalShell
      title="Indicators & parameters"
      subtitle="Calculated in a background worker from the loaded candles"
      icon={<SlidersHorizontal className="h-4 w-4" />}
      onClose={onClose}
      widthClass="max-w-xl"
    >
      <div className="space-y-2">
        {INDICATOR_CATALOG.map((meta) => {
          const config = indicators[meta.id];
          const enabled = config?.enabled ?? false;
          return (
            <div
              key={meta.id}
              className="rounded-xl border px-3 py-2.5"
              style={{
                borderColor: enabled ? 'var(--highlight-border)' : 'var(--border)',
                backgroundColor: 'var(--bg-surface)',
              }}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-semibold">{meta.name}</span>
                    <span
                      className="rounded px-1.5 py-0.5 text-[9px] font-semibold tracking-wide uppercase"
                      style={{
                        backgroundColor: 'var(--bg-elevated)',
                        color: 'var(--text-muted)',
                      }}
                    >
                      {meta.pane === 'sub' ? 'sub pane' : meta.pane === 'overlay' ? 'overlay' : 'main pane'}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[10.5px] leading-snug" style={{ color: 'var(--text-muted)' }}>
                    {meta.description}
                  </p>
                </div>
                <Switch
                  checked={enabled}
                  onChange={(next) => onToggle(meta.id, next)}
                  label={`Toggle ${meta.name}`}
                />
              </div>
              {meta.params.length > 0 && (
                <div className="mt-2 flex flex-wrap items-end gap-2 border-t pt-2" style={{ borderColor: 'var(--border)' }}>
                  {meta.params.map((def) => {
                    const value = config?.params[def.key] ?? meta.defaultParams[def.key];
                    return (
                      <label key={def.key} className="flex flex-col gap-1" style={{ opacity: enabled ? 1 : 0.55 }}>
                        <span className="text-[10px] font-medium" style={{ color: 'var(--text-muted)' }}>
                          {def.label}
                        </span>
                        <input
                          type="number"
                          min={def.min}
                          max={def.max}
                          step={def.step}
                          value={Number.isFinite(value) ? value : def.min}
                          onChange={(event) => {
                            const numeric = Number(event.target.value);
                            if (!Number.isFinite(numeric)) return;
                            const clamped = Math.max(def.min, Math.min(def.max, numeric));
                            onUpdateParams(meta.id, { ...config?.params, [def.key]: clamped });
                          }}
                          className="h-7 w-20 rounded-md border px-1.5 text-xs tabular-nums outline-none"
                          style={{
                            backgroundColor: 'var(--bg-input)',
                            borderColor: 'var(--border)',
                            color: 'var(--text-primary)',
                          }}
                        />
                      </label>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </ModalShell>
  );
}

// ---------------------------------------------------------------------------
// Alert creation
// ---------------------------------------------------------------------------
export function AlertModal({
  symbol,
  currentPrice,
  onClose,
  onCreate,
}: {
  symbol: MarketSymbol;
  currentPrice: number | null;
  onClose: () => void;
  onCreate: (input: { price: number; direction: PriceAlert['direction']; note: string }) => void;
}) {
  const [priceText, setPriceText] = useState(() =>
    currentPrice && Number.isFinite(currentPrice) ? currentPrice.toFixed(symbol.decimals) : ''
  );
  const [direction, setDirection] = useState<PriceAlert['direction']>('above');
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);

  const submit = () => {
    const price = Number(priceText);
    if (!Number.isFinite(price) || price <= 0) {
      setError('Enter a valid price above 0.');
      return;
    }
    onCreate({ price, direction, note: note.trim() });
  };

  return (
    <ModalShell
      title={`New alert · ${symbol.label}`}
      subtitle={symbol.name}
      icon={<BellPlus className="h-4 w-4" />}
      onClose={onClose}
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            className="btn-press rounded-lg border px-3 py-1.5 text-xs font-medium"
            style={{ borderColor: 'var(--border)', color: 'var(--text-secondary)' }}
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={submit}
            className="btn-press rounded-lg px-3 py-1.5 text-xs font-semibold"
            style={{ backgroundColor: 'var(--highlight)', color: '#052e1c' }}
          >
            Create alert
          </button>
        </>
      }
    >
      <form
        className="space-y-3.5"
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
      >
        <div>
          <label className="mb-1.5 block text-[11px] font-semibold tracking-wide uppercase" style={{ color: 'var(--text-muted)' }}>
            Trigger when price crosses
          </label>
          <div className="grid grid-cols-2 gap-2">
            {(['above', 'below'] as const).map((option) => {
              const active = direction === option;
              return (
                <button
                  key={option}
                  type="button"
                  onClick={() => setDirection(option)}
                  className="btn-press h-9 rounded-lg border text-xs font-semibold"
                  style={{
                    borderColor: active ? 'var(--highlight-border)' : 'var(--border)',
                    backgroundColor: active ? 'var(--highlight-soft)' : 'transparent',
                    color: active ? 'var(--highlight)' : 'var(--text-secondary)',
                  }}
                >
                  {option === 'above' ? '▲ Above' : '▼ Below'}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <label htmlFor="alert-price-input" className="mb-1.5 block text-[11px] font-semibold tracking-wide uppercase" style={{ color: 'var(--text-muted)' }}>
            Price
          </label>
          <div className="flex items-center gap-2">
            <input
              id="alert-price-input"
              type="number"
              step={symbol.minMove}
              min={0}
              value={priceText}
              autoFocus
              onChange={(event) => {
                setPriceText(event.target.value);
                setError(null);
              }}
              placeholder={currentPrice ? currentPrice.toFixed(symbol.decimals) : '0.00'}
              className="h-9 min-w-0 flex-1 rounded-lg border px-2.5 text-sm tabular-nums outline-none"
              style={{
                backgroundColor: 'var(--bg-input)',
                borderColor: error ? 'var(--loss)' : 'var(--border)',
                color: 'var(--text-primary)',
              }}
            />
            <button
              type="button"
              onClick={() => {
                if (currentPrice && Number.isFinite(currentPrice)) {
                  setPriceText(currentPrice.toFixed(symbol.decimals));
                  setError(null);
                }
              }}
              disabled={!currentPrice}
              className="btn-press h-9 shrink-0 rounded-lg border px-2.5 text-[11px] font-medium disabled:opacity-40"
              style={{ borderColor: 'var(--border)', color: 'var(--text-secondary)' }}
            >
              Use live price
            </button>
          </div>
          {currentPrice !== null && (
            <p className="mt-1 text-[10.5px]" style={{ color: 'var(--text-muted)' }}>
              Live {symbol.label}: {formatChartPrice(currentPrice, symbol.decimals)}
            </p>
          )}
          {error && (
            <p role="alert" className="mt-1 text-[11px]" style={{ color: 'var(--loss)' }}>
              {error}
            </p>
          )}
        </div>

        <div>
          <label htmlFor="alert-note-input" className="mb-1.5 block text-[11px] font-semibold tracking-wide uppercase" style={{ color: 'var(--text-muted)' }}>
            Note (optional)
          </label>
          <input
            id="alert-note-input"
            type="text"
            value={note}
            onChange={(event) => setNote(event.target.value)}
            placeholder="e.g. resistance retest, break-even stop"
            className="h-9 w-full rounded-lg border px-2.5 text-xs outline-none"
            style={{
              backgroundColor: 'var(--bg-input)',
              borderColor: 'var(--border)',
              color: 'var(--text-primary)',
            }}
          />
        </div>
        <button type="submit" className="hidden" aria-hidden="true" tabIndex={-1}>
          Submit
        </button>
      </form>
    </ModalShell>
  );
}

// ---------------------------------------------------------------------------
// Keyboard shortcuts
// ---------------------------------------------------------------------------
const SHORTCUTS: ReadonlyArray<{ keys: string[]; description: string }> = [
  { keys: ['Alt', 'G'], description: 'Toggle bar replay on the active chart' },
  { keys: ['Alt', 'R'], description: 'Reset zoom and auto-scale the active chart' },
  { keys: ['Alt', 'Shift', '→'], description: 'Jump to the latest bars' },
  { keys: ['Esc'], description: 'Switch to the cursor tool, exit replay or close dialogs' },
  { keys: ['Delete'], description: 'Delete the selected drawing' },
  { keys: ['Ctrl/⌘', 'Z'], description: 'Undo drawing change' },
  { keys: ['Ctrl/⌘', 'Y'], description: 'Redo drawing change' },
  { keys: ['Drag'], description: 'Pan the chart; drag price/time axes to scale' },
  { keys: ['Wheel'], description: 'Zoom the chart in and out' },
];

const DRAWING_TOOLS: ReadonlyArray<{ name: string; hint: string }> = [
  { name: 'Trend line / Ray', hint: 'Click start and end points; magnet snaps to OHLC' },
  { name: 'Horizontal / Vertical line', hint: 'Single click places a level or marker' },
  { name: 'Fibonacci retracement', hint: 'Two anchors draw 0 / 0.236 / 0.382 / 0.5 / 0.618 / 0.786 / 1 levels' },
  { name: 'Rectangle', hint: 'Click two opposite corners' },
  { name: 'Text', hint: 'Click the chart then type; Enter saves, Esc cancels' },
  { name: 'Brush', hint: 'Click and drag to draw freehand' },
  { name: 'Measure', hint: 'Two anchors show price delta, % change and bar count' },
  { name: 'Long / short position', hint: 'Entry → stop → target; shows R multiple and reward/risk' },
];

export function ShortcutsModal({ onClose }: { onClose: () => void }) {
  return (
    <ModalShell
      title="Keyboard shortcuts & drawing tips"
      subtitle="Works on the active chart pane"
      icon={<Keyboard className="h-4 w-4" />}
      onClose={onClose}
      widthClass="max-w-xl"
    >
      <div className="space-y-3">
        {SHORTCUTS.map((item) => (
          <div key={`${item.keys.join('+')}-${item.description}`} className="flex items-center justify-between gap-3">
            <span className="text-xs" style={{ color: 'var(--text-secondary)' }}>
              {item.description}
            </span>
            <span className="flex shrink-0 items-center gap-1">
              {item.keys.map((key) => (
                <kbd
                  key={key}
                  className="rounded-md border px-1.5 py-0.5 font-mono text-[10.5px]"
                  style={{
                    borderColor: 'var(--border)',
                    backgroundColor: 'var(--bg-input)',
                    color: 'var(--text-primary)',
                  }}
                >
                  {key}
                </kbd>
              ))}
            </span>
          </div>
        ))}
      </div>

      <div className="mt-4 border-t pt-3" style={{ borderColor: 'var(--border)' }}>
        <div className="mb-2 text-[11px] font-semibold tracking-wide uppercase" style={{ color: 'var(--text-muted)' }}>
          Drawing tools
        </div>
        <div className="space-y-2">
          {DRAWING_TOOLS.map((tool) => (
            <div key={tool.name} className="text-[11px] leading-snug">
              <span className="font-medium" style={{ color: 'var(--text-primary)' }}>
                {tool.name}
              </span>
              <span style={{ color: 'var(--text-muted)' }}> — {tool.hint}</span>
            </div>
          ))}
        </div>
        <p className="mt-3 text-[10.5px] leading-relaxed" style={{ color: 'var(--text-muted)' }}>
          Drawings are saved per symbol and timeframe. Select a drawing with the cursor tool to drag it or its
          handles; press Delete to remove it.
        </p>
      </div>
    </ModalShell>
  );
}
