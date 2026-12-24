import React, { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import type { TagCategory } from '../types/journal';
import { SelectMenu } from './SelectMenu';

interface TagFormModalProps {
  open: boolean;
  onSave: (name: string, category: TagCategory) => void;
  onClose: () => void;
}

const CATEGORY_OPTIONS: Array<{ value: TagCategory; label: string; dotColor: string }> = [
  { value: 'setup', label: 'Setup', dotColor: 'var(--accent)' },
  { value: 'mistake', label: 'Mistake', dotColor: 'var(--loss)' },
  { value: 'emotion', label: 'Emotion', dotColor: 'var(--highlight)' },
  { value: 'custom', label: 'Custom', dotColor: 'var(--signal)' },
];

export function TagFormModal({ open, onSave, onClose }: TagFormModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [name, setName] = useState('');
  const [category, setCategory] = useState<TagCategory>('setup');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setName('');
    setCategory('setup');
    setError(null);
  }, [open]);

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
    const clean = name.trim();
    if (!clean) {
      setError('Tag name is required.');
      return;
    }
    try {
      onSave(clean, category);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create tag.');
    }
  }

  return (
    <dialog
      ref={dialogRef}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      aria-labelledby="tag-modal-title"
      className="motion-modal-panel m-auto w-[min(460px,calc(100vw-2rem))] overflow-visible rounded-2xl border p-0 backdrop:bg-black/65"
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: 'var(--border-strong)',
        color: 'var(--text-primary)',
      }}
    >
      <form onSubmit={handleSubmit} className="space-y-5 p-6">
        <div className="flex items-center justify-between">
          <h2 id="tag-modal-title" className="text-lg font-semibold">
            New Review Tag
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg p-1.5"
            style={{ color: 'var(--text-secondary)' }}
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {error && (
          <div
            role="alert"
            className="rounded-xl border px-3 py-2 text-xs"
            style={{ backgroundColor: 'var(--loss-bg)', borderColor: 'var(--loss)', color: 'var(--loss)' }}
          >
            {error}
          </div>
        )}

        <div>
          <label htmlFor="tag-name-input" className="mb-1.5 block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
            Tag Name *
          </label>
          <input
            id="tag-name-input"
            type="text"
            required
            placeholder="e.g. A+ Setup, FOMO, News Spike"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="h-10 w-full rounded-xl border px-3.5 text-sm"
            style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
          />
        </div>

        <SelectMenu
          id="tag-category-select"
          label="Category"
          value={category}
          onChange={(v) => setCategory(v as TagCategory)}
          options={CATEGORY_OPTIONS}
        />

        <div className="flex items-center justify-end gap-2.5 border-t pt-4" style={{ borderColor: 'var(--border)' }}>
          <button
            type="button"
            onClick={onClose}
            className="btn-press h-10 rounded-xl border px-4 text-sm font-medium"
            style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg-elevated)', color: 'var(--text-primary)' }}
          >
            Cancel
          </button>
          <button
            type="submit"
            className="btn-press h-10 rounded-xl px-5 text-sm font-semibold"
            style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
          >
            Create Tag
          </button>
        </div>
      </form>
    </dialog>
  );
}
