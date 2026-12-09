import { cleanupOutdatedCaches, precacheAndRoute } from 'workbox-precaching';

const SHELL_CACHE_NAME = 'svt-shell-v2';

interface PrecacheEntryLike {
  url: string;
  revision?: string | null;
}

declare global {
  interface Window {
    __WB_MANIFEST?: PrecacheEntryLike[];
  }
}

interface ExtendableEventLike extends Event {
  waitUntil: (promise: Promise<unknown>) => void;
}

interface FetchEventLike extends ExtendableEventLike {
  request: Request;
  respondWith: (response: Promise<Response> | Response) => void;
}

interface MessageEventLike extends ExtendableEventLike {
  data?: { type?: string };
}

interface SWGlobal {
  location: Location;
  clients: { claim: () => Promise<void> };
  skipWaiting: () => Promise<void>;
  addEventListener: (type: string, listener: (event: Event) => void) => void;
}

const sw = self as unknown as SWGlobal;

cleanupOutdatedCaches();
precacheAndRoute(self.__WB_MANIFEST ?? []);

async function clearAllDynamicCaches(): Promise<void> {
  const names = await caches.keys();
  await Promise.all(
    names
      .filter((name) => name === 'svt-rows-v1' || name === SHELL_CACHE_NAME || name.startsWith('svt-'))
      .map((name) => caches.delete(name)),
  );
}

sw.addEventListener('install', (event) => {
  const extEvent = event as ExtendableEventLike;
  extEvent.waitUntil(
    caches
      .open(SHELL_CACHE_NAME)
      .then((cache) => cache.add('/').catch(() => undefined))
      .then(() => sw.skipWaiting()),
  );
});

sw.addEventListener('activate', (event) => {
  const extEvent = event as ExtendableEventLike;
  extEvent.waitUntil(
    caches
      .delete('svt-rows-v1')
      .catch(() => false)
      .then(() => sw.clients.claim()),
  );
});

sw.addEventListener('message', (event) => {
  const msgEvent = event as MessageEventLike;
  if (msgEvent.data?.type === 'CLEAR_USER_CACHE') {
    msgEvent.waitUntil(clearAllDynamicCaches());
  }
});

async function handleNavigationRequest(request: Request): Promise<Response> {
  try {
    const networkResponse = await fetch(request);
    if (networkResponse.status === 200) {
      const cache = await caches.open(SHELL_CACHE_NAME);
      await cache.put('/', networkResponse.clone()).catch(() => undefined);
    }
    return networkResponse;
  } catch {
    const precacheMatch =
      (await caches.match('/index.html')) ?? (await caches.match('/'));
    if (precacheMatch) {
      return precacheMatch;
    }
    const shellCache = await caches.open(SHELL_CACHE_NAME);
    const shellMatch = await shellCache.match('/');
    if (shellMatch) {
      return shellMatch;
    }
    return new Response('Offline', { status: 503 });
  }
}

sw.addEventListener('fetch', (event) => {
  const fetchEvent = event as FetchEventLike;
  const { request } = fetchEvent;

  if (request.method !== 'GET') {
    return;
  }

  const url = new URL(request.url);
  if (url.origin !== sw.location.origin) {
    return;
  }

  // Never intercept or cache any /api/ or /.well-known/ routes
  if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/.well-known/')) {
    return;
  }

  if (request.mode === 'navigate') {
    fetchEvent.respondWith(handleNavigationRequest(request));
  }
});
