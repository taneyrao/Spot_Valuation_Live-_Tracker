import { EXPECTED_SHEET_FIELDS } from './types.ts';
import type { BridgeUser, ButtonActionName, SheetRow } from './types.ts';

function createInitialDemoRows(): SheetRow[] {
  const subjects: Array<{
    code: string;
    subject: string;
    year: string;
    sem: string;
    date: string;
    enrolled: number;
    absent: number;
    scanned: number;
    reported: boolean | null;
    allotted: number;
    evaluated: number;
    evaluator: string;
    email: string;
    phone: string;
    pick: boolean;
    mailStatus: string;
    waStatus: string;
    remarks: string;
  }> = [
    {
      code: 'CS401',
      subject: 'Operating Systems',
      year: 'SY B.Tech',
      sem: 'IV',
      date: '2026-12-01',
      enrolled: 120,
      absent: 4,
      scanned: 116,
      reported: true,
      allotted: 116,
      evaluated: 116,
      evaluator: 'Dr. Ananya Kulkarni',
      email: 'ananya.kulkarni@example.edu',
      phone: '9823011201',
      pick: false,
      mailStatus: 'Sent',
      waStatus: 'Sent',
      remarks: 'Completed on schedule',
    },
    {
      code: 'CS402',
      subject: 'Database Management Systems',
      year: 'SY B.Tech',
      sem: 'IV',
      date: '2026-12-01',
      enrolled: 120,
      absent: 2,
      scanned: 118,
      reported: true,
      allotted: 118,
      evaluated: 84,
      evaluator: 'Prof. Rajesh Deshmukh',
      email: 'rajesh.deshmukh@example.edu',
      phone: '9823011202',
      pick: true,
      mailStatus: 'Sent',
      waStatus: 'Pending',
      remarks: 'Bundle 2 in progress',
    },
    {
      code: 'CS403',
      subject: 'Computer Networks',
      year: 'SY B.Tech',
      sem: 'IV',
      date: '2026-12-02',
      enrolled: 118,
      absent: 5,
      scanned: 113,
      reported: false,
      allotted: 113,
      evaluated: 0,
      evaluator: 'Dr. Meera Joshi',
      email: 'meera.joshi@example.edu',
      phone: '9823011203',
      pick: true,
      mailStatus: 'Queued',
      waStatus: 'Pending',
      remarks: 'Awaiting evaluator reporting',
    },
    {
      code: 'EC301',
      subject: 'Digital Signal Processing',
      year: 'TY B.Tech',
      sem: 'VI',
      date: '2026-12-02',
      enrolled: 96,
      absent: 3,
      scanned: 93,
      reported: true,
      allotted: 93,
      evaluated: 93,
      evaluator: 'Prof. Vikramaditya Rao',
      email: 'vikram.rao@example.edu',
      phone: '9823011204',
      pick: false,
      mailStatus: 'Sent',
      waStatus: 'Sent',
      remarks: 'Verified and signed',
    },
    {
      code: 'EC302',
      subject: 'Microcontrollers & Embedded Systems',
      year: 'TY B.Tech',
      sem: 'VI',
      date: '2026-12-03',
      enrolled: 95,
      absent: 1,
      scanned: 60,
      reported: null,
      allotted: 0,
      evaluated: 0,
      evaluator: 'Dr. Snehal Patil',
      email: 'snehal.patil@example.edu',
      phone: '9823011205',
      pick: false,
      mailStatus: '',
      waStatus: '',
      remarks: 'Scanning underway',
    },
    {
      code: 'ME201',
      subject: 'Engineering Thermodynamics',
      year: 'SY B.Tech',
      sem: 'III',
      date: '2026-12-03',
      enrolled: 110,
      absent: 6,
      scanned: 104,
      reported: true,
      allotted: 104,
      evaluated: 52,
      evaluator: 'Prof. Arvind Gokhale',
      email: 'arvind.gokhale@example.edu',
      phone: '9823011206',
      pick: true,
      mailStatus: 'Sent',
      waStatus: 'Sent',
      remarks: 'Halfway evaluated',
    },
    {
      code: 'ME204',
      subject: 'Fluid Mechanics',
      year: 'SY B.Tech',
      sem: 'IV',
      date: '2026-12-04',
      enrolled: 108,
      absent: 4,
      scanned: 104,
      reported: false,
      allotted: 104,
      evaluated: 0,
      evaluator: 'Dr. Kavita Iyer',
      email: 'kavita.iyer@example.edu',
      phone: '9823011207',
      pick: true,
      mailStatus: 'Sent',
      waStatus: 'Pending',
      remarks: 'Reminder scheduled',
    },
    {
      code: 'CE305',
      subject: 'Structural Analysis II',
      year: 'TY B.Tech',
      sem: 'V',
      date: '2026-12-04',
      enrolled: 88,
      absent: 2,
      scanned: 86,
      reported: true,
      allotted: 86,
      evaluated: 86,
      evaluator: 'Prof. Nitin Sawant',
      email: 'nitin.sawant@example.edu',
      phone: '9823011208',
      pick: false,
      mailStatus: 'Sent',
      waStatus: 'Sent',
      remarks: 'Moderation cleared',
    },
    {
      code: 'EE303',
      subject: 'Power Electronics',
      year: 'TY B.Tech',
      sem: 'VI',
      date: '2026-12-05',
      enrolled: 76,
      absent: 1,
      scanned: 75,
      reported: true,
      allotted: 75,
      evaluated: 40,
      evaluator: 'Dr. Priya Nair',
      email: 'priya.nair@example.edu',
      phone: '9823011209',
      pick: false,
      mailStatus: 'Sent',
      waStatus: 'Sent',
      remarks: 'Second slot tomorrow',
    },
    {
      code: 'IT404',
      subject: 'Information Security',
      year: 'Final Year',
      sem: 'VII',
      date: '2026-12-05',
      enrolled: 68,
      absent: 0,
      scanned: 68,
      reported: true,
      allotted: 68,
      evaluated: 68,
      evaluator: 'Prof. Rohan Kulkarni',
      email: 'rohan.kulkarni@example.edu',
      phone: '9823011210',
      pick: false,
      mailStatus: 'Sent',
      waStatus: 'Sent',
      remarks: 'All scripts checked',
    },
    {
      code: 'IT405',
      subject: 'Cloud Computing Architecture',
      year: 'Final Year',
      sem: 'VII',
      date: '2026-12-06',
      enrolled: 72,
      absent: 3,
      scanned: 45,
      reported: null,
      allotted: 0,
      evaluated: 0,
      evaluator: 'Dr. Shalini Verma',
      email: 'shalini.verma@example.edu',
      phone: '9823011211',
      pick: false,
      mailStatus: '',
      waStatus: '',
      remarks: 'Waiting for remaining bundles',
    },
    {
      code: 'CS501',
      subject: 'Machine Learning',
      year: 'Final Year',
      sem: 'VII',
      date: '2026-12-06',
      enrolled: 124,
      absent: 2,
      scanned: 122,
      reported: true,
      allotted: 122,
      evaluated: 100,
      evaluator: 'Dr. Siddharth Menon',
      email: 'siddharth.menon@example.edu',
      phone: '9823011212',
      pick: true,
      mailStatus: 'Sent',
      waStatus: 'Sent',
      remarks: '22 scripts remaining',
    },
    {
      code: 'AI302',
      subject: 'Natural Language Processing',
      year: 'TY B.Tech',
      sem: 'VI',
      date: '2026-12-07',
      enrolled: 64,
      absent: 1,
      scanned: 63,
      reported: false,
      allotted: 63,
      evaluated: 0,
      evaluator: 'Prof. Deepika Sharma',
      email: 'deepika.sharma@example.edu',
      phone: '9823011213',
      pick: true,
      mailStatus: 'Sent',
      waStatus: 'Pending',
      remarks: 'Evaluator arriving afternoon',
    },
    {
      code: 'DS202',
      subject: 'Probability & Statistics',
      year: 'SY B.Tech',
      sem: 'IV',
      date: '2026-12-07',
      enrolled: 92,
      absent: 4,
      scanned: 88,
      reported: true,
      allotted: 88,
      evaluated: 88,
      evaluator: 'Dr. Mahesh Chavan',
      email: 'mahesh.chavan@example.edu',
      phone: '9823011214',
      pick: false,
      mailStatus: 'Sent',
      waStatus: 'Sent',
      remarks: 'Completed',
    },
    {
      code: 'HS102',
      subject: 'Engineering Economics & Ethics',
      year: 'FY B.Tech',
      sem: 'II',
      date: '2026-12-08',
      enrolled: 140,
      absent: 5,
      scanned: 135,
      reported: true,
      allotted: 135,
      evaluated: 60,
      evaluator: 'Prof. Nandini Bansal',
      email: 'nandini.bansal@example.edu',
      phone: '9823011215',
      pick: true,
      mailStatus: 'Sent',
      waStatus: 'Pending',
      remarks: 'In evaluation hall B',
    },
  ];

  return subjects.map((item, idx) => {
    const present = item.enrolled - item.absent;
    const scanStatus =
      item.scanned >= present
        ? 'Complete'
        : item.scanned > 0
          ? 'Partial'
          : 'Pending';
    const evalStatus =
      item.allotted > 0 && item.evaluated >= item.allotted
        ? 'Complete'
        : item.evaluated > 0
          ? 'In Progress'
          : 'Pending';

    return {
      id: `DEMO-${String(idx + 1).padStart(3, '0')}`,
      row: idx + 2,
      date: item.date,
      year: item.year,
      sem: item.sem,
      code: item.code,
      subject: item.subject,
      enrolled: item.enrolled,
      absent: item.absent,
      present,
      scanned: item.scanned,
      scanStatus,
      reported: item.reported,
      allotted: item.allotted,
      evaluated: item.evaluated,
      evalStatus,
      evaluator: item.evaluator,
      remarks: item.remarks,
      email: item.email,
      phone: item.phone,
      pick: item.pick,
      mailStatus: item.mailStatus,
      waStatus: item.waStatus,
    };
  });
}

let demoRows: SheetRow[] = createInitialDemoRows();
let demoGeneratedAt: string = new Date().toISOString();
let demoUsers: BridgeUser[] = [
  {
    email: 'demo-admin@example.edu',
    name: 'Demo Admin',
    role: 'admin',
    active: true,
  },
  {
    email: 'scanner.ops@example.edu',
    name: 'Scanning Operator',
    role: 'operator_scanning',
    active: true,
  },
  {
    email: 'valuation.ops@example.edu',
    name: 'Valuation Operator',
    role: 'operator_valuation',
    active: true,
  },
];

function recomputeDemoFormulas(row: SheetRow): SheetRow {
  const enrolled = Number(row.enrolled) || 0;
  const absent = Number(row.absent) || 0;
  const present = Math.max(0, enrolled - absent);
  const scanned = Number(row.scanned) || 0;
  const allotted = Number(row.allotted) || 0;
  const evaluated = Number(row.evaluated) || 0;

  row.present = present;
  row.scanStatus =
    scanned >= present && present > 0
      ? 'Complete'
      : scanned > 0
        ? 'Partial'
        : 'Pending';
  row.evalStatus =
    allotted > 0 && evaluated >= allotted
      ? 'Complete'
      : evaluated > 0
        ? 'In Progress'
        : 'Pending';
  return row;
}

export function getDemoRows(): { rows: SheetRow[]; generatedAt: string } {
  return {
    rows: demoRows.map((r) => ({ ...r })),
    generatedAt: demoGeneratedAt,
  };
}

const demoAuditLogs: Array<Record<string, unknown>> = [
  {
    timestamp: new Date(Date.now() - 3600_000).toISOString(),
    user: 'demo-admin@example.edu',
    role: 'admin',
    action: 'syncPassbook',
    target: 'ALL',
    details: 'Initial demo audit entry',
  },
];

function appendDemoAudit(entry: Record<string, unknown>): void {
  demoAuditLogs.push({
    timestamp: new Date().toISOString(),
    ...entry,
  });
}

function formatSentDateTime(date: Date): string {
  const dd = String(date.getDate()).padStart(2, '0');
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const yyyy = date.getFullYear();
  const hh = String(date.getHours()).padStart(2, '0');
  const min = String(date.getMinutes()).padStart(2, '0');
  return `${dd}/${mm}/${yyyy} ${hh}:${min}`;
}

export function patchDemoRow(
  id: string,
  field: string,
  value: unknown,
  expected: unknown,
):
  | { ok: true; value: unknown }
  | { ok: false; error: 'CONFLICT' | 'NOT_FOUND'; current?: unknown } {
  const target = demoRows.find((r) => r.id === id);
  if (!target) {
    return { ok: false, error: 'NOT_FOUND' };
  }

  const key = field as keyof SheetRow;
  const current = target[key];

  if (expected !== undefined) {
    const matches =
      current === expected ||
      ((current === null || current === undefined) && expected === null);
    if (!matches) {
      return { ok: false, error: 'CONFLICT', current };
    }
  }

  (target as unknown as Record<string, unknown>)[field] = value;
  recomputeDemoFormulas(target);
  demoGeneratedAt = new Date().toISOString();
  appendDemoAudit({
    user: 'demo-admin@example.edu',
    role: 'admin',
    action: 'patch',
    target: id,
    details: `${field}: ${String(current ?? '')} -> ${String(value ?? '')}`,
  });
  return { ok: true, value: target[key] };
}

export function markDemoWaSent(id: string): { ok: true; waStatus: string } | { ok: false } {
  const target = demoRows.find((r) => r.id === id);
  if (!target) {
    return { ok: false };
  }
  const waStatus = `Sent (${formatSentDateTime(new Date())})`;
  target.waStatus = waStatus;
  demoGeneratedAt = new Date().toISOString();
  appendDemoAudit({
    user: 'demo-admin@example.edu',
    role: 'admin',
    action: 'waSent',
    target: id,
    details: waStatus,
  });
  return { ok: true, waStatus };
}

export function runDemoAction(action: ButtonActionName): {
  ok: true;
  messages: string[];
} {
  let affected = 0;
  let result: { ok: true; messages: string[] };
  switch (action) {
    case 'selectAllPending':
      for (const r of demoRows) {
        if (r.evalStatus !== 'Complete') {
          r.pick = true;
          affected += 1;
        }
      }
      demoGeneratedAt = new Date().toISOString();
      result = { ok: true, messages: [`Demo: selected ${affected} pending rows.`] };
      break;
    case 'uncheckAll':
      for (const r of demoRows) {
        if (r.pick) {
          r.pick = false;
          affected += 1;
        }
      }
      demoGeneratedAt = new Date().toISOString();
      result = { ok: true, messages: [`Demo: unchecked ${affected} rows.`] };
      break;
    case 'sendAllotmentEmails':
      for (const r of demoRows) {
        if (r.pick) {
          r.mailStatus = `Allotment Sent on ${formatSentDateTime(new Date())}`;
          affected += 1;
        }
      }
      demoGeneratedAt = new Date().toISOString();
      result = { ok: true, messages: [`Demo: simulated allotment emails for ${affected} picked rows.`] };
      break;
    case 'sendUrgentReminders':
      for (const r of demoRows) {
        if (r.pick && r.evalStatus !== 'Complete') {
          affected += 1;
        }
      }
      result = { ok: true, messages: [`Demo: simulated urgent reminders for ${affected} rows.`] };
      break;
    case 'refreshWhatsApp':
      result = { ok: true, messages: ['Demo: WhatsApp link queue refreshed.'] };
      break;
    case 'syncPassbook':
      result = { ok: true, messages: ['Demo: passbook sync simulated (15 rows).'] };
      break;
    case 'updatePendingReport':
      result = { ok: true, messages: ['Demo: pending report summary updated.'] };
      break;
  }
  appendDemoAudit({
    user: 'demo-admin@example.edu',
    role: 'admin',
    action,
    target: 'BATCH',
    details: result.messages.join('; '),
  });
  return result;
}

export function getDemoUsers(): BridgeUser[] {
  return demoUsers.map((u) => ({ ...u }));
}

export function upsertDemoUser(input: BridgeUser): BridgeUser[] {
  const normalizedEmail = input.email.trim().toLowerCase();
  const idx = demoUsers.findIndex(
    (u) => u.email.trim().toLowerCase() === normalizedEmail,
  );
  const next: BridgeUser = {
    email: normalizedEmail,
    name: input.name,
    role: input.role,
    active: input.active,
  };
  if (idx >= 0) {
    demoUsers[idx] = next;
  } else {
    demoUsers.push(next);
  }
  appendDemoAudit({
    user: 'demo-admin@example.edu',
    role: 'admin',
    action: 'upsertUser',
    target: normalizedEmail,
    details: `role=${input.role}, active=${String(input.active)}`,
  });
  return getDemoUsers();
}

export function getDemoAuditLogs(limit = 50): Array<Record<string, unknown>> {
  return demoAuditLogs.slice(-limit).map((e) => ({ ...e }));
}

export function getDemoHealth() {
  return {
    rows: demoRows.length,
    mapped: [...EXPECTED_SHEET_FIELDS],
    missing: [] as string[],
    allotmentIdColumn: 'id',
  };
}
