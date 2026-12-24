import React, { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useApp } from '../data/AppContext';
import { AppSidebar } from './AppSidebar';
import { TopHeader } from './TopHeader';
import { ToastList } from './ToastList';
import { SeoHead } from './SeoHead';

const SIDEBAR_STORAGE_KEY = 'axivon_sidebar_collapsed';

export function AppShell({ children }: { children: React.ReactNode }) {
  const { resolvedTheme } = useApp();
  const { pathname } = useLocation();
  const shellRef = useRef<HTMLDivElement>(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem(SIDEBAR_STORAGE_KEY) === '1';
    } catch {
      return false;
    }
  });
  const isChartRoute = pathname === '/app/charts' || pathname.startsWith('/app/charts/');
  const [chartSidebarExpanded, setChartSidebarExpanded] = useState(false);

  // Automatically minimize the sidebar whenever the user navigates to Charts
  useEffect(() => {
    if (isChartRoute) {
      setChartSidebarExpanded(false);
    }
  }, [isChartRoute]);

  const effectiveCollapsed = isChartRoute ? !chartSidebarExpanded : collapsed;

  useEffect(() => {
    const el = shellRef.current;
    if (!el) return;
    el.classList.add('theme-switching');
    void el.offsetHeight;
    const raf = window.requestAnimationFrame(() => {
      el.classList.remove('theme-switching');
    });
    return () => window.cancelAnimationFrame(raf);
  }, [resolvedTheme]);

  function toggleCollapsed() {
    if (isChartRoute) {
      setChartSidebarExpanded((prev) => !prev);
      return;
    }
    setCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(SIDEBAR_STORAGE_KEY, next ? '1' : '0');
      } catch {
        // Ignore storage errors in restricted environments.
      }
      return next;
    });
  }

  return (
    <div
      ref={shellRef}
      data-theme={resolvedTheme}
      className={`flex w-full overflow-x-clip ${isChartRoute ? 'h-svh overflow-hidden' : 'min-h-svh'}`}
      style={{ backgroundColor: 'var(--bg-app)', color: 'var(--text-primary)' }}
    >
      <SeoHead
        title="Client Area | AXIVON Trade Journal"
        description="Private trading journal client area."
        path="/app/dashboard"
        noindex
      />
      <AppSidebar
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
        collapsed={effectiveCollapsed}
        onToggleCollapse={toggleCollapsed}
        onChartNavigate={() => setChartSidebarExpanded(false)}
      />
      <div className="flex min-w-0 flex-1 flex-col">
        {!isChartRoute && <TopHeader onOpenMobileNav={() => setMobileOpen(true)} />}
        <main
          className={
            isChartRoute
              ? 'min-h-0 w-full flex-1 overflow-hidden p-0'
              : 'mx-auto w-full max-w-[1440px] flex-1 px-4 py-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:px-6 sm:py-5 lg:px-7 lg:py-6'
          }
        >
          {children}
        </main>
      </div>
      <ToastList />
    </div>
  );
}
