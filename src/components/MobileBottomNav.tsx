import { useState } from 'react';
import {
  Activity,
  BarChart3,
  ClipboardList,
  FileSpreadsheet,
  FileWarning,
  History,
  MoreHorizontal,
  Play,
  Table2,
  Users,
  X,
} from 'lucide-react';
import type { UserRole } from '../lib/api';

export type WorkspaceTab =
  | 'tracker'
  | 'dashboard'
  | 'pending'
  | 'sheets'
  | 'actions'
  | 'users'
  | 'audit'
  | 'health';

interface MobileBottomNavProps {
  role: UserRole;
  activeTab: WorkspaceTab;
  onNavigate: (tab: WorkspaceTab) => void;
}

export function MobileBottomNav({
  role,
  activeTab,
  onNavigate,
}: MobileBottomNavProps) {
  const [moreOpen, setMoreOpen] = useState<boolean>(false);
  const isAdmin = role === 'admin';
  const isMoreActive =
    activeTab === 'sheets' ||
    activeTab === 'users' ||
    activeTab === 'audit' ||
    activeTab === 'health';

  const handleSelect = (tab: WorkspaceTab) => {
    setMoreOpen(false);
    onNavigate(tab);
  };

  return (
    <>
      {isAdmin && moreOpen && (
        <div
          className="fixed inset-0 z-40 flex items-end bg-slate-900/40 md:hidden print:hidden"
          onClick={() => setMoreOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="More admin pages"
            onClick={(e) => e.stopPropagation()}
            className="w-full rounded-t-xl border-t border-slate-200 bg-white p-4 pb-[calc(env(safe-area-inset-bottom)+1rem)] shadow-xl"
          >
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Administration
              </h2>
              <button
                type="button"
                onClick={() => setMoreOpen(false)}
                aria-label="Close administration menu"
                className="flex h-11 w-11 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <div className="grid grid-cols-1 gap-2">
              <button
                type="button"
                onClick={() => handleSelect('sheets')}
                className={`flex min-h-[48px] items-center gap-3 rounded-lg border px-4 text-left text-sm font-medium ${
                  activeTab === 'sheets'
                    ? 'border-[#1B365D] bg-[#1B365D]/5 text-[#1B365D]'
                    : 'border-slate-200 bg-white text-slate-800'
                }`}
              >
                <FileSpreadsheet className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Google Sheets</span>
              </button>
              <button
                type="button"
                onClick={() => handleSelect('users')}
                className={`flex min-h-[48px] items-center gap-3 rounded-lg border px-4 text-left text-sm font-medium ${
                  activeTab === 'users'
                    ? 'border-[#1B365D] bg-[#1B365D]/5 text-[#1B365D]'
                    : 'border-slate-200 bg-white text-slate-800'
                }`}
              >
                <Users className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>App Users</span>
              </button>
              <button
                type="button"
                onClick={() => handleSelect('audit')}
                className={`flex min-h-[48px] items-center gap-3 rounded-lg border px-4 text-left text-sm font-medium ${
                  activeTab === 'audit'
                    ? 'border-[#1B365D] bg-[#1B365D]/5 text-[#1B365D]'
                    : 'border-slate-200 bg-white text-slate-800'
                }`}
              >
                <History className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>App Audit Log</span>
              </button>
              <button
                type="button"
                onClick={() => handleSelect('health')}
                className={`flex min-h-[48px] items-center gap-3 rounded-lg border px-4 text-left text-sm font-medium ${
                  activeTab === 'health'
                    ? 'border-[#1B365D] bg-[#1B365D]/5 text-[#1B365D]'
                    : 'border-slate-200 bg-white text-slate-800'
                }`}
              >
                <Activity className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>System Health</span>
              </button>
            </div>
          </div>
        </div>
      )}

      <nav
        aria-label="Bottom navigation"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white pb-[env(safe-area-inset-bottom)] md:hidden print:hidden"
      >
        <div
          className={`grid ${isAdmin ? 'grid-cols-5' : 'grid-cols-4'} items-stretch`}
        >
          <button
            type="button"
            onClick={() => handleSelect('tracker')}
            className={`flex min-h-[52px] flex-col items-center justify-center gap-0.5 px-1 py-1.5 text-[11px] font-medium ${
              activeTab === 'tracker'
                ? 'text-[#1B365D] font-semibold'
                : 'text-slate-500'
            }`}
          >
            <Table2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Tracker</span>
          </button>

          <button
            type="button"
            onClick={() => handleSelect('dashboard')}
            className={`flex min-h-[52px] flex-col items-center justify-center gap-0.5 px-1 py-1.5 text-[11px] font-medium ${
              activeTab === 'dashboard'
                ? 'text-[#1B365D] font-semibold'
                : 'text-slate-500'
            }`}
          >
            <BarChart3 className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Dashboard</span>
          </button>

          <button
            type="button"
            onClick={() => handleSelect('pending')}
            className={`flex min-h-[52px] flex-col items-center justify-center gap-0.5 px-1 py-1.5 text-[11px] font-medium ${
              activeTab === 'pending'
                ? 'text-[#1B365D] font-semibold'
                : 'text-slate-500'
            }`}
          >
            <FileWarning className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Pending</span>
          </button>

          {!isAdmin && (
            <button
              type="button"
              onClick={() => handleSelect('sheets')}
              className={`flex min-h-[52px] flex-col items-center justify-center gap-0.5 px-1 py-1.5 text-[11px] font-medium ${
                activeTab === 'sheets'
                  ? 'text-[#1B365D] font-semibold'
                  : 'text-slate-500'
              }`}
            >
              <FileSpreadsheet className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Sheets</span>
            </button>
          )}

          {isAdmin && (
            <>
              <button
                type="button"
                onClick={() => handleSelect('actions')}
                className={`flex min-h-[52px] flex-col items-center justify-center gap-0.5 px-1 py-1.5 text-[11px] font-medium ${
                  activeTab === 'actions'
                    ? 'text-[#1B365D] font-semibold'
                    : 'text-slate-500'
                }`}
              >
                <Play className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Actions</span>
              </button>

              <button
                type="button"
                onClick={() => setMoreOpen((prev) => !prev)}
                aria-expanded={moreOpen}
                className={`flex min-h-[52px] flex-col items-center justify-center gap-0.5 px-1 py-1.5 text-[11px] font-medium ${
                  isMoreActive || moreOpen
                    ? 'text-[#1B365D] font-semibold'
                    : 'text-slate-500'
                }`}
              >
                {isMoreActive ? (
                  <ClipboardList className="h-4 w-4 shrink-0" aria-hidden="true" />
                ) : (
                  <MoreHorizontal className="h-4 w-4 shrink-0" aria-hidden="true" />
                )}
                <span>More</span>
              </button>
            </>
          )}
        </div>
      </nav>
    </>
  );
}
