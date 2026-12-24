import { ShieldAlert, Target, TrendingDown } from 'lucide-react';
import type { PropFirmProgress } from '../domain/metrics';
import { formatMoney } from '../domain/formatters';
import { useApp } from '../data/AppContext';
import { hasProAccess } from '../domain/planLimits';
import { ProGateCard } from './ProGateCard';
import type { AccountProfile, NumberFormatOption } from '../types/journal';

interface PropFirmTargetsCardProps {
  account: AccountProfile;
  progress: PropFirmProgress;
  numFmt: NumberFormatOption;
}

function getDrawdownTone(pct: number, breached: boolean): { color: string; bg: string; label: string } {
  if (breached) {
    return { color: 'var(--loss)', bg: 'var(--loss-bg)', label: 'Limit Breached' };
  }
  if (pct >= 75) {
    return { color: 'var(--highlight)', bg: 'var(--highlight-soft)', label: `${pct}% used` };
  }
  return { color: 'var(--profit)', bg: 'var(--bg-elevated)', label: `${pct}% used` };
}

export function PropFirmTargetsCard({ account, progress, numFmt }: PropFirmTargetsCardProps) {
  const { user, profile } = useApp();
  if (!progress.hasTargets) return null;

  if (!hasProAccess(profile, user?.email)) {
    return (
      <ProGateCard
        compact
        title="Prop-Firm Targets & Drawdown Tracker"
        description="Track live profit targets, daily drawdown limits, and max drawdown buffers on challenge and funded accounts."
      />
    );
  }

  const dailyTone = getDrawdownTone(progress.dailyDrawdownPct, progress.dailyDrawdownBreached);
  const maxTone = getDrawdownTone(progress.maxDrawdownPct, progress.maxDrawdownBreached);

  return (
    <section aria-label="Prop firm targets and drawdown limits" className="grid gap-3 sm:grid-cols-3">
      {/* TP Target */}
      <div
        className="flex flex-col justify-between rounded-2xl border p-4 sm:p-5"
        style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border)' }}
      >
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
              <Target className="h-3.5 w-3.5" style={{ color: 'var(--profit)' }} aria-hidden="true" />
              <span>
                TP Target{progress.profitTargetPct !== null ? ` (${progress.profitTargetPct}%)` : ''}
              </span>
            </span>
            {progress.profitTarget !== null && (
              <span
                className="rounded-md px-2 py-0.5 text-[11px] font-semibold tabular-nums"
                style={{
                  backgroundColor: progress.profitTargetReached
                    ? 'var(--profit-bg)'
                    : progress.netPnl < 0
                      ? 'var(--loss-bg)'
                      : 'var(--bg-elevated)',
                  color: progress.profitTargetReached
                    ? 'var(--profit)'
                    : progress.netPnl < 0
                      ? 'var(--loss)'
                      : 'var(--text-secondary)',
                }}
              >
                {progress.profitTargetReached ? 'Target Reached' : `${progress.profitProgressPct}%`}
              </span>
            )}
          </div>

          {progress.profitTarget !== null ? (
            <div className="mt-3">
              <div className="flex items-baseline justify-between gap-2">
                <span
                  className="text-lg font-bold tracking-tight tabular-nums"
                  style={{ color: progress.netPnl >= 0 ? 'var(--profit)' : 'var(--loss)' }}
                >
                  {formatMoney(progress.netPnl, account.currency, numFmt, true)}
                  <span className="ml-1.5 text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                    ({progress.currentProfitPct >= 0 ? '+' : ''}{progress.currentProfitPct}%)
                  </span>
                </span>
                <span className="text-xs font-medium tabular-nums" style={{ color: 'var(--text-muted)' }}>
                  / {formatMoney(progress.profitTarget, account.currency, numFmt)}
                </span>
              </div>
              <div
                className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full"
                style={{ backgroundColor: 'var(--bg-elevated)' }}
              >
                <div
                  className="h-full rounded-full transition-all duration-500"
                  style={{
                    width: `${progress.profitProgressPct}%`,
                    backgroundColor: progress.profitTargetReached ? 'var(--profit)' : 'var(--accent)',
                  }}
                />
              </div>
              <p className="mt-2 text-[11px] tabular-nums" style={{ color: 'var(--text-muted)' }}>
                {progress.profitTargetReached
                  ? 'Profit target completed'
                  : `${formatMoney(progress.profitRemaining, account.currency, numFmt)} remaining to target`}
              </p>
            </div>
          ) : (
            <div className="mt-3 text-xs" style={{ color: 'var(--text-muted)' }}>
              {progress.profitTargetPct !== null ? 'Set a starting balance to calculate' : 'Not configured'}
            </div>
          )}
        </div>

        {/* Daily Drawdown */}
        <div
          className="flex flex-col justify-between rounded-2xl border p-4 sm:p-5"
          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border)' }}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
              <ShieldAlert className="h-3.5 w-3.5" style={{ color: dailyTone.color }} aria-hidden="true" />
              <span>
                Daily Drawdown{progress.dailyDrawdownLimitPct !== null ? ` (${progress.dailyDrawdownLimitPct}%)` : ''}
              </span>
            </span>
            {progress.dailyDrawdownLimit !== null && (
              <span
                className="rounded-md px-2 py-0.5 text-[11px] font-semibold tabular-nums"
                style={{ backgroundColor: dailyTone.bg, color: dailyTone.color }}
              >
                {dailyTone.label}
              </span>
            )}
          </div>

          {progress.dailyDrawdownLimit !== null ? (
            <div className="mt-3">
              <div className="flex items-baseline justify-between gap-2">
                <span
                  className="text-lg font-bold tracking-tight tabular-nums"
                  style={{ color: progress.dailyLossUsed > 0 ? 'var(--loss)' : 'var(--text-primary)' }}
                >
                  {formatMoney(progress.dailyLossUsed, account.currency, numFmt)}
                  <span className="ml-1.5 text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                    ({progress.dailyLossUsedPct}%)
                  </span>
                </span>
                <span className="text-xs font-medium tabular-nums" style={{ color: 'var(--text-muted)' }}>
                  / {formatMoney(progress.dailyDrawdownLimit, account.currency, numFmt)}
                </span>
              </div>
              <div
                className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full"
                style={{ backgroundColor: 'var(--bg-elevated)' }}
              >
                <div
                  className="h-full rounded-full transition-all duration-500"
                  style={{
                    width: `${progress.dailyDrawdownPct}%`,
                    backgroundColor: dailyTone.color,
                  }}
                />
              </div>
              <p className="mt-2 text-[11px] tabular-nums" style={{ color: 'var(--text-muted)' }}>
                {progress.dailyDrawdownBreached
                  ? 'Daily drawdown limit reached today'
                  : `${formatMoney(progress.dailyDrawdownRemaining, account.currency, numFmt)} daily buffer left`}
              </p>
            </div>
          ) : (
            <div className="mt-3 text-xs" style={{ color: 'var(--text-muted)' }}>
              {progress.dailyDrawdownLimitPct !== null ? 'Set a starting balance to calculate' : 'Not configured'}
            </div>
          )}
        </div>

        {/* Max Drawdown */}
        <div
          className="flex flex-col justify-between rounded-2xl border p-4 sm:p-5"
          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border)' }}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
              <TrendingDown className="h-3.5 w-3.5" style={{ color: maxTone.color }} aria-hidden="true" />
              <span>
                Max Drawdown{progress.maxDrawdownLimitPct !== null ? ` (${progress.maxDrawdownLimitPct}%)` : ''}
              </span>
            </span>
            {progress.maxDrawdownLimit !== null && (
              <span
                className="rounded-md px-2 py-0.5 text-[11px] font-semibold tabular-nums"
                style={{ backgroundColor: maxTone.bg, color: maxTone.color }}
              >
                {maxTone.label}
              </span>
            )}
          </div>

          {progress.maxDrawdownLimit !== null ? (
            <div className="mt-3">
              <div className="flex items-baseline justify-between gap-2">
                <span
                  className="text-lg font-bold tracking-tight tabular-nums"
                  style={{ color: progress.currentDrawdown > 0 ? 'var(--loss)' : 'var(--text-primary)' }}
                >
                  {formatMoney(progress.currentDrawdown, account.currency, numFmt)}
                  <span className="ml-1.5 text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                    ({progress.currentDrawdownPct}%)
                  </span>
                </span>
                <span className="text-xs font-medium tabular-nums" style={{ color: 'var(--text-muted)' }}>
                  / {formatMoney(progress.maxDrawdownLimit, account.currency, numFmt)}
                </span>
              </div>
              <div
                className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full"
                style={{ backgroundColor: 'var(--bg-elevated)' }}
              >
                <div
                  className="h-full rounded-full transition-all duration-500"
                  style={{
                    width: `${progress.maxDrawdownPct}%`,
                    backgroundColor: maxTone.color,
                  }}
                />
              </div>
              <p className="mt-2 text-[11px] tabular-nums" style={{ color: 'var(--text-muted)' }}>
                {progress.maxDrawdownBreached
                  ? 'Max drawdown limit reached'
                  : `${formatMoney(progress.maxDrawdownRemaining, account.currency, numFmt)} max buffer left`}
                {progress.maxRealizedDrawdown > progress.currentDrawdown && (
                  <span> &middot; Peak DD {formatMoney(progress.maxRealizedDrawdown, account.currency, numFmt)}</span>
                )}
              </p>
            </div>
          ) : (
            <div className="mt-3 text-xs" style={{ color: 'var(--text-muted)' }}>
              {progress.maxDrawdownLimitPct !== null ? 'Set a starting balance to calculate' : 'Not configured'}
            </div>
          )}
        </div>
    </section>
  );
}
