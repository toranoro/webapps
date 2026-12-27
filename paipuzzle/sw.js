/* 牌パズル Service Worker（厳格ノーキャッシュ方針: 常に最新配信ファイルを取得） */
'use strict';

const SW_BUILD_ID = '20261227215213';

self.addEventListener('install', function (event) {
  self.skipWaiting();
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (key) {
        return caches.delete(key);
      }));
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

  /* 常にキャッシュを使わずネットワークから最新を取得 */
  event.respondWith(
    fetch(new Request(req.url, {
      method: 'GET',
      headers: req.headers,
      cache: 'no-store',
      credentials: 'same-origin'
    })).catch(function () {
      return fetch(req);
    })
  );
});
