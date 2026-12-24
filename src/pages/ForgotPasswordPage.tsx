import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  resetPasswordForEmail,
  sendSupabasePasswordReset,
  updateSupabasePassword,
} from '../data/authData';
import { getSupabaseClient, isSupabaseConfigured } from '../data/supabaseClient';
import { SeoHead } from '../components/SeoHead';
import { PublicLayout } from '../components/PublicLayout';
import { BrandLogo } from '../components/BrandLogo';

export function ForgotPasswordPage() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const useSupabase = isSupabaseConfigured();
  const [recoveryMode, setRecoveryMode] = useState(() => pathname === '/reset-password');
  const [email, setEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [errorKey, setErrorKey] = useState(0);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const supabase = getSupabaseClient();
    if (!supabase) return;
    const { data: sub } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'PASSWORD_RECOVERY') {
        setRecoveryMode(true);
      }
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting) return;
    setError(null);
    setSubmitting(true);
    try {
      if (useSupabase) {
        if (recoveryMode) {
          await updateSupabasePassword(newPassword);
        } else {
          await sendSupabasePasswordReset(email);
        }
      } else {
        resetPasswordForEmail(email, newPassword);
      }
      setDone(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reset password.');
      setErrorKey((k) => k + 1);
    } finally {
      setSubmitting(false);
    }
  }

  const linkOnly = useSupabase && !recoveryMode;

  return (
    <>
      <SeoHead title="Reset Password | AXIVON" description="Reset your AXIVON account password." path="/forgot-password" noindex />
      <PublicLayout overlayHeader={false} fullHeightContent>
        <div className="w-full px-4 py-6">
          <div
            key={errorKey}
            className={`w-full max-w-md mx-auto rounded-2xl border p-6 sm:p-8 ${error ? 'motion-error-shake' : ''}`}
            style={{ backgroundColor: 'var(--bg-surface)', borderColor: error ? 'var(--loss)' : 'var(--border)' }}
          >
          <h1 className="flex justify-center" aria-label={linkOnly ? 'Forgot password' : 'Reset password'}>
            <BrandLogo size={34} />
          </h1>
          <p className="mt-3 text-center text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
            {linkOnly
              ? 'Enter your account email and we will send you a password reset link.'
              : 'Choose a new password for your AXIVON account.'}
          </p>

          {error && (
            <div
              role="alert"
              className="mt-5 rounded-lg border px-3 py-2 text-sm"
              style={{ backgroundColor: 'var(--loss-bg)', borderColor: 'var(--loss)', color: 'var(--loss)' }}
            >
              <span className="font-semibold">Action required: </span>{error}
            </div>
          )}

          {done ? (
            <div className="motion-step-forward mt-6 space-y-4">
              <div
                className="rounded-lg border px-3 py-2.5 text-sm"
                style={{ backgroundColor: 'var(--profit-bg)', borderColor: 'var(--profit)', color: 'var(--profit)' }}
              >
                {linkOnly
                  ? `Password reset link sent to ${email}. Check your inbox to continue.`
                  : 'Password updated. You can now sign in with your new password.'}
              </div>
              <button
                type="button"
                onClick={() => navigate('/sign-in')}
                className="btn-press flex w-full items-center justify-center gap-2 rounded-lg py-3 text-base font-medium"
                style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
              >
                Return to sign in
                <span aria-hidden="true">&rarr;</span>
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="mt-8 space-y-6">
              {!recoveryMode && (
                <div>
                  <label htmlFor="reset-email" className="mb-2.5 block text-sm font-medium" style={{ color: 'var(--text-primary)' }}>
                    Email
                  </label>
                  <input
                    id="reset-email"
                    type="email"
                    required
                    autoComplete="email"
                    placeholder="you@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full rounded-lg border px-4 py-3 text-sm"
                    style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
                  />
                </div>
              )}

              {!linkOnly && (
                <div>
                  <label htmlFor="reset-pass" className="mb-2.5 block text-sm font-medium" style={{ color: 'var(--text-primary)' }}>
                    New password
                  </label>
                  <input
                    id="reset-pass"
                    type="password"
                    autoComplete="new-password"
                    required
                    minLength={8}
                    placeholder="••••••••"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="w-full rounded-lg border px-4 py-3 text-sm"
                    style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
                  />
                  <p className="mt-2 text-xs" style={{ color: 'var(--text-muted)' }}>
                    Minimum 8 characters
                  </p>
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="btn-press flex w-full items-center justify-center gap-2 rounded-lg py-3.5 text-base font-medium disabled:opacity-50 transition-colors"
                style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
              >
                {submitting ? 'Please wait...' : (
                  <>
                    {linkOnly ? 'Send reset link' : 'Set new password'}
                    <span aria-hidden="true">&rarr;</span>
                  </>
                )}
              </button>
            </form>
          )}

          <p className="mt-8 text-center text-sm" style={{ color: 'var(--text-secondary)' }}>
            <Link to="/sign-in" className="hover:underline">
              Back to sign in
            </Link>
          </p>
        </div>
        </div>
      </PublicLayout>
    </>
  );
}
