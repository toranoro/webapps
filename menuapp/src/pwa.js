/**
 * PWA・全画面表示・キャッシュ完全削除＆更新チェックモジュール
 */

export const BUILD_VERSION = "20261228-193157";
export const APP_VERSION = "1.0.0+20261228-193157";

let deferredInstallPrompt = null;

export function isIos() {
  const ua = navigator.userAgent || "";
  return /iPad|iPhone|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
}

export function isStandalone() {
  return (
    window.matchMedia("(display-mode: fullscreen)").matches ||
    window.matchMedia("(display-mode: standalone)").matches ||
    window.navigator.standalone === true
  );
}

export function isFullscreen() {
  return Boolean(document.fullscreenElement || document.webkitFullscreenElement);
}

export async function toggleFullscreen() {
  try {
    if (!isFullscreen()) {
      const el = document.documentElement;
      if (el.requestFullscreen) {
        await el.requestFullscreen({ navigationUI: "hide" }).catch(() => el.requestFullscreen());
      } else if (el.webkitRequestFullscreen) {
        el.webkitRequestFullscreen();
      }
      return true;
    } else {
      if (document.exitFullscreen) {
        await document.exitFullscreen();
      } else if (document.webkitExitFullscreen) {
        document.webkitExitFullscreen();
      }
      return false;
    }
  } catch {
    return isFullscreen();
  }
}

export function registerServiceWorker() {
  if (!("serviceWorker" in navigator)) return;
  // file:// では Service Worker が登録できないためスキップ
  if (location.protocol !== "https:" && location.hostname !== "localhost" && location.hostname !== "127.0.0.1") {
    return;
  }
  window.addEventListener("load", async () => {
    try {
      const reg = await navigator.serviceWorker.register(`./sw.js?v=${encodeURIComponent(BUILD_VERSION)}`, {
        scope: "./",
        updateViaCache: "none",
      });
      // 常に最新の sw.js を確認
      reg.update().catch(() => {});
    } catch {
      // ignore registration error in restricted environments
    }
  });
}

export function setupInstallPrompt(onAvailabilityChange) {
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferredInstallPrompt = e;
    if (onAvailabilityChange) onAvailabilityChange(true);
  });

  window.addEventListener("appinstalled", () => {
    deferredInstallPrompt = null;
    if (onAvailabilityChange) onAvailabilityChange(false);
  });
}

export function canInstallDirectly() {
  return Boolean(deferredInstallPrompt);
}

export async function promptInstall() {
  if (!deferredInstallPrompt) return "unavailable";
  deferredInstallPrompt.prompt();
  const choice = await deferredInstallPrompt.userChoice.catch(() => ({ outcome: "dismissed" }));
  deferredInstallPrompt = null;
  return choice?.outcome || "dismissed";
}

/**
 * Cache API の全キャッシュ・Service Worker を強制削除し、タイムスタンプ付きで再読込する
 */
export async function forceRefreshNoCache() {
  try {
    if ("caches" in window) {
      const keys = await caches.keys();
      await Promise.all(keys.map((k) => caches.delete(k)));
    }
    if ("serviceWorker" in navigator) {
      const regs = await navigator.serviceWorker.getRegistrations();
      await Promise.all(regs.map((r) => r.unregister()));
    }
  } catch {
    // ignore
  }
  const url = new URL(window.location.href);
  url.searchParams.set("_refresh", String(Date.now()));
  window.location.replace(url.toString());
}

/**
 * version.json を no-store で取得し、サーバーに新しいビルドがあればコールバックを呼ぶ
 */
export async function checkForUpdate(onNewVersion) {
  if (BUILD_VERSION.startsWith("__")) return; // 開発未スタンプ状態ではスキップ
  if (location.protocol !== "https:" && location.protocol !== "http:") return;
  try {
    const res = await fetch(`./version.json?t=${Date.now()}`, {
      cache: "no-store",
      headers: { "Cache-Control": "no-cache, no-store, must-revalidate", Pragma: "no-cache" },
    });
    if (!res.ok) return;
    const data = await res.json();
    if (data && data.build && data.build !== BUILD_VERSION) {
      onNewVersion(data);
    }
  } catch {
    // offline etc.
  }
}
