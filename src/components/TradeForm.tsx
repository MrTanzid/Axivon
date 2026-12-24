import React, { useMemo, useState } from 'react';
import type { AccountProfile, Strategy, Tag, TradeAttachment, TradeSide } from '../types/journal';
import type { ManualTradeInput } from '../data/tradeData';
import { calculateNetPnl, calculateRMultiple, classifyOutcome } from '../domain/metrics';
import { formatDuration } from '../domain/formatters';
import { manualTradeSchema } from '../domain/validation';
import { ScreenshotUploader, type PendingScreenshot } from './ScreenshotUploader';
import { TradeFormCostsSection } from './TradeFormCostsSection';
import { TradeFormPreview } from './TradeFormPreview';
import { TradeFormReviewSection } from './TradeFormReviewSection';

interface TradeFormProps {
  accounts: AccountProfile[];
  strategies: Strategy[];
  tags: Tag[];
  initial?: Partial<ManualTradeInput>;
  submitLabel: string;
  onSubmit: (input: ManualTradeInput) => void;
  onCancel: () => void;
  tradeId?: string;
  attachments?: TradeAttachment[];
  onAttachmentsChanged?: () => void;
  pendingScreenshots?: PendingScreenshot[];
  onAddPendingScreenshot?: (item: PendingScreenshot) => void;
  onRemovePendingScreenshot?: (tempId: string) => void;
}

function toDatetimeLocalValue(iso?: string): string {
  const date = iso ? new Date(iso) : new Date();
  if (Number.isNaN(date.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function numStr(v: number | null | undefined, fallback = ''): string {
  return v !== undefined && v !== null ? String(v) : fallback;
}

export function TradeForm({
  accounts,
  strategies,
  tags,
  initial,
  submitLabel,
  onSubmit,
  onCancel,
  tradeId,
  attachments,
  onAttachmentsChanged,
  pendingScreenshots,
  onAddPendingScreenshot,
  onRemovePendingScreenshot,
}: TradeFormProps) {
  const selectableAccounts = accounts.filter((a) => a.status === 'active' || a.id === initial?.accountId);
  const [accountId, setAccountId] = useState(initial?.accountId ?? selectableAccounts[0]?.id ?? '');
  const [symbol, setSymbol] = useState(initial?.symbol ?? '');
  const [side, setSide] = useState<TradeSide>(initial?.side ?? 'buy');
  const [openedAt, setOpenedAt] = useState(toDatetimeLocalValue(initial?.openedAt));
  const [closedAt, setClosedAt] = useState(toDatetimeLocalValue(initial?.closedAt));
  const [entryPrice, setEntryPrice] = useState(numStr(initial?.entryPrice));
  const [exitPrice, setExitPrice] = useState(numStr(initial?.exitPrice));
  const [volumeLots, setVolumeLots] = useState(numStr(initial?.volumeLots, '0.10'));
  const [stopLoss, setStopLoss] = useState(numStr(initial?.stopLoss));
  const [takeProfit, setTakeProfit] = useState(numStr(initial?.takeProfit));
  const [grossPnl, setGrossPnl] = useState(numStr(initial?.grossPnl));
  const [commission, setCommission] = useState(numStr(initial?.commission, '0'));
  const [swap, setSwap] = useState(numStr(initial?.swap, '0'));
  const [fees, setFees] = useState(numStr(initial?.fees, '0'));
  const [plannedRisk, setPlannedRisk] = useState(numStr(initial?.plannedRiskAmount));
  const [strategyId, setStrategyId] = useState(initial?.strategyId ?? '');
  const [preEmotion, setPreEmotion] = useState(initial?.preTradeEmotion ?? '');
  const [postEmotion, setPostEmotion] = useState(initial?.postTradeEmotion ?? '');
  const [discipline, setDiscipline] = useState(numStr(initial?.disciplineScore));
  const [sessionLabel, setSessionLabel] = useState(initial?.sessionLabel ?? '');
  const [notes, setNotes] = useState(initial?.notes ?? '');
  const [selectedTags, setSelectedTags] = useState<string[]>(initial?.tagIds ?? []);
  const [showReview, setShowReview] = useState(true);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const selectedAccount = accounts.find((a) => a.id === accountId);
  const currency = selectedAccount?.currency ?? 'USD';

  const preview = useMemo(() => {
    const g = Number(grossPnl || 0);
    const c = Number(commission || 0);
    const s = Number(swap || 0);
    const f = Number(fees || 0);
    const r = plannedRisk ? Number(plannedRisk) : null;
    const net = calculateNetPnl(
      Number.isFinite(g) ? g : 0,
      Number.isFinite(c) ? c : 0,
      Number.isFinite(s) ? s : 0,
      Number.isFinite(f) ? f : 0
    );
    const rMultiple = calculateRMultiple(net, r && Number.isFinite(r) ? r : null);
    const outcome = classifyOutcome(net);
    const duration = openedAt && closedAt ? formatDuration(openedAt, closedAt) : '-';
    return { net, rMultiple, outcome, duration };
  }, [grossPnl, commission, swap, fees, plannedRisk, openedAt, closedAt]);

  function toggleTag(id: string) {
    setSelectedTags((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const payload: ManualTradeInput = {
      accountId,
      symbol: symbol.trim().toUpperCase(),
      side,
      openedAt: openedAt ? new Date(openedAt).toISOString() : '',
      closedAt: closedAt ? new Date(closedAt).toISOString() : '',
      entryPrice: Number(entryPrice),
      exitPrice: Number(exitPrice),
      volumeLots: Number(volumeLots),
      stopLoss: stopLoss ? Number(stopLoss) : null,
      takeProfit: takeProfit ? Number(takeProfit) : null,
      grossPnl: Number(grossPnl),
      commission: Number(commission || 0),
      swap: Number(swap || 0),
      fees: Number(fees || 0),
      plannedRiskAmount: plannedRisk ? Number(plannedRisk) : null,
      strategyId: strategyId || null,
      preTradeEmotion: preEmotion || null,
      postTradeEmotion: postEmotion || null,
      disciplineScore: discipline ? Number(discipline) : null,
      sessionLabel: sessionLabel.trim() || null,
      notes: notes.trim() || null,
      tagIds: selectedTags,
    };

    const result = manualTradeSchema.safeParse(payload);
    if (!result.success) {
      const nextErrors: Record<string, string> = {};
      for (const issue of result.error.issues) {
        const key = String(issue.path[0] ?? 'form');
        if (!nextErrors[key]) nextErrors[key] = issue.message;
      }
      setFieldErrors(nextErrors);
      return;
    }

    setFieldErrors({});
    onSubmit(payload);
  }

  const inputStyle = {
    backgroundColor: 'var(--bg-input)',
    borderColor: 'var(--border)',
    color: 'var(--text-primary)',
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {Object.keys(fieldErrors).length > 0 && (
        <div className="rounded-xl border px-4 py-3 text-xs font-medium" style={{ borderColor: 'var(--loss)', backgroundColor: 'var(--loss-bg)', color: 'var(--loss)' }}>
          Please fix the highlighted required fields before saving.
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-3 lg:gap-6">
        <div className="space-y-5 lg:col-span-2 lg:space-y-6">
          <section className="rounded-xl border p-4 sm:p-5" style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border)' }}>
            <h2 className="mb-4 text-base font-semibold">Trade Details</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="t-account" className="mb-1.5 block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>Account Profile *</label>
                <select id="t-account" value={accountId} onChange={(e) => setAccountId(e.target.value)} className="w-full rounded-lg border px-3 py-2 text-sm" style={inputStyle}>
                  <option value="">Select account...</option>
                  {selectableAccounts.map((a) => <option key={a.id} value={a.id}>{a.name} ({a.currency})</option>)}
                </select>
                {fieldErrors.accountId && <p className="mt-1 text-xs" style={{ color: 'var(--loss)' }}>{fieldErrors.accountId}</p>}
              </div>
              <div>
                <label htmlFor="t-symbol" className="mb-1.5 block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>Instrument / Symbol *</label>
                <input id="t-symbol" type="text" placeholder="EURUSD, XAUUSD, US30" value={symbol} onChange={(e) => setSymbol(e.target.value)} className="w-full rounded-lg border px-3 py-2 text-sm uppercase" style={inputStyle} />
                {fieldErrors.symbol && <p className="mt-1 text-xs" style={{ color: 'var(--loss)' }}>{fieldErrors.symbol}</p>}
              </div>
              <div>
                <span className="mb-1.5 block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>Direction *</span>
                <div className="grid grid-cols-2 gap-2">
                  {(['buy', 'sell'] as const).map((dir) => (
                    <button key={dir} type="button" onClick={() => setSide(dir)} className="rounded-lg border py-2 text-sm font-medium capitalize" style={{ borderColor: side === dir ? (dir === 'buy' ? 'var(--profit)' : 'var(--loss)') : 'var(--border)', backgroundColor: side === dir ? (dir === 'buy' ? 'var(--profit-bg)' : 'var(--loss-bg)') : 'var(--bg-input)', color: side === dir ? (dir === 'buy' ? 'var(--profit)' : 'var(--loss)') : 'var(--text-secondary)' }}>
                      {dir}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label htmlFor="t-vol" className="mb-1.5 block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>Volume / Lots *</label>
                <input id="t-vol" type="number" step="any" min="0" value={volumeLots} onChange={(e) => setVolumeLots(e.target.value)} className="w-full rounded-lg border px-3 py-2 text-sm tabular-nums" style={inputStyle} />
                {fieldErrors.volumeLots && <p className="mt-1 text-xs" style={{ color: 'var(--loss)' }}>{fieldErrors.volumeLots}</p>}
              </div>
              <div>
                <label htmlFor="t-open" className="mb-1.5 block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>Entry Date & Time *</label>
                <input id="t-open" type="datetime-local" value={openedAt} onChange={(e) => setOpenedAt(e.target.value)} className="w-full rounded-lg border px-3 py-2 text-sm" style={inputStyle} />
                {fieldErrors.openedAt && <p className="mt-1 text-xs" style={{ color: 'var(--loss)' }}>{fieldErrors.openedAt}</p>}
              </div>
              <div>
                <label htmlFor="t-close" className="mb-1.5 block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>Exit Date & Time *</label>
                <input id="t-close" type="datetime-local" value={closedAt} onChange={(e) => setClosedAt(e.target.value)} className="w-full rounded-lg border px-3 py-2 text-sm" style={inputStyle} />
                {fieldErrors.closedAt && <p className="mt-1 text-xs" style={{ color: 'var(--loss)' }}>{fieldErrors.closedAt}</p>}
              </div>
            </div>
          </section>

          <TradeFormCostsSection
            currency={currency}
            entryPrice={entryPrice}
            onEntryPriceChange={setEntryPrice}
            exitPrice={exitPrice}
            onExitPriceChange={setExitPrice}
            stopLoss={stopLoss}
            onStopLossChange={setStopLoss}
            takeProfit={takeProfit}
            onTakeProfitChange={setTakeProfit}
            grossPnl={grossPnl}
            onGrossPnlChange={setGrossPnl}
            plannedRisk={plannedRisk}
            onPlannedRiskChange={setPlannedRisk}
            commission={commission}
            onCommissionChange={setCommission}
            swap={swap}
            onSwapChange={setSwap}
            fees={fees}
            onFeesChange={setFees}
            fieldErrors={fieldErrors}
            inputStyle={inputStyle}
          />

          <TradeFormReviewSection
            open={showReview}
            onToggleOpen={() => setShowReview((v) => !v)}
            strategies={strategies}
            tags={tags}
            strategyId={strategyId}
            onStrategyChange={setStrategyId}
            sessionLabel={sessionLabel}
            onSessionChange={setSessionLabel}
            preEmotion={preEmotion}
            onPreEmotionChange={setPreEmotion}
            postEmotion={postEmotion}
            onPostEmotionChange={setPostEmotion}
            discipline={discipline}
            onDisciplineChange={setDiscipline}
            selectedTags={selectedTags}
            onToggleTag={toggleTag}
            notes={notes}
            onNotesChange={setNotes}
          />

          <section className="rounded-xl border p-4 sm:p-5" style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border)' }}>
            <h2 className="mb-4 text-base font-semibold">Screenshots</h2>
            <ScreenshotUploader
              tradeId={tradeId}
              attachments={attachments}
              onChanged={onAttachmentsChanged}
              pendingFiles={pendingScreenshots}
              onAddPending={onAddPendingScreenshot}
              onRemovePending={onRemovePendingScreenshot}
            />
          </section>
        </div>

        <TradeFormPreview
          currency={currency}
          net={preview.net}
          outcome={preview.outcome}
          rMultiple={preview.rMultiple}
          duration={preview.duration}
          submitLabel={submitLabel}
          onCancel={onCancel}
        />
      </div>
    </form>
  );
}
