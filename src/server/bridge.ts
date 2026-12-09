import { readEnv } from './env.ts';
import type {
  BridgeUser,
  ButtonActionName,
  ManagedRole,
  SheetRow,
} from './types.ts';

const BRIDGE_TIMEOUT_MS = 40_000;
const BRIDGE_ACTION_TIMEOUT_MS = 75_000;
const CACHE_TTL_MS = 15_000;

export class BridgeError extends Error {
  readonly statusCode: number;
  readonly code: string;
  readonly details?: Record<string, unknown>;

  constructor(
    message: string,
    options?: {
      statusCode?: number;
      code?: string;
      details?: Record<string, unknown>;
    },
  ) {
    super(message);
    this.name = 'BridgeError';
    this.statusCode = options?.statusCode ?? 502;
    this.code = options?.code ?? 'BRIDGE_ERROR';
    this.details = options?.details;
  }
}

interface RowsCacheEntry {
  rows: SheetRow[];
  generatedAt: string;
  fetchedAt: number;
}

interface UsersCacheEntry {
  users: BridgeUser[];
  fetchedAt: number;
}

let rowsCache: RowsCacheEntry | null = null;
let inFlightRows: Promise<RowsCacheEntry> | null = null;

let usersCache: UsersCacheEntry | null = null;
let inFlightUsers: Promise<UsersCacheEntry> | null = null;

export function clearBridgeCache(): void {
  rowsCache = null;
  usersCache = null;
}

export function isBridgeConfigured(): boolean {
  const url = readEnv('BRIDGE_URL');
  const secret = readEnv('BRIDGE_SECRET');
  return url.length > 0 && secret.length > 0;
}

function getBridgeCredentials(): { url: string; secret: string } {
  const url = readEnv('BRIDGE_URL');
  const secret = readEnv('BRIDGE_SECRET');

  if (!url || !secret) {
    throw new BridgeError(
      'Bridge is not configured on the server. Set BRIDGE_URL and BRIDGE_SECRET in environment variables.',
      { statusCode: 503, code: 'BRIDGE_NOT_CONFIGURED' },
    );
  }

  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    throw new BridgeError('Configured BRIDGE_URL is not a valid URL.', {
      statusCode: 500,
      code: 'INVALID_BRIDGE_URL',
    });
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new BridgeError('Configured BRIDGE_URL must use HTTP or HTTPS.', {
      statusCode: 500,
      code: 'INVALID_BRIDGE_URL',
    });
  }

  return { url, secret };
}

function sanitizeErrorText(raw: string, bridgeUrl: string, secret: string): string {
  let cleaned = raw;
  if (bridgeUrl) {
    cleaned = cleaned.split(bridgeUrl).join('[BRIDGE_URL]');
  }
  if (secret) {
    cleaned = cleaned.split(secret).join('[BRIDGE_SECRET]');
  }
  return cleaned;
}

async function postToBridge<T extends Record<string, unknown>>(
  action: string,
  payload: Record<string, unknown> = {},
  options?: { allowBridgeFailurePayload?: boolean; timeoutMs?: number },
): Promise<T & { ok: boolean }> {
  const { url, secret } = getBridgeCredentials();
  const timeoutMs = options?.timeoutMs ?? BRIDGE_TIMEOUT_MS;

  const body = JSON.stringify({
    ...payload,
    secret,
    action,
  });

  let response: Response;
  try {
    response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'text/plain',
      },
      body,
      redirect: 'follow',
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (err) {
    if (
      err instanceof Error &&
      (err.name === 'TimeoutError' || err.name === 'AbortError')
    ) {
      throw new BridgeError(
        `Bridge request timed out after ${Math.round(timeoutMs / 1000)} seconds while executing "${action}".`,
        { statusCode: 504, code: 'BRIDGE_TIMEOUT' },
      );
    }

    const detail =
      err instanceof Error
        ? sanitizeErrorText(err.message, url, secret)
        : 'Unknown network error';
    throw new BridgeError(
      `Failed to reach the sheet bridge for "${action}": ${detail}`,
      { statusCode: 502, code: 'BRIDGE_UNREACHABLE' },
    );
  }

  const rawText = await response.text();
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    const looksLikeHtml = rawText.trimStart().startsWith('<');
    throw new BridgeError(
      looksLikeHtml
        ? `Bridge returned an HTML response (HTTP ${response.status}) instead of JSON for "${action}". Verify that the Google Apps Script Web App is deployed for Anyone and BRIDGE_URL ends with /exec.`
        : `Bridge returned invalid JSON (HTTP ${response.status}) for "${action}".`,
      { statusCode: 502, code: 'BRIDGE_INVALID_JSON' },
    );
  }

  if (!parsed || typeof parsed !== 'object') {
    throw new BridgeError(
      `Bridge returned an unexpected payload for "${action}".`,
      { statusCode: 502, code: 'BRIDGE_INVALID_PAYLOAD' },
    );
  }

  const data = parsed as T & { ok?: unknown; error?: unknown; message?: unknown };

  if (!response.ok && data.ok !== true) {
    const msg =
      typeof data.message === 'string'
        ? data.message
        : typeof data.error === 'string'
          ? data.error
          : `Bridge responded with HTTP ${response.status} for "${action}".`;
    throw new BridgeError(msg, {
      statusCode: response.status >= 400 ? response.status : 502,
      code: typeof data.error === 'string' ? data.error : 'BRIDGE_HTTP_ERROR',
    });
  }

  if (data.ok === false && !options?.allowBridgeFailurePayload) {
    const errorCode =
      typeof data.error === 'string' ? data.error : 'BRIDGE_REJECTED';
    const isBusy = errorCode.toUpperCase() === 'BUSY';
    const msg =
      typeof data.message === 'string'
        ? data.message
        : isBusy
          ? 'The sheet bridge is currently BUSY running another operation. Please wait and try again.'
          : typeof data.error === 'string'
            ? `Bridge rejected "${action}": ${data.error}`
            : `Bridge returned ok:false for "${action}".`;
    throw new BridgeError(msg, {
      statusCode: isBusy ? 409 : 502,
      code: isBusy ? 'BUSY' : errorCode,
      details: data as Record<string, unknown>,
    });
  }

  return {
    ...(data as T),
    ok: Boolean(data.ok),
  };
}

export interface BridgeHealthResult {
  ok: boolean;
  rows: number;
  mapped: string[];
  missing: string[];
  allotmentIdColumn: string | null;
}

export async function fetchBridgeHealth(): Promise<BridgeHealthResult> {
  const res = await postToBridge<{
    rows?: number;
    mapped?: unknown;
    missing?: unknown;
    allotmentIdColumn?: unknown;
  }>('health');

  return {
    ok: true,
    rows: typeof res.rows === 'number' ? res.rows : 0,
    mapped: Array.isArray(res.mapped)
      ? res.mapped.map((x) => String(x))
      : [],
    missing: Array.isArray(res.missing)
      ? res.missing.map((x) => String(x))
      : [],
    allotmentIdColumn:
      typeof res.allotmentIdColumn === 'string' ? res.allotmentIdColumn : null,
  };
}

export async function fetchBridgeRows(options?: {
  bypassCache?: boolean;
}): Promise<{
  rows: SheetRow[];
  generatedAt: string;
}> {
  const now = Date.now();
  if (
    !options?.bypassCache &&
    rowsCache &&
    now - rowsCache.fetchedAt < CACHE_TTL_MS
  ) {
    return {
      rows: rowsCache.rows,
      generatedAt: rowsCache.generatedAt,
    };
  }

  if (options?.bypassCache) {
    rowsCache = null;
  }

  if (!inFlightRows) {
    inFlightRows = (async () => {
      try {
        const res = await postToBridge<{
          rows?: SheetRow[];
          generatedAt?: string;
        }>('rows');

        const entry: RowsCacheEntry = {
          rows: Array.isArray(res.rows) ? res.rows : [],
          generatedAt:
            typeof res.generatedAt === 'string'
              ? res.generatedAt
              : new Date().toISOString(),
          fetchedAt: Date.now(),
        };
        rowsCache = entry;
        return entry;
      } finally {
        inFlightRows = null;
      }
    })();
  }

  const resolved = await inFlightRows;
  return {
    rows: resolved.rows,
    generatedAt: resolved.generatedAt,
  };
}

export async function fetchBridgeUsers(): Promise<BridgeUser[]> {
  const now = Date.now();
  if (usersCache && now - usersCache.fetchedAt < CACHE_TTL_MS) {
    return usersCache.users;
  }

  if (!inFlightUsers) {
    inFlightUsers = (async () => {
      try {
        const res = await postToBridge<{ users?: unknown[] }>('users');
        const list = Array.isArray(res.users) ? res.users : [];
        const normalized: BridgeUser[] = list
          .filter((item): item is Record<string, unknown> =>
            Boolean(item && typeof item === 'object'),
          )
          .map((item) => ({
            email: String(item.email ?? '').trim().toLowerCase(),
            name: String(item.name ?? '').trim(),
            role: String(item.role ?? '').trim() as ManagedRole,
            active:
              item.active === true ||
              String(item.active).trim().toLowerCase() === 'true',
          }));

        const entry: UsersCacheEntry = {
          users: normalized,
          fetchedAt: Date.now(),
        };
        usersCache = entry;
        return entry;
      } finally {
        inFlightUsers = null;
      }
    })();
  }

  const resolved = await inFlightUsers;
  return resolved.users;
}

export async function patchBridgeRow(params: {
  id: string;
  field: string;
  value: unknown;
  expected: unknown;
  user: string;
  role: string;
}): Promise<
  | { ok: true; value: unknown }
  | { ok: false; error: 'CONFLICT' | 'FORBIDDEN_FIELD' | string; current?: unknown; message?: string }
> {
  const res = await postToBridge<{
    value?: unknown;
    error?: string;
    current?: unknown;
    message?: string;
  }>('patch', params, { allowBridgeFailurePayload: true });

  clearBridgeCache();

  if (res.ok) {
    return { ok: true, value: res.value };
  }

  return {
    ok: false,
    error: typeof res.error === 'string' ? res.error : 'BRIDGE_REJECTED',
    current: res.current,
    message: typeof res.message === 'string' ? res.message : undefined,
  };
}

export async function sendBridgeWaSent(params: {
  id: string;
  user: string;
  role: string;
}): Promise<{ ok: true; waStatus?: string }> {
  const res = await postToBridge<{ waStatus?: unknown }>('waSent', params);
  clearBridgeCache();
  return {
    ok: true,
    waStatus: typeof res.waStatus === 'string' ? res.waStatus : undefined,
  };
}

export async function upsertBridgeUser(params: {
  email: string;
  name: string;
  userRole: ManagedRole;
  active: boolean;
  user: string;
  role: string;
}): Promise<Record<string, unknown>> {
  const res = await postToBridge('upsertUser', params);
  clearBridgeCache();
  return res;
}

export async function executeBridgeAction(params: {
  action: ButtonActionName;
  user: string;
  role: string;
}): Promise<{ ok: true; messages: string[] }> {
  const res = await postToBridge<{ messages?: unknown }>(
    params.action,
    {
      user: params.user,
      role: params.role,
    },
    { timeoutMs: BRIDGE_ACTION_TIMEOUT_MS },
  );
  clearBridgeCache();
  return {
    ok: true,
    messages: Array.isArray(res.messages)
      ? res.messages.map((m) => String(m))
      : [],
  };
}

export async function fetchBridgeAudit(
  limit = 50,
): Promise<Array<Record<string, unknown>>> {
  const res = await postToBridge<{
    rows?: unknown[];
    logs?: unknown[];
    entries?: unknown[];
    audit?: unknown[];
  }>('audit', { limit });

  const rawList = Array.isArray(res.rows)
    ? res.rows
    : Array.isArray(res.logs)
      ? res.logs
      : Array.isArray(res.entries)
        ? res.entries
        : Array.isArray(res.audit)
          ? res.audit
          : [];

  return rawList
    .filter((item): item is Record<string, unknown> =>
      Boolean(item && typeof item === 'object'),
    )
    .slice(-limit);
}
