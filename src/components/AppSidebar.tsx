import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { ChevronRight, User, X } from 'lucide-react';
import { useApp } from '../data/AppContext';
import { isAdminEmail } from '../data/adminData';
import { SidebarProfileMenu } from './SidebarProfileMenu';
import { BrandLogo } from './BrandLogo';
import {
  AccountsIcon,
  AdminIcon,
  CalendarIcon,
  ChartsIcon,
  DashboardIcon,
  ImportIcon,
  JournalIcon,
  ReportsIcon,
  SidebarRailIcon,
  StrategiesIcon,
  TradesIcon,
  type SidebarIconProps,
} from './SidebarIcons';

interface NavItemConfig {
  to: string;
  label: string;
  icon: (props: SidebarIconProps) => React.ReactElement;
}

interface NavGroupConfig {
  heading: string;
  items: readonly NavItemConfig[];
}

const NAV_GROUPS: readonly NavGroupConfig[] = [
  {
    heading: 'Workspace',
    items: [
      { to: '/app/dashboard', label: 'Dashboard', icon: DashboardIcon },
      { to: '/app/accounts', label: 'My Accounts', icon: AccountsIcon },
    ],
  },
  {
    heading: 'Ledger',
    items: [
      { to: '/app/trades', label: 'Trade History', icon: TradesIcon },
      { to: '/app/import', label: 'Import MT5 Data', icon: ImportIcon },
    ],
  },
  {
    heading: 'Analysis',
    items: [
      { to: '/app/strategies', label: 'Strategies', icon: StrategiesIcon },
      { to: '/app/journal', label: 'Journal', icon: JournalIcon },
      { to: '/app/reports', label: 'Reports', icon: ReportsIcon },
    ],
  },
  {
    heading: 'Market',
    items: [
      { to: '/app/charts', label: 'Chart x Pravex', icon: ChartsIcon },
      { to: '/app/economic-calendar', label: 'Economic Calendar', icon: CalendarIcon },
    ],
  },
];

const ADMIN_GROUP: NavGroupConfig = {
  heading: 'System',
  items: [{ to: '/app/admin', label: 'Admin Panel', icon: AdminIcon }],
};

interface PillRect {
  top: number;
  left: number;
  width: number;
  height: number;
}

interface FloatingTooltipState {
  label: string;
  top: number;
  left: number;
}

interface AppSidebarProps {
  mobileOpen: boolean;
  onCloseMobile: () => void;
  collapsed?: boolean;
  onToggleCollapse?: () => void;
  onChartNavigate?: () => void;
}

function measureRelativeRect(el: HTMLElement, container: HTMLElement): PillRect {
  const elRect = el.getBoundingClientRect();
  const containerRect = container.getBoundingClientRect();
  return {
    top: elRect.top - containerRect.top,
    left: elRect.left - containerRect.left,
    width: elRect.width,
    height: elRect.height,
  };
}

function useDesktopRailActive(): boolean {
  const [isLg, setIsLg] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.matchMedia('(min-width: 1024px)').matches : true
  );
  useEffect(() => {
    const mql = window.matchMedia('(min-width: 1024px)');
    const onChange = (e: MediaQueryListEvent) => setIsLg(e.matches);
    setIsLg(mql.matches);
    mql.addEventListener('change', onChange);
    return () => mql.removeEventListener('change', onChange);
  }, []);
  return isLg;
}

interface SidebarNavContentProps {
  groups: readonly NavGroupConfig[];
  isCollapsed: boolean;
  responsiveTabletRail: boolean;
  isLg: boolean;
  activeAccountCount: number;
  onCloseMobile: () => void;
  onToggleCollapse?: () => void;
  onChartNavigate?: () => void;
  showCloseButton?: boolean;
}

function SidebarNavContent({
  groups,
  isCollapsed,
  responsiveTabletRail,
  isLg,
  activeAccountCount,
  onCloseMobile,
  onToggleCollapse,
  onChartNavigate,
  showCloseButton = false,
}: SidebarNavContentProps) {
  const { pathname } = useLocation();
  const navRef = useRef<HTMLElement>(null);
  const itemRefs = useRef<Map<string, HTMLAnchorElement>>(new Map());

  const [hoveredKey, setHoveredKey] = useState<string | null>(null);
  const [hoverRect, setHoverRect] = useState<PillRect | null>(null);
  const [hoverInstant, setHoverInstant] = useState(true);
  const hoverWasVisibleRef = useRef(false);

  const [activeRect, setActiveRect] = useState<PillRect | null>(null);
  const [activeInstant, setActiveInstant] = useState(true);
  const activeWasVisibleRef = useRef(false);

  const [tooltip, setTooltip] = useState<FloatingTooltipState | null>(null);

  const effectivelyCompact = isCollapsed || (responsiveTabletRail && !isLg);

  const activeKey = useMemo(() => {
    let best: string | null = null;
    for (const group of groups) {
      for (const item of group.items) {
        if (pathname === item.to || pathname.startsWith(`${item.to}/`)) {
          if (!best || item.to.length > best.length) {
            best = item.to;
          }
        }
      }
    }
    return best;
  }, [groups, pathname]);

  const updateActiveRect = useCallback(
    (forceInstant = false) => {
      const nav = navRef.current;
      if (!nav || !activeKey) {
        setActiveRect(null);
        activeWasVisibleRef.current = false;
        return;
      }
      const el = itemRefs.current.get(activeKey);
      if (!el) return;
      const next = measureRelativeRect(el, nav);
      if (next.width === 0 || next.height === 0) return;

      if (forceInstant || !activeWasVisibleRef.current) {
        setActiveInstant(true);
      } else {
        setActiveInstant(false);
      }
      setActiveRect(next);
      activeWasVisibleRef.current = true;
    },
    [activeKey]
  );

  useLayoutEffect(() => {
    updateActiveRect(false);
    // Re-measure right after width transition settles when collapsing/expanding
    const t = window.setTimeout(() => updateActiveRect(true), 240);
    return () => window.clearTimeout(t);
  }, [updateActiveRect, isCollapsed, isLg, groups]);

  useEffect(() => {
    const nav = navRef.current;
    if (!nav || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => {
      updateActiveRect(true);
      if (hoveredKey) {
        const el = itemRefs.current.get(hoveredKey);
        if (el) {
          const next = measureRelativeRect(el, nav);
          if (next.width > 0 && next.height > 0) setHoverRect(next);
        }
      }
    });
    ro.observe(nav);
    return () => ro.disconnect();
  }, [updateActiveRect, hoveredKey]);

  // Clear tooltip/hover when switching between compact and expanded modes
  useEffect(() => {
    setTooltip(null);
    setHoveredKey(null);
    setHoverRect(null);
    hoverWasVisibleRef.current = false;
  }, [effectivelyCompact]);

  function handleItemEnter(key: string, label: string, el: HTMLAnchorElement) {
    const nav = navRef.current;
    if (!nav) return;

    const next = measureRelativeRect(el, nav);
    if (next.width > 0 && next.height > 0) {
      if (!hoverWasVisibleRef.current) {
        setHoverInstant(true);
      } else {
        setHoverInstant(false);
      }
      setHoverRect(next);
      setHoveredKey(key);
      hoverWasVisibleRef.current = true;
    }

    if (effectivelyCompact) {
      const rect = el.getBoundingClientRect();
      setTooltip({
        label,
        top: rect.top + rect.height / 2,
        left: rect.right + 12,
      });
    }
  }

  function handleNavLeave() {
    setHoveredKey(null);
    setTooltip(null);
    hoverWasVisibleRef.current = false;
  }

  function showCompactTooltip(label: string, el: HTMLElement) {
    if (!effectivelyCompact) return;
    const rect = el.getBoundingClientRect();
    setTooltip({
      label,
      top: rect.top + rect.height / 2,
      left: rect.right + 12,
    });
  }

  useEffect(() => {
    if (!tooltip) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setTooltip(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [tooltip]);

  const hideLabelsClass = isCollapsed
    ? 'hidden'
    : responsiveTabletRail
      ? 'hidden lg:inline'
      : 'inline';

  const hoverVisible = hoveredKey !== null && hoverRect !== null && hoveredKey !== activeKey;
  const activeVisible = activeKey !== null && activeRect !== null;

  return (
    <div className="flex h-full flex-col">
      {/* Top brand rail — exact h-16 alignment with TopHeader */}
      <div
        className={`flex h-16 shrink-0 items-center border-b ${
          isCollapsed
            ? 'justify-center px-2'
            : responsiveTabletRail
              ? 'justify-center px-2 lg:justify-between lg:px-4'
              : 'justify-between px-4'
        }`}
        style={{ borderColor: 'var(--border)' }}
      >
        <NavLink
          to="/"
          onClick={onCloseMobile}
          title="AXIVON Home"
          className="inline-flex min-w-0 items-center no-underline transition-opacity duration-150 hover:opacity-85"
        >
          <BrandLogo
            size={28}
            showWordmark={!isCollapsed}
            wordmarkClassName={responsiveTabletRail ? 'hidden lg:inline' : ''}
          />
        </NavLink>

        {onToggleCollapse && !isCollapsed && (
          <button
            type="button"
            onClick={onToggleCollapse}
            className="btn-press hidden h-10 w-10 shrink-0 items-center justify-center rounded-xl border transition-colors lg:inline-flex"
            aria-label="Collapse sidebar"
            title="Collapse sidebar"
            style={{
              color: 'var(--text-muted)',
              backgroundColor: 'transparent',
              borderColor: 'var(--border)',
            }}
          >
            <SidebarRailIcon collapsed={false} />
          </button>
        )}

        {showCloseButton && (
          <button
            type="button"
            onClick={onCloseMobile}
            className="btn-press flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border md:hidden"
            aria-label="Close navigation"
            style={{
              color: 'var(--text-secondary)',
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border)',
            }}
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Expand trigger row when collapsed */}
      {onToggleCollapse && isCollapsed && (
        <div className="hidden justify-center pt-3 lg:flex">
          <button
            type="button"
            onClick={() => {
              setTooltip(null);
              onToggleCollapse();
            }}
            onMouseEnter={(e) => showCompactTooltip('Expand sidebar', e.currentTarget)}
            onMouseLeave={() => setTooltip(null)}
            onFocus={(e) => showCompactTooltip('Expand sidebar', e.currentTarget)}
            onBlur={() => setTooltip(null)}
            className="btn-press flex h-9 w-9 items-center justify-center rounded-lg border"
            aria-label="Expand sidebar"
            title="Expand sidebar"
            style={{
              color: 'var(--text-secondary)',
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border)',
            }}
          >
            <SidebarRailIcon collapsed />
          </button>
        </div>
      )}

      {/* Scrollable navigation groups with gliding magnetic pills */}
      <div
        className={`flex-1 overflow-y-auto ${
          isCollapsed ? 'px-3 py-4' : 'px-3 py-4 lg:px-3.5 lg:py-5'
        }`}
        style={{ overscrollBehavior: 'contain' }}
        onScroll={() => setTooltip(null)}
      >
        <nav
          ref={navRef}
          aria-label="Primary navigation"
          className="sb-nav-surface"
          onMouseLeave={handleNavLeave}
        >
          {/* Shared gliding hover pill */}
          <div
            aria-hidden="true"
            className="sb-hover-pill"
            data-visible={hoverVisible ? 'true' : 'false'}
            data-instant={hoverInstant ? 'true' : 'false'}
            style={
              hoverRect
                ? {
                    transform: `translate3d(${hoverRect.left}px, ${hoverRect.top}px, 0)`,
                    width: hoverRect.width,
                    height: hoverRect.height,
                  }
                : undefined
            }
          />

          {/* Shared gliding active route pill + left emerald bar */}
          <div
            aria-hidden="true"
            className="sb-active-pill"
            data-visible={activeVisible ? 'true' : 'false'}
            data-instant={activeInstant ? 'true' : 'false'}
            data-compact={effectivelyCompact ? 'true' : 'false'}
            style={
              activeRect
                ? {
                    transform: `translate3d(${activeRect.left}px, ${activeRect.top}px, 0)`,
                    width: activeRect.width,
                    height: activeRect.height,
                  }
                : undefined
            }
          />

          {groups.map((group, groupIdx) => (
            <div
              key={group.heading}
              className={
                groupIdx > 0
                  ? isCollapsed
                    ? 'mt-4'
                    : responsiveTabletRail
                      ? 'mt-4 lg:mt-5'
                      : 'mt-5'
                  : undefined
              }
            >
              {/* Sentence-case quiet section label */}
              {!isCollapsed && (
                <div
                  className={`sb-section-label mb-1.5 px-3 text-[11.5px] font-medium ${
                    responsiveTabletRail ? 'hidden lg:block' : 'block'
                  }`}
                >
                  {group.heading}
                </div>
              )}

              {/* Subtle spacer divider only in compact icon-rail mode */}
              {groupIdx > 0 && effectivelyCompact && (
                <div
                  aria-hidden="true"
                  className="mx-auto mb-3 h-px w-5"
                  style={{ backgroundColor: 'var(--border)' }}
                />
              )}

              <div className="flex flex-col gap-0.5">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeKey === item.to;
                  const badgeCount = item.to === '/app/accounts' && activeAccountCount > 0 ? activeAccountCount : null;
                  const itemClassName = `sb-nav-item flex rounded-xl no-underline ${
                    isCollapsed
                      ? 'mx-auto h-10 w-10 items-center justify-center'
                      : responsiveTabletRail
                        ? 'mx-auto h-10 w-10 items-center justify-center lg:mx-0 lg:h-[40px] lg:w-full lg:justify-start lg:gap-3 lg:px-3'
                        : 'min-h-[44px] w-full items-center gap-3 px-3 md:min-h-[40px]'
                  }`;
                  const itemRef = (node: HTMLAnchorElement | null) => {
                    if (node) {
                      itemRefs.current.set(item.to, node);
                    } else {
                      itemRefs.current.delete(item.to);
                    }
                  };
                  const itemLabel = (
                    <>
                      <span className="relative inline-flex h-5 w-5 shrink-0 items-center justify-center">
                        <Icon active={isActive} />
                      </span>

                      <span
                        className={`${hideLabelsClass} min-w-0 flex-1 truncate text-[13.5px] tracking-[-0.01em] ${
                          isActive ? 'font-semibold' : 'font-medium'
                        }`}
                      >
                        {item.label}
                      </span>

                      {badgeCount !== null && !isCollapsed && (
                        <span
                          className={`${hideLabelsClass} tabular-nums inline-flex h-5 min-w-[20px] items-center justify-center rounded-md px-1.5 text-[11px] font-medium`}
                          style={{
                            backgroundColor: isActive ? 'var(--highlight-soft)' : 'var(--bg-surface)',
                            color: isActive ? 'var(--highlight)' : 'var(--text-muted)',
                            border: `1px solid ${isActive ? 'var(--highlight-border)' : 'var(--border)'}`,
                          }}
                        >
                          {badgeCount}
                        </span>
                      )}

                      {!isActive && badgeCount === null && !isCollapsed && (
                        <ChevronRight
                          className={`${hideLabelsClass} sb-chevron h-3.5 w-3.5 shrink-0`}
                          strokeWidth={1.75}
                          aria-hidden="true"
                        />
                      )}
                    </>
                  );

                  return (
                    <NavLink
                      key={item.to}
                      ref={itemRef}
                      to={item.to}
                      onClick={() => {
                        setTooltip(null);
                        onCloseMobile();
                        if (item.to === '/app/charts') {
                          onChartNavigate?.();
                        }
                      }}
                      onMouseEnter={(e) => handleItemEnter(item.to, item.label, e.currentTarget)}
                      onFocus={(e) => handleItemEnter(item.to, item.label, e.currentTarget)}
                      onBlur={() => setTooltip(null)}
                      aria-label={item.label}
                      aria-current={isActive ? 'page' : undefined}
                      data-active={isActive ? 'true' : 'false'}
                      data-fallback={!activeVisible && isActive ? 'true' : 'false'}
                      className={itemClassName}
                    >
                      {itemLabel}
                    </NavLink>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>
      </div>

      {/* Footer profile anchor */}
      <div
        className={`shrink-0 border-t ${isCollapsed ? 'p-3' : 'p-3 lg:p-3.5'}`}
        style={{ borderColor: 'var(--border)' }}
      >
        {isCollapsed ? (
          <NavLink
            to="/app/settings/profile"
            onClick={() => {
              setTooltip(null);
              onCloseMobile();
            }}
            onMouseEnter={(e) => showCompactTooltip('Profile & Settings', e.currentTarget)}
            onMouseLeave={() => setTooltip(null)}
            onFocus={(e) => showCompactTooltip('Profile & Settings', e.currentTarget)}
            onBlur={() => setTooltip(null)}
            aria-label="Profile & Settings"
            className="btn-press mx-auto flex h-10 w-10 items-center justify-center rounded-xl border no-underline"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border)',
              color: 'var(--highlight)',
            }}
          >
            <User className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          </NavLink>
        ) : (
          <div className={responsiveTabletRail ? 'hidden lg:block' : 'block'}>
            <SidebarProfileMenu onNavigate={onCloseMobile} />
          </div>
        )}
        {!isCollapsed && responsiveTabletRail && (
          <NavLink
            to="/app/settings/profile"
            onClick={() => {
              setTooltip(null);
              onCloseMobile();
            }}
            onMouseEnter={(e) => showCompactTooltip('Profile & Settings', e.currentTarget)}
            onMouseLeave={() => setTooltip(null)}
            onFocus={(e) => showCompactTooltip('Profile & Settings', e.currentTarget)}
            onBlur={() => setTooltip(null)}
            aria-label="Profile & Settings"
            className="btn-press mx-auto flex h-10 w-10 items-center justify-center rounded-xl border no-underline lg:hidden"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border)',
              color: 'var(--highlight)',
            }}
          >
            <User className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          </NavLink>
        )}
      </div>

      {/* Fixed-position tooltip for compact rail (never clipped by overflow) */}
      {tooltip && effectivelyCompact && (
        <div
          role="tooltip"
          className="sb-floating-tooltip pointer-events-none fixed z-50 rounded-lg border px-2.5 py-1.5 text-xs font-medium whitespace-nowrap"
          style={{
            top: tooltip.top,
            left: tooltip.left,
            transform: 'translateY(-50%)',
          }}
        >
          {tooltip.label}
        </div>
      )}
    </div>
  );
}

export function AppSidebar({
  mobileOpen,
  onCloseMobile,
  collapsed = false,
  onToggleCollapse,
  onChartNavigate,
}: AppSidebarProps) {
  const { user, accounts } = useApp();
  const isAdmin = isAdminEmail(user?.email);
  const isLg = useDesktopRailActive();

  const activeAccountCount = useMemo(
    () => accounts.filter((a) => a.status === 'active').length,
    [accounts]
  );

  const groups = useMemo(
    () => (isAdmin ? [...NAV_GROUPS, ADMIN_GROUP] : NAV_GROUPS),
    [isAdmin]
  );

  useEffect(() => {
    if (!mobileOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseMobile();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [mobileOpen, onCloseMobile]);

  return (
    <>
      <aside
        className={`no-print hidden shrink-0 border-r transition-[width] duration-200 ease-out md:sticky md:top-0 md:block md:h-svh md:self-start ${
          collapsed ? 'md:w-[72px]' : 'md:w-[72px] lg:w-[260px]'
        }`}
        style={{ backgroundColor: 'var(--bg-sidebar)', borderColor: 'var(--border)' }}
      >
        <SidebarNavContent
          groups={groups}
          isCollapsed={collapsed}
          responsiveTabletRail
          isLg={isLg}
          activeAccountCount={activeAccountCount}
          onCloseMobile={onCloseMobile}
          onToggleCollapse={onToggleCollapse}
          onChartNavigate={onChartNavigate}
        />
      </aside>

      {mobileOpen && (
        <div
          className="no-print fixed inset-0 z-40 flex md:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Navigation menu"
        >
          <div
            className="motion-backdrop-enter fixed inset-0 bg-black/55 backdrop-blur-xs"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside
            className="motion-drawer-enter relative z-10 h-svh w-[280px] max-w-[85vw] border-r pb-[env(safe-area-inset-bottom)]"
            style={{ backgroundColor: 'var(--bg-sidebar)', borderColor: 'var(--border)' }}
          >
            <SidebarNavContent
              groups={groups}
              isCollapsed={false}
              responsiveTabletRail={false}
              isLg={false}
              activeAccountCount={activeAccountCount}
              onCloseMobile={onCloseMobile}
              onChartNavigate={onChartNavigate}
              showCloseButton
            />
          </aside>
        </div>
      )}
    </>
  );
}
