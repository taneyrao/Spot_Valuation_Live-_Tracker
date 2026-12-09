import { getCurrentIdToken } from './firebase';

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

export interface MeResponse {
  ok: boolean;
  email?: string;
  role?: UserRole;
  name?: string;
  domainOk?: boolean;
  reason?: string;
  user?: {
    email: string;
    name: string;
    role: UserRole;
    emailVerified: boolean;
    demoMode: boolean;
    domainOk?: boolean;
  };
  allowedEditFields?: string[];
  error?: string;
  message?: string;
}

export interface HealthResponse {
  ok: boolean;
  rows?: number;
  demoMode?: boolean;
  bridgeConfigured?: boolean;
  bridgeReachable?: boolean;
  bridgeError?: string | null;
  rowsCounted?: number;
  mapped?: string[];
  missing?: string[];
  allotmentIdColumn?: string | null;
  authConfigured?: boolean;
  domainRestrictionConfigured?: boolean;
  checkedAt?: string;
  error?: string;
  message?: string;
}

export interface RowsResponse {
  ok: boolean;
  rows?: SheetRow[];
  generatedAt?: string;
  error?: string;
  message?: string;
}

export interface PatchRowResponse {
  ok: boolean;
  id?: string;
  field?: string;
  value?: unknown;
  error?: 'CONFLICT' | 'FORBIDDEN_FIELD' | string;
  current?: unknown;
  message?: string;
}

export interface ActionResponse {
  ok: boolean;
  messages?: string[];
  error?: string;
  message?: string;
}

export interface WaSentResponse {
  ok: boolean;
  id?: string;
  waStatus?: string;
  error?: string;
  message?: string;
}

export interface UsersResponse {
  ok: boolean;
  users?: BridgeUser[];
  error?: string;
  message?: string;
}

export interface AuditResponse {
  ok: boolean;
  rows?: Array<Record<string, unknown>>;
  error?: string;
  message?: string;
}

export interface ApiResult<T> {
  status: number;
  data: T;
  etag?: string | null;
  fromOfflineCache?: boolean;
}

type UnauthorizedListener = () => void;

let unauthorizedListener: UnauthorizedListener | null = null;

export function setUnauthorizedListener(
  listener: UnauthorizedListener | null,
): void {
  unauthorizedListener = listener;
}

export async function apiFetch<T>(
  path: string,
  options?: {
    method?: string;
    body?: unknown;
    headers?: Record<string, string>;
    suppressUnauthorizedHandler?: boolean;
  },
): Promise<ApiResult<T>> {
  const token = await getCurrentIdToken();
  const headers: Record<string, string> = {
    Accept: 'application/json',
    ...(options?.headers ?? {}),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  if (options?.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  const response = await fetch(path, {
    method: options?.method ?? 'GET',
    headers,
    body: options?.body !== undefined ? JSON.stringify(options.body) : undefined,
    cache: 'no-store',
  });

  const fromOfflineCache = response.headers.get('x-offline-cache') === '1';

  if (
    response.status === 401 &&
    !fromOfflineCache &&
    !options?.suppressUnauthorizedHandler &&
    unauthorizedListener
  ) {
    unauthorizedListener();
  }

  if (response.status === 304) {
    return {
      status: 304,
      data: { ok: true } as T,
      etag: response.headers.get('etag'),
      fromOfflineCache,
    };
  }

  const text = await response.text();
  let data: T;
  try {
    const parsed = JSON.parse(text) as unknown;
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      const record = { ...(parsed as Record<string, unknown>) };
      const errField = record.error;
      if (errField && typeof errField === 'object' && !Array.isArray(errField)) {
        const nested = errField as Record<string, unknown>;
        if (typeof record.message !== 'string' && typeof nested.message === 'string') {
          record.message = nested.message;
        }
        record.error =
          typeof nested.code === 'string'
            ? nested.code
            : 'SERVER_ERROR';
      }
      if (
        (response.status >= 400 || record.ok === false) &&
        typeof record.message !== 'string'
      ) {
        record.message =
          typeof record.error === 'string'
            ? `HTTP ${response.status}: ${record.error}`
            : `Server returned HTTP ${response.status}.`;
      }
      data = record as T;
    } else {
      data = {
        ok: false,
        error: 'INVALID_RESPONSE',
        message: `Server returned HTTP ${response.status} with unexpected JSON.`,
      } as T;
    }
  } catch {
    data = {
      ok: false,
      error: 'INVALID_RESPONSE',
      message: `Server returned HTTP ${response.status} with non-JSON body.`,
    } as T;
  }

  return {
    status: response.status,
    data,
    etag: response.headers.get('etag'),
    fromOfflineCache,
  };
}

export async function apiGet<T>(
  path: string,
  options?: { suppressUnauthorizedHandler?: boolean; ifNoneMatch?: string | null },
): Promise<ApiResult<T>> {
  const headers: Record<string, string> = {};
  if (options?.ifNoneMatch) {
    headers['If-None-Match'] = options.ifNoneMatch;
  }
  return apiFetch<T>(path, {
    method: 'GET',
    headers,
    suppressUnauthorizedHandler: options?.suppressUnauthorizedHandler,
  });
}

export async function apiPatchRow(
  id: string,
  payload: { field: string; value: unknown; expected: unknown },
): Promise<ApiResult<PatchRowResponse>> {
  return apiFetch<PatchRowResponse>(`/api/rows/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: payload,
  });
}

export async function apiPostAction(
  name: string,
): Promise<ApiResult<ActionResponse>> {
  return apiFetch<ActionResponse>(`/api/actions/${encodeURIComponent(name)}`, {
    method: 'POST',
  });
}

export async function apiMarkWaSent(
  id: string,
): Promise<ApiResult<WaSentResponse>> {
  return apiFetch<WaSentResponse>(
    `/api/rows/${encodeURIComponent(id)}/wa-sent`,
    { method: 'POST' },
  );
}

export async function apiGetUsers(): Promise<ApiResult<UsersResponse>> {
  return apiGet<UsersResponse>('/api/users');
}

export async function apiUpsertUser(payload: {
  email: string;
  name: string;
  userRole: ManagedRole;
  active: boolean;
}): Promise<ApiResult<UsersResponse>> {
  return apiFetch<UsersResponse>('/api/users', {
    method: 'POST',
    body: payload,
  });
}

export async function apiGetAudit(): Promise<ApiResult<AuditResponse>> {
  return apiGet<AuditResponse>('/api/audit');
}
