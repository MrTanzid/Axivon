import { useEffect, useState } from 'react';
import { ChevronDown, List } from 'lucide-react';

export interface TocItem {
  id: string;
  label: string;
  badge?: string;
}

interface TableOfContentsProps {
  items: TocItem[];
  title?: string;
  collapsibleMobile?: boolean;
}

export function TableOfContents({
  items,
  title = 'On this page',
  collapsibleMobile = false,
}: TableOfContentsProps) {
  const [activeId, setActiveId] = useState<string>(items[0]?.id ?? '');
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    if (items.length === 0) return;
    setActiveId(items[0].id);

    const elements = items
      .map((item) => document.getElementById(item.id))
      .filter((el): el is HTMLElement => el !== null);

    if (elements.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible.length > 0) {
          setActiveId(visible[0].target.id);
        }
      },
      {
        rootMargin: '-96px 0px -65% 0px',
        threshold: [0, 1],
      }
    );

    elements.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [items]);

  if (items.length === 0) return null;

  function handleJump(e: React.MouseEvent<HTMLAnchorElement>, id: string) {
    const target = document.getElementById(id);
    if (!target) return;
    e.preventDefault();
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    target.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
    window.history.replaceState(null, '', `#${id}`);
    setActiveId(id);
    setMobileOpen(false);
  }

  const listMarkup = (
    <ul className="space-y-1">
      {items.map((item) => {
        const active = item.id === activeId;
        return (
          <li key={item.id}>
            <a
              href={`#${item.id}`}
              onClick={(e) => handleJump(e, item.id)}
              aria-current={active ? 'location' : undefined}
              className="surface-row-hover flex min-h-[38px] items-start gap-2.5 rounded-xl border px-3 py-2 text-xs leading-snug font-medium no-underline transition-colors sm:text-[13px]"
              style={{
                backgroundColor: active ? 'var(--accent-soft)' : 'transparent',
                borderColor: active ? 'var(--border-strong)' : 'transparent',
                color: active ? 'var(--accent)' : 'var(--text-secondary)',
              }}
            >
              {item.badge && (
                <span
                  className="mt-0.5 shrink-0 font-semibold tabular-nums"
                  style={{ color: active ? 'var(--accent)' : 'var(--text-muted)' }}
                >
                  {item.badge}
                </span>
              )}
              <span className="min-w-0 flex-1">{item.label}</span>
            </a>
          </li>
        );
      })}
    </ul>
  );

  if (collapsibleMobile) {
    return (
      <nav
        aria-label={title}
        className="rounded-2xl border lg:hidden"
        style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border)' }}
      >
        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-expanded={mobileOpen}
          className="flex min-h-[46px] w-full items-center justify-between gap-3 px-4 py-3 text-left text-sm font-semibold"
          style={{ color: 'var(--text-primary)' }}
        >
          <span className="inline-flex items-center gap-2">
            <List className="h-4 w-4" style={{ color: 'var(--accent)' }} aria-hidden="true" />
            <span>{title}</span>
          </span>
          <ChevronDown
            className="h-4 w-4 shrink-0 transition-transform duration-150"
            style={{
              color: 'var(--text-secondary)',
              transform: mobileOpen ? 'rotate(180deg)' : 'rotate(0deg)',
            }}
            aria-hidden="true"
          />
        </button>
        {mobileOpen && (
          <div className="border-t p-3" style={{ borderColor: 'var(--border)' }}>
            {listMarkup}
          </div>
        )}
      </nav>
    );
  }

  return (
    <nav
      aria-label={title}
      className="rounded-2xl border p-5"
      style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border)' }}
    >
      <div className="mb-3 flex items-center gap-2 text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
        <List className="h-4 w-4" style={{ color: 'var(--accent)' }} aria-hidden="true" />
        <h2>{title}</h2>
      </div>
      {listMarkup}
    </nav>
  );
}
