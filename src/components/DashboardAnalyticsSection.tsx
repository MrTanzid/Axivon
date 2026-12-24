import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { SummaryMetrics } from '../domain/metrics';
import type { buildAllBreakdowns } from '../domain/breakdowns';
import type { HeatmapDayBucket } from '../domain/ledgerAnalyst';
import type { NumberFormatOption, Trade } from '../types/journal';
import { OutcomeSplitCard, WeekdayHeatmapCard } from './AnalyticsVisuals';
import { AnalyticsBehavioralWidgets } from './AnalyticsBehavioralWidgets';
import { BreakdownTable } from './BreakdownTable';
import { SegmentedControl } from './SegmentedControl';
import { ProGateCard } from './ProGateCard';
import { useApp } from '../data/AppContext';
import { hasProAccess } from '../domain/planLimits';

type BreakdownTab = 'symbol' | 'direction' | 'weekday' | 'month' | 'strategy' | 'emotion' | 'source' | 'account';
const FREE_TABS = new Set<BreakdownTab>(['symbol', 'direction']);

const TABS: Array<{ key: BreakdownTab; label: string }> = [
  { key: 'symbol', label: 'Symbol' },
  { key: 'direction', label: 'Direction' },
  { key: 'weekday', label: 'Weekday' },
  { key: 'month', label: 'Month' },
  { key: 'strategy', label: 'Strategy' },
  { key: 'emotion', label: 'Emotion' },
  { key: 'source', label: 'Source' },
  { key: 'account', label: 'Account' },
];

interface DashboardAnalyticsSectionProps {
  metrics: SummaryMetrics;
  trades: Trade[];
  breakdowns: ReturnType<typeof buildAllBreakdowns>;
  heatmapDays: HeatmapDayBucket[];
  currency: string;
  mixedCurrencies: boolean;
  numFmt: NumberFormatOption;
}

export function DashboardAnalyticsSection({
  metrics,
  trades,
  breakdowns,
  heatmapDays,
  currency,
  mixedCurrencies,
  numFmt,
}: DashboardAnalyticsSectionProps) {
  const navigate = useNavigate();
  const { user, profile } = useApp();
  const isPro = hasProAccess(profile, user?.email);
  const [tab, setTab] = useState<BreakdownTab>('symbol');
  const isTabLocked = !isPro && !FREE_TABS.has(tab);

  const activeRows = breakdowns[
    tab === 'symbol' ? 'bySymbol'
      : tab === 'direction' ? 'byDirection'
      : tab === 'weekday' ? 'byWeekday'
      : tab === 'month' ? 'byMonth'
      : tab === 'strategy' ? 'byStrategy'
      : tab === 'emotion' ? 'byEmotion'
      : tab === 'source' ? 'bySource'
      : 'byAccount'
  ];

  return (
    <>
      <div className="grid gap-3 lg:grid-cols-12">
        <div
          className="overflow-hidden rounded-2xl border lg:col-span-4"
          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border)' }}
        >
          <OutcomeSplitCard metrics={metrics} />
        </div>
        <div
          className="overflow-hidden rounded-2xl border lg:col-span-8"
          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border)' }}
        >
          {isPro ? (
            <WeekdayHeatmapCard
              heatmapDays={heatmapDays}
              currency={currency}
              mixedCurrencies={mixedCurrencies}
              numFmt={numFmt}
            />
          ) : (
            <div className="flex h-full items-center justify-center p-4">
              <ProGateCard
                title="Weekday Performance Heatmap"
                description="Spot your most profitable days and sessions with Pro behavioral analytics."
              />
            </div>
          )}
        </div>
      </div>

      {isPro ? (
        <AnalyticsBehavioralWidgets trades={trades} symbolRows={breakdowns.bySymbol} />
      ) : (
        <ProGateCard
          compact
          title="Behavioral & Discipline Insights"
          description="Unlock emotional bias tracking, overtrading alerts, and full 8-dimensional breakdowns with Pro."
        />
      )}

      {isTabLocked ? (
        <div
          className="overflow-hidden rounded-2xl border"
          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border)' }}
        >
          <div className="border-b px-4 py-3.5 sm:px-5 sm:py-4" style={{ borderColor: 'var(--border)' }}>
            <SegmentedControl
              ariaLabel="Breakdown category"
              value={tab}
              onChange={setTab}
              options={TABS.map((t) => ({
                key: t.key,
                label: !isPro && !FREE_TABS.has(t.key) ? `${t.label} (Pro)` : t.label,
              }))}
            />
          </div>
          <div className="p-5">
            <ProGateCard
              title={`${TABS.find((t) => t.key === tab)?.label ?? 'Advanced'} Breakdown`}
              description="Free includes Symbol and Direction breakdowns. Upgrade to Pro to unlock all 8 performance dimensions."
            />
          </div>
        </div>
      ) : (
        <BreakdownTable
          rows={activeRows}
          currency={currency}
          hidePnlForMixedCurrency={mixedCurrencies && tab !== 'account'}
          exportFilename={`axivon-breakdown-${tab}.csv`}
          onRowClick={(row) =>
            navigate(tab === 'symbol' ? `/app/trades?symbol=${encodeURIComponent(row.label)}` : '/app/trades')
          }
          headerTabs={
            <SegmentedControl
              ariaLabel="Breakdown category"
              value={tab}
              onChange={setTab}
              options={TABS.map((t) => ({
                key: t.key,
                label: !isPro && !FREE_TABS.has(t.key) ? `${t.label} (Pro)` : t.label,
              }))}
            />
          }
        />
      )}
    </>
  );
}
