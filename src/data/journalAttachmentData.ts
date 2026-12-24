import type { AttachmentKind, JournalEntry, TradeAttachment } from '../types/journal';
import { journalEntrySchema } from '../domain/validation';
import { createId, loadDatabase, nowIso, saveDatabase } from './storage';
import {
  syncAddAttachment,
  syncDeleteAttachment,
  syncDeleteJournalEntry,
  syncJournalEntry,
} from './supabaseSync';

export function listJournalEntries(userId: string, accountId?: string | 'all'): JournalEntry[] {
  const db = loadDatabase();
  return db.journalEntries
    .filter((j) => {
      if (j.userId !== userId) return false;
      if (accountId && accountId !== 'all') {
        return j.accountId === accountId || j.accountId === null;
      }
      return true;
    })
    .sort((a, b) => b.entryDate.localeCompare(a.entryDate));
}

export function saveJournalEntry(
  userId: string,
  input: {
    id?: string;
    accountId: string | null;
    entryDate: string;
    mood?: string | null;
    disciplineScore?: number | null;
    content: string;
  }
): JournalEntry {
  const parsed = journalEntrySchema.parse(input);
  const db = loadDatabase();
  const ts = nowIso();

  if (input.id) {
    const existing = db.journalEntries.find((j) => j.id === input.id && j.userId === userId);
    if (!existing) throw new Error('Journal entry not found.');
    Object.assign(existing, {
      accountId: parsed.accountId,
      entryDate: parsed.entryDate,
      mood: parsed.mood ?? null,
      disciplineScore: parsed.disciplineScore ?? null,
      content: parsed.content,
      updatedAt: ts,
    });
    saveDatabase(db);
    syncJournalEntry(existing);
    return existing;
  }

  const entry: JournalEntry = {
    id: createId(),
    userId,
    accountId: parsed.accountId,
    entryDate: parsed.entryDate,
    mood: parsed.mood ?? null,
    disciplineScore: parsed.disciplineScore ?? null,
    content: parsed.content,
    createdAt: ts,
    updatedAt: ts,
  };
  db.journalEntries.push(entry);
  saveDatabase(db);
  syncJournalEntry(entry);
  return entry;
}

export function deleteJournalEntry(userId: string, entryId: string): Promise<boolean> {
  const db = loadDatabase();
  db.journalEntries = db.journalEntries.filter((j) => !(j.id === entryId && j.userId === userId));
  saveDatabase(db);
  return syncDeleteJournalEntry(userId, entryId);
}

export function listTradeAttachments(userId: string, tradeId: string): TradeAttachment[] {
  const db = loadDatabase();
  return db.attachments
    .filter((a) => a.userId === userId && a.tradeId === tradeId)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

export function listAttachmentCountsByTrade(userId: string): Record<string, number> {
  const db = loadDatabase();
  const counts: Record<string, number> = {};
  for (const a of db.attachments) {
    if (a.userId !== userId) continue;
    counts[a.tradeId] = (counts[a.tradeId] ?? 0) + 1;
  }
  return counts;
}

export function addTradeAttachment(
  userId: string,
  tradeId: string,
  file: { name: string; type: string; size: number },
  dataUrl: string,
  attachmentKind: AttachmentKind
): TradeAttachment {
  if (!file.type.startsWith('image/')) {
    throw new Error('Only image files (PNG, JPEG, WebP) are supported.');
  }
  if (file.size > 2 * 1024 * 1024) {
    throw new Error('Screenshot file size must be 2 MB or smaller.');
  }
  const db = loadDatabase();
  const trade = db.trades.find((t) => t.id === tradeId && t.userId === userId && !t.deletedAt);
  if (!trade) throw new Error('Trade not found.');

  const id = createId();
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
  const ext = safeName.split('.').pop() || 'png';
  const attachment: TradeAttachment = {
    id,
    userId,
    tradeId,
    storagePath: `${userId}/${trade.accountId}/${tradeId}/${id}.${ext}`,
    fileName: safeName,
    contentType: file.type,
    fileSizeBytes: file.size,
    attachmentKind,
    dataUrl,
    createdAt: nowIso(),
  };
  db.attachments.push(attachment);
  saveDatabase(db);
  syncAddAttachment(attachment);
  return attachment;
}

export function deleteTradeAttachment(userId: string, attachmentId: string): Promise<boolean> {
  const db = loadDatabase();
  const target = db.attachments.find((a) => a.id === attachmentId && a.userId === userId);
  db.attachments = db.attachments.filter((a) => !(a.id === attachmentId && a.userId === userId));
  saveDatabase(db);
  return syncDeleteAttachment(userId, attachmentId, target?.storagePath);
}
