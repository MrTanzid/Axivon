import React from 'react';

interface TradeFormCostsSectionProps {
  currency: string;
  entryPrice: string;
  onEntryPriceChange: (v: string) => void;
  exitPrice: string;
  onExitPriceChange: (v: string) => void;
  stopLoss: string;
  onStopLossChange: (v: string) => void;
  takeProfit: string;
  onTakeProfitChange: (v: string) => void;
  grossPnl: string;
  onGrossPnlChange: (v: string) => void;
  plannedRisk: string;
  onPlannedRiskChange: (v: string) => void;
  commission: string;
  onCommissionChange: (v: string) => void;
  swap: string;
  onSwapChange: (v: string) => void;
  fees: string;
  onFeesChange: (v: string) => void;
  fieldErrors: Record<string, string>;
  inputStyle: React.CSSProperties;
}

export function TradeFormCostsSection({
  currency,
  entryPrice,
  onEntryPriceChange,
  exitPrice,
  onExitPriceChange,
  stopLoss,
  onStopLossChange,
  takeProfit,
  onTakeProfitChange,
  grossPnl,
  onGrossPnlChange,
  plannedRisk,
  onPlannedRiskChange,
  commission,
  onCommissionChange,
  swap,
  onSwapChange,
  fees,
  onFeesChange,
  fieldErrors,
  inputStyle,
}: TradeFormCostsSectionProps) {
  return (
    <section className="rounded-xl border p-5" style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border)' }}>
      <h2 className="mb-4 text-base font-semibold">Prices, Costs, and Risk</h2>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="t-entry" className="mb-1.5 block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>Entry Price *</label>
          <input id="t-entry" type="number" step="any" value={entryPrice} onChange={(e) => onEntryPriceChange(e.target.value)} className="w-full rounded-lg border px-3 py-2 text-sm tabular-nums" style={inputStyle} />
          {fieldErrors.entryPrice && <p className="mt-1 text-xs" style={{ color: 'var(--loss)' }}>{fieldErrors.entryPrice}</p>}
        </div>
        <div>
          <label htmlFor="t-exit" className="mb-1.5 block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>Exit Price *</label>
          <input id="t-exit" type="number" step="any" value={exitPrice} onChange={(e) => onExitPriceChange(e.target.value)} className="w-full rounded-lg border px-3 py-2 text-sm tabular-nums" style={inputStyle} />
          {fieldErrors.exitPrice && <p className="mt-1 text-xs" style={{ color: 'var(--loss)' }}>{fieldErrors.exitPrice}</p>}
        </div>
        <div>
          <label htmlFor="t-sl" className="mb-1.5 block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>Stop Loss (optional)</label>
          <input id="t-sl" type="number" step="any" value={stopLoss} onChange={(e) => onStopLossChange(e.target.value)} className="w-full rounded-lg border px-3 py-2 text-sm tabular-nums" style={inputStyle} />
        </div>
        <div>
          <label htmlFor="t-tp" className="mb-1.5 block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>Take Profit (optional)</label>
          <input id="t-tp" type="number" step="any" value={takeProfit} onChange={(e) => onTakeProfitChange(e.target.value)} className="w-full rounded-lg border px-3 py-2 text-sm tabular-nums" style={inputStyle} />
        </div>
        <div>
          <label htmlFor="t-gross" className="mb-1.5 block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>Gross P&amp;L ({currency}) *</label>
          <input id="t-gross" type="number" step="any" value={grossPnl} onChange={(e) => onGrossPnlChange(e.target.value)} className="w-full rounded-lg border px-3 py-2 text-sm tabular-nums" style={inputStyle} />
          {fieldErrors.grossPnl && <p className="mt-1 text-xs" style={{ color: 'var(--loss)' }}>{fieldErrors.grossPnl}</p>}
        </div>
        <div>
          <label htmlFor="t-risk" className="mb-1.5 block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>Planned Cash Risk ({currency})</label>
          <input id="t-risk" type="number" step="any" placeholder="e.g. 100" value={plannedRisk} onChange={(e) => onPlannedRiskChange(e.target.value)} className="w-full rounded-lg border px-3 py-2 text-sm tabular-nums" style={inputStyle} />
          {fieldErrors.plannedRiskAmount && <p className="mt-1 text-xs" style={{ color: 'var(--loss)' }}>{fieldErrors.plannedRiskAmount}</p>}
        </div>
        <div>
          <label htmlFor="t-comm" className="mb-1.5 block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>Commission (signed, e.g. -5.00)</label>
          <input id="t-comm" type="number" step="any" value={commission} onChange={(e) => onCommissionChange(e.target.value)} className="w-full rounded-lg border px-3 py-2 text-sm tabular-nums" style={inputStyle} />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="t-swap" className="mb-1.5 block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>Swap</label>
            <input id="t-swap" type="number" step="any" value={swap} onChange={(e) => onSwapChange(e.target.value)} className="w-full rounded-lg border px-3 py-2 text-sm tabular-nums" style={inputStyle} />
          </div>
          <div>
            <label htmlFor="t-fees" className="mb-1.5 block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>Other Fees</label>
            <input id="t-fees" type="number" step="any" value={fees} onChange={(e) => onFeesChange(e.target.value)} className="w-full rounded-lg border px-3 py-2 text-sm tabular-nums" style={inputStyle} />
          </div>
        </div>
      </div>
    </section>
  );
}
