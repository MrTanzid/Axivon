import { Link } from 'react-router-dom';
import { PublicLayout } from '../components/PublicLayout';
import { SeoHead } from '../components/SeoHead';
import { PublicPageShell } from '../components/PublicPageShell';
import { TocItem } from '../components/TableOfContents';

const TERMS = [
  {
    id: 'scope-of-service',
    title: 'Scope of service',
    body: 'AXIVON provides tools for personal trading recordkeeping, MetaTrader 5 statement file parsing, multi-account performance analytics, and free embedded Chart x Pravex market charting. AXIVON does not execute orders, connect to live brokerage terminals, manage client funds, or offer financial, investment, tax, or legal advice. Market charts, quotes, indicators, alerts, and replay tools are provided for informational self-review only and are not an execution or order-routing service.',
  },
  {
    id: 'accounts-billing',
    title: 'Accounts, free plan & Pro billing',
    body: 'You are responsible for maintaining the confidentiality of your login credentials and for activity under your account. The core journal and Chart x Pravex charting are available on the Free plan. Paid Pro upgrades are billed in the interval shown at checkout through PassimPay; Pro access is activated after payment confirmation and remains active for the purchased period or until cancelled. Contact support for billing or activation questions.',
  },
  {
    id: 'accuracy-verification',
    title: 'Accuracy, market data & statement verification',
    body: 'You are solely responsible for reviewing staged MT5 HTML, XML, and CSV import previews and reconciling manual or adjusted trade records against your official broker or prop firm statements before relying on any calculated metrics. Embedded chart data, news, calendar, alerts, and AI-generated analysis come from third-party sources and may be delayed, incomplete, or inaccurate; always verify against your broker terminal before making trading decisions.',
  },
  {
    id: 'acceptable-use',
    title: 'Acceptable use & authorized files',
    body: 'You agree to upload only trading statements, CSV files, and chart screenshots that you are authorized to access, and not to attempt unauthorized access, automated scraping, rate-limit circumvention, reverse engineering of the chart proxy, resale of chart access, or disruption of the axivon.cfd service or its embedded third-party charting.',
  },
  {
    id: 'data-ownership',
    title: 'Data ownership, cloud sync & backups',
    body: 'You retain 100% ownership of all trade records, notes, strategies, and attachments stored in your workspace. Workspace data is cached in your browser and, where cloud persistence is configured, synced to your private Supabase-backed account so you can access it across devices. You are encouraged to export periodic JSON backups from Settings and to keep your own copies of important records.',
  },
  {
    id: 'service-availability',
    title: 'Availability & third-party services',
    body: 'AXIVON is provided on an "as is" and "as available" basis. Features, metric refinements, parser enhancements, and free charting offerings may change, be suspended, or be discontinued over time, including when third-party providers such as Pravex, market-data feeds, Supabase, PassimPay, or NVIDIA change their services. We aim to preserve backward compatibility for existing exported backups but do not guarantee uninterrupted availability of any third-party component.',
  },
];

const TOC: TocItem[] = [
  ...TERMS.map((t) => ({ id: t.id, label: t.title })),
  { id: 'governing-notices', label: 'Governing notices' },
];

export function TermsOfServicePage() {
  return (
    <PublicLayout>
      <SeoHead
        title="Terms of Service | AXIVON Trade Journal Platform"
        description="Review the Terms of Service for AXIVON covering trade recordkeeping, MetaTrader 5 statement parsing, AI screenshot extraction, free embedded charting, and user data ownership."
        path="/terms-of-service"
      />
      <PublicPageShell
        title="Terms of service"
        summary="The terms governing use of AXIVON trade recordkeeping software, statement file parsers, multi-account analytics, and free embedded Chart x Pravex charting at axivon.cfd."
        meta={[
          { label: 'Effective date', value: 'December 24, 2026' },
          { label: 'Support', value: 'support@axivon.cfd' },
        ]}
        tocItems={TOC}
      >
        <div className="divide-y" style={{ borderColor: 'var(--border)' }}>
          {TERMS.map((item, idx) => (
            <section
              key={item.id}
              id={item.id}
              className={`scroll-mt-24 space-y-3 ${idx === 0 ? 'pb-8' : 'py-8'}`}
            >
              <h2
                className="text-lg font-semibold tracking-[-0.015em] sm:text-xl"
                style={{ color: 'var(--text-primary)' }}
              >
                <span className="mr-2.5 text-sm font-normal tabular-nums" style={{ color: 'var(--text-muted)' }}>
                  {idx + 1}.
                </span>
                {item.title}
              </h2>
              <p className="text-[15px] leading-[1.78] sm:text-base" style={{ color: 'var(--text-secondary)' }}>
                {item.body}
              </p>
            </section>
          ))}

          <section id="governing-notices" className="scroll-mt-24 space-y-3 pt-8">
            <h2
              className="text-lg font-semibold tracking-[-0.015em] sm:text-xl"
              style={{ color: 'var(--text-primary)' }}
            >
              <span className="mr-2.5 text-sm font-normal tabular-nums" style={{ color: 'var(--text-muted)' }}>
                7.
              </span>
              Governing notices
            </h2>
            <p className="text-[15px] leading-[1.78] sm:text-base" style={{ color: 'var(--text-secondary)' }}>
              Please review our{' '}
              <Link
                to="/privacy-policy"
                className="underline underline-offset-4 transition-colors hover:text-[var(--accent)]"
                style={{ color: 'var(--text-primary)' }}
              >
                privacy policy
              </Link>
              ,{' '}
              <Link
                to="/cookie-policy"
                className="underline underline-offset-4 transition-colors hover:text-[var(--accent)]"
                style={{ color: 'var(--text-primary)' }}
              >
                cookie policy
              </Link>
              , and{' '}
              <Link
                to="/disclaimer"
                className="underline underline-offset-4 transition-colors hover:text-[var(--accent)]"
                style={{ color: 'var(--text-primary)' }}
              >
                risk disclaimer
              </Link>{' '}
              alongside these terms. Questions may be sent to{' '}
              <a
                href="mailto:support@axivon.cfd"
                className="underline underline-offset-4 transition-colors hover:text-[var(--accent)]"
                style={{ color: 'var(--text-primary)' }}
              >
                support@axivon.cfd
              </a>
              .
            </p>
          </section>
        </div>
      </PublicPageShell>
    </PublicLayout>
  );
}
