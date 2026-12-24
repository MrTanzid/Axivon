import { useState } from 'react';
import { AlertCircle, AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';
import { useApp } from '../data/AppContext';

export function ToastList() {
  const { toasts, dismissToast } = useApp();
  const [exitingIds, setExitingIds] = useState<string[]>([]);

  if (toasts.length === 0) return null;

  function handleDismiss(id: string) {
    if (exitingIds.includes(id)) return;
    setExitingIds((prev) => [...prev, id]);
    window.setTimeout(() => {
      dismissToast(id);
      setExitingIds((prev) => prev.filter((x) => x !== id));
    }, 175);
  }

  return (
    <div
      className="fixed inset-x-3 bottom-3 z-50 flex flex-col gap-2 pb-[env(safe-area-inset-bottom)] sm:inset-x-auto sm:right-4 sm:bottom-4 sm:w-full sm:max-w-sm"
      aria-live="polite"
    >
      {toasts.map((toast) => {
        const isExiting = exitingIds.includes(toast.id);
        const icon =
          toast.tone === 'success' ? (
            <CheckCircle2
              className="motion-success-pulse h-4 w-4 shrink-0"
              style={{ color: 'var(--profit)' }}
            />
          ) : toast.tone === 'error' ? (
            <AlertCircle className="h-4 w-4 shrink-0" style={{ color: 'var(--loss)' }} />
          ) : toast.tone === 'warning' ? (
            <AlertTriangle className="h-4 w-4 shrink-0" style={{ color: 'var(--warning)' }} />
          ) : (
            <Info className="h-4 w-4 shrink-0" style={{ color: 'var(--info)' }} />
          );

        return (
          <div
            key={toast.id}
            className={`flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-sm ${
              isExiting ? 'motion-toast-exit' : 'motion-toast-enter'
            }`}
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border)',
              color: 'var(--text-primary)',
            }}
          >
            <div className="flex min-w-0 items-center gap-2.5">
              {icon}
              <span className="line-clamp-2 break-words">{toast.title}</span>
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              {toast.actionLabel && toast.onAction && (
                <button
                  type="button"
                  onClick={() => {
                    toast.onAction?.();
                    handleDismiss(toast.id);
                  }}
                  className="rounded-md px-2 py-1 text-xs font-semibold"
                  style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
                >
                  {toast.actionLabel}
                </button>
              )}
              <button
                type="button"
                onClick={() => handleDismiss(toast.id)}
                aria-label="Dismiss notification"
                className="rounded p-1 hover:opacity-80"
                style={{ color: 'var(--text-muted)' }}
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}
