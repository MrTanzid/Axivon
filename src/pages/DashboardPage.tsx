import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { BarChart3, Plus, Wallet } from 'lucide-react';
import { useApp } from '../data/AppContext';
import { listAccountTransactions } from '../data/accountData';
import { listTrades } from '../data/tradeData';
import { listStrategies } from '../data/strategyTagData';
import {
  buildRealizedBalanceCurve,
  calculateAccountMetrics,
  calculatePropFirmProgress,
  groupMetricsByCurrency,
} from '../domain/metrics';
import { buildAllBreakdowns, buildPeriodPnlBars } from '../domain/breakdowns';
import {
  buildPeriodComparison,
  calculateDisciplineScore,
  filterTradesByComparisonRange,
  type ComparisonRangeKey,
} from '../domain/analyticsInsights';
import { buildHeatmapDays } from '../domain/ledgerAnalyst';
import { PageHeader } from '../components/MetricCard';
import { EmptyState } from '../components/EmptyState';
import { SegmentedControl } from '../components/SegmentedControl';
import { DashboardAllAccountsSection } from '../components/DashboardAllAccountsSection';
import { DashboardSingleAccountSection } from '../components/DashboardSingleAccountSection';
import { DashboardAnalyticsSection } from '../components/DashboardAnalyticsSection';
import { PropFirmTargetsCard } from '../components/PropFirmTargetsCard';

const RANGE_OPTIONS: Array<{ key: ComparisonRangeKey; label: string }> = [
  { key: '7d', label: '7D' },
  { key: '30d', label: '30D' },
  { key: '90d', label: '90D' },
  { key: '1y', label: '1Y' },
  { key: 'all', label: 'All' },
];

export function DashboardPage() {
  const { user, profile, preferences, accounts, activeAccountId } = useApp();
  const [rangeKey, setRangeKey] = useState<ComparisonRangeKey>('all');
  const [chartMode, setChartMode] = useState<'balance' | 'pnl' | 'drawdown'>('balance');

  const activeAccount =
    activeAccountId === 'all' ? null : accounts.find((a) => a.id === activeAccountId) ?? null;

  const numFmt = preferences?.numberFormat ?? 'en-US';
  const dateFmt = preferences?.dateFormat ?? 'MMM d, yyyy';
  const displayTz = activeAccount?.timezone ?? profile?.timezone ?? 'UTC';
  const currency = activeAccount?.currency ?? 'USD';
  const mixedCurrencies = !activeAccount && new Set(accounts.map((a) => a.currency)).size > 1;

  const allAccountTrades = useMemo(
    () => (user ? listTrades(user.id, { accountId: activeAccountId }) : []),
    [user, activeAccountId]
  );

  const trades = useMemo(() => {
    if (!user) return [];
    return filterTradesByComparisonRange(allAccountTrades, rangeKey).current;
  }, [user, allAccountTrades, rangeKey]);

  const transactions = useMemo(
    () => (user ? listAccountTransactions(user.id, activeAccountId) : []),
    [user, activeAccountId]
  );
  const strategies = useMemo(() => (user ? listStrategies(user.id, true) : []), [user]);

  if (!user) return null;

  if (accounts.length === 0) {
    return (
      <div>
        <PageHeader title="Dashboard" description="Overview of your trading accounts and performance." />
        <EmptyState
          icon={Wallet}
          title="No account profiles yet"
          description="Create your first trading account profile to start recording manual trades or importing MT5 reports."
          actions={
            <Link
              to="/app/accounts/new"
              className="btn-press rounded-lg px-4 py-2 text-sm font-medium no-underline"
              style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
            >
              Create Account
            </Link>
          }
        />
      </div>
    );
  }

  const singleMetrics = activeAccount
    ? calculateAccountMetrics(trades, activeAccount.startingBalance, transactions)
    : calculateAccountMetrics(trades, 0, []);

  const currencyBuckets = !activeAccount
    ? groupMetricsByCurrency(accounts, trades, transactions)
    : [];

  const balanceCurve = activeAccount
    ? buildRealizedBalanceCurve(trades, activeAccount.startingBalance, transactions)
    : [];

  const periodBars = activeAccount
    ? buildPeriodPnlBars(trades, displayTz, rangeKey === '1y' || rangeKey === 'all' ? 'monthly' : 'daily')
    : [];
  const breakdowns = buildAllBreakdowns(trades, strategies, accounts, displayTz);
  const heatmapDays = buildHeatmapDays(trades, displayTz);
  const accountMap = new Map(accounts.map((a) => [a.id, a]));
  const comparison = activeAccount
    ? buildPeriodComparison(allAccountTrades, rangeKey === 'all' ? '30d' : rangeKey, activeAccount.startingBalance)
    : null;
  const discipline = calculateDisciplineScore(singleMetrics, trades);
  const slUsagePct =
    trades.length > 0
      ? Math.round((trades.filter((t) => t.stopLoss !== null && t.stopLoss > 0).length / trades.length) * 100)
      : 0;
  const propFirmProgress = activeAccount
    ? calculatePropFirmProgress(activeAccount, allAccountTrades, transactions)
    : null;

  const filteredOut = allAccountTrades.length > 0 && trades.length === 0;

  return (
    <div className="space-y-3">
      <PageHeader
        title={activeAccount ? `${activeAccount.name} (${activeAccount.currency})` : 'All Accounts Overview'}
        description={
          activeAccount
            ? 'Closed-trade metrics, realized balance curve, and performance analytics.'
            : 'Combined counts, per-currency totals, and cross-account analytics.'
        }
        actions={
          allAccountTrades.length > 0 ? (
            <div className="no-print flex flex-wrap items-center gap-2.5">
              <SegmentedControl
                size="md"
                ariaLabel="Comparison range"
                value={rangeKey}
                onChange={setRangeKey}
                options={RANGE_OPTIONS}
              />
            </div>
          ) : undefined
        }
      />

      {allAccountTrades.length === 0 ? (
        <>
          {activeAccount && propFirmProgress?.hasTargets && (
            <PropFirmTargetsCard account={activeAccount} progress={propFirmProgress} numFmt={numFmt} />
          )}
          <EmptyState
            icon={Plus}
            title="No closed trades in this scope"
            description="Add a completed trade manually or import an exported MetaTrader 5 HTML or CSV report."
            actions={
              <>
                <Link
                  to="/app/trades/new"
                  className="btn-press inline-flex h-10 items-center rounded-xl px-4 text-sm font-medium no-underline"
                  style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
                >
                  Add Trade
                </Link>
                <Link
                  to="/app/import"
                  className="btn-press inline-flex h-10 items-center rounded-xl border px-4 text-sm font-medium no-underline"
                  style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg-elevated)', color: 'var(--text-primary)' }}
                >
                  Import MT5 Data
                </Link>
              </>
            }
          />
        </>
      ) : filteredOut ? (
        <EmptyState
          icon={BarChart3}
          title="No trades in the selected period"
          description="Expand the comparison window to see trades and analytics."
          actions={
            <button
              type="button"
              onClick={() => setRangeKey('all')}
              className="btn-press rounded-xl px-4 py-2 text-xs font-medium"
              style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
            >
              Reset to All Time
            </button>
          }
        />
      ) : (
        <>
          <div className="space-y-3">
            {activeAccount ? (
              <DashboardSingleAccountSection
                activeAccount={activeAccount}
                metrics={singleMetrics}
                balanceCurve={balanceCurve}
                periodBars={periodBars}
                topSymbols={breakdowns.bySymbol}
                recentTrades={trades.slice(0, 6)}
                accountMap={accountMap}
                displayTz={displayTz}
                dateFmt={dateFmt}
                numFmt={numFmt}
                chartMode={chartMode}
                onChangeChartMode={setChartMode}
                comparison30d={comparison}
                comparisonLabel={rangeKey === 'all' ? '30d' : rangeKey}
                discipline={discipline}
                slUsagePct={slUsagePct}
                propFirmProgress={propFirmProgress}
              />
            ) : (
              <DashboardAllAccountsSection
                metrics={singleMetrics}
                activeCount={accounts.filter((a) => a.status === 'active').length}
                currencyBuckets={currencyBuckets}
                accountRows={breakdowns.byAccount}
                numberFormat={numFmt}
              />
            )}

            <DashboardAnalyticsSection
              metrics={singleMetrics}
              trades={trades}
              breakdowns={breakdowns}
              heatmapDays={heatmapDays}
              currency={currency}
              mixedCurrencies={mixedCurrencies}
              numFmt={numFmt}
            />
          </div>
        </>
      )}
    </div>
  );
}
