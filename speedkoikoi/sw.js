// スピード花札（三役フィーバー） Service Worker
// 目的: PWAインストール対応を維持しつつ、キャッシュを厳格に無効化・削除する（常に最新ファイルをネットワーク取得）
'use strict';

self.addEventListener('install', () => {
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

  // Always bypass HTTP cache and never store responses in Cache Storage
  event.respondWith(
    fetch(new Request(req.url, {
      method: req.method,
      headers: req.headers,
      mode: req.mode === 'navigate' ? 'same-origin' : req.mode,
      credentials: req.credentials,
      redirect: req.redirect,
      cache: 'no-store'
    })).catch(() => {
      if (req.mode === 'navigate') {
        return new Response(
          '<!DOCTYPE html><html lang="ja"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>オフライン</title></head><body style="background:#121814;color:#f5eedb;font-family:sans-serif;display:flex;align-items:center;justify-content:center;height:100vh;margin:0;text-align:center;"><div><h1 style="color:#f7d97a;font-size:20px;">ネットワークに接続できません</h1><p style="font-size:14px;">常に最新版で動作するため、オンライン環境で再読み込みしてください。</p></div></body></html>',
          { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } }
        );
      }
      return Response.error();
    })
  );
});
