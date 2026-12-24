import { formatMoney } from '../domain/formatters';

interface TradeFormPreviewProps {
  currency: string;
  net: number;
  outcome: string;
  rMultiple: number | null;
  duration: string;
  submitLabel: string;
  onCancel: () => void;
}

export function TradeFormPreview({
  currency,
  net,
  outcome,
  rMultiple,
  duration,
  submitLabel,
  onCancel,
}: TradeFormPreviewProps) {
  return (
    <aside className="space-y-4">
      <div
        className="rounded-2xl border p-5 lg:sticky lg:top-20"
        style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border)' }}
      >
        <h2 className="text-base font-semibold">Calculation Preview</h2>
        <dl className="mt-4 space-y-3 text-sm">
          <div className="flex justify-between">
            <dt style={{ color: 'var(--text-secondary)' }}>Net P&amp;L</dt>
            <dd className="font-semibold tabular-nums" style={{ color: net >= 0 ? 'var(--profit)' : 'var(--loss)' }}>
              {formatMoney(net, currency, 'en-US', true)}
            </dd>
          </div>
          <div className="flex justify-between">
            <dt style={{ color: 'var(--text-secondary)' }}>Outcome</dt>
            <dd className="capitalize">{outcome}</dd>
          </div>
          <div className="flex justify-between">
            <dt style={{ color: 'var(--text-secondary)' }}>R-Multiple</dt>
            <dd className="tabular-nums">{rMultiple !== null ? `${rMultiple}R` : 'N/A'}</dd>
          </div>
          <div className="flex justify-between">
            <dt style={{ color: 'var(--text-secondary)' }}>Duration</dt>
            <dd className="tabular-nums">{duration}</dd>
          </div>
        </dl>
        <div className="mt-6 grid grid-cols-2 gap-2.5 lg:flex lg:flex-col">
          <button
            type="button"
            onClick={onCancel}
            className="btn-press inline-flex h-[44px] w-full items-center justify-center rounded-xl border px-4 text-sm font-medium lg:order-2 lg:h-10"
            style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg-elevated)', color: 'var(--text-primary)' }}
          >
            Cancel
          </button>
          <button
            type="submit"
            className="btn-press inline-flex h-[44px] w-full items-center justify-center rounded-xl px-4 text-sm font-semibold lg:order-1 lg:h-10"
            style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
          >
            {submitLabel}
          </button>
        </div>
      </div>
    </aside>
  );
}
