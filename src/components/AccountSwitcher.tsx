import { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, Layers } from 'lucide-react';
import { useApp } from '../data/AppContext';

export function AccountSwitcher() {
  const { accounts, activeAccountId, setActiveAccountId } = useApp();
  const activeAccounts = accounts.filter((a) => a.status === 'active');
  const [open, setOpen] = useState(false);
  const [closing, setClosing] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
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
  }, [open]);

  function openMenu() {
    setClosing(false);
    setOpen(true);
  }

  function closeMenu() {
    if (!open || closing) return;
    setClosing(true);
    window.setTimeout(() => {
      setOpen(false);
      setClosing(false);
    }, 160);
  }

  function selectAccount(id: string | 'all') {
    setActiveAccountId(id);
    closeMenu();
  }

  if (accounts.length === 0) {
    return (
      <div
        className="inline-flex h-[42px] items-center gap-2 rounded-xl border px-3 text-sm font-medium sm:h-10"
        style={{
          borderColor: 'var(--border)',
          backgroundColor: 'var(--bg-surface)',
          color: 'var(--text-muted)',
        }}
      >
        <Layers className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>No accounts yet</span>
      </div>
    );
  }

  const current = activeAccounts.find((a) => a.id === activeAccountId);
  const triggerLabel = current
    ? `${current.name} (${current.currency})`
    : 'All Accounts (By Currency)';

  return (
    <div ref={wrapperRef} className="relative">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="Select active account scope"
        onClick={() => (open ? closeMenu() : openMenu())}
        className="inline-flex h-[42px] items-center gap-2 rounded-xl border px-3 text-sm font-medium sm:h-10"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: open ? 'var(--accent)' : 'var(--border)',
          color: 'var(--text-primary)',
        }}
      >
        <Layers className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--accent)' }} aria-hidden="true" />
        <span className="max-w-36 truncate sm:max-w-56 md:max-w-64">{triggerLabel}</span>
        <ChevronDown
          className="h-3.5 w-3.5 shrink-0 transition-transform duration-150"
          style={{
            color: 'var(--text-secondary)',
            transform: open && !closing ? 'rotate(180deg)' : 'rotate(0deg)',
          }}
          aria-hidden="true"
        />
      </button>

      {open && (
        <div
          role="menu"
          className={`absolute left-0 z-40 mt-2 w-72 max-w-[calc(100vw-2rem)] rounded-2xl border p-1.5 ${
            closing ? 'motion-popover-exit' : 'motion-popover-enter'
          }`}
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border)',
          }}
        >
          <button
            type="button"
            role="menuitemradio"
            aria-checked={activeAccountId === 'all'}
            onClick={() => selectAccount('all')}
            className="flex min-h-[44px] w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm"
            style={{
              backgroundColor: activeAccountId === 'all' ? 'var(--accent-soft)' : 'transparent',
              color: activeAccountId === 'all' ? 'var(--accent)' : 'var(--text-primary)',
            }}
          >
            <div>
              <div className="font-medium">All Accounts</div>
              <div className="text-xs" style={{ color: 'var(--text-muted)' }}>
                Grouped separately by currency
              </div>
            </div>
            {activeAccountId === 'all' && <Check className="h-4 w-4 shrink-0" />}
          </button>

          <div className="my-1 border-t" style={{ borderColor: 'var(--border)' }} />

          {activeAccounts.map((acc) => {
            const selected = activeAccountId === acc.id;
            return (
              <button
                key={acc.id}
                type="button"
                role="menuitemradio"
                aria-checked={selected}
                onClick={() => selectAccount(acc.id)}
                className="flex min-h-[44px] w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm"
                style={{
                  backgroundColor: selected ? 'var(--accent-soft)' : 'transparent',
                  color: selected ? 'var(--accent)' : 'var(--text-primary)',
                }}
              >
                <span className="truncate font-medium">
                  {acc.name} ({acc.currency})
                </span>
                {selected && <Check className="h-4 w-4 shrink-0" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
