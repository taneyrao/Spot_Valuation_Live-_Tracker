import type { SheetRow } from './api';
import { getPendingEvaluation, toNumber } from './sheet';

export interface SheetActionDef {
  name:
    | 'selectAllPending'
    | 'uncheckAll'
    | 'sendAllotmentEmails'
    | 'sendUrgentReminders'
    | 'refreshWhatsApp'
    | 'syncPassbook'
    | 'updatePendingReport';
  label: string;
  shortLabel: string;
  description: string;
  isEmailAction: boolean;
}

export const SHEET_ACTIONS: SheetActionDef[] = [
  {
    name: 'selectAllPending',
    label: 'Select All Pending',
    shortLabel: 'Select Pending',
    description:
      'Checks the Pick box on all pending valuation rows that are not yet completed.',
    isEmailAction: false,
  },
  {
    name: 'uncheckAll',
    label: 'Uncheck All',
    shortLabel: 'Uncheck All',
    description: 'Clears the Pick checkbox across all rows in the sheet.',
    isEmailAction: false,
  },
  {
    name: 'sendAllotmentEmails',
    label: 'Send Allotment Emails',
    shortLabel: 'Send Allotments',
    description:
      'Sends allotment notification emails to evaluators for every checked row.',
    isEmailAction: true,
  },
  {
    name: 'sendUrgentReminders',
    label: 'Send Urgent Reminders',
    shortLabel: 'Urgent Reminders',
    description:
      'Sends urgent valuation reminder emails for checked pending rows.',
    isEmailAction: true,
  },
  {
    name: 'refreshWhatsApp',
    label: 'Refresh WhatsApp',
    shortLabel: 'Refresh WA',
    description: 'Regenerates WhatsApp message links and statuses in the sheet.',
    isEmailAction: false,
  },
  {
    name: 'syncPassbook',
    label: 'Sync Passbook',
    shortLabel: 'Sync Passbook',
    description: 'Synchronizes valuation counts with the Spot Valuation passbook.',
    isEmailAction: false,
  },
  {
    name: 'updatePendingReport',
    label: 'Update Pending Report',
    shortLabel: 'Update Report',
    description:
      'Rebuilds the Valuation Pending Report tab in the Google Sheet.',
    isEmailAction: false,
  },
];

export function formatWhatsAppPhone(rawPhone: string): string | null {
  const firstEntry = String(rawPhone ?? '').split(/[,;/]/)[0] ?? '';
  const digits = firstEntry.replace(/\D/g, '');
  if (!digits) return null;
  if (digits.length === 10) {
    return `91${digits}`;
  }
  if (digits.length === 11 && digits.startsWith('0')) {
    return `91${digits.slice(1)}`;
  }
  if (digits.length >= 11 && digits.length <= 15) {
    return digits;
  }
  return null;
}

export function buildWhatsAppMessage(row: SheetRow): string {
  const evaluator = row.evaluator?.trim() || 'Sir/Madam';
  const allotted = toNumber(row.allotted);
  const evaluated = toNumber(row.evaluated);
  const pending = getPendingEvaluation(row);
  const present = toNumber(row.present);

  const lines = [
    `Dear ${evaluator},`,
    `Spot Valuation Allotment — St. Vincent Pallotti College of Engineering & Technology, Nagpur`,
    `Course: ${row.code} - ${row.subject} (${row.year}, Sem ${row.sem})`,
    `Exam Date: ${row.date || '—'}`,
  ];

  if (row.reported === false) {
    lines.push(
      `Status: Not reported for valuation (Present scripts: ${present}).`,
      `Please report to the Spot Valuation Centre to start this valuation.`,
      `When you report, please bring: (1) original question paper, (2) two copies of the scheme of marking signed by the BoS Chairman and the subject faculty member.`,
    );
  } else {
    lines.push(
      `Allotted: ${allotted} | Evaluated: ${evaluated} | Pending: ${pending}`,
      `Please complete the remaining spot valuation at the earliest.`,
    );
  }

  return lines.join('\n');
}

export function buildWaMeUrl(normalizedPhone: string, message: string): string {
  return `https://wa.me/${normalizedPhone}?text=${encodeURIComponent(message)}`;
}
