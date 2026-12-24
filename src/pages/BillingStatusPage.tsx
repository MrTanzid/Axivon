import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, XCircle } from 'lucide-react';
import { useApp } from '../data/AppContext';
import { getSupabaseClient } from '../data/supabaseClient';
import { hydrateUserFromSupabase } from '../data/supabaseSync';
import { PublicLayout } from '../components/PublicLayout';
import { SeoHead } from '../components/SeoHead';

interface BillingStatusPageProps {
  outcome: 'success' | 'failed';
}

export function BillingStatusPage({ outcome }: BillingStatusPageProps) {
  const { user, refresh } = useApp();
  const isSuccess = outcome === 'success';

  useEffect(() => {
    if (!isSuccess || !user) return;
    const supabase = getSupabaseClient();
    if (!supabase) return;
    void supabase.auth.getUser().then(({ data }) => {
      if (data.user) {
        return hydrateUserFromSupabase(data.user).then(() => refresh());
      }
      return undefined;
    });
  }, [isSuccess, user?.id, refresh]);

  return (
    <PublicLayout overlayHeader={false} fullHeightContent>
      <SeoHead
        title={isSuccess ? 'Payment Successful | AXIVON' : 'Payment Failed | AXIVON'}
        description="AXIVON subscription payment status."
        path={isSuccess ? '/billing/success' : '/billing/failed'}
        noindex
      />

      <div
        className="mx-auto w-full max-w-md rounded-2xl border p-8 text-center"
        style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border)' }}
      >
        <div
          className="mx-auto flex h-12 w-12 items-center justify-center rounded-full"
          style={{
            backgroundColor: isSuccess ? 'var(--profit-bg)' : 'var(--loss-bg)',
            color: isSuccess ? 'var(--profit)' : 'var(--loss)',
          }}
        >
          {isSuccess ? <CheckCircle2 className="h-6 w-6" /> : <XCircle className="h-6 w-6" />}
        </div>

        <h1 className="mt-4 text-2xl font-bold" style={{ color: 'var(--text-primary)' }}>
          {isSuccess ? 'Payment received' : 'Payment not completed'}
        </h1>
        <p className="mt-2 text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
          {isSuccess
            ? 'Thank you! Your PassimPay transaction has been submitted. Your Pro plan activates automatically as soon as the network confirms it.'
            : 'Your PassimPay checkout was cancelled or failed. No charges were completed, and you can try again anytime.'}
        </p>

        <div className="mt-6 flex flex-col gap-2.5 sm:flex-row sm:justify-center">
          <Link
            to={user ? '/app/dashboard' : isSuccess ? '/sign-up?plan=pro' : '/pricing'}
            className="btn-press inline-flex h-10 items-center justify-center rounded-xl px-5 text-sm font-semibold no-underline"
            style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
          >
            {user ? 'Go to Dashboard' : isSuccess ? 'Create your account' : 'Back to Pricing'}
          </Link>
          <Link
            to={user ? '/app/billing' : '/sign-in'}
            className="btn-press inline-flex h-10 items-center justify-center rounded-xl border px-5 text-sm font-medium no-underline"
            style={{
              borderColor: 'var(--border)',
              backgroundColor: 'var(--bg-elevated)',
              color: 'var(--text-primary)',
            }}
          >
            {user ? 'View Billing' : 'Sign in'}
          </Link>
        </div>
      </div>
    </PublicLayout>
  );
}
