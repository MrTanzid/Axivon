import { Link } from 'react-router-dom';
import { PublicLayout } from '../components/PublicLayout';
import { SeoHead } from '../components/SeoHead';
import { PublicPageShell } from '../components/PublicPageShell';
import { TocItem } from '../components/TableOfContents';

const DISCLOSURES = [
  {
    id: 'recordkeeping-only',
    title: 'Recordkeeping, analytics & charting utility only',
    body: 'AXIVON is a trade journaling, MetaTrader 5 statement parsing, performance recordkeeping, and free live charting application. Nothing displayed in AXIVON — including live market charts, indicators, economic calendar, or AI-generated analysis — constitutes financial, investment, tax, or trading advice, nor a solicitation to buy or sell any currency pair, commodity, index, or derivative.',
  },
  {
    id: 'leveraged-risk',
    title: 'High risk of leveraged markets',
    body: 'Trading foreign exchange (FX), gold, CFDs, futures, and other leveraged instruments carries substantial risk of capital loss and is not suitable for every investor. Historical metrics such as win rate, profit factor, expectancy, and R-multiples reflect past closed trades only and never guarantee future performance.',
  },
  {
    id: 'third-party-market-data',
    title: 'Third-party market data & charting accuracy',
    body: 'Market charts, price quotes, technical indicators, and economic calendar events in the Live Charts section are supplied by public third-party sources (such as the Hyperliquid public API and TradingView economic calendar) and may be delayed, incomplete, or inaccurate. AXIVON does not guarantee the timeliness or accuracy of any market data and is not responsible for trading decisions made using chart information. Always verify prices and orders in your broker terminal before executing trades.',
  },
  {
    id: 'ai-analysis',
    title: 'AI screenshot extraction & market analysis notice',
    body: 'Screenshot (AI) import and AI market analysis are assistive features powered by third-party vision and language models. Extracted trade fields and generated market commentary may contain errors or omissions. You are responsible for reviewing every staged import preview and treating AI output as informational only, never as a recommendation or verified fact.',
  },
  {
    id: 'drawdown-methodology',
    title: 'Realized drawdown methodology notice',
    body: 'Realized Drawdown in AXIVON is calculated strictly from peak-to-trough declines along your closed realized balance curve (including deposits/withdrawals/fees as configured per account). It does not track tick-by-tick intraday floating unrealized equity or margin calls inside MetaTrader.',
  },
  {
    id: 'prop-firm-rules',
    title: 'Prop firm & broker rule reconciliation',
    body: 'Evaluation firms and brokers enforce distinct rules around daily drawdown, equity-based limits, news events, and swap timing. Always verify compliance directly in your broker terminal or prop firm dashboard rather than relying solely on historical journal summaries.',
  },
];

const TOC: TocItem[] = [
  ...DISCLOSURES.map((d) => ({ id: d.id, label: d.title })),
  { id: 'related-terms', label: 'Related terms & contact' },
];

export function DisclaimerPage() {
  return (
    <PublicLayout>
      <SeoHead
        title="Risk Disclaimer | AXIVON Trading Analytics Software"
        description="Important financial and trading risk disclaimer: AXIVON provides historical trade journaling, MT5 statement analytics, and free embedded charts for informational use only, not investment advice."
        path="/disclaimer"
      />
      <PublicPageShell
        title="Risk disclaimer"
        summary="Important disclosures regarding trading risk, non-advisory software status, third-party market data, and how AXIVON calculates realized performance metrics."
        meta={[
          { label: 'Effective date', value: 'December 24, 2026' },
          { label: 'Software type', value: 'Recordkeeping & charts only' },
        ]}
        tocItems={TOC}
      >
        {/* Quiet editorial lead notice */}
        <p
          className="border-l-2 py-0.5 pl-4 text-[15px] leading-relaxed sm:text-base"
          style={{ borderColor: 'var(--text-primary)', color: 'var(--text-primary)' }}
        >
          AXIVON does not provide brokerage services, live market execution, or regulated financial advice. Use all statistics, charts, and AI analysis solely for historical self-review.
        </p>

        <div className="divide-y" style={{ borderColor: 'var(--border)' }}>
          {DISCLOSURES.map((item, idx) => (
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

          <section id="related-terms" className="scroll-mt-24 space-y-3 pt-8">
            <h2
              className="text-lg font-semibold tracking-[-0.015em] sm:text-xl"
              style={{ color: 'var(--text-primary)' }}
            >
              <span className="mr-2.5 text-sm font-normal tabular-nums" style={{ color: 'var(--text-muted)' }}>
                7.
              </span>
              Related terms &amp; contact
            </h2>
            <p className="text-[15px] leading-[1.78] sm:text-base" style={{ color: 'var(--text-secondary)' }}>
              Review our{' '}
              <Link
                to="/terms-of-service"
                className="underline underline-offset-4 transition-colors hover:text-[var(--accent)]"
                style={{ color: 'var(--text-primary)' }}
              >
                terms of service
              </Link>
              ,{' '}
              <Link
                to="/privacy-policy"
                className="underline underline-offset-4 transition-colors hover:text-[var(--accent)]"
                style={{ color: 'var(--text-primary)' }}
              >
                privacy policy
              </Link>
              , and{' '}
              <Link
                to="/cookie-policy"
                className="underline underline-offset-4 transition-colors hover:text-[var(--accent)]"
                style={{ color: 'var(--text-primary)' }}
              >
                cookie policy
              </Link>
              , or contact{' '}
              <a
                href="mailto:support@axivon.cfd"
                className="underline underline-offset-4 transition-colors hover:text-[var(--accent)]"
                style={{ color: 'var(--text-primary)' }}
              >
                support@axivon.cfd
              </a>{' '}
              for clarification on metric calculations or disclosures.
            </p>
          </section>
        </div>
      </PublicPageShell>
    </PublicLayout>
  );
}
