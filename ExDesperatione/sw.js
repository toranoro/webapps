// sw.js - Strict no-cache / network-only Service Worker for PWA installability without stale caches
const SW_VERSION = "20261230195125";

self.addEventListener("install", (event) => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.map((key) => caches.delete(key)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  event.respondWith(
    fetch(req, { cache: "no-store" }).catch(() => fetch(req))
  );
});
