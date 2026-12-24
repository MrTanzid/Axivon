/// <reference types="vite/client" />
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

let cachedClient: SupabaseClient | null = null;
let disabledForTests = false;

export function setSupabaseDisabledForTests(disabled: boolean): void {
  disabledForTests = disabled;
  if (disabled) cachedClient = null;
}

function readEnv(key: 'VITE_SUPABASE_URL' | 'VITE_SUPABASE_ANON_KEY'): string {
  const metaEnv = typeof import.meta !== 'undefined' ? import.meta.env : undefined;
  const val = metaEnv?.[key];
  return typeof val === 'string' ? val.trim() : '';
}

export function isSupabaseConfigured(): boolean {
  if (disabledForTests) return false;
  const url = readEnv('VITE_SUPABASE_URL');
  const anonKey = readEnv('VITE_SUPABASE_ANON_KEY');
  if (!url || !anonKey) return false;
  if (url.includes('your-project-ref.supabase.co')) return false;
  if (anonKey === 'your-anon-public-key') return false;
  return url.startsWith('https://') || url.startsWith('http://');
}

export function getSupabaseClient(): SupabaseClient | null {
  if (!isSupabaseConfigured()) return null;
  if (!cachedClient) {
    cachedClient = createClient(
      readEnv('VITE_SUPABASE_URL'),
      readEnv('VITE_SUPABASE_ANON_KEY'),
      {
        auth: {
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: true,
        },
      }
    );
  }
  return cachedClient;
}
