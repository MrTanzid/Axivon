import React, { useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { signUpWithSupabase } from '../data/authData';
import { getSupabaseClient } from '../data/supabaseClient';
import { useApp } from '../data/AppContext';
import { SeoHead } from '../components/SeoHead';
import { PublicLayout } from '../components/PublicLayout';
import { BrandLogo } from '../components/BrandLogo';
import { PasswordInput } from '../components/PasswordInput';
import { PLAN_PRICING, formatUsdPrice } from '../domain/planLimits';
import { subscribeToMarketing } from '../data/marketingData';

export function SignUpPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { user, authLoading, refresh } = useApp();
  const rawPlan = searchParams.get('plan');
  const selectedPlan = rawPlan === 'pro' ? 'pro' : rawPlan === 'free' ? 'free' : null;
  const selectedInterval = searchParams.get('interval') === 'yearly' ? 'yearly' : 'monthly';
  const postAuthTarget = '/app/dashboard';
  const planQuery = selectedPlan ? `?plan=${selectedPlan}&interval=${selectedInterval}` : '';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [errorKey, setErrorKey] = useState(0);
  const [marketingOptIn, setMarketingOptIn] = useState(false);
  const [confirmationSent, setConfirmationSent] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  if (!authLoading && user) return <Navigate to={postAuthTarget} replace />;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting) return;
    setError(null);
    if (password !== confirm) {
      setError('Passwords do not match.');
      setErrorKey((k) => k + 1);
      return;
    }
    setSubmitting(true);
    try {
      const result = await signUpWithSupabase(email, password);
      if (marketingOptIn) {
        // Non-blocking so account creation always succeeds even if the email service is slow.
        void subscribeToMarketing({
          email,
          source: 'signup',
          consent: true,
        });
      }
      if (result.needsEmailConfirmation) {
        setConfirmationSent(true);
        setSubmitting(false);
        return;
      }
      const supabase = getSupabaseClient();
      const sessionRes = supabase ? await supabase.auth.getSession() : null;
      const token = sessionRes?.data?.session?.access_token;
      if (token) {
        await fetch('/api/claim-purchase', {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}` },
        }).catch(() => {});
      }
      refresh();
      navigate(postAuthTarget);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create account.');
      setErrorKey((k) => k + 1);
      setSubmitting(false);
    }
  }

  return (
    <>
      <SeoHead title="Create Account | AXIVON" description="Create your AXIVON trade journal account." path="/sign-up" noindex />
      <PublicLayout overlayHeader={false} fullHeightContent>
        <div className="w-full px-4 py-6">
          <div
            key={errorKey}
            className={`w-full max-w-md mx-auto rounded-2xl border p-6 sm:p-8 ${error ? 'motion-error-shake' : ''}`}
            style={{ backgroundColor: 'var(--bg-surface)', borderColor: error ? 'var(--loss)' : 'var(--border)' }}
          >
          <h1 className="flex justify-center" aria-label="Create account">
            <BrandLogo size={34} />
          </h1>
          <p className="mt-2 text-center text-sm" style={{ color: 'var(--text-secondary)' }}>
            Create your AXIVON trader account.
          </p>

          {selectedPlan && (
            <div
              className="mt-4 rounded-xl border px-3.5 py-2.5 text-center text-xs font-medium"
              style={{
                backgroundColor: 'var(--accent-soft)',
                borderColor: 'var(--border-strong)',
                color: 'var(--profit)',
              }}
            >
              Selected plan: Pro (
              {selectedInterval === 'yearly'
                ? `${formatUsdPrice(PLAN_PRICING.pro.yearlyPriceUsd)}/year`
                : `${formatUsdPrice(PLAN_PRICING.pro.monthlyPriceUsd)}/month`}
              ). Checkout opens right after sign up.
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="mt-5 rounded-lg border px-3 py-2 text-sm"
              style={{ backgroundColor: 'var(--loss-bg)', borderColor: 'var(--loss)', color: 'var(--loss)' }}
            >
              <span className="font-semibold">Action required: </span>{error}
            </div>
          )}

          {!selectedPlan ? (
            <div className="mt-6 space-y-4 text-center">
              <div
                className="rounded-xl border px-4 py-3 text-sm leading-relaxed"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: 'var(--border)',
                  color: 'var(--text-secondary)',
                }}
              >
                Select a plan on the Pricing page first before creating your account.
              </div>
              <Link
                to="/pricing"
                className="btn-press flex w-full items-center justify-center gap-2 rounded-lg py-3 text-base font-medium no-underline"
                style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
              >
                View Pricing Plans
                <span aria-hidden="true">&rarr;</span>
              </Link>
            </div>
          ) : confirmationSent ? (
            <div className="mt-6 space-y-4">
              <div
                className="rounded-lg border px-3 py-2.5 text-sm"
                style={{ backgroundColor: 'var(--profit-bg)', borderColor: 'var(--profit)', color: 'var(--profit)' }}
              >
                Account created. Check your email ({email}) for a confirmation link before signing in.
              </div>
              <Link
                to={`/sign-in${planQuery}`}
                className="btn-press flex w-full items-center justify-center gap-2 rounded-lg py-3 text-base font-medium no-underline"
                style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
              >
                Go to sign in
                <span aria-hidden="true">&rarr;</span>
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              <div>
                <label htmlFor="signup-email" className="mb-1.5 block text-sm" style={{ color: 'var(--text-primary)' }}>
                  Email
                </label>
                <input
                  id="signup-email"
                  type="email"
                  required
                  autoComplete="email"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-lg border-none px-3 py-2.5 text-sm"
                  style={{ backgroundColor: 'var(--bg-input)', color: 'var(--text-primary)' }}
                />
              </div>

              <div>
                <label htmlFor="signup-password" className="mb-1.5 block text-sm" style={{ color: 'var(--text-primary)' }}>
                  Password
                </label>
                <PasswordInput
                  id="signup-password"
                  required
                  minLength={8}
                  autoComplete="new-password"
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
                <p className="mt-1 text-xs" style={{ color: 'var(--text-muted)' }}>
                  Minimum 8 characters
                </p>
              </div>

              <div>
                <label htmlFor="signup-confirm" className="mb-1.5 block text-sm" style={{ color: 'var(--text-primary)' }}>
                  Confirm password
                </label>
                <PasswordInput
                  id="signup-confirm"
                  required
                  minLength={8}
                  autoComplete="new-password"
                  placeholder="••••••••"
                  value={confirm}
                  onChange={(e) => setConfirm(e.target.value)}
                />
              </div>

              <label
                htmlFor="signup-marketing-opt-in"
                className="flex cursor-pointer items-start gap-2.5 text-xs leading-relaxed"
                style={{ color: 'var(--text-secondary)' }}
              >
                <input
                  id="signup-marketing-opt-in"
                  type="checkbox"
                  checked={marketingOptIn}
                  onChange={(e) => setMarketingOptIn(e.target.checked)}
                  className="mt-0.5 h-4 w-4 shrink-0 rounded border"
                  style={{ accentColor: 'var(--accent)' }}
                />
                <span>
                  Send me product updates, trading insights, and offers from AXIVON. Unsubscribe anytime.
                </span>
              </label>

              <button
                type="submit"
                disabled={submitting}
                className="btn-press flex w-full items-center justify-center gap-2 rounded-lg py-3 text-base font-medium disabled:opacity-50 transition-colors"
                style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
              >
                {submitting ? 'Creating account...' : (
                  <>
                    Create account
                    <span aria-hidden="true">&rarr;</span>
                  </>
                )}
              </button>
            </form>
          )}

          <p className="mt-6 text-center text-sm" style={{ color: 'var(--text-secondary)' }}>
            Already have an account?{' '}
            <Link to={`/sign-in${planQuery}`} className="hover:underline" style={{ color: 'var(--highlight)' }}>
              Sign in
            </Link>
          </p>
        </div>
        </div>
      </PublicLayout>
    </>
  );
}
