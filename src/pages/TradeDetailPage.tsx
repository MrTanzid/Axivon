import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Pencil, TableProperties, Trash2 } from 'lucide-react';
import { useApp } from '../data/AppContext';
import { deleteTrade, getTradeById, restoreTrade } from '../data/tradeData';
import { getAccountById } from '../data/accountData';
import { listStrategies, listTags } from '../data/strategyTagData';
import { listTradeAttachments } from '../data/journalAttachmentData';
import { classifyOutcome } from '../domain/metrics';
import { formatDateTime, formatMoney, formatPrice } from '../domain/formatters';
import { PageHeader } from '../components/MetricCard';
import { EmptyState } from '../components/EmptyState';
import { TradeDirectionBadge, TradeOutcomeBadge, TradeSourceBadge } from '../components/Badges';
import { TradeExecutionHeroCard } from '../components/TradeExecutionHeroCard';
import { TradeReviewPanel } from '../components/TradeReviewPanel';
import { ScreenshotUploader } from '../components/ScreenshotUploader';
import { ConfirmDialog } from '../components/ConfirmDialog';

export function TradeDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, preferences, refresh, pushToast } = useApp();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [, setAttTick] = useState(0);

  if (!user || !id) return null;

  const data = getTradeById(user.id, id);
  if (!data) {
    return (
      <div className="space-y-5">
        <PageHeader title="Trade Not Found" />
        <EmptyState
          icon={TableProperties}
          title="Unable to locate this trade"
          description="It may have been deleted or belongs to a different account."
          actions={
            <Link
              to="/app/trades"
              className="btn-press rounded-xl px-4 py-2 text-sm font-medium no-underline"
              style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
            >
              Back to Trade History
            </Link>
          }
        />
      </div>
    );
  }

  const { trade, executions } = data;
  const account = getAccountById(user.id, trade.accountId);
  const currency = account?.currency ?? 'USD';
  const tz = account?.timezone ?? 'UTC';
  const numFmt = preferences?.numberFormat ?? 'en-US';
  const dateFmt = preferences?.dateFormat ?? 'MMM d, yyyy';
  const strategy = listStrategies(user.id, true).find((s) => s.id === trade.strategyId);
  const tagMap = new Map(listTags(user.id).map((t) => [t.id, t]));
  const attachments = listTradeAttachments(user.id, trade.id);

  async function handleDelete() {
    if (!user) return;
    const deletedId = trade.id;
    const synced = await deleteTrade(user.id, deletedId);
    setConfirmOpen(false);
    if (synced) {
      pushToast('Trade deleted', 'info', {
        label: 'Undo',
        onClick: () => {
          void restoreTrade(user.id, deletedId);
          refresh();
        },
      });
    }
    refresh();
    navigate('/app/trades');
  }

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <div className="space-y-3">
        <Link
          to="/app/trades"
          className="inline-flex items-center gap-1.5 text-xs font-medium no-underline hover:underline"
          style={{ color: 'var(--text-muted)' }}
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Back to Trade History</span>
        </Link>

        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-2xl font-bold tracking-tight sm:text-[26px]">{trade.symbol}</h1>
              <TradeDirectionBadge side={trade.side} />
              <TradeOutcomeBadge outcome={classifyOutcome(trade.netPnl)} />
              <TradeSourceBadge source={trade.source} editedAfterImport={trade.editedAfterImport} />
            </div>
            <p className="mt-1 text-xs tabular-nums" style={{ color: 'var(--text-muted)' }}>
              {account?.name ?? 'Account'} · Closed {formatDateTime(trade.closedAt, tz, dateFmt)}
            </p>
          </div>

          <div className="flex w-full items-center gap-2.5 sm:w-auto">
            <Link
              to={`/app/trades/${trade.id}/edit`}
              className="btn-press inline-flex h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl border px-3.5 text-xs font-semibold no-underline sm:h-9 sm:flex-none"
              style={{
                borderColor: 'var(--border)',
                backgroundColor: 'var(--bg-surface)',
                color: 'var(--text-primary)',
              }}
            >
              <Pencil className="h-3.5 w-3.5" style={{ color: 'var(--text-secondary)' }} aria-hidden="true" />
              <span>Edit Trade</span>
            </Link>
            <button
              type="button"
              onClick={() => setConfirmOpen(true)}
              className="btn-press inline-flex h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold sm:h-9 sm:flex-none"
              style={{ backgroundColor: 'var(--loss-bg)', color: 'var(--loss)' }}
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Delete</span>
            </button>
          </div>
        </div>
      </div>

      <div className="grid items-stretch gap-6 lg:grid-cols-12">
        <div className="lg:col-span-8">
          <TradeExecutionHeroCard
            trade={trade}
            currency={currency}
            tz={tz}
            dateFmt={dateFmt}
            numFmt={numFmt}
          />
        </div>

        <div className="lg:col-span-4">
          <TradeReviewPanel trade={trade} strategy={strategy} tagMap={tagMap} />
        </div>
      </div>

      <section
        className="rounded-2xl border p-4 sm:p-6"
        style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border)' }}
      >
        <div className="mb-4 flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold">Chart Screenshots</h2>
          {attachments.length > 0 && (
            <span
              className="rounded-md px-2 py-0.5 text-xs font-medium tabular-nums"
              style={{ backgroundColor: 'var(--bg-elevated)', color: 'var(--text-secondary)' }}
            >
              {attachments.length}
            </span>
          )}
        </div>
        <ScreenshotUploader
          tradeId={trade.id}
          attachments={attachments}
          variant="showcase"
          onChanged={() => setAttTick((n) => n + 1)}
        />
      </section>

      {executions.length > 0 && (
        <section
          className="rounded-2xl border p-4 sm:p-6"
          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border)' }}
        >
          <h2 className="mb-3 text-sm font-semibold">Source Executions ({executions.length})</h2>
          <div className="grid gap-2 text-xs sm:grid-cols-2 lg:grid-cols-3">
            {executions.map((ex) => (
              <div
                key={ex.id}
                className="flex items-center justify-between gap-3 rounded-xl px-3.5 py-2.5 tabular-nums"
                style={{ backgroundColor: 'var(--bg-elevated)' }}
              >
                <div>
                  <span className="font-medium capitalize">{ex.executionRole.replace('_', ' ')}</span>
                  <span className="ml-1.5 uppercase" style={{ color: 'var(--text-muted)' }}>
                    {ex.side} {ex.volumeLots.toFixed(2)} @ {formatPrice(ex.price)}
                  </span>
                </div>
                <span className="font-semibold">{formatMoney(ex.grossPnl, currency, numFmt, true)}</span>
              </div>
            ))}
          </div>
        </section>
      )}

      <ConfirmDialog
        open={confirmOpen}
        title="Delete trade?"
        description="This removes the trade from your history and analytics calculations."
        confirmLabel="Delete Trade"
        destructive
        onConfirm={handleDelete}
        onCancel={() => setConfirmOpen(false)}
      />
    </div>
  );
}
