import { useState } from 'react';
import { ArrowUpDown, Search, SlidersHorizontal, X } from 'lucide-react';
import type { Strategy, Tag, TradeOutcome, TradeSide, TradeSource } from '../types/journal';
import { SegmentedControl } from './SegmentedControl';
import { SelectMenu } from './SelectMenu';

interface TradeFiltersPanelProps {
  search: string;
  onSearchChange: (v: string) => void;
  symbol: string;
  onSymbolChange: (v: string) => void;
  uniqueSymbols: string[];
  side: TradeSide | 'all';
  onSideChange: (v: TradeSide | 'all') => void;
  outcome: TradeOutcome | 'all';
  onOutcomeChange: (v: TradeOutcome | 'all') => void;
  source: TradeSource | 'all';
  onSourceChange: (v: TradeSource | 'all') => void;
  strategyId: string;
  onStrategyChange: (v: string) => void;
  strategies: Strategy[];
  tagId: string;
  onTagChange: (v: string) => void;
  tags: Tag[];
  dateFrom: string;
  onDateFromChange: (v: string) => void;
  dateTo: string;
  onDateToChange: (v: string) => void;
  sortDir: 'desc' | 'asc';
  onToggleSort: () => void;
  onResetAll: () => void;
  expanded?: boolean;
  onToggleExpanded?: () => void;
  part?: 'toolbar' | 'drawer' | 'both';
}

export function TradeFiltersPanel({
  search,
  onSearchChange,
  symbol,
  onSymbolChange,
  uniqueSymbols,
  side,
  onSideChange,
  outcome,
  onOutcomeChange,
  source,
  onSourceChange,
  strategyId,
  onStrategyChange,
  strategies,
  tagId,
  onTagChange,
  tags,
  dateFrom,
  onDateFromChange,
  dateTo,
  onDateToChange,
  sortDir,
  onToggleSort,
  onResetAll,
  expanded: controlledExpanded,
  onToggleExpanded,
  part = 'both',
}: TradeFiltersPanelProps) {
  const activeAdvancedCount =
    (symbol !== 'all' ? 1 : 0) +
    (side !== 'all' ? 1 : 0) +
    (source !== 'all' ? 1 : 0) +
    (strategyId !== 'all' ? 1 : 0) +
    (tagId !== 'all' ? 1 : 0) +
    (dateFrom ? 1 : 0) +
    (dateTo ? 1 : 0);

  const [localExpanded, setLocalExpanded] = useState(activeAdvancedCount > 0);
  const expanded = controlledExpanded ?? localExpanded;
  const toggleExpanded = onToggleExpanded ?? (() => setLocalExpanded((v) => !v));
  const hasAnyFilter = Boolean(search) || outcome !== 'all' || activeAdvancedCount > 0;

  const ctrlStyle = {
    backgroundColor: 'var(--bg-surface)',
    borderColor: 'var(--border)',
    color: 'var(--text-primary)',
  };

  const toolbar = (
    <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
      <div className="relative w-full sm:w-52">
        <Search
          className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2"
          style={{ color: 'var(--text-muted)' }}
          aria-hidden="true"
        />
        <input
          type="search"
          placeholder="Search symbol..."
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
          className="h-[42px] w-full rounded-xl border pr-3 pl-8 text-xs sm:h-10"
          style={ctrlStyle}
        />
      </div>

      <SegmentedControl
        ariaLabel="Outcome filter"
        size="md"
        value={outcome}
        onChange={(v) => onOutcomeChange(v as TradeOutcome | 'all')}
        options={[
          { key: 'all', label: 'All' },
          { key: 'win', label: 'Wins' },
          { key: 'loss', label: 'Losses' },
          { key: 'breakeven', label: 'Flat' },
        ]}
      />

      <button
        type="button"
        onClick={toggleExpanded}
        className="btn-press inline-flex h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl border px-3 text-xs font-medium sm:h-10 sm:flex-none"
        style={{
          borderColor: expanded || activeAdvancedCount > 0 ? 'var(--border-strong)' : 'var(--border)',
          backgroundColor: expanded || activeAdvancedCount > 0 ? 'var(--bg-elevated)' : 'var(--bg-surface)',
          color: 'var(--text-primary)',
        }}
      >
        <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Filters</span>
        {activeAdvancedCount > 0 && (
          <span
            className="rounded-full px-1.5 py-0.5 text-[10px] font-semibold tabular-nums"
            style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
          >
            {activeAdvancedCount}
          </span>
        )}
      </button>

      <button
        type="button"
        onClick={onToggleSort}
        className="btn-press inline-flex h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl border px-3 text-xs font-medium sm:h-10 sm:flex-none"
        style={ctrlStyle}
      >
        <ArrowUpDown className="h-3.5 w-3.5" aria-hidden="true" />
        <span>{sortDir === 'desc' ? 'Newest' : 'Oldest'}</span>
      </button>

      {hasAnyFilter && (
        <button
          type="button"
          onClick={onResetAll}
          className="inline-flex h-[42px] items-center gap-1 rounded-xl px-2.5 text-xs font-medium sm:h-10"
          style={{ color: 'var(--text-secondary)' }}
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Reset</span>
        </button>
      )}
    </div>
  );

  const drawer = expanded ? (
    <div
      className="motion-mask-reveal grid gap-3 rounded-2xl border p-4 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7"
      style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border)' }}
    >
      <SelectMenu
        size="sm"
        value={symbol}
        onChange={onSymbolChange}
        options={[
          { value: 'all', label: 'All Symbols' },
          ...uniqueSymbols.map((s) => ({ value: s, label: s })),
        ]}
      />
      <SelectMenu
        size="sm"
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
        value={source}
        onChange={(v) => onSourceChange(v as TradeSource | 'all')}
        options={[
          { value: 'all', label: 'All Sources' },
          { value: 'manual', label: 'Manual' },
          { value: 'mt5_import', label: 'MT5 Import' },
        ]}
      />
      <SelectMenu
        size="sm"
        value={strategyId}
        onChange={onStrategyChange}
        options={[
          { value: 'all', label: 'All Strategies' },
          ...strategies.map((s) => ({ value: s.id, label: s.name })),
        ]}
      />
      <SelectMenu
        size="sm"
        value={tagId}
        onChange={onTagChange}
        options={[
          { value: 'all', label: 'All Tags' },
          ...tags.map((t) => ({ value: t.id, label: t.name })),
        ]}
      />
      <input
        type="date"
        aria-label="From date"
        value={dateFrom}
        onChange={(e) => onDateFromChange(e.target.value)}
        className="h-10 rounded-xl border px-3 text-xs sm:h-9"
        style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
      />
      <input
        type="date"
        aria-label="To date"
        value={dateTo}
        onChange={(e) => onDateToChange(e.target.value)}
        className="h-10 rounded-xl border px-3 text-xs sm:h-9"
        style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
      />
    </div>
  ) : null;

  if (part === 'toolbar') return toolbar;
  if (part === 'drawer') return drawer;

  return (
    <div className="space-y-3">
      {toolbar}
      {drawer}
    </div>
  );
}
