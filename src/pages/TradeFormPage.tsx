import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { TableProperties, Trash2, Wallet } from 'lucide-react';
import { useApp } from '../data/AppContext';
import {
  createManualTrade,
  deleteTrade,
  getTradeById,
  restoreTrade,
  updateTrade,
  type ManualTradeInput,
} from '../data/tradeData';
import { listStrategies, listTags } from '../data/strategyTagData';
import { addTradeAttachment, listTradeAttachments } from '../data/journalAttachmentData';
import { TradeForm } from '../components/TradeForm';
import type { PendingScreenshot } from '../components/ScreenshotUploader';
import { PageHeader } from '../components/MetricCard';
import { EmptyState } from '../components/EmptyState';
import { ConfirmDialog } from '../components/ConfirmDialog';

export function TradeFormPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, accounts, activeAccountId, refresh, pushToast } = useApp();
  const [pendingScreenshots, setPendingScreenshots] = useState<PendingScreenshot[]>([]);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [, setAttTick] = useState(0);

  if (!user) return null;

  const isEdit = Boolean(id);
  const existing = id ? getTradeById(user.id, id) : null;
  const activeAccounts = accounts.filter((a) => a.status === 'active');
  const strategies = listStrategies(user.id, false);
  const tags = listTags(user.id);
  const existingAttachments = existing ? listTradeAttachments(user.id, existing.trade.id) : [];

  if (isEdit && !existing) {
    return (
      <div className="space-y-5">
        <PageHeader title="Trade Not Found" />
        <EmptyState
          icon={TableProperties}
          title="This trade record does not exist"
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

  if (!isEdit && activeAccounts.length === 0) {
    return (
      <div>
        <PageHeader title="Add Trade" />
        <EmptyState
          icon={Wallet}
          title="Create an active account first"
          description="Every trade must belong to a trading account profile."
          actions={
            <Link
              to="/app/accounts/new"
              className="rounded-xl px-4 py-2 text-sm font-medium no-underline"
              style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
            >
              Create Account
            </Link>
          }
        />
      </div>
    );
  }

  const initial: Partial<ManualTradeInput> = existing
    ? {
        accountId: existing.trade.accountId,
        symbol: existing.trade.symbol,
        side: existing.trade.side,
        openedAt: existing.trade.openedAt,
        closedAt: existing.trade.closedAt,
        entryPrice: existing.trade.entryPrice,
        exitPrice: existing.trade.exitPrice,
        volumeLots: existing.trade.volumeLots,
        stopLoss: existing.trade.stopLoss,
        takeProfit: existing.trade.takeProfit,
        grossPnl: existing.trade.grossPnl,
        commission: existing.trade.commission,
        swap: existing.trade.swap,
        fees: existing.trade.fees,
        plannedRiskAmount: existing.trade.plannedRiskAmount,
        strategyId: existing.trade.strategyId,
        preTradeEmotion: existing.trade.preTradeEmotion,
        postTradeEmotion: existing.trade.postTradeEmotion,
        disciplineScore: existing.trade.disciplineScore,
        sessionLabel: existing.trade.sessionLabel,
        notes: existing.trade.notes,
        tagIds: existing.trade.tagIds,
      }
    : {
        accountId: activeAccountId !== 'all' ? activeAccountId : activeAccounts[0]?.id,
      };

  function handleSubmit(values: ManualTradeInput) {
    if (!user) return;
    try {
      if (isEdit && existing) {
        const updated = updateTrade(user.id, existing.trade.id, values);
        pushToast('Trade updated.', 'success');
        refresh();
        navigate(`/app/trades/${updated.id}`);
      } else {
        const created = createManualTrade(user.id, values);
        let failedShots = 0;
        for (const shot of pendingScreenshots) {
          try {
            addTradeAttachment(
              user.id,
              created.id,
              { name: shot.name, type: shot.type, size: shot.size },
              shot.dataUrl,
              shot.kind
            );
          } catch {
            failedShots += 1;
          }
        }
        pushToast(
          failedShots > 0
            ? `Trade saved, but ${failedShots} screenshot(s) could not be attached.`
            : 'Trade saved.',
          failedShots > 0 ? 'warning' : 'success'
        );
        refresh();
        navigate(`/app/trades/${created.id}`);
      }
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Unable to save trade.', 'error');
    }
  }

  async function handleDelete() {
    if (!user || !existing) return;
    const deletedId = existing.trade.id;
    const symbolLabel = existing.trade.symbol;
    const synced = await deleteTrade(user.id, deletedId);
    setConfirmDelete(false);
    if (synced) {
      pushToast(`${symbolLabel} trade deleted.`, 'info', {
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
    <div className="mx-auto max-w-4xl space-y-5">
      <PageHeader
        title={isEdit ? `Edit ${existing?.trade.symbol}` : 'Add Manual Trade'}
        description={
          existing?.trade.source === 'mt5_import'
            ? 'Core edits on an imported trade will mark it as Adjusted after import.'
            : 'Record or update a completed trade and attach chart screenshots.'
        }
        actions={
          isEdit && existing ? (
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              className="btn-press inline-flex h-9 items-center gap-1.5 rounded-xl border px-3.5 text-sm font-medium"
              style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg-surface)', color: 'var(--loss)' }}
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
              <span>Delete Trade</span>
            </button>
          ) : undefined
        }
      />
      <TradeForm
        accounts={accounts}
        strategies={strategies}
        tags={tags}
        initial={initial}
        submitLabel={isEdit ? 'Save Changes' : 'Save Trade'}
        onSubmit={handleSubmit}
        onCancel={() => navigate(-1)}
        tradeId={existing?.trade.id}
        attachments={existingAttachments}
        onAttachmentsChanged={() => setAttTick((n) => n + 1)}
        pendingScreenshots={pendingScreenshots}
        onAddPendingScreenshot={(item) => setPendingScreenshots((prev) => [...prev, item])}
        onRemovePendingScreenshot={(tempId) =>
          setPendingScreenshots((prev) => prev.filter((p) => p.tempId !== tempId))
        }
      />
      <ConfirmDialog
        open={confirmDelete}
        title="Delete trade?"
        description="This removes the trade from your history and analytics calculations."
        confirmLabel="Delete Trade"
        destructive
        onConfirm={handleDelete}
        onCancel={() => setConfirmDelete(false)}
      />
    </div>
  );
}
