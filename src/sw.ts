import { cleanupOutdatedCaches, precacheAndRoute } from 'workbox-precaching';

const ROWS_CACHE_NAME = 'svt-rows-v1';
const SHELL_CACHE_NAME = 'svt-shell-v1';
const ROWS_CACHE_KEY = '/api/rows';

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
  extEvent.waitUntil(sw.clients.claim());
});

sw.addEventListener('message', (event) => {
  const msgEvent = event as MessageEventLike;
  if (msgEvent.data?.type === 'CLEAR_USER_CACHE') {
    msgEvent.waitUntil(caches.delete(ROWS_CACHE_NAME));
  }
});

async function handleRowsRequest(request: Request): Promise<Response> {
  try {
    const networkResponse = await fetch(request);

    if (networkResponse.status === 200) {
      const bodyText = await networkResponse.clone().text();
      const cache = await caches.open(ROWS_CACHE_NAME);
      // Store only clean JSON body under token-free URL key (never cache Authorization tokens)
      await cache.put(
        new Request(ROWS_CACHE_KEY, { method: 'GET' }),
        new Response(bodyText, {
          status: 200,
          headers: {
            'Content-Type': 'application/json',
            'X-SW-Cached-At': new Date().toISOString(),
          },
        }),
      );
    } else if (networkResponse.status === 401 || networkResponse.status === 403) {
      await caches.delete(ROWS_CACHE_NAME);
    }

    return networkResponse;
  } catch {
    const cache = await caches.open(ROWS_CACHE_NAME);
    const cached = await cache.match(ROWS_CACHE_KEY);
    if (cached) {
      const bodyText = await cached.text();
      const headers = new Headers(cached.headers);
      headers.set('X-Offline-Cache', '1');
      return new Response(bodyText, {
        status: 200,
        headers,
      });
    }

    return new Response(
      JSON.stringify({
        ok: false,
        error: 'OFFLINE_NO_CACHE',
        message: 'You are offline and no saved sheet data is available.',
      }),
      {
        status: 503,
        headers: { 'Content-Type': 'application/json' },
      },
    );
  }
}

async function handleNavigationRequest(request: Request): Promise<Response> {
  try {
    const networkResponse = await fetch(request);
    if (networkResponse.ok) {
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

  if (url.pathname === '/api/rows') {
    fetchEvent.respondWith(handleRowsRequest(request));
    return;
  }

  // Never cache other API or well-known routes
  if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/.well-known/')) {
    return;
  }

  if (request.mode === 'navigate') {
    fetchEvent.respondWith(handleNavigationRequest(request));
  }
});
