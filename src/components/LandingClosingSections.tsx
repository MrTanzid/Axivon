import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useApp } from '../data/AppContext';

const FAQS = [
  {
    q: 'What is AXIVON?',
    a: 'AXIVON is a multi-account trade journal and MetaTrader 5 statement analyzer. It keeps personal, challenge, and funded accounts isolated while giving you consistent analytics across every profile.',
  },
  {
    q: 'Does AXIVON ask for MT5 investor or master passwords?',
    a: 'No. AXIVON never connects to live broker terminals. You upload an MT5 HTML, Open XML, or CSV report, or an MT5 mobile screenshot, into a staged preview.',
  },
  {
    q: 'Can I import trades from MT5 Mobile if my app has no export button?',
    a: 'Yes. Upload 1 to 5 MT5 mobile history screenshots using Screenshot (AI) mode on Pro. AXIVON extracts trade details, checks for duplicates against existing and overlapping rows, and discards the screenshot automatically.',
  },
  {
    q: 'How are multiple currencies handled in All Accounts?',
    a: 'Financial metrics like Net P&L and realized balance are grouped strictly by currency (such as USD, EUR, and GBP) so different currencies are never added together.',
  },
  {
    q: 'What happens if I re-upload an overlapping MT5 statement or screenshot?',
    a: 'AXIVON checks external deal IDs, trade fingerprints, and close-time price matches inside the selected account profile, flags duplicates in preview, and imports only original trades.',
  },
  {
    q: 'Is charting really free in AXIVON?',
    a: 'Yes. Live market charts powered by TradingView Lightweight Charts (Apache-2.0) are built directly into AXIVON and are free on every plan, including Free. Open Live Charts from the sidebar for real-time candlesticks, multiple timeframes, EMA/SMA/Bollinger Bands indicators, volume, and a watchlist without leaving the app.',
  },
  {
    q: 'Is AXIVON free to use, and what does Pro include?',
    a: 'Yes. AXIVON Free is $0 forever and includes live market charts, 1 active account profile, MT5 HTML/XML/CSV imports, duplicate protection, manual logging, and the daily journal. Pro ($6.65/month or $66.50/year) unlocks unlimited accounts, prop-firm targets, MT5 mobile screenshot AI import, AI market bias analysis, 8-dimensional analytics, strategies, custom tags, attachments, and unlimited exports.',
  },
  {
    q: 'What markets and prop firms does AXIVON work with?',
    a: 'AXIVON supports forex, gold (XAUUSD), indices, crypto, and CFD traders using MetaTrader 5 exports or manual logging. Because imports are file- and screenshot-based with zero broker logins, it works alongside personal brokers and prop firms including FTMO, The5ers, FundedNext, IC Markets, Topstep, and Pepperstone.',
  },
];

export function LandingClosingSections() {
  const { user } = useApp();
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  return (
    <>
      <section
        id="faq"
        className="landing-screen landing-section"
        style={{ backgroundColor: 'var(--bg-app)' }}
      >
        <div className="landing-container grid items-start gap-8 sm:gap-10 lg:grid-cols-12 lg:gap-16">
          <div className="lg:sticky lg:top-28 lg:col-span-5">
            <p
              className="text-xs font-medium uppercase tracking-[0.16em]"
              style={{ color: 'var(--text-muted)' }}
            >
              FAQs
            </p>
            <h2
              className="mt-4 max-w-md text-3xl font-normal leading-[1.08] tracking-tight sm:mt-5 sm:text-4xl lg:text-[3.5rem] xl:text-[3.85rem]"
              style={{ color: 'var(--text-primary)', textWrap: 'balance' }}
            >
              If some things wouldn&rsquo;t be clear, some answers
            </h2>
            <div className="mt-8 sm:mt-10 lg:mt-14">
              <p className="text-base font-medium" style={{ color: 'var(--text-primary)' }}>
                Still need help?
              </p>
              <p className="mt-1 text-sm sm:text-base" style={{ color: 'var(--text-secondary)' }}>
                Reach out directly or browse all questions.
              </p>
              <div className="mt-5 flex flex-wrap items-center gap-4 sm:mt-6">
                <Link
                  to="/contact"
                  className="btn-press inline-flex min-h-[48px] items-center justify-center rounded-full px-7 text-sm font-semibold no-underline"
                  style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
                >
                  Contact support
                </Link>
              </div>
            </div>
          </div>

          <div
            className="divide-y border-t border-b lg:col-span-7"
            style={{ borderColor: 'var(--border)' }}
          >
            {FAQS.map((item, idx) => {
              const isOpen = openFaq === idx;
              const numLabel = String(idx + 1).padStart(2, '0');
              return (
                <div key={item.q} style={{ borderColor: 'var(--border)' }}>
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="whitespace-normal group flex min-h-[56px] w-full items-start gap-3.5 py-5 text-left transition-colors sm:gap-6 sm:py-7 lg:gap-10 lg:py-8"
                  >
                    <span
                      className="mt-1 shrink-0 font-mono text-xs tabular-nums transition-colors sm:text-sm"
                      style={{ color: isOpen ? 'var(--accent)' : 'var(--text-muted)' }}
                    >
                      {numLabel}
                    </span>

                    <div className="min-w-0 flex-1">
                      <span
                        className="block text-base font-medium transition-colors sm:text-lg lg:text-xl"
                        style={{ color: 'var(--text-primary)' }}
                      >
                        {item.q}
                      </span>
                      <div
                        className="motion-accordion"
                        data-open={isOpen ? 'true' : 'false'}
                        aria-hidden={!isOpen}
                      >
                        <p
                          className="pt-3.5 text-sm leading-relaxed sm:text-base"
                          style={{ color: 'var(--text-secondary)' }}
                        >
                          {item.a}
                        </p>
                      </div>
                    </div>

                    <span
                      className="mt-2 h-3 w-3 shrink-0 rounded-full transition-all duration-150"
                      style={
                        isOpen
                          ? { backgroundColor: 'var(--accent)' }
                          : { border: '1px solid var(--border-strong)', backgroundColor: 'transparent' }
                      }
                      aria-hidden="true"
                    />
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      <section
        id="get-started"
        className="landing-screen relative flex min-h-[420px] items-center overflow-hidden sm:min-h-[500px] lg:min-h-[600px]"
        style={{ backgroundColor: '#060608' }}
      >
        <img
          src="/images/cta-monolith-dark.jpg"
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover object-right select-none"
        />
        {/* Extra scrim on mobile/tablet so text stays high-contrast over the monolith image */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-black/60 md:bg-black/35 lg:bg-transparent"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'linear-gradient(90deg, #060608 0%, rgba(6, 6, 8, 0.8) 40%, rgba(6, 6, 8, 0) 74%), linear-gradient(180deg, #060608 0%, rgba(6, 6, 8, 0) 14%, rgba(6, 6, 8, 0) 86%, #060608 100%)',
          }}
        />

        <div className="landing-container landing-section relative z-10">
          <div className="max-w-xl">
            <h2
              className="text-[2.15rem] font-normal leading-[1.1] tracking-[-0.025em] text-white sm:text-[2.75rem] lg:text-[3.2rem]"
              style={{ textWrap: 'balance' }}
            >
              Ready to start journaling?
            </h2>

            <div className="mt-6 flex flex-row flex-wrap items-center justify-start gap-2.5 sm:mt-7 sm:gap-3">
              <Link
                to={user ? '/app/dashboard' : '/sign-up'}
                className="btn-press inline-flex min-h-[40px] items-center justify-center rounded-[2px] bg-[var(--accent)] px-4 text-[13px] font-medium whitespace-nowrap text-white no-underline transition-colors hover:bg-[var(--accent-hover)] sm:min-h-[44px] sm:px-5 sm:text-sm"
              >
                {user ? 'Open dashboard' : 'Start free'}
              </Link>
              <Link
                to="/about"
                className="btn-press inline-flex min-h-[40px] items-center justify-center rounded-[2px] border border-[#f5f0e1]/25 bg-white/[0.04] px-4 text-[13px] font-medium whitespace-nowrap text-white no-underline transition-colors hover:border-[var(--accent)] hover:bg-[var(--accent-soft)] sm:min-h-[44px] sm:px-5 sm:text-sm"
              >
                Read Methodology
              </Link>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
