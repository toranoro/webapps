/**
 * とらのろ・クラシックゲームセンター — メインUIコントローラ
 */
import { APPS, FLOORS, DEFAULT_BASE_URL, resolveAppUrl, resolveIconUrl, resolveManualUrl, normalizeBaseUrl } from "./games.js?v=20261228-193157";
import {
  loadState,
  saveState,
  toggleFavorite,
  isFavorite,
  recordLaunch,
  getAppStats,
  getRecentApps,
  clearStatsOnly,
  resetAllStorage,
  formatRelativeTime,
} from "./storage.js?v=20261228-193157";
import { arcadeAudio } from "./audio.js?v=20261228-193157";
import { getGameSvg, UI_ICONS } from "./icons.js?v=20261228-193157";
import {
  APP_VERSION,
  isIos,
  isFullscreen,
  toggleFullscreen,
  registerServiceWorker,
  setupInstallPrompt,
  canInstallDirectly,
  promptInstall,
  forceRefreshNoCache,
  checkForUpdate,
} from "./pwa.js?v=20261228-193157";

const state = loadState();
arcadeAudio.setMuted(state.settings.muted);

let activeFloor = "all";
let searchQuery = "";
let gachaTimer = null;
let gachaCandidate = null;
let toastTimer = null;

// ===== DOM参照 =====
const el = {
  brandSummary: document.getElementById("brand-summary"),
  btnInstall: document.getElementById("btn-install"),
  btnRandomHeader: document.getElementById("btn-random-header"),
  iconGacha: document.getElementById("icon-gacha"),
  btnSound: document.getElementById("btn-sound"),
  btnTheme: document.getElementById("btn-theme"),
  btnFullscreen: document.getElementById("btn-fullscreen"),
  btnSettings: document.getElementById("btn-settings"),
  btnInfo: document.getElementById("btn-info"),

  updateBanner: document.getElementById("update-banner"),
  btnUpdateReload: document.getElementById("btn-update-reload"),

  recentSection: document.getElementById("recent-section"),
  recentList: document.getElementById("recent-list"),

  iconSearch: document.getElementById("icon-search"),
  searchInput: document.getElementById("search-input"),
  btnSearchClear: document.getElementById("btn-search-clear"),
  sortSelect: document.getElementById("sort-select"),
  floorTabs: document.getElementById("floor-tabs"),

  catalogCount: document.getElementById("catalog-count"),
  floorDesc: document.getElementById("floor-desc"),
  cardsGrid: document.getElementById("cards-grid"),
  emptyState: document.getElementById("empty-state"),
  btnResetFilter: document.getElementById("btn-reset-filter"),

  btnFooterCache: document.getElementById("btn-footer-cache"),
  btnFooterInfo: document.getElementById("btn-footer-info"),

  // Gacha modal
  modalGacha: document.getElementById("modal-gacha"),
  gachaStatus: document.getElementById("gacha-status"),
  gachaDisplay: document.getElementById("gacha-display"),
  btnGachaRetry: document.getElementById("btn-gacha-retry"),
  btnGachaPlay: document.getElementById("btn-gacha-play"),

  // Settings modal
  modalSettings: document.getElementById("modal-settings"),
  btnSettingsInstall: document.getElementById("btn-settings-install"),
  btnSettingsFullscreen: document.getElementById("btn-settings-fullscreen"),
  installFeedback: document.getElementById("install-feedback"),
  optNewTab: document.getElementById("opt-new-tab"),
  optShowTools: document.getElementById("opt-show-tools"),
  optBaseUrl: document.getElementById("opt-base-url"),
  urlOverrideList: document.getElementById("url-override-list"),
  btnForceRefresh: document.getElementById("btn-force-refresh"),
  btnClearStats: document.getElementById("btn-clear-stats"),
  btnResetAll: document.getElementById("btn-reset-all"),
  btnSaveSettings: document.getElementById("btn-save-settings"),

  // Info modal
  modalInfo: document.getElementById("modal-info"),
  infoVersion: document.getElementById("info-version"),

  toast: document.getElementById("toast"),
};

// ===== 初期化 =====
function init() {
  installGestureGuards();
  applyTheme();
  injectStaticIcons();
  updateBrandSummary();
  el.sortSelect.value = state.settings.sortBy || "default";
  if (el.infoVersion) {
    el.infoVersion.textContent = APP_VERSION.startsWith("__") ? "Version 1.0.0 (dev)" : `Version ${APP_VERSION}`;
  }

  renderAll();
  bindEvents();

  registerServiceWorker();
  setupInstallPrompt((available) => {
    el.btnInstall.classList.toggle("is-hidden", !available);
  });
  checkForUpdate(() => {
    el.updateBanner.classList.remove("is-hidden");
  });
}

function updateBrandSummary() {
  const gamesCount = APPS.filter((a) => a.isGame).length;
  const toolsCount = APPS.filter((a) => !a.isGame).length;
  el.brandSummary.textContent = `${gamesCount} GAMES & ${toolsCount} TOOLS`;
}

function injectStaticIcons() {
  el.iconGacha.innerHTML = UI_ICONS.dice;
  el.iconSearch.innerHTML = UI_ICONS.search;
  el.btnInstall.innerHTML = UI_ICONS.install;
  el.btnSettings.innerHTML = UI_ICONS.settings;
  el.btnInfo.innerHTML = UI_ICONS.info;
  document.querySelectorAll(".modal-close").forEach((btn) => {
    btn.innerHTML = UI_ICONS.close;
  });
  updateSoundIcon();
  updateThemeIcon();
  updateFullscreenIcon();
}

function applyTheme() {
  const theme = state.settings.theme === "light" ? "light" : "dark";
  document.documentElement.setAttribute("data-theme", theme);
  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) {
    metaTheme.setAttribute("content", theme === "light" ? "#eef2f9" : "#0e1630");
  }
}

function updateSoundIcon() {
  el.btnSound.innerHTML = state.settings.muted ? UI_ICONS.soundOff : UI_ICONS.soundOn;
  el.btnSound.title = state.settings.muted ? "効果音 OFF（タップでON）" : "効果音 ON（タップでOFF）";
}

function updateThemeIcon() {
  el.btnTheme.innerHTML = state.settings.theme === "light" ? UI_ICONS.moon : UI_ICONS.sun;
  el.btnTheme.title = state.settings.theme === "light" ? "ダークモードへ切替" : "ライトモードへ切替";
}

function updateFullscreenIcon() {
  const fs = isFullscreen();
  el.btnFullscreen.innerHTML = fs ? UI_ICONS.exitFullscreen : UI_ICONS.fullscreen;
  el.btnFullscreen.title = fs ? "全画面を終了" : "全画面表示にする";
}

// ===== 誤操作ガード（ピンチ・ダブルタップ・ズーム防止） =====
function installGestureGuards() {
  // iOS Safari ピンチズーム防止
  ["gesturestart", "gesturechange", "gestureend"].forEach((evt) => {
    document.addEventListener(
      evt,
      (e) => {
        e.preventDefault();
      },
      { passive: false }
    );
  });

  // マルチタッチ（2本指以上のピンチ）防止
  document.addEventListener(
    "touchmove",
    (e) => {
      if (e.touches && e.touches.length > 1) {
        e.preventDefault();
      }
    },
    { passive: false }
  );

  // PCトラックパッド / Ctrl+ホイール ズーム防止
  document.addEventListener(
    "wheel",
    (e) => {
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
      }
    },
    { passive: false }
  );

  // ダブルタップ / ダブルクリックズーム防止（入力欄・ボタン・リンク以外）
  let lastTouchEnd = 0;
  document.addEventListener(
    "touchend",
    (e) => {
      const target = e.target;
      if (target && target.closest("input, textarea, select, button, a, label, summary")) return;
      const now = Date.now();
      if (now - lastTouchEnd <= 300) {
        e.preventDefault();
      }
      lastTouchEnd = now;
    },
    { passive: false }
  );

  // 画像・リンク長押しメニュー抑止（入力欄は除外）
  document.addEventListener("contextmenu", (e) => {
    if (e.target && e.target.closest("input, textarea, pre, code")) return;
    e.preventDefault();
  });

  // ドラッグゴースト防止
  document.addEventListener("dragstart", (e) => {
    if (e.target && e.target.tagName === "IMG") {
      e.preventDefault();
    }
  });
}

// ===== フィルタ・ソート =====
function getFloorCount(floorId) {
  if (floorId === "all") {
    return state.settings.showToolsInAll ? APPS.length : APPS.filter((a) => a.isGame).length;
  }
  if (floorId === "favorites") {
    return APPS.filter((a) => isFavorite(state, a.id)).length;
  }
  return APPS.filter((a) => a.floor === floorId).length;
}

function getFilteredApps() {
  const q = searchQuery.trim().toLowerCase();
  let list = APPS.filter((app) => {
    if (activeFloor === "favorites" && !isFavorite(state, app.id)) return false;
    if (activeFloor === "all" && !state.settings.showToolsInAll && !app.isGame) return false;
    if (activeFloor !== "all" && activeFloor !== "favorites" && app.floor !== activeFloor) return false;

    if (q) {
      const haystack = [app.title, app.subtitle, app.desc, app.badge, app.folder, ...(app.keywords || [])]
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    }
    return true;
  });

  const sortBy = state.settings.sortBy || "default";
  if (sortBy === "popular") {
    list = [...list].sort((a, b) => getAppStats(state, b.id).count - getAppStats(state, a.id).count);
  } else if (sortBy === "recent") {
    list = [...list].sort((a, b) => getAppStats(state, b.id).lastPlayed - getAppStats(state, a.id).lastPlayed);
  } else if (sortBy === "name") {
    list = [...list].sort((a, b) => a.title.localeCompare(b.title, "ja"));
  }
  return list;
}

// ===== 描画 =====
function renderAll() {
  renderRecent();
  renderTabs();
  renderCards();
}

function buildAppIconElement(app, className) {
  const wrap = document.createElement("div");
  wrap.className = className;
  wrap.style.setProperty("--card-accent", app.accent);

  const iconUrl = resolveIconUrl(app, state.settings);
  if (iconUrl) {
    const img = document.createElement("img");
    img.src = iconUrl;
    img.alt = "";
    img.loading = "lazy";
    img.decoding = "async";
    img.addEventListener("error", () => {
      wrap.innerHTML = getGameSvg(app.svgIcon);
    });
    wrap.appendChild(img);
  } else {
    wrap.innerHTML = getGameSvg(app.svgIcon);
  }
  return wrap;
}

function renderRecent() {
  const recents = getRecentApps(state, APPS, 3);
  if (recents.length === 0) {
    el.recentSection.classList.add("is-hidden");
    return;
  }
  el.recentSection.classList.remove("is-hidden");
  el.recentList.innerHTML = "";

  recents.forEach(({ app, stat }) => {
    const a = document.createElement("a");
    a.className = "recent-chip";
    a.style.setProperty("--card-accent", app.accent);
    a.href = resolveAppUrl(app, state.settings);
    if (state.settings.openInNewTab) {
      a.target = "_blank";
      a.rel = "noopener";
    }
    a.addEventListener("click", () => handleLaunch(app));

    const thumb = buildAppIconElement(app, "recent-thumb");
    const meta = document.createElement("div");
    meta.className = "recent-meta";
    meta.innerHTML = `<div class="recent-name"></div><div class="recent-time"></div>`;
    meta.querySelector(".recent-name").textContent = app.title;
    meta.querySelector(".recent-time").textContent = `${formatRelativeTime(stat.lastPlayed)} ・ ${stat.count}回`;

    a.append(thumb, meta);
    el.recentList.appendChild(a);
  });
}

function renderTabs() {
  el.floorTabs.innerHTML = "";
  FLOORS.forEach((floor) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `floor-tab${activeFloor === floor.id ? " is-active" : ""}`;
    btn.setAttribute("aria-pressed", String(activeFloor === floor.id));
    const count = getFloorCount(floor.id);
    btn.innerHTML = `<span>${floor.emoji}</span><span>${floor.shortLabel}</span><span class="tab-count">${count}</span>`;
    btn.addEventListener("click", () => {
      if (activeFloor === floor.id) return;
      arcadeAudio.tab();
      activeFloor = floor.id;
      renderTabs();
      renderCards();
    });
    el.floorTabs.appendChild(btn);
  });
}

function renderCards() {
  const list = getFilteredApps();
  const floorInfo = FLOORS.find((f) => f.id === activeFloor) || FLOORS[0];
  el.catalogCount.textContent = `${floorInfo.label}：${list.length}件`;
  el.floorDesc.textContent = searchQuery.trim() ? `検索ワード「${searchQuery.trim()}」で絞り込み中` : floorInfo.desc;

  el.cardsGrid.innerHTML = "";
  if (list.length === 0) {
    el.emptyState.classList.remove("is-hidden");
    return;
  }
  el.emptyState.classList.add("is-hidden");

  list.forEach((app) => {
    const stat = getAppStats(state, app.id);
    const fav = isFavorite(state, app.id);
    const appUrl = resolveAppUrl(app, state.settings);
    const manualUrl = resolveManualUrl(app, state.settings);

    const card = document.createElement("article");
    card.className = "game-card";
    card.dataset.appId = app.id;
    card.style.setProperty("--card-accent", app.accent);

    // Top row: icon + title/badge + favorite button
    const top = document.createElement("div");
    top.className = "card-top";
    const iconEl = buildAppIconElement(app, "card-icon");

    const head = document.createElement("div");
    head.className = "card-head";
    const badges = document.createElement("div");
    badges.className = "card-badges";

    const badgeMain = document.createElement("span");
    badgeMain.className = `badge${app.isGame ? "" : " badge--tool"}`;
    badgeMain.textContent = app.badge;
    badges.appendChild(badgeMain);

    const title = document.createElement("h3");
    title.className = "card-title";
    title.textContent = app.title;

    const subtitle = document.createElement("p");
    subtitle.className = "card-subtitle";
    subtitle.textContent = app.subtitle;

    head.append(badges, title, subtitle);

    const favBtn = document.createElement("button");
    favBtn.type = "button";
    favBtn.className = `fav-btn${fav ? " is-fav" : ""}`;
    favBtn.title = fav ? "お気に入りから外す" : "お気に入りに登録";
    favBtn.setAttribute("aria-label", fav ? `${app.title}をお気に入りから外す` : `${app.title}をお気に入りに追加`);
    favBtn.setAttribute("aria-pressed", String(fav));
    favBtn.textContent = fav ? "★" : "☆";
    favBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      const added = toggleFavorite(state, app.id);
      arcadeAudio.favorite(added);
      showToast(added ? `★「${app.title}」をお気に入りに登録しました` : `「${app.title}」のお気に入りを解除しました`);
      renderTabs();
      renderCards();
    });

    top.append(iconEl, head, favBtn);

    // Description
    const desc = document.createElement("p");
    desc.className = "card-desc";
    desc.textContent = app.desc;

    // Footer: stats + actions
    const footer = document.createElement("div");
    footer.className = "card-footer";

    const statsRow = document.createElement("div");
    statsRow.className = "card-stats";
    const countSpan = document.createElement("span");
    countSpan.textContent = stat.count > 0 ? `起動 ${stat.count}回` : "まだ未プレイ";
    const timeSpan = document.createElement("span");
    timeSpan.textContent = stat.lastPlayed > 0 ? formatRelativeTime(stat.lastPlayed) : app.isGame ? "ゲーム" : "ツール";
    statsRow.append(countSpan, timeSpan);

    const actions = document.createElement("div");
    actions.className = "card-actions";

    const playLink = document.createElement("a");
    playLink.className = "play-btn";
    playLink.href = appUrl;
    if (state.settings.openInNewTab) {
      playLink.target = "_blank";
      playLink.rel = "noopener";
    }
    playLink.innerHTML = `${UI_ICONS.play}<span>${app.isGame ? "あそぶ" : "ひらく"}</span>`;
    playLink.addEventListener("click", () => handleLaunch(app));
    actions.appendChild(playLink);

    if (manualUrl) {
      const mLink = document.createElement("a");
      mLink.className = "manual-btn";
      mLink.href = manualUrl;
      mLink.target = "_blank";
      mLink.rel = "noopener";
      mLink.title = `${app.title} のマニュアルを開く`;
      mLink.setAttribute("aria-label", `${app.title} のマニュアル`);
      mLink.innerHTML = UI_ICONS.book;
      mLink.addEventListener("click", () => arcadeAudio.click());
      actions.appendChild(mLink);
    }

    footer.append(statsRow, actions);
    card.append(top, desc, footer);
    el.cardsGrid.appendChild(card);
  });
}

function handleLaunch(app) {
  arcadeAudio.launch();
  recordLaunch(state, app.id);
  // 新しいタブ起動やbfcache戻りに備えて即UIも更新
  setTimeout(() => {
    renderRecent();
    renderCards();
  }, 50);
}

// ===== 今日の1本（ガチャルーレット） =====
function startGacha() {
  const pool = getFilteredApps().filter((a) => a.isGame);
  const finalPool = pool.length > 0 ? pool : APPS.filter((a) => a.isGame);
  if (finalPool.length === 0) return;

  if (gachaTimer) clearInterval(gachaTimer);
  openModal(el.modalGacha);
  el.gachaStatus.textContent = "🎰 今日の1本を抽選中…";
  el.btnGachaPlay.disabled = true;
  el.btnGachaRetry.disabled = true;

  let ticks = 0;
  const maxTicks = 14;

  const showCandidate = (app, isFinal) => {
    gachaCandidate = app;
    el.gachaDisplay.style.setProperty("--card-accent", app.accent);
    el.gachaDisplay.innerHTML = "";
    const icon = buildAppIconElement(app, "gacha-icon");
    const name = document.createElement("div");
    name.className = "gacha-name";
    name.textContent = app.title;
    const badge = document.createElement("span");
    badge.className = "badge";
    badge.style.setProperty("--card-accent", app.accent);
    badge.textContent = app.badge;
    const desc = document.createElement("div");
    desc.className = "gacha-desc";
    desc.textContent = app.desc;
    el.gachaDisplay.append(icon, badge, name, desc);

    // 背後の一覧カードも軽くハイライト
    document.querySelectorAll(".game-card.is-picked").forEach((c) => c.classList.remove("is-picked"));
    const targetCard = document.querySelector(`.game-card[data-app-id="${app.id}"]`);
    if (targetCard && isFinal) {
      targetCard.classList.add("is-picked");
    }
  };

  const step = () => {
    ticks += 1;
    const pick = finalPool[Math.floor(Math.random() * finalPool.length)];
    const isFinal = ticks >= maxTicks;
    showCandidate(pick, isFinal);

    if (isFinal) {
      arcadeAudio.fanfare();
      el.gachaStatus.textContent = "✨ 今日の1本はこれに決定！";
      el.btnGachaPlay.disabled = false;
      el.btnGachaRetry.disabled = false;
      gachaTimer = null;
    } else {
      arcadeAudio.tick(420 + ticks * 26);
      const nextDelay = 55 + ticks * 16;
      gachaTimer = setTimeout(step, nextDelay);
    }
  };
  step();
}

// ===== モーダル開閉 =====
function openModal(modal) {
  modal.classList.remove("is-hidden");
}

function closeModal(modal) {
  modal.classList.add("is-hidden");
  if (modal === el.modalGacha) {
    if (gachaTimer) {
      clearTimeout(gachaTimer);
      gachaTimer = null;
    }
    document.querySelectorAll(".game-card.is-picked").forEach((c) => c.classList.remove("is-picked"));
  }
}

// ===== 設定モーダル =====
function openSettings() {
  arcadeAudio.click();
  el.optNewTab.checked = Boolean(state.settings.openInNewTab);
  el.optShowTools.checked = state.settings.showToolsInAll !== false;
  el.optBaseUrl.value = state.settings.baseUrl ?? DEFAULT_BASE_URL;
  el.installFeedback.textContent = "";

  // 個別URL上書き入力欄生成
  el.urlOverrideList.innerHTML = "";
  APPS.forEach((app) => {
    const row = document.createElement("div");
    row.className = "override-item";
    const lbl = document.createElement("label");
    lbl.htmlFor = `override-${app.id}`;
    lbl.textContent = `${app.title}（${app.folder}）`;
    const inp = document.createElement("input");
    inp.type = "text";
    inp.id = `override-${app.id}`;
    inp.dataset.appId = app.id;
    inp.placeholder = `${normalizeBaseUrl(state.settings.baseUrl)}${app.folder}/index.html`;
    inp.value = state.settings.urlOverrides?.[app.id] || "";
    inp.spellcheck = false;
    inp.autocomplete = "off";
    row.append(lbl, inp);
    el.urlOverrideList.appendChild(row);
  });

  openModal(el.modalSettings);
}

function saveSettingsFromModal() {
  arcadeAudio.click();
  state.settings.openInNewTab = el.optNewTab.checked;
  state.settings.showToolsInAll = el.optShowTools.checked;
  state.settings.baseUrl = normalizeBaseUrl(el.optBaseUrl.value || DEFAULT_BASE_URL);

  const overrides = {};
  el.urlOverrideList.querySelectorAll("input[data-app-id]").forEach((inp) => {
    const val = inp.value.trim();
    if (val) overrides[inp.dataset.appId] = val;
  });
  state.settings.urlOverrides = overrides;

  saveState(state);
  closeModal(el.modalSettings);
  renderAll();
  showToast("設定を保存しました");
}

// ===== インストール操作 =====
async function handleInstallClick(feedbackEl) {
  arcadeAudio.click();
  if (canInstallDirectly()) {
    const outcome = await promptInstall();
    const msg = outcome === "accepted" ? "アプリをインストールしました！" : "インストールをキャンセルしました。";
    showToast(msg);
    if (feedbackEl) feedbackEl.textContent = msg;
    el.btnInstall.classList.add("is-hidden");
    return;
  }
  const msg = isIos()
    ? "Safariの共有ボタン（□↑）→「ホーム画面に追加」を選ぶと全画面アプリとして起動できます。"
    : "ブラウザのメニュー（⋮）→「アプリをインストール」または「ホーム画面に追加」をご利用ください。";
  showToast(msg, 4200);
  if (feedbackEl) feedbackEl.textContent = msg;
}

// ===== トースト =====
function showToast(message, duration = 2400) {
  el.toast.textContent = message;
  el.toast.classList.remove("is-hidden");
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    el.toast.classList.add("is-hidden");
  }, duration);
}

// ===== イベント登録 =====
function bindEvents() {
  el.btnInstall.addEventListener("click", () => handleInstallClick(null));
  el.btnSettingsInstall.addEventListener("click", () => handleInstallClick(el.installFeedback));

  el.btnRandomHeader.addEventListener("click", startGacha);
  el.btnGachaRetry.addEventListener("click", startGacha);
  el.btnGachaPlay.addEventListener("click", () => {
    if (!gachaCandidate) return;
    handleLaunch(gachaCandidate);
    const url = resolveAppUrl(gachaCandidate, state.settings);
    closeModal(el.modalGacha);
    if (state.settings.openInNewTab) {
      window.open(url, "_blank", "noopener");
    } else {
      window.location.href = url;
    }
  });

  el.btnSound.addEventListener("click", () => {
    state.settings.muted = !state.settings.muted;
    arcadeAudio.setMuted(state.settings.muted);
    saveState(state);
    updateSoundIcon();
    if (!state.settings.muted) arcadeAudio.click();
    showToast(state.settings.muted ? "効果音 OFF" : "効果音 ON");
  });

  el.btnTheme.addEventListener("click", () => {
    arcadeAudio.click();
    state.settings.theme = state.settings.theme === "light" ? "dark" : "light";
    saveState(state);
    applyTheme();
    updateThemeIcon();
  });

  const onFsToggle = async () => {
    arcadeAudio.click();
    const entered = await toggleFullscreen();
    updateFullscreenIcon();
    if (!entered && isIos()) {
      showToast("iOS Safariでは「共有 → ホーム画面に追加」で全画面表示できます", 3800);
    }
  };
  el.btnFullscreen.addEventListener("click", onFsToggle);
  el.btnSettingsFullscreen.addEventListener("click", onFsToggle);
  document.addEventListener("fullscreenchange", updateFullscreenIcon);
  document.addEventListener("webkitfullscreenchange", updateFullscreenIcon);

  el.btnSettings.addEventListener("click", openSettings);
  el.btnSaveSettings.addEventListener("click", saveSettingsFromModal);

  const openInfo = () => {
    arcadeAudio.click();
    openModal(el.modalInfo);
  };
  el.btnInfo.addEventListener("click", openInfo);
  el.btnFooterInfo.addEventListener("click", openInfo);

  // モーダル閉じる
  document.querySelectorAll("[data-close]").forEach((btn) => {
    btn.addEventListener("click", () => {
      arcadeAudio.click();
      const target = document.getElementById(btn.dataset.close);
      if (target) closeModal(target);
    });
  });

  document.querySelectorAll(".modal-backdrop").forEach((backdrop) => {
    backdrop.addEventListener("click", (e) => {
      if (e.target === backdrop) {
        arcadeAudio.click();
        closeModal(backdrop);
      }
    });
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      document.querySelectorAll(".modal-backdrop:not(.is-hidden)").forEach((m) => closeModal(m));
    }
  });

  // 検索・ソート
  el.searchInput.addEventListener("input", () => {
    searchQuery = el.searchInput.value;
    el.btnSearchClear.classList.toggle("is-hidden", !searchQuery);
    renderCards();
  });

  el.btnSearchClear.addEventListener("click", () => {
    arcadeAudio.click();
    searchQuery = "";
    el.searchInput.value = "";
    el.btnSearchClear.classList.add("is-hidden");
    renderCards();
    el.searchInput.focus();
  });

  el.sortSelect.addEventListener("change", () => {
    arcadeAudio.tab();
    state.settings.sortBy = el.sortSelect.value;
    saveState(state);
    renderCards();
  });

  el.btnResetFilter.addEventListener("click", () => {
    arcadeAudio.click();
    activeFloor = "all";
    searchQuery = "";
    el.searchInput.value = "";
    el.btnSearchClear.classList.add("is-hidden");
    renderTabs();
    renderCards();
  });

  // キャッシュ更新・履歴削除・全初期化
  const onRefreshCache = () => {
    arcadeAudio.click();
    showToast("キャッシュを削除して最新版を読み込みます…");
    setTimeout(() => forceRefreshNoCache(), 250);
  };
  el.btnForceRefresh.addEventListener("click", onRefreshCache);
  el.btnFooterCache.addEventListener("click", onRefreshCache);
  el.btnUpdateReload.addEventListener("click", onRefreshCache);

  el.btnClearStats.addEventListener("click", () => {
    arcadeAudio.click();
    if (!confirm("プレイ履歴（起動回数・最終プレイ日時）をクリアしますか？\n※お気に入りは保持されます。")) return;
    clearStatsOnly(state);
    renderAll();
    showToast("プレイ履歴をクリアしました");
  });

  el.btnResetAll.addEventListener("click", () => {
    arcadeAudio.click();
    if (!confirm("お気に入り・履歴・URL設定をすべて初期化しますか？")) return;
    const fresh = resetAllStorage();
    Object.assign(state, fresh);
    arcadeAudio.setMuted(state.settings.muted);
    applyTheme();
    updateSoundIcon();
    updateThemeIcon();
    el.sortSelect.value = state.settings.sortBy;
    closeModal(el.modalSettings);
    renderAll();
    showToast("すべての設定を初期化しました");
  });
}

init();
