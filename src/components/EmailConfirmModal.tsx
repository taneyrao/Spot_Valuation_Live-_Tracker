import { AlertTriangle, X } from 'lucide-react';
import type { SheetActionDef } from '../lib/actions';

interface EmailConfirmModalProps {
  action: SheetActionDef | null;
  checkedCount: number;
  busy: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

export function EmailConfirmModal({
  action,
  checkedCount,
  busy,
  onCancel,
  onConfirm,
}: EmailConfirmModalProps) {
  if (!action) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Confirm ${action.label}`}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
    >
      <div className="w-full max-w-md rounded-lg border border-slate-200 bg-white shadow-lg">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
          <div className="flex items-center gap-2">
            <AlertTriangle
              className="h-4 w-4 text-amber-600 shrink-0"
              aria-hidden="true"
            />
            <h2 className="text-sm font-semibold text-slate-900">
              Confirm Email Action
            </h2>
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            aria-label="Cancel"
            className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="space-y-3 p-5 text-sm text-slate-700">
          <p>
            You are about to run{' '}
            <span className="font-semibold text-slate-900">{action.label}</span>.
          </p>
          <p className="rounded-md border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs">
            Checked rows in Tracker (Pick = TRUE):{' '}
            <span className="font-mono text-sm font-semibold tabular-nums text-slate-900">
              {checkedCount}
            </span>
          </p>
          {checkedCount === 0 && (
            <p className="text-xs text-amber-800">
              No rows are currently checked. Check rows in the Pick column or
              run Select All Pending first.
            </p>
          )}
          <p className="text-xs text-slate-500">
            Email actions can take up to a minute to complete.
          </p>
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-slate-200 px-5 py-3.5">
          <button
            type="button"
            disabled={busy}
            onClick={onCancel}
            className="rounded-md border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={onConfirm}
            className="rounded-md bg-[#1B365D] px-4 py-2 text-xs font-medium text-white hover:bg-[#152a4a] disabled:opacity-50"
          >
            {busy ? 'Sending…' : `Confirm (${checkedCount} checked)`}
          </button>
        </div>
      </div>
    </div>
  );
}
