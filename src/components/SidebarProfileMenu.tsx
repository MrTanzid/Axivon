import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronUp, CreditCard, LogOut, Monitor, Moon, Settings, Sun } from 'lucide-react';
import { useApp } from '../data/AppContext';
import { updateUserPreferences } from '../data/authData';
import { getEffectiveUserPlan } from '../domain/planLimits';
import type { ThemeMode } from '../types/journal';

const THEME_OPTIONS: { mode: ThemeMode; label: string; icon: typeof Monitor }[] = [
  { mode: 'system', label: 'System', icon: Monitor },
  { mode: 'light', label: 'Light', icon: Sun },
  { mode: 'dark', label: 'Dark', icon: Moon },
];

export function SidebarProfileMenu({ onNavigate }: { onNavigate?: () => void }) {
  const { user, profile, preferences, refresh, signOut } = useApp();
  const currentTheme: ThemeMode = preferences?.theme ?? 'dark';

  function handleThemeSelect(mode: ThemeMode) {
    if (!user || mode === currentTheme) return;
    updateUserPreferences(user.id, { theme: mode });
    refresh();
  }
  const [open, setOpen] = useState(false);
  const [closing, setClosing] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const hoverTimerRef = useRef<number | null>(null);
  const closeTimerRef = useRef<number | null>(null);

  const displayName = profile?.displayName || user?.email?.split('@')[0] || 'Trader';
  const initials = displayName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('') || 'T';
  const plan = getEffectiveUserPlan(profile);

  function clearTimers() {
    if (hoverTimerRef.current) {
      window.clearTimeout(hoverTimerRef.current);
      hoverTimerRef.current = null;
    }
    if (closeTimerRef.current) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  }

  function openMenu() {
    clearTimers();
    setClosing(false);
    setOpen(true);
  }

  function closeMenu() {
    if (!open || closing) return;
    setClosing(true);
    closeTimerRef.current = window.setTimeout(() => {
      setOpen(false);
      setClosing(false);
    }, 160);
  }

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        closeMenu();
      }
    }
    function handleEscape(e: KeyboardEvent) {
      if (e.key === 'Escape') closeMenu();
    }
    if (open) {
      document.addEventListener('mousedown', handleOutside);
      document.addEventListener('keydown', handleEscape);
    }
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [open, closing]);

  useEffect(() => () => clearTimers(), []);

  function handleMouseEnter() {
    if (typeof window !== 'undefined' && window.matchMedia('(hover: hover)').matches) {
      openMenu();
    }
  }

  function handleMouseLeave() {
    if (typeof window !== 'undefined' && window.matchMedia('(hover: hover)').matches) {
      hoverTimerRef.current = window.setTimeout(() => {
        closeMenu();
      }, 140);
    }
  }

  return (
    <div
      ref={containerRef}
      className="relative"
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
    >
      {open && (
        <div
          role="menu"
          className={`absolute bottom-full left-0 right-0 z-40 mb-2 rounded-xl border p-1.5 ${
            closing ? 'motion-popover-up-exit' : 'motion-popover-up-enter'
          }`}
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border)',
          }}
        >
          <div className="mb-1.5 border-b pb-1.5" style={{ borderColor: 'var(--border)' }}>
            <div
              role="radiogroup"
              aria-label="Theme"
              className="grid grid-cols-3 gap-1 rounded-lg p-1"
              style={{ backgroundColor: 'var(--bg-surface)' }}
            >
              {THEME_OPTIONS.map(({ mode, label, icon: Icon }) => {
                const active = currentTheme === mode;
                return (
                  <button
                    key={mode}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => handleThemeSelect(mode)}
                    className="btn-press flex min-h-[38px] items-center justify-center gap-1 rounded-md px-1.5 py-1.5 text-[11px] font-medium transition-colors md:min-h-[30px]"
                    style={{
                      backgroundColor: active ? 'var(--bg-elevated)' : 'transparent',
                      color: active ? 'var(--accent)' : 'var(--text-secondary)',
                    }}
                  >
                    <Icon className="h-3 w-3 shrink-0" aria-hidden="true" />
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <Link
            to="/app/billing"
            role="menuitem"
            onClick={() => {
              closeMenu();
              onNavigate?.();
            }}
            className="surface-row-hover btn-press flex min-h-[44px] w-full items-center justify-between gap-2.5 rounded-lg px-3 py-2 text-sm font-medium no-underline md:min-h-[38px]"
            style={{ color: 'var(--text-primary)' }}
          >
            <span className="flex items-center gap-2.5">
              <CreditCard className="h-4 w-4 shrink-0" strokeWidth={1.6} style={{ color: 'var(--text-secondary)' }} aria-hidden="true" />
              <span>Plan &amp; Billing</span>
            </span>
            <span
              className="rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase"
              style={{
                backgroundColor: getEffectiveUserPlan(profile) === 'pro' ? 'var(--accent-soft)' : 'var(--bg-surface)',
                color: getEffectiveUserPlan(profile) === 'pro' ? 'var(--profit)' : 'var(--text-muted)',
              }}
            >
              {getEffectiveUserPlan(profile)}
            </span>
          </Link>

          <Link
            to="/app/settings/profile"
            role="menuitem"
            onClick={() => {
              closeMenu();
              onNavigate?.();
            }}
            className="surface-row-hover btn-press flex min-h-[44px] w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium no-underline md:min-h-[38px]"
            style={{ color: 'var(--text-primary)' }}
          >
            <Settings className="h-4 w-4 shrink-0" strokeWidth={1.6} style={{ color: 'var(--text-secondary)' }} aria-hidden="true" />
            <span>Settings</span>
          </Link>

          <button
            type="button"
            role="menuitem"
            onClick={() => {
              closeMenu();
              onNavigate?.();
              signOut();
            }}
            className="surface-row-hover flex min-h-[44px] w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm font-medium md:min-h-[38px]"
            style={{ color: 'var(--loss)' }}
          >
            <LogOut className="h-4 w-4 shrink-0" strokeWidth={1.6} aria-hidden="true" />
            <span>Sign out</span>
          </button>
        </div>
      )}

      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => (open && !closing ? closeMenu() : openMenu())}
        className="interactive-card flex min-h-[48px] w-full items-center justify-between gap-2.5 rounded-xl border p-2 text-left transition-colors"
        style={{
          backgroundColor: open && !closing ? 'var(--bg-elevated)' : 'var(--bg-surface)',
          borderColor: open && !closing ? 'var(--highlight-border)' : 'var(--border)',
        }}
      >
        <div className="flex min-w-0 items-center gap-2.5">
          <div
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border text-xs font-semibold tracking-tight"
            style={{
              backgroundColor: 'var(--accent-soft)',
              borderColor: 'var(--highlight-border)',
              color: 'var(--highlight)',
            }}
            aria-hidden="true"
          >
            {initials}
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="truncate text-[13px] font-semibold tracking-[-0.01em]" style={{ color: 'var(--text-primary)' }}>
                {displayName}
              </span>
              {plan === 'pro' && (
                <span
                  className="shrink-0 rounded px-1.5 py-[1px] text-[10px] font-semibold"
                  style={{
                    backgroundColor: 'var(--accent-soft)',
                    color: 'var(--highlight)',
                  }}
                >
                  Pro
                </span>
              )}
            </div>
            {user?.email && (
              <div className="truncate text-[11.5px]" style={{ color: 'var(--text-muted)' }}>
                {user.email}
              </div>
            )}
          </div>
        </div>

        <ChevronUp
          className="h-4 w-4 shrink-0 transition-transform duration-200"
          style={{
            color: 'var(--text-muted)',
            transform: open && !closing ? 'rotate(180deg)' : 'rotate(0deg)',
          }}
          aria-hidden="true"
        />
      </button>
    </div>
  );
}
