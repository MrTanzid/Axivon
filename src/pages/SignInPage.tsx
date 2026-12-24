import React, { useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { signInWithSupabase } from '../data/authData';
import { getSupabaseClient } from '../data/supabaseClient';
import { useApp } from '../data/AppContext';
import { SeoHead } from '../components/SeoHead';
import { PublicLayout } from '../components/PublicLayout';
import { BrandLogo } from '../components/BrandLogo';
import { PasswordInput } from '../components/PasswordInput';
import { PLAN_PRICING, formatUsdPrice } from '../domain/planLimits';

export function SignInPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { user, authLoading, refresh } = useApp();
  const selectedPlan = searchParams.get('plan') === 'pro' ? 'pro' : null;
  const selectedInterval = searchParams.get('interval') === 'yearly' ? 'yearly' : 'monthly';
  const postAuthTarget = selectedPlan
    ? `/app/billing?plan=pro&interval=${selectedInterval}`
    : '/app/dashboard';
  const planQuery = selectedPlan ? `?plan=pro&interval=${selectedInterval}` : '';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [remember, setRemember] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [errorKey, setErrorKey] = useState(0);
  const [submitting, setSubmitting] = useState(false);

  if (!authLoading && user) return <Navigate to={postAuthTarget} replace />;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting) return;
    setError(null);
    setSubmitting(true);
    try {
      await signInWithSupabase(email, password);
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
      setError(err instanceof Error ? err.message : 'Unable to sign in.');
      setErrorKey((k) => k + 1);
      setSubmitting(false);
    }
  }

  return (
    <>
      <SeoHead title="Sign In | AXIVON" description="Sign in to your AXIVON trade journal." path="/sign-in" noindex />
      <PublicLayout overlayHeader={false} fullHeightContent>
        <div className="w-full px-4 py-6">
          <div
            key={errorKey}
            className={`w-full max-w-md mx-auto rounded-2xl border p-6 sm:p-8 ${error ? 'motion-error-shake' : ''}`}
            style={{ backgroundColor: 'var(--bg-surface)', borderColor: error ? 'var(--loss)' : 'var(--border)' }}
          >
          <h1 className="flex justify-center" aria-label="Sign in">
            <BrandLogo size={34} />
          </h1>
          <p className="mt-2 text-center text-sm" style={{ color: 'var(--text-secondary)' }}>
            Sign in to your AXIVON trader dashboard.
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
              Sign in to continue upgrading to Pro (
              {selectedInterval === 'yearly'
                ? `${formatUsdPrice(PLAN_PRICING.pro.yearlyPriceUsd)}/year`
                : `${formatUsdPrice(PLAN_PRICING.pro.monthlyPriceUsd)}/month`}
              ).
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

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label htmlFor="signin-email" className="mb-1.5 block text-sm" style={{ color: 'var(--text-primary)' }}>
                Email
              </label>
              <input
                id="signin-email"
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
              <label htmlFor="signin-password" className="mb-1.5 block text-sm" style={{ color: 'var(--text-primary)' }}>
                Password
              </label>
              <PasswordInput
                id="signin-password"
                required
                autoComplete="current-password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>

            <div className="flex items-center justify-between">
              <label className="flex items-center gap-2 text-sm" style={{ color: 'var(--text-primary)' }}>
                <input
                  type="checkbox"
                  checked={remember}
                  onChange={(e) => setRemember(e.target.checked)}
                  className="h-4 w-4 rounded"
                  style={{ accentColor: 'var(--accent)' }}
                />
                Remember me
              </label>
              <Link to="/forgot-password" className="text-sm hover:underline" style={{ color: 'var(--highlight)' }}>
                Forgot password?
              </Link>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="btn-press flex w-full items-center justify-center gap-2 rounded-lg py-3 text-base font-medium disabled:opacity-50 transition-colors"
              style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
            >
              {submitting ? 'Signing in...' : (
                <>
                  Sign in
                  <span aria-hidden="true">&rarr;</span>
                </>
              )}
            </button>
          </form>

          <p className="mt-6 text-center text-sm" style={{ color: 'var(--text-secondary)' }}>
            Don&apos;t have an account?{' '}
            <Link to={`/sign-up${planQuery}`} className="hover:underline" style={{ color: 'var(--highlight)' }}>
              Create an account
            </Link>
          </p>

                  </div>
        </div>
      </PublicLayout>
    </>
  );
}
