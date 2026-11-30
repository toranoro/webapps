/**
 * QuakePlot Service Worker (PWA対応)
 */

const CACHE_NAME = 'quakeplot-v4';
const STATIC_ASSETS = [
  './',
  './index.html',
  './style.css',
  './app.js',
  './manifest.json',
  './icons/icon-192.png',
  './icons/icon-512.png'
];

// インストール時に静的アセットをキャッシュ
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(STATIC_ASSETS);
    })
  );
  self.skipWaiting();
});

// 古いキャッシュの削除
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.map((key) => {
          if (key !== CACHE_NAME) {
            return caches.delete(key);
          }
        })
      );
    })
  );
  self.clients.claim();
});

// fetchイベントの処理 (APIや地図タイルは常にネットワーク優先)
self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);

  // 外部API、WebSocket、地図タイルはServiceWorkerを介さずネットワーク直接
  if (
    url.hostname.includes('p2pquake.net') ||
    url.hostname.includes('cyberjapandata.gsi.go.jp') ||
    url.hostname.includes('openstreetmap.org') ||
    url.hostname.includes('unpkg.com') ||
    url.hostname.includes('fonts.googleapis.com') ||
    url.hostname.includes('fonts.gstatic.com')
  ) {
    return;
  }

  // 静的アセット: ネットワーク優先、失敗時にキャッシュから返却
  event.respondWith(
    fetch(event.request)
      .then((response) => {
        if (response && response.status === 200) {
          const responseToCache = response.clone();
          caches.open(CACHE_NAME).then((cache) => {
            cache.put(event.request, responseToCache);
          });
        }
        return response;
      })
      .catch(() => {
        return caches.match(event.request);
      })
  );
});
