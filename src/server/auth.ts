import fs from 'node:fs';
import path from 'node:path';
import type { NextFunction, Request, Response } from 'express';
import { getApp, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import {
  BridgeError,
  fetchBridgeRows,
  fetchBridgeUsers,
} from './bridge.ts';
import { readEnv } from './env.ts';
import { MANAGED_ROLE_SET } from './types.ts';
import type { AuthenticatedUser, UserRole } from './types.ts';

declare global {
  namespace Express {
    interface Request {
      user?: AuthenticatedUser;
    }
  }
}

interface FirebaseAppletConfig {
  projectId?: string;
}

let cachedProjectId: string | null | undefined;

export function getFirebaseProjectId(): string | null {
  if (cachedProjectId !== undefined) {
    return cachedProjectId;
  }

  const envProjectId = readEnv('FIREBASE_PROJECT_ID');
  if (envProjectId && envProjectId !== 'remixed-project-id') {
    cachedProjectId = envProjectId;
    return envProjectId;
  }

  const candidates: Array<string | URL> = [];
  try {
    if (typeof import.meta?.url === 'string' && import.meta.url) {
      candidates.push(
        new URL('../../firebase-applet-config.json', import.meta.url),
      );
    }
  } catch {
    // Ignore invalid import.meta.url in non-ESM bundles
  }
  candidates.push(path.resolve(process.cwd(), 'firebase-applet-config.json'));

  for (const candidate of candidates) {
    try {
      if (!fs.existsSync(candidate)) {
        continue;
      }
      const raw = JSON.parse(
        fs.readFileSync(candidate, 'utf8'),
      ) as FirebaseAppletConfig;
      const projectId =
        typeof raw.projectId === 'string' ? raw.projectId.trim() : '';
      if (projectId && projectId !== 'remixed-project-id') {
        cachedProjectId = projectId;
        return projectId;
      }
    } catch {
      // Try next candidate
    }
  }

  cachedProjectId = null;
  return null;
}

export function isAuthConfigured(): boolean {
  return getFirebaseProjectId() !== null;
}

function getFirebaseAdminAuth() {
  const projectId = getFirebaseProjectId();
  if (!projectId) {
    throw new Error('Firebase projectId is not configured.');
  }
  const app = getApps().length ? getApp() : initializeApp({ projectId });
  return getAuth(app);
}

export function isOnVercel(): boolean {
  return Boolean(readEnv('VERCEL'));
}

export function isProductionRuntime(): boolean {
  return readEnv('NODE_ENV') === 'production' || isOnVercel();
}

export function getDemoModeRaw(): string | null {
  const raw = readEnv('DEMO_MODE');
  return raw ? raw : null;
}

export function isDemoMode(): boolean {
  if (isProductionRuntime()) {
    return false;
  }
  return readEnv('DEMO_MODE').toLowerCase() === 'true';
}

export function getAdminEmails(): Set<string> {
  const raw = readEnv('ADMIN_EMAILS');
  if (!raw) {
    return new Set();
  }
  const items = raw
    .split(/[,;\s]+/)
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  return new Set(items);
}

export function getAllowedEmailDomain(): string {
  return readEnv('ALLOWED_EMAIL_DOMAIN').toLowerCase().replace(/^@/, '');
}

export function splitEmails(raw: unknown): string[] {
  if (typeof raw !== 'string') {
    return [];
  }
  return raw
    .split(/[,;\s]+/)
    .map((entry) => entry.trim().toLowerCase())
    .filter(Boolean);
}

async function resolveUserRole(
  email: string,
): Promise<{ role: UserRole; reason?: string }> {
  const adminEmails = getAdminEmails();
  if (adminEmails.has(email)) {
    return { role: 'admin' };
  }

  const users = await fetchBridgeUsers();
  const matchedUser = users.find(
    (u) => u.email.trim().toLowerCase() === email && u.active,
  );
  if (matchedUser && MANAGED_ROLE_SET.has(matchedUser.role)) {
    return { role: matchedUser.role };
  }

  const { rows } = await fetchBridgeRows();
  const appearsInRow = rows.some((row) =>
    splitEmails(row.email).includes(email),
  );
  if (appearsInRow) {
    return { role: 'faculty' };
  }

  return {
    role: 'none',
    reason:
      'Signed-in email is not in ADMIN_EMAILS, active App Users, or allotted sheet rows.',
  };
}

export async function requireAuth(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  if (isDemoMode()) {
    req.user = {
      email: 'demo-admin@example.edu',
      name: 'Demo Admin',
      role: 'admin',
      emailVerified: true,
      demoMode: true,
      domainOk: true,
    };
    next();
    return;
  }

  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({
      ok: false,
      error: 'UNAUTHORIZED',
      message: 'Missing Authorization Bearer token.',
    });
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    res.status(401).json({
      ok: false,
      error: 'UNAUTHORIZED',
      message: 'Empty Authorization Bearer token.',
    });
    return;
  }

  if (!isAuthConfigured()) {
    res.status(503).json({
      ok: false,
      error: 'AUTH_NOT_CONFIGURED',
      message: 'Firebase Authentication is not configured on the server.',
    });
    return;
  }

  let decoded;
  try {
    decoded = await getFirebaseAdminAuth().verifyIdToken(token);
  } catch {
    res.status(401).json({
      ok: false,
      error: 'INVALID_TOKEN',
      message: 'Invalid or expired Firebase ID token.',
    });
    return;
  }

  const email = (decoded.email ?? '').trim().toLowerCase();
  const emailVerified = Boolean(decoded.email_verified);
  const displayName =
    typeof decoded.name === 'string' && decoded.name ? decoded.name : email;

  if (!email || !emailVerified) {
    res.status(403).json({
      ok: false,
      error: 'EMAIL_NOT_VERIFIED',
      message: 'A verified email address is required.',
    });
    return;
  }

  const adminEmails = getAdminEmails();
  const isEnvAdmin = adminEmails.has(email);
  const allowedDomain = getAllowedEmailDomain();
  const emailDomain = email.split('@')[1] ?? '';
  const domainOk =
    isEnvAdmin || !allowedDomain || emailDomain === allowedDomain;

  if (!domainOk) {
    req.user = {
      email,
      name: displayName,
      role: 'none',
      emailVerified,
      demoMode: false,
      domainOk: false,
      roleReason: `Email domain "${emailDomain}" does not match ALLOWED_EMAIL_DOMAIN "${allowedDomain}".`,
    };
    next();
    return;
  }

  try {
    const resolved = await resolveUserRole(email);
    req.user = {
      email,
      name: displayName,
      role: resolved.role,
      emailVerified,
      demoMode: false,
      domainOk: true,
      roleReason: resolved.reason,
    };
    next();
  } catch (err) {
    if (err instanceof BridgeError) {
      res.status(err.statusCode).json({
        ok: false,
        error: err.code,
        message: err.message,
      });
      return;
    }
    res.status(500).json({
      ok: false,
      error: 'ROLE_RESOLUTION_FAILED',
      message: 'Failed to resolve user role.',
    });
  }
}

export function requireAdmin(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  if (!req.user || req.user.role !== 'admin') {
    res.status(403).json({
      ok: false,
      error: 'FORBIDDEN',
      message: 'Administrator access is required.',
    });
    return;
  }
  next();
}
