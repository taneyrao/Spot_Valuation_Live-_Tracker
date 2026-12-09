import { useMemo } from 'react';
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  ClipboardList,
  LogOut,
  RefreshCw,
} from 'lucide-react';
import { CopyrightFooter } from '../components/CopyrightFooter';
import { OfflineBanner } from '../components/OfflineBanner';
import { PWAInstallButton } from '../components/PWAInstallButton';
import type { SheetRow } from '../lib/api';
import {
  getPendingEvaluation,
  getRowStatus,
  toNumber,
  type RowStatusKey,
} from '../lib/sheet';
import { formatUpdatedHHMM } from '../lib/time';

interface FacultyPageProps {
  userName: string;
  userEmail: string;
  rows: SheetRow[];
  loading: boolean;
  isOffline?: boolean;
  generatedAt?: string | null;
  error: string | null;
  onRefresh: () => Promise<void>;
  onSignOut: () => Promise<void>;
}

interface DueInfo {
  dueDate: Date;
  dueDateFormatted: string;
  diffDays: number;
  label: string;
  isOverdue: boolean;
  isToday: boolean;
}

const FACULTY_STATUS_STYLES: Record<
  RowStatusKey,
  { label: string; badgeClass: string; barClass: string }
> = {
  not_reported: {
    label: 'Not reported',
    badgeClass: 'bg-red-100 text-red-900 border border-red-200',
    barClass: 'bg-red-600',
  },
  not_started: {
    label: 'Not started',
    badgeClass: 'bg-slate-100 text-slate-800 border border-slate-300',
    barClass: 'bg-slate-500',
  },
  in_progress: {
    label: 'In progress',
    badgeClass: 'bg-amber-100 text-amber-900 border border-amber-200',
    barClass: 'bg-amber-500',
  },
  completed: {
    label: 'Completed',
    badgeClass: 'bg-emerald-100 text-emerald-900 border border-emerald-200',
    barClass: 'bg-emerald-600',
  },
  all_absent: {
    label: 'All absent',
    badgeClass: 'bg-zinc-100 text-zinc-700 border border-zinc-300',
    barClass: 'bg-zinc-400',
  },
};

function parseDueInfo(mailStatus: string): DueInfo | null {
  const match = String(mailStatus ?? '').match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (!match) return null;

  const day = Number(match[1]);
  const month = Number(match[2]);
  const year = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;

  const sentDate = new Date(year, month - 1, day);
  if (
    sentDate.getFullYear() !== year ||
    sentDate.getMonth() !== month - 1 ||
    sentDate.getDate() !== day
  ) {
    return null;
  }

  const dueDate = new Date(year, month - 1, day + 3);
  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const dueStart = new Date(
    dueDate.getFullYear(),
    dueDate.getMonth(),
    dueDate.getDate(),
  );

  const diffDays = Math.round(
    (dueStart.getTime() - todayStart.getTime()) / 86_400_000,
  );

  const dd = String(dueDate.getDate()).padStart(2, '0');
  const mm = String(dueDate.getMonth() + 1).padStart(2, '0');
  const yyyy = dueDate.getFullYear();
  const dueDateFormatted = `${dd}/${mm}/${yyyy}`;

  let label: string;
  if (diffDays < 0) {
    const overdueDays = Math.abs(diffDays);
    label = `Overdue by ${overdueDays} ${overdueDays === 1 ? 'day' : 'days'}`;
  } else if (diffDays === 0) {
    label = 'Due today';
  } else {
    label = `Due in ${diffDays} ${diffDays === 1 ? 'day' : 'days'}`;
  }

  return {
    dueDate,
    dueDateFormatted,
    diffDays,
    label,
    isOverdue: diffDays < 0,
    isToday: diffDays === 0,
  };
}

function isOpenStatus(status: RowStatusKey): boolean {
  return (
    status === 'not_reported' ||
    status === 'not_started' ||
    status === 'in_progress'
  );
}

export function FacultyPage({
  userName,
  userEmail,
  rows,
  loading,
  isOffline = false,
  generatedAt = null,
  error,
  onRefresh,
  onSignOut,
}: FacultyPageProps) {
  const updatedHHMM = formatUpdatedHHMM(generatedAt);
  const displayName = useMemo(() => {
    const trimmed = userName.trim();
    if (trimmed && trimmed.toLowerCase() !== userEmail.toLowerCase()) {
      return trimmed;
    }
    const evaluatorFromRow = rows.find((r) => r.evaluator?.trim())?.evaluator?.trim();
    if (evaluatorFromRow) return evaluatorFromRow;
    return userEmail.split('@')[0] || userEmail;
  }, [userName, userEmail, rows]);

  const summary = useMemo(() => {
    let totalAllotted = 0;
    let totalEvaluated = 0;
    let totalPending = 0;

    for (const row of rows) {
      totalAllotted += toNumber(row.allotted);
      totalEvaluated += toNumber(row.evaluated);
      totalPending += getPendingEvaluation(row);
    }

    const overallPct =
      totalAllotted > 0
        ? Math.min(100, Math.round((totalEvaluated / totalAllotted) * 100))
        : 0;

    return {
      allotments: rows.length,
      totalAllotted,
      totalEvaluated,
      totalPending,
      overallPct,
    };
  }, [rows]);

  const sortedAllotments = useMemo(() => {
    return rows
      .map((row) => {
        const status = getRowStatus(row);
        const due = parseDueInfo(row.mailStatus);
        return { row, status, due, open: isOpenStatus(status) };
      })
      .sort((a, b) => {
        if (a.open !== b.open) {
          return a.open ? -1 : 1;
        }
        const aTime = a.due ? a.due.dueDate.getTime() : Number.MAX_SAFE_INTEGER;
        const bTime = b.due ? b.due.dueDate.getTime() : Number.MAX_SAFE_INTEGER;
        if (aTime !== bTime) {
          return aTime - bTime;
        }
        return String(a.row.date ?? '').localeCompare(String(b.row.date ?? ''));
      });
  }, [rows]);

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
      {/* Compact Mobile-First Header */}
      <header className="sticky top-0 z-30 border-b border-[#2b4a78] bg-[#1B365D] text-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
          <div className="min-w-0">
            <p className="truncate text-xs font-semibold text-white sm:text-sm">
              St. Vincent Pallotti College of Engineering &amp; Technology, Nagpur
            </p>
            <p className="truncate font-mono text-[11px] text-slate-200">
              {userEmail}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <PWAInstallButton />

            <button
              type="button"
              onClick={() => void onRefresh()}
              disabled={loading}
              aria-label="Refresh allotments"
              className="inline-flex min-h-[44px] md:min-h-[36px] items-center gap-1.5 rounded-md border border-white/25 bg-white/10 px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-white/20 disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span className="hidden sm:inline">Refresh</span>
            </button>

            <button
              type="button"
              onClick={() => void onSignOut()}
              aria-label="Sign out"
              className="inline-flex min-h-[44px] md:min-h-[36px] items-center gap-1.5 rounded-md border border-white/25 bg-white/10 px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-white/20 whitespace-nowrap shrink-0"
            >
              <LogOut className="h-3.5 w-3.5 sm:hidden" aria-hidden="true" />
              <span>Sign out</span>
            </button>
          </div>
        </div>
      </header>

      <OfflineBanner visible={isOffline} />

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6">
        {/* Welcome + Overall Progress Meter + Four Numbers */}
        <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <p className="text-xs font-medium text-slate-500">
                Faculty Valuation Portal
                {updatedHHMM && (
                  <span className="ml-2 font-mono tabular-nums text-slate-400">
                    · Updated {updatedHHMM}
                  </span>
                )}
              </p>
              <h1 className="mt-1 text-xl font-semibold tracking-tight text-slate-900 sm:text-2xl">
                Welcome, {displayName}
              </h1>
            </div>
            <span className="font-mono text-2xl font-semibold tabular-nums text-[#1B365D]">
              {summary.overallPct}%
            </span>
          </div>

          <div className="mt-3">
            <div
              className="h-3 w-full overflow-hidden rounded-full bg-slate-100"
              role="progressbar"
              aria-valuenow={summary.overallPct}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Overall evaluation progress"
            >
              <div
                className="h-full rounded-full bg-[#1B365D] transition-all"
                style={{ width: `${summary.overallPct}%` }}
              />
            </div>
            <p className="mt-1.5 font-mono text-xs tabular-nums text-slate-600">
              {summary.totalEvaluated} of {summary.totalAllotted} answer sheets
              evaluated
            </p>
          </div>

          <dl className="mt-5 grid grid-cols-2 gap-3 border-t border-slate-100 pt-4 sm:grid-cols-4">
            <div className="rounded-lg bg-slate-50 p-3">
              <dt className="text-xs text-slate-500">Allotments</dt>
              <dd className="mt-1 font-mono text-xl font-semibold tabular-nums text-slate-900">
                {summary.allotments}
              </dd>
            </div>
            <div className="rounded-lg bg-slate-50 p-3">
              <dt className="text-xs text-slate-500">Sheets Allotted</dt>
              <dd className="mt-1 font-mono text-xl font-semibold tabular-nums text-slate-900">
                {summary.totalAllotted}
              </dd>
            </div>
            <div className="rounded-lg bg-slate-50 p-3">
              <dt className="text-xs text-slate-500">Evaluated</dt>
              <dd className="mt-1 font-mono text-xl font-semibold tabular-nums text-emerald-700">
                {summary.totalEvaluated}
              </dd>
            </div>
            <div className="rounded-lg bg-slate-50 p-3">
              <dt className="text-xs text-slate-500">Pending</dt>
              <dd className="mt-1 font-mono text-xl font-semibold tabular-nums text-amber-700">
                {summary.totalPending}
              </dd>
            </div>
          </dl>
        </section>

        {/* When You Report Instructions Box */}
        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-start gap-3">
            <ClipboardList
              className="mt-0.5 h-5 w-5 shrink-0 text-[#1B365D]"
              aria-hidden="true"
            />
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                When you report
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Please bring the following when reporting to the Spot Valuation
                Centre:
              </p>
              <ol className="mt-2 space-y-1 text-sm text-slate-800">
                <li>
                  <span className="font-medium">(1)</span> Original question
                  paper
                </li>
                <li>
                  <span className="font-medium">(2)</span> Two copies of the
                  scheme of marking signed by the BoS Chairman and the subject
                  faculty member
                </li>
              </ol>
            </div>
          </div>
        </section>

        {error && (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900"
          >
            <span>{error}</span>
            <button
              type="button"
              onClick={() => void onRefresh()}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-md border border-red-300 bg-white px-3 py-1.5 text-xs font-medium text-red-900 transition-colors hover:bg-red-100 disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>Refresh</span>
            </button>
          </div>
        )}

        {/* Allotments List */}
        {loading && rows.length === 0 ? (
          <div className="space-y-3" aria-busy="true">
            {[0, 1, 2].map((n) => (
              <div
                key={n}
                className="h-36 animate-pulse rounded-xl border border-slate-200 bg-white p-5"
              />
            ))}
          </div>
        ) : sortedAllotments.length === 0 ? (
          <section className="rounded-xl border border-slate-200 bg-white px-6 py-12 text-center">
            <CheckCircle2
              className="mx-auto h-8 w-8 text-slate-400"
              aria-hidden="true"
            />
            <h2 className="mt-3 text-base font-semibold text-slate-900">
              No valuation allotted yet
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Please contact the Spot Valuation Centre for allotment details.
            </p>
          </section>
        ) : (
          <section className="space-y-3">
            <div className="flex items-baseline justify-between px-1">
              <h2 className="text-sm font-semibold text-slate-900">
                Your Allotments
              </h2>
              <span className="font-mono text-xs tabular-nums text-slate-500">
                {sortedAllotments.length} total
              </span>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              {sortedAllotments.map(({ row, status, due }) => {
                const statusStyle = FACULTY_STATUS_STYLES[status];
                const allotted = toNumber(row.allotted);
                const evaluated = toNumber(row.evaluated);
                const cardPct =
                  allotted > 0
                    ? Math.min(100, Math.round((evaluated / allotted) * 100))
                    : 0;
                const isClosed = status === 'completed' || status === 'all_absent';

                return (
                  <article
                    key={row.id}
                    className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="font-mono text-xs font-medium text-slate-500">
                            {row.code}
                          </p>
                          <h3 className="mt-0.5 text-base font-semibold leading-snug text-slate-900">
                            {row.subject}
                          </h3>
                        </div>

                        <span
                          className={`inline-flex shrink-0 items-center rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ${statusStyle.badgeClass}`}
                        >
                          {statusStyle.label}
                        </span>
                      </div>

                      <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600">
                        <span>
                          {row.year} · Sem {row.sem}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                          <Calendar
                            className="h-3.5 w-3.5 text-slate-400"
                            aria-hidden="true"
                          />
                          Exam {row.date || '—'}
                        </span>
                      </div>

                      {status === 'not_reported' && (
                        <div className="mt-3 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-red-900">
                          <AlertCircle
                            className="mt-0.5 h-4 w-4 shrink-0 text-red-600"
                            aria-hidden="true"
                          />
                          <span>
                            Please report to the Spot Valuation Centre to start
                            this valuation.
                          </span>
                        </div>
                      )}
                    </div>

                    <div className="mt-4 border-t border-slate-100 pt-3.5">
                      <div className="flex items-baseline justify-between text-xs">
                        <span className="text-slate-500">Evaluation</span>
                        <span className="font-mono font-medium tabular-nums text-slate-900">
                          {evaluated} / {allotted} ({cardPct}%)
                        </span>
                      </div>
                      <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                        <div
                          className={`h-full rounded-full transition-all ${statusStyle.barClass}`}
                          style={{ width: `${cardPct}%` }}
                        />
                      </div>

                      <div className="mt-3 flex items-center justify-between gap-2 text-xs">
                        <span className="text-slate-500">
                          {due ? `Due ${due.dueDateFormatted}` : 'Due date'}
                        </span>
                        {due ? (
                          <span
                            className={`font-medium tabular-nums ${
                              !isClosed && due.isOverdue
                                ? 'text-red-700 font-semibold'
                                : !isClosed && due.isToday
                                  ? 'text-amber-700 font-semibold'
                                  : isClosed
                                    ? 'text-slate-500'
                                    : 'text-slate-800'
                            }`}
                          >
                            {due.label}
                          </span>
                        ) : (
                          <span className="text-slate-400">Not scheduled</span>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        )}
      </main>
      <CopyrightFooter />
    </div>
  );
}
