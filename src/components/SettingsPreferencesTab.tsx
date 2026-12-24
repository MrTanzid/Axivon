import React from 'react';
import { Check } from 'lucide-react';
import type {
  AccountProfile,
  DateFormatOption,
  NumberFormatOption,
  ThemeMode,
} from '../types/journal';

const THEME_PREVIEWS: Array<{ key: ThemeMode; label: string; desc: string }> = [
  { key: 'dark', label: 'Dark Obsidian', desc: 'Midnight slate with calm contrast' },
  { key: 'light', label: 'Light Daylight', desc: 'Crisp surface for bright rooms' },
  { key: 'system', label: 'System Sync', desc: 'Follows your OS appearance' },
];

interface SettingsPreferencesTabProps {
  theme: ThemeMode;
  onThemeChange: (v: ThemeMode) => void;
  dateFormat: DateFormatOption;
  onDateFormatChange: (v: DateFormatOption) => void;
  numberFormat: NumberFormatOption;
  onNumberFormatChange: (v: NumberFormatOption) => void;
  defaultAccountId: string;
  onDefaultAccountChange: (v: string) => void;
  accounts: AccountProfile[];
  inputStyle: React.CSSProperties;
  onSubmit: (e: React.FormEvent) => void;
}

export function SettingsPreferencesTab({
  theme,
  onThemeChange,
  dateFormat,
  onDateFormatChange,
  numberFormat,
  onNumberFormatChange,
  defaultAccountId,
  onDefaultAccountChange,
  accounts,
  inputStyle,
  onSubmit,
}: SettingsPreferencesTabProps) {
  const sampleDate =
    dateFormat === 'yyyy-MM-dd'
      ? '2026-11-27'
      : dateFormat === 'dd/MM/yyyy'
        ? '27/11/2026'
        : dateFormat === 'MM/dd/yyyy'
          ? '11/27/2026'
          : 'Nov 27, 2026';

  const sampleNumber = numberFormat === 'de-DE' ? '1.234,56' : '1,234.56';

  return (
    <form onSubmit={onSubmit} className="space-y-6">
      <div>
        <div className="mb-2 text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
          Workspace Theme
        </div>
        <div role="radiogroup" aria-label="Theme preference" className="grid gap-3 sm:grid-cols-3">
          {THEME_PREVIEWS.map((opt) => {
            const selected = theme === opt.key;
            const isDark = opt.key === 'dark';
            const isSystem = opt.key === 'system';
            return (
              <button
                key={opt.key}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => onThemeChange(opt.key)}
                className="interactive-card rounded-xl border p-3 text-left"
                style={{
                  borderColor: selected ? 'var(--accent)' : 'var(--border)',
                  backgroundColor: selected ? 'var(--accent-soft)' : 'var(--bg-elevated)',
                }}
              >
                <div
                  className="relative mb-2.5 h-14 overflow-hidden rounded-lg border p-2"
                  style={{
                    borderColor: isDark ? '#262626' : '#e0e0e0',
                    background: isSystem
                      ? 'linear-gradient(135deg, #000000 50%, #f5f7fa 50%)'
                      : isDark
                        ? '#000000'
                        : '#f5f7fa',
                  }}
                >
                  <div className="flex items-center justify-between">
                    <span className="h-1.5 w-6 rounded-full" style={{ backgroundColor: isDark || isSystem ? '#ffffff' : '#000000' }} />
                    <span className="h-1.5 w-3 rounded-full" style={{ backgroundColor: isDark ? '#a3a3a3' : '#525252' }} />
                  </div>
                  <div className="mt-2.5 flex gap-1.5">
                    <span className="h-5 w-1/3 rounded" style={{ backgroundColor: isDark ? '#0a0a0c' : '#ffffff', border: '1px solid rgba(161,161,170,0.24)' }} />
                    <span className="h-5 w-2/3 rounded" style={{ backgroundColor: isDark ? '#121215' : '#edf1f7', border: '1px solid rgba(161,161,170,0.24)' }} />
                  </div>
                </div>
                <div className="flex items-center justify-between text-xs font-semibold" style={{ color: 'var(--text-primary)' }}>
                  <span>{opt.label}</span>
                  {selected && <Check className="h-3.5 w-3.5" style={{ color: 'var(--accent)' }} aria-hidden="true" />}
                </div>
                <div className="mt-0.5 text-[11px]" style={{ color: 'var(--text-muted)' }}>
                  {opt.desc}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <div className="mb-1.5 flex items-center justify-between text-xs">
            <label htmlFor="pref-date" className="font-medium" style={{ color: 'var(--text-secondary)' }}>Date Format</label>
            <span className="font-mono text-[11px] tabular-nums" style={{ color: 'var(--highlight)' }}>{sampleDate}</span>
          </div>
          <select id="pref-date" value={dateFormat} onChange={(e) => onDateFormatChange(e.target.value as DateFormatOption)} className="w-full rounded-xl border px-3 py-2 text-sm" style={inputStyle}>
            <option value="MMM d, yyyy">Nov 27, 2026</option>
            <option value="yyyy-MM-dd">2026-11-27</option>
            <option value="dd/MM/yyyy">27/11/2026</option>
            <option value="MM/dd/yyyy">11/27/2026</option>
          </select>
        </div>
        <div>
          <div className="mb-1.5 flex items-center justify-between text-xs">
            <label htmlFor="pref-num" className="font-medium" style={{ color: 'var(--text-secondary)' }}>Number Format</label>
            <span className="font-mono text-[11px] tabular-nums" style={{ color: 'var(--signal)' }}>{sampleNumber}</span>
          </div>
          <select id="pref-num" value={numberFormat} onChange={(e) => onNumberFormatChange(e.target.value as NumberFormatOption)} className="w-full rounded-xl border px-3 py-2 text-sm" style={inputStyle}>
            <option value="en-US">1,234.56 (US)</option>
            <option value="en-GB">1,234.56 (UK)</option>
            <option value="de-DE">1.234,56 (EU)</option>
          </select>
        </div>
      </div>

      <div>
        <label htmlFor="pref-acc" className="mb-1.5 block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>Default Startup Account Scope</label>
        <select id="pref-acc" value={defaultAccountId} onChange={(e) => onDefaultAccountChange(e.target.value)} className="w-full rounded-xl border px-3 py-2 text-sm" style={inputStyle}>
          <option value="">All Accounts</option>
          {accounts.filter((a) => a.status === 'active').map((a) => (
            <option key={a.id} value={a.id}>{a.name} ({a.currency})</option>
          ))}
        </select>
      </div>
      <button type="submit" className="btn-press inline-flex h-[44px] w-full items-center justify-center rounded-xl px-4 text-sm font-medium sm:h-10 sm:w-auto" style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}>
        Save Preferences
      </button>
    </form>
  );
}
