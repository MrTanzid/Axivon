import React, { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import { useApp } from '../data/AppContext';
import { BrandLogo } from './BrandLogo';
import { ReadingProgressBar } from './ReadingProgressBar';
import { BackToTopButton } from './BackToTopButton';
import { NewsletterSignupForm } from './NewsletterSignupForm';

const FOOTER_PRIMARY_LINKS = [
  { label: 'Features', to: '/#how-it-works' },
  { label: 'About', to: '/about' },
  { label: 'Blog', to: '/blog' },
  { label: 'Pricing', to: '/pricing' },
  { label: 'FAQ', to: '/#faq' },
  { label: 'Contact', to: '/contact' },
];

const LEGAL_LINKS = [
  { label: 'Terms of Service', to: '/terms-of-service' },
  { label: 'Privacy Policy', to: '/privacy-policy' },
  { label: 'Cookie Policy', to: '/cookie-policy' },
  { label: 'Risk Disclaimer', to: '/disclaimer' },
];

const NAV_LINKS = [
  { label: 'Blog', to: '/blog' },
  { label: 'FAQ', to: '/#faq' },
  { label: 'Pricing', to: '/#pricing' },
];

export function PublicLayout({
  children,
  overlayHeader = false,
  showReadingProgress = true,
  fullHeightContent = false,
}: {
  children: React.ReactNode;
  overlayHeader?: boolean;
  showReadingProgress?: boolean;
  fullHeightContent?: boolean;
}) {
  const { user } = useApp();
  const { pathname, hash } = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [headerScrolled, setHeaderScrolled] = useState(false);
  const headerRef = useRef<HTMLElement>(null);
  const desktopNavRef = useRef<HTMLDivElement>(null);
  const [navPill, setNavPill] = useState<{
    left: number;
    top: number;
    width: number;
    height: number;
    visible: boolean;
    instant: boolean;
    index: number | null;
  }>({
    left: 0,
    top: 0,
    width: 0,
    height: 0,
    visible: false,
    instant: true,
    index: null,
  });

  const moveNavPill = (el: HTMLElement, index: number) => {
    const navEl = desktopNavRef.current;
    if (!navEl) return;
    const navRect = navEl.getBoundingClientRect();
    const itemRect = el.getBoundingClientRect();
    const left = itemRect.left - navRect.left;
    const top = itemRect.top - navRect.top;
    setNavPill((prev) => ({
      left,
      top,
      width: itemRect.width,
      height: itemRect.height,
      visible: true,
      instant: !prev.visible,
      index,
    }));
  };

  const hideNavPill = () => {
    setNavPill((prev) => ({ ...prev, visible: false, index: null }));
  };

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [pathname, hash]);

  useEffect(() => {
    const onScroll = () => {
      setHeaderScrolled(window.scrollY > 10);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileMenuOpen(false);
    };
    const onPointerDown = (e: MouseEvent) => {
      if (headerRef.current && !headerRef.current.contains(e.target as Node)) {
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    document.addEventListener('mousedown', onPointerDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('mousedown', onPointerDown);
    };
  }, [mobileMenuOpen]);

  return (
    <div
      className="flex min-h-svh flex-col"
      style={{ backgroundColor: 'var(--bg-app)', color: 'var(--text-primary)' }}
    >
      {showReadingProgress && <ReadingProgressBar />}
      <header
        ref={headerRef}
        className="pointer-events-none fixed inset-x-0 top-3 z-40 px-4 sm:top-4 sm:px-8 lg:px-12"
      >
        <div
          className="pointer-events-auto mx-auto flex w-full max-w-[1320px] items-center justify-between gap-1.5 rounded-2xl border px-1.5 py-1 sm:gap-2 sm:p-2 transition-[background-color,border-color,padding] duration-300"
          style={{
            backgroundColor: overlayHeader && !headerScrolled
              ? 'transparent'
              : 'color-mix(in srgb, var(--bg-app) 82%, transparent)',
            borderColor: overlayHeader && !headerScrolled
              ? 'transparent'
              : 'var(--border-strong)',
            backdropFilter: overlayHeader && !headerScrolled
              ? undefined
              : 'blur(14px) saturate(140%)',
            WebkitBackdropFilter: overlayHeader && !headerScrolled
              ? undefined
              : 'blur(14px) saturate(140%)',
            boxShadow: 'none',
          }}
        >
          <Link to="/" className="shrink-0 rounded-lg px-1.5 py-1 no-underline sm:px-3" aria-label="AXIVON home">
            <BrandLogo size={30} />
          </Link>

          <nav
            aria-label="Primary site navigation"
            className="flex-1 hidden md:flex items-center justify-center"
          >
            <div
              ref={desktopNavRef}
              onMouseLeave={hideNavPill}
              onBlur={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
                  hideNavPill();
                }
              }}
              className="relative flex items-center gap-1.5 text-sm font-medium"
            >
              {NAV_LINKS.map((item, idx) => {
                const isActive = item.to === '/blog' ? pathname.startsWith('/blog') : false;
                return (
                  <Link
                    key={item.label}
                    to={item.to}
                    data-hovered={navPill.visible && navPill.index === idx ? 'true' : 'false'}
                    data-active={isActive ? 'true' : 'false'}
                    onMouseEnter={(e) => moveNavPill(e.currentTarget, idx)}
                    onFocus={(e) => moveNavPill(e.currentTarget, idx)}
                    className="nav-pill-item no-underline"
                  >
                    {item.label}
                  </Link>
                );
              })}
              <span
                aria-hidden="true"
                className="nav-pill-indicator"
                data-visible={navPill.visible ? 'true' : 'false'}
                data-instant={navPill.instant ? 'true' : 'false'}
                style={{
                  transform: `translate3d(${navPill.left}px, ${navPill.top}px, 0)`,
                  width: `${navPill.width}px`,
                  height: `${navPill.height}px`,
                }}
              />
            </div>
          </nav>

          <div className="flex shrink-0 items-center gap-1 sm:gap-2">
            {!user && (
              <Link
                to="/sign-in"
                className="btn-press group hidden min-h-[44px] items-center rounded-full px-1 py-2 text-sm font-medium no-underline lg:inline-flex"
              >
                <span className="nav-ghost-link">Sign in</span>
              </Link>
            )}
            {user ? (
              <Link
                to="/app/dashboard"
                className="btn-press hidden md:inline-flex items-center min-h-[44px] px-3 sm:px-5 py-2 rounded-full border border-white/20 bg-transparent text-xs sm:text-sm font-semibold text-white no-underline transition-[background-color,border-color,color] duration-200 hover:border-emerald-400/55 hover:bg-emerald-500/12 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--highlight)]"
              >
                Open dashboard
              </Link>
            ) : (
              <>
                <Link
                  to="/sign-in"
                  className="btn-press inline-flex items-center min-h-[44px] px-3 sm:px-4 py-2 text-xs sm:text-sm font-semibold text-white no-underline transition-colors duration-200 hover:text-emerald-300 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--highlight)] lg:hidden"
                >
                  Sign in
                </Link>
                <Link
                  to="/sign-up"
                  className="btn-press hidden items-center min-h-[44px] px-3 sm:px-5 py-2 rounded-full border border-white/20 bg-transparent text-xs sm:text-sm font-semibold text-white no-underline transition-[background-color,border-color,color] duration-200 hover:border-emerald-400/55 hover:bg-emerald-500/12 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--highlight)] lg:inline-flex"
                >
                  Start free
                </Link>
              </>
            )}

            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-expanded={mobileMenuOpen}
              aria-controls="public-mobile-nav"
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              className="btn-press inline-flex h-[44px] w-[44px] shrink-0 items-center justify-center rounded-full border md:hidden"
              style={{
                borderColor: 'var(--border)',
                backgroundColor: 'color-mix(in srgb, var(--bg-surface) 85%, transparent)',
                color: 'var(--text-primary)',
              }}
            >
              {mobileMenuOpen ? <X className="h-4 w-4" aria-hidden="true" /> : <Menu className="h-4 w-4" aria-hidden="true" />}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <nav
            id="public-mobile-nav"
            aria-label="Mobile site navigation"
            className="motion-popover-enter pointer-events-auto ml-auto mt-2 w-fit min-w-[168px] max-w-full rounded-2xl border p-2 md:hidden"
            style={{
              backgroundColor: 'color-mix(in srgb, var(--bg-surface) 96%, transparent)',
              borderColor: 'var(--border-strong)',
              backdropFilter: 'blur(16px)',
              WebkitBackdropFilter: 'blur(16px)',
              boxShadow: 'none',
              overscrollBehavior: 'contain',
            }}
          >
            <div className="flex flex-col gap-1.5 pb-1.5">
              {user && (
                <Link
                  to="/app/dashboard"
                  onClick={() => setMobileMenuOpen(false)}
                  className="btn-press flex min-h-[42px] items-center justify-center rounded-xl px-3 text-sm font-semibold no-underline"
                  style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
                >
                  Client Area
                </Link>
              )}
              <div className="flex flex-col divide-y divide-[var(--border-strong)]">
                {NAV_LINKS.map((item) => (
                  <Link
                    key={item.label}
                    to={item.to}
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex min-h-[46px] items-center justify-end px-3.5 text-sm font-medium no-underline transition-colors hover:bg-emerald-500/10 hover:text-[var(--text-primary)]"
                    style={{ color: 'var(--text-primary)' }}
                  >
                    {item.label}
                  </Link>
                ))}
              </div>
            </div>
          </nav>
        )}
      </header>

      <div
        key={pathname}
        className={`motion-page-enter ${
          fullHeightContent
            ? 'min-h-svh flex flex-col items-center justify-center pt-16 sm:pt-20'
            : overlayHeader
              ? 'flex-1'
              : 'flex-1 pt-16 sm:pt-20'
        }`}
      >
        {children}
      </div>

      <footer
        className="landing-snap-footer overflow-hidden border-t pt-12 pb-4 sm:pt-16 sm:pb-6"
        style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg-sidebar)' }}
      >
        <div className="landing-container">
          <div className="grid gap-10 lg:grid-cols-12 lg:gap-12">
            <div className="min-w-0 lg:col-span-5">
              <p className="text-lg font-medium tracking-tight sm:text-xl" style={{ color: 'var(--text-primary)' }}>
                Trade journaling done right.
              </p>
              <NewsletterSignupForm />
              <p className="mt-5 max-w-xs text-xs leading-relaxed sm:text-sm" style={{ color: 'var(--text-muted)' }}>
                &copy; 2026 AXIVON &middot; All Rights Reserved
              </p>
            </div>

            <div className="min-w-0 lg:col-span-7">
              <div className="grid grid-cols-2 gap-x-4 gap-y-8 sm:gap-x-10">
                <div>
                  <p
                    className="mb-3 text-[11px] font-semibold uppercase tracking-[0.14em]"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    Important Links
                  </p>
                  <ul
                    className="divide-y border-t border-b text-xs font-medium uppercase tracking-[0.08em]"
                    style={{ borderColor: 'var(--border)', color: 'var(--text-secondary)' }}
                  >
                    {FOOTER_PRIMARY_LINKS.map((item) => (
                      <li key={item.to} style={{ borderColor: 'var(--border)' }}>
                        <Link
                          to={item.to}
                          className="flex min-h-[44px] items-center py-2.5 no-underline transition-colors hover:text-[var(--text-primary)]"
                        >
                          {item.label}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>

                <div>
                  <p
                    className="mb-3 text-[11px] font-semibold uppercase tracking-[0.14em]"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    Legal Pages
                  </p>
                  <ul
                    className="divide-y border-t border-b text-xs font-medium uppercase tracking-[0.08em]"
                    style={{ borderColor: 'var(--border)', color: 'var(--text-secondary)' }}
                  >
                    {LEGAL_LINKS.map((item) => (
                      <li key={item.to} style={{ borderColor: 'var(--border)' }}>
                        <Link
                          to={item.to}
                          className="flex min-h-[44px] items-center py-2.5 no-underline transition-colors hover:text-[var(--text-primary)]"
                        >
                          {item.label}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          </div>

          {/* Oversized Brand Wordmark */}
          <div className="mt-10 select-none pt-4 sm:mt-14" aria-hidden="true">
            <svg
              viewBox="0 0 1000 190"
              className="block h-auto w-full"
              preserveAspectRatio="xMidYMid meet"
            >
              <text
                x="500"
                y="168"
                textAnchor="middle"
                textLength="996"
                lengthAdjust="spacing"
                fill="currentColor"
                style={{
                  fontFamily: 'var(--font-sans)',
                  fontSize: '232px',
                  fontWeight: 800,
                  letterSpacing: '-0.02em',
                  color: 'var(--text-primary)',
                }}
              >
                AXIVON
              </text>
            </svg>
          </div>
        </div>
      </footer>
      <BackToTopButton />
    </div>
  );
}
