import { getApp, getApps, initializeApp } from 'firebase/app';
import {
  browserLocalPersistence,
  GoogleAuthProvider,
  getAuth,
  isSignInWithEmailLink,
  onAuthStateChanged,
  sendSignInLinkToEmail,
  setPersistence,
  signInWithEmailLink,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';

const EMAIL_FOR_SIGNIN_KEY = 'svt_email_for_signin';

export const WORKSPACE_SCOPES = [
  'https://www.googleapis.com/auth/drive',
  'https://www.googleapis.com/auth/drive.file',
  'https://www.googleapis.com/auth/drive.readonly',
  'https://www.googleapis.com/auth/spreadsheets',
  'https://www.googleapis.com/auth/spreadsheets.readonly',
] as const;

const hasValidConfig =
  Boolean(firebaseConfig.projectId) &&
  firebaseConfig.projectId !== 'remixed-project-id' &&
  Boolean(firebaseConfig.apiKey);

const app = hasValidConfig
  ? getApps().length
    ? getApp()
    : initializeApp(firebaseConfig)
  : null;

export const auth = app ? getAuth(app) : null;

const persistenceReady = auth
  ? setPersistence(auth, browserLocalPersistence).catch(() => undefined)
  : Promise.resolve();

// In-memory cache ONLY for Google Workspace OAuth access token (never localStorage/sessionStorage)
let cachedWorkspaceAccessToken: string | null = null;

export function getWorkspaceAccessToken(): string | null {
  return cachedWorkspaceAccessToken;
}

export function clearWorkspaceAccessToken(): void {
  cachedWorkspaceAccessToken = null;
}

function buildGoogleProvider(): GoogleAuthProvider {
  const provider = new GoogleAuthProvider();
  for (const scope of WORKSPACE_SCOPES) {
    provider.addScope(scope);
  }
  provider.setCustomParameters({ prompt: 'select_account' });
  return provider;
}

export async function signInWithGoogle(): Promise<User | null> {
  if (!auth) {
    throw new Error('Firebase Authentication is not configured.');
  }
  await persistenceReady;
  const provider = buildGoogleProvider();
  const credential = await signInWithPopup(auth, provider);
  const oauthCredential = GoogleAuthProvider.credentialFromResult(credential);
  if (oauthCredential?.accessToken) {
    cachedWorkspaceAccessToken = oauthCredential.accessToken;
  }
  return credential.user;
}

export async function connectGoogleWorkspace(): Promise<{
  user: User;
  accessToken: string;
}> {
  if (!auth) {
    throw new Error('Firebase Authentication is not configured.');
  }
  await persistenceReady;
  const provider = buildGoogleProvider();
  const result = await signInWithPopup(auth, provider);
  const oauthCredential = GoogleAuthProvider.credentialFromResult(result);
  if (!oauthCredential?.accessToken) {
    throw new Error(
      'Google did not return a spreadsheet access token. Please allow Google Drive and Google Sheets permissions and try again.',
    );
  }
  cachedWorkspaceAccessToken = oauthCredential.accessToken;
  return {
    user: result.user,
    accessToken: oauthCredential.accessToken,
  };
}

export async function sendEmailSignInLink(email: string): Promise<void> {
  if (!auth) {
    throw new Error('Firebase Authentication is not configured.');
  }
  await persistenceReady;
  const trimmed = email.trim();
  const actionCodeSettings = {
    url: `${window.location.origin}/`,
    handleCodeInApp: true,
  };
  await sendSignInLinkToEmail(auth, trimmed, actionCodeSettings);
  window.localStorage.setItem(EMAIL_FOR_SIGNIN_KEY, trimmed);
}

export function isEmailLinkCallback(): boolean {
  if (!auth) return false;
  return isSignInWithEmailLink(auth, window.location.href);
}

export function getSavedEmailForSignIn(): string | null {
  return window.localStorage.getItem(EMAIL_FOR_SIGNIN_KEY);
}

export function clearSavedEmailForSignIn(): void {
  window.localStorage.removeItem(EMAIL_FOR_SIGNIN_KEY);
}

export async function completeEmailLinkSignIn(email: string): Promise<User> {
  if (!auth) {
    throw new Error('Firebase Authentication is not configured.');
  }
  await persistenceReady;
  const credential = await signInWithEmailLink(
    auth,
    email.trim(),
    window.location.href,
  );
  clearSavedEmailForSignIn();
  return credential.user;
}

export async function signOutUser(): Promise<void> {
  cachedWorkspaceAccessToken = null;
  if (!auth) return;
  clearSavedEmailForSignIn();
  await signOut(auth);
}

export function subscribeAuthState(
  callback: (user: User | null) => void,
): () => void {
  if (!auth) {
    cachedWorkspaceAccessToken = null;
    callback(null);
    return () => {};
  }

  let active = true;
  let unsubscribe: (() => void) | null = null;
  const currentAuth = auth;

  const persistenceWithTimeout = Promise.race([
    persistenceReady,
    new Promise<void>((resolve) => window.setTimeout(resolve, 1500)),
  ]);

  void persistenceWithTimeout.then(() => {
    if (!active) return;
    unsubscribe = onAuthStateChanged(
      currentAuth,
      (user) => {
        if (!user) {
          cachedWorkspaceAccessToken = null;
        }
        callback(user);
      },
      () => {
        cachedWorkspaceAccessToken = null;
        callback(null);
      },
    );
  });

  return () => {
    active = false;
    if (unsubscribe) {
      unsubscribe();
    }
  };
}

export async function getCurrentIdToken(): Promise<string | null> {
  if (!auth) return null;
  await persistenceReady;
  if (!auth.currentUser) {
    return null;
  }
  try {
    return await auth.currentUser.getIdToken();
  } catch (err) {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      return null;
    }
    throw err;
  }
}
