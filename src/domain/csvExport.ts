import type { AccountProfile, AccountTransaction, Strategy, Trade } from '../types/journal';
import type { BreakdownRow } from './breakdowns';

function escapeCsvCell(value: string | number | null | undefined): string {
  const str = value === null || value === undefined ? '' : String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function toCsv(headers: string[], rows: Array<Array<string | number | null | undefined>>): string {
  const lines = [headers.map(escapeCsvCell).join(',')];
  for (const row of rows) {
    lines.push(row.map(escapeCsvCell).join(','));
  }
  return lines.join('\r\n');
}

export function buildTradesCsv(
  trades: Trade[],
  accounts: AccountProfile[],
  strategies: Strategy[]
): string {
  const accountMap = new Map(accounts.map((a) => [a.id, a]));
  const strategyMap = new Map(strategies.map((s) => [s.id, s.name]));

  const headers = [
    'Trade ID',
    'Account',
    'Currency',
    'Symbol',
    'Side',
    'Source',
    'Opened At (UTC)',
    'Closed At (UTC)',
    'Volume Lots',
    'Entry Price',
    'Exit Price',
    'Stop Loss',
    'Take Profit',
    'Gross PnL',
    'Commission',
    'Swap',
    'Fees',
    'Net PnL',
    'Planned Risk',
    'R-Multiple',
    'Strategy',
    'Pre Emotion',
    'Post Emotion',
    'Discipline',
    'Edited After Import',
    'Notes',
  ];

  const rows = trades.map((t) => {
    const acc = accountMap.get(t.accountId);
    return [
      t.id,
      acc?.name ?? t.accountId,
      acc?.currency ?? '',
      t.symbol,
      t.side,
      t.source,
      t.openedAt,
      t.closedAt,
      t.volumeLots,
      t.entryPrice,
      t.exitPrice,
      t.stopLoss,
      t.takeProfit,
      t.grossPnl,
      t.commission,
      t.swap,
      t.fees,
      t.netPnl,
      t.plannedRiskAmount,
      t.rMultiple,
      t.strategyId ? (strategyMap.get(t.strategyId) ?? '') : '',
      t.preTradeEmotion,
      t.postTradeEmotion,
      t.disciplineScore,
      t.editedAfterImport ? 'yes' : 'no',
      t.notes,
    ];
  });

  return toCsv(headers, rows);
}

export function buildTransactionsCsv(
  transactions: AccountTransaction[],
  accounts: AccountProfile[]
): string {
  const accountMap = new Map(accounts.map((a) => [a.id, a.name]));
  const headers = [
    'Transaction ID',
    'Account',
    'Type',
    'Occurred At (UTC)',
    'Amount',
    'Currency',
    'Reference',
    'Description',
  ];
  const rows = transactions.map((tx) => [
    tx.id,
    accountMap.get(tx.accountId) ?? tx.accountId,
    tx.transactionType,
    tx.occurredAt,
    tx.amount,
    tx.currency,
    tx.externalReference,
    tx.description,
  ]);
  return toCsv(headers, rows);
}

export function buildBreakdownCsv(rowsData: BreakdownRow[]): string {
  const headers = [
    'Category',
    'Trades',
    'Wins',
    'Losses',
    'Breakeven',
    'Win Rate (%)',
    'Net PnL',
    'Profit Factor',
    'Average R',
  ];
  const rows = rowsData.map((r) => [
    r.label,
    r.trades,
    r.wins,
    r.losses,
    r.breakeven,
    r.winRate,
    r.netPnl,
    r.profitFactor ?? 'N/A',
    r.averageR ?? '',
  ]);
  return toCsv(headers, rows);
}

export function triggerCsvDownload(filename: string, csvContent: string): void {
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
