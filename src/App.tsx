import { useCallback, useEffect, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import { RefreshCw } from 'lucide-react';
import type { PatchResult, RemoteCellConflict } from './components/CellEditor';
import { CopyrightFooter } from './components/CopyrightFooter';
import { MobileBottomNav, type WorkspaceTab } from './components/MobileBottomNav';
import { OfflineBanner } from './components/OfflineBanner';
import { PWAInstallButton } from './components/PWAInstallButton';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import {
  apiGet,
  apiMarkWaSent,
  apiPatchRow,
  apiPostAction,
  setUnauthorizedListener,
  type MeResponse,
  type RowsResponse,
  type SheetRow,
} from './lib/api';
import {
  clearSavedEmailForSignIn,
  clearWorkspaceAccessToken,
  completeEmailLinkSignIn,
  connectGoogleWorkspace,
  getSavedEmailForSignIn,
  getWorkspaceAccessToken,
  isEmailLinkCallback,
  sendEmailSignInLink,
  signInWithGoogle,
  signOutUser,
  subscribeAuthState,
} from './lib/firebase';
import { toNumber, type RowStatusKey } from './lib/sheet';
import {
  clearSwUserCache,
  getLastActiveUid,
  getOfflineProfile,
  saveOfflineProfile,
  setLastActiveUid,
} from './lib/swCache';
import { AccessDeniedPage } from './pages/AccessDeniedPage';
import { ActionsPage } from './pages/ActionsPage';
import { AdminSignInPage } from './pages/AdminSignInPage';
import { AuditPage } from './pages/AuditPage';
import { DashboardPage } from './pages/DashboardPage';
import { FacultyPage } from './pages/FacultyPage';
import { GoogleSheetsPage } from './pages/GoogleSheetsPage';
import { HealthPage } from './pages/HealthPage';
import { PendingReportPage } from './pages/PendingReportPage';
import { SignInPage } from './pages/SignInPage';
import { TrackerPage } from './pages/TrackerPage';
import { UsersPage } from './pages/UsersPage';

const POLL_INTERVAL_MS = 20_000;

function isAdminLoginPath(pathname: string): boolean {
  const clean =
    pathname.length > 1 && pathname.endsWith('/')
      ? pathname.slice(0, -1)
      : pathname;
  return clean === '/admin-login' || clean === '/admin';
}

function tabFromPath(pathname: string): WorkspaceTab {
  const clean =
    pathname.length > 1 && pathname.endsWith('/')
      ? pathname.slice(0, -1)
      : pathname;
  if (clean === '/dashboard') return 'dashboard';
  if (clean === '/pending-report') return 'pending';
  if (clean === '/google-sheets') return 'sheets';
  if (clean === '/actions') return 'actions';
  if (clean === '/users') return 'users';
  if (clean === '/audit') return 'audit';
  if (clean === '/health') return 'health';
  return 'tracker';
}

function pathFromTab(tab: WorkspaceTab): string {
  switch (tab) {
    case 'dashboard':
      return '/dashboard';
    case 'pending':
      return '/pending-report';
    case 'sheets':
      return '/google-sheets';
    case 'actions':
      return '/actions';
    case 'users':
      return '/users';
    case 'audit':
      return '/audit';
    case 'health':
      return '/health';
    case 'tracker':
    default:
      return '/';
  }
}

export default function App() {
  const isOnline = useOnlineStatus();
  const [isTabVisible, setIsTabVisible] = useState<boolean>(() =>
    typeof document !== 'undefined' ? !document.hidden : true,
  );
  const [usingOfflineCache, setUsingOfflineCache] = useState<boolean>(false);
  const [updateToastVisible, setUpdateToastVisible] = useState<boolean>(false);

  const [isAdminLoginRoute, setIsAdminLoginRoute] = useState<boolean>(() =>
    isAdminLoginPath(window.location.pathname),
  );
  const [activeTab, setActiveTab] = useState<WorkspaceTab>(() =>
    tabFromPath(window.location.pathname),
  );
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState<boolean>(false);
  const [workspaceToken, setWorkspaceToken] = useState<string | null>(() =>
    getWorkspaceAccessToken(),
  );
  const [me, setMe] = useState<MeResponse | null>(null);
  const [meStatus, setMeStatus] = useState<number | null>(null);
  const [loadingMe, setLoadingMe] = useState<boolean>(true);
  const [completingEmailLink, setCompletingEmailLink] = useState<boolean>(false);
  const [needsEmailConfirmation, setNeedsEmailConfirmation] =
    useState<boolean>(false);
  const [signInNotice, setSignInNotice] = useState<string | null>(null);

  const [rows, setRows] = useState<SheetRow[]>([]);
  const [rowsGeneratedAt, setRowsGeneratedAt] = useState<string | null>(null);
  const [loadingRows, setLoadingRows] = useState<boolean>(false);
  const [rowsError, setRowsError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<RowStatusKey | 'all'>('all');
  const [runningAction, setRunningAction] = useState<string | null>(null);
  const [lastActionResult, setLastActionResult] = useState<{
    action: string;
    ok: boolean;
    busy?: boolean;
    messages?: string[];
    error?: string;
  } | null>(null);
  const [remoteConflicts, setRemoteConflicts] = useState<
    Record<string, RemoteCellConflict>
  >({});

  const etagRef = useRef<string | null>(null);
  const rowsRef = useRef<SheetRow[]>([]);
  const hasLoadedRowsRef = useRef<boolean>(false);
  const hasDefaultedAdminTabRef = useRef<boolean>(false);
  const activeEditCellRef = useRef<{ rowId: string; field: string } | null>(
    null,
  );
  const toastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    rowsRef.current = rows;
  }, [rows]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const onPopState = () => {
      setIsAdminLoginRoute(isAdminLoginPath(window.location.pathname));
      setActiveTab(tabFromPath(window.location.pathname));
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    const onVisibilityChange = () => {
      setIsTabVisible(!document.hidden);
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () =>
      document.removeEventListener('visibilitychange', onVisibilityChange);
  }, []);

  useEffect(() => {
    if (!isEmailLinkCallback()) {
      return;
    }

    const savedEmail = getSavedEmailForSignIn();
    if (!savedEmail) {
      setNeedsEmailConfirmation(true);
      return;
    }

    setCompletingEmailLink(true);
    void completeEmailLinkSignIn(savedEmail)
      .then(() => {
        if (!isAdminLoginPath(window.location.pathname)) {
          window.history.replaceState({}, '', '/');
          setActiveTab('tracker');
        }
      })
      .catch((err) => {
        setSignInNotice(
          err instanceof Error
            ? err.message
            : 'The sign-in link is invalid or expired. Please request a new link.',
        );
      })
      .finally(() => {
        setCompletingEmailLink(false);
      });
  }, []);

  const prevSessionUidRef = useRef<string | null>(null);

  useEffect(() => {
    const unsubscribe = subscribeAuthState((user) => {
      const nextUid = user?.uid ?? null;
      if (prevSessionUidRef.current !== nextUid) {
        prevSessionUidRef.current = nextUid;
        etagRef.current = null;
        hasLoadedRowsRef.current = false;
        hasDefaultedAdminTabRef.current = false;
        setRows([]);
        setRowsGeneratedAt(null);
        setRowsError(null);
        setRemoteConflicts({});
        if (nextUid) {
          setLoadingMe(true);
        } else {
          clearWorkspaceAccessToken();
          setWorkspaceToken(null);
        }
      }
      if (user?.uid) {
        const prevUid = getLastActiveUid();
        if (prevUid && prevUid !== user.uid) {
          void clearSwUserCache();
        }
        setLastActiveUid(user.uid);
      }
      setFirebaseUser(user);
      setWorkspaceToken(getWorkspaceAccessToken());
      setAuthReady(true);
    });
    return unsubscribe;
  }, []);

  const showUpdateToast = useCallback(() => {
    setUpdateToastVisible(true);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setUpdateToastVisible(false);
    }, 3500);
  }, []);

  const handleUnauthorized = useCallback(() => {
    void clearSwUserCache();
    void signOutUser().catch(() => undefined);
    setMe(null);
    setMeStatus(401);
    setRows([]);
    setUsingOfflineCache(false);
    hasLoadedRowsRef.current = false;
    hasDefaultedAdminTabRef.current = false;
    etagRef.current = null;
    setSignInNotice('Your session has expired. Please sign in again.');
    if (isAdminLoginPath(window.location.pathname)) {
      setIsAdminLoginRoute(true);
    } else if (window.location.pathname !== '/') {
      window.history.replaceState({}, '', '/');
      setActiveTab('tracker');
    }
  }, []);

  useEffect(() => {
    setUnauthorizedListener(handleUnauthorized);
    return () => setUnauthorizedListener(null);
  }, [handleUnauthorized]);

  const refreshMe = useCallback(async (currentUser: User | null) => {
    setLoadingMe(true);
    try {
      const result = await apiGet<MeResponse>('/api/me', {
        suppressUnauthorizedHandler: true,
      });
      setMeStatus(result.status);
      setMe(result.data);
      const resolvedEmail = result.data.email ?? result.data.user?.email ?? '';
      const resolvedName = result.data.name ?? result.data.user?.name ?? '';
      const resolvedRole = result.data.role ?? result.data.user?.role;
      const domainOk =
        result.data.domainOk ?? result.data.user?.domainOk ?? true;
      if (result.status === 200 && result.data.ok && resolvedRole) {
        setSignInNotice(null);
        setUsingOfflineCache(false);
        if (resolvedRole === 'none' || !domainOk) {
          void clearSwUserCache();
        } else if (currentUser?.uid) {
          saveOfflineProfile({
            uid: currentUser.uid,
            email: resolvedEmail,
            name: resolvedName,
            role: resolvedRole,
          });
        }
      } else if (result.status === 403 || result.status === 401) {
        void clearSwUserCache();
      }
    } catch (err) {
      const offlineNow =
        typeof navigator !== 'undefined' && !navigator.onLine;
      if (offlineNow && currentUser?.uid) {
        const cachedProfile = getOfflineProfile(currentUser.uid);
        if (cachedProfile) {
          setMeStatus(200);
          setMe({
            ok: true,
            email: cachedProfile.email,
            name: cachedProfile.name,
            role: cachedProfile.role,
            domainOk: true,
            user: {
              email: cachedProfile.email,
              name: cachedProfile.name,
              role: cachedProfile.role,
              emailVerified: true,
              demoMode: false,
              domainOk: true,
            },
          });
          setUsingOfflineCache(true);
          return;
        }
      }
      setMeStatus(500);
      setMe({
        ok: false,
        error: 'NETWORK_ERROR',
        message: err instanceof Error ? err.message : 'Failed to verify session.',
      });
    } finally {
      setLoadingMe(false);
    }
  }, []);

  useEffect(() => {
    if (!authReady || completingEmailLink) return;
    if (!firebaseUser && import.meta.env.PROD) {
      setMe(null);
      setMeStatus(401);
      setLoadingMe(false);
      return;
    }
    void refreshMe(firebaseUser);
  }, [authReady, completingEmailLink, firebaseUser, refreshMe]);

  const wasOfflineForMeRef = useRef<boolean>(false);
  useEffect(() => {
    if (!isOnline) {
      wasOfflineForMeRef.current = true;
      return;
    }
    if (
      wasOfflineForMeRef.current &&
      authReady &&
      !completingEmailLink &&
      meStatus !== 200 &&
      firebaseUser
    ) {
      wasOfflineForMeRef.current = false;
      void refreshMe(firebaseUser);
    }
  }, [isOnline, authReady, completingEmailLink, meStatus, firebaseUser, refreshMe]);

  const fetchRows = useCallback(
    async (options?: { ignoreEtag?: boolean; source?: 'manual' | 'poll' | 'init' }) => {
      const source = options?.source ?? 'manual';
      if (source !== 'poll') {
        setLoadingRows(true);
      }
      setRowsError(null);
      try {
        const onlineNow = typeof navigator === 'undefined' ? true : navigator.onLine;
        const useFresh =
          onlineNow &&
          (source === 'manual' || source === 'init' || Boolean(options?.ignoreEtag));
        const rowsUrl = useFresh ? '/api/rows?fresh=1' : '/api/rows';
        const res = await apiGet<RowsResponse>(rowsUrl, {
          ifNoneMatch: options?.ignoreEtag ? null : etagRef.current,
          suppressUnauthorizedHandler: true,
        });

        if (res.status === 304) {
          setUsingOfflineCache(false);
          return;
        }

        if (res.status >= 400 || !res.data.ok) {
          if (res.data.error === 'OFFLINE_NO_CACHE' || !navigator.onLine) {
            setUsingOfflineCache(true);
          }
          const detail =
            res.data.message ??
            res.data.error ??
            'Failed to load rows from server.';
          setRowsError(`HTTP ${res.status}: ${detail}`);
          return;
        }

        const fromOffline = Boolean(res.fromOfflineCache);
        setUsingOfflineCache(fromOffline);

        if (res.etag && !fromOffline) {
          etagRef.current = res.etag;
        }

        const incomingRows = Array.isArray(res.data.rows) ? res.data.rows : [];
        const prevRows = rowsRef.current;
        const dataChanged =
          hasLoadedRowsRef.current &&
          JSON.stringify(incomingRows) !== JSON.stringify(prevRows);

        const activeCell = activeEditCellRef.current;
        let nextRows = incomingRows;

        if (activeCell) {
          const prevRow = prevRows.find((r) => r.id === activeCell.rowId);
          const nextRow = incomingRows.find((r) => r.id === activeCell.rowId);
          if (prevRow && nextRow) {
            const fieldKey = activeCell.field as keyof SheetRow;
            const prevVal = prevRow[fieldKey];
            const nextVal = nextRow[fieldKey];
            if (JSON.stringify(prevVal ?? '') !== JSON.stringify(nextVal ?? '')) {
              setRemoteConflicts((prev) => ({
                ...prev,
                [`${activeCell.rowId}:${activeCell.field}`]: {
                  currentValue: nextVal,
                  version: Date.now(),
                },
              }));
              nextRows = incomingRows.map((row) =>
                row.id === activeCell.rowId
                  ? { ...row, [fieldKey]: prevVal }
                  : row,
              );
            }
          }
        }

        setRows(nextRows);
        setRowsGeneratedAt(res.data.generatedAt ?? new Date().toISOString());

        if (source === 'poll' && dataChanged && !fromOffline) {
          showUpdateToast();
        }
        hasLoadedRowsRef.current = true;
      } catch (err) {
        if (typeof navigator !== 'undefined' && !navigator.onLine) {
          setUsingOfflineCache(true);
          if (rowsRef.current.length === 0) {
            setRowsError('You are offline and no saved sheet data is cached.');
          }
        } else {
          setRowsError(
            err instanceof Error
              ? err.message
              : 'Failed to load rows from server.',
          );
        }
      } finally {
        if (source !== 'poll') {
          setLoadingRows(false);
        }
      }
    },
    [showUpdateToast],
  );

  const userRole = me?.ok ? (me.role ?? me.user?.role) : undefined;
  const userEmail = me?.ok ? (me.email ?? me.user?.email) : undefined;
  const domainOk = me?.ok ? (me.domainOk ?? me.user?.domainOk ?? true) : false;
  const canViewRows =
    Boolean(userRole) && userRole !== 'none' && domainOk && meStatus === 200;

  useEffect(() => {
    if (!isAdminLoginRoute || !me?.ok || !userRole) return;
    if (userRole === 'admin') {
      setIsAdminLoginRoute(false);
      hasDefaultedAdminTabRef.current = true;
      window.history.replaceState({}, '', '/dashboard');
      setActiveTab('dashboard');
    }
  }, [isAdminLoginRoute, me?.ok, userRole]);

  useEffect(() => {
    if (!canViewRows) return;
    if (userRole === 'admin' && !hasDefaultedAdminTabRef.current) {
      hasDefaultedAdminTabRef.current = true;
      if (window.location.pathname === '/' || isAdminLoginPath(window.location.pathname)) {
        window.history.replaceState({}, '', '/dashboard');
        setActiveTab('dashboard');
      }
    }
    void fetchRows({ ignoreEtag: true, source: 'init' });
  }, [canViewRows, userRole, userEmail, fetchRows]);

  // 20-second polling with If-None-Match, paused while tab is hidden, immediate refresh on return
  const wasHiddenRef = useRef<boolean>(false);
  useEffect(() => {
    if (!canViewRows) return;

    if (!isTabVisible) {
      wasHiddenRef.current = true;
      return;
    }

    if (wasHiddenRef.current && isOnline) {
      wasHiddenRef.current = false;
      void fetchRows({ source: 'poll' });
    }

    if (!isOnline) {
      return;
    }

    const timer = window.setInterval(() => {
      if (!document.hidden && navigator.onLine) {
        void fetchRows({ source: 'poll' });
      }
    }, POLL_INTERVAL_MS);

    return () => window.clearInterval(timer);
  }, [canViewRows, isTabVisible, isOnline, fetchRows]);

  // Refresh when connectivity comes back
  const wasOfflineRef = useRef<boolean>(false);
  useEffect(() => {
    if (!isOnline) {
      wasOfflineRef.current = true;
      return;
    }
    if (wasOfflineRef.current && canViewRows) {
      wasOfflineRef.current = false;
      void fetchRows({ source: 'poll' });
    }
  }, [isOnline, canViewRows, fetchRows]);

  const handleActiveEditChange = useCallback(
    (rowId: string, field: string, active: boolean) => {
      if (active) {
        activeEditCellRef.current = { rowId, field };
      } else if (
        activeEditCellRef.current?.rowId === rowId &&
        activeEditCellRef.current?.field === field
      ) {
        activeEditCellRef.current = null;
      }
    },
    [],
  );

  const handleClearRemoteConflict = useCallback(
    (rowId: string, field: string) => {
      const key = `${rowId}:${field}`;
      setRemoteConflicts((prev) => {
        if (!(key in prev)) return prev;
        const next = { ...prev };
        delete next[key];
        return next;
      });
    },
    [],
  );

  const navigateTab = useCallback((tab: WorkspaceTab) => {
    const nextPath = pathFromTab(tab);
    if (window.location.pathname !== nextPath) {
      window.history.pushState({}, '', nextPath);
    }
    setIsAdminLoginRoute(false);
    setActiveTab(tab);
  }, []);

  const navigateAuthRoute = useCallback((path: '/' | '/admin-login') => {
    setSignInNotice(null);
    if (window.location.pathname !== path) {
      window.history.pushState({}, '', path);
    }
    setIsAdminLoginRoute(path === '/admin-login');
    setActiveTab('tracker');
  }, []);

  const applyLocalFieldUpdate = useCallback(
    (rowId: string, field: string, nextValue: unknown) => {
      setRows((prev) =>
        prev.map((r) => {
          if (r.id !== rowId) return r;
          const updated: SheetRow = { ...r, [field]: nextValue };
          if (field === 'enrolled' || field === 'absent') {
            updated.present = Math.max(
              0,
              toNumber(updated.enrolled) - toNumber(updated.absent),
            );
          }
          return updated;
        }),
      );
    },
    [],
  );

  const isOffline = !isOnline || usingOfflineCache;

  const handlePatchRow = useCallback(
    async (
      rowId: string,
      field: string,
      value: unknown,
      expected: unknown,
    ): Promise<PatchResult> => {
      if (!navigator.onLine || usingOfflineCache) {
        return {
          ok: false,
          error: 'Offline — editing is disabled until reconnected.',
        };
      }
      try {
        const res = await apiPatchRow(rowId, { field, value, expected });
        if (res.status === 409) {
          return {
            ok: false,
            conflict: true,
            current: res.data.current,
          };
        }
        if (res.status >= 400 || !res.data.ok) {
          return {
            ok: false,
            error: res.data.message ?? res.data.error ?? 'Save failed',
          };
        }

        const authoritativeValue =
          'value' in res.data ? res.data.value : value;
        applyLocalFieldUpdate(rowId, field, authoritativeValue);
        etagRef.current = null;
        void fetchRows({ ignoreEtag: true, source: 'manual' });
        return { ok: true };
      } catch (err) {
        return {
          ok: false,
          error: err instanceof Error ? err.message : 'Network error',
        };
      }
    },
    [applyLocalFieldUpdate, fetchRows, usingOfflineCache],
  );

  const handleAcceptServerValue = useCallback(
    (rowId: string, field: string, serverValue: unknown) => {
      applyLocalFieldUpdate(rowId, field, serverValue);
      handleClearRemoteConflict(rowId, field);
      etagRef.current = null;
      if (navigator.onLine) {
        void fetchRows({ ignoreEtag: true, source: 'manual' });
      }
    },
    [applyLocalFieldUpdate, fetchRows, handleClearRemoteConflict],
  );

  const handleExecuteAction = useCallback(
    async (actionName: string) => {
      if (runningAction || !navigator.onLine || usingOfflineCache) return;
      setRunningAction(actionName);
      setLastActionResult(null);
      try {
        const res = await apiPostAction(actionName);
        if (res.status >= 400 || !res.data.ok) {
          const isBusy = res.data.error === 'BUSY';
          setLastActionResult({
            action: actionName,
            ok: false,
            busy: isBusy,
            error:
              res.data.message ??
              (isBusy
                ? 'Bridge is BUSY running another action. Please wait and try again.'
                : res.data.error ?? 'Action failed.'),
          });
          return;
        }
        setLastActionResult({
          action: actionName,
          ok: true,
          messages: res.data.messages ?? [],
        });
      } catch (err) {
        setLastActionResult({
          action: actionName,
          ok: false,
          error: err instanceof Error ? err.message : 'Action failed.',
        });
      } finally {
        setRunningAction(null);
        etagRef.current = null;
        await fetchRows({ ignoreEtag: true, source: 'manual' });
      }
    },
    [fetchRows, runningAction, usingOfflineCache],
  );

  const handleMarkWaSent = useCallback(
    async (rowId: string) => {
      if (!navigator.onLine || usingOfflineCache) {
        return {
          ok: false,
          error: 'Offline — editing is disabled until reconnected.',
        };
      }
      try {
        const res = await apiMarkWaSent(rowId);
        if (res.status >= 400 || !res.data.ok) {
          return {
            ok: false,
            error:
              res.data.message ??
              res.data.error ??
              'Failed to mark WhatsApp sent.',
          };
        }
        if (res.data.waStatus) {
          applyLocalFieldUpdate(rowId, 'waStatus', res.data.waStatus);
        }
        etagRef.current = null;
        await fetchRows({ ignoreEtag: true, source: 'manual' });
        return { ok: true, waStatus: res.data.waStatus };
      } catch (err) {
        return {
          ok: false,
          error: err instanceof Error ? err.message : 'Network error',
        };
      }
    },
    [applyLocalFieldUpdate, fetchRows, usingOfflineCache],
  );

  const handleFilterTrackerByStatus = useCallback(
    (status: RowStatusKey) => {
      setStatusFilter(status);
      navigateTab('tracker');
    },
    [navigateTab],
  );

  const handleGoogleSignIn = useCallback(async () => {
    setSignInNotice(null);
    await signInWithGoogle();
    setWorkspaceToken(getWorkspaceAccessToken());
  }, []);

  const handleConnectGoogleWorkspace = useCallback(async (): Promise<string> => {
    const { accessToken } = await connectGoogleWorkspace();
    setWorkspaceToken(accessToken);
    return accessToken;
  }, []);

  const handleWorkspaceTokenExpired = useCallback(() => {
    clearWorkspaceAccessToken();
    setWorkspaceToken(null);
  }, []);

  const handleSendEmailLink = useCallback(async (email: string) => {
    setSignInNotice(null);
    await sendEmailSignInLink(email);
  }, []);

  const handleCompleteEmailLink = useCallback(
    async (email: string) => {
      setSignInNotice(null);
      await completeEmailLinkSignIn(email);
      setNeedsEmailConfirmation(false);
      if (!isAdminLoginRoute) {
        window.history.replaceState({}, '', '/');
        setActiveTab('tracker');
      }
    },
    [isAdminLoginRoute],
  );

  const handleCancelEmailLink = useCallback(() => {
    clearSavedEmailForSignIn();
    setNeedsEmailConfirmation(false);
    const targetPath = isAdminLoginRoute ? '/admin-login' : '/';
    window.history.replaceState({}, '', targetPath);
    setActiveTab('tracker');
  }, [isAdminLoginRoute]);

  const handleSignOut = useCallback(async () => {
    const keepAdminLogin = isAdminLoginRoute;
    setSignInNotice(null);
    clearWorkspaceAccessToken();
    setWorkspaceToken(null);
    setMe(null);
    setMeStatus(null);
    setRows([]);
    setUsingOfflineCache(false);
    setRemoteConflicts({});
    hasLoadedRowsRef.current = false;
    hasDefaultedAdminTabRef.current = false;
    etagRef.current = null;
    await clearSwUserCache();
    await signOutUser();
    window.history.replaceState({}, '', keepAdminLogin ? '/admin-login' : '/');
    setIsAdminLoginRoute(keepAdminLogin);
    setActiveTab('tracker');
  }, [isAdminLoginRoute]);

  const isDemoAdmin = Boolean(me?.ok && me.user?.demoMode);
  const isSignedIn = Boolean(firebaseUser);

  if (
    !authReady ||
    completingEmailLink ||
    (loadingMe && !me && (isSignedIn || !import.meta.env.PROD))
  ) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 px-6">
        <p className="text-sm font-medium text-slate-600">
          Verifying session…
        </p>
      </div>
    );
  }

  if (!isDemoAdmin && !isSignedIn) {
    if (isAdminLoginRoute) {
      return (
        <AdminSignInPage
          onGoogleSignIn={handleGoogleSignIn}
          onSendEmailLink={handleSendEmailLink}
          needsEmailConfirmation={needsEmailConfirmation}
          onCompleteEmailLink={handleCompleteEmailLink}
          onCancelEmailLink={handleCancelEmailLink}
          onBackToStandardLogin={() => navigateAuthRoute('/')}
          notice={signInNotice}
        />
      );
    }
    return (
      <SignInPage
        onGoogleSignIn={handleGoogleSignIn}
        onSendEmailLink={handleSendEmailLink}
        needsEmailConfirmation={needsEmailConfirmation}
        onCompleteEmailLink={handleCompleteEmailLink}
        onCancelEmailLink={handleCancelEmailLink}
        onOpenAdminLogin={() => navigateAuthRoute('/admin-login')}
        notice={signInNotice}
      />
    );
  }

  if (loadingMe && !me) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 px-6">
        <p className="text-sm font-medium text-slate-600">
          Loading account permissions…
        </p>
      </div>
    );
  }

  const isNoRole = me?.ok && (userRole === 'none' || !domainOk);
  const isAuthRejected = meStatus === 403;

  if (isAdminLoginRoute && me?.ok && userRole && userRole !== 'admin') {
    const signedInEmail =
      me.email ?? me.user?.email ?? firebaseUser?.email ?? '';
    return (
      <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
        <header className="border-b border-slate-200 bg-[#1B365D] text-white">
          <div className="mx-auto flex max-w-[1600px] items-center justify-between gap-8 px-4 py-3.5 sm:px-6">
            <span className="text-base font-semibold tracking-tight text-white whitespace-nowrap shrink-0">
              Spot Valuation Tracker — Admin Login
            </span>
            <button
              type="button"
              onClick={() => void handleSignOut()}
              className="min-h-[44px] md:min-h-[32px] rounded-md border border-white/25 bg-white/10 px-4 py-1.5 text-xs font-medium text-white transition-colors hover:bg-white/20 whitespace-nowrap shrink-0"
            >
              Sign out
            </button>
          </div>
        </header>
        <main className="mx-auto flex-1 max-w-xl px-6 py-14">
          <section className="overflow-hidden rounded-lg border border-amber-200 bg-white shadow-xs">
            <div className="border-b border-amber-100 bg-amber-50 px-6 py-4">
              <h1 className="text-lg font-semibold text-slate-900">
                Admin Access Not Assigned
              </h1>
              <p className="mt-1 text-xs font-medium text-amber-900">
                Server role resolved as:{' '}
                <span className="font-mono uppercase">{userRole}</span>
              </p>
            </div>
            <div className="p-6 text-sm leading-relaxed text-slate-700">
              <p>
                You signed in as{' '}
                <span className="font-mono font-medium text-slate-900 break-all">
                  {signedInEmail}
                </span>
                , which does not currently have administrator permissions on the
                server.
              </p>
              {me.reason && (
                <p className="mt-2 rounded border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700">
                  {me.reason}
                </p>
              )}
              <div className="mt-4 rounded-md border border-slate-200 bg-slate-50 p-4 text-xs leading-relaxed text-slate-700">
                <p className="font-semibold text-slate-900">
                  How to grant Admin access for this email:
                </p>
                <ol className="mt-2 list-decimal space-y-1.5 pl-4">
                  <li>
                    Set the{' '}
                    <span className="font-mono font-semibold text-slate-900">
                      ADMIN_EMAILS
                    </span>{' '}
                    environment variable (Vercel or Secrets) to include{' '}
                    <span className="font-mono text-slate-900">
                      {signedInEmail || 'spotvaluationcentre@stvincentngp.edu.in'}
                    </span>
                    .
                  </li>
                  <li>
                    Redeploy after saving environment variables so the live
                    server picks up the change.
                  </li>
                  <li>
                    Alternatively, have an existing admin assign the{' '}
                    <span className="font-mono">admin</span> role in{' '}
                    <span className="font-semibold">App Users</span>.
                  </li>
                </ol>
              </div>
              <div className="mt-6 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  disabled={loadingMe}
                  onClick={() => void refreshMe(firebaseUser)}
                  className="inline-flex min-h-[44px] md:min-h-0 items-center gap-1.5 rounded-md bg-[#1B365D] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#152a4a] disabled:opacity-50 whitespace-nowrap shrink-0"
                >
                  <RefreshCw
                    className={`h-4 w-4 ${loadingMe ? 'animate-spin' : ''}`}
                    aria-hidden="true"
                  />
                  <span>Refresh</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleSignOut()}
                  className="min-h-[44px] md:min-h-0 rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
                >
                  Switch Account / Sign out
                </button>
                {userRole !== 'none' && domainOk && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsAdminLoginRoute(false);
                      window.history.replaceState({}, '', '/');
                      setActiveTab('tracker');
                    }}
                    className="min-h-[44px] md:min-h-0 rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
                  >
                    Continue to {userRole} view
                  </button>
                )}
              </div>
            </div>
          </section>
        </main>
        <CopyrightFooter />
      </div>
    );
  }

  if (isNoRole || isAuthRejected) {
    return (
      <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
        <header className="border-b border-slate-200 bg-white">
          <div className="mx-auto flex max-w-[1600px] items-center justify-between gap-8 px-4 py-3.5 sm:px-6">
            <span className="text-base font-semibold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
              Spot Valuation Tracker
            </span>
            <button
              type="button"
              onClick={() => void handleSignOut()}
              className="min-h-[44px] md:min-h-0 rounded-md border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-800 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              Sign out
            </button>
          </div>
        </header>
        <div className="flex-1">
          <AccessDeniedPage
            email={
              me?.email ?? me?.user?.email ?? firebaseUser?.email ?? undefined
            }
            message={
              isNoRole
                ? 'This email is not registered for valuation duty (role: none). Contact the Spot Valuation Centre or verify ADMIN_EMAILS.'
                : me?.message
            }
            reason={me?.reason}
            domainOk={me?.domainOk}
            httpStatus={meStatus}
            loading={loadingMe}
            onRefresh={() => refreshMe(firebaseUser)}
            onSignOut={handleSignOut}
          />
        </div>
        <CopyrightFooter />
      </div>
    );
  }

  if (!me?.ok || !userRole) {
    const signedInEmail =
      me?.email ?? me?.user?.email ?? firebaseUser?.email ?? '';
    return (
      <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
        <header className="border-b border-slate-200 bg-white">
          <div className="mx-auto flex max-w-[1600px] items-center justify-between gap-8 px-4 py-3.5 sm:px-6">
            <span className="text-base font-semibold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
              Spot Valuation Tracker
            </span>
            <button
              type="button"
              onClick={() => void handleSignOut()}
              className="min-h-[44px] md:min-h-0 rounded-md border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-800 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              Sign out
            </button>
          </div>
        </header>
        <main className="mx-auto flex-1 max-w-xl px-6 py-16">
          <section
            role="alert"
            className="rounded-lg border border-red-200 bg-red-50/40 p-8"
          >
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-lg font-semibold text-slate-900">
                Unable to Verify Account Role (/api/me failed)
              </h1>
              {typeof meStatus === 'number' && (
                <span className="rounded bg-red-100 px-2 py-0.5 font-mono text-xs font-semibold text-red-800">
                  HTTP {meStatus}
                </span>
              )}
            </div>
            <p className="mt-2 text-sm leading-relaxed text-red-900">
              {typeof me?.message === 'string' && me.message
                ? me.message
                : typeof me?.error === 'string' && me.error
                  ? me.error
                  : 'Could not verify your role with the server. Check your server configuration and try again.'}
            </p>
            {signedInEmail && (
              <p className="mt-3 font-mono text-xs text-slate-600 break-all">
                Signed in as {signedInEmail}
              </p>
            )}
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <button
                type="button"
                disabled={loadingMe}
                onClick={() => void refreshMe(firebaseUser)}
                className="inline-flex min-h-[44px] md:min-h-0 items-center gap-1.5 rounded-md bg-[#1B365D] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#152a4a] disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                <RefreshCw
                  className={`h-4 w-4 ${loadingMe ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
                <span>Refresh</span>
              </button>
              <button
                type="button"
                onClick={() => void handleSignOut()}
                className="min-h-[44px] md:min-h-0 rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
              >
                Sign out
              </button>
            </div>
          </section>
        </main>
        <CopyrightFooter />
      </div>
    );
  }

  const role = userRole;

  if (role === 'faculty') {
    return (
      <>
        <FacultyPage
          userName={me?.name ?? me?.user?.name ?? firebaseUser?.displayName ?? ''}
          userEmail={
            me?.email ?? me?.user?.email ?? firebaseUser?.email ?? ''
          }
          rows={rows}
          loading={loadingRows}
          isOffline={isOffline}
          generatedAt={rowsGeneratedAt}
          error={rowsError}
          onRefresh={() => fetchRows({ ignoreEtag: true, source: 'manual' })}
          onSignOut={handleSignOut}
        />
        {updateToastVisible && (
          <div
            role="status"
            aria-live="polite"
            className="fixed bottom-4 right-4 z-40 inline-flex items-center gap-2 rounded-md border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-medium text-white shadow-lg"
          >
            <RefreshCw className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
            <span>Updated from the sheet</span>
          </div>
        )}
      </>
    );
  }

  const navTabs: Array<{ id: WorkspaceTab; label: string }> = [
    { id: 'tracker', label: 'TRACKER' },
    { id: 'dashboard', label: 'DASHBOARD' },
    { id: 'pending', label: 'PENDING REPORT' },
    { id: 'sheets', label: 'SHEETS' },
    ...(role === 'admin'
      ? [
          { id: 'actions' as const, label: 'ACTIONS' },
          { id: 'users' as const, label: 'USERS' },
          { id: 'audit' as const, label: 'AUDIT' },
          { id: 'health' as const, label: 'HEALTH' },
        ]
      : []),
  ];

  const isAdminOnlyTab =
    activeTab === 'actions' ||
    activeTab === 'users' ||
    activeTab === 'audit' ||
    activeTab === 'health';
  const effectiveTab: WorkspaceTab =
    isAdminOnlyTab && role !== 'admin' ? 'tracker' : activeTab;

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 pb-16 text-slate-900 md:pb-0">
      <header className="border-b border-slate-200 bg-[#1B365D] text-white print:hidden">
        <div className="mx-auto flex max-w-[1600px] items-center justify-between gap-4 px-4 py-2.5 sm:px-6 md:py-3">
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              navigateTab('tracker');
            }}
            className="truncate text-base font-semibold tracking-tight text-white whitespace-nowrap"
          >
            Spot Valuation Tracker
          </a>

          <nav className="hidden md:flex items-center gap-5 text-xs font-semibold tracking-wide">
            {navTabs.map((tab) => (
              <a
                key={tab.id}
                href={pathFromTab(tab.id)}
                onClick={(e) => {
                  e.preventDefault();
                  navigateTab(tab.id);
                }}
                className={`whitespace-nowrap shrink-0 py-1 transition-colors ${
                  effectiveTab === tab.id
                    ? 'text-white underline underline-offset-8 decoration-2'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {tab.label}
              </a>
            ))}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <PWAInstallButton />

            {isDemoAdmin ? (
              <span className="text-xs font-medium text-slate-200 whitespace-nowrap shrink-0">
                Demo Mode (Admin)
              </span>
            ) : (
              <>
                <span className="hidden lg:inline font-mono text-xs text-slate-200 whitespace-nowrap">
                  {me?.user?.email}
                  {role === 'admin' ? ' (Admin)' : ''}
                </span>
                <button
                  type="button"
                  onClick={() => void handleSignOut()}
                  className="min-h-[44px] md:min-h-[32px] rounded-md border border-white/25 bg-white/10 px-3.5 py-1.5 text-xs font-medium text-white transition-colors hover:bg-white/20 whitespace-nowrap shrink-0"
                >
                  Sign out
                </button>
              </>
            )}
          </div>
        </div>
      </header>

      <OfflineBanner visible={isOffline} />

      {rowsError && effectiveTab !== 'health' && (
        <div
          role="alert"
          className="mx-auto mt-4 w-full max-w-[1600px] px-4 sm:px-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900">
            <div className="min-w-0 flex-1">
              <p className="font-semibold">
                Failed to load sheet data (/api/rows)
              </p>
              <p className="mt-0.5 text-xs text-red-800 break-words">
                {rowsError}
              </p>
            </div>
            <button
              type="button"
              disabled={loadingRows}
              onClick={() => void fetchRows({ ignoreEtag: true, source: 'manual' })}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-md border border-red-300 bg-white px-3 py-1.5 text-xs font-medium text-red-900 transition-colors hover:bg-red-100 disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${loadingRows ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>Refresh</span>
            </button>
          </div>
        </div>
      )}

      <div className="flex-1">
        {effectiveTab === 'health' ? (
          <HealthPage
            me={me}
            authReady={authReady}
            isSignedIn={isSignedIn}
            onSignIn={() => void handleGoogleSignIn()}
          />
        ) : effectiveTab === 'actions' ? (
          <ActionsPage
            rows={rows}
            isOffline={isOffline}
            runningAction={runningAction}
            lastActionResult={lastActionResult}
            onExecuteAction={handleExecuteAction}
            onRefreshRows={() =>
              fetchRows({ ignoreEtag: true, source: 'manual' })
            }
          />
        ) : effectiveTab === 'users' ? (
          <UsersPage
            isOffline={isOffline}
            onUsersChanged={() =>
              fetchRows({ ignoreEtag: true, source: 'manual' })
            }
          />
        ) : effectiveTab === 'audit' ? (
          <AuditPage />
        ) : effectiveTab === 'dashboard' ? (
          <DashboardPage
            rows={rows}
            loading={loadingRows}
            isAdmin={role === 'admin'}
            generatedAt={rowsGeneratedAt}
            onRefresh={() => fetchRows({ ignoreEtag: true, source: 'manual' })}
            onFilterTrackerByStatus={handleFilterTrackerByStatus}
            onNavigate={(tab) => navigateTab(tab)}
          />
        ) : effectiveTab === 'sheets' ? (
          <GoogleSheetsPage
            workspaceToken={workspaceToken}
            trackerRows={rows}
            isOffline={isOffline}
            onConnectGoogle={handleConnectGoogleWorkspace}
            onTokenExpired={handleWorkspaceTokenExpired}
          />
        ) : effectiveTab === 'pending' ? (
          <PendingReportPage rows={rows} />
        ) : (
          <TrackerPage
            rows={rows}
            role={role}
            loading={loadingRows}
            isOffline={isOffline}
            error={null}
            generatedAt={rowsGeneratedAt}
            statusFilter={statusFilter}
            runningAction={runningAction}
            remoteConflicts={remoteConflicts}
            lastActionResult={lastActionResult}
            onStatusFilterChange={setStatusFilter}
            onRefresh={() => fetchRows({ ignoreEtag: true, source: 'manual' })}
            onActiveEditChange={handleActiveEditChange}
            onClearRemoteConflict={handleClearRemoteConflict}
            onPatch={handlePatchRow}
            onAcceptServerValue={handleAcceptServerValue}
            onExecuteAction={handleExecuteAction}
            onMarkWaSent={handleMarkWaSent}
          />
        )}
      </div>

      <CopyrightFooter className="mt-6" />

      <MobileBottomNav
        role={role}
        activeTab={effectiveTab}
        onNavigate={navigateTab}
      />

      {updateToastVisible && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 right-4 z-40 inline-flex items-center gap-2 rounded-md border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-medium text-white shadow-lg md:bottom-5 print:hidden"
        >
          <RefreshCw className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
          <span>Updated from the sheet</span>
        </div>
      )}
    </div>
  );
}
