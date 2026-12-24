/* Strict no-stale-cache Service Worker for PWA installability */
'use strict';

var SW_VERSION = 'noel-delivery-v1.0.1';

self.addEventListener('install', function (event) {
  self.skipWaiting();
  // Clean up any legacy caches immediately on install
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (k) {
        return caches.delete(k);
      }));
    })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (k) {
        return caches.delete(k);
      }));
    }).then(function () {
      return self.clients.claim();
    })
  );
});

self.addEventListener('message', function (event) {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

// Always fetch fresh from network with cache:'no-store' (never serve stale cache)
self.addEventListener('fetch', function (event) {
  var req = event.request;
  if (req.method !== 'GET') return;

  var url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  event.respondWith(
    fetch(req, { cache: 'no-store' }).catch(function () {
      return new Response(
        'オフラインのため最新データを取得できませんでした。通信環境をご確認のうえ再読み込みしてください。',
        { status: 503, headers: { 'Content-Type': 'text/plain; charset=UTF-8' } }
      );
    })
  );
});
