import { useMemo, useState } from 'react';
import { BookOpen, Plus, Search } from 'lucide-react';
import { useApp } from '../data/AppContext';
import {
  deleteJournalEntry,
  listJournalEntries,
  saveJournalEntry,
} from '../data/journalAttachmentData';
import type { JournalEntry } from '../types/journal';
import { PageHeader } from '../components/MetricCard';
import { EmptyState } from '../components/EmptyState';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { JournalEntryCard } from '../components/JournalEntryCard';
import { JournalEntryModal } from '../components/JournalEntryModal';

export function JournalPage() {
  const { user, accounts, activeAccountId, pushToast } = useApp();
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<JournalEntry | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<JournalEntry | null>(null);
  const [tick, setTick] = useState(0);

  const entries = useMemo(
    () => (user ? listJournalEntries(user.id, activeAccountId) : []),
    [user, activeAccountId, tick]
  );

  const visibleEntries = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return entries;
    return entries.filter(
      (e) =>
        e.content.toLowerCase().includes(q) ||
        (e.mood ?? '').toLowerCase().includes(q) ||
        e.entryDate.includes(q)
    );
  }, [entries, search]);

  if (!user) return null;

  const accountMap = new Map(accounts.map((a) => [a.id, a.name]));
  const defaultAccountId = activeAccountId !== 'all' ? activeAccountId : '';

  function handleSave(values: {
    id?: string;
    accountId: string | null;
    entryDate: string;
    mood: string | null;
    disciplineScore: number | null;
    content: string;
  }) {
    if (!user) return;
    saveJournalEntry(user.id, values);
    pushToast(values.id ? 'Reflection updated.' : 'Reflection saved.', 'success');
    setModalOpen(false);
    setEditing(null);
    setTick((n) => n + 1);
  }

  async function handleConfirmDelete() {
    if (!user || !deleteTarget) return;
    const synced = await deleteJournalEntry(user.id, deleteTarget.id);
    setDeleteTarget(null);
    if (synced) {
      pushToast('Journal reflection deleted.', 'info');
    }
    setTick((n) => n + 1);
  }

  const gridColsClass =
    visibleEntries.length === 1
      ? 'grid grid-cols-1 gap-5'
      : 'grid gap-5 md:grid-cols-2';

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <PageHeader
        title="Daily Journal"
        description="Log session plans, mindset state, and post-session reflections."
        actions={
          <div className="flex w-full flex-col gap-2.5 sm:w-auto sm:flex-row sm:items-center">
            {entries.length > 0 && (
              <div className="relative w-full sm:w-56">
                <Search
                  className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2"
                  style={{ color: 'var(--text-muted)' }}
                  aria-hidden="true"
                />
                <input
                  type="search"
                  aria-label="Search journal entries"
                  placeholder="Search notes or mood..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="h-[42px] w-full rounded-xl border pr-3 pl-9 text-sm sm:h-10"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border)',
                    color: 'var(--text-primary)',
                  }}
                />
              </div>
            )}
            <button
              type="button"
              onClick={() => {
                setEditing(null);
                setModalOpen(true);
              }}
              className="btn-press inline-flex h-[42px] w-full items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold sm:h-10 sm:w-auto"
              style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>New Reflection</span>
            </button>
          </div>
        }
      />

      {entries.length === 0 ? (
        <EmptyState
          icon={BookOpen}
          title="No journal reflections yet"
          description="Record pre-session plans, emotional state, and rule discipline to spot habits behind your equity curve."
          actions={
            <button
              type="button"
              onClick={() => {
                setEditing(null);
                setModalOpen(true);
              }}
              className="btn-press inline-flex h-10 items-center gap-1.5 rounded-xl px-5 text-sm font-semibold"
              style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Write First Reflection</span>
            </button>
          }
        />
      ) : visibleEntries.length === 0 ? (
        <EmptyState
          icon={BookOpen}
          title="No reflections match your search"
          description="Try a different keyword or clear the search filter."
          actions={
            <button
              type="button"
              onClick={() => setSearch('')}
              className="btn-press rounded-xl border px-4 py-2 text-xs font-medium"
              style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg-surface)', color: 'var(--text-primary)' }}
            >
              Clear Search
            </button>
          }
        />
      ) : (
        <div className={gridColsClass}>
          {visibleEntries.map((entry) => (
            <JournalEntryCard
              key={entry.id}
              entry={entry}
              accountName={entry.accountId ? (accountMap.get(entry.accountId) ?? 'Account') : 'General'}
              onEdit={(e) => {
                setEditing(e);
                setModalOpen(true);
              }}
              onDelete={setDeleteTarget}
            />
          ))}
        </div>
      )}

      <JournalEntryModal
        open={modalOpen}
        initial={editing}
        defaultAccountId={defaultAccountId}
        accounts={accounts}
        onSave={handleSave}
        onClose={() => {
          setModalOpen(false);
          setEditing(null);
        }}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete this journal reflection?"
        description="This entry will be permanently removed from your daily journal."
        confirmLabel="Delete Reflection"
        destructive
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
