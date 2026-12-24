import { useState } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { Check, CreditCard, ShieldCheck, Sparkles } from 'lucide-react';
import { useApp } from '../data/AppContext';
import { getSupabaseClient } from '../data/supabaseClient';
import {
  FREE_MAX_ACTIVE_ACCOUNTS,
  PLAN_PRICING,
  PRO_DISCOUNT_PERCENT,
  formatUsdPrice,
  getEffectiveUserPlan,
  isTrustedPassimPayUrl,
} from '../domain/planLimits';
import { formatDateOnly } from '../domain/formatters';
import { PageHeader } from '../components/MetricCard';
import type { PlanInterval } from '../types/journal';

export function BillingPage() {
  const { user, profile, accounts, pushToast } = useApp();
  const [searchParams] = useSearchParams();
  const initialInterval: PlanInterval =
    searchParams.get('interval') === 'yearly' ? 'yearly' : 'monthly';
  const [interval, setInterval] = useState<PlanInterval>(initialInterval);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!user) return null;

  const effectivePlan = getEffectiveUserPlan(profile);
  const activeAccountsCount = accounts.filter((a) => a.status === 'active').length;
  const amountUsd =
    interval === 'yearly'
      ? PLAN_PRICING.pro.yearlyPriceUsd
      : PLAN_PRICING.pro.monthlyPriceUsd;
  const originalAmountUsd =
    interval === 'yearly'
      ? PLAN_PRICING.pro.originalYearlyPriceUsd
      : PLAN_PRICING.pro.originalMonthlyPriceUsd;
  const savingsUsd = originalAmountUsd - amountUsd;

  async function handleCheckout() {
    if (submitting) return;
    setError(null);
    setSubmitting(true);

    try {
      const supabase = getSupabaseClient();
      const sessionRes = supabase ? await supabase.auth.getSession() : null;
      const accessToken = sessionRes?.data?.session?.access_token;

      if (!accessToken) {
        setError('Please sign in with an active session to complete checkout.');
        setSubmitting(false);
        return;
      }

      const res = await fetch('/api/passimpay-checkout', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({
          plan: 'pro',
          interval,
        }),
      });

      const data = (await res.json().catch(() => ({}))) as {
        paymentUrl?: string;
        error?: string;
      };

      if (!res.ok || !data.paymentUrl || !isTrustedPassimPayUrl(data.paymentUrl)) {
        const message = data.error || 'Unable to start PassimPay checkout.';
        setError(message);
        pushToast(message, 'error');
        setSubmitting(false);
        return;
      }

      window.location.assign(data.paymentUrl);
    } catch {
      const message = 'Network error while starting checkout.';
      setError(message);
      pushToast(message, 'error');
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <PageHeader
        title="Plan & Billing"
        description="Manage your AXIVON subscription and upgrade via PassimPay."
        actions={
          <Link
            to="/app/accounts"
            className="btn-press inline-flex h-10 items-center rounded-xl border px-4 text-sm font-medium no-underline"
            style={{
              borderColor: 'var(--border)',
              backgroundColor: 'var(--bg-surface)',
              color: 'var(--text-primary)',
            }}
          >
            Back to Accounts
          </Link>
        }
      />

      {/* Current Plan Summary */}
      <div
        className="flex flex-col justify-between gap-4 rounded-2xl border p-5 sm:flex-row sm:items-center"
        style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border)' }}
      >
        <div>
          <div className="flex items-center gap-2.5">
            <span className="text-xs font-medium uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
              Current Plan
            </span>
            <span
              className="rounded-full px-2.5 py-0.5 text-xs font-semibold uppercase"
              style={{
                backgroundColor: effectivePlan === 'pro' ? 'var(--accent-soft)' : 'var(--bg-elevated)',
                color: effectivePlan === 'pro' ? 'var(--profit)' : 'var(--text-secondary)',
              }}
            >
              {effectivePlan === 'pro' ? 'Pro' : 'Free'}
            </span>
          </div>
          <p className="mt-1.5 text-sm" style={{ color: 'var(--text-secondary)' }}>
            {effectivePlan === 'pro'
              ? profile?.planExpiresAt
                ? `Active Pro access through ${formatDateOnly(profile.planExpiresAt, profile.timezone || 'UTC', 'MMM d, yyyy')}.`
                : 'Unlimited account profiles and exports are active.'
              : `Using ${activeAccountsCount} of ${FREE_MAX_ACTIVE_ACCOUNTS} active account profile on Free.`}
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs" style={{ color: 'var(--text-muted)' }}>
          <ShieldCheck className="h-4 w-4" style={{ color: 'var(--profit)' }} aria-hidden="true" />
          <span>Secured by PassimPay</span>
        </div>
      </div>

      {/* Upgrade Card */}
      <div
        className="rounded-2xl border p-6 sm:p-8"
        style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-strong)' }}
      >
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4" style={{ color: 'var(--profit)' }} aria-hidden="true" />
              <h2 className="text-lg font-bold" style={{ color: 'var(--text-primary)' }}>
                AXIVON Pro
              </h2>
              <span
                className="rounded-full px-2 py-0.5 text-[10px] font-bold tracking-wide"
                style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
              >
                {PRO_DISCOUNT_PERCENT}% OFF
              </span>
            </div>
            <p className="mt-1 text-sm" style={{ color: 'var(--text-secondary)' }}>
              Unlimited account profiles, unlimited Excel/CSV exports, and priority support.
            </p>
          </div>

          <div
            className="inline-flex rounded-xl border p-1"
            style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border)' }}
          >
            <button
              type="button"
              onClick={() => setInterval('monthly')}
              className="rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors"
              style={{
                backgroundColor: interval === 'monthly' ? 'var(--accent-soft)' : 'transparent',
                color: interval === 'monthly' ? 'var(--profit)' : 'var(--text-secondary)',
              }}
            >
              Monthly ({formatUsdPrice(PLAN_PRICING.pro.monthlyPriceUsd)})
            </button>
            <button
              type="button"
              onClick={() => setInterval('yearly')}
              className="rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors"
              style={{
                backgroundColor: interval === 'yearly' ? 'var(--accent-soft)' : 'transparent',
                color: interval === 'yearly' ? 'var(--profit)' : 'var(--text-secondary)',
              }}
            >
              Yearly ({formatUsdPrice(PLAN_PRICING.pro.yearlyPriceUsd)} · {PRO_DISCOUNT_PERCENT}% Off)
            </button>
          </div>
        </div>

        <div className="mt-6 grid gap-3 sm:grid-cols-2">
          {[
            'Unlimited personal, prop challenge & funded profiles',
            'Prop-firm profit targets & drawdown tracker',
            'MT5 Mobile Screenshot AI OCR imports',
            'AI Market Bias Analysis on upcoming macro news',
            'Full 8-dimensional analytics, heatmap & behavioral widgets',
            'Strategies, Playbooks & custom setup/mistake tags',
            'Before/after chart screenshot attachments',
            'Unlimited CSV / Excel report exports & priority support',
          ].map((item) => (
            <div key={item} className="flex items-start gap-2.5 text-sm" style={{ color: 'var(--text-primary)' }}>
              <Check className="mt-0.5 h-4 w-4 shrink-0" style={{ color: 'var(--profit)' }} aria-hidden="true" />
              <span>{item}</span>
            </div>
          ))}
        </div>

        {error && (
          <div
            role="alert"
            className="mt-5 rounded-xl border px-4 py-3 text-sm"
            style={{ backgroundColor: 'var(--loss-bg)', borderColor: 'var(--loss)', color: 'var(--loss)' }}
          >
            {error}
          </div>
        )}

        <div
          className="mt-6 flex flex-col items-start justify-between gap-4 border-t pt-5 sm:flex-row sm:items-center"
          style={{ borderColor: 'var(--border)' }}
        >
          <div>
            <div className="flex items-baseline gap-2.5 text-2xl font-bold tabular-nums" style={{ color: 'var(--text-primary)' }}>
              <span>{formatUsdPrice(amountUsd)}</span>
              <span
                className="text-base font-semibold line-through"
                style={{ color: 'var(--text-muted)' }}
              >
                {formatUsdPrice(originalAmountUsd)}
              </span>
              <span className="text-sm font-normal" style={{ color: 'var(--text-secondary)' }}>
                / {interval === 'yearly' ? 'year' : 'month'}
              </span>
            </div>
            <p className="text-xs font-medium" style={{ color: 'var(--profit)' }}>
              Save {formatUsdPrice(savingsUsd)} ({PRO_DISCOUNT_PERCENT}% off) · Instant activation after confirmation.
            </p>
          </div>

          <button
            type="button"
            onClick={handleCheckout}
            disabled={submitting}
            className="btn-press inline-flex h-11 items-center justify-center gap-2 rounded-xl px-6 text-sm font-semibold disabled:opacity-50"
            style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
          >
            <CreditCard className="h-4 w-4" aria-hidden="true" />
            <span>{submitting ? 'Creating invoice...' : `Pay ${formatUsdPrice(amountUsd)} with PassimPay`}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
