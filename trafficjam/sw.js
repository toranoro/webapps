/* Traffic Jam Service Worker - Strictly disables caching and purges CacheStorage */
const SW_BUILD = '20261227-203755';

self.addEventListener('install', (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    try {
      const keys = await caches.keys();
      await Promise.all(keys.map((key) => caches.delete(key)));
    } catch (_err) {
      // Ignore storage access errors
    }
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  try {
    const reqUrl = new URL(req.url);
    if (reqUrl.origin !== self.location.origin) return;
  } catch (_err) {
    return;
  }

  event.respondWith(
    fetch(new Request(req, { cache: 'no-store' })).catch(() => fetch(req))
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'GET_SW_BUILD') {
    if (event.source && typeof event.source.postMessage === 'function') {
      event.source.postMessage({ type: 'SW_BUILD', buildId: SW_BUILD });
    }
  }
});
