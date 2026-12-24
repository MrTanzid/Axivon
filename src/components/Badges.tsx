import type { AccountStatus, TradeOutcome, TradeSide, TradeSource } from '../types/journal';

export function TradeDirectionBadge({ side }: { side: TradeSide }) {
  const isBuy = side === 'buy';
  return (
    <span
      className="inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-medium"
      style={{
        backgroundColor: isBuy ? 'var(--profit-bg)' : 'var(--loss-bg)',
        color: isBuy ? 'var(--profit)' : 'var(--loss)',
      }}
    >
      {isBuy ? 'Buy' : 'Sell'}
    </span>
  );
}

export function TradeOutcomeBadge({ outcome }: { outcome: TradeOutcome }) {
  const styles =
    outcome === 'win'
      ? { bg: 'var(--profit-bg)', fg: 'var(--profit)', label: 'Win' }
      : outcome === 'loss'
        ? { bg: 'var(--loss-bg)', fg: 'var(--loss)', label: 'Loss' }
        : { bg: 'var(--bg-elevated)', fg: 'var(--text-secondary)', label: 'Breakeven' };

  return (
    <span
      className="inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-medium"
      style={{ backgroundColor: styles.bg, color: styles.fg }}
    >
      {styles.label}
    </span>
  );
}

export function AccountStatusBadge({ status }: { status: AccountStatus }) {
  const active = status === 'active';
  return (
    <span
      className="inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-medium"
      style={{
        backgroundColor: active ? 'var(--accent-soft)' : 'var(--bg-elevated)',
        color: active ? 'var(--accent)' : 'var(--text-muted)',
      }}
    >
      {active ? 'Active' : 'Archived'}
    </span>
  );
}

export function TradeSourceBadge({
  source,
  editedAfterImport = false,
}: {
  source: TradeSource;
  editedAfterImport?: boolean;
}) {
  const isMt5 = source === 'mt5_import';
  return (
    <span className="inline-flex items-center gap-1.5">
      <span
        className="inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-medium"
        style={{
          backgroundColor: isMt5 ? 'var(--info-bg)' : 'var(--bg-elevated)',
          color: isMt5 ? 'var(--info)' : 'var(--text-secondary)',
        }}
      >
        {isMt5 ? 'MT5' : 'Manual'}
      </span>
      {editedAfterImport && (
        <span
          className="inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium"
          style={{ backgroundColor: 'var(--warning-bg)', color: 'var(--warning)' }}
          title="Core imported fields were modified after import"
        >
          Adjusted
        </span>
      )}
    </span>
  );
}
