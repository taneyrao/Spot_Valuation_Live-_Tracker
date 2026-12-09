export type UserRole =
  | 'admin'
  | 'operator_scanning'
  | 'operator_valuation'
  | 'faculty'
  | 'none';

export type ManagedRole = 'admin' | 'operator_scanning' | 'operator_valuation';

export interface SheetRow {
  id: string;
  row: number;
  date: string;
  year: string;
  sem: string;
  code: string;
  subject: string;
  enrolled: number | string;
  absent: number | string;
  present: number | string;
  scanned: number | string;
  scanStatus: string;
  reported: boolean | null;
  allotted: number | string;
  evaluated: number | string;
  evalStatus: string;
  evaluator: string;
  remarks: string;
  email: string;
  phone: string;
  pick: boolean;
  mailStatus: string;
  waStatus: string;
}

export interface BridgeUser {
  email: string;
  name: string;
  role: ManagedRole;
  active: boolean;
}

export interface AuthenticatedUser {
  email: string;
  name: string;
  role: UserRole;
  emailVerified: boolean;
  demoMode: boolean;
  domainOk?: boolean;
  roleReason?: string;
}

export const FORMULA_COLUMNS = new Set<string>([
  'present',
  'scanStatus',
  'evalStatus',
]);

export const OPERATOR_SCANNING_FIELDS = ['scanned'] as const;

export const OPERATOR_VALUATION_FIELDS = [
  'reported',
  'allotted',
  'evaluated',
  'remarks',
  'evaluator',
  'email',
  'phone',
] as const;

export const ADMIN_EXTRA_FIELDS = [
  'pick',
  'enrolled',
  'absent',
  'date',
  'year',
  'sem',
  'code',
  'subject',
] as const;

export const ALLOWED_EDIT_FIELDS: Record<UserRole, readonly string[]> = {
  operator_scanning: [...OPERATOR_SCANNING_FIELDS],
  operator_valuation: [...OPERATOR_VALUATION_FIELDS],
  admin: [
    ...OPERATOR_SCANNING_FIELDS,
    ...OPERATOR_VALUATION_FIELDS,
    ...ADMIN_EXTRA_FIELDS,
  ],
  faculty: [],
  none: [],
};

export const BUTTON_ACTIONS = [
  'selectAllPending',
  'uncheckAll',
  'sendAllotmentEmails',
  'sendUrgentReminders',
  'refreshWhatsApp',
  'syncPassbook',
  'updatePendingReport',
] as const;

export type ButtonActionName = (typeof BUTTON_ACTIONS)[number];

export const BUTTON_ACTION_SET = new Set<string>(BUTTON_ACTIONS);

export const MANAGED_ROLE_SET = new Set<string>([
  'admin',
  'operator_scanning',
  'operator_valuation',
]);

export const EXPECTED_SHEET_FIELDS = [
  'id',
  'row',
  'date',
  'year',
  'sem',
  'code',
  'subject',
  'enrolled',
  'absent',
  'present',
  'scanned',
  'scanStatus',
  'reported',
  'allotted',
  'evaluated',
  'evalStatus',
  'evaluator',
  'remarks',
  'email',
  'phone',
  'pick',
  'mailStatus',
  'waStatus',
] as const;
