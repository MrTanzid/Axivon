import { Link } from 'react-router-dom';
import { PublicLayout } from '../components/PublicLayout';
import { SeoHead } from '../components/SeoHead';
import { PublicPageShell } from '../components/PublicPageShell';
import { TocItem } from '../components/TableOfContents';

const SECTIONS = [
  {
    id: 'information-stored',
    title: 'Information you choose to store',
    body: 'AXIVON stores only the profile and ledger data you explicitly provide: your email address, display name, default timezone, display preferences, trading account profiles, completed trade logs, partial execution records, strategy definitions, tags, journal entries, billing plan status, and uploaded chart screenshots. If you subscribe to product updates, we also store the email address you submit. AXIVON never asks for and never stores MetaTrader 5 investor or master passwords.',
  },
  {
    id: 'read-only-imports',
    title: 'Read-only MT5 statements & ephemeral AI screenshots',
    body: 'When you upload an exported MetaTrader 5 HTML statement, Open XML file, or broker CSV report, AXIVON parses the file strictly as structured text data. When you use Screenshot (AI) mode for MT5 Mobile, screenshots are sent to NVIDIA NIM Vision solely to extract trade fields and are automatically discarded afterward without being saved to storage. AI market analysis requests are likewise processed transiently and are not used to train models.',
  },
  {
    id: 'cloud-sync',
    title: 'Cloud sync, browser storage & account isolation',
    body: 'Workspace data is cached in your browser storage scoped to your authenticated user identifier and, where cloud persistence is configured, synced to our Supabase database and private storage buckets. Supabase enforces Row Level Security per user, and attachments are stored in private buckets accessible only to their owner. We do not connect to live broker terminals or share your ledger with brokers or prop firms.',
  },
  {
    id: 'chart-pravex',
    title: 'Embedded charting (Chart x Pravex)',
    body: 'The built-in Chart x Pravex section embeds third-party charting software operated by Pravex. To load and run the chart, AXIVON routes chart pages, assets, market-data requests, and chart telemetry through a same-origin reverse proxy to pravex.app. As with any web request, Pravex and market-data providers (such as exchange/public market feeds) receive technical information including your IP address, browser type, requested symbol, and timeframe. Chart preferences may be stored in your browser, and your AXIVON trade ledger is not sent to the charting provider.',
  },
  {
    id: 'service-providers',
    title: 'Service providers & payments',
    body: 'We use trusted processors to operate AXIVON: Supabase for authentication, database, and file storage; PassimPay for crypto payment checkout (we store order, email, and plan status, not your wallet keys or payment credentials); NVIDIA NIM for AI screenshot extraction and market analysis; Pravex for embedded charting; and Google Fonts / Google Tag Manager for site presentation and aggregate usage measurement. These providers process data on our behalf or under their own privacy policies.',
  },
  {
    id: 'no-data-sale',
    title: 'No sale of trading data',
    body: 'AXIVON does not sell, rent, share, or monetize your trade history, performance statistics, account sizes, notes, or screenshots with brokers, proprietary trading firms, advertisers, or third-party data networks. We use aggregate, non-identifying usage statistics only to improve the product.',
  },
  {
    id: 'user-rights',
    title: 'Your export, correction & deletion rights',
    body: 'You remain in control of your records at all times. You can edit trade entries, undo unedited import batches, download CSV exports or a full JSON backup from Settings, or permanently delete your account and all associated records, including synced cloud data and stored attachments. To unsubscribe from product emails or request privacy assistance, contact us at any time.',
  },
];

const TOC: TocItem[] = [
  ...SECTIONS.map((s) => ({ id: s.id, label: s.title })),
  { id: 'contact', label: 'Contact & related policies' },
];

export function PrivacyPolicyPage() {
  return (
    <PublicLayout>
      <SeoHead
        title="Privacy Policy | AXIVON Multi-Account Trade Journal"
        description="Read how AXIVON protects your trade history, uploaded MT5 statements, ephemeral AI screenshots, cloud sync data, and embedded Chart x Pravex charting with zero broker passwords."
        path="/privacy-policy"
      />
      <PublicPageShell
        title="Privacy policy"
        summary="How AXIVON collects, isolates, parses, syncs, and protects your trading journal records, imported MetaTrader 5 statements, and embedded chart preferences at axivon.cfd."
        meta={[
          { label: 'Effective date', value: 'December 24, 2026' },
          { label: 'Contact', value: 'support@axivon.cfd' },
        ]}
        tocItems={TOC}
      >
        <div className="divide-y" style={{ borderColor: 'var(--border)' }}>
          {SECTIONS.map((sec, idx) => (
            <section
              key={sec.id}
              id={sec.id}
              className={`scroll-mt-24 space-y-3 ${idx === 0 ? 'pb-8' : 'py-8'}`}
            >
              <h2
                className="text-lg font-semibold tracking-[-0.015em] sm:text-xl"
                style={{ color: 'var(--text-primary)' }}
              >
                <span className="mr-2.5 text-sm font-normal tabular-nums" style={{ color: 'var(--text-muted)' }}>
                  {idx + 1}.
                </span>
                {sec.title}
              </h2>
              <p className="text-[15px] leading-[1.78] sm:text-base" style={{ color: 'var(--text-secondary)' }}>
                {sec.body}
              </p>
            </section>
          ))}

          <section id="contact" className="scroll-mt-24 space-y-3 pt-8">
            <h2
              className="text-lg font-semibold tracking-[-0.015em] sm:text-xl"
              style={{ color: 'var(--text-primary)' }}
            >
              <span className="mr-2.5 text-sm font-normal tabular-nums" style={{ color: 'var(--text-muted)' }}>
                8.
              </span>
              Contact &amp; related policies
            </h2>
            <p className="text-[15px] leading-[1.78] sm:text-base" style={{ color: 'var(--text-secondary)' }}>
              For privacy questions or deletion assistance, email{' '}
              <a
                href="mailto:support@axivon.cfd"
                className="underline underline-offset-4 transition-colors hover:text-[var(--accent)]"
                style={{ color: 'var(--text-primary)' }}
              >
                support@axivon.cfd
              </a>{' '}
              or visit our{' '}
              <Link
                to="/contact"
                className="underline underline-offset-4 transition-colors hover:text-[var(--accent)]"
                style={{ color: 'var(--text-primary)' }}
              >
                contact page
              </Link>
              . See also our{' '}
              <Link
                to="/cookie-policy"
                className="underline underline-offset-4 transition-colors hover:text-[var(--accent)]"
                style={{ color: 'var(--text-primary)' }}
              >
                cookie policy
              </Link>
              ,{' '}
              <Link
                to="/terms-of-service"
                className="underline underline-offset-4 transition-colors hover:text-[var(--accent)]"
                style={{ color: 'var(--text-primary)' }}
              >
                terms of service
              </Link>
              , and{' '}
              <Link
                to="/disclaimer"
                className="underline underline-offset-4 transition-colors hover:text-[var(--accent)]"
                style={{ color: 'var(--text-primary)' }}
              >
                risk disclaimer
              </Link>
              .
            </p>
          </section>
        </div>
      </PublicPageShell>
    </PublicLayout>
  );
}
