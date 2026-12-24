import { Link } from 'react-router-dom';
import { PublicLayout } from '../components/PublicLayout';
import { SeoHead } from '../components/SeoHead';
import { PublicPageShell } from '../components/PublicPageShell';
import { TocItem } from '../components/TableOfContents';

const STORAGE_ITEMS = [
  {
    name: 'Authentication session',
    category: 'Essential',
    purpose: 'Keeps your workspace signed in through Supabase Auth and scopes synced data strictly to your user ID.',
  },
  {
    name: 'Active account scope',
    category: 'Essential',
    purpose: 'Remembers whether you are viewing a specific account profile or All Accounts.',
  },
  {
    name: 'Display preferences',
    category: 'Essential',
    purpose: 'Stores your selected theme (dark, light, system), date format, number locale, and sidebar collapsed state.',
  },
  {
    name: 'Local journal records',
    category: 'User data',
    purpose: 'Caches your accounts, trades, executions, strategies, tags, and journal entries in your browser for fast loading and offline resilience.',
  },
  {
    name: 'Chart x Pravex preferences',
    category: 'Functional',
    purpose: 'Embedded charting may store your symbol, timeframe, drawings, indicator layout, and chart display preferences in browser storage so the chart reopens as you left it.',
  },
];

const TOC: TocItem[] = [
  { id: 'essential-storage', label: 'Essential browser storage & chart preferences' },
  { id: 'analytics', label: 'Aggregate analytics & same-origin chart proxy' },
  { id: 'no-ad-cookies', label: 'No third-party advertising cookies' },
  { id: 'clearing-storage', label: 'Clearing storage safely' },
];

export function CookiePolicyPage() {
  return (
    <PublicLayout>
      <SeoHead
        title="Cookie Policy | AXIVON Storage & Session Privacy"
        description="Learn how AXIVON uses essential browser storage for authentication, workspace preferences, and embedded Chart x Pravex settings without third-party ad trackers."
        path="/cookie-policy"
      />
      <PublicPageShell
        title="Cookie policy"
        summary="Transparency on how AXIVON uses essential browser storage for workspace sessions, display settings, and embedded Chart x Pravex preferences, with zero third-party ad tracking."
        meta={[
          { label: 'Effective date', value: 'December 24, 2026' },
          { label: 'Ad tracking', value: 'None' },
        ]}
        tocItems={TOC}
      >
        <div className="divide-y" style={{ borderColor: 'var(--border)' }}>
          <section id="essential-storage" className="scroll-mt-24 space-y-5 pb-8">
            <div className="space-y-3">
              <h2
                className="text-lg font-semibold tracking-[-0.015em] sm:text-xl"
                style={{ color: 'var(--text-primary)' }}
              >
                <span className="mr-2.5 text-sm font-normal tabular-nums" style={{ color: 'var(--text-muted)' }}>
                  1.
                </span>
                Essential browser storage &amp; chart preferences
              </h2>
              <p className="text-[15px] leading-[1.78] sm:text-base" style={{ color: 'var(--text-secondary)' }}>
                AXIVON uses browser storage (<code className="text-sm">localStorage</code>, session keys, and Supabase
                Auth session tokens) strictly to operate your trading journal workspace, remember display settings, and
                isolate records per user. Embedded Chart x Pravex charts may also keep your chart layout in browser
                storage. We do not use advertising or cross-site tracking cookies.
              </p>
            </div>

            {/* Open hairline table — zero box wrapper, zero pill clutter */}
            <div className="overflow-x-auto">
              <table className="w-full min-w-[460px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b" style={{ borderColor: 'var(--border)' }}>
                    <th className="py-3 pr-5 pl-0 text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
                      Storage item
                    </th>
                    <th className="px-4 py-3 text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
                      Type
                    </th>
                    <th className="py-3 pr-0 pl-4 text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
                      Purpose
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y" style={{ borderColor: 'var(--border)' }}>
                  {STORAGE_ITEMS.map((item) => (
                    <tr key={item.name}>
                      <td className="whitespace-nowrap py-3.5 pr-5 pl-0 font-medium" style={{ color: 'var(--text-primary)' }}>
                        {item.name}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-xs" style={{ color: 'var(--text-muted)' }}>
                        {item.category}
                      </td>
                      <td className="py-3.5 pr-0 pl-4 leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                        {item.purpose}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section id="analytics" className="scroll-mt-24 space-y-3 py-8">
            <h2
              className="text-lg font-semibold tracking-[-0.015em] sm:text-xl"
              style={{ color: 'var(--text-primary)' }}
            >
              <span className="mr-2.5 text-sm font-normal tabular-nums" style={{ color: 'var(--text-muted)' }}>
                2.
              </span>
              Aggregate analytics &amp; same-origin chart proxy
            </h2>
            <p className="text-[15px] leading-[1.78] sm:text-base" style={{ color: 'var(--text-secondary)' }}>
              AXIVON loads Google Tag Manager to measure aggregate page usage and improve the product, and Google Fonts
              to render typography. These services may receive standard technical request data such as your IP address
              and user agent. When you open Chart x Pravex, chart pages, assets, market-data requests, and chart
              telemetry pass through a same-origin reverse proxy to pravex.app; your AXIVON trade ledger is never sent
              to the charting provider.
            </p>
          </section>

          <section id="no-ad-cookies" className="scroll-mt-24 space-y-3 py-8">
            <h2
              className="text-lg font-semibold tracking-[-0.015em] sm:text-xl"
              style={{ color: 'var(--text-primary)' }}
            >
              <span className="mr-2.5 text-sm font-normal tabular-nums" style={{ color: 'var(--text-muted)' }}>
                3.
              </span>
              No third-party advertising cookies
            </h2>
            <p className="text-[15px] leading-[1.78] sm:text-base" style={{ color: 'var(--text-secondary)' }}>
              AXIVON does not load third-party ad networks, cross-site retargeting cookies, or behavioral profiling pixels.
            </p>
          </section>

          <section id="clearing-storage" className="scroll-mt-24 space-y-3 pt-8">
            <h2
              className="text-lg font-semibold tracking-[-0.015em] sm:text-xl"
              style={{ color: 'var(--text-primary)' }}
            >
              <span className="mr-2.5 text-sm font-normal tabular-nums" style={{ color: 'var(--text-muted)' }}>
                4.
              </span>
              Clearing storage safely
            </h2>
            <p className="text-[15px] leading-[1.78] sm:text-base" style={{ color: 'var(--text-secondary)' }}>
              You can clear site storage in your browser settings at any time. Clearing storage signs you out and resets
              cached local records and Chart x Pravex layout preferences, so always download a JSON backup from Settings
              first if you wish to keep your history. See our{' '}
              <Link
                to="/privacy-policy"
                className="underline underline-offset-4 transition-colors hover:text-[var(--accent)]"
                style={{ color: 'var(--text-primary)' }}
              >
                privacy policy
              </Link>{' '}
              for full details.
            </p>
          </section>
        </div>
      </PublicPageShell>
    </PublicLayout>
  );
}
