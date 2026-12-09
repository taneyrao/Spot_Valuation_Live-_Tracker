import { RefreshCw, ShieldAlert } from 'lucide-react';

interface AccessDeniedPageProps {
  email?: string;
  message?: string;
  reason?: string;
  domainOk?: boolean;
  httpStatus?: number | null;
  loading?: boolean;
  onRefresh?: () => Promise<void>;
  onSignOut: () => Promise<void>;
}

export function AccessDeniedPage({
  email,
  message,
  reason,
  domainOk,
  httpStatus,
  loading = false,
  onRefresh,
  onSignOut,
}: AccessDeniedPageProps) {
  return (
    <main className="mx-auto max-w-xl px-6 py-16">
      <section className="rounded-lg border border-amber-200 bg-white p-8 shadow-xs">
        <div className="flex items-start gap-4">
          <ShieldAlert
            className="mt-0.5 h-5 w-5 shrink-0 text-amber-600"
            aria-hidden="true"
          />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-lg font-semibold text-slate-900">
                Access Not Assigned
              </h1>
              {typeof httpStatus === 'number' && httpStatus >= 400 && (
                <span className="rounded bg-red-100 px-2 py-0.5 font-mono text-xs font-semibold text-red-800">
                  HTTP {httpStatus}
                </span>
              )}
            </div>

            <p className="mt-2 text-sm leading-relaxed text-slate-700">
              {message ??
                'This email is not registered for valuation duty (role: none). Contact the Spot Valuation Centre or verify ADMIN_EMAILS.'}
            </p>

            {domainOk === false && (
              <p className="mt-2 rounded border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
                Your email domain does not match ALLOWED_EMAIL_DOMAIN.
              </p>
            )}

            {reason && (
              <p className="mt-2 rounded border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700">
                {reason}
              </p>
            )}

            <div className="mt-4 rounded-md border border-slate-200 bg-slate-50 px-4 py-3">
              <p className="text-xs font-medium text-slate-500">
                Signed-in email (compare with ADMIN_EMAILS)
              </p>
              <p className="mt-1 font-mono text-sm font-semibold text-slate-900 break-all">
                {email || 'No email returned'}
              </p>
            </div>

            <div className="mt-6 flex flex-wrap items-center gap-3">
              {onRefresh && (
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => void onRefresh()}
                  className="inline-flex min-h-[44px] md:min-h-0 items-center gap-1.5 rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 transition-colors hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap shrink-0"
                >
                  <RefreshCw
                    className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`}
                    aria-hidden="true"
                  />
                  <span>Refresh</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => void onSignOut()}
                className="min-h-[44px] md:min-h-0 rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-slate-800 whitespace-nowrap shrink-0"
              >
                Sign out
              </button>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
