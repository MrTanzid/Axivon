import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { MoreHorizontal } from 'lucide-react';

export interface RowActionItem {
  label: string;
  icon?: React.ComponentType<{ className?: string; 'aria-hidden'?: boolean }>;
  to?: string;
  onClick?: () => void;
  tone?: 'default' | 'danger' | 'accent';
}

interface RowActionMenuProps {
  ariaLabel: string;
  items: RowActionItem[];
}

export function RowActionMenu({ ariaLabel, items }: RowActionMenuProps) {
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<{ top: number; left: number; openUp: boolean }>({
    top: 0,
    left: 0,
    openUp: false,
  });
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  function updatePosition() {
    const btn = buttonRef.current;
    if (!btn) return;
    const rect = btn.getBoundingClientRect();
    const menuWidth = 176;
    const estimatedHeight = items.length * 36 + 12;
    const spaceBelow = window.innerHeight - rect.bottom;
    const openUp = spaceBelow < estimatedHeight + 12 && rect.top > estimatedHeight + 12;

    setCoords({
      top: openUp ? rect.top - 4 : rect.bottom + 4,
      left: Math.max(8, Math.min(window.innerWidth - menuWidth - 8, rect.right - menuWidth)),
      openUp,
    });
  }

  useEffect(() => {
    if (!open) return;
    updatePosition();

    function onDocPointerDown(e: MouseEvent) {
      const target = e.target as Node;
      if (
        buttonRef.current?.contains(target) ||
        menuRef.current?.contains(target)
      ) {
        return;
      }
      setOpen(false);
    }
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') setOpen(false);
    }
    function onScrollOrResize() {
      setOpen(false);
    }

    document.addEventListener('mousedown', onDocPointerDown);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('scroll', onScrollOrResize, true);
    window.addEventListener('resize', onScrollOrResize);
    return () => {
      document.removeEventListener('mousedown', onDocPointerDown);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('scroll', onScrollOrResize, true);
      window.removeEventListener('resize', onScrollOrResize);
    };
  }, [open, items.length]);

  return (
    <div className="relative inline-flex justify-end">
      <button
        ref={buttonRef}
        type="button"
        aria-label={ariaLabel}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={(e) => {
          e.stopPropagation();
          setOpen((prev) => !prev);
        }}
        className="btn-press inline-flex h-8 w-8 items-center justify-center rounded-lg border border-transparent transition-colors hover:border-[var(--border)] hover:bg-[var(--bg-elevated)]"
        style={{ color: 'var(--text-secondary)' }}
      >
        <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
      </button>

      {open &&
        createPortal(
          <div
            ref={menuRef}
            role="menu"
            className="motion-popover-enter fixed z-[9999] w-44 overflow-hidden rounded-xl border p-1"
            style={{
              top: coords.top,
              left: coords.left,
              transform: coords.openUp ? 'translateY(-100%)' : undefined,
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-strong)',
            }}
          >
            {items.map((item) => {
              const Icon = item.icon;
              const color =
                item.tone === 'danger'
                  ? 'var(--loss)'
                  : item.tone === 'accent'
                    ? 'var(--signal)'
                    : 'var(--text-primary)';

              if (item.to) {
                return (
                  <Link
                    key={item.label}
                    to={item.to}
                    role="menuitem"
                    onClick={(e) => {
                      e.stopPropagation();
                      setOpen(false);
                    }}
                    className="surface-row-hover flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs font-medium no-underline"
                    style={{ color }}
                  >
                    {Icon && <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden={true} />}
                    <span>{item.label}</span>
                  </Link>
                );
              }

              return (
                <button
                  key={item.label}
                  type="button"
                  role="menuitem"
                  onClick={(e) => {
                    e.stopPropagation();
                    setOpen(false);
                    item.onClick?.();
                  }}
                  className="surface-row-hover flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs font-medium"
                  style={{ color }}
                >
                  {Icon && <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden={true} />}
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>,
          document.body
        )}
    </div>
  );
}
