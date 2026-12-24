import React, { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Download, ShieldAlert } from 'lucide-react';
import { useApp } from '../data/AppContext';
import {
  deleteUserAccount,
  updateUserPreferences,
  updateUserProfile,
} from '../data/authData';
import { exportUserDataSnapshot } from '../data/storage';
import { COMMON_TIMEZONES } from '../domain/validation';
import type { DateFormatOption, NumberFormatOption, ThemeMode } from '../types/journal';
import { PageHeader } from '../components/MetricCard';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { SegmentedControl } from '../components/SegmentedControl';
import { SettingsPreferencesTab } from '../components/SettingsPreferencesTab';

export function SettingsPage() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { user, profile, preferences, accounts, refresh, pushToast } = useApp();
  const [tab, setTab] = useState<'profile' | 'preferences' | 'data'>(() =>
    pathname.endsWith('/preferences') ? 'preferences' : pathname.endsWith('/data') ? 'data' : 'profile'
  );
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (pathname.endsWith('/preferences')) setTab('preferences');
    else if (pathname.endsWith('/data')) setTab('data');
    else if (pathname.endsWith('/profile')) setTab('profile');
  }, [pathname]);

  const [displayName, setDisplayName] = useState(profile?.displayName ?? '');
  const [timezone, setTimezone] = useState(profile?.timezone ?? 'UTC');
  const [theme, setTheme] = useState<ThemeMode>(preferences?.theme ?? 'dark');
  const [dateFormat, setDateFormat] = useState<DateFormatOption>(preferences?.dateFormat ?? 'MMM d, yyyy');
  const [numberFormat, setNumberFormat] = useState<NumberFormatOption>(preferences?.numberFormat ?? 'en-US');
  const [defaultAccountId, setDefaultAccountId] = useState(preferences?.defaultAccountId ?? '');
  const [deleteConfirm, setDeleteConfirm] = useState(false);

  if (!user) return null;

  function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return;
    setError(null);
    try {
      updateUserProfile(user.id, { displayName, timezone });
      refresh();
      pushToast('Profile saved.', 'success');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save profile.');
    }
  }

  function handleSavePreferences(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return;
    setError(null);
    try {
      updateUserPreferences(user.id, {
        theme,
        dateFormat,
        numberFormat,
        defaultAccountId: defaultAccountId || null,
      });
      refresh();
      pushToast('Preferences saved.', 'success');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save preferences.');
    }
  }

  function handleDownloadJson() {
    if (!user) return;
    const data = JSON.stringify(exportUserDataSnapshot(user.id), null, 2);
    const blob = new Blob([data], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `axivon-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    pushToast('Full JSON export downloaded.', 'success');
  }

  async function handleDeleteAccount() {
    if (!user) return;
    const synced = await deleteUserAccount(user.id);
    setDeleteConfirm(false);
    refresh();
    if (synced) {
      navigate('/');
    }
  }

  const inputStyle = {
    backgroundColor: 'var(--bg-input)',
    borderColor: 'var(--border)',
    color: 'var(--text-primary)',
  };

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <PageHeader title="Settings" description="Manage your profile, workspace display options, and data exports." />

      <SegmentedControl
        ariaLabel="Settings sections"
        value={tab}
        onChange={(next) => {
          setError(null);
          setTab(next);
          if (next === 'preferences') navigate('/app/settings/preferences', { replace: true });
          else if (next === 'profile') navigate('/app/settings/profile', { replace: true });
        }}
        options={[
          { key: 'profile', label: 'Profile' },
          { key: 'preferences', label: 'Preferences' },
          { key: 'data', label: 'Data & Privacy' },
        ]}
      />

      <div className="rounded-2xl border p-4 sm:p-6" style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border)' }}>
        {error && (
          <div
            role="alert"
            className="mb-4 rounded-xl border px-3.5 py-2.5 text-sm"
            style={{ backgroundColor: 'var(--loss-bg)', borderColor: 'var(--loss)', color: 'var(--loss)' }}
          >
            {error}
          </div>
        )}

        {tab === 'profile' && (
          <form onSubmit={handleSaveProfile} className="space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>Email</label>
              <input type="text" disabled value={user.email} className="w-full rounded-xl border px-3 py-2 text-sm opacity-70" style={inputStyle} />
            </div>
            <div>
              <label htmlFor="set-name" className="mb-1.5 block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>Display Name</label>
              <input id="set-name" type="text" value={displayName} onChange={(e) => setDisplayName(e.target.value)} className="w-full rounded-xl border px-3 py-2 text-sm" style={inputStyle} />
            </div>
            <div>
              <label htmlFor="set-tz" className="mb-1.5 block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>Default Timezone</label>
              <select id="set-tz" value={timezone} onChange={(e) => setTimezone(e.target.value)} className="w-full rounded-xl border px-3 py-2 text-sm" style={inputStyle}>
                {COMMON_TIMEZONES.map((tz) => <option key={tz} value={tz}>{tz}</option>)}
              </select>
            </div>
            <button type="submit" className="btn-press inline-flex h-[44px] w-full items-center justify-center rounded-xl px-4 text-sm font-medium sm:h-10 sm:w-auto" style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}>
              Save Profile
            </button>
          </form>
        )}

        {tab === 'preferences' && (
          <SettingsPreferencesTab
            theme={theme}
            onThemeChange={setTheme}
            dateFormat={dateFormat}
            onDateFormatChange={setDateFormat}
            numberFormat={numberFormat}
            onNumberFormatChange={setNumberFormat}
            defaultAccountId={defaultAccountId}
            onDefaultAccountChange={setDefaultAccountId}
            accounts={accounts}
            inputStyle={inputStyle}
            onSubmit={handleSavePreferences}
          />
        )}

        {tab === 'data' && (
          <div className="space-y-6">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
              <div>
                <h2 className="text-base font-semibold">Export All Data</h2>
                <p className="mt-1 max-w-md text-sm" style={{ color: 'var(--text-secondary)' }}>
                  Download a complete JSON backup of your accounts, trades, executions, strategies, and journal notes.
                </p>
              </div>
              <button
                type="button"
                onClick={handleDownloadJson}
                className="btn-press inline-flex h-[44px] w-full shrink-0 items-center justify-center gap-2 rounded-xl border px-4 text-sm font-medium sm:h-10 sm:w-auto"
                style={{ borderColor: 'var(--signal-border)', backgroundColor: 'var(--bg-elevated)', color: 'var(--text-primary)' }}
              >
                <Download className="h-4 w-4" style={{ color: 'var(--signal)' }} aria-hidden="true" />
                <span>Export JSON</span>
              </button>
            </div>

            <div className="border-t pt-5" style={{ borderColor: 'var(--border)' }}>
              <div className="flex items-start gap-2.5">
                <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" style={{ color: 'var(--loss)' }} aria-hidden="true" />
                <div className="w-full sm:w-auto">
                  <h2 className="text-base font-semibold" style={{ color: 'var(--loss)' }}>Permanent Action: Delete User Account</h2>
                  <p className="mt-1 text-sm" style={{ color: 'var(--text-secondary)' }}>
                    Permanently erase your user profile, all trading accounts, trades, and attachments from this browser.
                  </p>
                  <button
                    type="button"
                    onClick={() => setDeleteConfirm(true)}
                    className="btn-press mt-3 inline-flex h-[44px] w-full items-center justify-center rounded-xl px-4 text-sm font-medium sm:h-10 sm:w-auto"
                    style={{ backgroundColor: 'var(--loss)', color: 'var(--loss-fg)' }}
                  >
                    Delete My Account
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      <ConfirmDialog
        open={deleteConfirm}
        title="Permanently delete your account?"
        description="All trading accounts, trades, journal entries, and uploaded files for this user will be erased."
        confirmLabel="Delete Account"
        destructive
        onConfirm={handleDeleteAccount}
        onCancel={() => setDeleteConfirm(false)}
      />
    </div>
  );
}
