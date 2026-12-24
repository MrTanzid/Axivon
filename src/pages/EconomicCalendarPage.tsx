import { useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { useApp } from '../data/AppContext';
import { PageHeader } from '../components/MetricCard';
import { SegmentedControl } from '../components/SegmentedControl';
import { SelectMenu } from '../components/SelectMenu';
import { TradingViewEconomicCalendar } from '../components/TradingViewEconomicCalendar';
import { AiMarketAnalysis } from '../components/AiMarketAnalysis';

type ImpactScope = 'all' | 'med_high' | 'high';

const IMPACT_MAP: Record<ImpactScope, string> = {
  all: '-1,0,1',
  med_high: '0,1',
  high: '1',
};

const SUPPORTED_CURRENCIES = ['USD', 'EUR', 'GBP', 'JPY', 'AUD', 'CAD', 'CHF', 'NZD'];

export function EconomicCalendarPage() {
  const { user, resolvedTheme, accounts, activeAccountId } = useApp();
  const [impact, setImpact] = useState<ImpactScope>('high');
  const [currencyScope, setCurrencyScope] = useState<string>('majors');
  const [reloadNonce, setReloadNonce] = useState(0);

  if (!user) return null;

  const activeAccount =
    activeAccountId === 'all' ? null : accounts.find((a) => a.id === activeAccountId) ?? null;
  const accountCurrency =
    activeAccount && SUPPORTED_CURRENCIES.includes(activeAccount.currency)
      ? activeAccount.currency
      : null;

  const currencyFilter =
    currencyScope === 'majors'
      ? 'USD,EUR,GBP,JPY'
      : currencyScope === 'all'
        ? ''
        : currencyScope;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Economic Calendar"
        description="Live macro releases updated automatically throughout each trading day."
        actions={
          <div className="flex w-full flex-col gap-2.5 sm:w-auto sm:flex-row sm:flex-wrap sm:items-center sm:gap-3">
            <div className="w-full sm:w-48">
              <SelectMenu
                size="md"
                value={currencyScope}
                onChange={setCurrencyScope}
                options={[
                  { value: 'majors', label: 'Major Currencies' },
                  { value: 'all', label: 'All Currencies' },
                  ...(accountCurrency
                    ? [{ value: accountCurrency, label: `${accountCurrency} (Account)` }]
                    : []),
                  ...SUPPORTED_CURRENCIES.filter((c) => c !== accountCurrency).map((c) => ({
                    value: c,
                    label: `${c} Only`,
                  })),
                ]}
              />
            </div>

            <SegmentedControl
              ariaLabel="News impact filter"
              size="md"
              value={impact}
              onChange={(v) => setImpact(v as ImpactScope)}
              options={[
                { key: 'all', label: 'All Impact' },
                { key: 'med_high', label: 'Med & High' },
                { key: 'high', label: 'High Only' },
              ]}
            />

            <button
              type="button"
              onClick={() => setReloadNonce((n) => n + 1)}
              aria-label="Refresh economic calendar"
              className="btn-press inline-flex h-[42px] w-full items-center justify-center gap-2 rounded-xl border px-4 text-sm font-medium sm:h-10 sm:w-auto"
              style={{
                borderColor: 'var(--border)',
                backgroundColor: 'var(--bg-surface)',
                color: 'var(--text-primary)',
              }}
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              <span>Refresh</span>
            </button>
          </div>
        }
      />

      <AiMarketAnalysis currencyFilter={currencyFilter} refreshTrigger={reloadNonce} />

      <section
        aria-label="Live economic releases"
        className="h-[70svh] min-h-[460px] w-full sm:h-[calc(100svh-190px)] sm:min-h-[600px]"
      >
        <TradingViewEconomicCalendar
          colorTheme={resolvedTheme}
          importanceFilter={IMPACT_MAP[impact]}
          currencyFilter={currencyFilter}
          reloadNonce={reloadNonce}
          onRetry={() => setReloadNonce((n) => n + 1)}
        />
      </section>
    </div>
  );
}
