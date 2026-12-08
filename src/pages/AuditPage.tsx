import { useCallback, useEffect, useMemo, useState } from 'react';
import { RefreshCw, Search } from 'lucide-react';
import { apiGetAudit } from '../lib/api';

export function AuditPage() {
  const [rows, setRows] = useState<Array<Record<string, unknown>>>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState<string>('');

  const loadAudit = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiGetAudit();
      if (res.status >= 400 || !res.data.ok) {
        setError(res.data.message ?? 'Failed to load App Audit Log.');
        return;
      }
      setRows(Array.isArray(res.data.rows) ? res.data.rows : []);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to load App Audit Log.',
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAudit();
  }, [loadAudit]);

  const columns = useMemo(() => {
    const keys: string[] = [];
    const seen = new Set<string>();
    for (const row of rows) {
      for (const k of Object.keys(row)) {
        if (!seen.has(k)) {
          seen.add(k);
          keys.push(k);
        }
      }
    }
    return keys;
  }, [rows]);

  const filteredRows = useMemo(() => {
    const q = query.trim().toLowerCase();
    const ordered = [...rows].reverse();
    if (!q) return ordered;
    return ordered.filter((row) =>
      Object.values(row)
        .map((v) => String(v ?? ''))
        .join(' ')
        .toLowerCase()
        .includes(q),
    );
  }, [rows, query]);

  return (
    <main className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">
            App Audit Log
          </h1>
          <p className="mt-0.5 text-sm text-slate-600">
            Showing the last 50 entries recorded in the sheet audit log.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter audit log…"
              aria-label="Filter audit log"
              className="min-h-[44px] md:min-h-0 rounded-md border border-slate-300 bg-white py-1.5 pl-8 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#1B365D] focus:outline-none"
            />
          </div>

          <button
            type="button"
            onClick={() => void loadAudit()}
            disabled={loading}
            className="inline-flex min-h-[44px] md:min-h-0 items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="mt-5 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900"
        >
          {error}
        </div>
      )}

      {loading && rows.length === 0 ? (
        <div
          className="mt-5 space-y-2 rounded-lg border border-slate-200 bg-white p-4"
          aria-busy="true"
        >
          {[0, 1, 2, 3, 4].map((n) => (
            <div key={n} className="h-8 animate-pulse rounded bg-slate-100" />
          ))}
        </div>
      ) : (
        <div className="mt-5 overflow-x-auto rounded-lg border border-slate-300 bg-white">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="bg-[#1B365D] text-white">
                {columns.length === 0 ? (
                  <th className="px-3 py-2.5 font-semibold">App Audit Log</th>
                ) : (
                  columns.map((col) => (
                    <th
                      key={col}
                      className="border-b border-r border-[#2b4a78] px-3 py-2.5 font-semibold capitalize whitespace-nowrap"
                    >
                      {col}
                    </th>
                  ))
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {filteredRows.length === 0 ? (
                <tr>
                  <td
                    colSpan={Math.max(1, columns.length)}
                    className="px-4 py-10 text-center text-slate-500"
                  >
                    No audit log entries found.
                  </td>
                </tr>
              ) : (
                filteredRows.map((entry, idx) => (
                  <tr key={idx} className="odd:bg-white even:bg-slate-50/70">
                    {columns.map((col) => {
                      const val = entry[col];
                      const isMono =
                        col.toLowerCase().includes('time') ||
                        col.toLowerCase().includes('date') ||
                        col.toLowerCase().includes('email') ||
                        col.toLowerCase() === 'user';
                      return (
                        <td
                          key={col}
                          className={`border-r border-slate-200 px-3 py-2 text-slate-800 ${
                            isMono ? 'font-mono tabular-nums' : ''
                          }`}
                        >
                          {val === null || val === undefined || val === ''
                            ? '—'
                            : String(val)}
                        </td>
                      );
                    })}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}
    </main>
  );
}
