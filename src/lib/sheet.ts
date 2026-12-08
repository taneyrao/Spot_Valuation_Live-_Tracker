import type { SheetRow, UserRole } from './api';

export type RowStatusKey =
  | 'not_reported'
  | 'not_started'
  | 'in_progress'
  | 'completed'
  | 'all_absent';

export interface RowStatusMeta {
  key: RowStatusKey;
  label: string;
  rowBg: string;
  frozenBg: string;
  hoverBg: string;
  cardBg: string;
  cardBorder: string;
  barColor: string;
  dotColor: string;
  textColor: string;
}

export const ROW_STATUS_META: Record<RowStatusKey, RowStatusMeta> = {
  not_reported: {
    key: 'not_reported',
    label: 'Not Reported',
    rowBg: 'bg-red-50',
    frozenBg: 'bg-[#fef2f2]',
    hoverBg: 'hover:bg-red-100/70',
    cardBg: 'bg-red-50/70',
    cardBorder: 'border-red-200',
    barColor: 'bg-red-600',
    dotColor: 'bg-red-600',
    textColor: 'text-red-900',
  },
  not_started: {
    key: 'not_started',
    label: 'Not Started',
    rowBg: 'bg-slate-100',
    frozenBg: 'bg-[#f1f5f9]',
    hoverBg: 'hover:bg-slate-200/70',
    cardBg: 'bg-slate-100/80',
    cardBorder: 'border-slate-300',
    barColor: 'bg-slate-500',
    dotColor: 'bg-slate-500',
    textColor: 'text-slate-800',
  },
  in_progress: {
    key: 'in_progress',
    label: 'In Progress',
    rowBg: 'bg-amber-50',
    frozenBg: 'bg-[#fffbeb]',
    hoverBg: 'hover:bg-amber-100/70',
    cardBg: 'bg-amber-50/80',
    cardBorder: 'border-amber-200',
    barColor: 'bg-amber-500',
    dotColor: 'bg-amber-500',
    textColor: 'text-amber-900',
  },
  completed: {
    key: 'completed',
    label: 'Completed',
    rowBg: 'bg-emerald-50',
    frozenBg: 'bg-[#ecfdf5]',
    hoverBg: 'hover:bg-emerald-100/70',
    cardBg: 'bg-emerald-50/70',
    cardBorder: 'border-emerald-200',
    barColor: 'bg-emerald-600',
    dotColor: 'bg-emerald-600',
    textColor: 'text-emerald-900',
  },
  all_absent: {
    key: 'all_absent',
    label: 'All Absent',
    rowBg: 'bg-zinc-50',
    frozenBg: 'bg-[#fafafa]',
    hoverBg: 'hover:bg-zinc-100',
    cardBg: 'bg-zinc-50',
    cardBorder: 'border-zinc-200',
    barColor: 'bg-zinc-300',
    dotColor: 'bg-zinc-400',
    textColor: 'text-zinc-600',
  },
};

export const STATUS_ORDER: RowStatusKey[] = [
  'not_reported',
  'not_started',
  'in_progress',
  'completed',
  'all_absent',
];

export function toNumber(val: unknown): number {
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (typeof val === 'string') {
    const n = Number(val.trim());
    return Number.isFinite(n) ? n : 0;
  }
  return 0;
}

export function getPendingScanning(row: SheetRow): number {
  const present = toNumber(row.present);
  const scanned = toNumber(row.scanned);
  return Math.max(0, present - scanned);
}

export function getPendingEvaluation(row: SheetRow): number {
  const allotted = toNumber(row.allotted);
  const evaluated = toNumber(row.evaluated);
  return Math.max(0, allotted - evaluated);
}

export function getRowStatus(row: SheetRow): RowStatusKey {
  const enrolled = toNumber(row.enrolled);
  const present = toNumber(row.present);
  const evalStatusNorm = String(row.evalStatus ?? '').trim().toLowerCase();

  if (
    (enrolled > 0 && present <= 0) ||
    evalStatusNorm === 'all absent'
  ) {
    return 'all_absent';
  }

  if (row.reported === false) {
    return 'not_reported';
  }

  const allotted = toNumber(row.allotted);
  const evaluated = toNumber(row.evaluated);

  if (
    evalStatusNorm === 'complete' ||
    evalStatusNorm === 'completed' ||
    (allotted > 0 && evaluated >= allotted)
  ) {
    return 'completed';
  }

  if (evaluated > 0 || evalStatusNorm === 'in progress') {
    return 'in_progress';
  }

  return 'not_started';
}

export type SheetColumnKind = 'text' | 'number' | 'checkbox' | 'tri-checkbox' | 'status';

export interface SheetColumnDef {
  key: string;
  label: string;
  widthPx: number;
  align: 'left' | 'right' | 'center';
  kind: SheetColumnKind;
  isFormula: boolean;
  frozen?: boolean;
  frozenLeftPx?: number;
  isLastFrozen?: boolean;
  hideInPendingReport?: boolean;
  getValue: (row: SheetRow) => string | number | boolean | null;
}

export const SHEET_COLUMNS: SheetColumnDef[] = [
  {
    key: 'pick',
    label: 'Pick',
    widthPx: 54,
    align: 'center',
    kind: 'checkbox',
    isFormula: false,
    frozen: true,
    frozenLeftPx: 0,
    getValue: (r) => Boolean(r.pick),
  },
  {
    key: 'date',
    label: 'Date',
    widthPx: 108,
    align: 'left',
    kind: 'text',
    isFormula: false,
    frozen: true,
    frozenLeftPx: 54,
    getValue: (r) => r.date ?? '',
  },
  {
    key: 'code',
    label: 'Course Code',
    widthPx: 108,
    align: 'left',
    kind: 'text',
    isFormula: false,
    frozen: true,
    frozenLeftPx: 162,
    isLastFrozen: true,
    getValue: (r) => r.code ?? '',
  },
  {
    key: 'year',
    label: 'Year',
    widthPx: 98,
    align: 'left',
    kind: 'text',
    isFormula: false,
    getValue: (r) => r.year ?? '',
  },
  {
    key: 'sem',
    label: 'Sem',
    widthPx: 70,
    align: 'center',
    kind: 'text',
    isFormula: false,
    getValue: (r) => r.sem ?? '',
  },
  {
    key: 'subject',
    label: 'Subject',
    widthPx: 230,
    align: 'left',
    kind: 'text',
    isFormula: false,
    getValue: (r) => r.subject ?? '',
  },
  {
    key: 'enrolled',
    label: 'Enrolled',
    widthPx: 88,
    align: 'right',
    kind: 'number',
    isFormula: false,
    getValue: (r) => r.enrolled ?? 0,
  },
  {
    key: 'absent',
    label: 'Absent',
    widthPx: 82,
    align: 'right',
    kind: 'number',
    isFormula: false,
    getValue: (r) => r.absent ?? 0,
  },
  {
    key: 'present',
    label: 'Present',
    widthPx: 88,
    align: 'right',
    kind: 'number',
    isFormula: true,
    getValue: (r) => r.present ?? 0,
  },
  {
    key: 'scanned',
    label: 'Scanned',
    widthPx: 92,
    align: 'right',
    kind: 'number',
    isFormula: false,
    getValue: (r) => r.scanned ?? 0,
  },
  {
    key: 'pendingScanning',
    label: 'Pending scanning',
    widthPx: 132,
    align: 'right',
    kind: 'number',
    isFormula: true,
    getValue: (r) => getPendingScanning(r),
  },
  {
    key: 'scanStatus',
    label: 'Scanning status',
    widthPx: 130,
    align: 'left',
    kind: 'status',
    isFormula: true,
    getValue: (r) => r.scanStatus ?? '',
  },
  {
    key: 'reported',
    label: 'Reported for valuation',
    widthPx: 148,
    align: 'center',
    kind: 'tri-checkbox',
    isFormula: false,
    getValue: (r) => r.reported ?? null,
  },
  {
    key: 'allotted',
    label: 'Allotted',
    widthPx: 92,
    align: 'right',
    kind: 'number',
    isFormula: false,
    getValue: (r) => r.allotted ?? 0,
  },
  {
    key: 'evaluated',
    label: 'Evaluated',
    widthPx: 96,
    align: 'right',
    kind: 'number',
    isFormula: false,
    getValue: (r) => r.evaluated ?? 0,
  },
  {
    key: 'pendingEvaluation',
    label: 'Pending evaluation',
    widthPx: 140,
    align: 'right',
    kind: 'number',
    isFormula: true,
    getValue: (r) => getPendingEvaluation(r),
  },
  {
    key: 'evalStatus',
    label: 'Evaluation status',
    widthPx: 136,
    align: 'left',
    kind: 'status',
    isFormula: true,
    getValue: (r) => r.evalStatus ?? '',
  },
  {
    key: 'evaluator',
    label: 'Evaluator',
    widthPx: 185,
    align: 'left',
    kind: 'text',
    isFormula: false,
    getValue: (r) => r.evaluator ?? '',
  },
  {
    key: 'remarks',
    label: 'Remarks',
    widthPx: 200,
    align: 'left',
    kind: 'text',
    isFormula: false,
    getValue: (r) => r.remarks ?? '',
  },
  {
    key: 'email',
    label: 'Email',
    widthPx: 210,
    align: 'left',
    kind: 'text',
    isFormula: false,
    hideInPendingReport: true,
    getValue: (r) => r.email ?? '',
  },
  {
    key: 'phone',
    label: 'Phone',
    widthPx: 126,
    align: 'left',
    kind: 'text',
    isFormula: false,
    hideInPendingReport: true,
    getValue: (r) => r.phone ?? '',
  },
  {
    key: 'mailStatus',
    label: 'Mail status',
    widthPx: 112,
    align: 'left',
    kind: 'status',
    isFormula: false,
    getValue: (r) => r.mailStatus ?? '',
  },
  {
    key: 'waStatus',
    label: 'WhatsApp status',
    widthPx: 126,
    align: 'left',
    kind: 'status',
    isFormula: false,
    hideInPendingReport: true,
    getValue: (r) => r.waStatus ?? '',
  },
];

const ROLE_EDITABLE_SET: Record<UserRole, Set<string>> = {
  operator_scanning: new Set(['scanned']),
  operator_valuation: new Set([
    'reported',
    'allotted',
    'evaluated',
    'remarks',
    'evaluator',
    'email',
    'phone',
  ]),
  admin: new Set([
    'scanned',
    'reported',
    'allotted',
    'evaluated',
    'remarks',
    'evaluator',
    'email',
    'phone',
    'pick',
    'enrolled',
    'absent',
    'date',
    'year',
    'sem',
    'code',
    'subject',
  ]),
  faculty: new Set(),
  none: new Set(),
};

export function isCellEditable(role: UserRole | undefined, col: SheetColumnDef): boolean {
  if (!role || col.isFormula) return false;
  return ROLE_EDITABLE_SET[role]?.has(col.key) ?? false;
}

export function formatCellText(
  col: SheetColumnDef,
  raw: string | number | boolean | null,
): string {
  if (raw === null || raw === undefined) return '—';
  if (col.kind === 'checkbox') return raw ? 'TRUE' : 'FALSE';
  if (col.kind === 'tri-checkbox') {
    if (raw === true) return 'TRUE';
    if (raw === false) return 'FALSE';
    return '—';
  }
  const str = String(raw);
  return str === '' ? '' : str;
}

function escapeCsvCell(value: unknown): string {
  let str = value === null || value === undefined ? '' : String(value);
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildPendingReportCsv(
  notReportedRows: SheetRow[],
  pendingRows: SheetRow[],
  columns: SheetColumnDef[],
): string {
  const header = ['Section', ...columns.map((c) => c.label)].map(escapeCsvCell).join(',');

  const mapRows = (sectionName: string, list: SheetRow[]) =>
    list.map((row) =>
      [
        sectionName,
        ...columns.map((col) => formatCellText(col, col.getValue(row))),
      ]
        .map(escapeCsvCell)
        .join(','),
    );

  const lines = [
    header,
    ...mapRows('Not Reported', notReportedRows),
    ...mapRows('Not Started / In Progress', pendingRows),
  ];

  return lines.join('\r\n');
}
