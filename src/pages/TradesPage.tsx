import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { TableProperties } from 'lucide-react';
import { useApp } from '../data/AppContext';
import { deleteTrade, listTrades, restoreTrade } from '../data/tradeData';
import { listStrategies, listTags } from '../data/strategyTagData';
import { listAttachmentCountsByTrade } from '../data/journalAttachmentData';
import { formatMoney } from '../domain/formatters';
import type { TradeOutcome, TradeSide, TradeSource } from '../types/journal';
import { PageHeader } from '../components/MetricCard';
import { TradeFiltersPanel } from '../components/TradeFiltersPanel';
import { TradeCalendarSection } from '../components/TradeCalendarSection';
import { TradeDesktopTable } from '../components/TradeDesktopTable';
import { TradeMobileCards } from '../components/TradeMobileCards';
import { EmptyState } from '../components/EmptyState';
import { ConfirmDialog } from '../components/ConfirmDialog';

const PAGE_SIZE = 10;

export function TradesPage() {
  const { user, profile, preferences, accounts, activeAccountId, refresh, pushToast } = useApp();
  const [searchParams] = useSearchParams();
  const batchParam = searchParams.get('batch');
  const dateParam = searchParams.get('date') ?? '';
  const symbolParam = searchParams.get('symbol') ?? 'all';

  const [search, setSearch] = useState('');
  const [symbol, setSymbol] = useState(symbolParam);
  const [side, setSide] = useState<TradeSide | 'all'>('all');
  const [outcome, setOutcome] = useState<TradeOutcome | 'all'>('all');
  const [source, setSource] = useState<TradeSource | 'all'>('all');
  const [strategyId, setStrategyId] = useState('all');
  const [tagId, setTagId] = useState('all');
  const [dateFrom, setDateFrom] = useState(dateParam);
  const [dateTo, setDateTo] = useState(dateParam);
  const [sortDir, setSortDir] = useState<'desc' | 'asc'>('desc');
  const [page, setPage] = useState(1);
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; symbol: string } | null>(null);

  const numFmt = preferences?.numberFormat ?? 'en-US';
  const dateFmt = preferences?.dateFormat ?? 'MMM d, yyyy';
  const accountMap = new Map(accounts.map((a) => [a.id, a]));
  const strategies = user ? listStrategies(user.id, true) : [];
  const strategyMap = new Map(strategies.map((s) => [s.id, s.name]));
  const tags = user ? listTags(user.id) : [];

  const allAccountTrades = useMemo(
    () => (user ? listTrades(user.id, { accountId: activeAccountId }) : []),
    [user, activeAccountId]
  );
  const uniqueSymbols = useMemo(
    () => Array.from(new Set(allAccountTrades.map((t) => t.symbol))).sort(),
    [allAccountTrades]
  );

  const baseFilter = useMemo(
    () => ({
      accountId: activeAccountId,
      search,
      symbol,
      side,
      outcome,
      source,
      strategyId,
      tagId,
      importBatchId: batchParam,
    }),
    [activeAccountId, search, symbol, side, outcome, source, strategyId, tagId, batchParam]
  );

  const calendarTrades = useMemo(
    () => (user ? listTrades(user.id, baseFilter) : []),
    [user, baseFilter]
  );

  const filtered = useMemo(() => {
    if (!user) return [];
    const list = listTrades(user.id, {
      ...baseFilter,
      dateFrom: dateFrom || undefined,
      dateTo: dateTo || undefined,
    });
    return sortDir === 'asc' ? list.toReversed() : list;
  }, [user, baseFilter, dateFrom, dateTo, sortDir]);

  const activeAccount =
    activeAccountId === 'all' ? null : accounts.find((a) => a.id === activeAccountId) ?? null;
  const calendarTz = activeAccount?.timezone ?? profile?.timezone ?? 'UTC';
  const calendarCurrency = activeAccount?.currency ?? 'USD';
  const mixedCurrencies = !activeAccount && new Set(accounts.map((a) => a.currency)).size > 1;
  const [filtersExpanded, setFiltersExpanded] = useState(false);

  const selectedCalendarDate = dateFrom && dateFrom === dateTo ? dateFrom : '';

  const attCounts = useMemo(
    () => (user ? listAttachmentCountsByTrade(user.id) : {}),
    [user, filtered.length]
  );

  if (!user) return null;

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pageRows = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);
  const filteredNetPnl = filtered.reduce((sum, t) => sum + t.netPnl, 0);

  function resetAllFilters() {
    setSearch('');
    setSymbol('all');
    setSide('all');
    setOutcome('all');
    setSource('all');
    setStrategyId('all');
    setTagId('all');
    setDateFrom('');
    setDateTo('');
    setPage(1);
  }

  async function handleConfirmDelete() {
    if (!user || !deleteTarget) return;
    const removedId = deleteTarget.id;
    const symbolLabel = deleteTarget.symbol;
    const synced = await deleteTrade(user.id, removedId);
    setDeleteTarget(null);
    if (synced) {
      pushToast(`${symbolLabel} trade deleted.`, 'info', {
        label: 'Undo',
        onClick: () => {
          void restoreTrade(user.id, removedId);
          refresh();
        },
      });
    }
    refresh();
  }

  const summarySuffix =
    !mixedCurrencies && filtered.length > 0
      ? ` · ${formatMoney(filteredNetPnl, calendarCurrency, numFmt, true)} net`
      : '';

  return (
    <div className="space-y-5">
      <PageHeader
        title="Trade History"
        description={`${filtered.length} closed ${filtered.length === 1 ? 'trade' : 'trades'}${summarySuffix}${batchParam ? ' (import batch)' : ''}`}
        actions={
          <TradeFiltersPanel
            part="toolbar"
            expanded={filtersExpanded}
            onToggleExpanded={() => setFiltersExpanded((v) => !v)}
            search={search} onSearchChange={(v) => { setSearch(v); setPage(1); }}
            symbol={symbol} onSymbolChange={(v) => { setSymbol(v); setPage(1); }} uniqueSymbols={uniqueSymbols}
            side={side} onSideChange={(v) => { setSide(v); setPage(1); }}
            outcome={outcome} onOutcomeChange={(v) => { setOutcome(v); setPage(1); }}
            source={source} onSourceChange={(v) => { setSource(v); setPage(1); }}
            strategyId={strategyId} onStrategyChange={(v) => { setStrategyId(v); setPage(1); }} strategies={strategies}
            tagId={tagId} onTagChange={(v) => { setTagId(v); setPage(1); }} tags={tags}
            dateFrom={dateFrom} onDateFromChange={(v) => { setDateFrom(v); setPage(1); }}
            dateTo={dateTo} onDateToChange={(v) => { setDateTo(v); setPage(1); }}
            sortDir={sortDir} onToggleSort={() => setSortDir((d) => (d === 'desc' ? 'asc' : 'desc'))}
            onResetAll={resetAllFilters}
          />
        }
      />

      <TradeFiltersPanel
        part="drawer"
        expanded={filtersExpanded}
        onToggleExpanded={() => setFiltersExpanded((v) => !v)}
        search={search} onSearchChange={(v) => { setSearch(v); setPage(1); }}
        symbol={symbol} onSymbolChange={(v) => { setSymbol(v); setPage(1); }} uniqueSymbols={uniqueSymbols}
        side={side} onSideChange={(v) => { setSide(v); setPage(1); }}
        outcome={outcome} onOutcomeChange={(v) => { setOutcome(v); setPage(1); }}
        source={source} onSourceChange={(v) => { setSource(v); setPage(1); }}
        strategyId={strategyId} onStrategyChange={(v) => { setStrategyId(v); setPage(1); }} strategies={strategies}
        tagId={tagId} onTagChange={(v) => { setTagId(v); setPage(1); }} tags={tags}
        dateFrom={dateFrom} onDateFromChange={(v) => { setDateFrom(v); setPage(1); }}
        dateTo={dateTo} onDateToChange={(v) => { setDateTo(v); setPage(1); }}
        sortDir={sortDir} onToggleSort={() => setSortDir((d) => (d === 'desc' ? 'asc' : 'desc'))}
        onResetAll={resetAllFilters}
      />

      <div
        className="grid gap-px overflow-hidden rounded-2xl border"
        style={{ backgroundColor: 'var(--border)', borderColor: 'var(--border)' }}
      >
        <TradeCalendarSection
          trades={calendarTrades}
          timezone={calendarTz}
          currency={calendarCurrency}
          mixedCurrencies={mixedCurrencies}
          numFmt={numFmt}
          selectedDate={selectedCalendarDate}
          onSelectDate={(isoDate) => {
            setDateFrom(isoDate);
            setDateTo(isoDate);
            setPage(1);
          }}
        />

        {pageRows.length === 0 ? (
          <div className="p-6" style={{ backgroundColor: 'var(--bg-surface)' }}>
            <EmptyState
              icon={TableProperties}
              title="No trades match these filters"
              description="Try clearing your search or filters, or select another day on the calendar."
            />
          </div>
        ) : (
          <>
            <TradeMobileCards
              rows={pageRows}
              accountMap={accountMap}
              strategyMap={strategyMap}
              attCounts={attCounts}
              fallbackTz={profile?.timezone ?? 'UTC'}
              dateFmt={dateFmt}
              numFmt={numFmt}
              onDelete={setDeleteTarget}
            />
            <TradeDesktopTable
              rows={pageRows}
              accountMap={accountMap}
              strategyMap={strategyMap}
              attCounts={attCounts}
              fallbackTz={profile?.timezone ?? 'UTC'}
              dateFmt={dateFmt}
              numFmt={numFmt}
              onDelete={setDeleteTarget}
            />
          </>
        )}

        {totalPages > 1 && (
          <div
            className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-xs sm:px-5"
            style={{ backgroundColor: 'var(--bg-surface)', color: 'var(--text-secondary)' }}
          >
            <span className="tabular-nums">
              Showing {(currentPage - 1) * PAGE_SIZE + 1}–{Math.min(filtered.length, currentPage * PAGE_SIZE)} of {filtered.length} trades
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                disabled={currentPage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="btn-press inline-flex h-9 items-center rounded-lg border px-3 font-medium disabled:opacity-40 sm:h-8"
                style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
              >
                Previous
              </button>
              {Array.from({ length: totalPages }, (_, idx) => idx + 1)
                .filter((n) => n === 1 || n === totalPages || Math.abs(n - currentPage) <= 1)
                .reduce<(number | 'ellipsis')[]>((acc, n, i, arr) => {
                  if (i > 0 && n - arr[i - 1] > 1) acc.push('ellipsis');
                  acc.push(n);
                  return acc;
                }, [])
                .map((item, idx) =>
                  item === 'ellipsis' ? (
                    <span key={`e-${idx}`} className="px-1.5" style={{ color: 'var(--text-muted)' }}>
                      &hellip;
                    </span>
                  ) : (
                    <button
                      key={item}
                      type="button"
                      aria-current={item === currentPage ? 'page' : undefined}
                      onClick={() => setPage(item)}
                      className="btn-press inline-flex h-9 min-w-9 items-center justify-center rounded-lg border px-2 font-semibold tabular-nums sm:h-8 sm:min-w-8"
                      style={{
                        backgroundColor: item === currentPage ? 'var(--accent-soft)' : 'var(--bg-elevated)',
                        borderColor: item === currentPage ? 'var(--accent)' : 'var(--border)',
                        color: item === currentPage ? 'var(--accent)' : 'var(--text-primary)',
                      }}
                    >
                      {item}
                    </button>
                  )
                )}
              <button
                type="button"
                disabled={currentPage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="btn-press inline-flex h-9 items-center rounded-lg border px-3 font-medium disabled:opacity-40 sm:h-8"
                style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={`Delete ${deleteTarget?.symbol ?? ''} trade?`}
        description="This removes the trade from your history and recalculates account metrics. You can undo right after."
        confirmLabel="Delete Trade"
        destructive
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
