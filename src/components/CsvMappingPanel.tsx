import React, { useState } from 'react';
import type { CsvColumnMapping } from '../types/import';

interface CsvMappingPanelProps {
  headers: string[];
  sampleRows: Record<string, string>[];
  initialMapping: CsvColumnMapping | null;
  onApply: (mapping: CsvColumnMapping) => void;
}

export function CsvMappingPanel({
  headers,
  sampleRows,
  initialMapping,
  onApply,
}: CsvMappingPanelProps) {
  const [timestamp, setTimestamp] = useState(initialMapping?.timestamp ?? headers[0] ?? '');
  const [symbol, setSymbol] = useState(initialMapping?.symbol ?? '');
  const [side, setSide] = useState(initialMapping?.side ?? '');
  const [volume, setVolume] = useState(initialMapping?.volume ?? '');
  const [price, setPrice] = useState(initialMapping?.price ?? '');
  const [profit, setProfit] = useState(initialMapping?.profit ?? '');
  const [commission, setCommission] = useState(initialMapping?.commission ?? '');
  const [swap, setSwap] = useState(initialMapping?.swap ?? '');
  const [fees, setFees] = useState(initialMapping?.fees ?? '');
  const [dealId, setDealId] = useState(initialMapping?.dealId ?? '');
  const [positionId, setPositionId] = useState(initialMapping?.positionId ?? '');
  const [entryType, setEntryType] = useState(initialMapping?.entryType ?? '');
  const [decimalSeparator, setDecimalSeparator] = useState<'.' | ','>(
    initialMapping?.decimalSeparator ?? '.'
  );

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!timestamp || !symbol || !side || !volume || !price) return;
    onApply({
      timestamp,
      symbol,
      side,
      volume,
      price,
      profit: profit || undefined,
      commission: commission || undefined,
      swap: swap || undefined,
      fees: fees || undefined,
      dealId: dealId || undefined,
      positionId: positionId || undefined,
      entryType: entryType || undefined,
      decimalSeparator,
    });
  }

  const selectStyle = {
    backgroundColor: 'var(--bg-input)',
    borderColor: 'var(--border)',
    color: 'var(--text-primary)',
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-4 rounded-xl border p-5"
      style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border)' }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-base font-semibold">CSV Column Mapping</h3>
        <button
          type="submit"
          className="rounded-lg px-3.5 py-1.5 text-sm font-medium"
          style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
        >
          Apply Mapping
        </button>
      </div>

      <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {[
          { label: 'Timestamp *', val: timestamp, set: setTimestamp, req: true },
          { label: 'Symbol *', val: symbol, set: setSymbol, req: true },
          { label: 'Side / Type *', val: side, set: setSide, req: true },
          { label: 'Volume *', val: volume, set: setVolume, req: true },
          { label: 'Price *', val: price, set: setPrice, req: true },
          { label: 'Profit', val: profit, set: setProfit, req: false },
          { label: 'Commission', val: commission, set: setCommission, req: false },
          { label: 'Swap', val: swap, set: setSwap, req: false },
          { label: 'Fees', val: fees, set: setFees, req: false },
          { label: 'Deal / Ticket ID', val: dealId, set: setDealId, req: false },
          { label: 'Position ID', val: positionId, set: setPositionId, req: false },
          { label: 'In/Out Direction', val: entryType, set: setEntryType, req: false },
        ].map((field) => (
          <div key={field.label}>
            <label className="mb-1 block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
              {field.label}
            </label>
            <select
              required={field.req}
              value={field.val}
              onChange={(e) => field.set(e.target.value)}
              className="w-full rounded-lg border px-2.5 py-1.5 text-sm"
              style={selectStyle}
            >
              <option value="">{field.req ? 'Select column...' : 'None'}</option>
              {headers.map((h) => (
                <option key={h} value={h}>
                  {h}
                </option>
              ))}
            </select>
          </div>
        ))}

        <div>
          <label className="mb-1 block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
            Decimal Separator
          </label>
          <select
            value={decimalSeparator}
            onChange={(e) => setDecimalSeparator(e.target.value as '.' | ',')}
            className="w-full rounded-lg border px-2.5 py-1.5 text-sm"
            style={selectStyle}
          >
            <option value=".">Dot (1234.56)</option>
            <option value=",">Comma (1234,56)</option>
          </select>
        </div>
      </div>

      {sampleRows.length > 0 && (
        <div className="overflow-x-auto rounded-lg border" style={{ borderColor: 'var(--border)' }}>
          <table className="w-full text-left text-xs">
            <thead style={{ backgroundColor: 'var(--bg-elevated)', color: 'var(--text-secondary)' }}>
              <tr>
                {headers.map((h) => (
                  <th key={h} className="px-2.5 py-2 font-medium">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {sampleRows.map((row, idx) => (
                <tr key={idx} className="border-t" style={{ borderColor: 'var(--border)' }}>
                  {headers.map((h) => (
                    <td key={h} className="whitespace-nowrap px-2.5 py-1.5 tabular-nums">
                      {row[h]}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </form>
  );
}
