/* とらのろ・クラシックゲームセンター Service Worker
 * 目的：PWAインストール要件を満たしつつ、古いキャッシュを厳格に無効化・削除する。
 */
const SW_VERSION = "20261228-193157";

self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      try {
        const keys = await caches.keys();
        await Promise.all(keys.map((key) => caches.delete(key)));
      } catch (e) {
        // ignore
      }
      await self.clients.claim();
    })()
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;

  const url = new URL(req.url);
  // 同一オリジンは常にネットワークから no-store で最新取得
  if (url.origin === self.location.origin) {
    event.respondWith(
      fetch(req, { cache: "no-store" }).catch(() => fetch(req))
    );
  }
});
