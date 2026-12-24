import { Link } from 'react-router-dom';
import { ChevronDown } from 'lucide-react';
import { useApp } from '../data/AppContext';
import { PublicLayout } from '../components/PublicLayout';
import { SeoHead } from '../components/SeoHead';
import { LandingBentoAndSteps } from '../components/LandingBentoAndSteps';
import { LandingComparison } from '../components/LandingComparison';
import { LandingTrustReviews } from '../components/LandingTrustReviews';
import { LandingClosingSections } from '../components/LandingClosingSections';
import { LandingPricingSection } from '../components/LandingPricingSection';
import { LandingSectionPager } from '../components/LandingSectionPager';

export function LandingPage() {
  const { user } = useApp();

  return (
    <PublicLayout overlayHeader>
      <SeoHead
        title="AXIVON | Free Multi-Account Trade Journal, MT5 Analytics & Charts"
        description="AXIVON is the free multi-account trade journal and MT5 analytics platform for forex, gold (XAUUSD), and prop firm traders. Import MT5 HTML, XML, CSV or mobile screenshots — plus free Chart x Pravex charts."
        path="/"
        keywords={[
          'AXIVON',
          'AXIVON trade journal',
          'free trading journal',
          'best free trade journal 2027',
          'MT5 trade journal',
          'MetaTrader 5 analytics',
          'multi-account trading journal',
          'prop firm trading journal',
          'funded account trading journal',
          'forex trading journal',
          'XAUUSD gold trading journal',
          'Chart x Pravex',
          'zero broker passwords',
        ]}
      />

      <main>
        <section
          id="hero"
          className="relative flex h-screen w-full flex-col overflow-hidden [@supports(height:100svh)]:h-svh"
          style={{ backgroundColor: '#060608', color: '#ffffff' }}
        >
          {/* Subtle top crown vignette */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-0"
            style={{
              backgroundImage:
                'radial-gradient(ellipse 64% 40% at 50% 0%, rgba(255, 255, 255, 0.045) 0%, transparent 72%)',
            }}
          />

          {/* Centered copy — sits below navbar with clean breathing room */}
          <div className="relative z-10 mx-auto w-full max-w-4xl shrink-0 px-5 pt-[clamp(5.5rem,15svh,9.5rem)] pb-5 text-center sm:px-10 sm:pb-6 lg:landscape:pt-[clamp(5.25rem,12.5vh,8.75rem)] lg:landscape:pb-3">
            <h1 className="mx-auto mb-3.5 text-[clamp(1.75rem,min(8.4vw,8.6vh),4.85rem)] font-bold leading-[1.05] tracking-[-0.035em] text-white sm:mb-4 sm:leading-[1.03]">
              AXIVON Trade Journal
              <br />
              Verified Trade Data. Built for Traders.
            </h1>

            <p
              className="mx-auto mb-6 max-w-[20rem] text-[clamp(0.8125rem,min(3.8vw,2.1vh),1.125rem)] leading-[1.65] sm:mb-7 sm:max-w-xl"
              style={{ color: 'rgba(255, 255, 255, 0.72)' }}
            >
              <span className="block">Free market charts. No broker logins.</span>
              <span className="block">No spreadsheets. Just verified data.</span>
            </p>

            <div className="mx-auto grid w-full max-w-[360px] grid-cols-2 items-center gap-3 sm:max-w-[388px] sm:gap-4">
              <Link
                to={user ? '/app/dashboard' : '/sign-up'}
                className="btn-press inline-flex min-h-[46px] w-full items-center justify-center rounded-full bg-[var(--accent)] px-3 py-2.5 text-[14px] font-semibold whitespace-nowrap text-white no-underline transition-colors duration-200 hover:bg-[var(--accent-hover)] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--highlight)] sm:min-h-[48px] sm:px-6 sm:py-3 sm:text-[15px]"
              >
                {user ? 'Open dashboard' : 'Start free'}
              </Link>

              <a
                href="#how-it-works"
                className="btn-press inline-flex min-h-[46px] w-full items-center justify-center rounded-full border border-white/20 bg-transparent px-3 py-2.5 text-[14px] font-semibold whitespace-nowrap text-white no-underline transition-[background-color,border-color,color] duration-200 hover:border-emerald-400/55 hover:bg-emerald-500/12 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--highlight)] sm:min-h-[48px] sm:px-6 sm:py-3 sm:text-[15px]"
              >
                How it works
              </a>
            </div>
          </div>

          {/* Full-width, full-remaining-height mascot stage:
              - Mobile & portrait tablet: fills 100% width and height down to bottom edge (zero empty gap)
              - Desktop landscape: shows both full statues anchored cleanly to bottom edge */}
          <div className="pointer-events-none relative z-[1] flex min-h-0 w-full flex-1 items-end justify-center overflow-hidden">
            {/* Dual-lit ambient backlight hugs the bull (emerald left) and bear (amber right) */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 z-0"
              style={{
                backgroundImage: [
                  'radial-gradient(ellipse 52% 84% at 22% 72%, rgba(16, 185, 129, 0.30) 0%, rgba(5, 150, 105, 0.10) 46%, transparent 78%)',
                  'radial-gradient(ellipse 50% 78% at 78% 72%, rgba(217, 119, 6, 0.22) 0%, rgba(180, 83, 9, 0.06) 46%, transparent 78%)',
                ].join(', '),
              }}
            />

            <img
              src="/images/axivon-hero-bull-bear.webp"
              srcSet="/images/axivon-hero-bull-bear-sm.webp 960w, /images/axivon-hero-bull-bear.webp 1920w"
              sizes="(max-width: 1023px) 220vw, min(100vw, 1440px)"
              alt="AXIVON trade journal hero artwork featuring an emerald glass bull and amber glass bear facing off"
              width={1920}
              height={960}
              fetchPriority="high"
              decoding="async"
              className="relative z-[1] h-full w-full select-none object-cover object-[47%_0%] lg:landscape:max-w-[1440px] lg:landscape:object-contain lg:landscape:object-bottom"
              style={{
                maskImage: 'linear-gradient(to bottom, #000000 0%, #000000 84%, transparent 100%)',
                WebkitMaskImage: 'linear-gradient(to bottom, #000000 0%, #000000 84%, transparent 100%)',
              }}
            />
          </div>

          {/* Seamless bottom edge blend into --bg-app */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 z-[2] h-16 sm:h-24"
            style={{
              background: 'linear-gradient(to top, var(--bg-app) 0%, rgba(6, 6, 8, 0) 100%)',
            }}
          />

          {/* Minimal scroll cue */}
          <a
            href="#how-it-works"
            aria-label="Scroll to features"
            className="group absolute bottom-2.5 left-1/2 z-10 inline-flex h-11 w-11 -translate-x-1/2 items-center justify-center rounded-full transition-colors duration-200 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white/60 sm:bottom-4"
            style={{ color: 'rgba(255, 255, 255, 0.72)' }}
          >
            <ChevronDown className="motion-scroll-cue h-5 w-5" aria-hidden="true" />
          </a>
        </section>

        <LandingBentoAndSteps />
        <LandingComparison />
        <LandingTrustReviews />
        <LandingPricingSection />
        <LandingClosingSections />
      </main>

      <LandingSectionPager />
    </PublicLayout>
  );
}