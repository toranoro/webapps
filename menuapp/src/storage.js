/**
 * localStorage 管理モジュール
 * お気に入り・起動回数・最終プレイ日時・テーマ・ミュート・ベースURL・カスタムURL・ソート・オープン方式を保存
 */
import { DEFAULT_BASE_URL } from "./games.js?v=20261228-193354";

const STORAGE_KEY = "toranoro_arcade_portal_v1";

const DEFAULT_STATE = {
  favorites: [],
  stats: {}, // { [appId]: { count: number, lastPlayed: number } }
  settings: {
    theme: "dark",          // "dark" | "light"
    muted: false,
    openInNewTab: false,
    baseUrl: DEFAULT_BASE_URL,
    urlOverrides: {},       // { [appId]: string }
    showToolsInAll: true,
    sortBy: "default",      // "default" | "popular" | "recent" | "name"
  },
};

function safeClone(obj) {
  return JSON.parse(JSON.stringify(obj));
}

export function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return safeClone(DEFAULT_STATE);
    const parsed = JSON.parse(raw);
    return {
      favorites: Array.isArray(parsed.favorites) ? parsed.favorites : [],
      stats: parsed.stats && typeof parsed.stats === "object" ? parsed.stats : {},
      settings: {
        ...safeClone(DEFAULT_STATE.settings),
        ...(parsed.settings && typeof parsed.settings === "object" ? parsed.settings : {}),
        urlOverrides:
          parsed.settings && parsed.settings.urlOverrides && typeof parsed.settings.urlOverrides === "object"
            ? { ...parsed.settings.urlOverrides }
            : {},
      },
    };
  } catch {
    return safeClone(DEFAULT_STATE);
  }
}

export function saveState(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ストレージ容量超過・プライベートモード等ではサイレントに無視
  }
}

export function toggleFavorite(state, appId) {
  const idx = state.favorites.indexOf(appId);
  let added = false;
  if (idx >= 0) {
    state.favorites.splice(idx, 1);
  } else {
    state.favorites.push(appId);
    added = true;
  }
  saveState(state);
  return added;
}

export function isFavorite(state, appId) {
  return state.favorites.includes(appId);
}

export function recordLaunch(state, appId) {
  const prev = state.stats[appId] || { count: 0, lastPlayed: 0 };
  state.stats[appId] = {
    count: (prev.count || 0) + 1,
    lastPlayed: Date.now(),
  };
  saveState(state);
  return state.stats[appId];
}

export function getAppStats(state, appId) {
  return state.stats[appId] || { count: 0, lastPlayed: 0 };
}

export function getRecentApps(state, apps, limit = 3) {
  return apps
    .map((app) => ({ app, stat: getAppStats(state, app.id) }))
    .filter((item) => item.stat.lastPlayed > 0)
    .sort((a, b) => b.stat.lastPlayed - a.stat.lastPlayed)
    .slice(0, limit);
}

export function clearStatsOnly(state) {
  state.stats = {};
  saveState(state);
}

export function resetAllStorage() {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
  return safeClone(DEFAULT_STATE);
}

export function formatRelativeTime(timestamp) {
  if (!timestamp) return "未プレイ";
  const diffSec = Math.max(0, Math.floor((Date.now() - timestamp) / 1000));
  if (diffSec < 60) return "たった今";
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}分前`;
  const diffHour = Math.floor(diffMin / 60);
  if (diffHour < 24) return `${diffHour}時間前`;
  const diffDay = Math.floor(diffHour / 24);
  if (diffDay === 1) return "昨日";
  if (diffDay < 30) return `${diffDay}日前`;
  const d = new Date(timestamp);
  return `${d.getFullYear()}/${String(d.getMonth() + 1).padStart(2, "0")}/${String(d.getDate()).padStart(2, "0")}`;
}
