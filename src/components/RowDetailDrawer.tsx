import { MessageSquare, X } from 'lucide-react';
import type { SheetRow, UserRole } from '../lib/api';
import {
  getRowStatus,
  isCellEditable,
  ROW_STATUS_META,
  SHEET_COLUMNS,
} from '../lib/sheet';
import { CellEditor, type PatchResult, type RemoteCellConflict } from './CellEditor';

interface RowDetailDrawerProps {
  row: SheetRow | null;
  role: UserRole;
  isOffline?: boolean;
  remoteConflicts?: Record<string, RemoteCellConflict>;
  onActiveEditChange?: (rowId: string, field: string, active: boolean) => void;
  onClearRemoteConflict?: (rowId: string, field: string) => void;
  onClose: () => void;
  onPatch: (
    rowId: string,
    field: string,
    value: unknown,
    expected: unknown,
  ) => Promise<PatchResult>;
  onAcceptServerValue: (
    rowId: string,
    field: string,
    serverValue: unknown,
  ) => void;
  onOpenWhatsApp?: (row: SheetRow) => void;
}

export function RowDetailDrawer({
  row,
  role,
  isOffline = false,
  remoteConflicts = {},
  onActiveEditChange,
  onClearRemoteConflict,
  onClose,
  onPatch,
  onAcceptServerValue,
  onOpenWhatsApp,
}: RowDetailDrawerProps) {
  if (!row) return null;

  const statusMeta = ROW_STATUS_META[getRowStatus(row)];
  const canSendWa = role === 'admin' || role === 'operator_valuation';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${row.code} ${row.subject} details`}
      className="fixed inset-0 z-50 flex flex-col bg-white"
    >
      <div className="flex items-center justify-between gap-3 bg-[#1B365D] px-4 py-3 text-white">
        <div className="min-w-0">
          <p className="font-mono text-xs text-slate-200">
            {row.code} · {row.date}
          </p>
          <h2 className="truncate text-base font-semibold text-white">
            {row.subject}
          </h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close detail drawer"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md text-white hover:bg-white/10"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>

      <div
        className={`flex items-center justify-between border-b px-4 py-2.5 text-xs font-medium ${statusMeta.cardBg} ${statusMeta.cardBorder} ${statusMeta.textColor}`}
      >
        <span>Status: {statusMeta.label}</span>
        <span className="font-mono tabular-nums">Row #{row.row}</span>
      </div>

      <div className="flex-1 overflow-y-auto divide-y divide-slate-200 pb-6">
        {SHEET_COLUMNS.map((col) => {
          const editable = isCellEditable(role, col);
          const conflictKey = `${row.id}:${col.key}`;
          return (
            <div
              key={col.key}
              className={`px-4 py-3 ${
                col.isFormula ? 'bg-slate-100/80' : 'bg-white'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-slate-600">
                  {col.label}
                </span>
                {col.isFormula ? (
                  <span className="text-[11px] text-slate-400">Formula</span>
                ) : !editable || isOffline ? (
                  <span className="text-[11px] text-slate-400">
                    {isOffline && editable ? 'Offline (read-only)' : 'Read-only'}
                  </span>
                ) : null}
              </div>
              <div className="mt-1.5 flex items-center justify-between gap-3">
                <div className="flex-1 min-w-0">
                  <CellEditor
                    row={row}
                    column={col}
                    editable={editable}
                    disabled={isOffline}
                    variant="drawer"
                    remoteConflict={remoteConflicts[conflictKey] ?? null}
                    onActiveEditChange={onActiveEditChange}
                    onClearRemoteConflict={onClearRemoteConflict}
                    onPatch={onPatch}
                    onAcceptServerValue={onAcceptServerValue}
                  />
                </div>
                {col.key === 'waStatus' && canSendWa && onOpenWhatsApp && (
                  <button
                    type="button"
                    disabled={isOffline}
                    onClick={() => onOpenWhatsApp(row)}
                    className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-md border border-emerald-300 bg-emerald-50 px-3.5 py-2 text-xs font-medium text-emerald-800 hover:bg-emerald-100 disabled:opacity-50"
                  >
                    <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>WhatsApp</span>
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
