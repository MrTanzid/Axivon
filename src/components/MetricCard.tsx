import React, { useEffect, useState } from 'react';
import { HelpCircle } from 'lucide-react';

interface MetricCardProps {
  label: string;
  value: React.ReactNode;
  helper?: string;
  rightTag?: React.ReactNode;
  progressPct?: number;
  staggerIndex?: number;
  tone?: 'neutral' | 'accent' | 'highlight' | 'signal' | 'profit' | 'loss';
  deltaLabel?: string;
  deltaTone?: 'positive' | 'negative' | 'neutral';
  infoTooltip?: string;
  sparkValues?: number[];
}

const DELTA_STYLE: Record<
  NonNullable<MetricCardProps['deltaTone']>,
  { color: string; bg: string }
> = {
  positive: { color: 'var(--profit)', bg: 'var(--profit-bg)' },
  negative: { color: 'var(--loss)', bg: 'var(--loss-bg)' },
  neutral: { color: 'var(--text-secondary)', bg: 'var(--bg-elevated)' },
};

function MiniSparkline({
  values,
  color,
  width = 72,
  height = 22,
  filled = false,
}: {
  values: number[];
  color: string;
  width?: number;
  height?: number;
  filled?: boolean;
}) {
  if (values.length < 2) return null;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const padY = 3;
  const coords = values.map((v, i) => {
    const x = (i / (values.length - 1)) * width;
    const y = height - padY - ((v - min) / span) * (height - padY * 2);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });
  const area = `0,${height} ${coords.join(' ')} ${width},${height}`;

  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden="true" className="shrink-0">
      {filled && <polygon points={area} fill={color} fillOpacity={0.14} />}
      <polyline
        fill="none"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
        points={coords.join(' ')}
      />
    </svg>
  );
}

function AnimatedMetricValue({ value }: { value: React.ReactNode }) {
  const [displayText, setDisplayText] = useState<string | null>(null);

  useEffect(() => {
    if (typeof value !== 'string' && typeof value !== 'number') {
      setDisplayText(null);
      return;
    }

    const raw = String(value);
    const match = raw.match(/(-?[\d,]+(?:\.\d+)?)/);
    if (!match) {
      setDisplayText(null);
      return;
    }

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      setDisplayText(raw);
      return;
    }

    const numStr = match[1];
    const target = Number(numStr.replace(/,/g, ''));
    if (!Number.isFinite(target)) {
      setDisplayText(null);
      return;
    }

    const decimals = numStr.includes('.') ? numStr.split('.')[1].length : 0;
    const hasCommas = numStr.includes(',');
    const prefix = raw.slice(0, match.index ?? 0);
    const suffix = raw.slice((match.index ?? 0) + numStr.length);
    const duration = 680;
    const start = performance.now();
    let rafId = 0;

    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      const current = target * eased;
      const formatted = hasCommas
        ? current.toLocaleString('en-US', {
            minimumFractionDigits: decimals,
            maximumFractionDigits: decimals,
          })
        : current.toFixed(decimals);
      setDisplayText(`${prefix}${formatted}${suffix}`);
      if (t < 1) {
        rafId = requestAnimationFrame(tick);
      } else {
        setDisplayText(raw);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [value]);

  if (displayText !== null) {
    return <>{displayText}</>;
  }
  return <>{value}</>;
}

export function MetricCard({
  label,
  value,
  helper,
  rightTag,
  progressPct,
  staggerIndex,
  deltaLabel,
  deltaTone = 'neutral',
  infoTooltip,
  sparkValues,
}: MetricCardProps) {
  const sparkColor =
    deltaTone === 'positive'
      ? 'var(--profit)'
      : deltaTone === 'negative'
        ? 'var(--loss)'
        : 'var(--accent)';

  const [animatedPct, setAnimatedPct] = useState(0);
  useEffect(() => {
    if (progressPct === undefined) return;
    const id = requestAnimationFrame(() =>
      setAnimatedPct(Math.max(4, Math.min(100, progressPct)))
    );
    return () => cancelAnimationFrame(id);
  }, [progressPct]);

  return (
    <div
      className={`interactive-card flex h-full min-h-[108px] flex-col justify-between rounded-2xl p-5 sm:p-6 ${
        staggerIndex !== undefined ? 'motion-detail-enter' : ''
      }`}
      style={{
        backgroundColor: 'var(--bg-surface)',
        ...(staggerIndex !== undefined ? { ['--detail-index' as string]: staggerIndex } : {}),
      }}
    >
      <div className="flex items-center justify-between gap-2">
        <span
          className="inline-flex items-center gap-1.5 text-xs font-medium"
          style={{ color: 'var(--text-secondary)' }}
        >
          <span>{label}</span>
          {infoTooltip && (
            <span title={infoTooltip} aria-label={infoTooltip} className="inline-flex cursor-help items-center">
              <HelpCircle className="h-3.5 w-3.5" style={{ color: 'var(--text-muted)' }} aria-hidden="true" />
            </span>
          )}
        </span>
        {deltaLabel ? (
          <span
            className="rounded-md px-2 py-0.5 text-[11px] font-medium tabular-nums"
            style={{ backgroundColor: DELTA_STYLE[deltaTone].bg, color: DELTA_STYLE[deltaTone].color }}
          >
            {deltaLabel}
          </span>
        ) : rightTag ? (
          <span className="text-xs font-medium tabular-nums" style={{ color: 'var(--text-muted)' }}>
            {rightTag}
          </span>
        ) : null}
      </div>

      <div className="mt-2.5 flex items-end justify-between gap-3">
        <div
          className="text-2xl font-bold tracking-tight tabular-nums"
          style={{ color: 'var(--text-primary)' }}
        >
          <AnimatedMetricValue value={value} />
        </div>
        {sparkValues && sparkValues.length >= 2 && (
          <MiniSparkline values={sparkValues} color={sparkColor} />
        )}
      </div>

      {progressPct !== undefined ? (
        <div className="mt-3 space-y-1.5">
          <div className="h-1.5 w-full overflow-hidden rounded-full" style={{ backgroundColor: 'var(--bg-elevated)' }}>
            <div
              className="h-full w-full origin-left rounded-full transition-transform duration-700 ease-out"
              style={{
                transform: `scaleX(${animatedPct / 100})`,
                backgroundColor: (progressPct ?? 0) >= 50 ? 'var(--accent)' : 'var(--highlight)',
              }}
            />
          </div>
          {helper && (
            <div className="text-[11px] font-medium tabular-nums" style={{ color: 'var(--text-muted)' }}>
              {helper}
            </div>
          )}
        </div>
      ) : helper ? (
        <div className="mt-2 text-xs font-medium tabular-nums" style={{ color: 'var(--text-muted)' }}>
          {helper}
        </div>
      ) : null}
    </div>
  );
}

interface LeadMetricCardProps {
  label: string;
  value: React.ReactNode;
  secondaryLabel: string;
  secondaryValue: React.ReactNode;
  footer?: string;
  deltaLabel?: string;
  deltaTone?: 'positive' | 'negative' | 'neutral';
  sparkValues?: number[];
  sparkPositive?: boolean;
}

export function LeadMetricCard({
  label,
  value,
  secondaryLabel,
  secondaryValue,
  footer,
  deltaLabel,
  deltaTone = 'neutral',
  sparkValues,
  sparkPositive = true,
}: LeadMetricCardProps) {
  return (
    <div
      className="motion-detail-enter interactive-card flex h-full flex-col justify-between gap-5 rounded-2xl border p-5 sm:p-6"
      style={{
        backgroundColor: 'var(--bg-surface)',
        backgroundImage: 'radial-gradient(110% 90% at 100% 0%, rgba(255, 255, 255, 0.03), transparent 62%)',
        borderColor: 'var(--border-strong)',
      }}
    >
      <div>
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
            {label}
          </span>
          {(deltaLabel || footer) && (
            <span
              className="rounded-md px-2 py-0.5 text-[11px] font-semibold tabular-nums"
              style={{
                backgroundColor: deltaLabel ? DELTA_STYLE[deltaTone].bg : 'var(--bg-elevated)',
                color: deltaLabel ? DELTA_STYLE[deltaTone].color : 'var(--text-secondary)',
              }}
            >
              {deltaLabel ?? footer}
            </span>
          )}
        </div>

        <div className="mt-3 flex items-end justify-between gap-4">
          <div
            className="text-3xl font-bold tracking-tight tabular-nums sm:text-4xl"
            style={{ color: 'var(--text-primary)' }}
          >
            <AnimatedMetricValue value={value} />
          </div>
          {sparkValues && sparkValues.length >= 2 && (
            <MiniSparkline
              values={sparkValues}
              color={sparkPositive ? 'var(--profit)' : 'var(--loss)'}
              width={112}
              height={40}
              filled
            />
          )}
        </div>
      </div>

      <div
        className="flex items-baseline justify-between gap-3 rounded-xl px-4 py-3"
        style={{ backgroundColor: 'var(--bg-elevated)' }}
      >
        <span className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
          {secondaryLabel}
        </span>
        <span className="text-base font-bold tabular-nums" style={{ color: 'var(--text-primary)' }}>
          {secondaryValue}
        </span>
      </div>
    </div>
  );
}

interface PageHeaderProps {
  title: string;
  description?: string;
  actions?: React.ReactNode;
}

export function PageHeader({ title, actions }: PageHeaderProps) {
  return (
    <div className="mb-4 flex flex-col gap-3 lg:mb-5 lg:flex-row lg:items-center lg:justify-between lg:gap-4">
      <div className="min-w-0">
        <h1
          className="text-2xl font-semibold tracking-tight sm:text-[26px]"
          style={{ color: 'var(--text-primary)', textWrap: 'balance' }}
        >
          {title}
        </h1>
      </div>
      {actions && <div className="flex w-full flex-wrap items-center gap-2.5 lg:w-auto lg:flex-nowrap">{actions}</div>}
    </div>
  );
}
