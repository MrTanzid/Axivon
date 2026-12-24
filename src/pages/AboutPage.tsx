import { Link } from 'react-router-dom';
import { PublicLayout } from '../components/PublicLayout';
import { SeoHead } from '../components/SeoHead';
import { PublicPageShell } from '../components/PublicPageShell';
import { InteractiveTable, InteractiveTableColumn } from '../components/InteractiveTable';
import { TocItem } from '../components/TableOfContents';

const PILLARS = [
  {
    id: 'account-isolation',
    title: 'Strict account profile isolation',
    body: 'Every manual entry, MT5 deal import, deposit/withdrawal transaction, strategy tag, and chart screenshot belongs strictly to one account profile. In combined All Accounts views, monetary metrics are grouped by currency so USD, EUR, and GBP balances are never added together.',
  },
  {
    id: 'mt5-pipeline',
    title: 'Read-only MT5 HTML, CSV & mobile screenshot pipeline',
    body: 'AXIVON never connects to live MetaTrader terminals and never requests investor or master passwords. Upload an MT5 HTML/XML/CSV statement, or scan MT5 mobile history screenshots with AI (automatically discarded after extraction), review duplicates in staging, and commit only original trades.',
  },
  {
    id: 'reconcilable-metrics',
    title: 'Transparent, reconcilable metrics',
    body: 'Net P&L always equals gross profit plus signed commission, swap, and fees. Win rate reports wins divided by decisive trades while showing breakevens separately, and Realized Drawdown measures peak-to-trough declines directly along your closed realized balance curve.',
  },
];

interface MetricRuleRow extends Record<string, unknown> {
  name: string;
  category: string;
  formula: string;
  scope: string;
}

const METRIC_RULES: MetricRuleRow[] = [
  { name: 'Net P&L', category: 'Accounting', formula: 'Gross Profit + Commission + Swap + Fee', scope: 'Per trade & ledger' },
  { name: 'Partial Exits', category: 'MT5 Import', formula: 'Grouped by MT5 Position ID with weighted entry/exit prices', scope: 'HTML & Open XML' },
  { name: 'Duplicate Protection', category: 'MT5 Import', formula: 'Matches external deal IDs & trade fingerprints per account', scope: 'Staging preview' },
  { name: 'Trading Calendar', category: 'Timezone', formula: 'Close timestamps bucketed in each account timezone', scope: 'Per account profile' },
  { name: 'Realized Drawdown', category: 'Risk', formula: 'Peak-to-trough decline along closed realized balance curve', scope: 'Single account view' },
  { name: 'Multi-Currency Totals', category: 'Accounting', formula: 'Aggregated strictly by USD, EUR, GBP currency bucket', scope: 'All Accounts view' },
];

const METRIC_COLUMNS: InteractiveTableColumn<MetricRuleRow>[] = [
  { key: 'name', label: 'Rule' },
  { key: 'category', label: 'Category', tone: 'signal' },
  { key: 'formula', label: 'Calculation / behavior' },
  { key: 'scope', label: 'Applied scope' },
];

const ABOUT_TOC: TocItem[] = [
  { id: 'account-isolation', label: 'Account isolation' },
  { id: 'mt5-pipeline', label: 'MT5 import pipeline' },
  { id: 'reconcilable-metrics', label: 'Reconcilable metrics' },
  { id: 'accounting-rules', label: 'Methodology & rules' },
];

export function AboutPage() {
  return (
    <PublicLayout>
      <SeoHead
        title="About AXIVON | MT5 Trade Journal & Analytics Methodology"
        description="Learn how AXIVON isolates prop and personal accounts, normalizes MT5 HTML, XML, CSV, and mobile screenshot imports, and computes currency-safe trading metrics."
        path="/about"
        pageType="AboutPage"
      />
      <PublicPageShell
        title="About AXIVON"
        shareTitle="About AXIVON | MT5 Trade Journal & Analytics Methodology"
        summary="A local-first trade journal and MetaTrader 5 statement analyzer built for disciplined traders managing personal, challenge, and funded accounts without spreadsheet errors."
        meta={[
          { label: 'Domain', value: 'axivon.cfd' },
          { label: 'Architecture', value: 'Read-only MT5 imports' },
          { label: 'Tiers', value: 'Free local journal' },
        ]}
        tocItems={ABOUT_TOC}
        wide
      >
        <div className="divide-y" style={{ borderColor: 'var(--border)' }}>
          {PILLARS.map((item, idx) => (
            <section
              key={item.id}
              id={item.id}
              className={`scroll-mt-24 space-y-3 ${idx === 0 ? 'pb-9' : 'py-9'}`}
            >
              <h2
                className="text-xl font-semibold tracking-[-0.02em] sm:text-2xl"
                style={{ color: 'var(--text-primary)' }}
              >
                <span className="mr-2.5 text-sm font-normal tabular-nums" style={{ color: 'var(--text-muted)' }}>
                  {idx + 1}.
                </span>
                {item.title}
              </h2>
              <p className="max-w-[66ch] text-[15px] leading-[1.78] sm:text-base" style={{ color: 'var(--text-secondary)' }}>
                {item.body}
              </p>
            </section>
          ))}

          <section id="accounting-rules" className="scroll-mt-24 space-y-7 pt-9">
            <InteractiveTable
              title="Methodology & accounting rules"
              description="Every dashboard card, analytics table, calendar cell, and CSV export reads from the same shared domain calculations."
              columns={METRIC_COLUMNS}
              rows={METRIC_RULES}
              rowKey={(row) => row.name}
              filterKey="category"
              searchPlaceholder="Filter rules..."
            />

            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm" style={{ color: 'var(--text-secondary)' }}>
              <span>Export anytime to CSV or full JSON backup.</span>
              <Link
                to="/disclaimer"
                className="underline underline-offset-4 transition-colors hover:text-[var(--accent)]"
                style={{ color: 'var(--text-primary)' }}
              >
                Risk disclaimer
              </Link>
              <Link
                to="/blog/best-free-trading-journal-apps-for-day-traders-in-2026"
                className="underline underline-offset-4 transition-colors hover:text-[var(--accent)]"
                style={{ color: 'var(--text-primary)' }}
              >
                Compare journal tools
              </Link>
            </div>
          </section>
        </div>
      </PublicPageShell>
    </PublicLayout>
  );
}
