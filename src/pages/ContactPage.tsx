import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Copy, Mail } from 'lucide-react';
import { PublicLayout } from '../components/PublicLayout';
import { SeoHead } from '../components/SeoHead';
import { PublicPageShell } from '../components/PublicPageShell';

const SUPPORT_TOPICS = [
  'MT5 HTML / CSV import help',
  'Account isolation & currency question',
  'Data export or account deletion',
  'Bug report or feature feedback',
];

export function ContactPage() {
  const [topic, setTopic] = useState(SUPPORT_TOPICS[0]);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [copied, setCopied] = useState(false);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || !email.trim() || !message.trim()) return;
    setSubmitted(true);
  }

  const mailtoHref = `mailto:support@axivon.cfd?subject=${encodeURIComponent(`[AXIVON] ${topic}: ${name}`)}&body=${encodeURIComponent(`From: ${name} (${email})\nTopic: ${topic}\n\n${message}`)}`;

  async function handleCopy() {
    const fullText = `To: support@axivon.cfd\nSubject: [AXIVON] ${topic}\nFrom: ${name} (${email})\n\n${message}`;
    try {
      await navigator.clipboard?.writeText(fullText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }

  const fieldClass =
    'w-full border-0 border-b bg-transparent px-0 py-2.5 text-base outline-none transition-colors focus:border-[var(--text-primary)] sm:text-sm';
  const fieldStyle = {
    borderColor: 'var(--border)',
    color: 'var(--text-primary)',
  };

  return (
    <PublicLayout>
      <SeoHead
        title="Contact AXIVON Support | Help for MT5 Trade Journals"
        description="Need help with MT5 statement imports, AI screenshot extraction, account isolation, or data exports? Reach AXIVON support at support@axivon.cfd."
        path="/contact"
        pageType="ContactPage"
      />
      <PublicPageShell
        title="Contact support"
        summary="Questions about MT5 statement formats, CSV column mapping, account backups, or privacy requests? Reach us directly by email or compose your inquiry below."
        meta={[
          { label: 'Email', value: 'support@axivon.cfd' },
          { label: 'Website', value: 'axivon.cfd' },
        ]}
        wide
      >
        <div className="grid gap-12 lg:grid-cols-[1.25fr_0.75fr] lg:gap-16">
          <div className="min-w-0">
            {submitted ? (
              <div className="space-y-5">
                <p
                  className="border-l-2 py-0.5 pl-4 text-base font-medium"
                  style={{ borderColor: 'var(--accent)', color: 'var(--text-primary)' }}
                >
                  Support message ready
                </p>
                <p className="max-w-[58ch] text-[15px] leading-[1.75] sm:text-base" style={{ color: 'var(--text-secondary)' }}>
                  Thank you, {name}. Open your email client addressed to{' '}
                  <strong style={{ color: 'var(--text-primary)' }}>support@axivon.cfd</strong>, or copy the formatted message to send from webmail.
                </p>
                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <a
                    href={mailtoHref}
                    className="btn-press inline-flex min-h-[42px] items-center gap-2 rounded-lg px-5 text-sm font-medium no-underline"
                    style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
                  >
                    <Mail className="h-4 w-4" aria-hidden="true" />
                    <span>Open email app</span>
                  </a>
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="inline-flex min-h-[42px] items-center gap-1.5 px-3 text-sm font-medium transition-opacity hover:opacity-75"
                    style={{ color: 'var(--text-primary)' }}
                  >
                    {copied ? (
                      <Check className="h-4 w-4" style={{ color: 'var(--accent)' }} aria-hidden="true" />
                    ) : (
                      <Copy className="h-4 w-4" aria-hidden="true" />
                    )}
                    <span>{copied ? 'Copied' : 'Copy message'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setSubmitted(false)}
                    className="inline-flex min-h-[42px] items-center px-3 text-sm transition-colors hover:text-[var(--text-primary)]"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    Edit
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-6">
                <h2
                  className="text-xl font-semibold tracking-[-0.02em]"
                  style={{ color: 'var(--text-primary)' }}
                >
                  Send an inquiry
                </h2>
                <div className="grid gap-6 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="c-name"
                      className="mb-1 block text-xs font-medium"
                      style={{ color: 'var(--text-muted)' }}
                    >
                      Your name
                    </label>
                    <input
                      id="c-name"
                      type="text"
                      required
                      placeholder="Alex Morgan"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className={fieldClass}
                      style={fieldStyle}
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="c-email"
                      className="mb-1 block text-xs font-medium"
                      style={{ color: 'var(--text-muted)' }}
                    >
                      Reply email
                    </label>
                    <input
                      id="c-email"
                      type="email"
                      required
                      placeholder="you@example.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className={fieldClass}
                      style={fieldStyle}
                    />
                  </div>
                </div>
                <div>
                  <label
                    htmlFor="c-topic"
                    className="mb-1 block text-xs font-medium"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    Topic
                  </label>
                  <select
                    id="c-topic"
                    value={topic}
                    onChange={(e) => setTopic(e.target.value)}
                    className={fieldClass}
                    style={{ ...fieldStyle, backgroundColor: 'var(--bg-app)' }}
                  >
                    {SUPPORT_TOPICS.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label
                    htmlFor="c-msg"
                    className="mb-1 block text-xs font-medium"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    Message
                  </label>
                  <textarea
                    id="c-msg"
                    rows={5}
                    required
                    placeholder="Describe your MT5 statement format or question"
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    className={`${fieldClass} resize-y`}
                    style={fieldStyle}
                  />
                </div>
                <div className="pt-1">
                  <button
                    type="submit"
                    className="btn-press inline-flex min-h-[42px] items-center gap-2 rounded-lg px-5 text-sm font-medium"
                    style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
                  >
                    <Mail className="h-4 w-4" aria-hidden="true" />
                    <span>Prepare email</span>
                  </button>
                </div>
              </form>
            )}
          </div>

          <div
            className="divide-y border-t pt-8 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-12"
            style={{ borderColor: 'var(--border)' }}
          >
            <div className="space-y-2 pb-7">
              <h2 className="text-base font-semibold" style={{ color: 'var(--text-primary)' }}>
                MT5 statement troubleshooting
              </h2>
              <p className="text-sm leading-[1.72]" style={{ color: 'var(--text-secondary)' }}>
                When asking about an unrecognized CSV or HTML layout, avoid sending sensitive passwords. Include sample column headers and the account currency instead.
              </p>
            </div>
            <div className="space-y-2 pt-7">
              <h2 className="text-base font-semibold" style={{ color: 'var(--text-primary)' }}>
                Data and privacy controls
              </h2>
              <p className="text-sm leading-[1.72]" style={{ color: 'var(--text-secondary)' }}>
                Export a full JSON backup or erase all account records inside{' '}
                <Link
                  to="/app/settings/data"
                  className="underline underline-offset-4 transition-colors hover:text-[var(--accent)]"
                  style={{ color: 'var(--text-primary)' }}
                >
                  settings
                </Link>
                , or read our{' '}
                <Link
                  to="/privacy-policy"
                  className="underline underline-offset-4 transition-colors hover:text-[var(--accent)]"
                  style={{ color: 'var(--text-primary)' }}
                >
                  privacy policy
                </Link>
                .
              </p>
            </div>
          </div>
        </div>
      </PublicPageShell>
    </PublicLayout>
  );
}
