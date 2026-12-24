import { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Star } from 'lucide-react';

interface TrustReview {
  id: string;
  quote: string;
  author: string;
  avatarUrl: string;
  role: string;
  firm: string;
}

const REVIEWS: TrustReview[] = [
  {
    id: 'r1',
    quote:
      'Used to dump my prop evals and personal trades into the same spreadsheet and could never tell what was actually working. Keeping separate profiles finally cleared that up.',
    author: 'Tariq Mansoor',
    avatarUrl: '/images/avatars/tariq.jpg?v=2',
    role: '$100K Challenge Trader',
    firm: 'FTMO',
  },
  {
    id: 'r2',
    quote:
      'Uploaded the same week of MT5 history twice by mistake and it caught the duplicate deals before saving anything. Saved me an hour of manual cleanup every single weekend.',
    author: 'Nadia Kowalski',
    avatarUrl: '/images/avatars/nadia.jpg?v=2',
    role: '€50K Funded Account',
    firm: 'The5ers',
  },
  {
    id: 'r3',
    quote:
      'I run a USD funded account alongside a GBP personal one. Most journals just smash the totals together, so it is nice seeing each currency isolated properly.',
    author: 'Daniel Reid',
    avatarUrl: '/images/avatars/daniel.jpg?v=2',
    role: 'Multi-Currency Trader',
    firm: 'FundedNext',
  },
  {
    id: 'r4',
    quote:
      'I scale out of gold in two or three pieces almost every session. Having partial closes roll back into one trade makes weekend reviews so much cleaner.',
    author: 'Kenji Sato',
    avatarUrl: '/images/avatars/kenji.jpg?v=2',
    role: 'XAUUSD & FX Trader',
    firm: 'IC Markets',
  },
  {
    id: 'r5',
    quote:
      'The calendar matching my account timezone is huge. Late New York closes used to bleed into the next morning everywhere else and throw off my daily win rate.',
    author: 'Elena Vance',
    avatarUrl: '/images/avatars/elena.jpg?v=2',
    role: 'Intraday Index Trader',
    firm: 'Topstep',
  },
  {
    id: 'r6',
    quote:
      'Main reason I switched was zero broker logins. Drop in the HTML statement from MT5, tag my setups, and export a JSON backup whenever I want.',
    author: 'Marcus Webb',
    avatarUrl: '/images/avatars/marcus.jpg?v=2',
    role: '$200K Funded Trader',
    firm: 'Pepperstone',
  },
];

function FirmMark({ firm }: { firm: string }) {
  return (
    <div
      className="flex shrink-0 items-center gap-1.5 select-none"
      style={{ color: 'var(--text-secondary)' }}
      aria-label={firm}
    >
      <svg
        width="14"
        height="14"
        viewBox="0 0 16 16"
        fill="none"
        aria-hidden="true"
        className="opacity-85"
      >
        <path
          d="M8 1.5L13.5 4.75V11.25L8 14.5L2.5 11.25V4.75L8 1.5Z"
          stroke="currentColor"
          strokeWidth="1.4"
        />
        <circle cx="8" cy="8" r="2" fill="currentColor" />
      </svg>
      <span className="text-xs font-semibold tracking-tight opacity-90">{firm}</span>
    </div>
  );
}

function TrustBadges() {
  return (
    <div className="flex shrink-0 flex-col items-start gap-2.5 sm:items-end">
      <div className="flex items-center gap-3">
        {/* Shield badge */}
        <div
          className="relative flex h-[58px] w-[52px] flex-col items-center justify-center rounded-t-md px-1 pt-1.5 pb-3"
          style={{
            backgroundColor: '#f5f0e1',
            color: '#2a1f17',
            clipPath: 'polygon(0 0, 100% 0, 100% 78%, 50% 100%, 0 78%)',
          }}
          aria-label="Traders Love Us"
        >
          <span
            className="mb-0.5 text-[7px] font-extrabold uppercase tracking-wider"
            style={{ color: '#059669' }}
          >
            AXIVON
          </span>
          <span className="text-center text-[9.5px] font-bold leading-[1.1]">
            Traders
            <br />
            Love Us
          </span>
        </div>

        {/* Circular seal badge */}
        <div
          className="flex h-[58px] w-[58px] flex-col items-center justify-center gap-0.5 rounded-full border-2 p-1"
          style={{
            backgroundColor: '#f0e9d8',
            borderColor: '#d9c9b5',
            color: '#3b2e26',
          }}
          aria-label="Top Rated 2026"
        >
          <span className="text-[7px] font-bold uppercase leading-none tracking-wider opacity-70">
            Top Rated
          </span>
          <span className="text-[12px] font-extrabold leading-none tracking-tight">2026</span>
          <span className="text-[6.5px] font-bold uppercase leading-none tracking-wider opacity-70">
            MT5 Ready
          </span>
        </div>
      </div>

      {/* 4 filled + 1 outline star rating */}
      <div className="flex items-center gap-1" aria-label="4.8 out of 5 average trader rating">
        {[1, 2, 3, 4, 5].map((star) => {
          const filled = star <= 4;
          return (
            <Star
              key={star}
              className="h-5 w-5"
              strokeWidth={1.6}
              style={{
                color: 'var(--highlight)',
                fill: filled ? 'var(--highlight)' : 'transparent',
              }}
              aria-hidden="true"
            />
          );
        })}
      </div>
    </div>
  );
}

function ReviewCard({ review }: { review: TrustReview }) {
  return (
    <article
      className="flex min-h-[280px] w-[85vw] max-w-[380px] shrink-0 snap-start flex-col justify-between rounded-xl border transition-colors duration-200 hover:border-[var(--border-strong)] sm:min-h-[310px] sm:w-[390px] sm:max-w-none lg:w-[440px]"
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: 'var(--border)',
      }}
    >
      <blockquote
        className="flex-1 p-5 text-[15px] leading-[1.65] sm:p-7 sm:text-base lg:p-9 lg:text-lg"
        style={{ color: 'var(--text-primary)' }}
      >
        {review.quote}
      </blockquote>

      <div
        className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 border-t px-5 py-4 sm:flex-nowrap sm:px-7 sm:py-5 lg:px-9 lg:py-6"
        style={{ borderColor: 'var(--border)' }}
      >
        <div className="flex min-w-0 items-center gap-3">
          <img
            src={review.avatarUrl}
            alt={review.author}
            width={44}
            height={44}
            loading="lazy"
            className="h-11 w-11 shrink-0 rounded-full border object-cover"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-strong)',
            }}
          />
          <div className="min-w-0">
            <div className="truncate text-[15px] font-semibold sm:text-base" style={{ color: 'var(--text-primary)' }}>
              {review.author}
            </div>
            <div className="truncate text-xs sm:text-sm" style={{ color: 'var(--text-secondary)' }}>
              {review.role}
            </div>
          </div>
        </div>

        <FirmMark firm={review.firm} />
      </div>
    </article>
  );
}

export function LandingTrustReviews() {
  const viewportRef = useRef<HTMLDivElement>(null);
  const [canScrollPrev, setCanScrollPrev] = useState(false);
  const [canScrollNext, setCanScrollNext] = useState(true);

  const updateScrollButtons = useCallback(() => {
    const el = viewportRef.current;
    if (!el) return;
    setCanScrollPrev(el.scrollLeft > 4);
    setCanScrollNext(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  }, []);

  useEffect(() => {
    updateScrollButtons();
    window.addEventListener('resize', updateScrollButtons);
    return () => window.removeEventListener('resize', updateScrollButtons);
  }, [updateScrollButtons]);

  function scrollByCard(direction: -1 | 1) {
    const el = viewportRef.current;
    if (!el) return;
    const step = window.innerWidth >= 1024 ? 464 : window.innerWidth >= 640 ? 436 : el.clientWidth * 0.88;
    el.scrollBy({ left: direction * step, behavior: 'smooth' });
  }

  return (
    <section
      id="reviews"
      className="landing-screen landing-section overflow-hidden"
      style={{ backgroundColor: 'var(--bg-app)' }}
    >
      <div className="landing-container">
        {/* Header row: left title + right trust badges & rating */}
        <div className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-xl">
            <p className="text-sm font-medium sm:text-base" style={{ color: 'var(--accent)' }}>
              Traders love us
            </p>
            <h2
              className="mt-2.5 text-3xl font-semibold tracking-tight leading-[1.12] sm:mt-3 sm:text-4xl lg:text-6xl"
              style={{ color: 'var(--text-primary)', textWrap: 'balance' }}
            >
              Preferred by disciplined traders
            </h2>
          </div>

          <TrustBadges />
        </div>

        {/* Constrained horizontal card track */}
        <div
          ref={viewportRef}
          onScroll={updateScrollButtons}
          className="no-scrollbar mt-8 flex w-full snap-x snap-proximity gap-4 overflow-x-auto pb-1 sm:mt-10 sm:gap-5 lg:mt-12 lg:gap-6"
        >
          {REVIEWS.map((review) => (
            <ReviewCard key={review.id} review={review} />
          ))}
        </div>

        {/* Left-aligned < > navigation arrows (44x44 touch target on mobile & tablet) */}
        <div className="mt-5 flex items-center gap-2.5 sm:mt-6">
          <button
            type="button"
            onClick={() => scrollByCard(-1)}
            disabled={!canScrollPrev}
            aria-label="Previous reviews"
            className="flex h-11 w-11 items-center justify-center rounded-full border transition-colors duration-150 hover:border-[var(--border-strong)] hover:text-[var(--text-primary)] disabled:cursor-not-allowed disabled:opacity-30"
            style={{
              borderColor: 'var(--border)',
              backgroundColor: 'var(--bg-surface)',
              color: 'var(--text-secondary)',
            }}
          >
            <ChevronLeft className="h-5 w-5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => scrollByCard(1)}
            disabled={!canScrollNext}
            aria-label="Next reviews"
            className="flex h-11 w-11 items-center justify-center rounded-full border transition-colors duration-150 hover:border-[var(--border-strong)] hover:text-[var(--text-primary)] disabled:cursor-not-allowed disabled:opacity-30"
            style={{
              borderColor: 'var(--border)',
              backgroundColor: 'var(--bg-surface)',
              color: 'var(--text-secondary)',
            }}
          >
            <ChevronRight className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
      </div>
    </section>
  );
}
