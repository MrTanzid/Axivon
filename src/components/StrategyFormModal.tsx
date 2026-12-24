import React, { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import type { Strategy } from '../types/journal';

interface StrategyFormValues {
  name: string;
  description: string | null;
  entryRules: string | null;
  exitRules: string | null;
  colorKey: string;
}

interface StrategyFormModalProps {
  open: boolean;
  initial?: Strategy | null;
  onSave: (values: StrategyFormValues) => void;
  onClose: () => void;
}

const COLOR_OPTIONS = [
  { key: 'emerald', label: 'Mint', css: 'var(--accent)' },
  { key: 'amber', label: 'Amber', css: 'var(--highlight)' },
  { key: 'blue', label: 'Blue', css: 'var(--signal)' },
  { key: 'rose', label: 'Rose', css: 'var(--loss)' },
  { key: 'slate', label: 'Neutral', css: 'var(--text-secondary)' },
];

export function StrategyFormModal({ open, initial, onSave, onClose }: StrategyFormModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [entryRules, setEntryRules] = useState('');
  const [exitRules, setExitRules] = useState('');
  const [colorKey, setColorKey] = useState('emerald');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setName(initial?.name ?? '');
    setDescription(initial?.description ?? '');
    setEntryRules(initial?.entryRules ?? '');
    setExitRules(initial?.exitRules ?? '');
    setColorKey(initial?.colorKey ?? 'emerald');
    setError(null);
  }, [open, initial]);

  useEffect(() => {
    const el = dialogRef.current;
    if (!el) return;
    if (open && !el.open) el.showModal();
    if (!open && el.open) el.close();
  }, [open]);

  if (!open) return null;

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!name.trim()) {
      setError('Strategy name is required.');
      return;
    }
    try {
      onSave({
        name: name.trim(),
        description: description.trim() || null,
        entryRules: entryRules.trim() || null,
        exitRules: exitRules.trim() || null,
        colorKey,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save strategy.');
    }
  }

  const inputStyle = {
    backgroundColor: 'var(--bg-input)',
    borderColor: 'var(--border)',
    color: 'var(--text-primary)',
  };

  return (
    <dialog
      ref={dialogRef}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      className="motion-dialog-enter m-auto w-full max-w-lg rounded-2xl border p-6 backdrop:bg-black/65"
      style={{
        backgroundColor: 'var(--bg-elevated)',
        borderColor: 'var(--border-strong)',
        color: 'var(--text-primary)',
      }}
    >
      <div className="mb-5 flex items-center justify-between gap-3">
        <h2 className="text-base font-semibold">
          {initial ? `Edit ${initial.name}` : 'New Strategy Playbook'}
        </h2>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close modal"
          className="rounded-xl p-1.5 hover:opacity-80"
          style={{ color: 'var(--text-secondary)' }}
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {error && (
        <div
          role="alert"
          className="mb-4 rounded-xl border px-3.5 py-2.5 text-xs"
          style={{ backgroundColor: 'var(--loss-bg)', borderColor: 'var(--loss)', color: 'var(--loss)' }}
        >
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="st-modal-name" className="mb-1.5 block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
            Playbook Name *
          </label>
          <input
            id="st-modal-name"
            type="text"
            required
            placeholder="e.g. London Session Liquidity Sweep"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full rounded-xl border px-3.5 py-2 text-sm"
            style={inputStyle}
          />
        </div>

        <div>
          <span className="mb-1.5 block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
            Marker Color
          </span>
          <div className="flex flex-wrap gap-2">
            {COLOR_OPTIONS.map((c) => {
              const selected = colorKey === c.key;
              return (
                <button
                  key={c.key}
                  type="button"
                  onClick={() => setColorKey(c.key)}
                  className="inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium"
                  style={{
                    borderColor: selected ? 'var(--border-strong)' : 'var(--border)',
                    backgroundColor: selected ? 'var(--bg-surface)' : 'transparent',
                    color: selected ? 'var(--text-primary)' : 'var(--text-secondary)',
                  }}
                >
                  <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: c.css }} aria-hidden="true" />
                  <span>{c.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <label htmlFor="st-modal-desc" className="mb-1.5 block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
            Summary
          </label>
          <textarea
            id="st-modal-desc"
            rows={2}
            placeholder="Market conditions and thesis..."
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full rounded-xl border px-3.5 py-2 text-sm"
            style={inputStyle}
          />
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="st-modal-entry" className="mb-1.5 block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
              Entry Rules
            </label>
            <textarea
              id="st-modal-entry"
              rows={3}
              placeholder="Confirmation, session, trigger..."
              value={entryRules}
              onChange={(e) => setEntryRules(e.target.value)}
              className="w-full rounded-xl border px-3.5 py-2 text-sm"
              style={inputStyle}
            />
          </div>
          <div>
            <label htmlFor="st-modal-exit" className="mb-1.5 block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
              Exit Rules
            </label>
            <textarea
              id="st-modal-exit"
              rows={3}
              placeholder="Invalidation, targets, trailing..."
              value={exitRules}
              onChange={(e) => setExitRules(e.target.value)}
              className="w-full rounded-xl border px-3.5 py-2 text-sm"
              style={inputStyle}
            />
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="btn-press rounded-xl border px-4 py-2 text-sm font-medium"
            style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg-surface)', color: 'var(--text-primary)' }}
          >
            Cancel
          </button>
          <button
            type="submit"
            className="btn-press rounded-xl px-4 py-2 text-sm font-medium"
            style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
          >
            {initial ? 'Save Changes' : 'Create Strategy'}
          </button>
        </div>
      </form>
    </dialog>
  );
}
