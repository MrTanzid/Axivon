import { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown, Search, X } from 'lucide-react';

export interface InteractiveTableColumn<T> {
  key: keyof T & string;
  label: string;
  align?: 'left' | 'right';
  numeric?: boolean;
  sortable?: boolean;
  tone?: 'default' | 'accent' | 'signal' | 'highlight';
  sortValue?: (row: T) => string | number;
  render?: (row: T) => React.ReactNode;
}

interface InteractiveTableProps<T extends Record<string, unknown>> {
  title?: string;
  description?: string;
  columns: InteractiveTableColumn<T>[];
  rows: T[];
  rowKey: (row: T, index: number) => string;
  filterKey?: keyof T & string;
  searchPlaceholder?: string;
  defaultSortKey?: keyof T & string;
  defaultSortDir?: 'asc' | 'desc';
}

export function InteractiveTable<T extends Record<string, unknown>>({
  title,
  description,
  columns,
  rows,
  rowKey,
  filterKey,
  searchPlaceholder = 'Filter rows...',
  defaultSortKey,
  defaultSortDir = 'asc',
}: InteractiveTableProps<T>) {
  const [query, setQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState<string>('All');
  const [sortKey, setSortKey] = useState<string | null>(defaultSortKey ?? null);
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>(defaultSortDir);

  const filterOptions = useMemo(() => {
    if (!filterKey) return [];
    const seen = new Set<string>();
    for (const row of rows) {
      const val = row[filterKey];
      if (typeof val === 'string' && val.trim()) seen.add(val.trim());
    }
    return ['All', ...Array.from(seen)];
  }, [rows, filterKey]);

  const filteredRows = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = rows.filter((row) => {
      if (filterKey && activeFilter !== 'All') {
        if (String(row[filterKey] ?? '') !== activeFilter) return false;
      }
      if (!q) return true;
      return columns.some((col) => {
        const raw = row[col.key];
        return raw !== null && raw !== undefined && String(raw).toLowerCase().includes(q);
      });
    });

    if (!sortKey) return list;
    const col = columns.find((c) => c.key === sortKey);
    if (!col) return list;

    return [...list].sort((a, b) => {
      const va = col.sortValue ? col.sortValue(a) : (a[col.key] as string | number | undefined) ?? '';
      const vb = col.sortValue ? col.sortValue(b) : (b[col.key] as string | number | undefined) ?? '';
      let cmp = 0;
      if (typeof va === 'number' && typeof vb === 'number') {
        cmp = va - vb;
      } else {
        cmp = String(va).localeCompare(String(vb), undefined, { numeric: true, sensitivity: 'base' });
      }
      return sortDir === 'asc' ? cmp : -cmp;
    });
  }, [rows, query, activeFilter, filterKey, columns, sortKey, sortDir]);

  function toggleSort(key: string) {
    if (sortKey === key) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir('asc');
    }
  }

  return (
    <div className="w-full">
      {/* Open editorial header — zero outer box */}
      {(title || description) && (
        <div className="mb-5 max-w-[65ch]">
          {title && (
            <h3
              className="text-xl font-semibold tracking-[-0.02em] sm:text-2xl"
              style={{ color: 'var(--text-primary)' }}
            >
              {title}
            </h3>
          )}
          {description && (
            <p className="mt-1.5 text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              {description}
            </p>
          )}
        </div>
      )}

      {/* Underline filter tabs + bottom-border search field */}
      <div
        className="flex flex-col gap-4 border-b pb-0 sm:flex-row sm:items-end sm:justify-between"
        style={{ borderColor: 'var(--border)' }}
      >
        {filterOptions.length > 1 ? (
          <div
            className="no-scrollbar flex items-center gap-5 overflow-x-auto"
            role="group"
            aria-label="Filter table category"
          >
            {filterOptions.map((option) => {
              const active = activeFilter === option;
              return (
                <button
                  key={option}
                  type="button"
                  onClick={() => setActiveFilter(option)}
                  aria-pressed={active}
                  className="relative shrink-0 pb-3 text-sm font-medium transition-colors"
                  style={{
                    color: active ? 'var(--text-primary)' : 'var(--text-muted)',
                  }}
                >
                  <span>{option}</span>
                  {active && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-0 -bottom-px h-[2px]"
                      style={{ backgroundColor: 'var(--text-primary)' }}
                    />
                  )}
                </button>
              );
            })}
          </div>
        ) : (
          <span />
        )}

        <div className="relative mb-2 w-full sm:mb-2 sm:w-60">
          <Search
            className="pointer-events-none absolute top-1/2 left-0 h-3.5 w-3.5 -translate-y-1/2"
            style={{ color: 'var(--text-muted)' }}
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={searchPlaceholder}
            aria-label={searchPlaceholder}
            className="h-9 w-full border-0 border-b bg-transparent pr-6 pl-5 text-sm outline-none transition-colors focus:border-[var(--text-primary)]"
            style={{
              borderColor: 'var(--border)',
              color: 'var(--text-primary)',
            }}
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Clear filter"
              className="absolute top-1/2 right-0 -translate-y-1/2 p-1 transition-opacity hover:opacity-70"
              style={{ color: 'var(--text-muted)' }}
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {/* Hairline-ruled table sitting directly on the page canvas */}
      <div className="overflow-x-auto">
        <table className="w-full min-w-[560px] border-collapse text-left text-sm">
          <thead>
            <tr className="border-b" style={{ borderColor: 'var(--border)' }}>
              {columns.map((col, colIdx) => {
                const sortable = col.sortable !== false;
                const isSorted = sortKey === col.key;
                const ariaSort = !sortable
                  ? undefined
                  : isSorted
                    ? sortDir === 'asc'
                      ? 'ascending'
                      : 'descending'
                    : 'none';
                return (
                  <th
                    key={col.key}
                    scope="col"
                    aria-sort={ariaSort}
                    className={`py-3.5 text-xs font-medium ${
                      colIdx === 0 ? 'pr-6 pl-0' : colIdx === columns.length - 1 ? 'pl-6 pr-0' : 'px-4'
                    } ${col.align === 'right' ? 'text-right' : 'text-left'}`}
                    style={{ color: 'var(--text-muted)' }}
                  >
                    {sortable ? (
                      <button
                        type="button"
                        onClick={() => toggleSort(col.key)}
                        className={`inline-flex items-center gap-1.5 font-medium transition-colors hover:text-[var(--text-primary)] ${
                          col.align === 'right' ? 'flex-row-reverse' : ''
                        }`}
                        style={{ color: isSorted ? 'var(--text-primary)' : 'var(--text-muted)' }}
                      >
                        <span>{col.label}</span>
                        {isSorted ? (
                          sortDir === 'asc' ? (
                            <ArrowUp className="h-3 w-3 shrink-0" aria-hidden="true" />
                          ) : (
                            <ArrowDown className="h-3 w-3 shrink-0" aria-hidden="true" />
                          )
                        ) : (
                          <ArrowUpDown className="h-3 w-3 shrink-0 opacity-45" aria-hidden="true" />
                        )}
                      </button>
                    ) : (
                      col.label
                    )}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody className="divide-y" style={{ borderColor: 'var(--border)' }}>
            {filteredRows.length === 0 ? (
              <tr>
                <td
                  colSpan={columns.length}
                  className="py-10 text-left text-sm"
                  style={{ color: 'var(--text-muted)' }}
                >
                  No rows match your current filter.
                </td>
              </tr>
            ) : (
              filteredRows.map((row, index) => (
                <tr key={rowKey(row, index)} className="transition-colors">
                  {columns.map((col, colIdx) => {
                    const isPrimary = colIdx === 0;
                    const textColor = isPrimary
                      ? 'var(--text-primary)'
                      : col.tone === 'signal'
                        ? 'var(--text-muted)'
                        : 'var(--text-secondary)';
                    return (
                      <td
                        key={col.key}
                        className={`py-4 align-top leading-relaxed ${
                          colIdx === 0 ? 'pr-6 pl-0' : colIdx === columns.length - 1 ? 'pl-6 pr-0' : 'px-4'
                        } ${col.align === 'right' ? 'text-right' : 'text-left'} ${
                          col.numeric ? 'tabular-nums' : ''
                        } ${isPrimary ? 'font-medium' : 'font-normal'}`}
                        style={{ color: textColor }}
                      >
                        {col.render ? col.render(row) : String(row[col.key] ?? '')}
                      </td>
                    );
                  })}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Subtle footer line */}
      <div
        className="flex items-center justify-between border-t pt-3 text-xs tabular-nums"
        style={{ borderColor: 'var(--border)', color: 'var(--text-muted)' }}
      >
        <span>
          {filteredRows.length} of {rows.length} {rows.length === 1 ? 'entry' : 'entries'}
        </span>
        <span className="sm:hidden">Scroll horizontally</span>
      </div>
    </div>
  );
}
