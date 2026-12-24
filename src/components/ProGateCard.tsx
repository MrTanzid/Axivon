import { Link } from 'react-router-dom';
import { Lock, Sparkles } from 'lucide-react';
import { PLAN_PRICING, PRO_DISCOUNT_PERCENT, formatUsdPrice } from '../domain/planLimits';

interface ProGateCardProps {
  title: string;
  description: string;
  compact?: boolean;
  ctaLabel?: string;
}

export function ProGateCard({
  title,
  description,
  compact = false,
  ctaLabel,
}: ProGateCardProps) {
  const monthlyPrice = formatUsdPrice(PLAN_PRICING.pro.monthlyPriceUsd);
  const label = ctaLabel ?? `Upgrade to Pro · ${monthlyPrice}/mo`;

  if (compact) {
    return (
      <div
        className="flex flex-col justify-between gap-3 rounded-xl border px-4 py-3.5 sm:flex-row sm:items-center"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-strong)',
        }}
      >
        <div className="flex items-start gap-3">
          <div
            className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg"
            style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--profit)' }}
          >
            <Lock className="h-4 w-4" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                {title}
              </span>
              <span
                className="rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide"
                style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
              >
                Pro · {PRO_DISCOUNT_PERCENT}% Off
              </span>
            </div>
            <p className="mt-0.5 text-xs" style={{ color: 'var(--text-secondary)' }}>
              {description}
            </p>
          </div>
        </div>
        <Link
          to="/app/billing"
          className="btn-press inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-lg px-3.5 text-xs font-semibold no-underline"
          style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
        >
          <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{label}</span>
        </Link>
      </div>
    );
  }

  return (
    <div
      className="flex flex-col items-center justify-center rounded-2xl border px-6 py-10 text-center"
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: 'var(--border-strong)',
      }}
    >
      <div
        className="flex h-11 w-11 items-center justify-center rounded-xl"
        style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--profit)' }}
      >
        <Lock className="h-5 w-5" aria-hidden="true" />
      </div>
      <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
        <h3 className="text-base font-bold" style={{ color: 'var(--text-primary)' }}>
          {title}
        </h3>
        <span
          className="rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide"
          style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
        >
          Pro · {PRO_DISCOUNT_PERCENT}% Off
        </span>
      </div>
      <p className="mt-2 max-w-md text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
        {description}
      </p>
      <Link
        to="/app/billing"
        className="btn-press mt-5 inline-flex h-10 items-center justify-center gap-2 rounded-xl px-5 text-sm font-semibold no-underline"
        style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
      >
        <Sparkles className="h-4 w-4" aria-hidden="true" />
        <span>{label}</span>
      </Link>
    </div>
  );
}
