import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Check, Lock, X } from 'lucide-react';
import { useApp } from '../data/AppContext';
import {
  PLAN_PRICING,
  PRO_DISCOUNT_PERCENT,
  formatUsdPrice,
  isTrustedPassimPayUrl,
} from '../domain/planLimits';

type PlanCard = {
  id: 'free' | 'pro';
  name: string;
  tagline: string;
  features: string[];
};

const PLANS: PlanCard[] = [
  {
    id: 'free',
    name: 'Free',
    tagline: 'Essential MT5 journaling to get started.',
    features: [
      'Free Chart x Pravex market charts',
      '1 active account profile',
      'MT5 HTML, XML & CSV imports',
      'Duplicate trade protection',
      'Manual logging & core equity curve',
      'Symbol & direction breakdowns',
      'Daily journal & economic calendar',
    ],
  },
  {
    id: 'pro',
    name: 'Pro',
    tagline: 'Everything you need to pass and scale.',
    features: [
      'Unlimited personal, prop & funded accounts',
      'Prop-firm targets & drawdown tracker',
      'MT5 mobile screenshot AI import',
      'AI market bias analysis',
      '8-dimensional analytics & heatmap',
      'Strategies, playbooks & custom tags',
      'Chart attachments & unlimited exports',
    ],
  },
];

export function LandingPricingSection() {
  const { user, profile } = useApp();
  const [isMonthly, setIsMonthly] = useState(true);
  const [showGuestCheckout, setShowGuestCheckout] = useState(false);
  const [guestEmail, setGuestEmail] = useState('');
  const [checkoutBusy, setCheckoutBusy] = useState(false);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);

  const interval = isMonthly ? 'monthly' : 'yearly';
  const currentPlan = profile?.plan === 'pro' ? 'pro' : 'free';
  const proPrice = isMonthly ? PLAN_PRICING.pro.monthlyPriceUsd : PLAN_PRICING.pro.yearlyPriceUsd;
  const proOriginalPrice = isMonthly
    ? PLAN_PRICING.pro.originalMonthlyPriceUsd
    : PLAN_PRICING.pro.originalYearlyPriceUsd;
  const proSavings = proOriginalPrice - proPrice;
  const yearlyVsMonthlySavings = PLAN_PRICING.pro.monthlyPriceUsd * 12 - PLAN_PRICING.pro.yearlyPriceUsd;

  useEffect(() => {
    if (!showGuestCheckout) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !checkoutBusy) {
        setShowGuestCheckout(false);
        setCheckoutError(null);
      }
    };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [showGuestCheckout, checkoutBusy]);

  function closeGuestCheckout() {
    if (checkoutBusy) return;
    setShowGuestCheckout(false);
    setCheckoutError(null);
  }

  async function handleGuestCheckout(e: React.FormEvent) {
    e.preventDefault();
    if (checkoutBusy) return;
    setCheckoutError(null);
    setCheckoutBusy(true);

    try {
      const res = await fetch('/api/passimpay-checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          plan: 'pro',
          interval,
          email: guestEmail.trim(),
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        paymentUrl?: string;
        error?: string;
      };
      if (!res.ok || !data.paymentUrl || !isTrustedPassimPayUrl(data.paymentUrl)) {
        setCheckoutError(data.error || 'Unable to start PassimPay checkout.');
        setCheckoutBusy(false);
        return;
      }
      window.location.assign(data.paymentUrl);
    } catch {
      setCheckoutError('Network error while starting checkout.');
      setCheckoutBusy(false);
    }
  }

  return (
    <section
      id="pricing"
      className="landing-screen landing-section"
      style={{ backgroundColor: 'var(--bg-app)' }}
    >
      <div className="landing-container">
        <div className="mx-auto max-w-4xl text-center">
          <h2
            className="text-3xl font-bold tracking-tight sm:text-4xl lg:text-6xl"
            style={{ color: 'var(--text-primary)', textWrap: 'balance' }}
          >
            Free to create. Pro without limits.
          </h2>
          <p
            className="mx-auto mt-4 max-w-2xl text-[15px] leading-relaxed sm:mt-5 sm:text-lg"
            style={{ color: 'var(--text-secondary)' }}
          >
            Start free forever. Chart x Pravex charting is free for everyone. Upgrade when you manage multiple accounts.
          </p>
        </div>

        {/* Sleek segmented billing switch */}
        <div className="mt-8 flex justify-center sm:mt-10">
          <div
            role="group"
            aria-label="Billing interval"
            className="inline-flex items-center rounded-full border p-1"
            style={{
              borderColor: 'var(--border)',
              backgroundColor: 'rgba(255, 255, 255, 0.03)',
            }}
          >
            <button
              type="button"
              onClick={() => setIsMonthly(true)}
              aria-pressed={isMonthly}
              className={`min-h-[40px] rounded-full px-5 py-1.5 text-sm font-medium transition-colors sm:px-6 ${
                isMonthly
                  ? 'bg-white text-[#060608]'
                  : 'bg-transparent text-[var(--text-secondary)] hover:text-white'
              }`}
            >
              Monthly
            </button>
            <button
              type="button"
              onClick={() => setIsMonthly(false)}
              aria-pressed={!isMonthly}
              className={`inline-flex min-h-[40px] items-center gap-2 rounded-full px-5 py-1.5 text-sm font-medium transition-colors sm:px-6 ${
                !isMonthly
                  ? 'bg-white text-[#060608]'
                  : 'bg-transparent text-[var(--text-secondary)] hover:text-white'
              }`}
            >
              <span>Yearly</span>
              <span
                className="text-xs font-semibold tabular-nums"
                style={{ color: !isMonthly ? '#047857' : 'var(--profit)' }}
              >
                Save {formatUsdPrice(yearlyVsMonthlySavings)}
              </span>
            </button>
          </div>
        </div>

        {/* Focused 2-column comparison */}
        <div className="mx-auto mt-10 grid w-full max-w-[920px] grid-cols-1 gap-5 sm:mt-12 md:grid-cols-2 md:gap-4 lg:mt-14 lg:gap-5">
          {PLANS.map((plan) => {
            const isPro = plan.id === 'pro';
            const priceText = isPro ? formatUsdPrice(proPrice) : '$0';
            const cadenceText = !isPro ? '/ forever' : isMonthly ? '/ mo' : '/ yr';

            return (
              <div
                key={plan.id}
                className="relative flex h-full flex-col overflow-hidden rounded-2xl border p-5 sm:rounded-3xl sm:p-7 lg:p-8"
                style={{
                  backgroundColor: isPro ? 'var(--bg-surface)' : 'transparent',
                  borderColor: isPro ? 'rgba(16, 185, 129, 0.55)' : 'var(--border)',
                  backgroundImage: isPro
                    ? 'radial-gradient(90% 60% at 50% 0%, rgba(16, 185, 129, 0.12), transparent 70%)'
                    : undefined,
                }}
              >
                {isPro && (
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 top-0 h-px"
                    style={{
                      background:
                        'linear-gradient(90deg, transparent 0%, rgba(52, 211, 153, 0.95) 50%, transparent 100%)',
                    }}
                  />
                )}

                {/* Plan name + single subtle offer tag */}
                <div className="flex items-center justify-between gap-3">
                  <h3 className="text-base font-semibold tracking-tight text-[var(--text-primary)]">
                    {plan.name}
                  </h3>
                  {isPro && (
                    <span
                      className="rounded-full px-2.5 py-0.5 text-[11px] font-semibold tracking-wide"
                      style={{
                        backgroundColor: 'rgba(16, 185, 129, 0.16)',
                        color: 'var(--profit)',
                      }}
                    >
                      {PRO_DISCOUNT_PERCENT}% off
                    </span>
                  )}
                </div>

                {/* Price with inline cadence */}
                <div className="mt-4 flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
                  <span className="text-[2.75rem] font-bold leading-none tracking-[-0.03em] tabular-nums text-[var(--text-primary)] sm:text-[3.25rem]">
                    {priceText}
                  </span>
                  {isPro && (
                    <span className="text-lg font-medium tabular-nums text-[var(--text-muted)] line-through decoration-[var(--loss)]/70">
                      {formatUsdPrice(proOriginalPrice)}
                    </span>
                  )}
                  <span className="text-sm font-medium text-[var(--text-muted)]">
                    {cadenceText}
                  </span>
                </div>

                {/* Single quiet tagline */}
                <p className="mt-2.5 min-h-[1.5rem] text-sm text-[var(--text-secondary)]">
                  {isPro && !isMonthly
                    ? `${formatUsdPrice(PLAN_PRICING.pro.yearlyMonthlyEquivalentUsd)}/mo billed yearly · cancel anytime`
                    : plan.tagline}
                </p>

                {/* Primary CTA directly under the price for effortless conversion */}
                <div className="mt-6">
                  {!isPro ? (
                    <Link
                      to={user ? '/app/dashboard' : '/sign-up?plan=free'}
                      className="btn-press flex min-h-[48px] w-full items-center justify-center rounded-full border border-white/15 bg-transparent px-5 text-sm font-semibold text-[var(--text-primary)] no-underline transition-colors hover:border-white/35 hover:bg-white/[0.04]"
                    >
                      {user ? 'Open dashboard' : 'Start free'}
                    </Link>
                  ) : user ? (
                    <Link
                      to={`/app/billing?plan=pro&interval=${interval}`}
                      className="btn-press flex min-h-[48px] w-full items-center justify-center rounded-full bg-[var(--accent)] px-5 text-sm font-semibold text-[var(--accent-fg)] no-underline transition-colors hover:bg-[var(--accent-hover)]"
                    >
                      {currentPlan === 'pro' ? 'Manage Pro' : 'Upgrade to Pro'}
                    </Link>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setCheckoutError(null);
                        setShowGuestCheckout(true);
                      }}
                      className="btn-press flex min-h-[48px] w-full items-center justify-center rounded-full bg-[var(--accent)] px-5 text-sm font-semibold text-[var(--accent-fg)] transition-colors hover:bg-[var(--accent-hover)]"
                    >
                      Get Pro
                    </button>
                  )}
                </div>

                {/* Hairline divider + ultra-clean 1-line checklist */}
                <div
                  className="mt-6 border-t pt-6"
                  style={{ borderColor: isPro ? 'rgba(255, 255, 255, 0.1)' : 'var(--border)' }}
                >
                  {isPro && (
                    <p
                      className="mb-3.5 text-xs font-medium uppercase tracking-[0.1em]"
                      style={{ color: 'var(--text-muted)' }}
                    >
                      Everything in Free, plus
                    </p>
                  )}
                  <ul className="space-y-3">
                    {plan.features.map((label) => (
                      <li key={label} className="flex items-center gap-3">
                        <Check
                          className="h-4 w-4 shrink-0"
                          strokeWidth={2.2}
                          style={{
                            color: isPro ? 'var(--profit)' : 'rgba(255, 255, 255, 0.45)',
                          }}
                          aria-hidden="true"
                        />
                        <span
                          className="text-sm leading-snug"
                          style={{
                            color: isPro ? 'var(--text-primary)' : 'var(--text-secondary)',
                          }}
                        >
                          {label}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            );
          })}
        </div>

        {/* Single quiet trust line */}
        <p className="mt-6 text-center text-xs text-[var(--text-muted)]">
          No broker logins · Free charting included · Cancel anytime · Encrypted crypto checkout via PassimPay
          {!user && (
            <>
              {' · '}
              Already purchased?{' '}
              <Link to="/sign-in" className="font-medium underline" style={{ color: 'var(--text-secondary)' }}>
                Sign in
              </Link>
            </>
          )}
        </p>
      </div>

      {/* Guest Checkout Popup Modal */}
      {showGuestCheckout && !user && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="checkout-modal-title"
          onClick={closeGuestCheckout}
        >
          <div
            className="relative max-h-[90svh] w-full max-w-md overflow-y-auto rounded-2xl border p-5 shadow-2xl sm:p-7"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-strong)',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 h-px"
              style={{
                background:
                  'linear-gradient(90deg, transparent 0%, rgba(16, 185, 129, 0.9) 50%, transparent 100%)',
              }}
            />

            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h3
                    id="checkout-modal-title"
                    className="text-lg font-bold text-[var(--text-primary)]"
                  >
                    Upgrade to Axivon Pro
                  </h3>
                  <span
                    className="rounded-full px-2 py-0.5 text-[10px] font-bold tracking-wide"
                    style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
                  >
                    {PRO_DISCOUNT_PERCENT}% OFF
                  </span>
                </div>
                <p className="mt-1 text-xs text-[var(--text-secondary)]">
                  Enter your email to continue to secure PassimPay checkout.
                </p>
              </div>
              <button
                type="button"
                onClick={closeGuestCheckout}
                disabled={checkoutBusy}
                aria-label="Close checkout dialog"
                className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)] disabled:opacity-50"
                style={{ borderColor: 'var(--border)' }}
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div
              className="mt-5 flex flex-wrap items-center justify-between gap-2 rounded-xl border px-4 py-3"
              style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border)' }}
            >
              <div>
                <p className="text-sm font-semibold text-[var(--text-primary)]">
                  Pro Plan · {isMonthly ? 'Monthly' : 'Yearly'}
                </p>
                <p className="text-xs" style={{ color: 'var(--profit)' }}>
                  You save {formatUsdPrice(proSavings)} today
                </p>
              </div>
              <div className="text-right">
                <span className="mr-2 text-xs text-[var(--text-muted)] line-through tabular-nums">
                  {formatUsdPrice(proOriginalPrice)}
                </span>
                <span className="text-lg font-extrabold tabular-nums text-[var(--text-primary)]">
                  {formatUsdPrice(proPrice)}
                </span>
              </div>
            </div>

            <form onSubmit={handleGuestCheckout} className="mt-5 space-y-4">
              <div>
                <label
                  htmlFor="pricing-checkout-email"
                  className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]"
                >
                  Email address
                </label>
                <input
                  id="pricing-checkout-email"
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  required
                  autoFocus
                  placeholder="you@example.com"
                  value={guestEmail}
                  onChange={(e) => setGuestEmail(e.target.value)}
                  className="min-h-[46px] w-full rounded-xl border px-3.5 py-2.5 text-sm outline-none transition-colors focus:border-[var(--profit)]"
                  style={{
                    backgroundColor: 'var(--bg-input)',
                    borderColor: 'var(--border)',
                    color: 'var(--text-primary)',
                  }}
                />
                <p className="mt-1.5 text-[11px] text-[var(--text-muted)]">
                  We&apos;ll link your Pro access to this email after confirmation.
                </p>
              </div>

              {checkoutError && (
                <div
                  role="alert"
                  className="rounded-xl border px-3.5 py-2.5 text-xs"
                  style={{
                    backgroundColor: 'var(--loss-bg)',
                    borderColor: 'var(--loss)',
                    color: 'var(--loss)',
                  }}
                >
                  {checkoutError}
                </div>
              )}

              <button
                type="submit"
                disabled={checkoutBusy}
                className="btn-press flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[var(--accent)] px-4 py-3 text-sm font-semibold text-[var(--accent-fg)] transition-colors hover:bg-[var(--accent-hover)] disabled:opacity-50"
              >
                <span>
                  {checkoutBusy
                    ? 'Creating invoice...'
                    : `Continue to PassimPay · ${formatUsdPrice(proPrice)}`}
                </span>
                {!checkoutBusy && <ArrowRight className="h-4 w-4" aria-hidden="true" />}
              </button>

              <p className="flex items-center justify-center gap-1.5 text-[11px] text-[var(--text-muted)]">
                <Lock className="h-3 w-3" aria-hidden="true" />
                <span>Encrypted crypto checkout powered by PassimPay</span>
              </p>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}
