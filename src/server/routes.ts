import crypto from 'node:crypto';
import express from 'express';
import type { Request, Response } from 'express';
import {
  getAdminEmails,
  getAllowedEmailDomain,
  getDemoModeRaw,
  isAuthConfigured,
  isDemoMode,
  isOnVercel,
  isProductionRuntime,
  requireAdmin,
  requireAuth,
  splitEmails,
} from './auth.ts';
import {
  BridgeError,
  clearBridgeCache,
  executeBridgeAction,
  fetchBridgeAudit,
  fetchBridgeHealth,
  fetchBridgeRows,
  fetchBridgeUsers,
  isBridgeConfigured,
  patchBridgeRow,
  sendBridgeWaSent,
  upsertBridgeUser,
} from './bridge.ts';
import { readEnv } from './env.ts';
import {
  getDemoAuditLogs,
  getDemoHealth,
  getDemoRows,
  getDemoUsers,
  markDemoWaSent,
  patchDemoRow,
  runDemoAction,
  upsertDemoUser,
} from './demoData.ts';
import {
  ALLOWED_EDIT_FIELDS,
  BUTTON_ACTION_SET,
  FORMULA_COLUMNS,
  MANAGED_ROLE_SET,
} from './types.ts';
import type { ButtonActionName, ManagedRole, SheetRow } from './types.ts';

function sanitizeRowForFaculty(row: SheetRow, facultyEmail: string): SheetRow {
  const rowEmails = splitEmails(row.email);
  return {
    ...row,
    email: facultyEmail,
    phone: rowEmails.length <= 1 ? row.phone : '',
  };
}

function computeETag(payload: unknown): string {
  const digest = crypto
    .createHash('sha256')
    .update(JSON.stringify(payload))
    .digest('hex')
    .slice(0, 24);
  return `"${digest}"`;
}

function etagMatches(headerValue: string | undefined, etag: string): boolean {
  if (!headerValue) return false;
  const candidates = headerValue.split(',').map((part) => part.trim());
  return candidates.some((candidate) => {
    if (candidate === '*') return true;
    const normalized = candidate.startsWith('W/')
      ? candidate.slice(2).trim()
      : candidate;
    return normalized === etag;
  });
}

function handleRouteError(res: Response, err: unknown): void {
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
    error: 'INTERNAL_ERROR',
    message:
      err instanceof Error ? err.message : 'An unexpected server error occurred.',
  });
}

function isValidPrimitive(value: unknown): boolean {
  return (
    value === null ||
    typeof value === 'string' ||
    typeof value === 'number' ||
    typeof value === 'boolean'
  );
}

export function createApiRouter(): express.Router {
  const router = express.Router();

  // Unauthenticated deployment/configuration health probe (never exposes secret values)
  router.get('/ping', (_req: Request, res: Response) => {
    const nodeEnv = readEnv('NODE_ENV') || null;
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      ok: true,
      onVercel: isOnVercel(),
      bridgeUrlSet: readEnv('BRIDGE_URL').length > 0,
      bridgeSecretSet: readEnv('BRIDGE_SECRET').length > 0,
      adminEmailsCount: getAdminEmails().size,
      demoMode: getDemoModeRaw(),
      nodeEnv,
    });
  });

  // Every other /api route requires a verified Firebase ID token (unless DEMO_MODE in non-production)
  router.use(requireAuth);

  router.get('/me', (req: Request, res: Response) => {
    const user = req.user!;
    const domainOk = user.domainOk ?? true;
    const payload: Record<string, unknown> = {
      ok: true,
      email: user.email,
      role: user.role,
      name: user.name,
      domainOk,
      user,
      allowedEditFields: ALLOWED_EDIT_FIELDS[user.role],
    };
    if (!isProductionRuntime() && user.role === 'none' && user.roleReason) {
      payload.reason = user.roleReason;
    }
    res.setHeader('Cache-Control', 'no-store');
    res.json(payload);
  });

  router.get('/rows', async (req: Request, res: Response) => {
    const user = req.user!;

    if (user.domainOk === false) {
      res.status(403).json({
        ok: false,
        error: 'DOMAIN_NOT_ALLOWED',
        message: 'Your email domain is not authorized for this application.',
      });
      return;
    }

    if (user.role === 'none') {
      res.status(403).json({
        ok: false,
        error: 'FORBIDDEN',
        message: 'Your account does not have access to sheet rows.',
      });
      return;
    }

    try {
      const bypassCache = req.query.fresh === '1';
      const data = isDemoMode()
        ? getDemoRows()
        : await fetchBridgeRows({ bypassCache });
      const rows =
        user.role === 'faculty'
          ? data.rows
              .filter((r) => splitEmails(r.email).includes(user.email))
              .map((r) => sanitizeRowForFaculty(r, user.email))
          : data.rows;

      const body = {
        ok: true,
        rows,
        generatedAt: data.generatedAt,
      };

      const etag = computeETag(body);
      res.setHeader('ETag', etag);
      res.setHeader('Cache-Control', 'private, no-cache');

      if (etagMatches(req.headers['if-none-match'], etag)) {
        res.status(304).end();
        return;
      }

      res.json(body);
    } catch (err) {
      handleRouteError(res, err);
    }
  });

  router.patch('/rows/:id', async (req: Request, res: Response) => {
    const user = req.user!;
    if (user.domainOk === false) {
      res.status(403).json({
        ok: false,
        error: 'DOMAIN_NOT_ALLOWED',
        message: 'Your email domain is not authorized for this application.',
      });
      return;
    }
    const id = String(req.params.id ?? '').trim();

    if (!id) {
      res.status(400).json({
        ok: false,
        error: 'INVALID_ID',
        message: 'Row id parameter is required.',
      });
      return;
    }

    const body = req.body as Record<string, unknown> | undefined;
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      res.status(400).json({
        ok: false,
        error: 'INVALID_BODY',
        message: 'Request body must be a JSON object.',
      });
      return;
    }

    const field = typeof body.field === 'string' ? body.field.trim() : '';
    if (!field || !('value' in body)) {
      res.status(400).json({
        ok: false,
        error: 'INVALID_PAYLOAD',
        message: 'Both "field" and "value" are required.',
      });
      return;
    }

    if (!isValidPrimitive(body.value)) {
      res.status(400).json({
        ok: false,
        error: 'INVALID_VALUE',
        message: 'Field value must be a string, number, boolean, or null.',
      });
      return;
    }

    if ('expected' in body && body.expected !== undefined && !isValidPrimitive(body.expected)) {
      res.status(400).json({
        ok: false,
        error: 'INVALID_EXPECTED',
        message: 'Expected value must be a string, number, boolean, or null.',
      });
      return;
    }

    if (FORMULA_COLUMNS.has(field)) {
      res.status(403).json({
        ok: false,
        error: 'FORBIDDEN_FIELD',
        message: `Formula column "${field}" is read-only and cannot be edited.`,
      });
      return;
    }

    const allowed = ALLOWED_EDIT_FIELDS[user.role];
    if (!allowed.includes(field)) {
      res.status(403).json({
        ok: false,
        error: 'FORBIDDEN_FIELD',
        message: `Role "${user.role}" is not permitted to edit "${field}".`,
      });
      return;
    }

    try {
      if (isDemoMode()) {
        const result = patchDemoRow(id, field, body.value, body.expected);
        clearBridgeCache();
        if (!result.ok) {
          if (result.error === 'CONFLICT') {
            res.status(409).json({
              ok: false,
              error: 'CONFLICT',
              current: result.current,
            });
            return;
          }
          res.status(404).json({
            ok: false,
            error: 'NOT_FOUND',
            message: `Row "${id}" was not found.`,
          });
          return;
        }
        res.json({ ok: true, id, field, value: result.value });
        return;
      }

      const result = await patchBridgeRow({
        id,
        field,
        value: body.value,
        expected: body.expected,
        user: user.email,
        role: user.role,
      });

      if (!result.ok) {
        if (result.error === 'CONFLICT') {
          res.status(409).json({
            ok: false,
            error: 'CONFLICT',
            current: result.current,
          });
          return;
        }
        if (result.error === 'FORBIDDEN_FIELD') {
          res.status(403).json({
            ok: false,
            error: 'FORBIDDEN_FIELD',
            message: result.message ?? `Field "${field}" is forbidden by the sheet bridge.`,
          });
          return;
        }
        res.status(502).json({
          ok: false,
          error: result.error,
          message: result.message ?? 'Sheet bridge rejected the patch request.',
        });
        return;
      }

      res.json({
        ok: true,
        id,
        field,
        value: result.value,
      });
    } catch (err) {
      handleRouteError(res, err);
    }
  });

  router.post('/rows/:id/wa-sent', async (req: Request, res: Response) => {
    const user = req.user!;
    if (user.role !== 'admin' && user.role !== 'operator_valuation') {
      res.status(403).json({
        ok: false,
        error: 'FORBIDDEN',
        message: 'Only admin or valuation operators can mark WhatsApp sent.',
      });
      return;
    }

    const id = String(req.params.id ?? '').trim();
    if (!id) {
      res.status(400).json({
        ok: false,
        error: 'INVALID_ID',
        message: 'Row id parameter is required.',
      });
      return;
    }

    try {
      if (isDemoMode()) {
        const result = markDemoWaSent(id);
        clearBridgeCache();
        if (!result.ok) {
          res.status(404).json({
            ok: false,
            error: 'NOT_FOUND',
            message: `Row "${id}" was not found.`,
          });
          return;
        }
        res.json({ ok: true, id, waStatus: result.waStatus });
        return;
      }

      const result = await sendBridgeWaSent({
        id,
        user: user.email,
        role: user.role,
      });
      res.json({ ok: true, id, waStatus: result.waStatus });
    } catch (err) {
      handleRouteError(res, err);
    }
  });

  router.post('/actions/:name', requireAdmin, async (req: Request, res: Response) => {
    const user = req.user!;
    const actionName = String(req.params.name ?? '').trim();

    if (!BUTTON_ACTION_SET.has(actionName)) {
      res.status(400).json({
        ok: false,
        error: 'INVALID_ACTION',
        message: `Unknown action "${actionName}".`,
      });
      return;
    }

    try {
      if (isDemoMode()) {
        const result = runDemoAction(actionName as ButtonActionName);
        clearBridgeCache();
        res.json(result);
        return;
      }

      const result = await executeBridgeAction({
        action: actionName as ButtonActionName,
        user: user.email,
        role: user.role,
      });
      res.json(result);
    } catch (err) {
      handleRouteError(res, err);
    }
  });

  router.get('/users', requireAdmin, async (_req: Request, res: Response) => {
    try {
      const users = isDemoMode() ? getDemoUsers() : await fetchBridgeUsers();
      res.json({ ok: true, users });
    } catch (err) {
      handleRouteError(res, err);
    }
  });

  router.post('/users', requireAdmin, async (req: Request, res: Response) => {
    const user = req.user!;
    const body = req.body as Record<string, unknown> | undefined;

    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      res.status(400).json({
        ok: false,
        error: 'INVALID_BODY',
        message: 'Request body must be a JSON object.',
      });
      return;
    }

    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    const name = typeof body.name === 'string' ? body.name.trim() : '';
    const userRole = typeof body.userRole === 'string' ? body.userRole.trim() : '';
    const active = body.active;

    if (!email || !email.includes('@')) {
      res.status(400).json({
        ok: false,
        error: 'INVALID_EMAIL',
        message: 'A valid user email is required.',
      });
      return;
    }

    if (!MANAGED_ROLE_SET.has(userRole)) {
      res.status(400).json({
        ok: false,
        error: 'INVALID_ROLE',
        message: 'userRole must be admin, operator_scanning, or operator_valuation.',
      });
      return;
    }

    if (typeof active !== 'boolean') {
      res.status(400).json({
        ok: false,
        error: 'INVALID_ACTIVE',
        message: 'active must be a boolean.',
      });
      return;
    }

    try {
      if (isDemoMode()) {
        const users = upsertDemoUser({
          email,
          name,
          role: userRole as ManagedRole,
          active,
        });
        clearBridgeCache();
        res.json({ ok: true, users });
        return;
      }

      const result = await upsertBridgeUser({
        email,
        name,
        userRole: userRole as ManagedRole,
        active,
        user: user.email,
        role: user.role,
      });
      res.json({ ...result, ok: true });
    } catch (err) {
      handleRouteError(res, err);
    }
  });

  router.get('/audit', requireAdmin, async (_req: Request, res: Response) => {
    try {
      const rows = isDemoMode()
        ? getDemoAuditLogs(50)
        : await fetchBridgeAudit(50);
      res.json({ ok: true, rows });
    } catch (err) {
      handleRouteError(res, err);
    }
  });

  router.get('/health', requireAdmin, async (_req: Request, res: Response) => {
    const authConfigured = isAuthConfigured();
    const domainRestrictionConfigured = getAllowedEmailDomain().length > 0;
    const bridgeConfigured = isBridgeConfigured();
    const demoMode = isDemoMode();
    const checkedAt = new Date().toISOString();

    if (demoMode) {
      const demo = getDemoHealth();
      res.json({
        ok: true,
        rows: demo.rows,
        demoMode: true,
        bridgeConfigured,
        bridgeReachable: false,
        bridgeError: null,
        rowsCounted: demo.rows,
        mapped: demo.mapped,
        missing: demo.missing,
        allotmentIdColumn: demo.allotmentIdColumn,
        authConfigured,
        domainRestrictionConfigured,
        checkedAt,
      });
      return;
    }

    try {
      const bridgeHealth = await fetchBridgeHealth();
      res.json({
        ok: bridgeHealth.ok,
        rows: bridgeHealth.rows,
        mapped: bridgeHealth.mapped,
        missing: bridgeHealth.missing,
        allotmentIdColumn: bridgeHealth.allotmentIdColumn,
        demoMode: false,
        bridgeConfigured,
        bridgeReachable: true,
        bridgeError: null,
        rowsCounted: bridgeHealth.rows,
        authConfigured,
        domainRestrictionConfigured,
        checkedAt,
      });
    } catch (err) {
      const statusCode = err instanceof BridgeError ? err.statusCode : 502;
      const errorCode = err instanceof BridgeError ? err.code : 'BRIDGE_ERROR';
      const message =
        err instanceof Error ? err.message : 'Unable to reach sheet bridge.';
      res.status(statusCode).json({
        ok: false,
        error: errorCode,
        message,
        demoMode: false,
        bridgeConfigured,
        bridgeReachable: false,
        bridgeError: message,
        rows: 0,
        rowsCounted: 0,
        mapped: [],
        missing: [],
        allotmentIdColumn: null,
        authConfigured,
        domainRestrictionConfigured,
        checkedAt,
      });
    }
  });

  router.use((_req: Request, res: Response) => {
    res.status(404).json({
      ok: false,
      error: 'NOT_FOUND',
      message: 'API endpoint not found.',
    });
  });

  return router;
}
