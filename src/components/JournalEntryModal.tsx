import React, { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { EMOTION_OPTIONS } from '../domain/validation';
import type { AccountProfile, JournalEntry } from '../types/journal';

interface JournalEntryModalProps {
  open: boolean;
  initial?: JournalEntry | null;
  defaultAccountId: string;
  accounts: AccountProfile[];
  onSave: (values: {
    id?: string;
    accountId: string | null;
    entryDate: string;
    mood: string | null;
    disciplineScore: number | null;
    content: string;
  }) => void;
  onClose: () => void;
}

export function JournalEntryModal({
  open,
  initial,
  defaultAccountId,
  accounts,
  onSave,
  onClose,
}: JournalEntryModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [entryDate, setEntryDate] = useState('');
  const [accountId, setAccountId] = useState('');
  const [mood, setMood] = useState('');
  const [discipline, setDiscipline] = useState<number | null>(null);
  const [content, setContent] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setEntryDate(initial?.entryDate ?? new Date().toISOString().slice(0, 10));
    setAccountId(initial?.accountId ?? defaultAccountId);
    setMood(initial?.mood ?? '');
    setDiscipline(initial?.disciplineScore ?? null);
    setContent(initial?.content ?? '');
    setError(null);
  }, [open, initial, defaultAccountId]);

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
    if (!content.trim()) {
      setError('Write your reflection before saving.');
      return;
    }
    try {
      onSave({
        id: initial?.id,
        accountId: accountId || null,
        entryDate,
        mood: mood || null,
        disciplineScore: discipline,
        content: content.trim(),
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save entry.');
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
      className="motion-dialog-enter m-auto w-full max-w-xl rounded-2xl border p-6 backdrop:bg-black/65"
      style={{
        backgroundColor: 'var(--bg-elevated)',
        borderColor: 'var(--border-strong)',
        color: 'var(--text-primary)',
      }}
    >
      <div className="mb-5 flex items-center justify-between gap-3">
        <h2 className="text-base font-semibold">
          {initial ? `Edit Reflection (${initial.entryDate})` : 'New Daily Reflection'}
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
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="jm-date" className="mb-1.5 block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
              Date
            </label>
            <input
              id="jm-date"
              type="date"
              required
              value={entryDate}
              onChange={(e) => setEntryDate(e.target.value)}
              className="h-10 w-full rounded-xl border px-3 text-sm"
              style={inputStyle}
            />
          </div>
          <div>
            <label htmlFor="jm-acc" className="mb-1.5 block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
              Account Scope
            </label>
            <select
              id="jm-acc"
              value={accountId}
              onChange={(e) => setAccountId(e.target.value)}
              className="h-10 w-full rounded-xl border px-3 text-sm"
              style={inputStyle}
            >
              <option value="">General Journal</option>
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>{a.name} ({a.currency})</option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <span className="mb-1.5 block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
            Session Mindset / Mood
          </span>
          <div className="flex flex-wrap gap-1.5">
            {EMOTION_OPTIONS.map((opt) => {
              const active = mood === opt;
              return (
                <button
                  key={opt}
                  type="button"
                  onClick={() => setMood(active ? '' : opt)}
                  className="rounded-xl border px-2.5 py-1 text-xs font-medium transition-colors"
                  style={{
                    borderColor: active ? 'var(--accent)' : 'var(--border)',
                    backgroundColor: active ? 'var(--accent-soft)' : 'var(--bg-input)',
                    color: active ? 'var(--accent)' : 'var(--text-secondary)',
                  }}
                >
                  {opt}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <span className="mb-1.5 block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
            Rule Discipline Score
          </span>
          <div className="grid grid-cols-5 gap-2">
            {[1, 2, 3, 4, 5].map((n) => {
              const active = discipline === n;
              return (
                <button
                  key={n}
                  type="button"
                  onClick={() => setDiscipline(active ? null : n)}
                  className="btn-press h-11 rounded-xl border px-1 text-xs font-semibold tabular-nums sm:h-9"
                  style={{
                    borderColor: active ? 'var(--accent)' : 'var(--border)',
                    backgroundColor: active ? 'var(--accent-soft)' : 'var(--bg-input)',
                    color: active ? 'var(--accent)' : 'var(--text-secondary)',
                  }}
                >
                  {n} / 5
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <label htmlFor="jm-text" className="mb-1.5 block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
            Reflection *
          </label>
          <textarea
            id="jm-text"
            rows={5}
            required
            placeholder="Pre-session plan, execution observations, rule adherence, and takeaways..."
            value={content}
            onChange={(e) => setContent(e.target.value)}
            className="w-full rounded-xl border px-3.5 py-2.5 text-sm leading-relaxed"
            style={inputStyle}
          />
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
            className="btn-press rounded-xl px-5 py-2 text-sm font-semibold"
            style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
          >
            {initial ? 'Save Changes' : 'Save Reflection'}
          </button>
        </div>
      </form>
    </dialog>
  );
}
