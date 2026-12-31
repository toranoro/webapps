/* 厳格キャッシュ無効化・Network-only Service Worker
 * Chrome の PWA インストール要件（fetch ハンドラ存在）を満たしつつ、
 * Cache Storage には一切保存せず、起動時・更新時に既存キャッシュをすべて削除する。
 */
self.addEventListener('install', (event) => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.map((key) => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') {
    return;
  }
  event.respondWith(
    fetch(new Request(req, { cache: 'no-store' })).catch(() => fetch(req))
  );
});
