import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { CheckCircle2, FileUp, RotateCcw } from 'lucide-react';
import { useApp } from '../data/AppContext';
import {
  cancelImportBatch,
  canUndoImportBatch,
  confirmImportBatch,
  getImportBatch,
  toggleStagedTradeSkip,
  undoImportBatch,
  updateImportBatchSettings,
  updateStagedTradeCandidate,
} from '../data/importData';
import { getAccountById } from '../data/accountData';
import { COMMON_TIMEZONES } from '../domain/validation';
import { formatMoney } from '../domain/formatters';
import { MetricCard, PageHeader } from '../components/MetricCard';
import { EmptyState } from '../components/EmptyState';
import { ImportPreviewTable } from '../components/ImportPreviewTable';
import { CsvMappingPanel } from '../components/CsvMappingPanel';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { SelectMenu } from '../components/SelectMenu';

export function ImportDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, preferences, refresh, pushToast } = useApp();
  const [tick, setTick] = useState(0);
  const [undoOpen, setUndoOpen] = useState(false);

  if (!user || !id) return null;

  const batch = getImportBatch(user.id, id);
  if (!batch) {
    return (
      <div className="space-y-5">
        <PageHeader title="Import Batch Not Found" />
        <EmptyState
          icon={FileUp}
          title="Unable to locate this import batch"
          description="It may have been cancelled or belongs to another session."
          actions={
            <Link
              to="/app/import"
              className="btn-press rounded-xl px-4 py-2 text-sm font-medium no-underline"
              style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
            >
              Back to Import
            </Link>
          }
        />
      </div>
    );
  }

  const account = getAccountById(user.id, batch.accountId);
  const currency = account?.currency ?? 'USD';
  const numFmt = preferences?.numberFormat ?? 'en-US';
  const canCommit =
    batch.status === 'needs_review' &&
    (batch.validTradeCount > 0 ||
      batch.stagedTransactions.some((t) => t.rowStatus === 'valid'));

  const undoEligible = batch.status === 'completed' && canUndoImportBatch(user.id, batch.id);

  function handleTimezoneChange(nextTz: string) {
    if (!user || !batch) return;
    updateImportBatchSettings(user.id, batch.id, { timezone: nextTz });
    setTick((n) => n + 1);
    pushToast(`Re-staged timestamps in ${nextTz}.`, 'info');
  }

  async function handleConfirm() {
    if (!user || !batch) return;
    try {
      const updated = await confirmImportBatch(user.id, batch.id);
      pushToast(`Imported ${updated.importedCount} records into ${account?.name}.`, 'success');
      refresh();
      setTick((n) => n + 1);
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Unable to commit import.', 'error');
    }
  }

  function handleCancel() {
    if (!user || !batch) return;
    cancelImportBatch(user.id, batch.id);
    pushToast('Import cancelled.', 'info');
    navigate('/app/import');
  }

  async function handleUndo() {
    if (!user || !batch) return;
    try {
      const synced = await undoImportBatch(user.id, batch.id);
      setUndoOpen(false);
      if (synced) {
        pushToast('Imported batch undone and removed.', 'info');
      }
      refresh();
      navigate('/app/import');
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Unable to undo import.', 'error');
    }
  }

  return (
    <div key={tick} className="space-y-5">
      <PageHeader
        title={`Import Review: ${batch.originalFileName}`}
        description={`Target: ${account?.name ?? 'Account'} (${currency}), status: ${batch.status.replace('_', ' ')}`}
        actions={
          batch.status === 'completed' ? (
            <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-center">
              <Link
                to={`/app/trades?batch=${batch.id}`}
                className="btn-press inline-flex h-[42px] w-full items-center justify-center gap-1.5 rounded-xl px-4 text-sm font-semibold no-underline sm:h-10 sm:w-auto"
                style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
              >
                <CheckCircle2 className="h-4 w-4" />
                <span>View Imported Trades</span>
              </Link>
              {undoEligible && (
                <button
                  type="button"
                  onClick={() => setUndoOpen(true)}
                  className="btn-press inline-flex h-[42px] w-full items-center justify-center gap-1.5 rounded-xl border px-3.5 text-sm font-medium sm:h-10 sm:w-auto"
                  style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg-surface)', color: 'var(--loss)' }}
                >
                  <RotateCcw className="h-4 w-4" />
                  <span>Undo Import</span>
                </button>
              )}
            </div>
          ) : (
            <div className="flex w-full items-center gap-2 sm:w-auto">
              {batch.status !== 'cancelled' && (
                <button
                  type="button"
                  onClick={handleCancel}
                  className="btn-press inline-flex h-[42px] flex-1 items-center justify-center rounded-xl border px-4 text-sm font-medium sm:h-10 sm:flex-none"
                  style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg-surface)', color: 'var(--text-primary)' }}
                >
                  Cancel Import
                </button>
              )}
              <button
                type="button"
                disabled={!canCommit}
                onClick={handleConfirm}
                className="btn-press inline-flex h-[42px] flex-1 items-center justify-center rounded-xl px-4 text-sm font-semibold disabled:opacity-40 sm:h-10 sm:flex-none"
                style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
              >
                Confirm Import
              </button>
            </div>
          )
        }
      />

      {batch.errorSummary && (
        <div
          className="rounded-xl border px-4 py-3 text-sm"
          style={{ backgroundColor: 'var(--warning-bg)', borderColor: 'var(--warning)', color: 'var(--warning)' }}
        >
          {batch.errorSummary}
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-5">
        <MetricCard label="Source Rows" value={batch.totalRows} helper={`Skipped orders/positions: ${batch.skippedCount}`} />
        <MetricCard label="New Trades Ready" value={batch.validTradeCount} helper={`Parsed P&L: ${formatMoney(batch.parsedClosedPnl, currency, numFmt, true)}`} />
        <MetricCard label="Duplicates Skipped" value={batch.duplicateCount} helper="Checked within this account" />
        <MetricCard label="Balance Events" value={batch.stagedTransactions.length} helper="Deposits, withdrawals, fees" />
        <div className="col-span-2 sm:col-span-2 lg:col-span-1">
          <MetricCard
            label="Report Reconciliation"
            value={batch.reportedClosedPnl !== null ? formatMoney(batch.reportedClosedPnl, currency, numFmt, true) : 'N/A'}
            helper={batch.status === 'completed' ? `Committed: ${batch.importedCount}` : `Failed rows: ${batch.failedCount}`}
          />
        </div>
      </div>

      {batch.status === 'needs_review' && (
        <div className="flex flex-wrap items-center gap-3 rounded-2xl border p-4" style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border)' }}>
          <span className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
            Report Timezone
          </span>
          <div className="w-60 max-w-full">
            <SelectMenu
              id="stage-tz"
              value={batch.selectedTimezone}
              options={COMMON_TIMEZONES.map((tz) => ({ value: tz, label: tz }))}
              onChange={handleTimezoneChange}
            />
          </div>
        </div>
      )}

      {batch.sourceType === 'csv' && batch.status === 'needs_review' && batch.csvHeaders.length > 0 && (
        <CsvMappingPanel
          headers={batch.csvHeaders}
          sampleRows={batch.csvSampleRows}
          initialMapping={batch.csvMapping}
          onApply={(mapping) => {
            updateImportBatchSettings(user.id, batch.id, { csvMapping: mapping });
            setTick((n) => n + 1);
            pushToast('CSV column mapping applied.', 'info');
          }}
        />
      )}

      {batch.stagedTrades.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-base font-semibold">Staged Trades ({batch.stagedTrades.length})</h2>
          <ImportPreviewTable
            trades={batch.stagedTrades}
            currency={currency}
            timezone={batch.selectedTimezone}
            editable={batch.status === 'needs_review' && batch.sourceType === 'mt5_screenshot'}
            onToggleSkip={(tempId) => {
              toggleStagedTradeSkip(user.id, batch.id, tempId);
              setTick((n) => n + 1);
            }}
            onEditRow={(tempId, patch) => {
              updateStagedTradeCandidate(user.id, batch.id, tempId, patch);
              setTick((n) => n + 1);
              pushToast('Row updated and re-checked for duplicates.', 'info');
            }}
          />
        </section>
      )}

      {batch.stagedTransactions.length > 0 && (
        <section className="rounded-xl border p-5" style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border)' }}>
          <h2 className="mb-3 text-base font-semibold">Detected Account Transactions ({batch.stagedTransactions.length})</h2>
          <div className="space-y-2">
            {batch.stagedTransactions.map((tx) => (
              <div key={tx.tempId} className="flex items-center justify-between rounded-lg border px-3 py-2 text-sm" style={{ borderColor: 'var(--border)' }}>
                <div>
                  <span className="font-medium capitalize">{tx.transactionType}</span>
                  {tx.description && <span className="ml-2 text-xs" style={{ color: 'var(--text-muted)' }}>{tx.description}</span>}
                </div>
                <span className="tabular-nums">{formatMoney(tx.amount, currency, numFmt, true)}</span>
              </div>
            ))}
          </div>
        </section>
      )}

      <ConfirmDialog
        open={undoOpen}
        title="Undo this import?"
        description="This removes all unedited trades and transactions imported in this batch."
        confirmLabel="Undo Import"
        destructive
        onConfirm={handleUndo}
        onCancel={() => setUndoOpen(false)}
      />
    </div>
  );
}
