import { Pencil, Trash2 } from 'lucide-react';
import type { JournalEntry } from '../types/journal';

interface JournalEntryCardProps {
  entry: JournalEntry;
  accountName: string;
  onEdit: (entry: JournalEntry) => void;
  onDelete: (entry: JournalEntry) => void;
}

export function JournalEntryCard({
  entry,
  accountName,
  onEdit,
  onDelete,
}: JournalEntryCardProps) {
  return (
    <article
      className="interactive-card flex flex-col justify-between rounded-2xl border p-4 sm:p-6"
      style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border)' }}
    >
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-base font-semibold tracking-tight tabular-nums">
              {entry.entryDate}
            </span>
            <span
              className="rounded-lg px-2.5 py-0.5 text-xs font-medium"
              style={{ backgroundColor: 'var(--bg-elevated)', color: 'var(--text-secondary)' }}
            >
              {accountName}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 text-xs font-medium">
            {entry.mood && (
              <span
                className="rounded-lg px-2.5 py-0.5"
                style={{ backgroundColor: 'var(--signal-soft)', color: 'var(--signal)' }}
              >
                {entry.mood}
              </span>
            )}
            {entry.disciplineScore && (
              <span
                className="rounded-lg px-2.5 py-0.5 tabular-nums"
                style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
              >
                {entry.disciplineScore}/5 discipline
              </span>
            )}
          </div>
        </div>

        <p
          className="mt-4 whitespace-pre-wrap text-sm leading-relaxed"
          style={{ color: 'var(--text-secondary)' }}
        >
          {entry.content}
        </p>
      </div>

      <div
        className="mt-5 flex items-center gap-2 border-t pt-4 sm:justify-end"
        style={{ borderColor: 'var(--border)' }}
      >
        <button
          type="button"
          onClick={() => onEdit(entry)}
          className="btn-press inline-flex h-[40px] flex-1 items-center justify-center gap-1.5 rounded-xl border px-3.5 text-xs font-medium sm:h-9 sm:flex-none"
          style={{
            borderColor: 'var(--border-strong)',
            backgroundColor: 'var(--bg-elevated)',
            color: 'var(--text-primary)',
          }}
        >
          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Edit</span>
        </button>
        <button
          type="button"
          onClick={() => onDelete(entry)}
          aria-label={`Delete reflection for ${entry.entryDate}`}
          className="btn-press inline-flex h-[40px] flex-1 items-center justify-center gap-1.5 rounded-xl border px-3 text-xs font-medium sm:h-9 sm:flex-none"
          style={{
            borderColor: 'var(--border)',
            backgroundColor: 'var(--loss-bg)',
            color: 'var(--loss)',
          }}
        >
          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Delete</span>
        </button>
      </div>
    </article>
  );
}
