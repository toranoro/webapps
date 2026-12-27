/* Service Worker: Strict no-cache strategy (PWA installable without stale caches) */
const SW_VERSION = '1.1.0';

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
  if (req.method !== 'GET') return;

  // Always bypass HTTP cache and never store responses in Cache Storage.
  event.respondWith(
    fetch(req, { cache: 'no-store' }).catch((err) => {
      // Fallback without throwing opaque unhandled errors for cross-origin/offline edge cases.
      return new Response(
        '<!DOCTYPE html><html lang="ja"><meta charset="utf-8"><title>オフライン</title><body style="font-family:sans-serif;background:#0f4c35;color:#fff;padding:2rem;text-align:center"><h2>ネットワークに接続できません</h2><p>最新ファイルを取得するためオンライン状態で再読み込みしてください。</p><button onclick="location.reload()" style="padding:.7rem 1.4rem;font-size:1rem;border-radius:8px;border:none;background:#d4af37;color:#111;font-weight:bold">再読み込み</button></body></html>',
        { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } }
      );
    })
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'CLEAR_CACHES') {
    event.waitUntil(
      caches.keys().then((keys) => Promise.all(keys.map((k) => caches.delete(k))))
    );
  }
});
