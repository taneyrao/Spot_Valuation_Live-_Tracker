import { ShieldAlert } from 'lucide-react';

interface AccessDeniedPageProps {
  email?: string;
  message?: string;
  onSignOut: () => Promise<void>;
}

export function AccessDeniedPage({
  email,
  message,
  onSignOut,
}: AccessDeniedPageProps) {
  return (
    <main className="mx-auto max-w-xl px-6 py-16">
      <section className="rounded-lg border border-slate-200 bg-white p-8">
        <div className="flex items-start gap-4">
          <ShieldAlert
            className="mt-0.5 h-5 w-5 shrink-0 text-amber-600"
            aria-hidden="true"
          />
          <div>
            <h1 className="text-lg font-semibold text-slate-900">
              Access Not Assigned
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-slate-700">
              {message ??
                'This email is not registered for valuation duty. Contact the Spot Valuation Centre.'}
            </p>
            {email && (
              <p className="mt-3 font-mono text-xs text-slate-500 break-all">
                Signed in as {email}
              </p>
            )}
            <div className="mt-6">
              <button
                type="button"
                onClick={() => void onSignOut()}
                className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-slate-800 whitespace-nowrap shrink-0"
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
