import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { SharePageButtons } from './SharePageButtons';
import { TocItem } from './TableOfContents';

const DIRECTORY_LINKS = [
  { to: '/about', label: 'About' },
  { to: '/contact', label: 'Contact' },
  { to: '/privacy-policy', label: 'Privacy policy' },
  { to: '/terms-of-service', label: 'Terms of service' },
  { to: '/cookie-policy', label: 'Cookie policy' },
  { to: '/disclaimer', label: 'Risk disclaimer' },
];

interface PublicPageShellProps {
  title: React.ReactNode;
  summary: string;
  shareTitle?: string;
  meta?: Array<{ label: string; value: string; tone?: 'accent' | 'highlight' | 'signal' }>;
  tocItems?: TocItem[];
  wide?: boolean;
  children: React.ReactNode;
}

export function PublicPageShell({
  title,
  summary,
  shareTitle,
  meta,
  tocItems,
  wide = false,
  children,
}: PublicPageShellProps) {
  const { pathname } = useLocation();
  const hasToc = Boolean(tocItems && tocItems.length > 0);
  const outerWidth = wide || hasToc ? 'max-w-[1080px]' : 'max-w-[740px]';

  return (
    <main className="pb-20 sm:pb-28">
      <div className={`mx-auto w-full ${outerWidth} px-5 sm:px-8`}>
        {/* Clean typographic masthead separated by a single hairline rule */}
        <header
          className="border-b pt-20 pb-8 sm:pt-24 sm:pb-10"
          style={{ borderColor: 'var(--border)' }}
        >
          <h1
            className="max-w-[20ch] text-3xl font-semibold leading-[1.08] tracking-[-0.03em] sm:text-5xl"
            style={{ color: 'var(--text-primary)', textWrap: 'balance' }}
          >
            {title}
          </h1>

          <p
            className="mt-4 max-w-[62ch] text-base leading-[1.65] sm:text-[17px]"
            style={{ color: 'var(--text-secondary)', textWrap: 'pretty' }}
          >
            {summary}
          </p>

          <div className="mt-7 flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
            {meta && meta.length > 0 ? (
              <dl className="flex flex-wrap gap-x-8 gap-y-3 text-sm">
                {meta.map((item) => (
                  <div key={item.label} className="space-y-0.5">
                    <dt className="text-xs" style={{ color: 'var(--text-muted)' }}>
                      {item.label}
                    </dt>
                    <dd className="font-medium tabular-nums" style={{ color: 'var(--text-primary)' }}>
                      {item.value}
                    </dd>
                  </div>
                ))}
              </dl>
            ) : (
              <span />
            )}

            <SharePageButtons
              title={shareTitle ?? (typeof document !== 'undefined' ? document.title : 'AXIVON')}
              path={pathname}
              summary={summary}
              compact
            />
          </div>
        </header>

        {/* Mobile / tablet compact contents list (plain hairline links, zero boxes) */}
        {hasToc && tocItems && (
          <nav
            aria-label="On this page"
            className="border-b py-5 lg:hidden"
            style={{ borderColor: 'var(--border)' }}
          >
            <p className="mb-2.5 text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
              Contents
            </p>
            <ol className="grid gap-1.5 sm:grid-cols-2">
              {tocItems.map((item, idx) => (
                <li key={item.id}>
                  <a
                    href={`#${item.id}`}
                    className="inline-flex min-h-[34px] items-center gap-2.5 text-sm no-underline transition-colors hover:text-[var(--text-primary)]"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    <span className="text-xs tabular-nums" style={{ color: 'var(--text-muted)' }}>
                      {idx + 1}.
                    </span>
                    <span className="truncate">{item.label}</span>
                  </a>
                </li>
              ))}
            </ol>
          </nav>
        )}

        {/* Two-column editorial layout on desktop when TOC is present */}
        <div
          className={`pt-10 sm:pt-12 ${
            hasToc ? 'lg:grid lg:grid-cols-[210px_minmax(0,1fr)] lg:gap-14' : ''
          }`}
        >
          {hasToc && tocItems && (
            <aside className="hidden lg:block">
              <nav aria-label="On this page" className="sticky top-24">
                <p className="mb-3 text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
                  On this page
                </p>
                <ol
                  className="space-y-1 border-l pl-4"
                  style={{ borderColor: 'var(--border)' }}
                >
                  {tocItems.map((item) => (
                    <li key={item.id}>
                      <a
                        href={`#${item.id}`}
                        className="block py-1.5 text-[13px] leading-snug no-underline transition-colors hover:text-[var(--text-primary)]"
                        style={{ color: 'var(--text-secondary)' }}
                      >
                        {item.label}
                      </a>
                    </li>
                  ))}
                </ol>
              </nav>
            </aside>
          )}

          <div className={`min-w-0 space-y-10 ${wide ? '' : 'max-w-[68ch]'}`}>
            {children}
          </div>
        </div>

        {/* Hairline directory footer */}
        <nav
          aria-label="Company and legal pages"
          className="mt-16 border-t pt-8 sm:mt-20"
          style={{ borderColor: 'var(--border)' }}
        >
          <p className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
            Company &amp; legal
          </p>
          <ul className="mt-3 flex flex-wrap gap-x-6 gap-y-2.5 text-sm">
            {DIRECTORY_LINKS.map((item) => {
              const active = pathname === item.to;
              return (
                <li key={item.to}>
                  <Link
                    to={item.to}
                    aria-current={active ? 'page' : undefined}
                    className={`no-underline transition-colors hover:text-[var(--text-primary)] ${
                      active ? 'underline underline-offset-4' : ''
                    }`}
                    style={{
                      color: active ? 'var(--text-primary)' : 'var(--text-secondary)',
                      fontWeight: active ? 500 : 400,
                    }}
                  >
                    {item.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      </div>
    </main>
  );
}
