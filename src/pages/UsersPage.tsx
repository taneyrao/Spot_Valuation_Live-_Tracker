import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { RefreshCw, UserPlus } from 'lucide-react';
import {
  apiGetUsers,
  apiUpsertUser,
  type BridgeUser,
  type ManagedRole,
} from '../lib/api';

interface UsersPageProps {
  isOffline?: boolean;
  onUsersChanged: () => Promise<void>;
}

const ROLE_OPTIONS: Array<{ value: ManagedRole; label: string }> = [
  { value: 'admin', label: 'Admin' },
  { value: 'operator_scanning', label: 'Operator (Scanning)' },
  { value: 'operator_valuation', label: 'Operator (Valuation)' },
];

export function UsersPage({ isOffline = false, onUsersChanged }: UsersPageProps) {
  const [users, setUsers] = useState<BridgeUser[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [savingKey, setSavingKey] = useState<string | null>(null);

  const [newEmail, setNewEmail] = useState<string>('');
  const [newName, setNewName] = useState<string>('');
  const [newRole, setNewRole] = useState<ManagedRole>('operator_valuation');
  const [newActive, setNewActive] = useState<boolean>(true);
  const [adding, setAdding] = useState<boolean>(false);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiGetUsers();
      if (res.status >= 400 || !res.data.ok) {
        setError(res.data.message ?? 'Failed to load App Users.');
        return;
      }
      setUsers(Array.isArray(res.data.users) ? res.data.users : []);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to load App Users.',
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadUsers();
  }, [loadUsers]);

  const handleAddUser = async (e: FormEvent) => {
    e.preventDefault();
    const email = newEmail.trim().toLowerCase();
    if (!email) return;

    setAdding(true);
    setError(null);
    setStatusMessage(null);
    try {
      const res = await apiUpsertUser({
        email,
        name: newName.trim(),
        userRole: newRole,
        active: newActive,
      });
      if (res.status >= 400 || !res.data.ok) {
        setError(res.data.message ?? 'Failed to save user.');
        return;
      }
      setNewEmail('');
      setNewName('');
      setNewRole('operator_valuation');
      setNewActive(true);
      setStatusMessage(`Saved user ${email}.`);
      await loadUsers();
      await onUsersChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save user.');
    } finally {
      setAdding(false);
    }
  };

  const handleUpdateUser = async (
    user: BridgeUser,
    patch: Partial<{ role: ManagedRole; active: boolean }>,
  ) => {
    const nextRole = patch.role ?? user.role;
    const nextActive = patch.active ?? user.active;
    setSavingKey(user.email);
    setError(null);
    setStatusMessage(null);
    try {
      const res = await apiUpsertUser({
        email: user.email,
        name: user.name,
        userRole: nextRole,
        active: nextActive,
      });
      if (res.status >= 400 || !res.data.ok) {
        setError(res.data.message ?? `Failed to update ${user.email}.`);
        return;
      }
      setStatusMessage(`Updated ${user.email}.`);
      await loadUsers();
      await onUsersChanged();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : `Failed to update ${user.email}.`,
      );
    } finally {
      setSavingKey(null);
    }
  };

  return (
    <main className="mx-auto max-w-5xl px-4 py-6 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">
            App Users
          </h1>
          <p className="mt-0.5 text-sm text-slate-600">
            Add operators or admins, change roles, and activate or deactivate
            accounts in the App Users sheet.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void loadUsers()}
          disabled={loading}
          className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap shrink-0"
        >
          <RefreshCw
            className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`}
            aria-hidden="true"
          />
          <span>Refresh</span>
        </button>
      </div>

      {/* Add / Update User Form */}
      <form
        onSubmit={(e) => void handleAddUser(e)}
        className="mt-6 rounded-lg border border-slate-200 bg-white p-5"
      >
        <h2 className="text-sm font-semibold text-slate-900">
          Add or Update User
        </h2>
        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label
              htmlFor="user-email"
              className="block text-xs font-medium text-slate-700"
            >
              Email
            </label>
            <input
              id="user-email"
              type="email"
              required
              disabled={isOffline}
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
              placeholder="operator@stvincentngp.edu.in"
              className="mt-1 block min-h-[44px] md:min-h-0 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#1B365D] focus:outline-none disabled:bg-slate-100"
            />
          </div>

          <div>
            <label
              htmlFor="user-name"
              className="block text-xs font-medium text-slate-700"
            >
              Name
            </label>
            <input
              id="user-name"
              type="text"
              required
              disabled={isOffline}
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Full name"
              className="mt-1 block min-h-[44px] md:min-h-0 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#1B365D] focus:outline-none disabled:bg-slate-100"
            />
          </div>

          <div>
            <label
              htmlFor="user-role"
              className="block text-xs font-medium text-slate-700"
            >
              Role
            </label>
            <select
              id="user-role"
              disabled={isOffline}
              value={newRole}
              onChange={(e) => setNewRole(e.target.value as ManagedRole)}
              className="mt-1 block min-h-[44px] md:min-h-0 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-[#1B365D] focus:outline-none disabled:bg-slate-100"
            >
              {ROLE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-end justify-between gap-3">
            <label className="inline-flex min-h-[44px] md:min-h-0 items-center gap-2 py-2 text-xs font-medium text-slate-700">
              <input
                type="checkbox"
                disabled={isOffline}
                checked={newActive}
                onChange={(e) => setNewActive(e.target.checked)}
                className="h-4 w-4 rounded border-slate-400 accent-[#1B365D]"
              />
              <span>Active</span>
            </label>

            <button
              type="submit"
              disabled={adding || isOffline}
              className="inline-flex min-h-[44px] md:min-h-0 items-center gap-1.5 rounded-md bg-[#1B365D] px-4 py-2 text-xs font-medium text-white hover:bg-[#152a4a] disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{adding ? 'Saving…' : 'Save User'}</span>
            </button>
          </div>
        </div>
      </form>

      {statusMessage && (
        <div className="mt-4 rounded-md border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs text-emerald-900">
          {statusMessage}
        </div>
      )}
      {error && (
        <div
          role="alert"
          className="mt-4 rounded-md border border-red-200 bg-red-50 px-4 py-2.5 text-xs text-red-900"
        >
          {error}
        </div>
      )}

      {/* Users Table */}
      <div className="mt-6 overflow-x-auto rounded-lg border border-slate-300 bg-white">
        <table className="w-full border-collapse text-left text-xs">
          <thead>
            <tr className="bg-[#1B365D] text-white">
              <th className="border-b border-r border-[#2b4a78] px-3 py-2.5 font-semibold">
                Email
              </th>
              <th className="border-b border-r border-[#2b4a78] px-3 py-2.5 font-semibold">
                Name
              </th>
              <th className="border-b border-r border-[#2b4a78] px-3 py-2.5 font-semibold">
                Role
              </th>
              <th className="border-b border-r border-[#2b4a78] px-3 py-2.5 font-semibold">
                Status
              </th>
              <th className="border-b border-[#2b4a78] px-3 py-2.5 text-right font-semibold">
                Action
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {loading && users.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                  Loading users…
                </td>
              </tr>
            ) : users.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                  No users configured in App Users.
                </td>
              </tr>
            ) : (
              users.map((user) => {
                const isBusy = savingKey === user.email;
                return (
                  <tr
                    key={user.email}
                    className={user.active ? 'bg-white' : 'bg-slate-50 text-slate-500'}
                  >
                    <td className="border-r border-slate-200 px-3 py-2.5 font-mono">
                      {user.email}
                    </td>
                    <td className="border-r border-slate-200 px-3 py-2.5 font-medium text-slate-900">
                      {user.name || '—'}
                    </td>
                    <td className="border-r border-slate-200 px-3 py-2">
                      <select
                        value={user.role}
                        disabled={isBusy || isOffline}
                        aria-label={`Role for ${user.email}`}
                        onChange={(e) =>
                          void handleUpdateUser(user, {
                            role: e.target.value as ManagedRole,
                          })
                        }
                        className="min-h-[44px] md:min-h-0 rounded border border-slate-300 bg-white px-2 py-1 text-xs text-slate-900 focus:border-[#1B365D] focus:outline-none disabled:opacity-50"
                      >
                        {ROLE_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="border-r border-slate-200 px-3 py-2.5">
                      <span
                        className={`font-medium ${
                          user.active ? 'text-emerald-700' : 'text-slate-500'
                        }`}
                      >
                        {user.active ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className="px-3 py-2 text-right">
                      <button
                        type="button"
                        disabled={isBusy || isOffline}
                        onClick={() =>
                          void handleUpdateUser(user, { active: !user.active })
                        }
                        className={`min-h-[44px] md:min-h-0 rounded border px-3 py-1 text-xs font-medium transition-colors disabled:opacity-50 whitespace-nowrap ${
                          user.active
                            ? 'border-red-300 bg-white text-red-700 hover:bg-red-50'
                            : 'border-emerald-300 bg-white text-emerald-700 hover:bg-emerald-50'
                        }`}
                      >
                        {isBusy
                          ? 'Saving…'
                          : user.active
                            ? 'Deactivate'
                            : 'Activate'}
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </main>
  );
}
