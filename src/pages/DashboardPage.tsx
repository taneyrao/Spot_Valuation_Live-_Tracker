import { useMemo } from 'react';
import {
  Activity,
  FileSpreadsheet,
  FileWarning,
  History,
  Play,
  RefreshCw,
  Table2,
  Users,
} from 'lucide-react';
import type { SheetRow } from '../lib/api';
import {
  getPendingEvaluation,
  getPendingScanning,
  getRowStatus,
  ROW_STATUS_META,
  STATUS_ORDER,
  toNumber,
  type RowStatusKey,
} from '../lib/sheet';
import { formatUpdatedHHMM } from '../lib/time';

type DashboardQuickTab =
  | 'tracker'
  | 'pending'
  | 'sheets'
  | 'actions'
  | 'users'
  | 'audit'
  | 'health';

interface DashboardPageProps {
  rows: SheetRow[];
  loading: boolean;
  isAdmin?: boolean;
  generatedAt?: string | null;
  onRefresh: () => Promise<void>;
  onFilterTrackerByStatus: (status: RowStatusKey) => void;
  onNavigate?: (tab: DashboardQuickTab) => void;
}

export function DashboardPage({
  rows,
  loading,
  isAdmin = false,
  generatedAt,
  onRefresh,
  onFilterTrackerByStatus,
  onNavigate,
}: DashboardPageProps) {
  const stats = useMemo(() => {
    const counts: Record<RowStatusKey, number> = {
      not_reported: 0,
      not_started: 0,
      in_progress: 0,
      completed: 0,
      all_absent: 0,
    };

    let totalEnrolled = 0;
    let totalAbsent = 0;
    let totalPresent = 0;
    let totalScanned = 0;
    let totalPendingScan = 0;
    let totalAllotted = 0;
    let totalEvaluated = 0;
    let totalPendingEval = 0;
    let scanCompletedCourses = 0;
    let evalCompletedCourses = 0;

    const uniqueCodes = new Set<string>();
    const byYear = new Map<
      string,
      {
        year: string;
        total: number;
        not_reported: number;
        not_started: number;
        in_progress: number;
        completed: number;
        all_absent: number;
      }
    >();

    for (const row of rows) {
      const status = getRowStatus(row);
      counts[status] += 1;

      if (row.code) uniqueCodes.add(row.code.trim());

      const enrolled = toNumber(row.enrolled);
      const absent = toNumber(row.absent);
      const present = toNumber(row.present);
      const scanned = toNumber(row.scanned);
      const allotted = toNumber(row.allotted);
      const evaluated = toNumber(row.evaluated);

      totalEnrolled += enrolled;
      totalAbsent += absent;
      totalPresent += present;
      totalScanned += scanned;
      totalPendingScan += getPendingScanning(row);
      totalAllotted += allotted;
      totalEvaluated += evaluated;
      totalPendingEval += getPendingEvaluation(row);

      if (present > 0 && scanned >= present) {
        scanCompletedCourses += 1;
      }
      if (status === 'completed') {
        evalCompletedCourses += 1;
      }

      const yearKey = (row.year || 'Unspecified').trim();
      const entry = byYear.get(yearKey) ?? {
        year: yearKey,
        total: 0,
        not_reported: 0,
        not_started: 0,
        in_progress: 0,
        completed: 0,
        all_absent: 0,
      };
      entry.total += 1;
      entry[status] += 1;
      byYear.set(yearKey, entry);
    }

    const totalRows = rows.length;
    const scanPct =
      totalPresent > 0 ? Math.min(100, Math.round((totalScanned / totalPresent) * 1000) / 10) : 0;
    const evalPct =
      totalAllotted > 0
        ? Math.min(100, Math.round((totalEvaluated / totalAllotted) * 1000) / 10)
        : 0;

    return {
      totalRows,
      uniqueCourses: uniqueCodes.size,
      counts,
      totalEnrolled,
      totalAbsent,
      totalPresent,
      totalScanned,
      totalPendingScan,
      totalAllotted,
      totalEvaluated,
      totalPendingEval,
      scanPct,
      evalPct,
      scanCompletedCourses,
      evalCompletedCourses,
      yearBreakdown: Array.from(byYear.values()),
    };
  }, [rows]);

  return (
    <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">
            {isAdmin ? 'Admin Valuation Dashboard' : 'Valuation Dashboard'}
          </h1>
          <p className="mt-0.5 text-sm text-slate-600">
            Live allotment share, answer sheet scanning and evaluation meters,
            and course counts.
          </p>
        </div>

        <div className="flex items-center gap-3">
          {generatedAt && (
            <span className="font-mono text-xs tabular-nums text-slate-500">
              Updated {formatUpdatedHHMM(generatedAt)}
            </span>
          )}
          <button
            type="button"
            onClick={() => void onRefresh()}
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

      {isAdmin && onNavigate && (
        <section
          aria-label="Admin quick navigation"
          className="mt-5 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-7"
        >
          <button
            type="button"
            onClick={() => onNavigate('tracker')}
            className="flex min-h-[44px] items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-medium text-slate-800 transition-colors hover:border-[#1B365D] hover:text-[#1B365D]"
          >
            <Table2 className="h-4 w-4 shrink-0 text-[#1B365D]" aria-hidden="true" />
            <span>Tracker Sheet</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('pending')}
            className="flex min-h-[44px] items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-medium text-slate-800 transition-colors hover:border-[#1B365D] hover:text-[#1B365D]"
          >
            <FileWarning className="h-4 w-4 shrink-0 text-[#1B365D]" aria-hidden="true" />
            <span>Pending Report</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('sheets')}
            className="flex min-h-[44px] items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-medium text-slate-800 transition-colors hover:border-[#1B365D] hover:text-[#1B365D]"
          >
            <FileSpreadsheet className="h-4 w-4 shrink-0 text-[#1B365D]" aria-hidden="true" />
            <span>Google Sheets</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('actions')}
            className="flex min-h-[44px] items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-medium text-slate-800 transition-colors hover:border-[#1B365D] hover:text-[#1B365D]"
          >
            <Play className="h-4 w-4 shrink-0 text-[#1B365D]" aria-hidden="true" />
            <span>Sheet Actions</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('users')}
            className="flex min-h-[44px] items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-medium text-slate-800 transition-colors hover:border-[#1B365D] hover:text-[#1B365D]"
          >
            <Users className="h-4 w-4 shrink-0 text-[#1B365D]" aria-hidden="true" />
            <span>Manage Users</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('audit')}
            className="flex min-h-[44px] items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-medium text-slate-800 transition-colors hover:border-[#1B365D] hover:text-[#1B365D]"
          >
            <History className="h-4 w-4 shrink-0 text-[#1B365D]" aria-hidden="true" />
            <span>Audit Log</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('health')}
            className="flex min-h-[44px] items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-medium text-slate-800 transition-colors hover:border-[#1B365D] hover:text-[#1B365D]"
          >
            <Activity className="h-4 w-4 shrink-0 text-[#1B365D]" aria-hidden="true" />
            <span>System Health</span>
          </button>
        </section>
      )}

      {/* Status Ribbon */}
      <section className="mt-6 rounded-lg border border-slate-200 bg-white p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-sm font-semibold text-slate-900">
            Allotment Status Share
          </h2>
          <span className="font-mono text-xs tabular-nums text-slate-500">
            Click any count to filter Tracker · {stats.totalRows} total
          </span>
        </div>

        <div
          className="mt-4 flex h-4 w-full overflow-hidden rounded bg-slate-100"
          role="img"
          aria-label="Share of allotments by status"
        >
          {stats.totalRows > 0 &&
            STATUS_ORDER.map((key) => {
              const count = stats.counts[key];
              if (count === 0) return null;
              const pct = (count / stats.totalRows) * 100;
              const meta = ROW_STATUS_META[key];
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => onFilterTrackerByStatus(key)}
                  style={{ width: `${pct}%` }}
                  title={`${meta.label}: ${count} (${pct.toFixed(1)}%)`}
                  className={`h-full transition-opacity hover:opacity-85 ${meta.barColor}`}
                />
              );
            })}
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {STATUS_ORDER.map((key) => {
            const meta = ROW_STATUS_META[key];
            const count = stats.counts[key];
            const pct =
              stats.totalRows > 0
                ? ((count / stats.totalRows) * 100).toFixed(1)
                : '0.0';
            return (
              <button
                key={key}
                type="button"
                onClick={() => onFilterTrackerByStatus(key)}
                className={`rounded-md border p-3.5 text-left transition-colors hover:border-slate-400 ${meta.cardBg} ${meta.cardBorder}`}
              >
                <div className="flex items-center gap-2">
                  <span
                    className={`h-2.5 w-2.5 rounded-xs ${meta.dotColor}`}
                    aria-hidden="true"
                  />
                  <span className="text-xs font-medium text-slate-700">
                    {meta.label}
                  </span>
                </div>
                <div className="mt-2 flex items-baseline justify-between gap-2">
                  <span className="font-mono text-2xl font-semibold tabular-nums text-slate-900">
                    {count}
                  </span>
                  <span className="font-mono text-xs tabular-nums text-slate-600">
                    {pct}%
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Two Meters */}
      <section className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-2">
        <div className="rounded-lg border border-slate-200 bg-white p-6">
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="text-sm font-semibold text-slate-900">
              Answer Sheets Scanned
            </h2>
            <span className="font-mono text-2xl font-semibold tabular-nums text-[#1B365D]">
              {stats.scanPct}%
            </span>
          </div>

          <div className="mt-3 h-3 w-full overflow-hidden rounded bg-slate-100">
            <div
              className="h-full bg-[#1B365D] transition-all"
              style={{ width: `${stats.scanPct}%` }}
            />
          </div>

          <dl className="mt-5 grid grid-cols-3 gap-4 border-t border-slate-100 pt-4 text-xs">
            <div>
              <dt className="text-slate-500">Scanned</dt>
              <dd className="mt-1 font-mono text-base font-semibold tabular-nums text-slate-900">
                {stats.totalScanned.toLocaleString()}
              </dd>
            </div>
            <div>
              <dt className="text-slate-500">Present</dt>
              <dd className="mt-1 font-mono text-base font-semibold tabular-nums text-slate-900">
                {stats.totalPresent.toLocaleString()}
              </dd>
            </div>
            <div>
              <dt className="text-slate-500">Pending Scanning</dt>
              <dd className="mt-1 font-mono text-base font-semibold tabular-nums text-amber-700">
                {stats.totalPendingScan.toLocaleString()}
              </dd>
            </div>
          </dl>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-6">
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="text-sm font-semibold text-slate-900">
              Answer Sheets Evaluated
            </h2>
            <span className="font-mono text-2xl font-semibold tabular-nums text-emerald-700">
              {stats.evalPct}%
            </span>
          </div>

          <div className="mt-3 h-3 w-full overflow-hidden rounded bg-slate-100">
            <div
              className="h-full bg-emerald-600 transition-all"
              style={{ width: `${stats.evalPct}%` }}
            />
          </div>

          <dl className="mt-5 grid grid-cols-3 gap-4 border-t border-slate-100 pt-4 text-xs">
            <div>
              <dt className="text-slate-500">Evaluated</dt>
              <dd className="mt-1 font-mono text-base font-semibold tabular-nums text-slate-900">
                {stats.totalEvaluated.toLocaleString()}
              </dd>
            </div>
            <div>
              <dt className="text-slate-500">Allotted</dt>
              <dd className="mt-1 font-mono text-base font-semibold tabular-nums text-slate-900">
                {stats.totalAllotted.toLocaleString()}
              </dd>
            </div>
            <div>
              <dt className="text-slate-500">Pending Evaluation</dt>
              <dd className="mt-1 font-mono text-base font-semibold tabular-nums text-amber-700">
                {stats.totalPendingEval.toLocaleString()}
              </dd>
            </div>
          </dl>
        </div>
      </section>

      {/* Course Counts */}
      <section className="mt-6 rounded-lg border border-slate-200 bg-white p-6">
        <h2 className="text-sm font-semibold text-slate-900">
          Counts of Courses
        </h2>

        <dl className="mt-4 grid grid-cols-2 gap-4 border-b border-slate-200 pb-5 sm:grid-cols-4">
          <div>
            <dt className="text-xs text-slate-500">Total Allotments</dt>
            <dd className="mt-1 font-mono text-xl font-semibold tabular-nums text-slate-900">
              {stats.totalRows}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500">Unique Course Codes</dt>
            <dd className="mt-1 font-mono text-xl font-semibold tabular-nums text-slate-900">
              {stats.uniqueCourses}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500">Scanning Complete</dt>
            <dd className="mt-1 font-mono text-xl font-semibold tabular-nums text-slate-900">
              {stats.scanCompletedCourses}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500">Evaluation Complete</dt>
            <dd className="mt-1 font-mono text-xl font-semibold tabular-nums text-emerald-700">
              {stats.evalCompletedCourses}
            </dd>
          </div>
        </dl>

        <div className="mt-5 overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="bg-[#1B365D] text-white">
                <th className="px-3 py-2 font-semibold">Year</th>
                <th className="px-3 py-2 text-right font-semibold">Courses</th>
                <th className="px-3 py-2 text-right font-semibold">
                  Not Reported
                </th>
                <th className="px-3 py-2 text-right font-semibold">
                  Not Started
                </th>
                <th className="px-3 py-2 text-right font-semibold">
                  In Progress
                </th>
                <th className="px-3 py-2 text-right font-semibold">
                  Completed
                </th>
                <th className="px-3 py-2 text-right font-semibold">
                  All Absent
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {stats.yearBreakdown.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="px-3 py-6 text-center text-slate-500"
                  >
                    No course rows available.
                  </td>
                </tr>
              ) : (
                stats.yearBreakdown.map((item) => (
                  <tr key={item.year} className="hover:bg-slate-50">
                    <td className="px-3 py-2 font-medium text-slate-900">
                      {item.year}
                    </td>
                    <td className="px-3 py-2 text-right font-mono tabular-nums text-slate-900">
                      {item.total}
                    </td>
                    <td className="px-3 py-2 text-right font-mono tabular-nums text-red-800">
                      {item.not_reported}
                    </td>
                    <td className="px-3 py-2 text-right font-mono tabular-nums text-slate-700">
                      {item.not_started}
                    </td>
                    <td className="px-3 py-2 text-right font-mono tabular-nums text-amber-800">
                      {item.in_progress}
                    </td>
                    <td className="px-3 py-2 text-right font-mono tabular-nums text-emerald-800">
                      {item.completed}
                    </td>
                    <td className="px-3 py-2 text-right font-mono tabular-nums text-zinc-500">
                      {item.all_absent}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
}
