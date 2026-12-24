import { useEffect, useRef, useState } from 'react';

export interface SegmentedOption<T extends string> {
  key: T;
  label: string;
}

interface SegmentedControlProps<T extends string> {
  options: Array<SegmentedOption<T>>;
  value: T;
  onChange: (value: T) => void;
  ariaLabel: string;
  size?: 'sm' | 'md';
}

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  ariaLabel,
  size = 'sm',
}: SegmentedControlProps<T>) {
  const containerRef = useRef<HTMLDivElement>(null);
  const btnRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const [indicator, setIndicator] = useState({ left: 0, width: 0, ready: false });
  const [stretchKey, setStretchKey] = useState(0);
  const [held, setHeld] = useState(false);

  useEffect(() => {
    const sync = () => {
      const el = btnRefs.current[value];
      if (!el) return;
      setIndicator({ left: el.offsetLeft, width: el.offsetWidth, ready: true });
    };
    sync();
    const container = containerRef.current;
    const activeEl = btnRefs.current[value];
    if (container && activeEl) {
      const maxScroll = container.scrollWidth - container.clientWidth;
      if (maxScroll > 0) {
        const targetLeft = activeEl.offsetLeft - container.clientWidth / 2 + activeEl.offsetWidth / 2;
        container.scrollTo({
          left: Math.max(0, Math.min(maxScroll, targetLeft)),
          behavior: 'smooth',
        });
      }
    }
    if (!container || typeof ResizeObserver === 'undefined') return;
    const obs = new ResizeObserver(sync);
    obs.observe(container);
    return () => obs.disconnect();
  }, [value, options.length]);

  function handleSelect(next: T) {
    if (next !== value) {
      setStretchKey((k) => k + 1);
      onChange(next);
    }
  }

  function handleKeyDown(e: React.KeyboardEvent, idx: number) {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    e.preventDefault();
    const nextIdx =
      e.key === 'ArrowRight'
        ? (idx + 1) % options.length
        : (idx - 1 + options.length) % options.length;
    const nextOpt = options[nextIdx];
    if (nextOpt) {
      handleSelect(nextOpt.key);
      btnRefs.current[nextOpt.key]?.focus();
    }
  }

  return (
    <div
      ref={containerRef}
      role="tablist"
      aria-label={ariaLabel}
      className={`no-scrollbar relative inline-flex max-w-full flex-nowrap items-center gap-1 overflow-x-auto rounded-xl border p-1 ${
        size === 'md' ? 'h-11 sm:h-10' : 'h-[38px] sm:h-9'
      }`}
      style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border)' }}
    >
      {indicator.ready && (
        <div
          aria-hidden="true"
          data-held={held ? 'true' : 'false'}
          className="motion-knob-move pointer-events-none absolute top-1 bottom-1 left-0 rounded-lg"
          style={{
            width: `${indicator.width}px`,
            transform: `translate3d(${indicator.left}px, 0, 0)`,
            backgroundColor: 'var(--accent-soft)',
          }}
        >
          <div
            key={stretchKey}
            className={stretchKey > 0 ? 'motion-knob-stretch h-full w-full' : 'h-full w-full'}
          />
        </div>
      )}

      {options.map((opt, idx) => {
        const active = opt.key === value;
        return (
          <button
            key={opt.key}
            ref={(node) => {
              btnRefs.current[opt.key] = node;
            }}
            type="button"
            role="tab"
            tabIndex={active ? 0 : -1}
            aria-selected={active}
            onPointerDown={() => setHeld(true)}
            onPointerUp={() => setHeld(false)}
            onPointerLeave={() => setHeld(false)}
            onKeyDown={(e) => handleKeyDown(e, idx)}
            onClick={() => handleSelect(opt.key)}
            className={`relative z-10 inline-flex shrink-0 items-center whitespace-nowrap rounded-lg font-medium ${
              size === 'md' ? 'h-full px-3.5 text-sm' : 'h-full px-3 text-xs'
            }`}
            style={{
              color: active ? 'var(--profit)' : 'var(--text-secondary)',
              backgroundColor: 'transparent',
            }}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}
