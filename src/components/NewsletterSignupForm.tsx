import React, { useState } from 'react';
import { subscribeToMarketing } from '../data/marketingData';

export function NewsletterSignupForm() {
  const [email, setEmail] = useState('');
  const [website, setWebsite] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [status, setStatus] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting) return;
    const trimmed = email.trim();
    if (!trimmed) return;

    setSubmitting(true);
    setStatus(null);

    const result = await subscribeToMarketing({
      email: trimmed,
      source: 'newsletter',
      consent: true,
      website,
    });

    if (result.ok) {
      setEmail('');
      setWebsite('');
      setStatus({
        type: 'success',
        message: "You're subscribed. Check your inbox for future updates from AXIVON.",
      });
    } else {
      setStatus({
        type: 'error',
        message: result.error,
      });
    }

    setSubmitting(false);
  }

  return (
    <form onSubmit={handleSubmit} className="mt-5 w-full min-w-0" noValidate>
      <p className="text-xs font-medium uppercase tracking-[0.08em]" style={{ color: 'var(--text-secondary)' }}>
        Newsletter
      </p>
      <p className="mt-1 text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
        Get product updates and trading journal insights. Unsubscribe anytime.
      </p>

      {/* Hidden honeypot field for bot filtering */}
      <input
        type="text"
        name="website"
        value={website}
        onChange={(e) => setWebsite(e.target.value)}
        tabIndex={-1}
        autoComplete="off"
        aria-hidden="true"
        className="hidden"
      />

      <div className="mt-3 flex flex-row items-stretch gap-2">
        <label htmlFor="footer-newsletter-email" className="sr-only">
          Email address
        </label>
        <input
          id="footer-newsletter-email"
          type="email"
          required
          autoComplete="email"
          placeholder="you@example.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          disabled={submitting}
          className="min-h-[42px] min-w-0 flex-1 rounded-lg border px-3 py-2.5 text-sm outline-none transition-colors focus:border-[var(--border-strong)] disabled:opacity-60"
          style={{
            backgroundColor: 'var(--bg-input)',
            borderColor: 'var(--border)',
            color: 'var(--text-primary)',
          }}
        />
        <button
          type="submit"
          disabled={submitting || !email.trim()}
          className="btn-press inline-flex min-h-[42px] shrink-0 items-center justify-center whitespace-nowrap rounded-lg px-3 py-2.5 text-xs font-semibold uppercase tracking-[0.06em] transition-opacity disabled:opacity-50 sm:px-4"
          style={{
            backgroundColor: 'var(--accent)',
            color: 'var(--accent-fg)',
          }}
        >
          {submitting ? 'Saving...' : 'Subscribe'}
        </button>
      </div>

      {status && (
        <p
          role={status.type === 'error' ? 'alert' : 'status'}
          aria-live="polite"
          className="mt-2 text-xs"
          style={{
            color: status.type === 'success' ? 'var(--profit)' : 'var(--loss)',
          }}
        >
          {status.message}
        </p>
      )}
    </form>
  );
}
