import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Lock,
  RefreshCw,
  XCircle,
} from 'lucide-react';
import { apiGet, type HealthResponse, type MeResponse } from '../lib/api';

interface HealthPageProps {
  me: MeResponse | null;
  authReady: boolean;
  isSignedIn: boolean;
  onSignIn: () => void;
}

export function HealthPage({
  me,
  authReady,
  isSignedIn,
  onSignIn,
}: HealthPageProps) {
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [httpStatus, setHttpStatus] = useState<number | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [requestError, setRequestError] = useState<string | null>(null);

  const loadHealth = useCallback(async () => {
    setLoading(true);
    setRequestError(null);
    try {
      const result = await apiGet<HealthResponse>('/api/health');
      setHttpStatus(result.status);
      setHealth(result.data);
    } catch (err) {
      setRequestError(
        err instanceof Error ? err.message : 'Failed to request /api/health.',
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!authReady) return;
    void loadHealth();
  }, [authReady, isSignedIn, loadHealth]);

  const mapped = health?.mapped ?? [];
  const missing = health?.missing ?? [];

  return (
    <main className="mx-auto max-w-5xl px-6 py-10">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-6">
        <div>
          <p className="text-xs font-medium text-slate-500">
            Diagnostics / Admin Endpoint
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">
            System Health
          </h1>
        </div>

        <button
          type="button"
          onClick={() => void loadHealth()}
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 transition-colors hover:bg-slate-50 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 whitespace-nowrap shrink-0"
        >
          <RefreshCw
            className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`}
            aria-hidden="true"
          />
          <span>Refresh Check</span>
        </button>
      </div>

      {loading ? (
        <div className="mt-8 space-y-6" aria-busy="true">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[0, 1, 2, 3].map((slot) => (
              <div
                key={slot}
                className="h-24 animate-pulse rounded-lg border border-slate-200 bg-white p-5"
              />
            ))}
          </div>
          <div className="h-56 animate-pulse rounded-lg border border-slate-200 bg-white p-6" />
        </div>
      ) : httpStatus === 401 ? (
        <section className="mt-8 rounded-lg border border-slate-200 bg-white p-8">
          <div className="flex items-start gap-4">
            <Lock className="mt-0.5 h-5 w-5 shrink-0 text-slate-500" aria-hidden="true" />
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Authentication Required
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Every API route requires a verified Firebase ID token. Sign in with
                an administrator account to inspect sheet bridge health.
              </p>
              <button
                type="button"
                onClick={onSignIn}
                className="mt-4 inline-flex items-center rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-slate-800 whitespace-nowrap shrink-0"
              >
                Sign in with Google
              </button>
            </div>
          </div>
        </section>
      ) : httpStatus === 403 ? (
        <section className="mt-8 rounded-lg border border-amber-200 bg-white p-8">
          <div className="flex items-start gap-4">
            <AlertTriangle
              className="mt-0.5 h-5 w-5 shrink-0 text-amber-600"
              aria-hidden="true"
            />
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Administrator Access Required
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                {health?.message ??
                  'You do not have administrator permissions to view /api/health.'}
              </p>
              {me?.user && (
                <p className="mt-3 font-mono text-xs text-slate-500">
                  Signed in as {me.user.email} · Role: {me.user.role}
                </p>
              )}
            </div>
          </div>
        </section>
      ) : requestError || !health ? (
        <section className="mt-8 rounded-lg border border-red-200 bg-white p-8">
          <div className="flex items-start gap-4">
            <XCircle
              className="mt-0.5 h-5 w-5 shrink-0 text-red-600"
              aria-hidden="true"
            />
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Health Request Failed
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                {requestError ?? 'No diagnostic payload received from server.'}
              </p>
            </div>
          </div>
        </section>
      ) : (
        <div className="mt-8 space-y-6">
          {health.demoMode && (
            <div className="flex items-center justify-between gap-4 rounded-lg border border-amber-200 bg-amber-50 px-5 py-3.5 text-sm text-amber-900">
              <span>
                Demo mode is active (non-production). Using 15 fictional rows in
                memory and bypassing login.
              </span>
              <span className="font-mono text-xs font-medium shrink-0">
                DEMO_MODE=true
              </span>
            </div>
          )}

          {(!health.bridgeReachable || (httpStatus !== null && httpStatus >= 400)) && !health.demoMode && (
            <div className="flex items-start gap-3 rounded-lg border border-red-200 bg-red-50 px-5 py-4 text-sm text-red-900">
              <XCircle
                className="mt-0.5 h-5 w-5 shrink-0 text-red-600"
                aria-hidden="true"
              />
              <div>
                <p className="font-medium">
                  Sheet bridge health check failed
                  {httpStatus !== null && httpStatus >= 400 ? ` (HTTP ${httpStatus})` : ''}
                </p>
                <p className="mt-1 text-red-800">
                  {health.bridgeError ??
                    health.message ??
                    'The server could not complete a health check against BRIDGE_URL.'}
                </p>
              </div>
            </div>
          )}

          <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-lg border border-slate-200 bg-white p-5">
              <p className="text-xs font-medium text-slate-500">Bridge Status</p>
              <div className="mt-2 flex items-center gap-2">
                {health.bridgeReachable ? (
                  <>
                    <CheckCircle2
                      className="h-4 w-4 text-emerald-600 shrink-0"
                      aria-hidden="true"
                    />
                    <span className="text-base font-semibold text-slate-900">
                      Reachable
                    </span>
                  </>
                ) : health.demoMode ? (
                  <>
                    <AlertTriangle
                      className="h-4 w-4 text-amber-600 shrink-0"
                      aria-hidden="true"
                    />
                    <span className="text-base font-semibold text-slate-900">
                      Demo Bypass
                    </span>
                  </>
                ) : (
                  <>
                    <XCircle
                      className="h-4 w-4 text-red-600 shrink-0"
                      aria-hidden="true"
                    />
                    <span className="text-base font-semibold text-red-700">
                      Unreachable
                    </span>
                  </>
                )}
              </div>
              <p className="mt-1 text-xs text-slate-500">
                {health.bridgeConfigured
                  ? 'Bridge secrets set'
                  : 'Bridge secrets missing'}
              </p>
            </div>

            <div className="rounded-lg border border-slate-200 bg-white p-5">
              <p className="text-xs font-medium text-slate-500">Rows Counted</p>
              <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-slate-900">
                {health.rowsCounted ?? 0}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {health.demoMode ? 'In-memory sample rows' : 'Google Sheet rows'}
              </p>
            </div>

            <div className="rounded-lg border border-slate-200 bg-white p-5">
              <p className="text-xs font-medium text-slate-500">
                Firebase Auth
              </p>
              <div className="mt-2 flex items-center gap-2">
                {health.authConfigured ? (
                  <>
                    <CheckCircle2
                      className="h-4 w-4 text-emerald-600 shrink-0"
                      aria-hidden="true"
                    />
                    <span className="text-base font-semibold text-slate-900">
                      Configured
                    </span>
                  </>
                ) : (
                  <>
                    <XCircle
                      className="h-4 w-4 text-red-600 shrink-0"
                      aria-hidden="true"
                    />
                    <span className="text-base font-semibold text-red-700">
                      Not Configured
                    </span>
                  </>
                )}
              </div>
              <p className="mt-1 text-xs text-slate-500">
                {health.domainRestrictionConfigured
                  ? 'Domain filter enabled'
                  : 'No domain filter set'}
              </p>
            </div>

            <div className="rounded-lg border border-slate-200 bg-white p-5">
              <p className="text-xs font-medium text-slate-500">
                Allotment ID Column
              </p>
              <p className="mt-2 font-mono text-lg font-semibold text-slate-900 truncate">
                {health.allotmentIdColumn ?? '—'}
              </p>
              <p className="mt-1 font-mono text-xs tabular-nums text-slate-500">
                {mapped.length} mapped · {missing.length} missing
              </p>
            </div>
          </section>

          <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="rounded-lg border border-slate-200 bg-white">
              <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
                <h2 className="text-sm font-semibold text-slate-900">
                  Mapped Sheet Fields
                </h2>
                <span className="font-mono text-xs tabular-nums text-slate-500">
                  {mapped.length}
                </span>
              </div>
              {mapped.length === 0 ? (
                <p className="px-5 py-6 text-sm text-slate-500">
                  No mapped fields reported.
                </p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {mapped.map((field) => (
                    <div
                      key={field}
                      className="flex items-center justify-between px-5 py-2.5 text-sm"
                    >
                      <span className="font-mono text-slate-800">{field}</span>
                      <span className="text-xs font-medium text-emerald-700">
                        Mapped
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="rounded-lg border border-slate-200 bg-white">
              <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
                <h2 className="text-sm font-semibold text-slate-900">
                  Missing Sheet Fields
                </h2>
                <span className="font-mono text-xs tabular-nums text-slate-500">
                  {missing.length}
                </span>
              </div>
              {missing.length === 0 ? (
                <p className="px-5 py-6 text-sm text-slate-600">
                  All expected sheet columns are mapped.
                </p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {missing.map((field) => (
                    <div
                      key={field}
                      className="flex items-center justify-between px-5 py-2.5 text-sm"
                    >
                      <span className="font-mono text-slate-800">{field}</span>
                      <span className="text-xs font-medium text-red-700">
                        Missing
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>

          {health.checkedAt && (
            <p className="font-mono text-xs tabular-nums text-slate-500">
              Last checked: {new Date(health.checkedAt).toLocaleString()}
            </p>
          )}
        </div>
      )}
    </main>
  );
}
