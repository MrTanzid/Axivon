import { useState } from 'react';
import { RotateCcw, SlidersHorizontal } from 'lucide-react';
import type {
  AccountProfile,
  Strategy,
  Tag,
  TradeOutcome,
  TradeSide,
  TradeSource,
} from '../types/journal';
import { SegmentedControl } from './SegmentedControl';
import { SelectMenu } from './SelectMenu';
import { DateRangeButton } from './DateRangeButton';

export type ReportDatePreset = 'all' | 'today' | '7d' | '30d' | '90d' | 'custom';

interface ReportScopeFiltersProps {
  accounts: AccountProfile[];
  accountId: string | 'all';
  defaultAccountId: string | 'all';
  onAccountChange: (v: string) => void;
  preset: ReportDatePreset;
  onPresetChange: (v: ReportDatePreset) => void;
  dateFrom: string;
  onDateFromChange: (v: string) => void;
  dateTo: string;
  onDateToChange: (v: string) => void;
  symbol: string;
  onSymbolChange: (v: string) => void;
  uniqueSymbols: string[];
  side: TradeSide | 'all';
  onSideChange: (v: TradeSide | 'all') => void;
  outcome: TradeOutcome | 'all';
  onOutcomeChange: (v: TradeOutcome | 'all') => void;
  strategyId: string;
  onStrategyChange: (v: string) => void;
  strategies: Strategy[];
  source: TradeSource | 'all';
  onSourceChange: (v: TradeSource | 'all') => void;
  tagId: string;
  onTagChange: (v: string) => void;
  tags: Tag[];
  hasActiveFilters: boolean;
  onReset: () => void;
}

export function ReportScopeFilters({
  accounts,
  accountId,
  defaultAccountId,
  onAccountChange,
  preset,
  onPresetChange,
  dateFrom,
  onDateFromChange,
  dateTo,
  onDateToChange,
  symbol,
  onSymbolChange,
  uniqueSymbols,
  side,
  onSideChange,
  outcome,
  onOutcomeChange,
  strategyId,
  onStrategyChange,
  strategies,
  source,
  onSourceChange,
  tagId,
  onTagChange,
  tags,
  hasActiveFilters,
  onReset,
}: ReportScopeFiltersProps) {
  const extraCount =
    (accountId !== defaultAccountId ? 1 : 0) +
    (side !== 'all' ? 1 : 0) +
    (outcome !== 'all' ? 1 : 0) +
    (strategyId !== 'all' ? 1 : 0) +
    (source !== 'all' ? 1 : 0) +
    (tagId !== 'all' ? 1 : 0);

  const [expanded, setExpanded] = useState(extraCount > 0);

  return (
    <section aria-label="Export filters" className="space-y-3">
      <div className="flex flex-wrap items-center gap-2.5">
        <SegmentedControl
          ariaLabel="Date range preset"
          size="sm"
          value={preset}
          onChange={(v) => onPresetChange(v as ReportDatePreset)}
          options={[
            { key: 'all', label: 'All Time' },
            { key: 'today', label: 'Today' },
            { key: '7d', label: '7D' },
            { key: '30d', label: '30D' },
            { key: '90d', label: '90D' },
          ]}
        />

        <DateRangeButton
          dateFrom={dateFrom}
          dateTo={dateTo}
          isCustomActive={preset === 'custom'}
          onDateFromChange={onDateFromChange}
          onDateToChange={onDateToChange}
          onClear={() => onPresetChange('all')}
        />

        <div className="w-full sm:w-44">
          <SelectMenu
            size="sm"
            value={symbol}
            onChange={onSymbolChange}
            options={[
              { value: 'all', label: 'All Symbols' },
              ...uniqueSymbols.map((s) => ({ value: s, label: s })),
            ]}
          />
        </div>

        <button
          type="button"
          aria-expanded={expanded}
          onClick={() => setExpanded((v) => !v)}
          className="btn-press inline-flex h-[38px] items-center gap-2 rounded-xl border px-3.5 text-xs font-medium sm:h-9"
          style={{
            borderColor: expanded || extraCount > 0 ? 'var(--border-strong)' : 'var(--border)',
            backgroundColor: expanded || extraCount > 0 ? 'var(--bg-elevated)' : 'var(--bg-surface)',
            color: 'var(--text-primary)',
          }}
        >
          <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Filters</span>
          {extraCount > 0 && (
            <span
              className="rounded-full px-1.5 py-0.5 text-[10px] font-semibold tabular-nums"
              style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
            >
              {extraCount}
            </span>
          )}
        </button>

        {hasActiveFilters && (
          <button
            type="button"
            onClick={onReset}
            className="btn-press inline-flex h-[38px] items-center gap-1.5 rounded-xl px-3 text-xs font-medium sm:h-9"
            style={{ color: 'var(--text-secondary)' }}
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Reset</span>
          </button>
        )}
      </div>

      {expanded && (
        <div
          className="motion-mask-reveal grid gap-3 rounded-2xl border p-4 sm:grid-cols-2 lg:grid-cols-5"
          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border)' }}
        >
          <SelectMenu
            size="sm"
            label="Account"
            value={accountId}
            onChange={onAccountChange}
            options={[
              { value: 'all', label: 'All Accounts' },
              ...accounts.map((a) => ({ value: a.id, label: `${a.name} (${a.currency})` })),
            ]}
          />
          <SelectMenu
            size="sm"
            label="Direction"
            value={side}
            onChange={(v) => onSideChange(v as TradeSide | 'all')}
            options={[
              { value: 'all', label: 'Buy & Sell' },
              { value: 'buy', label: 'Buy only' },
              { value: 'sell', label: 'Sell only' },
            ]}
          />
          <SelectMenu
            size="sm"
            label="Outcome"
            value={outcome}
            onChange={(v) => onOutcomeChange(v as TradeOutcome | 'all')}
            options={[
              { value: 'all', label: 'All Outcomes' },
              { value: 'win', label: 'Wins only' },
              { value: 'loss', label: 'Losses only' },
              { value: 'breakeven', label: 'Breakeven' },
            ]}
          />
          <SelectMenu
            size="sm"
            label="Strategy"
            value={strategyId}
            onChange={onStrategyChange}
            options={[
              { value: 'all', label: 'All Strategies' },
              ...strategies.map((s) => ({ value: s.id, label: s.name })),
            ]}
          />
          <SelectMenu
            size="sm"
            label={tags.length > 0 ? 'Tag' : 'Source'}
            value={tags.length > 0 ? tagId : source}
            onChange={(v) =>
              tags.length > 0 ? onTagChange(v) : onSourceChange(v as TradeSource | 'all')
            }
            options={
              tags.length > 0
                ? [{ value: 'all', label: 'All Tags' }, ...tags.map((t) => ({ value: t.id, label: t.name }))]
                : [
                    { value: 'all', label: 'All Sources' },
                    { value: 'manual', label: 'Manual' },
                    { value: 'mt5_import', label: 'MT5 Import' },
                  ]
            }
          />
        </div>
      )}
    </section>
  );
}
