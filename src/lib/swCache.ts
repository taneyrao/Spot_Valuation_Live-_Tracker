export const SW_ROWS_CACHE_NAME = 'svt-rows-v1';
const LAST_PROFILE_KEY = 'svt_last_profile';
const LAST_UID_KEY = 'svt_active_uid';

export interface OfflineProfile {
  uid: string;
  email: string;
  name: string;
  role: 'admin' | 'operator_scanning' | 'operator_valuation' | 'faculty';
}

export async function clearSwUserCache(): Promise<void> {
  try {
    if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
      const registration = await navigator.serviceWorker.getRegistration();
      const target =
        navigator.serviceWorker.controller ??
        registration?.active ??
        registration?.waiting ??
        registration?.installing;
      if (target) {
        target.postMessage({ type: 'CLEAR_USER_CACHE' });
      }
    }
  } catch {
    // Ignore SW messaging errors
  }

  try {
    if (typeof caches !== 'undefined') {
      const names = await caches.keys();
      await Promise.all(
        names
          .filter(
            (name) =>
              name === SW_ROWS_CACHE_NAME ||
              name.startsWith('svt-'),
          )
          .map((name) => caches.delete(name)),
      );
    }
  } catch {
    // Ignore Cache API errors
  }

  clearOfflineProfile();
}

export function saveOfflineProfile(profile: OfflineProfile): void {
  try {
    window.localStorage.setItem(LAST_UID_KEY, profile.uid);
    window.localStorage.setItem(LAST_PROFILE_KEY, JSON.stringify(profile));
  } catch {
    // Ignore storage errors
  }
}

export function getOfflineProfile(expectedUid: string): OfflineProfile | null {
  try {
    const raw = window.localStorage.getItem(LAST_PROFILE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as OfflineProfile;
    if (!parsed || parsed.uid !== expectedUid) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function clearOfflineProfile(): void {
  try {
    window.localStorage.removeItem(LAST_PROFILE_KEY);
    window.localStorage.removeItem(LAST_UID_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function getLastActiveUid(): string | null {
  try {
    return window.localStorage.getItem(LAST_UID_KEY);
  } catch {
    return null;
  }
}

export function setLastActiveUid(uid: string): void {
  try {
    window.localStorage.setItem(LAST_UID_KEY, uid);
  } catch {
    // Ignore storage errors
  }
}
