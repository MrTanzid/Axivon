import type { AuthUser, UserPreferences, UserProfile } from '../types/journal';
import { createId, loadDatabase, nowIso, saveDatabase } from './storage';
import { getSupabaseClient, isSupabaseConfigured } from './supabaseClient';
import {
  hydrateUserFromSupabase,
  setActiveSupabaseUserId,
  syncDeleteAllUserData,
  syncPreferences,
  syncProfile,
} from './supabaseSync';

function createSaltHex(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const bytes = new Uint8Array(16);
    crypto.getRandomValues(bytes);
    return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  }
  return `${Date.now().toString(16)}${Math.random().toString(16).slice(2)}`;
}

function legacyHash(password: string): string {
  let hash = 5381;
  for (let i = 0; i < password.length; i += 1) {
    hash = (hash * 33) ^ password.charCodeAt(i);
  }
  return `h1:${(hash >>> 0).toString(16)}`;
}

function computeSaltedRounds(password: string, salt: string): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  const input = `${salt}:${password}`;
  for (let round = 0; round < 1000; round += 1) {
    for (let i = 0; i < input.length; i += 1) {
      const code = input.charCodeAt(i) ^ (round & 0xff);
      h1 = Math.imul(h1 ^ code, 0x01000193);
      h2 = Math.imul(h2 ^ (code + round), 0x85ebca6b);
    }
  }
  return `${(h1 >>> 0).toString(16).padStart(8, '0')}${(h2 >>> 0).toString(16).padStart(8, '0')}`;
}

function hashPassword(password: string): string {
  const salt = createSaltHex();
  return `s2:${salt}:${computeSaltedRounds(password, salt)}`;
}

function verifyPasswordHash(password: string, storedHash: string): boolean {
  if (storedHash.startsWith('h1:')) {
    return legacyHash(password) === storedHash;
  }
  if (storedHash.startsWith('s2:')) {
    const parts = storedHash.split(':');
    if (parts.length !== 3) return false;
    const [, salt, expected] = parts;
    const actual = computeSaltedRounds(password, salt);
    if (actual.length !== expected.length) return false;
    let diff = 0;
    for (let i = 0; i < actual.length; i += 1) {
      diff |= actual.charCodeAt(i) ^ expected.charCodeAt(i);
    }
    return diff === 0;
  }
  return false;
}

export interface AuthSession {
  user: Omit<AuthUser, 'passwordHash'>;
  profile: UserProfile;
  preferences: UserPreferences;
}

export function getCurrentSession(): AuthSession | null {
  const db = loadDatabase();
  if (!db.sessionUserId) return null;
  const user = db.users.find((u) => u.id === db.sessionUserId);
  if (!user) return null;

  const profile = db.profiles.find((p) => p.id === user.id) ?? {
    id: user.id,
    displayName: '',
    timezone: 'UTC',
    createdAt: user.createdAt,
    updatedAt: user.createdAt,
  };

  const preferences = db.preferences.find((p) => p.userId === user.id) ?? {
    id: createId(),
    userId: user.id,
    defaultAccountId: null,
    theme: 'dark' as const,
    dateFormat: 'MMM d, yyyy' as const,
    numberFormat: 'en-US' as const,
    createdAt: user.createdAt,
    updatedAt: user.createdAt,
  };

  const { passwordHash: _ignored, ...safeUser } = user;
  return { user: safeUser, profile, preferences };
}

export function signUpUser(email: string, password: string): AuthSession {
  const cleanEmail = email.trim().toLowerCase();
  if (!cleanEmail.includes('@')) throw new Error('Enter a valid email address.');
  if (password.length < 8) throw new Error('Password must be at least 8 characters.');

  const db = loadDatabase();
  if (db.users.some((u) => u.email === cleanEmail)) {
    throw new Error('An account with this email already exists.');
  }

  const ts = nowIso();
  const userId = createId();
  const user: AuthUser = {
    id: userId,
    email: cleanEmail,
    passwordHash: hashPassword(password),
    emailVerified: true,
    createdAt: ts,
  };
  const profile: UserProfile = {
    id: userId,
    email: cleanEmail,
    displayName: '',
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
    isSuspended: false,
    createdAt: ts,
    updatedAt: ts,
  };
  const preferences: UserPreferences = {
    id: createId(),
    userId,
    defaultAccountId: null,
    theme: 'dark',
    dateFormat: 'MMM d, yyyy',
    numberFormat: 'en-US',
    createdAt: ts,
    updatedAt: ts,
  };

  db.users.push(user);
  db.profiles.push(profile);
  db.preferences.push(preferences);
  db.sessionUserId = userId;
  saveDatabase(db);

  const { passwordHash: _ignored, ...safeUser } = user;
  return { user: safeUser, profile, preferences };
}

export function signInUser(email: string, password: string): AuthSession {
  const cleanEmail = email.trim().toLowerCase();
  const db = loadDatabase();
  const user = db.users.find((u) => u.email === cleanEmail);
  if (!user || !verifyPasswordHash(password, user.passwordHash)) {
    throw new Error('Invalid email or password.');
  }
  db.sessionUserId = user.id;
  saveDatabase(db);
  return getCurrentSession()!;
}

export function signOutUser(): void {
  const db = loadDatabase();
  db.sessionUserId = null;
  saveDatabase(db);
}

export function resetPasswordForEmail(email: string, newPassword: string): void {
  const cleanEmail = email.trim().toLowerCase();
  if (newPassword.length < 8) throw new Error('Password must be at least 8 characters.');
  const db = loadDatabase();
  const user = db.users.find((u) => u.email === cleanEmail);
  if (!user) throw new Error('No account found for that email address.');
  user.passwordHash = hashPassword(newPassword);
  saveDatabase(db);
}

export function updateUserProfile(
  userId: string,
  updates: Partial<Pick<UserProfile, 'displayName' | 'timezone'>>
): UserProfile {
  const db = loadDatabase();
  let profile = db.profiles.find((p) => p.id === userId);
  const ts = nowIso();
  if (!profile) {
    profile = { id: userId, displayName: '', timezone: 'UTC', createdAt: ts, updatedAt: ts };
    db.profiles.push(profile);
  }
  if (updates.displayName !== undefined) profile.displayName = updates.displayName.trim();
  if (updates.timezone !== undefined) profile.timezone = updates.timezone;
  profile.updatedAt = ts;
  saveDatabase(db);
  syncProfile(profile);
  return profile;
}

export function updateUserPreferences(
  userId: string,
  updates: Partial<Pick<UserPreferences, 'defaultAccountId' | 'theme' | 'dateFormat' | 'numberFormat'>>
): UserPreferences {
  const db = loadDatabase();
  let prefs = db.preferences.find((p) => p.userId === userId);
  const ts = nowIso();
  if (!prefs) {
    prefs = {
      id: createId(),
      userId,
      defaultAccountId: null,
      theme: 'dark',
      dateFormat: 'MMM d, yyyy',
      numberFormat: 'en-US',
      createdAt: ts,
      updatedAt: ts,
    };
    db.preferences.push(prefs);
  }
  Object.assign(prefs, updates, { updatedAt: ts });
  saveDatabase(db);
  syncPreferences(prefs);
  return prefs;
}

export async function deleteUserAccount(userId: string): Promise<boolean> {
  const synced = await syncDeleteAllUserData(userId);
  if (!synced) return false;
  const supabase = getSupabaseClient();
  if (supabase) {
    await supabase.auth.signOut();
  }
  setActiveSupabaseUserId(null);
  const db = loadDatabase();
  db.users = db.users.filter((u) => u.id !== userId);
  db.profiles = db.profiles.filter((p) => p.id !== userId);
  db.preferences = db.preferences.filter((p) => p.userId !== userId);
  db.accounts = db.accounts.filter((a) => a.userId !== userId);
  db.strategies = db.strategies.filter((s) => s.userId !== userId);
  db.tags = db.tags.filter((t) => t.userId !== userId);
  db.trades = db.trades.filter((t) => t.userId !== userId);
  db.executions = db.executions.filter((e) => e.userId !== userId);
  db.attachments = db.attachments.filter((a) => a.userId !== userId);
  db.journalEntries = db.journalEntries.filter((j) => j.userId !== userId);
  db.transactions = db.transactions.filter((tx) => tx.userId !== userId);
  db.importBatches = db.importBatches.filter((b) => b.userId !== userId);
  if (db.sessionUserId === userId) db.sessionUserId = null;
  saveDatabase(db);
  return synced;
}

export async function signUpWithSupabase(
  email: string,
  password: string
): Promise<{ session: AuthSession | null; needsEmailConfirmation: boolean }> {
  const cleanEmail = email.trim().toLowerCase();
  if (!cleanEmail.includes('@')) throw new Error('Enter a valid email address.');
  if (password.length < 8) throw new Error('Password must be at least 8 characters.');

  const supabase = getSupabaseClient();
  if (!supabase) {
    if (isSupabaseConfigured()) throw new Error('Unable to initialize Supabase client.');
    return { session: signUpUser(cleanEmail, password), needsEmailConfirmation: false };
  }

  const { data, error } = await supabase.auth.signUp({
    email: cleanEmail,
    password,
    options: {
      emailRedirectTo:
        typeof window !== 'undefined' ? `${window.location.origin}/app/dashboard` : undefined,
    },
  });
  if (error) throw new Error(error.message);
  if (!data.user) throw new Error('Unable to create account.');

  if (data.session?.user) {
    await hydrateUserFromSupabase(data.session.user);
    return { session: getCurrentSession(), needsEmailConfirmation: false };
  }

  return { session: null, needsEmailConfirmation: true };
}

export async function signInWithSupabase(email: string, password: string): Promise<AuthSession> {
  const cleanEmail = email.trim().toLowerCase();
  const supabase = getSupabaseClient();
  if (!supabase) {
    return signInUser(cleanEmail, password);
  }

  const { data, error } = await supabase.auth.signInWithPassword({
    email: cleanEmail,
    password,
  });
  if (error) throw new Error(error.message);
  if (!data.user) throw new Error('Invalid email or password.');

  if (!data.user.email_confirmed_at && !data.user.confirmed_at) {
    await supabase.auth.signOut();
    throw new Error('Please verify your email address before signing in.');
  }

  await hydrateUserFromSupabase(data.user);
  const session = getCurrentSession();
  if (!session) throw new Error('Unable to load user session.');
  if (session.profile.isSuspended) {
    await supabase.auth.signOut();
    signOutUser();
    throw new Error('Your account has been suspended. Contact support for assistance.');
  }
  return session;
}

export async function signOutWithSupabase(): Promise<void> {
  const supabase = getSupabaseClient();
  setActiveSupabaseUserId(null);
  if (supabase) {
    await supabase.auth.signOut();
  }
  signOutUser();
}

export async function sendSupabasePasswordReset(email: string): Promise<void> {
  const cleanEmail = email.trim().toLowerCase();
  const supabase = getSupabaseClient();
  if (!supabase) {
    throw new Error('Supabase is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.');
  }
  const redirectTo =
    typeof window !== 'undefined' ? `${window.location.origin}/reset-password` : undefined;
  const { error } = await supabase.auth.resetPasswordForEmail(cleanEmail, { redirectTo });
  if (error) throw new Error(error.message);
}

export async function updateSupabasePassword(newPassword: string): Promise<void> {
  if (newPassword.length < 8) throw new Error('Password must be at least 8 characters.');
  const supabase = getSupabaseClient();
  if (!supabase) {
    throw new Error('Supabase is not configured.');
  }
  const { error } = await supabase.auth.updateUser({ password: newPassword });
  if (error) throw new Error(error.message);
}
