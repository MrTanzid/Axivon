import React, { useState } from 'react';
import { formatMoney } from '../domain/formatters';
import { COMMON_TIMEZONES, CURRENCIES } from '../domain/validation';
import type { AccountInput } from '../data/accountData';
import type { AccountType } from '../types/journal';
import { ActionButton } from './ActionButton';

interface AccountProfileFormProps {
  initial?: Partial<AccountInput>;
  submitLabel: string;
  onSubmit: (values: AccountInput) => void;
  onCancel?: () => void;
}

const COLOR_OPTIONS = [
  { key: 'emerald', label: 'Emerald' },
  { key: 'blue', label: 'Blue' },
  { key: 'amber', label: 'Amber' },
  { key: 'rose', label: 'Rose' },
  { key: 'slate', label: 'Slate' },
];

export function AccountProfileForm({
  initial,
  submitLabel,
  onSubmit,
  onCancel,
}: AccountProfileFormProps) {
  const [name, setName] = useState(initial?.name ?? '');
  const [brokerName, setBrokerName] = useState(initial?.brokerName ?? '');
  const [accountType, setAccountType] = useState<AccountType>(initial?.accountType ?? 'personal');
  const [accountSize, setAccountSize] = useState(
    initial?.accountSize ? String(initial.accountSize) : ''
  );
  const [startingBalance, setStartingBalance] = useState(
    initial?.startingBalance !== undefined ? String(initial.startingBalance) : '10000'
  );
  const [profitTarget, setProfitTarget] = useState(
    initial?.profitTarget ? String(initial.profitTarget) : ''
  );
  const [dailyDrawdown, setDailyDrawdown] = useState(
    initial?.dailyDrawdown ? String(initial.dailyDrawdown) : ''
  );
  const [maxDrawdown, setMaxDrawdown] = useState(
    initial?.maxDrawdown ? String(initial.maxDrawdown) : ''
  );
  const [currency, setCurrency] = useState(initial?.currency ?? 'USD');
  const [timezone, setTimezone] = useState(initial?.timezone ?? 'UTC');
  const [colorKey, setColorKey] = useState(initial?.colorKey ?? 'emerald');
  const [notes, setNotes] = useState(initial?.notes ?? '');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const isPropFirm = accountType === 'challenge' || accountType === 'funded';

  function formatAmountHint(rawPct: string): string | null {
    const pct = Number(rawPct);
    const startNum = Number(startingBalance);
    const sizeNum = Number(accountSize);
    const base =
      Number.isFinite(startNum) && startNum > 0
        ? startNum
        : Number.isFinite(sizeNum) && sizeNum > 0
          ? sizeNum
          : 0;
    if (!rawPct.trim() || !Number.isFinite(pct) || pct <= 0 || base <= 0) {
      return null;
    }
    return `= ${formatMoney((base * pct) / 100, currency)}`;
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting) return;
    setError(null);
    const startNum = Number(startingBalance);
    const sizeNum = accountSize.trim() ? Number(accountSize) : null;
    const tpNum = isPropFirm && profitTarget.trim() ? Number(profitTarget) : null;
    const dailyDdNum = isPropFirm && dailyDrawdown.trim() ? Number(dailyDrawdown) : null;
    const maxDdNum = isPropFirm && maxDrawdown.trim() ? Number(maxDrawdown) : null;
    if (!name.trim()) {
      setError('Account name is required.');
      return;
    }
    if (!Number.isFinite(startNum) || startNum < 0) {
      setError('Starting balance must be zero or greater.');
      return;
    }
    if (sizeNum !== null && (!Number.isFinite(sizeNum) || sizeNum <= 0)) {
      setError('Account size must be positive.');
      return;
    }
    if (tpNum !== null && (!Number.isFinite(tpNum) || tpNum <= 0)) {
      setError('TP target % must be positive.');
      return;
    }
    if (dailyDdNum !== null && (!Number.isFinite(dailyDdNum) || dailyDdNum <= 0 || dailyDdNum > 100)) {
      setError('Daily drawdown % must be between 0 and 100.');
      return;
    }
    if (maxDdNum !== null && (!Number.isFinite(maxDdNum) || maxDdNum <= 0 || maxDdNum > 100)) {
      setError('Max drawdown % must be between 0 and 100.');
      return;
    }

    setSubmitting(true);
    try {
      onSubmit({
        name: name.trim(),
        brokerName: brokerName.trim() || null,
        accountType,
        accountSize: sizeNum,
        startingBalance: startNum,
        profitTarget: tpNum,
        dailyDrawdown: dailyDdNum,
        maxDrawdown: maxDdNum,
        currency,
        timezone,
        colorKey,
        notes: notes.trim() || null,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save account.');
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {error && (
        <div
          role="alert"
          className="rounded-lg border px-3.5 py-2.5 text-sm"
          style={{
            backgroundColor: 'var(--loss-bg)',
            borderColor: 'var(--loss)',
            color: 'var(--loss)',
          }}
        >
          {error}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="acc-name" className="mb-1.5 block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
            Account Name *
          </label>
          <input
            id="acc-name"
            type="text"
            required
            placeholder="e.g. FTMO 10K or Exness Personal"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full rounded-lg border px-3 py-2 text-sm"
            style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
          />
        </div>

        <div>
          <label htmlFor="acc-broker" className="mb-1.5 block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
            Broker or Prop Firm
          </label>
          <input
            id="acc-broker"
            type="text"
            placeholder="e.g. FTMO, Exness, IC Markets"
            value={brokerName}
            onChange={(e) => setBrokerName(e.target.value)}
            className="w-full rounded-lg border px-3 py-2 text-sm"
            style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
          />
        </div>

        <div>
          <label htmlFor="acc-type" className="mb-1.5 block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
            Account Type *
          </label>
          <select
            id="acc-type"
            value={accountType}
            onChange={(e) => setAccountType(e.target.value as AccountType)}
            className="w-full rounded-lg border px-3 py-2 text-sm"
            style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
          >
            <option value="personal">Personal</option>
            <option value="challenge">Challenge</option>
            <option value="funded">Funded</option>
            <option value="demo">Demo</option>
            <option value="other">Other</option>
          </select>
        </div>

        <div>
          <label htmlFor="acc-currency" className="mb-1.5 block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
            Deposit Currency *
          </label>
          <select
            id="acc-currency"
            value={currency}
            onChange={(e) => setCurrency(e.target.value)}
            className="w-full rounded-lg border px-3 py-2 text-sm"
            style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
          >
            {CURRENCIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="acc-start-balance" className="mb-1.5 block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
            Starting Balance *
          </label>
          <input
            id="acc-start-balance"
            type="number"
            step="any"
            min="0"
            required
            value={startingBalance}
            onChange={(e) => setStartingBalance(e.target.value)}
            className="w-full rounded-lg border px-3 py-2 text-sm tabular-nums"
            style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
          />
        </div>

        <div>
          <label htmlFor="acc-size" className="mb-1.5 block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
            Nominal Account Size (optional)
          </label>
          <input
            id="acc-size"
            type="number"
            step="any"
            min="0"
            placeholder="e.g. 10000"
            value={accountSize}
            onChange={(e) => setAccountSize(e.target.value)}
            className="w-full rounded-lg border px-3 py-2 text-sm tabular-nums"
            style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
          />
        </div>

        <div>
          <label htmlFor="acc-tz" className="mb-1.5 block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
            Account Timezone *
          </label>
          <select
            id="acc-tz"
            value={timezone}
            onChange={(e) => setTimezone(e.target.value)}
            className="w-full rounded-lg border px-3 py-2 text-sm"
            style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
          >
            {COMMON_TIMEZONES.map((tz) => (
              <option key={tz} value={tz}>
                {tz}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="acc-color" className="mb-1.5 block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
            Color Tag
          </label>
          <select
            id="acc-color"
            value={colorKey}
            onChange={(e) => setColorKey(e.target.value)}
            className="w-full rounded-lg border px-3 py-2 text-sm"
            style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
          >
            {COLOR_OPTIONS.map((c) => (
              <option key={c.key} value={c.key}>
                {c.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {isPropFirm && (
        <div
          className="rounded-xl border p-4"
          style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border)' }}
        >
          <div className="mb-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--text-secondary)' }}>
              Prop Firm Rules (optional)
            </h3>
            <p className="mt-0.5 text-xs" style={{ color: 'var(--text-muted)' }}>
              Enter your {accountType === 'challenge' ? 'challenge' : 'funded'} percentages. Amounts are automatically calculated on the dashboard.
            </p>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label htmlFor="acc-tp-target" className="mb-1.5 block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                TP Target (%)
              </label>
              <input
                id="acc-tp-target"
                type="number"
                step="any"
                min="0"
                placeholder="e.g. 8"
                value={profitTarget}
                onChange={(e) => setProfitTarget(e.target.value)}
                className="w-full rounded-lg border px-3 py-2 text-sm tabular-nums"
                style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
              />
              {formatAmountHint(profitTarget) && (
                <p className="mt-1 text-[11px] tabular-nums" style={{ color: 'var(--text-muted)' }}>
                  {formatAmountHint(profitTarget)}
                </p>
              )}
            </div>

            <div>
              <label htmlFor="acc-daily-dd" className="mb-1.5 block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                Daily Drawdown (%)
              </label>
              <input
                id="acc-daily-dd"
                type="number"
                step="any"
                min="0"
                max="100"
                placeholder="e.g. 5"
                value={dailyDrawdown}
                onChange={(e) => setDailyDrawdown(e.target.value)}
                className="w-full rounded-lg border px-3 py-2 text-sm tabular-nums"
                style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
              />
              {formatAmountHint(dailyDrawdown) && (
                <p className="mt-1 text-[11px] tabular-nums" style={{ color: 'var(--text-muted)' }}>
                  {formatAmountHint(dailyDrawdown)}
                </p>
              )}
            </div>

            <div>
              <label htmlFor="acc-max-dd" className="mb-1.5 block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                Max Drawdown (%)
              </label>
              <input
                id="acc-max-dd"
                type="number"
                step="any"
                min="0"
                max="100"
                placeholder="e.g. 10"
                value={maxDrawdown}
                onChange={(e) => setMaxDrawdown(e.target.value)}
                className="w-full rounded-lg border px-3 py-2 text-sm tabular-nums"
                style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
              />
              {formatAmountHint(maxDrawdown) && (
                <p className="mt-1 text-[11px] tabular-nums" style={{ color: 'var(--text-muted)' }}>
                  {formatAmountHint(maxDrawdown)}
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      <div>
        <label htmlFor="acc-notes" className="mb-1.5 block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
          Notes (optional)
        </label>
        <textarea
          id="acc-notes"
          rows={3}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Rules, drawdown limits, or broker details..."
          className="w-full rounded-lg border px-3 py-2 text-sm"
          style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
        />
      </div>

      <div className="flex flex-wrap items-start justify-end gap-3 pt-2">
        {onCancel && (
          <ActionButton type="button" variant="ghost" onClick={onCancel}>
            Cancel
          </ActionButton>
        )}
        <ActionButton
          type="submit"
          variant="primary"
          loading={submitting}
          disabled={name.trim().length === 0}
          disabledReason="Name your account first"
        >
          {submitLabel}
        </ActionButton>
      </div>
    </form>
  );
}
