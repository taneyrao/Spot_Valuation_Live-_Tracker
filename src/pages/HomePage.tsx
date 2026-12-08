import { ArrowRight, ShieldCheck } from 'lucide-react';
import type { MeResponse } from '../lib/api';

interface HomePageProps {
  me: MeResponse | null;
  onNavigate: (path: string) => void;
}

function formatRoleLabel(role?: string): string {
  switch (role) {
    case 'admin':
      return 'Administrator';
    case 'operator_scanning':
      return 'Scanning Operator';
    case 'operator_valuation':
      return 'Valuation Operator';
    case 'faculty':
      return 'Faculty';
    default:
      return 'Authorized User';
  }
}

export function HomePage({ me, onNavigate }: HomePageProps) {
  const user = me?.ok ? me.user : undefined;
  const editableFields = me?.allowedEditFields ?? [];

  return (
    <main className="mx-auto max-w-5xl px-6 py-12">
      <section className="rounded-lg border border-slate-200 bg-white p-8">
        <div className="max-w-2xl">
          <p className="text-xs font-medium tracking-wide text-slate-500">
            St. Vincent Pallotti College of Engineering &amp; Technology, Nagpur
          </p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-900 text-balance">
            Spot Valuation Tracker
          </h1>
          <p className="mt-3 text-base leading-relaxed text-slate-600">
            Your session is verified. Additional valuation workspace screens
            will be enabled in the next phase.
          </p>

          {user?.role === 'admin' && (
            <div className="mt-6">
              <button
                type="button"
                onClick={() => onNavigate('/health')}
                className="inline-flex items-center gap-2 rounded-md bg-slate-900 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 whitespace-nowrap shrink-0"
              >
                <span>View System Health</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          )}
        </div>
      </section>

      {user && (
        <section className="mt-8 rounded-lg border border-slate-200 bg-white p-6">
          <div className="flex items-center justify-between gap-4 border-b border-slate-200 pb-4">
            <h2 className="text-base font-semibold text-slate-900">
              Session Summary
            </h2>
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600">
              <ShieldCheck
                className="h-4 w-4 text-emerald-600"
                aria-hidden="true"
              />
              <span>{user.demoMode ? 'Demo Mode' : 'Verified Session'}</span>
            </span>
          </div>

          <dl className="mt-5 grid grid-cols-1 gap-6 sm:grid-cols-3">
            <div>
              <dt className="text-xs font-medium text-slate-500">Account</dt>
              <dd className="mt-1 font-mono text-sm text-slate-900 break-all">
                {user.email}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-slate-500">Role</dt>
              <dd className="mt-1 text-sm font-medium text-slate-900">
                {formatRoleLabel(user.role)}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-slate-500">
                Editable Fields
              </dt>
              <dd className="mt-1 font-mono text-xs leading-relaxed text-slate-700">
                {editableFields.length > 0
                  ? editableFields.join(', ')
                  : 'Read-only access'}
              </dd>
            </div>
          </dl>
        </section>
      )}
    </main>
  );
}
