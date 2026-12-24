import { Check, X } from 'lucide-react';

const FAIL_POINTS = [
  'Copying every trade into a spreadsheet by hand',
  'Re-importing the same MT5 statement twice',
  'Mixing personal, challenge, and funded accounts',
  'Sharing broker logins just to sync trade data',
  'P&L math that breaks across different currencies',
  'Switching to a separate app just to check market charts',
];

const WIN_POINTS = [
  'Free built-in live candlestick charts with indicators & watchlist',
  'One-click MT5 HTML, XML, CSV & screenshot import',
  'Duplicate guard catches overlapping statements',
  'Personal, prop, and funded profiles stay isolated',
  'Zero broker logins: your files, your data',
  'Per-currency P&L, risk, and expectancy analytics',
];

export function LandingComparison() {
  return (
    <section
      id="compare"
      className="landing-screen landing-section"
      style={{ backgroundColor: 'var(--bg-app)' }}
    >
      <div className="landing-container">
        {/* Header */}
        <div className="mx-auto max-w-4xl text-center">
          <h2
            className="text-3xl font-bold tracking-tight sm:text-4xl lg:text-6xl"
            style={{ color: 'var(--text-primary)', textWrap: 'balance' }}
          >
            Most journals fail. AXIVON doesn't.
          </h2>
          <p
            className="mx-auto mt-4 max-w-2xl text-[15px] leading-relaxed sm:mt-5 sm:text-lg"
            style={{ color: 'var(--text-secondary)' }}
          >
            Most trade journals collapse under bad data. AXIVON is built so the data stays verified from the first import.
          </p>
        </div>

        {/* Comparison cards */}
        <div className="relative mx-auto mt-10 grid w-full max-w-[920px] grid-cols-1 gap-0 sm:mt-12 md:grid-cols-2 md:gap-4 lg:mt-14 lg:gap-5">
          {/* Fail card */}
          <div
            className="rounded-2xl border p-5 sm:rounded-3xl sm:p-7 lg:p-8"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border)',
            }}
          >
            <p
              className="text-xs font-medium uppercase tracking-[0.16em] sm:text-sm"
              style={{ color: 'var(--text-muted)' }}
            >
              Without AXIVON
            </p>
            <h3 className="mt-2.5 text-xl font-semibold tracking-tight sm:mt-3 sm:text-2xl lg:text-3xl" style={{ color: 'var(--text-secondary)' }}>
              Journals that fail
            </h3>
            <ul className="mt-5 flex flex-col gap-3.5 sm:mt-7 sm:gap-5">
              {FAIL_POINTS.map((point) => (
                <li key={point} className="flex items-start gap-3 sm:gap-3.5">
                  <span
                    className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full"
                    style={{ backgroundColor: 'var(--loss-bg)', color: 'var(--loss)' }}
                    aria-hidden="true"
                  >
                    <X className="h-3.5 w-3.5" strokeWidth={2.5} />
                  </span>
                  <span className="text-[15px] leading-relaxed sm:text-base lg:text-lg" style={{ color: 'var(--text-muted)' }}>
                    {point}
                  </span>
                </li>
              ))}
            </ul>
          </div>

          {/* Mobile / small-tablet VS divider overlapping the card seam */}
          <div className="relative z-20 -my-2 flex items-center justify-center md:hidden" aria-hidden="true">
            <span
              className="inline-flex h-10 w-10 items-center justify-center rounded-full border text-xs font-bold"
              style={{
                backgroundColor: 'var(--bg-app)',
                borderColor: 'var(--border-strong)',
                color: 'var(--text-primary)',
              }}
            >
              VS
            </span>
          </div>

          {/* Win card */}
          <div
            className="relative overflow-hidden rounded-2xl border p-5 sm:rounded-3xl sm:p-7 lg:p-8"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-strong)',
              backgroundImage:
                'radial-gradient(80% 60% at 50% 0%, rgba(255, 255, 255, 0.06), transparent 70%)',
            }}
          >
            <p
              className="text-xs font-medium uppercase tracking-[0.16em] sm:text-sm"
              style={{ color: 'var(--accent)' }}
            >
              With AXIVON
            </p>
            <h3 className="mt-2.5 text-xl font-semibold tracking-tight sm:mt-3 sm:text-2xl lg:text-3xl" style={{ color: 'var(--text-primary)' }}>
              Journals that win
            </h3>
            <ul className="mt-5 flex flex-col gap-3.5 sm:mt-7 sm:gap-5">
              {WIN_POINTS.map((point) => (
                <li key={point} className="flex items-start gap-3 sm:gap-3.5">
                  <span
                    className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full"
                    style={{ backgroundColor: 'var(--profit-bg)', color: 'var(--profit)' }}
                    aria-hidden="true"
                  >
                    <Check className="h-3.5 w-3.5" strokeWidth={2.5} />
                  </span>
                  <span className="text-[15px] font-medium leading-relaxed sm:text-base lg:text-lg" style={{ color: 'var(--text-primary)' }}>
                    {point}
                  </span>
                </li>
              ))}
            </ul>
          </div>

          {/* Tablet / desktop VS badge */}
          <div
            aria-hidden="true"
            className="absolute left-1/2 top-1/2 hidden h-11 w-11 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border text-xs font-bold md:flex lg:h-14 lg:w-14 lg:text-sm"
            style={{
              backgroundColor: 'var(--bg-app)',
              borderColor: 'var(--border-strong)',
              color: 'var(--text-primary)',
            }}
          >
            VS
          </div>
        </div>
      </div>
    </section>
  );
}
