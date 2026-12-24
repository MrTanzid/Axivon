import { useEffect, useRef, useState } from 'react';
import { AlertTriangle } from 'lucide-react';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  onConfirm: () => void | Promise<void>;
  onCancel: () => void;
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  destructive = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [visible, setVisible] = useState(open);
  const [closing, setClosing] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (open) {
      setVisible(true);
      setClosing(false);
      setSubmitting(false);
    } else if (visible) {
      setClosing(true);
      const timer = window.setTimeout(() => {
        setVisible(false);
        setClosing(false);
        setSubmitting(false);
      }, 190);
      return () => window.clearTimeout(timer);
    }
  }, [open]);

  async function handleConfirmClick() {
    if (submitting) return;
    setSubmitting(true);
    try {
      await onConfirm();
    } finally {
      setSubmitting(false);
    }
  }

  useEffect(() => {
    const el = dialogRef.current;
    if (!el) return;
    if (visible && !el.open) el.showModal();
    if (!visible && el.open) el.close();
  }, [visible]);

  if (!visible) return null;

  return (
    <dialog
      ref={dialogRef}
      onCancel={(e) => {
        e.preventDefault();
        onCancel();
      }}
      className={`m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl border p-5 backdrop:bg-black/60 sm:p-6 ${
        closing ? 'motion-dialog-exit' : 'motion-dialog-enter'
      }`}
      style={{
        backgroundColor: 'var(--bg-elevated)',
        borderColor: 'var(--border)',
        color: 'var(--text-primary)',
      }}
    >
      <div className="flex items-start gap-3">
        {destructive && (
          <div
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg"
            style={{ backgroundColor: 'var(--loss-bg)', color: 'var(--loss)' }}
          >
            <AlertTriangle className="h-4 w-4" aria-hidden="true" />
          </div>
        )}
        <div>
          <h2 className="text-base font-semibold">
            {destructive ? `Permanent action: ${title}` : title}
          </h2>
          <p className="mt-1.5 text-sm" style={{ color: 'var(--text-secondary)' }}>
            {description}
          </p>
        </div>
      </div>

      <div className="mt-5 flex flex-col-reverse gap-2 sm:mt-6 sm:flex-row sm:justify-end">
        <button
          type="button"
          disabled={submitting}
          onClick={onCancel}
          className="btn-press inline-flex h-[44px] w-full items-center justify-center rounded-xl border px-4 text-sm font-medium disabled:opacity-50 sm:h-10 sm:w-auto"
          style={{
            borderColor: 'var(--border)',
            backgroundColor: 'var(--bg-surface)',
            color: 'var(--text-primary)',
          }}
        >
          {cancelLabel}
        </button>
        <button
          type="button"
          disabled={submitting}
          onClick={() => void handleConfirmClick()}
          className="btn-press inline-flex h-[44px] w-full items-center justify-center rounded-xl px-4 text-sm font-medium disabled:opacity-50 sm:h-10 sm:w-auto"
          style={{
            backgroundColor: destructive ? 'var(--loss)' : 'var(--accent)',
            color: destructive ? 'var(--loss-fg)' : 'var(--accent-fg)',
          }}
        >
          {submitting ? (destructive ? 'Deleting...' : 'Working...') : confirmLabel}
        </button>
      </div>
    </dialog>
  );
}
