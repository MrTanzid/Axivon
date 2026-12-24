import type { Strategy, Tag, TagCategory } from '../types/journal';
import { strategySchema } from '../domain/validation';
import { createId, loadDatabase, nowIso, saveDatabase } from './storage';
import {
  syncDeleteStrategy,
  syncDeleteTag,
  syncStrategy,
  syncTag,
} from './supabaseSync';

export function listStrategies(userId: string, includeArchived = false): Strategy[] {
  const db = loadDatabase();
  return db.strategies
    .filter((s) => s.userId === userId && (includeArchived || !s.isArchived))
    .sort((a, b) => a.name.localeCompare(b.name));
}

export function createStrategy(
  userId: string,
  input: {
    name: string;
    description?: string | null;
    entryRules?: string | null;
    exitRules?: string | null;
    colorKey: string;
  }
): Strategy {
  const parsed = strategySchema.parse(input);
  const db = loadDatabase();
  const ts = nowIso();
  const strategy: Strategy = {
    id: createId(),
    userId,
    name: parsed.name,
    description: parsed.description ?? null,
    entryRules: parsed.entryRules ?? null,
    exitRules: parsed.exitRules ?? null,
    colorKey: parsed.colorKey,
    isArchived: false,
    createdAt: ts,
    updatedAt: ts,
  };
  db.strategies.push(strategy);
  saveDatabase(db);
  syncStrategy(strategy);
  return strategy;
}

export function updateStrategy(
  userId: string,
  strategyId: string,
  input: {
    name: string;
    description?: string | null;
    entryRules?: string | null;
    exitRules?: string | null;
    colorKey: string;
    isArchived?: boolean;
  }
): Strategy {
  const parsed = strategySchema.parse(input);
  const db = loadDatabase();
  const strategy = db.strategies.find((s) => s.id === strategyId && s.userId === userId);
  if (!strategy) throw new Error('Strategy not found.');

  Object.assign(strategy, {
    name: parsed.name,
    description: parsed.description ?? null,
    entryRules: parsed.entryRules ?? null,
    exitRules: parsed.exitRules ?? null,
    colorKey: parsed.colorKey,
    isArchived: input.isArchived ?? strategy.isArchived,
    updatedAt: nowIso(),
  });
  saveDatabase(db);
  syncStrategy(strategy);
  return strategy;
}

export function deleteStrategy(userId: string, strategyId: string): Promise<boolean> {
  const db = loadDatabase();
  db.strategies = db.strategies.filter((s) => !(s.id === strategyId && s.userId === userId));
  db.trades.forEach((t) => {
    if (t.userId === userId && t.strategyId === strategyId) t.strategyId = null;
  });
  saveDatabase(db);
  return syncDeleteStrategy(userId, strategyId);
}

export function listTags(userId: string): Tag[] {
  const db = loadDatabase();
  return db.tags
    .filter((t) => t.userId === userId)
    .sort((a, b) => a.name.localeCompare(b.name));
}

export function createTag(
  userId: string,
  name: string,
  category: TagCategory = 'custom',
  colorKey = 'info'
): Tag {
  const trimmed = name.trim();
  if (!trimmed) throw new Error('Tag name is required.');
  const db = loadDatabase();
  const existing = db.tags.find(
    (t) => t.userId === userId && t.name.toLowerCase() === trimmed.toLowerCase()
  );
  if (existing) return existing;

  const tag: Tag = {
    id: createId(),
    userId,
    name: trimmed,
    category,
    colorKey,
    createdAt: nowIso(),
  };
  db.tags.push(tag);
  saveDatabase(db);
  syncTag(tag);
  return tag;
}

export function deleteTag(userId: string, tagId: string): Promise<boolean> {
  const db = loadDatabase();
  db.tags = db.tags.filter((t) => !(t.id === tagId && t.userId === userId));
  db.trades.forEach((t) => {
    if (t.userId === userId && t.tagIds.includes(tagId)) {
      t.tagIds = t.tagIds.filter((id) => id !== tagId);
    }
  });
  saveDatabase(db);
  return syncDeleteTag(userId, tagId);
}
