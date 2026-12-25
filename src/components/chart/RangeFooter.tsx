import { useEffect, useState } from 'react';
import { Clock } from 'lucide-react';
import type { PaneRuntimeState } from './paneUtils';
import { formatClock, TIMEZONE_OPTIONS } from '../../chart/time';
import { RANGE_PRESETS, VENUE_LABELS, type RangePreset } from '../../chart/symbols';
import type { TimezoneId } from '../../chart/types';

interface RangeFooterProps {
  onSelectPreset: (preset: RangePreset) => void;
  timezone: TimezoneId;
  onTimezoneChange: (timezone: TimezoneId) => void;
  activePaneState: PaneRuntimeState | null;
}

export function RangeFooter({
  onSelectPreset,
  timezone,
  onTimezoneChange,
  activePaneState,
}: RangeFooterProps) {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const clockText = formatClock(now, timezone);
  const venueLabel = activePaneState?.venue ? VENUE_LABELS[activePaneState.venue as keyof typeof VENUE_LABELS] : null;
  const statusLabel = activePaneState?.streamStatus === 'live'
    ? 'Live'
    : activePaneState?.streamStatus === 'connecting' || activePaneState?.streamStatus === 'reconnecting'
      ? activePaneState.streamStatus === 'connecting'
        ? 'Connecting'
        : 'Reconnecting'
      : 'Delayed';

  return (
    <footer
      className="flex h-9 shrink-0 items-center justify-between gap-2 border-t px-2 text-[11px] sm:px-3"
      style={{
        backgroundColor: 'var(--bg-app)',
        borderColor: 'var(--border)',
        color: 'var(--text-muted)',
      }}
    >
      <div className="flex min-w-0 items-center gap-1 overflow-x-auto no-scrollbar" role="group" aria-label="Chart range presets">
        {RANGE_PRESETS.map((preset) => (
          <button
            key={preset.id}
            type="button"
            title={`Show ${preset.label === 'ALL' ? 'all loaded history' : preset.label === 'YTD' ? 'year to date' : preset.label} (${preset.suggestedTf} suggested)`}
            onClick={() => onSelectPreset(preset)}
            className="btn-press shrink-0 rounded px-1.5 py-0.5 font-medium transition-colors hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
            style={{ color: 'var(--text-secondary)' }}
          >
            {preset.label}
          </button>
        ))}
        {activePaneState?.replayActive && (
          <span
            className="ml-1 shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold whitespace-nowrap"
            style={{ backgroundColor: 'var(--highlight-soft)', color: 'var(--highlight)' }}
          >
            Replay {activePaneState.visibleBarCount}/{activePaneState.replayTotal}
          </span>
        )}
        {activePaneState?.loadingOlder && (
          <span className="ml-1 shrink-0 text-[10px] whitespace-nowrap" style={{ color: 'var(--caution)' }}>
            Loading older bars…
          </span>
        )}
      </div>

      <div className="flex shrink-0 items-center gap-2 tabular-nums sm:gap-3">
        {venueLabel && (
          <span className="hidden text-[10px] whitespace-nowrap lg:inline" style={{ color: 'var(--text-muted)' }}>
            {venueLabel} · {statusLabel} · {activePaneState?.barCount ?? 0} bars
          </span>
        )}
        <span className="hidden text-[10px] whitespace-nowrap lg:inline" style={{ color: 'var(--text-muted)' }}>
          Lightweight Charts
        </span>
        <label className="inline-flex items-center gap-1">
          <Clock className="h-3 w-3" style={{ color: 'var(--text-muted)' }} aria-hidden="true" />
          <select
            aria-label="Chart timezone"
            value={timezone}
            onChange={(event) => onTimezoneChange(event.target.value as TimezoneId)}
            className="rounded border bg-transparent px-1 py-0.5 text-[10.5px] outline-none"
            style={{
              borderColor: 'var(--border)',
              color: 'var(--text-secondary)',
              backgroundColor: 'var(--bg-surface)',
            }}
          >
            {TIMEZONE_OPTIONS.map((option) => (
              <option key={option.id} value={option.id}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
        <span className="font-medium whitespace-nowrap" style={{ color: 'var(--text-secondary)' }}>
          {clockText}
        </span>
      </div>
    </footer>
  );
}
