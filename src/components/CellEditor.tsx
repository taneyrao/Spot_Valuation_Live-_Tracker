import { useEffect, useRef, useState } from 'react';
import type { SheetRow } from '../lib/api';
import { formatCellText, type SheetColumnDef } from '../lib/sheet';

export interface PatchResult {
  ok: boolean;
  conflict?: boolean;
  current?: unknown;
  error?: string;
}

export interface RemoteCellConflict {
  currentValue: unknown;
  version: number;
}

interface CellEditorProps {
  row: SheetRow;
  column: SheetColumnDef;
  editable: boolean;
  disabled?: boolean;
  variant?: 'grid' | 'drawer';
  remoteConflict?: RemoteCellConflict | null;
  onActiveEditChange?: (rowId: string, field: string, active: boolean) => void;
  onClearRemoteConflict?: (rowId: string, field: string) => void;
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
}

type CellState =
  | { status: 'idle' }
  | { status: 'saving' }
  | { status: 'saved' }
  | { status: 'error'; message: string }
  | {
      status: 'conflict';
      currentValue: unknown;
      attemptedValue: unknown;
    };

export function CellEditor({
  row,
  column,
  editable,
  disabled = false,
  variant = 'grid',
  remoteConflict = null,
  onActiveEditChange,
  onClearRemoteConflict,
  onPatch,
  onAcceptServerValue,
}: CellEditorProps) {
  const rawValue = column.getValue(row);
  const canEdit = editable && !disabled;
  const [editing, setEditing] = useState<boolean>(false);
  const [draft, setDraft] = useState<string>(
    rawValue === null || rawValue === undefined ? '' : String(rawValue),
  );
  const [cellState, setCellState] = useState<CellState>({ status: 'idle' });
  const checkboxRef = useRef<HTMLInputElement | null>(null);
  const savedTimerRef = useRef<number | null>(null);
  const isEditingRef = useRef<boolean>(false);
  const lastConflictVersionRef = useRef<number>(0);

  useEffect(() => {
    if (!editing && cellState.status !== 'conflict') {
      setDraft(
        rawValue === null || rawValue === undefined ? '' : String(rawValue),
      );
    }
  }, [rawValue, editing, cellState.status]);

  useEffect(() => {
    if (
      remoteConflict &&
      remoteConflict.version !== lastConflictVersionRef.current
    ) {
      lastConflictVersionRef.current = remoteConflict.version;
      let attempted: unknown = draft;
      if (column.kind === 'number') {
        const trimmed = draft.trim();
        attempted = trimmed === '' ? 0 : Number(trimmed);
      }
      setCellState({
        status: 'conflict',
        currentValue: remoteConflict.currentValue,
        attemptedValue: attempted,
      });
    }
  }, [remoteConflict, draft, column.kind]);

  useEffect(() => {
    if (checkboxRef.current && column.kind === 'tri-checkbox') {
      checkboxRef.current.indeterminate = rawValue === null;
    }
  }, [rawValue, column.kind]);

  useEffect(() => {
    return () => {
      if (savedTimerRef.current !== null) {
        window.clearTimeout(savedTimerRef.current);
      }
      if (isEditingRef.current) {
        isEditingRef.current = false;
        onActiveEditChange?.(row.id, column.key, false);
      }
    };
  }, [row.id, column.key, onActiveEditChange]);

  const setActiveEditing = (active: boolean) => {
    setEditing(active);
    if (isEditingRef.current !== active) {
      isEditingRef.current = active;
      onActiveEditChange?.(row.id, column.key, active);
    }
  };

  const markSaved = () => {
    setCellState({ status: 'saved' });
    if (savedTimerRef.current !== null) {
      window.clearTimeout(savedTimerRef.current);
    }
    savedTimerRef.current = window.setTimeout(() => {
      setCellState((prev) =>
        prev.status === 'saved' ? { status: 'idle' } : prev,
      );
    }, 2200);
  };

  const commitChange = async (nextValue: unknown, expectedValue: unknown) => {
    if (disabled) return;
    setCellState({ status: 'saving' });
    onClearRemoteConflict?.(row.id, column.key);
    const res = await onPatch(row.id, column.key, nextValue, expectedValue);
    if (res.ok) {
      markSaved();
      return;
    }
    if (res.conflict) {
      setCellState({
        status: 'conflict',
        currentValue: res.current,
        attemptedValue: nextValue,
      });
      return;
    }
    setCellState({
      status: 'error',
      message: res.error ?? 'Save failed',
    });
  };

  const handleCheckboxChange = () => {
    if (!canEdit || cellState.status === 'saving') return;
    const expected = rawValue;
    const nextValue = rawValue === true ? false : true;
    void commitChange(nextValue, expected);
  };

  const parseDraftValue = (): { ok: true; value: unknown } | { ok: false } => {
    if (column.kind === 'number') {
      const trimmed = draft.trim();
      if (trimmed === '') {
        return { ok: true, value: 0 };
      }
      const num = Number(trimmed);
      if (!Number.isFinite(num)) {
        return { ok: false };
      }
      return { ok: true, value: num };
    }
    return { ok: true, value: draft };
  };

  const handleBlur = () => {
    setActiveEditing(false);
    if (!canEdit) return;
    if (cellState.status === 'conflict') {
      return;
    }

    const parsedResult = parseDraftValue();
    if (!parsedResult.ok) {
      setDraft(
        rawValue === null || rawValue === undefined ? '' : String(rawValue),
      );
      setCellState({
        status: 'error',
        message: 'Enter a valid number',
      });
      return;
    }

    const parsed = parsedResult.value;
    const oldComparable =
      column.kind === 'number'
        ? Number(rawValue ?? 0)
        : String(rawValue ?? '');
    const newComparable =
      column.kind === 'number' ? Number(parsed) : String(parsed);

    if (oldComparable === newComparable) {
      return;
    }

    void commitChange(parsed, rawValue);
  };

  const handleKeepMine = () => {
    if (cellState.status !== 'conflict' || disabled) return;
    const parsedResult = parseDraftValue();
    if (!parsedResult.ok) {
      setCellState({
        status: 'error',
        message: 'Enter a valid number',
      });
      return;
    }
    setActiveEditing(false);
    void commitChange(parsedResult.value, cellState.currentValue);
  };

  const handleTakeNew = () => {
    if (cellState.status !== 'conflict') return;
    const serverVal = cellState.currentValue;
    onClearRemoteConflict?.(row.id, column.key);
    onAcceptServerValue(row.id, column.key, serverVal);
    setDraft(
      serverVal === null || serverVal === undefined ? '' : String(serverVal),
    );
    setActiveEditing(false);
    setCellState({ status: 'idle' });
  };

  const isCheckbox =
    column.kind === 'checkbox' || column.kind === 'tri-checkbox';

  const statusLine =
    cellState.status === 'saving' ? (
      <span className="text-[11px] font-medium text-slate-500">Saving…</span>
    ) : cellState.status === 'saved' ? (
      <span className="text-[11px] font-medium text-emerald-700">Saved</span>
    ) : cellState.status === 'error' ? (
      <span
        className="text-[11px] font-medium text-red-700"
        title={cellState.message}
      >
        Error{variant === 'drawer' ? `: ${cellState.message}` : ''}
      </span>
    ) : null;

  const conflictBox =
    cellState.status === 'conflict' ? (
      <div
        className={`${
          variant === 'grid'
            ? 'mt-1 rounded border border-amber-300 bg-amber-50 p-2 text-[11px] shadow-sm'
            : 'mt-2 rounded-md border border-amber-300 bg-amber-50 p-3 text-xs'
        } text-slate-900`}
      >
        <p className="font-semibold text-amber-900">Changed by someone else</p>
        <p className="mt-0.5 text-slate-700">
          New value:{' '}
          <span className="font-mono font-medium">
            {cellState.currentValue === null ||
            cellState.currentValue === undefined ||
            cellState.currentValue === ''
              ? '—'
              : String(cellState.currentValue)}
          </span>
        </p>
        <div className="mt-1.5 flex items-center gap-2">
          <button
            type="button"
            disabled={disabled}
            onClick={handleKeepMine}
            className="min-h-[44px] md:min-h-0 rounded bg-slate-900 px-3 py-1.5 md:px-2 md:py-1 text-[11px] font-medium text-white hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap"
          >
            Keep mine
          </button>
          <button
            type="button"
            onClick={handleTakeNew}
            className="min-h-[44px] md:min-h-0 rounded border border-slate-300 bg-white px-3 py-1.5 md:px-2 md:py-1 text-[11px] font-medium text-slate-800 hover:bg-slate-50 whitespace-nowrap"
          >
            Take new
          </button>
        </div>
      </div>
    ) : null;

  if (isCheckbox) {
    return (
      <div
        className={`flex flex-col ${
          variant === 'grid' ? 'items-center justify-center' : 'items-start'
        }`}
      >
        <div
          className={`flex items-center gap-2 ${
            variant === 'drawer' ? 'min-h-[44px]' : ''
          }`}
        >
          <input
            ref={checkboxRef}
            type="checkbox"
            checked={rawValue === true}
            disabled={!canEdit || cellState.status === 'saving'}
            aria-label={column.label}
            onChange={handleCheckboxChange}
            className={`${
              variant === 'drawer' ? 'h-5 w-5' : 'h-4 w-4'
            } rounded border-slate-400 accent-[#1B365D] ${
              canEdit ? 'cursor-pointer' : 'cursor-not-allowed opacity-60'
            }`}
          />
          {variant === 'drawer' && (
            <span className="font-mono text-xs text-slate-600">
              {formatCellText(column, rawValue)}
            </span>
          )}
        </div>
        {statusLine}
        {conflictBox}
      </div>
    );
  }

  if (!canEdit && cellState.status !== 'conflict') {
    const displayText = formatCellText(column, rawValue);
    return (
      <div
        className={`${
          column.align === 'right'
            ? 'text-right font-mono tabular-nums'
            : column.align === 'center'
              ? 'text-center'
              : 'text-left'
        } ${variant === 'drawer' ? 'text-sm py-1' : 'text-xs'} ${
          column.isFormula ? 'text-slate-600' : 'text-slate-800'
        }`}
      >
        <span className={variant === 'grid' ? 'block truncate' : 'break-words'}>
          {displayText || '—'}
        </span>
      </div>
    );
  }

  return (
    <div className="w-full">
      <input
        type={column.kind === 'number' ? 'number' : 'text'}
        value={draft}
        disabled={disabled}
        aria-label={column.label}
        onFocus={() => {
          if (disabled) return;
          setActiveEditing(true);
          if (cellState.status === 'saved' || cellState.status === 'error') {
            setCellState({ status: 'idle' });
          }
        }}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={handleBlur}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.currentTarget.blur();
          } else if (e.key === 'Escape') {
            setDraft(
              rawValue === null || rawValue === undefined ? '' : String(rawValue),
            );
            setActiveEditing(false);
            if (cellState.status === 'conflict') {
              onClearRemoteConflict?.(row.id, column.key);
              setCellState({ status: 'idle' });
            }
            e.currentTarget.blur();
          }
        }}
        className={`w-full rounded border transition-colors focus:border-[#1B365D] focus:bg-white focus:outline-none disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500 ${
          variant === 'grid'
            ? 'border-transparent bg-transparent px-1.5 py-1 text-xs hover:border-slate-300'
            : 'min-h-[44px] border-slate-300 bg-white px-3 py-2 text-sm'
        } ${
          column.align === 'right'
            ? 'text-right font-mono tabular-nums'
            : column.align === 'center'
              ? 'text-center'
              : 'text-left'
        } ${
          cellState.status === 'error'
            ? 'border-red-400 bg-red-50/40'
            : cellState.status === 'conflict'
              ? 'border-amber-400 bg-amber-50/30'
              : 'text-slate-900'
        }`}
      />
      {statusLine && <div className="mt-0.5 leading-none">{statusLine}</div>}
      {conflictBox}
    </div>
  );
}
