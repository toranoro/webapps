/* New Year Game Pack - Strict No-Cache Service Worker
 *
 * Purpose:
 *   1. Satisfies Chrome/Android/Desktop PWA installability requirements.
 *   2. Strictly avoids caching any app assets (always fetches with cache: 'no-store').
 *   3. Purges any previously created CacheStorage buckets on activate and on demand.
 */
'use strict';

const BUILD_ID = '20261230-213109';

async function purgeAllCaches() {
  if (!self.caches) return 0;
  const keys = await caches.keys();
  await Promise.all(keys.map((key) => caches.delete(key)));
  return keys.length;
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      await purgeAllCaches();
      await self.skipWaiting();
    })()
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      await purgeAllCaches();
      await self.clients.claim();
    })()
  );
});

self.addEventListener('message', (event) => {
  const data = event.data || {};
  if (data.type === 'PURGE_CACHE') {
    event.waitUntil(
      (async () => {
        const deleted = await purgeAllCaches();
        if (event.source && event.source.postMessage) {
          event.source.postMessage({ type: 'CACHE_PURGED', deleted, buildId: BUILD_ID });
        }
      })()
    );
  } else if (data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  // Let HTML5 audio/video Range requests bypass SW fetch interception cleanly.
  if (req.headers.has('range')) return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Also pass audio files straight to the network (avoiding SW streaming overhead).
  if (url.pathname.toLowerCase().endsWith('.ogg') ||
      url.pathname.toLowerCase().endsWith('.m4a') ||
      url.pathname.toLowerCase().endsWith('.mp3')) {
    return;
  }

  // Always bypass HTTP cache and Service Worker CacheStorage.
  event.respondWith(
    fetch(req, { cache: 'no-store' }).catch(() => {
      if (req.mode === 'navigate') {
        const html = `<!DOCTYPE html>
<html lang="ja">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>接続エラー - お正月ゲーム！！</title>
  <style>
    body { margin: 0; font-family: system-ui, -apple-system, sans-serif; background: #fdf5e6; color: #1f1a17; display: grid; place-items: center; min-height: 100vh; text-align: center; padding: 24px; }
    .card { background: #fffdf7; border: 2px solid #b91c1c; border-radius: 16px; padding: 24px; max-width: 360px; box-shadow: 0 12px 32px rgba(127,29,29,0.12); }
    h1 { color: #b91c1c; font-size: 1.25rem; margin: 0 0 12px; }
    button { margin-top: 12px; padding: 10px 20px; border-radius: 999px; border: 0; background: #b91c1c; color: #fff; font-weight: 700; font-size: 1rem; cursor: pointer; }
  </style>
</head>
<body>
  <div class="card">
    <h1>通信できませんでした</h1>
    <p>このアプリは常に最新版を取得するため、キャッシュを無効にしています。通信状態を確認してから再読み込みしてください。</p>
    <button onclick="location.reload()">再読み込み</button>
  </div>
</body>
</html>`;
        return new Response(html, {
          status: 503,
          headers: {
            'Content-Type': 'text/html; charset=utf-8',
            'Cache-Control': 'no-store, no-cache, must-revalidate'
          }
        });
      }
      return Response.error();
    })
  );
});
