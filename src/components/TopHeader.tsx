import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Menu, Plus, RefreshCw, WifiOff } from 'lucide-react';
import { useApp } from '../data/AppContext';
import { AccountSwitcher } from './AccountSwitcher';

interface TopHeaderProps {
  onOpenMobileNav: () => void;
}

export function TopHeader({ onOpenMobileNav }: TopHeaderProps) {
  const { refresh, pushToast } = useApp();
  const [lastUpdated, setLastUpdated] = useState<string>(() =>
    new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  );
  const [offline, setOffline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? !navigator.onLine : false
  );

  useEffect(() => {
    const goOffline = () => setOffline(true);
    const goOnline = () => setOffline(false);
    window.addEventListener('offline', goOffline);
    window.addEventListener('online', goOnline);
    return () => {
      window.removeEventListener('offline', goOffline);
      window.removeEventListener('online', goOnline);
    };
  }, []);

  function handleRefresh() {
    refresh();
    setLastUpdated(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
    pushToast('Workspace metrics refreshed.', 'info');
  }

  return (
    <header
      className="no-print sticky top-0 z-30 h-16 w-full border-b"
      style={{ backgroundColor: 'var(--bg-sidebar)', borderColor: 'var(--border)' }}
    >
      <div className="mx-auto flex h-full w-full max-w-[1440px] items-center justify-between gap-2 px-4 sm:gap-3 sm:px-6 lg:px-7">
        <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-3">
          <button
            type="button"
            onClick={onOpenMobileNav}
            className="btn-press flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-xl border sm:h-10 sm:w-10 md:hidden"
            aria-label="Open navigation"
            style={{
              borderColor: 'var(--border)',
              backgroundColor: 'var(--bg-surface)',
              color: 'var(--text-primary)',
            }}
          >
            <Menu className="h-4 w-4" />
          </button>

          <div className="min-w-0">
            <AccountSwitcher />
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {offline && (
            <span
              className="inline-flex h-[42px] items-center gap-1.5 rounded-xl border px-2.5 text-xs font-medium sm:h-10"
              style={{
                borderColor: 'var(--warning)',
                backgroundColor: 'var(--warning-bg)',
                color: 'var(--warning)',
              }}
              title="Offline mode: local changes still save in this browser."
            >
              <WifiOff className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Offline</span>
            </span>
          )}
          <button
            type="button"
            onClick={handleRefresh}
            className="btn-press inline-flex h-[42px] w-[42px] items-center justify-center rounded-xl border sm:h-10 sm:w-10"
            style={{
              borderColor: 'var(--border)',
              backgroundColor: 'var(--bg-surface)',
              color: 'var(--text-secondary)',
            }}
            title={`Refresh ledger (synced ${lastUpdated})`}
            aria-label="Refresh workspace metrics"
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
          </button>
          <Link
            to="/app/trades/new"
            className="btn-press inline-flex h-[42px] items-center gap-1.5 rounded-xl px-3.5 text-sm font-medium whitespace-nowrap no-underline sm:h-10 sm:px-4"
            style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
          >
            <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline">Add Trade</span>
            <span className="sm:hidden">Add</span>
          </Link>
        </div>
      </div>
    </header>
  );
}
