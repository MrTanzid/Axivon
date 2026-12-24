import { useEffect, useMemo, useState } from 'react';
import { format, subDays } from 'date-fns';
import { useApp } from '../data/AppContext';
import { listAccountTransactions } from '../data/accountData';
import { listTrades } from '../data/tradeData';
import { listStrategies, listTags } from '../data/strategyTagData';
import { buildAllBreakdowns } from '../domain/breakdowns';
import { calculateAccountMetrics } from '../domain/metrics';
import {
  buildBreakdownCsv,
  buildTradesCsv,
  buildTransactionsCsv,
  triggerCsvDownload,
} from '../domain/csvExport';
import type { TradeOutcome, TradeSide, TradeSource } from '../types/journal';
import { PageHeader } from '../components/MetricCard';
import { ReportScopeFilters, type ReportDatePreset } from '../components/ReportScopeFilters';
import { ReportExportGrid, type BreakdownDimension } from '../components/ReportExportGrid';
import { ProGateCard } from '../components/ProGateCard';
import { hasProAccess } from '../domain/planLimits';
import { useNavigate } from 'react-router-dom';

export function ReportsPage() {
  const navigate = useNavigate();
  const { user, profile, preferences, accounts, activeAccountId, pushToast } = useApp();
  const isPro = hasProAccess(profile, user?.email);
  const [accountId, setAccountId] = useState<string>(activeAccountId);
  const [preset, setPreset] = useState<ReportDatePreset>('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [symbol, setSymbol] = useState('all');
  const [side, setSide] = useState<TradeSide | 'all'>('all');
  const [outcome, setOutcome] = useState<TradeOutcome | 'all'>('all');
  const [strategyId, setStrategyId] = useState('all');
  const [source, setSource] = useState<TradeSource | 'all'>('all');
  const [tagId, setTagId] = useState('all');
  const [dimension, setDimension] = useState<BreakdownDimension>('symbol');
  const [exportedKey, setExportedKey] = useState<string | null>(null);

  useEffect(() => {
    setAccountId(activeAccountId);
  }, [activeAccountId]);

  const numFmt = preferences?.numberFormat ?? 'en-US';
  const strategies = user ? listStrategies(user.id, true) : [];
  const tags = user ? listTags(user.id) : [];

  const allAccountTrades = useMemo(
    () => (user ? listTrades(user.id, { accountId }) : []),
    [user, accountId]
  );
  const uniqueSymbols = useMemo(
    () => Array.from(new Set(allAccountTrades.map((t) => t.symbol))).sort(),
    [allAccountTrades]
  );

  const filteredTrades = useMemo(() => {
    if (!user) return [];
    return listTrades(user.id, {
      accountId,
      symbol,
      side,
      outcome,
      strategyId,
      source,
      tagId,
      dateFrom: dateFrom || undefined,
      dateTo: dateTo || undefined,
    });
  }, [user, accountId, symbol, side, outcome, strategyId, source, tagId, dateFrom, dateTo]);

  const filteredTransactions = useMemo(() => {
    if (!user) return [];
    return listAccountTransactions(user.id, accountId).filter((tx) => {
      const day = tx.occurredAt.slice(0, 10);
      if (dateFrom && day < dateFrom) return false;
      if (dateTo && day > dateTo) return false;
      return true;
    });
  }, [user, accountId, dateFrom, dateTo]);

  if (!user) return null;

  const accountMap = new Map(accounts.map((a) => [a.id, a]));
  const selectedAccount = accountId === 'all' ? null : accountMap.get(accountId) ?? null;
  const currency = selectedAccount?.currency ?? 'USD';
  const mixedCurrencies = !selectedAccount && new Set(accounts.map((a) => a.currency)).size > 1;
  const metrics = calculateAccountMetrics(
    filteredTrades,
    selectedAccount?.startingBalance ?? 0,
    filteredTransactions
  );
  const breakdowns = buildAllBreakdowns(filteredTrades, strategies, accounts, profile?.timezone ?? 'UTC');

  const breakdownRows =
    dimension === 'symbol'
      ? breakdowns.bySymbol
      : dimension === 'strategy'
        ? breakdowns.byStrategy
        : dimension === 'weekday'
          ? breakdowns.byWeekday
          : breakdowns.byMonth;

  function applyPreset(next: ReportDatePreset) {
    setPreset(next);
    const today = new Date();
    const todayIso = format(today, 'yyyy-MM-dd');
    if (next === 'all') {
      setDateFrom('');
      setDateTo('');
    } else if (next === 'today') {
      setDateFrom(todayIso);
      setDateTo(todayIso);
    } else if (next === '7d') {
      setDateFrom(format(subDays(today, 6), 'yyyy-MM-dd'));
      setDateTo(todayIso);
    } else if (next === '30d') {
      setDateFrom(format(subDays(today, 29), 'yyyy-MM-dd'));
      setDateTo(todayIso);
    } else if (next === '90d') {
      setDateFrom(format(subDays(today, 89), 'yyyy-MM-dd'));
      setDateTo(todayIso);
    }
  }

  function resetAll() {
    setAccountId(activeAccountId);
    setPreset('all');
    setDateFrom('');
    setDateTo('');
    setSymbol('all');
    setSide('all');
    setOutcome('all');
    setStrategyId('all');
    setSource('all');
    setTagId('all');
  }

  const hasActiveFilters =
    accountId !== activeAccountId ||
    preset !== 'all' ||
    Boolean(dateFrom) ||
    Boolean(dateTo) ||
    symbol !== 'all' ||
    side !== 'all' ||
    outcome !== 'all' ||
    strategyId !== 'all' ||
    source !== 'all' ||
    tagId !== 'all';

  function markExported(key: string) {
    setExportedKey(key);
    window.setTimeout(() => setExportedKey((cur) => (cur === key ? null : cur)), 1800);
  }

  const fileSlug = [
    symbol !== 'all' ? symbol.toLowerCase() : null,
    dateFrom || dateTo ? `${dateFrom || 'start'}_to_${dateTo || 'now'}` : format(new Date(), 'yyyy-MM-dd'),
  ]
    .filter(Boolean)
    .join('-');

  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <PageHeader
        title="Reports & CSV Exports"
        description="Scoped CSV exports & performance snapshots."
      />

      {!isPro && (
        <ProGateCard
          compact
          title="Unlimited CSV / Excel Exports"
          description="Preview your filtered report scope below. Upgrade to Pro to download unlimited trade, analytics, and transaction CSVs."
        />
      )}

      <ReportScopeFilters
        accounts={accounts}
        accountId={accountId}
        defaultAccountId={activeAccountId}
        onAccountChange={setAccountId}
        preset={preset}
        onPresetChange={applyPreset}
        dateFrom={dateFrom}
        onDateFromChange={(v) => {
          setDateFrom(v);
          setPreset('custom');
        }}
        dateTo={dateTo}
        onDateToChange={(v) => {
          setDateTo(v);
          setPreset('custom');
        }}
        symbol={symbol}
        onSymbolChange={setSymbol}
        uniqueSymbols={uniqueSymbols}
        side={side}
        onSideChange={setSide}
        outcome={outcome}
        onOutcomeChange={setOutcome}
        strategyId={strategyId}
        onStrategyChange={setStrategyId}
        strategies={strategies}
        source={source}
        onSourceChange={setSource}
        tagId={tagId}
        onTagChange={setTagId}
        tags={tags}
        hasActiveFilters={hasActiveFilters}
        onReset={resetAll}
      />

      <ReportExportGrid
        trades={filteredTrades}
        breakdownRows={breakdownRows}
        transactions={filteredTransactions}
        netPnl={metrics.netPnl}
        winRate={metrics.winRate}
        wins={metrics.winningTrades}
        losses={metrics.losingTrades}
        currency={currency}
        mixedCurrencies={mixedCurrencies}
        numFmt={numFmt}
        dimension={dimension}
        onDimensionChange={setDimension}
        exportedKey={exportedKey}
        onExportTrades={() => {
          if (!isPro) {
            pushToast('CSV exports require Axivon Pro.', 'info');
            navigate('/app/billing');
            return;
          }
          triggerCsvDownload(`trades-${fileSlug}.csv`, buildTradesCsv(filteredTrades, accounts, strategies));
          markExported('trades');
          pushToast(`Exported ${filteredTrades.length} trades to CSV.`, 'success');
        }}
        onExportBreakdown={() => {
          if (!isPro) {
            pushToast('CSV exports require Axivon Pro.', 'info');
            navigate('/app/billing');
            return;
          }
          triggerCsvDownload(`analytics-${dimension}-${fileSlug}.csv`, buildBreakdownCsv(breakdownRows));
          markExported('breakdown');
          pushToast(`Exported ${dimension} analytics CSV.`, 'success');
        }}
        onExportTransactions={() => {
          if (!isPro) {
            pushToast('CSV exports require Axivon Pro.', 'info');
            navigate('/app/billing');
            return;
          }
          triggerCsvDownload(`transactions-${fileSlug}.csv`, buildTransactionsCsv(filteredTransactions, accounts));
          markExported('tx');
          pushToast('Transactions CSV exported.', 'success');
        }}
      />
    </div>
  );
}
