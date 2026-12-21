// kukutsumu Service Worker
// Strict no-cache strategy: always fetch fresh resources from network and purge any legacy caches.
// Registers a fetch handler to satisfy PWA installability criteria in Chrome/Android.

const SW_VERSION = 'kukutsumu-nocache-0.2.0-20261221';

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.map((k) => caches.delete(k))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  // Always bypass HTTP cache and Service Worker cache
  event.respondWith(
    fetch(new Request(req, { cache: 'no-store' })).catch(() => fetch(req))
  );
});
