import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { AccountProfile, UserPreferences, UserProfile } from '../types/journal';
import {
  getCurrentSession,
  signOutUser,
  signOutWithSupabase,
  updateUserPreferences,
} from './authData';
import { listAccounts } from './accountData';
import { getSupabaseClient, isSupabaseConfigured } from './supabaseClient';
import {
  getActiveSupabaseUserId,
  hydrateUserFromSupabase,
  setActiveSupabaseUserId,
  setSyncErrorHandler,
} from './supabaseSync';

export interface ToastItem {
  id: string;
  title: string;
  tone: 'success' | 'error' | 'info' | 'warning';
  actionLabel?: string;
  onAction?: () => void;
}

interface AppContextValue {
  user: { id: string; email: string; emailVerified: boolean } | null;
  profile: UserProfile | null;
  preferences: UserPreferences | null;
  resolvedTheme: 'dark' | 'light';
  authLoading: boolean;
  supabaseReady: boolean;
  accounts: AccountProfile[];
  activeAccountId: string | 'all';
  setActiveAccountId: (id: string | 'all') => void;
  revision: number;
  refresh: () => void;
  signOut: () => void;
  toasts: ToastItem[];
  pushToast: (
    title: string,
    tone?: ToastItem['tone'],
    action?: { label: string; onClick: () => void }
  ) => void;
  dismissToast: (id: string) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const supabaseReady = isSupabaseConfigured();
  const [revision, setRevision] = useState(0);
  const [authLoading, setAuthLoading] = useState<boolean>(supabaseReady);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [activeAccountId, setActiveAccountState] = useState<string | 'all'>('all');
  const [systemPrefersLight, setSystemPrefersLight] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.matchMedia('(prefers-color-scheme: light)').matches : false
  );

  const session = getCurrentSession();
  const user = session?.user ?? null;
  const profile = session?.profile ?? null;
  const preferences = session?.preferences ?? null;
  const themeSetting = preferences?.theme ?? 'dark';
  const resolvedTheme: 'dark' | 'light' =
    themeSetting === 'system' ? (systemPrefersLight ? 'light' : 'dark') : themeSetting;
  const accounts = user ? listAccounts(user.id, true) : [];
  const activeAccounts = accounts.filter((a) => a.status === 'active');

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', resolvedTheme);
    if (themeSetting !== 'system') return;
    const media = window.matchMedia('(prefers-color-scheme: light)');
    setSystemPrefersLight(media.matches);
    const onChange = (e: MediaQueryListEvent) => setSystemPrefersLight(e.matches);
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, [themeSetting]);

  useEffect(() => {
    if (!user) {
      setActiveAccountState('all');
      return;
    }
    const defaultId = preferences?.defaultAccountId;
    if (defaultId && activeAccounts.some((a) => a.id === defaultId)) {
      setActiveAccountState((prev) => (prev === 'all' ? defaultId : prev));
    } else if (activeAccountId !== 'all' && !accounts.some((a) => a.id === activeAccountId)) {
      setActiveAccountState(activeAccounts[0]?.id ?? 'all');
    }
  }, [user?.id, preferences?.defaultAccountId, revision]);

  const refresh = useCallback(() => {
    setRevision((r) => r + 1);
  }, []);

  const setActiveAccountId = useCallback(
    (id: string | 'all') => {
      setActiveAccountState(id);
      if (user && id !== 'all') {
        updateUserPreferences(user.id, { defaultAccountId: id });
      }
    },
    [user]
  );

  const signOut = useCallback(() => {
    void signOutWithSupabase();
    setActiveAccountState('all');
    setRevision((r) => r + 1);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback(
    (
      title: string,
      tone: ToastItem['tone'] = 'info',
      action?: { label: string; onClick: () => void }
    ) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [
        ...prev,
        { id, title, tone, actionLabel: action?.label, onAction: action?.onClick },
      ]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, action ? 6500 : 4000);
    },
    []
  );

  useEffect(() => {
    setSyncErrorHandler((msg) => pushToast(msg, 'error'));
    return () => setSyncErrorHandler(null);
  }, [pushToast]);

  useEffect(() => {
    const supabase = getSupabaseClient();
    if (!supabase) {
      setAuthLoading(false);
      return;
    }

    let cancelled = false;

    const initSession = async () => {
      try {
        const { data } = await supabase.auth.getSession();
        if (cancelled) return;
        if (data.session?.user) {
          await hydrateUserFromSupabase(data.session.user);
        } else {
          setActiveSupabaseUserId(null);
          signOutUser();
        }
      } catch (err) {
        if (!cancelled) {
          pushToast(
            err instanceof Error ? err.message : 'Unable to restore Supabase session.',
            'error'
          );
        }
      } finally {
        if (!cancelled) {
          setAuthLoading(false);
          setRevision((r) => r + 1);
        }
      }
    };

    void initSession();

    const { data: subscription } = supabase.auth.onAuthStateChange((event, session) => {
      if (cancelled) return;
      if (event === 'SIGNED_OUT' || !session?.user) {
        setActiveSupabaseUserId(null);
        signOutUser();
        setActiveAccountState('all');
        setRevision((r) => r + 1);
        return;
      }
      if (
        (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED' || event === 'USER_UPDATED') &&
        getActiveSupabaseUserId() !== session.user.id
      ) {
        void hydrateUserFromSupabase(session.user)
          .then(() => {
            if (!cancelled) setRevision((r) => r + 1);
          })
          .catch((err) => {
            if (!cancelled) {
              pushToast(
                err instanceof Error ? err.message : 'Unable to sync account data.',
                'error'
              );
            }
          });
      }
    });

    return () => {
      cancelled = true;
      subscription.subscription.unsubscribe();
    };
  }, [pushToast]);

  return (
    <AppContext.Provider
      value={{
        user,
        profile,
        preferences,
        resolvedTheme,
        authLoading,
        supabaseReady,
        accounts,
        activeAccountId,
        setActiveAccountId,
        revision,
        refresh,
        signOut,
        toasts,
        pushToast,
        dismissToast,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
