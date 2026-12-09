import type { SheetRow } from './api';
import { formatCellText, SHEET_COLUMNS } from './sheet';

export interface DriveSpreadsheetFile {
  id: string;
  name: string;
  modifiedTime?: string;
  webViewLink?: string;
}

export interface SpreadsheetTabInfo {
  sheetId: number;
  title: string;
  rowCount?: number;
  columnCount?: number;
}

export interface SpreadsheetMetadata {
  spreadsheetId: string;
  title: string;
  spreadsheetUrl?: string;
  sheets: SpreadsheetTabInfo[];
}

export class WorkspaceAuthError extends Error {
  constructor(message = 'Google session expired or lacks spreadsheet permission.') {
    super(message);
    this.name = 'WorkspaceAuthError';
  }
}

function escapeSheetTitle(sheetTitle: string): string {
  return `'${sheetTitle.replace(/'/g, "''")}'`;
}

export function columnIndexToLetter(index0Based: number): string {
  let n = index0Based + 1;
  let result = '';
  while (n > 0) {
    const rem = (n - 1) % 26;
    result = String.fromCharCode(65 + rem) + result;
    n = Math.floor((n - 1) / 26);
  }
  return result || 'A';
}

export function extractSpreadsheetId(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;
  const urlMatch = trimmed.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  if (urlMatch?.[1]) {
    return urlMatch[1];
  }
  if (/^[a-zA-Z0-9-_]{15,}$/.test(trimmed)) {
    return trimmed;
  }
  return null;
}

async function googleApiFetch<T>(
  url: string,
  accessToken: string,
  init?: RequestInit,
): Promise<T> {
  const response = await fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
      ...(init?.headers ?? {}),
    },
  });

  if (response.status === 401) {
    throw new WorkspaceAuthError(
      'Your Google access token expired. Please sign in with Google again.',
    );
  }

  const text = await response.text();
  let parsed: unknown = null;
  try {
    parsed = text ? JSON.parse(text) : {};
  } catch {
    throw new Error(`Unexpected response from Google API (HTTP ${response.status}).`);
  }

  if (!response.ok) {
    const errObj = parsed as { error?: { message?: string; status?: string } };
    const message =
      errObj?.error?.message ??
      `Google API request failed with HTTP ${response.status}.`;
    if (response.status === 403 && /insufficient|scope|permission/i.test(message)) {
      throw new WorkspaceAuthError(message);
    }
    throw new Error(message);
  }

  return parsed as T;
}

export async function listDriveSpreadsheets(
  accessToken: string,
  searchQuery = '',
): Promise<DriveSpreadsheetFile[]> {
  const escaped = searchQuery.trim().replace(/\\/g, '\\\\').replace(/'/g, "\\'");
  const qParts = [
    "mimeType='application/vnd.google-apps.spreadsheet'",
    'trashed=false',
  ];
  if (escaped) {
    qParts.push(`name contains '${escaped}'`);
  }

  const params = new URLSearchParams({
    q: qParts.join(' and '),
    orderBy: 'modifiedTime desc',
    pageSize: '30',
    fields: 'files(id,name,modifiedTime,webViewLink)',
    supportsAllDrives: 'true',
    includeItemsFromAllDrives: 'true',
  });

  const data = await googleApiFetch<{ files?: DriveSpreadsheetFile[] }>(
    `https://www.googleapis.com/drive/v3/files?${params.toString()}`,
    accessToken,
  );
  return Array.isArray(data.files) ? data.files : [];
}

export async function getSpreadsheetMetadata(
  accessToken: string,
  spreadsheetId: string,
): Promise<SpreadsheetMetadata> {
  const params = new URLSearchParams({
    fields:
      'spreadsheetId,properties.title,spreadsheetUrl,sheets.properties(sheetId,title,gridProperties(rowCount,columnCount))',
  });
  const data = await googleApiFetch<{
    spreadsheetId?: string;
    spreadsheetUrl?: string;
    properties?: { title?: string };
    sheets?: Array<{
      properties?: {
        sheetId?: number;
        title?: string;
        gridProperties?: { rowCount?: number; columnCount?: number };
      };
    }>;
  }>(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}?${params.toString()}`,
    accessToken,
  );

  return {
    spreadsheetId: data.spreadsheetId ?? spreadsheetId,
    title: data.properties?.title ?? 'Untitled Spreadsheet',
    spreadsheetUrl: data.spreadsheetUrl,
    sheets: (data.sheets ?? []).map((s, idx) => ({
      sheetId: s.properties?.sheetId ?? idx,
      title: s.properties?.title ?? `Sheet ${idx + 1}`,
      rowCount: s.properties?.gridProperties?.rowCount,
      columnCount: s.properties?.gridProperties?.columnCount,
    })),
  };
}

export async function readSheetValues(
  accessToken: string,
  spreadsheetId: string,
  sheetTitle: string,
  a1Range = 'A1:Z200',
): Promise<string[][]> {
  const fullRange = `${escapeSheetTitle(sheetTitle)}!${a1Range}`;
  const data = await googleApiFetch<{ values?: unknown[][] }>(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(fullRange)}?majorDimension=ROWS`,
    accessToken,
  );
  if (!Array.isArray(data.values)) {
    return [];
  }
  return data.values.map((row) =>
    Array.isArray(row) ? row.map((cell) => (cell == null ? '' : String(cell))) : [],
  );
}

export async function updateSheetCell(
  accessToken: string,
  spreadsheetId: string,
  sheetTitle: string,
  rowIndex1Based: number,
  colIndex0Based: number,
  value: string,
): Promise<void> {
  const colLetter = columnIndexToLetter(colIndex0Based);
  const range = `${escapeSheetTitle(sheetTitle)}!${colLetter}${rowIndex1Based}`;
  await googleApiFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(range)}?valueInputOption=USER_ENTERED`,
    accessToken,
    {
      method: 'PUT',
      body: JSON.stringify({
        range,
        majorDimension: 'ROWS',
        values: [[value]],
      }),
    },
  );
}

export async function writeSheetRows(
  accessToken: string,
  spreadsheetId: string,
  sheetTitle: string,
  values: string[][],
  mode: 'overwrite' | 'append',
): Promise<void> {
  if (mode === 'overwrite') {
    const clearRange = `${escapeSheetTitle(sheetTitle)}!A:Z`;
    await googleApiFetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(clearRange)}:clear`,
      accessToken,
      { method: 'POST', body: '{}' },
    );

    const targetRange = `${escapeSheetTitle(sheetTitle)}!A1`;
    await googleApiFetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(targetRange)}?valueInputOption=USER_ENTERED`,
      accessToken,
      {
        method: 'PUT',
        body: JSON.stringify({
          range: targetRange,
          majorDimension: 'ROWS',
          values,
        }),
      },
    );
    return;
  }

  const appendRange = `${escapeSheetTitle(sheetTitle)}!A1`;
  await googleApiFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(appendRange)}:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({
        range: appendRange,
        majorDimension: 'ROWS',
        values,
      }),
    },
  );
}

export async function createTrackerSpreadsheet(
  accessToken: string,
  title: string,
  values: string[][],
): Promise<{ spreadsheetId: string; spreadsheetUrl?: string; firstSheetTitle: string }> {
  const created = await googleApiFetch<{
    spreadsheetId: string;
    spreadsheetUrl?: string;
    sheets?: Array<{ properties?: { title?: string } }>;
  }>('https://sheets.googleapis.com/v4/spreadsheets', accessToken, {
    method: 'POST',
    body: JSON.stringify({
      properties: { title },
      sheets: [{ properties: { title: 'Spot Valuation' } }],
    }),
  });

  const firstSheetTitle =
    created.sheets?.[0]?.properties?.title ?? 'Spot Valuation';

  if (values.length > 0) {
    await writeSheetRows(
      accessToken,
      created.spreadsheetId,
      firstSheetTitle,
      values,
      'overwrite',
    );
  }

  return {
    spreadsheetId: created.spreadsheetId,
    spreadsheetUrl: created.spreadsheetUrl,
    firstSheetTitle,
  };
}

export function buildTrackerMatrix(
  rows: SheetRow[],
  options?: { includeHeader?: boolean },
): string[][] {
  const includeHeader = options?.includeHeader ?? true;
  const header = SHEET_COLUMNS.map((col) => col.label);
  const body = rows.map((row) =>
    SHEET_COLUMNS.map((col) => {
      const text = formatCellText(col, col.getValue(row));
      return text === '—' ? '' : text;
    }),
  );
  return includeHeader ? [header, ...body] : body;
}
