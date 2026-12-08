import { useState } from 'react';
import { AlertTriangle, CheckCircle2, Play, RefreshCw, XCircle } from 'lucide-react';
import { EmailConfirmModal } from '../components/EmailConfirmModal';
import { SHEET_ACTIONS, type SheetActionDef } from '../lib/actions';
import type { SheetRow } from '../lib/api';

interface ActionsPageProps {
  rows: SheetRow[];
  isOffline?: boolean;
  runningAction: string | null;
  lastActionResult: {
    action: string;
    ok: boolean;
    busy?: boolean;
    messages?: string[];
    error?: string;
  } | null;
  onExecuteAction: (actionName: string) => Promise<void>;
  onRefreshRows: () => Promise<void>;
}

export function ActionsPage({
  rows,
  isOffline = false,
  runningAction,
  lastActionResult,
  onExecuteAction,
  onRefreshRows,
}: ActionsPageProps) {
  const [pendingConfirm, setPendingConfirm] = useState<SheetActionDef | null>(
    null,
  );

  const checkedCount = rows.filter((r) => Boolean(r.pick)).length;

  const handleActionClick = (action: SheetActionDef) => {
    if (runningAction) return;
    if (action.isEmailAction) {
      setPendingConfirm(action);
      return;
    }
    void onExecuteAction(action.name);
  };

  const handleConfirmEmail = async () => {
    if (!pendingConfirm) return;
    const name = pendingConfirm.name;
    setPendingConfirm(null);
    await onExecuteAction(name);
  };

  return (
    <main className="mx-auto max-w-5xl px-4 py-6 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">
            Sheet Actions
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Run Google Apps Script sheet automation actions. Currently{' '}
            <span className="font-mono font-semibold tabular-nums text-slate-900">
              {checkedCount}
            </span>{' '}
            {checkedCount === 1 ? 'row is' : 'rows are'} checked in Pick.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void onRefreshRows()}
          disabled={Boolean(runningAction)}
          className="inline-flex min-h-[44px] md:min-h-0 items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap shrink-0"
        >
          <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Refresh Rows</span>
        </button>
      </div>

      {runningAction && (
        <div className="mt-5 flex items-center gap-3 rounded-lg border border-slate-200 bg-white px-4 py-3 text-sm text-slate-700">
          <RefreshCw className="h-4 w-4 animate-spin text-[#1B365D] shrink-0" aria-hidden="true" />
          <span>
            Running <span className="font-mono font-semibold">{runningAction}</span>…
            This can take up to a minute.
          </span>
        </div>
      )}

      {lastActionResult && (
        <div
          role={lastActionResult.ok ? 'status' : 'alert'}
          className={`mt-5 rounded-lg border px-4 py-3.5 text-sm ${
            lastActionResult.ok
              ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
              : lastActionResult.busy
                ? 'border-amber-300 bg-amber-50 text-amber-950'
                : 'border-red-200 bg-red-50 text-red-900'
          }`}
        >
          <div className="flex items-start gap-2.5">
            {lastActionResult.ok ? (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
            ) : lastActionResult.busy ? (
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
            ) : (
              <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-700" aria-hidden="true" />
            )}
            <div className="min-w-0 flex-1">
              <p className="font-semibold">
                {lastActionResult.ok
                  ? `Completed: ${lastActionResult.action}`
                  : lastActionResult.busy
                    ? `Bridge BUSY (${lastActionResult.action})`
                    : `Failed: ${lastActionResult.action}`}
              </p>
              {lastActionResult.ok && lastActionResult.messages && lastActionResult.messages.length > 0 && (
                <ul className="mt-1.5 list-disc pl-4 space-y-0.5 text-xs">
                  {lastActionResult.messages.map((msg, idx) => (
                    <li key={idx}>{msg}</li>
                  ))}
                </ul>
              )}
              {!lastActionResult.ok && (
                <p className="mt-1 text-xs">
                  {lastActionResult.error ?? 'Bridge returned an error.'}
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2">
        {SHEET_ACTIONS.map((action) => {
          const isThisRunning = runningAction === action.name;
          return (
            <div
              key={action.name}
              className="flex flex-col justify-between rounded-lg border border-slate-200 bg-white p-5"
            >
              <div>
                <div className="flex items-baseline justify-between gap-2">
                  <h2 className="text-sm font-semibold text-slate-900">
                    {action.label}
                  </h2>
                  <span className="font-mono text-[11px] text-slate-400">
                    {action.name}
                  </span>
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                  {action.description}
                </p>
              </div>

              <div className="mt-4 flex items-center justify-between gap-3 border-t border-slate-100 pt-3.5">
                {action.isEmailAction ? (
                  <span className="font-mono text-xs tabular-nums text-slate-500">
                    {checkedCount} checked
                  </span>
                ) : (
                  <span className="text-xs text-slate-400">Sheet action</span>
                )}

                <button
                  type="button"
                  disabled={Boolean(runningAction) || isOffline}
                  onClick={() => handleActionClick(action)}
                  className="inline-flex min-h-[44px] md:min-h-0 items-center gap-1.5 rounded-md bg-[#1B365D] px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-[#152a4a] disabled:opacity-50 whitespace-nowrap shrink-0"
                >
                  <Play className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{isThisRunning ? 'Running…' : action.label}</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>

      <EmailConfirmModal
        action={pendingConfirm}
        checkedCount={checkedCount}
        busy={Boolean(runningAction)}
        onCancel={() => setPendingConfirm(null)}
        onConfirm={() => void handleConfirmEmail()}
      />
    </main>
  );
}
