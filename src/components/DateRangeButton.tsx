import { useEffect, useRef, useState } from 'react';
import { Calendar, X } from 'lucide-react';
import { format, parseISO } from 'date-fns';

interface DateRangeButtonProps {
  dateFrom: string;
  dateTo: string;
  isCustomActive: boolean;
  onDateFromChange: (v: string) => void;
  onDateToChange: (v: string) => void;
  onClear: () => void;
}

function formatShortDate(iso: string): string {
  try {
    return format(parseISO(iso), 'MMM d');
  } catch {
    return iso;
  }
}

export function DateRangeButton({
  dateFrom,
  dateTo,
  isCustomActive,
  onDateFromChange,
  onDateToChange,
  onClear,
}: DateRangeButtonProps) {
  const [open, setOpen] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function handleOutside(e: MouseEvent) {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    function handleEscape(e: KeyboardEvent) {
      if (e.key === 'Escape') setOpen(false);
    }
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [open]);

  const activeRangeLabel =
    isCustomActive && (dateFrom || dateTo)
      ? dateFrom && dateTo
        ? `${formatShortDate(dateFrom)} – ${formatShortDate(dateTo)}`
        : dateFrom
          ? `From ${formatShortDate(dateFrom)}`
          : `Until ${formatShortDate(dateTo)}`
      : 'Dates';

  const inputStyle = {
    backgroundColor: 'var(--bg-input)',
    borderColor: 'var(--border)',
    color: 'var(--text-primary)',
  };

  return (
    <div ref={wrapperRef} className="relative">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="btn-press inline-flex h-[38px] items-center gap-2 rounded-xl border px-3.5 text-xs font-medium tabular-nums sm:h-9"
        style={{
          borderColor: isCustomActive
            ? 'var(--accent)'
            : open
              ? 'var(--border-strong)'
              : 'var(--border)',
          backgroundColor: isCustomActive
            ? 'var(--accent-soft)'
            : open
              ? 'var(--bg-elevated)'
              : 'var(--bg-surface)',
          color: isCustomActive ? 'var(--accent)' : 'var(--text-primary)',
        }}
      >
        <Calendar className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>{activeRangeLabel}</span>
      </button>

      {open && (
        <div
          className="motion-popover-enter absolute left-0 top-11 z-40 w-[min(18rem,calc(100vw-2rem))] max-w-[calc(100vw-2rem)] space-y-3 rounded-2xl border p-4"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-strong)',
          }}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold" style={{ color: 'var(--text-primary)' }}>
              Custom Date Range
            </span>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close date range picker"
              className="rounded-lg p-1"
              style={{ color: 'var(--text-muted)' }}
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>

          <div className="space-y-2.5">
            <label className="block space-y-1 text-[11px] font-medium" style={{ color: 'var(--text-muted)' }}>
              <span>From</span>
              <input
                type="date"
                aria-label="From date"
                value={dateFrom}
                onChange={(e) => onDateFromChange(e.target.value)}
                className="h-9 w-full rounded-xl border px-3 text-xs tabular-nums"
                style={inputStyle}
              />
            </label>
            <label className="block space-y-1 text-[11px] font-medium" style={{ color: 'var(--text-muted)' }}>
              <span>To</span>
              <input
                type="date"
                aria-label="To date"
                value={dateTo}
                onChange={(e) => onDateToChange(e.target.value)}
                className="h-9 w-full rounded-xl border px-3 text-xs tabular-nums"
                style={inputStyle}
              />
            </label>
          </div>

          <div className="flex items-center justify-between pt-1">
            <button
              type="button"
              disabled={!dateFrom && !dateTo}
              onClick={() => {
                onClear();
                setOpen(false);
              }}
              className="text-xs font-medium disabled:opacity-40"
              style={{ color: 'var(--text-secondary)' }}
            >
              Clear
            </button>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="btn-press rounded-lg px-3 py-1.5 text-xs font-semibold"
              style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
            >
              Done
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
