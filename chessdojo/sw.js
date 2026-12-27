/* ChessDojo Strict No-Cache Service Worker
 * Purpose: Enable Chrome PWA installation while strictly disabling/purging caches.
 */
'use strict';

function purgeAllCaches() {
  return caches.keys().then(function (keys) {
    return Promise.all(keys.map(function (key) {
      return caches.delete(key);
    }));
  });
}

self.addEventListener('install', function (event) {
  event.waitUntil(
    purgeAllCaches().then(function () {
      return self.skipWaiting();
    })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    purgeAllCaches().then(function () {
      return self.clients.claim();
    })
  );
});

self.addEventListener('fetch', function (event) {
  if (event.request.method !== 'GET') {
    return;
  }
  event.respondWith(
    fetch(event.request, { cache: 'no-store' }).catch(function () {
      return fetch(event.request);
    })
  );
});
