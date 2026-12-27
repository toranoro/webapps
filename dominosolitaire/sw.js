/* Domino Solitaire — Strict No-Cache Service Worker (v20261227-1)
 * Keeps PWA installability on Chrome/Android while never storing or serving cached assets.
 */
'use strict';

self.addEventListener('install', function () {
  self.skipWaiting();
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(
        keys.map(function (key) {
          return caches.delete(key);
        })
      );
    }).then(function () {
      return self.clients.claim();
    })
  );
});

self.addEventListener('fetch', function (event) {
  var req = event.request;
  if (req.method !== 'GET') return;

  var url;
  try {
    url = new URL(req.url);
  } catch (e) {
    return;
  }

  if (url.origin !== self.location.origin) return;

  event.respondWith(
    fetch(new Request(req, { cache: 'no-store' })).catch(function () {
      return fetch(req);
    })
  );
});
