import { beforeEach, describe, expect, it } from 'vitest';
import {
  getSupabaseClient,
  isSupabaseConfigured,
  setSupabaseDisabledForTests,
} from '../src/data/supabaseClient';
import { getActiveSupabaseUserId, setActiveSupabaseUserId } from '../src/data/supabaseSync';
import { resetDatabaseForTests } from '../src/data/storage';

describe('Supabase client and sync configuration', () => {
  beforeEach(() => {
    resetDatabaseForTests();
    setActiveSupabaseUserId(null);
    setSupabaseDisabledForTests(true);
  });

  it('reports not configured when Vite Supabase env vars are absent', () => {
    expect(isSupabaseConfigured()).toBe(false);
    expect(getSupabaseClient()).toBeNull();
  });

  it('tracks active Supabase user id cleanly', () => {
    expect(getActiveSupabaseUserId()).toBeNull();
    setActiveSupabaseUserId('user-123');
    expect(getActiveSupabaseUserId()).toBe('user-123');
    setActiveSupabaseUserId(null);
    expect(getActiveSupabaseUserId()).toBeNull();
  });
});
