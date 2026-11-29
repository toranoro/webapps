/* どこでもBASIC Service Worker - No-Cache Network-Only Strategy
   ChromeのPWAインストール要件を満たしつつ、ブラウザキャッシュを完全に無効化・削除して常に最新版を取得します。 */

function purgeAllCaches() {
  return caches.keys().then(function (keys) {
    return Promise.all(keys.map(function (k) { return caches.delete(k); }));
  });
}

self.addEventListener('install', function (event) {
  event.waitUntil(purgeAllCaches().then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (event) {
  event.waitUntil(purgeAllCaches().then(function () { return self.clients.claim(); }));
});

self.addEventListener('fetch', function (event) {
  if (event.request.method !== 'GET') return;
  event.respondWith(
    fetch(event.request.url, { cache: 'no-store' }).catch(function () {
      return fetch(event.request);
    })
  );
});
