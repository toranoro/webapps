/* 上海・四川省 統合麻雀牌パズル メインコントローラ */
(function (global) {
  'use strict';

  var PaiPuzzle = global.PaiPuzzle = global.PaiPuzzle || {};
  var Tiles = PaiPuzzle.Tiles;
  var AudioFX = PaiPuzzle.Audio;
  var ShanghaiLayouts = PaiPuzzle.ShanghaiLayouts;
  var Shanghai = PaiPuzzle.Shanghai;
  var Shisensho = PaiPuzzle.Shisensho;

  var STORAGE_THEME = 'paipuzzle_theme';
  var STORAGE_BEST = 'paipuzzle_best_v1';
  var STORAGE_BUILD = 'paipuzzle_build_id';
  var STORAGE_MODE = 'paipuzzle_last_mode';
  var STORAGE_LAYOUT = 'paipuzzle_last_layout';
  var SESSION_RELOADED = 'paipuzzle_cache_reloaded_for';

  var MAX_SHUFFLES = 3;
  var COMBO_WINDOW_MS = 6000;
  var SHISENSHO_PATH_MS = 220;
  var MIN_ZOOM = 0.6;
  var MAX_ZOOM = 2.6;

  var state = {
    mode: 'shanghai',
    layoutId: 'turtle',
    theme: 'classic',
    galleryCategory: 'all',
    onTitle: true,
    hasEnteredGame: false,
    titleSsLayout: 'compact',
    /* 盤面ズーム・パン */
    zoom: 1.0,
    panX: 0,
    panY: 0,
    suppressClickUntil: 0,
    /* 上海状態 */
    shTiles: [],
    /* 四川省状態 */
    ssRows: 0,
    ssCols: 0,
    ssGrid: [],
    ssTransposed: false,
    /* 共通状態 */
    selectedId: null,
    hintIds: [],
    history: [],
    shufflesLeft: MAX_SHUFFLES,
    shufflesUsed: 0,
    undosUsed: 0,
    score: 0,
    combo: 0,
    lastMatchAt: 0,
    elapsedSec: 0,
    timerId: null,
    timerStarted: false,
    busy: false,
    cleared: false,
    /* DOM・キャッシュ */
    tileEls: Object.create(null),
    lastPairs: [],
    toastTimer: null,
    deferredInstallPrompt: null,
    /* 四川省描画ジオメトリ */
    ssGeom: null
  };

  var dom = {};

  function $(id) { return document.getElementById(id); }

  function bindDom() {
    dom.root = document.documentElement;
    dom.tabShanghai = $('tab-shanghai');
    dom.tabShisensho = $('tab-shisensho');
    dom.btnStagePicker = $('btn-stage-picker');
    dom.stagePickerLabel = $('stage-picker-label');
    dom.layoutSelect = $('layout-select');
    dom.statRemaining = $('stat-remaining');
    dom.statPairs = $('stat-pairs');
    dom.statTimer = $('stat-timer');
    dom.statScore = $('stat-score');
    dom.statCombo = $('stat-combo');
    dom.btnHome = $('btn-home');
    dom.btnTheme = $('btn-theme');
    dom.btnMute = $('btn-mute');
    dom.btnFullscreen = $('btn-fullscreen');
    dom.btnInstall = $('btn-install');
    dom.titleScreen = $('title-screen');
    dom.titleBgTiles = $('title-bg-tiles');
    dom.titleEmblem = $('title-emblem');
    dom.titleClearProgress = $('title-clear-progress');
    dom.btnTitleResume = $('btn-title-resume');
    dom.titleResumeLabel = $('title-resume-label');
    dom.btnTitleShanghai = $('btn-title-shanghai');
    dom.btnTitleStages = $('btn-title-stages');
    dom.btnTitleShisensho = $('btn-title-shisensho');
    dom.btnTitleTheme = $('btn-title-theme');
    dom.btnTitleMute = $('btn-title-mute');
    dom.btnTitleFullscreen = $('btn-title-fullscreen');
    dom.btnTitleInstall = $('btn-title-install');
    dom.btnTitleInfo = $('btn-title-info');
    dom.titleSizePills = document.querySelectorAll('.title-size-pill');
    dom.boardStage = $('board-stage');
    dom.boardContainer = $('board-container');
    dom.tilesLayer = $('tiles-layer');
    dom.pathOverlay = $('path-overlay');
    dom.btnZoomOut = $('btn-zoom-out');
    dom.btnZoomReset = $('btn-zoom-reset');
    dom.btnZoomIn = $('btn-zoom-in');
    dom.deadlockBanner = $('deadlock-banner');
    dom.deadlockText = $('deadlock-text');
    dom.btnDeadlockShuffle = $('btn-deadlock-shuffle');
    dom.toast = $('toast');
    dom.transposeBadge = $('transpose-badge');
    dom.btnUndo = $('btn-undo');
    dom.btnHint = $('btn-hint');
    dom.btnShuffle = $('btn-shuffle');
    dom.shuffleCount = $('shuffle-count');
    dom.btnNew = $('btn-new');
    dom.bestRecord = $('best-record');
    dom.btnInfo = $('btn-info');
    dom.modalStages = $('modal-stages');
    dom.stageProgressBadge = $('stage-progress-badge');
    dom.btnStageRandom = $('btn-stage-random');
    dom.stageCategories = $('stage-categories');
    dom.stageGrid = $('stage-grid');
    dom.modalClear = $('modal-clear');
    dom.clearSubtitle = $('clear-subtitle');
    dom.clearRecordBadge = $('clear-record-badge');
    dom.clearTime = $('clear-time');
    dom.clearScore = $('clear-score');
    dom.clearShuffles = $('clear-shuffles');
    dom.clearUndos = $('clear-undos');
    dom.btnClearNext = $('btn-clear-next');
    dom.btnClearAgain = $('btn-clear-again');
    dom.btnClearSwitch = $('btn-clear-switch');
    dom.modalInfo = $('modal-info');
    dom.infoVersion = $('info-version');
    dom.infoBuild = $('info-build');
    dom.btnClearCache = $('btn-clear-cache');
    dom.modalIosFs = $('modal-ios-fs');
  }

  /* ---------- 保存データ ---------- */
  function readStorage(key, fallback) {
    try {
      var v = global.localStorage.getItem(key);
      return v === null ? fallback : v;
    } catch (e) {
      return fallback;
    }
  }

  function writeStorage(key, value) {
    try { global.localStorage.setItem(key, String(value)); } catch (e) {}
  }

  function loadBestRecords() {
    try {
      var raw = readStorage(STORAGE_BEST, '{}');
      return JSON.parse(raw) || {};
    } catch (e) {
      return {};
    }
  }

  function saveBestRecord(key, timeSec, score) {
    var all = loadBestRecords();
    var prev = all[key];
    var isNew = false;
    if (!prev) {
      all[key] = { timeSec: timeSec, score: score };
      isNew = true;
    } else {
      if (score > prev.score || (score === prev.score && timeSec < prev.timeSec)) {
        isNew = true;
      }
      all[key] = {
        timeSec: Math.min(prev.timeSec, timeSec),
        score: Math.max(prev.score, score)
      };
    }
    writeStorage(STORAGE_BEST, JSON.stringify(all));
    return isNew;
  }

  function formatTime(sec) {
    var s = Math.max(0, Math.floor(sec));
    var m = Math.floor(s / 60);
    var r = s % 60;
    return (m < 10 ? '0' : '') + m + ':' + (r < 10 ? '0' : '') + r;
  }

  function pad3(n) {
    if (n < 10) return '00' + n;
    if (n < 100) return '0' + n;
    return String(n);
  }

  function recordKey() {
    return state.mode + ':' + state.layoutId;
  }

  /* ---------- 盤面ズーム＆パン ---------- */
  function clampZoom(z) {
    return Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, z));
  }

  function clampPan(px, py, z) {
    if (z <= 1.0) return { x: 0, y: 0 };
    var stageRect = dom.boardStage.getBoundingClientRect();
    var bw = dom.boardContainer.offsetWidth * z;
    var bh = dom.boardContainer.offsetHeight * z;
    var maxX = Math.max(stageRect.width * 0.45, (bw - stageRect.width) / 2 + 48);
    var maxY = Math.max(stageRect.height * 0.45, (bh - stageRect.height) / 2 + 48);
    return {
      x: Math.max(-maxX, Math.min(maxX, px)),
      y: Math.max(-maxY, Math.min(maxY, py))
    };
  }

  function applyBoardTransform() {
    state.zoom = clampZoom(state.zoom);
    var p = clampPan(state.panX, state.panY, state.zoom);
    state.panX = p.x;
    state.panY = p.y;
    dom.boardContainer.style.transform =
      'translate3d(' + state.panX.toFixed(1) + 'px,' + state.panY.toFixed(1) + 'px,0) scale(' + state.zoom.toFixed(3) + ')';
    dom.boardStage.classList.toggle('is-zoomed', state.zoom > 1.02);
    if (dom.btnZoomReset) {
      dom.btnZoomReset.textContent = Math.round(state.zoom * 100) + '%';
    }
  }

  function resetZoom() {
    state.zoom = 1.0;
    state.panX = 0;
    state.panY = 0;
    applyBoardTransform();
  }

  function zoomAroundPoint(targetZoom, clientX, clientY) {
    var oldZoom = state.zoom;
    var newZoom = clampZoom(targetZoom);
    if (Math.abs(newZoom - oldZoom) < 0.001) return;

    var rect = dom.boardStage.getBoundingClientRect();
    var centerX = rect.left + rect.width / 2;
    var centerY = rect.top + rect.height / 2;
    var dx = clientX - centerX;
    var dy = clientY - centerY;
    var ratio = newZoom / oldZoom;

    state.panX = dx - (dx - state.panX) * ratio;
    state.panY = dy - (dy - state.panY) * ratio;
    state.zoom = newZoom;
    applyBoardTransform();
  }

  function setupBoardZoomAndPan() {
    var stage = dom.boardStage;
    var touchMode = null; /* 'pinch' | 'pan' | null */
    var pinchStartDist = 1;
    var pinchStartZoom = 1;
    var pinchStartMidX = 0;
    var pinchStartMidY = 0;
    var pinchStartPanX = 0;
    var pinchStartPanY = 0;

    var panStartX = 0;
    var panStartY = 0;
    var panOriginX = 0;
    var panOriginY = 0;
    var panMoved = false;

    function getTouchDist(t0, t1) {
      var dx = t1.clientX - t0.clientX;
      var dy = t1.clientY - t0.clientY;
      return Math.sqrt(dx * dx + dy * dy);
    }

    stage.addEventListener('touchstart', function (e) {
      if (e.target && e.target.closest && e.target.closest('.zoom-controls')) return;
      if (e.touches.length === 2) {
        e.preventDefault();
        touchMode = 'pinch';
        var t0 = e.touches[0], t1 = e.touches[1];
        pinchStartDist = Math.max(10, getTouchDist(t0, t1));
        pinchStartZoom = state.zoom;
        pinchStartMidX = (t0.clientX + t1.clientX) / 2;
        pinchStartMidY = (t0.clientY + t1.clientY) / 2;
        pinchStartPanX = state.panX;
        pinchStartPanY = state.panY;
        state.suppressClickUntil = Date.now() + 300;
      } else if (e.touches.length === 1 && state.zoom > 1.02) {
        touchMode = 'pan';
        panStartX = e.touches[0].clientX;
        panStartY = e.touches[0].clientY;
        panOriginX = state.panX;
        panOriginY = state.panY;
        panMoved = false;
      }
    }, { passive: false });

    stage.addEventListener('touchmove', function (e) {
      if (touchMode === 'pinch' && e.touches.length === 2) {
        e.preventDefault();
        var t0 = e.touches[0], t1 = e.touches[1];
        var dist = Math.max(10, getTouchDist(t0, t1));
        var midX = (t0.clientX + t1.clientX) / 2;
        var midY = (t0.clientY + t1.clientY) / 2;
        var rect = stage.getBoundingClientRect();
        var cx = rect.left + rect.width / 2;
        var cy = rect.top + rect.height / 2;

        var newZoom = clampZoom(pinchStartZoom * (dist / pinchStartDist));
        var ratio = newZoom / pinchStartZoom;
        var startDx = pinchStartMidX - cx;
        var startDy = pinchStartMidY - cy;

        state.zoom = newZoom;
        state.panX = (midX - cx) - (startDx - pinchStartPanX) * ratio;
        state.panY = (midY - cy) - (startDy - pinchStartPanY) * ratio;
        applyBoardTransform();
        state.suppressClickUntil = Date.now() + 280;
      } else if (touchMode === 'pan' && e.touches.length === 1) {
        var dx = e.touches[0].clientX - panStartX;
        var dy = e.touches[0].clientY - panStartY;
        if (!panMoved && (Math.abs(dx) > 10 || Math.abs(dy) > 10)) {
          panMoved = true;
          stage.classList.add('is-panning');
        }
        if (panMoved) {
          e.preventDefault();
          state.panX = panOriginX + dx;
          state.panY = panOriginY + dy;
          applyBoardTransform();
          state.suppressClickUntil = Date.now() + 260;
        }
      }
    }, { passive: false });

    stage.addEventListener('touchend', function (e) {
      if (touchMode === 'pinch') {
        state.suppressClickUntil = Date.now() + 280;
        if (e.touches.length < 2) {
          touchMode = null;
        }
      } else if (touchMode === 'pan') {
        if (panMoved) {
          state.suppressClickUntil = Date.now() + 260;
        }
        stage.classList.remove('is-panning');
        if (e.touches.length === 0) touchMode = null;
      }
    }, { passive: true });

    /* PCホイール・トラックパッドピンチ（ctrlKey付き）ズーム */
    stage.addEventListener('wheel', function (e) {
      e.preventDefault();
      var step = e.ctrlKey ? -e.deltaY * 0.01 : -e.deltaY * 0.0016;
      var factor = Math.exp(step);
      zoomAroundPoint(state.zoom * factor, e.clientX, e.clientY);
    }, { passive: false });

    /* PCマウスドラッグパン（拡大時のみ） */
    var mousePanning = false;
    var mouseMoved = false;
    var mStartX = 0, mStartY = 0, mOriginX = 0, mOriginY = 0;

    stage.addEventListener('mousedown', function (e) {
      if (e.button !== 0 || state.zoom <= 1.02) return;
      if (e.target && e.target.closest && e.target.closest('.zoom-controls')) return;
      mousePanning = true;
      mouseMoved = false;
      mStartX = e.clientX;
      mStartY = e.clientY;
      mOriginX = state.panX;
      mOriginY = state.panY;
    });

    global.addEventListener('mousemove', function (e) {
      if (!mousePanning) return;
      var dx = e.clientX - mStartX;
      var dy = e.clientY - mStartY;
      if (!mouseMoved && (Math.abs(dx) > 8 || Math.abs(dy) > 8)) {
        mouseMoved = true;
        stage.classList.add('is-panning');
      }
      if (mouseMoved) {
        state.panX = mOriginX + dx;
        state.panY = mOriginY + dy;
        applyBoardTransform();
      }
    });

    global.addEventListener('mouseup', function () {
      if (!mousePanning) return;
      if (mouseMoved) {
        state.suppressClickUntil = Date.now() + 180;
      }
      mousePanning = false;
      mouseMoved = false;
      stage.classList.remove('is-panning');
    });

    dom.btnZoomIn.addEventListener('click', function () {
      AudioFX.unlock();
      state.zoom = Math.round((state.zoom + 0.2) * 10) / 10;
      applyBoardTransform();
    });

    dom.btnZoomOut.addEventListener('click', function () {
      AudioFX.unlock();
      state.zoom = Math.round((state.zoom - 0.2) * 10) / 10;
      applyBoardTransform();
    });

    dom.btnZoomReset.addEventListener('click', function () {
      AudioFX.unlock();
      resetZoom();
    });
  }

  /* ---------- キャッシュ厳格無効化 / Service Worker ---------- */
  function clearAllCachesAndUpdateSw() {
    var tasks = [];
    if ('caches' in global && global.caches && global.caches.keys) {
      tasks.push(
        global.caches.keys().then(function (names) {
          return Promise.all(names.map(function (n) { return global.caches.delete(n); }));
        })
      );
    }
    if ('serviceWorker' in navigator && navigator.serviceWorker.getRegistrations) {
      tasks.push(
        navigator.serviceWorker.getRegistrations().then(function (regs) {
          return Promise.all(regs.map(function (reg) { return reg.update().catch(function () {}); }));
        })
      );
    }
    return Promise.all(tasks).catch(function () {});
  }

  function setupServiceWorkerAndCacheGuard() {
    var isHttp = global.location && (global.location.protocol === 'http:' || global.location.protocol === 'https:');
    var currentBuild = String(PaiPuzzle.BUILD_ID || 'dev');

    if (isHttp && 'serviceWorker' in navigator) {
      navigator.serviceWorker.register('./sw.js?v=' + encodeURIComponent(currentBuild), { updateViaCache: 'none' })
        .then(function (reg) {
          try { reg.update(); } catch (e) {}
        })
        .catch(function () {});
    }

    var prevBuild = readStorage(STORAGE_BUILD, '');
    if (prevBuild && prevBuild !== currentBuild) {
      var alreadyReloaded = false;
      try {
        alreadyReloaded = global.sessionStorage.getItem(SESSION_RELOADED) === currentBuild;
      } catch (e) {}

      writeStorage(STORAGE_BUILD, currentBuild);
      clearAllCachesAndUpdateSw().then(function () {
        if (isHttp && !alreadyReloaded) {
          try { global.sessionStorage.setItem(SESSION_RELOADED, currentBuild); } catch (e) {}
          var url = global.location.href.split('#')[0].split('?')[0];
          global.location.replace(url + '?v=' + encodeURIComponent(currentBuild));
        }
      });
    } else {
      writeStorage(STORAGE_BUILD, currentBuild);
    }
  }

  function forceClearCacheAndReload() {
    clearAllCachesAndUpdateSw().then(function () {
      var base = global.location.href.split('#')[0].split('?')[0];
      if (global.location.protocol === 'http:' || global.location.protocol === 'https:') {
        global.location.replace(base + '?r=' + Date.now());
      } else {
        global.location.reload();
      }
    });
  }

  /* ---------- タッチ・ジェスチャー厳格ガード（外側ページ保護） ---------- */
  function isInsideScrollableModal(target) {
    return !!(target && target.closest && target.closest('.modal-body, .stage-cats, .title-scroll'));
  }

  function installGestureGuards() {
    ['gesturestart', 'gesturechange', 'gestureend'].forEach(function (evName) {
      document.addEventListener(evName, function (e) {
        e.preventDefault();
      }, { passive: false });
    });

    document.addEventListener('touchstart', function (e) {
      AudioFX.unlock();
      if (e.touches && e.touches.length > 1) {
        e.preventDefault();
      }
    }, { passive: false });

    document.addEventListener('touchmove', function (e) {
      if ((e.touches && e.touches.length > 1) || !isInsideScrollableModal(e.target)) {
        e.preventDefault();
      }
    }, { passive: false });

    var lastTouchEnd = 0;
    document.addEventListener('touchend', function (e) {
      if (isInsideScrollableModal(e.target)) return;
      var now = Date.now();
      if (now - lastTouchEnd <= 300) {
        if (!e.target.closest || !e.target.closest('button, a, select')) {
          e.preventDefault();
        }
      }
      lastTouchEnd = now;
    }, { passive: false });

    document.addEventListener('wheel', function (e) {
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
      } else if (!isInsideScrollableModal(e.target)) {
        e.preventDefault();
      }
    }, { passive: false });

    document.addEventListener('dragstart', function (e) {
      e.preventDefault();
    });

    document.addEventListener('contextmenu', function (e) {
      if (!isInsideScrollableModal(e.target)) {
        e.preventDefault();
      }
    });
  }

  /* ---------- タイトル画面 ---------- */
  function renderTitleArtwork() {
    if (dom.titleEmblem) {
      dom.titleEmblem.innerHTML =
        '<div class="emblem-tile left">' + Tiles.getTileSvg('m1') + '</div>' +
        '<div class="emblem-tile center">' + Tiles.getTileSvg('d3') + '</div>' +
        '<div class="emblem-tile right">' + Tiles.getTileSvg('s1') + '</div>';
    }
    if (dom.titleBgTiles) {
      var bgCodes = ['w1', 'd2', 'p1', 'f1', 'q1', 'm9'];
      var html = '';
      for (var i = 0; i < bgCodes.length; i++) {
        html += '<div class="bg-float-tile t' + (i + 1) + '">' + Tiles.getTileSvg(bgCodes[i]) + '</div>';
      }
      dom.titleBgTiles.innerHTML = html;
    }
  }

  function updateTitleProgress() {
    var allRecords = loadBestRecords();
    var allLayouts = ShanghaiLayouts.LAYOUTS;
    var clearedCount = 0;
    for (var i = 0; i < allLayouts.length; i++) {
      if (allRecords['shanghai:' + allLayouts[i].id]) clearedCount++;
    }
    if (dom.titleClearProgress) {
      dom.titleClearProgress.textContent = 'クリア ' + clearedCount + ' / ' + allLayouts.length;
    }
  }

  function updateTitleSizePills() {
    if (!dom.titleSizePills) return;
    for (var i = 0; i < dom.titleSizePills.length; i++) {
      var pill = dom.titleSizePills[i];
      pill.classList.toggle('is-selected', pill.getAttribute('data-ss-layout') === state.titleSsLayout);
    }
  }

  function openTitleScreen() {
    state.onTitle = true;
    stopTimer();
    updateTitleProgress();
    updateMuteIcon();
    updateTitleSizePills();
    if (dom.btnTitleInstall) {
      dom.btnTitleInstall.hidden = !state.deferredInstallPrompt;
    }

    var rem = getActiveCount();
    if (state.hasEnteredGame && !state.cleared && rem > 0) {
      var modeLabel = state.mode === 'shanghai' ? '上海' : '四川省';
      dom.titleResumeLabel.textContent = 'ゲームを再開する（' + modeLabel + '・残' + rem + '枚）';
      dom.btnTitleResume.hidden = false;
    } else {
      dom.btnTitleResume.hidden = true;
    }

    dom.titleScreen.hidden = false;
    void dom.titleScreen.offsetWidth;
    dom.titleScreen.classList.add('is-open');
  }

  function closeTitleScreen() {
    state.onTitle = false;
    state.hasEnteredGame = true;
    dom.titleScreen.classList.remove('is-open');
    dom.titleScreen.hidden = true;

    if (state.timerStarted && !state.cleared && state.timerId === null) {
      state.timerId = setInterval(function () {
        state.elapsedSec += 1;
        dom.statTimer.textContent = formatTime(state.elapsedSec);
      }, 1000);
    }

    if (global.requestAnimationFrame) {
      global.requestAnimationFrame(relayoutCurrentBoard);
    } else {
      relayoutCurrentBoard();
    }
  }

  /* ---------- 上海 100ステージ・ギャラリー ---------- */
  function updateStagePickerButton() {
    if (state.mode === 'shanghai') {
      var layout = Shanghai.getLayout(state.layoutId);
      dom.btnStagePicker.hidden = false;
      dom.layoutSelect.hidden = true;
      dom.stagePickerLabel.textContent = '#' + pad3(layout.num) + ' ' + layout.name;
    } else {
      dom.btnStagePicker.hidden = true;
      dom.layoutSelect.hidden = false;
    }
  }

  function renderStageCategories() {
    dom.stageCategories.innerHTML = '';
    var cats = ShanghaiLayouts.CATEGORIES;
    for (var i = 0; i < cats.length; i++) {
      var c = cats[i];
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'stage-cat-btn' + (state.galleryCategory === c.id ? ' is-active' : '');
      btn.textContent = c.name;
      btn.dataset.catId = c.id;
      btn.setAttribute('role', 'tab');
      btn.setAttribute('aria-selected', state.galleryCategory === c.id ? 'true' : 'false');
      btn.addEventListener('click', function () {
        state.galleryCategory = this.dataset.catId;
        renderStageCategories();
        renderStageGrid();
      });
      dom.stageCategories.appendChild(btn);
    }
  }

  function renderStageGrid() {
    var allRecords = loadBestRecords();
    var allLayouts = ShanghaiLayouts.LAYOUTS;
    var clearedCount = 0;
    var i;
    for (i = 0; i < allLayouts.length; i++) {
      if (allRecords['shanghai:' + allLayouts[i].id]) clearedCount++;
    }
    dom.stageProgressBadge.textContent = 'クリア ' + clearedCount + ' / ' + allLayouts.length;

    dom.stageGrid.innerHTML = '';
    var frag = document.createDocumentFragment();
    for (i = 0; i < allLayouts.length; i++) {
      var layout = allLayouts[i];
      if (state.galleryCategory !== 'all' && layout.category !== state.galleryCategory) continue;

      var rec = allRecords['shanghai:' + layout.id];
      var card = document.createElement('button');
      card.type = 'button';
      card.className = 'stage-card' +
        (layout.id === state.layoutId && state.mode === 'shanghai' ? ' is-current' : '') +
        (rec ? ' is-cleared' : '');
      card.dataset.layoutId = layout.id;
      card.innerHTML =
        '<div class="stage-card-top">' +
          '<span>#' + pad3(layout.num) + '</span>' +
          (rec ? '<span class="stage-cleared-tag">✓ クリア</span>' : '') +
        '</div>' +
        '<div class="stage-preview">' + ShanghaiLayouts.getPreviewSvg(layout) + '</div>' +
        '<div class="stage-card-name">' + layout.name + '</div>' +
        '<div class="stage-card-meta">' + layout.tileCount + '枚' +
          (rec ? '・' + formatTime(rec.timeSec) : '') +
        '</div>';
      card.addEventListener('click', function () {
        var id = this.dataset.layoutId;
        dom.modalStages.hidden = true;
        AudioFX.unlock();
        startNewGame('shanghai', id);
        if (state.onTitle) closeTitleScreen();
      });
      frag.appendChild(card);
    }
    dom.stageGrid.appendChild(frag);
  }

  function openStageGallery() {
    renderStageCategories();
    renderStageGrid();
    dom.modalStages.hidden = false;
  }

  /* ---------- UI補助 ---------- */
  function showToast(msg, durationMs) {
    if (state.toastTimer) {
      clearTimeout(state.toastTimer);
      state.toastTimer = null;
    }
    dom.toast.textContent = msg;
    dom.toast.hidden = false;
    state.toastTimer = setTimeout(function () {
      dom.toast.hidden = true;
      state.toastTimer = null;
    }, durationMs || 1500);
  }

  function applyTheme(theme) {
    state.theme = theme === 'indigo' ? 'indigo' : 'classic';
    dom.root.setAttribute('data-theme', state.theme);
    writeStorage(STORAGE_THEME, state.theme);
    var metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', state.theme === 'indigo' ? '#0c1328' : '#0f5132');
    }
  }

  function updateMuteIcon() {
    var muted = AudioFX.isMuted();
    dom.btnMute.textContent = muted ? '🔇' : '🔊';
    dom.btnMute.title = muted ? '効果音をオンにする' : '効果音をミュートにする';
    if (dom.btnTitleMute) {
      dom.btnTitleMute.textContent = muted ? '🔇 消音中' : '🔊 効果音';
    }
  }

  function populateLayoutSelect() {
    if (state.mode === 'shanghai') return;
    var layouts = Shisensho.LAYOUTS;
    dom.layoutSelect.innerHTML = '';
    var found = false;
    for (var i = 0; i < layouts.length; i++) {
      var opt = document.createElement('option');
      opt.value = layouts[i].id;
      opt.textContent = layouts[i].name;
      if (layouts[i].id === state.layoutId) {
        opt.selected = true;
        found = true;
      }
      dom.layoutSelect.appendChild(opt);
    }
    if (!found) {
      state.layoutId = 'compact';
      dom.layoutSelect.value = state.layoutId;
    }
  }

  function updateModeTabs() {
    var isSh = state.mode === 'shanghai';
    dom.tabShanghai.classList.toggle('is-active', isSh);
    dom.tabShanghai.setAttribute('aria-selected', isSh ? 'true' : 'false');
    dom.tabShisensho.classList.toggle('is-active', !isSh);
    dom.tabShisensho.setAttribute('aria-selected', !isSh ? 'true' : 'false');
  }

  function stopTimer() {
    if (state.timerId !== null) {
      clearInterval(state.timerId);
      state.timerId = null;
    }
  }

  function startTimerIfNeeded() {
    if (state.timerStarted || state.cleared) return;
    state.timerStarted = true;
    state.timerId = setInterval(function () {
      state.elapsedSec += 1;
      dom.statTimer.textContent = formatTime(state.elapsedSec);
    }, 1000);
  }

  function updateBestDisplay() {
    var all = loadBestRecords();
    var rec = all[recordKey()];
    if (rec) {
      dom.bestRecord.textContent = '自己ベスト: ' + formatTime(rec.timeSec) + ' / ' + rec.score + '点';
    } else {
      dom.bestRecord.textContent = '自己ベスト: --:-- / 0点';
    }
  }

  function getActiveCount() {
    if (state.mode === 'shanghai') {
      var c = 0;
      for (var i = 0; i < state.shTiles.length; i++) {
        if (!state.shTiles[i].removed) c++;
      }
      return c;
    }
    return Shisensho.getActiveTiles(state.ssGrid, state.ssRows, state.ssCols).length;
  }

  function computeAvailablePairs() {
    if (state.mode === 'shanghai') {
      return Shanghai.findAvailablePairs(state.shTiles);
    }
    return Shisensho.findAvailablePairs(state.ssGrid, state.ssRows, state.ssCols);
  }

  function updateHud() {
    var rem = getActiveCount();
    state.lastPairs = computeAvailablePairs();
    dom.statRemaining.textContent = String(rem);
    dom.statPairs.textContent = String(state.lastPairs.length);
    dom.statTimer.textContent = formatTime(state.elapsedSec);
    dom.statScore.textContent = String(state.score);
    dom.btnUndo.disabled = state.history.length === 0 || state.busy;
    dom.shuffleCount.textContent = String(state.shufflesLeft);
    dom.btnShuffle.disabled = state.shufflesLeft <= 0 || rem < 2 || state.busy || state.cleared;
    dom.btnHint.disabled = rem < 2 || state.busy || state.cleared;

    if (state.combo >= 2 && !state.cleared) {
      dom.statCombo.textContent = '×' + state.combo;
      dom.statCombo.hidden = false;
    } else {
      dom.statCombo.hidden = true;
    }

    if (rem > 0 && !state.cleared && state.lastPairs.length === 0) {
      if (state.shufflesLeft > 0) {
        dom.deadlockText.textContent = '取れるペアがありません（シャッフル推奨）';
        dom.btnDeadlockShuffle.hidden = false;
      } else {
        dom.deadlockText.textContent = '手詰まりです（やり直しで新規盤面）';
        dom.btnDeadlockShuffle.hidden = true;
      }
      dom.deadlockBanner.hidden = false;
    } else {
      dom.deadlockBanner.hidden = true;
    }

    updateBestDisplay();
  }

  /* ---------- 牌要素の生成 ---------- */
  function createTileElement(tile) {
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'tile';
    btn.dataset.tileId = tile.id;
    btn.setAttribute('aria-label', tile.label);
    btn.innerHTML = '<div class="tile-inner">' + Tiles.getTileSvg(tile.code) + '</div>';
    btn.addEventListener('click', function () {
      handleTileClick(tile.id);
    });
    return btn;
  }

  function clearPathOverlay() {
    while (dom.pathOverlay.firstChild) {
      dom.pathOverlay.removeChild(dom.pathOverlay.firstChild);
    }
  }

  /* ---------- 上海 描画・配置 ---------- */
  function renderShanghaiBoard() {
    dom.tilesLayer.innerHTML = '';
    clearPathOverlay();
    state.tileEls = Object.create(null);
    dom.transposeBadge.hidden = true;

    var sorted = Shanghai.sortForRender(state.shTiles);
    var frag = document.createDocumentFragment();
    for (var i = 0; i < sorted.length; i++) {
      var t = sorted[i];
      var el = createTileElement(t);
      if (t.removed) {
        el.style.display = 'none';
      }
      state.tileEls[t.id] = el;
      frag.appendChild(el);
    }
    dom.tilesLayer.appendChild(frag);
    layoutShanghaiTiles();
    refreshShanghaiTileStates();
  }

  function layoutShanghaiTiles() {
    if (!state.shTiles.length) return;
    var stageRect = dom.boardStage.getBoundingClientRect();
    var availW = Math.max(120, stageRect.width - 14);
    var availH = Math.max(120, stageRect.height - 14);

    var bounds = Shanghai.getBounds(state.shTiles);
    var colsInTiles = bounds.widthUnits / 2;
    var rowsInTiles = bounds.heightUnits / 2;
    var ratio = 1.32;
    var depthFactorX = 0.11;
    var depthFactorY = 0.14;
    var maxZ = bounds.maxZ;

    var maxTileWByWidth = availW / (colsInTiles + (maxZ + 1.2) * depthFactorX + 0.18);
    var maxTileWByHeight = availH / (rowsInTiles * ratio + (maxZ + 1.2) * depthFactorY + 0.18);
    var tileW = Math.max(18, Math.min(82, Math.floor(Math.min(maxTileWByWidth, maxTileWByHeight))));
    var tileH = Math.round(tileW * ratio);
    var stepZ_X = Math.max(2, Math.round(tileW * depthFactorX));
    var stepZ_Y = Math.max(2, Math.round(tileW * depthFactorY));
    var sideX = Math.max(2, Math.round(tileW * 0.085));
    var sideY = Math.max(2, Math.round(tileW * 0.105));
    var radius = Math.max(3, Math.round(tileW * 0.12));

    var boardW = Math.ceil(colsInTiles * tileW + maxZ * stepZ_X + sideX + 2);
    var boardH = Math.ceil(rowsInTiles * tileH + maxZ * stepZ_Y + sideY + 2);

    dom.boardContainer.style.width = boardW + 'px';
    dom.boardContainer.style.height = boardH + 'px';
    dom.boardContainer.style.setProperty('--tile-radius', radius + 'px');
    dom.boardContainer.style.setProperty('--tile-depth-x', sideX + 'px');
    dom.boardContainer.style.setProperty('--tile-depth-y', sideY + 'px');

    var baseOffsetX = maxZ * stepZ_X;
    var baseOffsetY = maxZ * stepZ_Y;

    for (var i = 0; i < state.shTiles.length; i++) {
      var t = state.shTiles[i];
      var el = state.tileEls[t.id];
      if (!el) continue;
      var left = baseOffsetX + ((t.x - bounds.minX) / 2) * tileW - t.z * stepZ_X;
      var top = baseOffsetY + ((t.y - bounds.minY) / 2) * tileH - t.z * stepZ_Y;
      el.style.width = tileW + 'px';
      el.style.height = tileH + 'px';
      el.style.left = Math.round(left) + 'px';
      el.style.top = Math.round(top) + 'px';
      el.style.zIndex = String(t.z * 1000 + t.y * 10 + t.x);
    }
    applyBoardTransform();
  }

  function refreshShanghaiTileStates() {
    for (var i = 0; i < state.shTiles.length; i++) {
      var t = state.shTiles[i];
      var el = state.tileEls[t.id];
      if (!el) continue;
      if (t.removed) {
        el.style.display = 'none';
        el.classList.remove('is-selected', 'is-hint', 'is-shanghai-blocked');
        continue;
      }
      el.style.display = 'flex';
      var free = Shanghai.isTileFree(t, state.shTiles);
      el.classList.toggle('is-shanghai-blocked', !free);
      el.classList.toggle('is-selected', t.id === state.selectedId);
      el.classList.toggle('is-hint', state.hintIds.indexOf(t.id) !== -1);
    }
  }

  /* ---------- 四川省 描画・自動縦横転置 ---------- */
  function renderShisenshoBoard() {
    dom.tilesLayer.innerHTML = '';
    clearPathOverlay();
    state.tileEls = Object.create(null);

    var frag = document.createDocumentFragment();
    for (var r = 1; r <= state.ssRows; r++) {
      for (var c = 1; c <= state.ssCols; c++) {
        var t = state.ssGrid[r][c];
        if (!t) continue;
        var el = createTileElement(t);
        state.tileEls[t.id] = el;
        frag.appendChild(el);
      }
    }
    dom.tilesLayer.appendChild(frag);
    layoutShisenshoTiles();
    refreshShisenshoTileStates();
  }

  function computeShisenshoGeometry() {
    var stageRect = dom.boardStage.getBoundingClientRect();
    var availW = Math.max(120, stageRect.width - 10);
    var availH = Math.max(120, stageRect.height - 10);

    var transpose = availH > availW * 1.05 && state.ssCols > state.ssRows;
    var visCols = transpose ? state.ssRows : state.ssCols;
    var visRows = transpose ? state.ssCols : state.ssRows;
    var ratio = 1.28;
    var gapRatio = 0.08;
    var trackFactor = 0.56;

    var denomW = visCols + (visCols - 1) * gapRatio + trackFactor * 2;
    var denomH = visRows * ratio + (visRows - 1) * gapRatio + trackFactor * 2 * ratio * 0.65;
    var tileW = Math.max(18, Math.min(78, Math.floor(Math.min(availW / denomW, availH / denomH))));
    var tileH = Math.round(tileW * ratio);
    var gap = Math.max(2, Math.round(tileW * gapRatio));
    var trackX = Math.max(8, Math.round(tileW * trackFactor));
    var trackY = Math.max(8, Math.round(tileH * trackFactor * 0.65));

    var boardW = visCols * tileW + (visCols - 1) * gap + trackX * 2;
    var boardH = visRows * tileH + (visRows - 1) * gap + trackY * 2;

    return {
      transpose: transpose,
      visCols: visCols,
      visRows: visRows,
      tileW: tileW,
      tileH: tileH,
      gap: gap,
      trackX: trackX,
      trackY: trackY,
      boardW: boardW,
      boardH: boardH
    };
  }

  function cellToVisualCenter(r, c, geom) {
    var vr = geom.transpose ? c : r;
    var vc = geom.transpose ? r : c;
    var maxVR = geom.visRows + 1;
    var maxVC = geom.visCols + 1;

    var cx;
    if (vc === 0) cx = geom.trackX * 0.45;
    else if (vc === maxVC) cx = geom.boardW - geom.trackX * 0.45;
    else cx = geom.trackX + (vc - 1) * (geom.tileW + geom.gap) + geom.tileW / 2;

    var cy;
    if (vr === 0) cy = geom.trackY * 0.45;
    else if (vr === maxVR) cy = geom.boardH - geom.trackY * 0.45;
    else cy = geom.trackY + (vr - 1) * (geom.tileH + geom.gap) + geom.tileH / 2;

    return { x: cx, y: cy };
  }

  function layoutShisenshoTiles() {
    if (!state.ssRows || !state.ssCols) return;
    var geom = computeShisenshoGeometry();
    state.ssGeom = geom;
    state.ssTransposed = geom.transpose;
    dom.transposeBadge.hidden = !geom.transpose;

    var sideX = Math.max(2, Math.round(geom.tileW * 0.07));
    var sideY = Math.max(2, Math.round(geom.tileW * 0.085));
    var radius = Math.max(3, Math.round(geom.tileW * 0.12));

    dom.boardContainer.style.width = geom.boardW + 'px';
    dom.boardContainer.style.height = geom.boardH + 'px';
    dom.boardContainer.style.setProperty('--tile-radius', radius + 'px');
    dom.boardContainer.style.setProperty('--tile-depth-x', sideX + 'px');
    dom.boardContainer.style.setProperty('--tile-depth-y', sideY + 'px');
    dom.pathOverlay.setAttribute('viewBox', '0 0 ' + geom.boardW + ' ' + geom.boardH);

    for (var r = 1; r <= state.ssRows; r++) {
      for (var c = 1; c <= state.ssCols; c++) {
        var t = state.ssGrid[r][c];
        if (!t) continue;
        var el = state.tileEls[t.id];
        if (!el) continue;
        var center = cellToVisualCenter(r, c, geom);
        el.style.width = geom.tileW + 'px';
        el.style.height = geom.tileH + 'px';
        el.style.left = Math.round(center.x - geom.tileW / 2) + 'px';
        el.style.top = Math.round(center.y - geom.tileH / 2) + 'px';
        el.style.zIndex = String(r * 20 + c);
      }
    }
    applyBoardTransform();
  }

  function refreshShisenshoTileStates() {
    var ids = Object.keys(state.tileEls);
    for (var i = 0; i < ids.length; i++) {
      var id = ids[i];
      var el = state.tileEls[id];
      el.classList.toggle('is-selected', id === state.selectedId);
      el.classList.toggle('is-hint', state.hintIds.indexOf(id) !== -1);
    }
  }

  function drawShisenshoPath(path) {
    clearPathOverlay();
    if (!path || !state.ssGeom) return;
    var pts = path.map(function (p) {
      var v = cellToVisualCenter(p.r, p.c, state.ssGeom);
      return v.x.toFixed(1) + ',' + v.y.toFixed(1);
    }).join(' ');

    var svgNS = 'http://www.w3.org/2000/svg';
    var strokeW = Math.max(4, Math.round(state.ssGeom.tileW * 0.14));

    var glow = document.createElementNS(svgNS, 'polyline');
    glow.setAttribute('points', pts);
    glow.setAttribute('class', 'path-line-glow');
    glow.setAttribute('stroke-width', String(strokeW * 2));
    dom.pathOverlay.appendChild(glow);

    var line = document.createElementNS(svgNS, 'polyline');
    line.setAttribute('points', pts);
    line.setAttribute('class', 'path-line-core');
    line.setAttribute('stroke-width', String(strokeW));
    dom.pathOverlay.appendChild(line);

    [path[0], path[path.length - 1]].forEach(function (ep) {
      var v = cellToVisualCenter(ep.r, ep.c, state.ssGeom);
      var dot = document.createElementNS(svgNS, 'circle');
      dot.setAttribute('cx', v.x.toFixed(1));
      dot.setAttribute('cy', v.y.toFixed(1));
      dot.setAttribute('r', String(Math.max(4, strokeW * 0.85)));
      dot.setAttribute('stroke-width', '2');
      dot.setAttribute('class', 'path-dot');
      dom.pathOverlay.appendChild(dot);
    });
  }

  /* ---------- 牌検索 ---------- */
  function findTileById(id) {
    if (state.mode === 'shanghai') {
      for (var i = 0; i < state.shTiles.length; i++) {
        if (state.shTiles[i].id === id && !state.shTiles[i].removed) return state.shTiles[i];
      }
      return null;
    }
    for (var r = 1; r <= state.ssRows; r++) {
      for (var c = 1; c <= state.ssCols; c++) {
        var t = state.ssGrid[r][c];
        if (t && t.id === id) return t;
      }
    }
    return null;
  }

  /* ---------- ゲームロジック ---------- */
  function clearHints() {
    state.hintIds = [];
  }

  function applyScoreOnMatch() {
    var now = Date.now();
    if (state.lastMatchAt && now - state.lastMatchAt <= COMBO_WINDOW_MS) {
      state.combo += 1;
    } else {
      state.combo = 1;
    }
    state.lastMatchAt = now;
    var gained = 100 + (state.combo - 1) * 50;
    state.score += gained;
    if (state.combo >= 2) {
      showToast('コンボ ×' + state.combo + '！ +' + gained + '点', 1100);
    }
    return gained;
  }

  function flashError(el) {
    if (!el) return;
    el.classList.remove('is-error');
    void el.offsetWidth;
    el.classList.add('is-error');
  }

  function checkVictory() {
    if (getActiveCount() !== 0) return;
    state.cleared = true;
    stopTimer();
    AudioFX.playClear();

    var isNewBest = saveBestRecord(recordKey(), state.elapsedSec, state.score);
    var layoutObj = state.mode === 'shanghai'
      ? Shanghai.getLayout(state.layoutId)
      : Shisensho.getLayout(state.layoutId);
    dom.clearSubtitle.textContent = state.mode === 'shanghai'
      ? '上海 — #' + pad3(layoutObj.num) + ' ' + layoutObj.name + '（' + layoutObj.tileCount + '枚）'
      : '四川省 — ' + layoutObj.name;
    dom.btnClearNext.hidden = state.mode !== 'shanghai';
    dom.clearRecordBadge.hidden = !isNewBest;
    dom.clearTime.textContent = formatTime(state.elapsedSec);
    dom.clearScore.textContent = state.score + '点';
    dom.clearShuffles.textContent = state.shufflesUsed + '回';
    dom.clearUndos.textContent = state.undosUsed + '回';
    updateBestDisplay();
    dom.modalClear.hidden = false;
  }

  function handleTileClick(tileId) {
    if (state.busy || state.cleared) return;
    if (Date.now() < state.suppressClickUntil) return;
    AudioFX.unlock();

    var tile = findTileById(tileId);
    if (!tile) return;

    if (state.mode === 'shanghai' && !Shanghai.isTileFree(tile, state.shTiles)) {
      AudioFX.playError();
      flashError(state.tileEls[tileId]);
      showToast('この牌は動かせません', 1000);
      return;
    }

    startTimerIfNeeded();

    if (state.selectedId === tileId) {
      state.selectedId = null;
      AudioFX.playSelect();
      refreshSelectionView();
      return;
    }

    if (!state.selectedId) {
      state.selectedId = tileId;
      AudioFX.playSelect();
      refreshSelectionView();
      return;
    }

    var first = findTileById(state.selectedId);
    if (!first) {
      state.selectedId = tileId;
      AudioFX.playSelect();
      refreshSelectionView();
      return;
    }

    if (!Tiles.canMatch(first, tile)) {
      state.selectedId = tileId;
      AudioFX.playSelect();
      refreshSelectionView();
      return;
    }

    if (state.mode === 'shanghai') {
      matchShanghaiPair(first, tile);
    } else {
      var path = Shisensho.findPath(state.ssGrid, state.ssRows, state.ssCols, first.r, first.c, tile.r, tile.c);
      if (!path) {
        AudioFX.playError();
        flashError(state.tileEls[tileId]);
        state.selectedId = null;
        showToast('2回以内の折れ線では結べません', 1200);
        refreshSelectionView();
        return;
      }
      matchShisenshoPair(first, tile, path);
    }
  }

  function refreshSelectionView() {
    if (state.mode === 'shanghai') refreshShanghaiTileStates();
    else refreshShisenshoTileStates();
  }

  function matchShanghaiPair(a, b) {
    state.busy = true;
    clearHints();
    state.selectedId = null;
    var gained = applyScoreOnMatch();
    state.history.push({ mode: 'shanghai', ids: [a.id, b.id], gained: gained });

    var elA = state.tileEls[a.id];
    var elB = state.tileEls[b.id];
    if (elA) elA.classList.add('is-matching');
    if (elB) elB.classList.add('is-matching');
    AudioFX.playMatch(state.combo);

    setTimeout(function () {
      a.removed = true;
      b.removed = true;
      if (elA) elA.classList.remove('is-matching');
      if (elB) elB.classList.remove('is-matching');
      state.busy = false;
      refreshShanghaiTileStates();
      updateHud();
      checkVictory();
    }, 150);
  }

  function matchShisenshoPair(a, b, path) {
    state.busy = true;
    clearHints();
    state.selectedId = null;
    var gained = applyScoreOnMatch();
    state.history.push({ mode: 'shisensho', tiles: [a, b], gained: gained });

    var elA = state.tileEls[a.id];
    var elB = state.tileEls[b.id];
    if (elA) elA.classList.add('is-matching');
    if (elB) elB.classList.add('is-matching');
    drawShisenshoPath(path);
    AudioFX.playMatch(state.combo);

    setTimeout(function () {
      state.ssGrid[a.r][a.c] = null;
      state.ssGrid[b.r][b.c] = null;
      if (elA) elA.style.display = 'none';
      if (elB) elB.style.display = 'none';
      if (elA) elA.classList.remove('is-matching');
      if (elB) elB.classList.remove('is-matching');
      clearPathOverlay();
      state.busy = false;
      refreshShisenshoTileStates();
      updateHud();
      checkVictory();
    }, SHISENSHO_PATH_MS);
  }

  function handleUndo() {
    if (state.busy || state.history.length === 0) return;
    AudioFX.unlock();
    var entry = state.history.pop();
    clearHints();
    state.selectedId = null;
    state.score = Math.max(0, state.score - entry.gained);
    state.combo = 0;
    state.lastMatchAt = 0;
    state.undosUsed += 1;

    if (state.cleared) {
      state.cleared = false;
      dom.modalClear.hidden = true;
    }

    if (entry.mode === 'shanghai') {
      for (var i = 0; i < state.shTiles.length; i++) {
        if (entry.ids.indexOf(state.shTiles[i].id) !== -1) {
          state.shTiles[i].removed = false;
        }
      }
      refreshShanghaiTileStates();
    } else {
      for (var j = 0; j < entry.tiles.length; j++) {
        var t = entry.tiles[j];
        state.ssGrid[t.r][t.c] = t;
        var el = state.tileEls[t.id];
        if (el) el.style.display = 'flex';
      }
      refreshShisenshoTileStates();
    }

    AudioFX.playUndo();
    updateHud();
  }

  function handleHint() {
    if (state.busy || state.cleared) return;
    AudioFX.unlock();
    var pairs = state.lastPairs;
    if (!pairs || pairs.length === 0) {
      AudioFX.playError();
      showToast('取れるペアがありません。シャッフルをお試しください', 1600);
      return;
    }

    var pick = pairs[Math.floor(Math.random() * pairs.length)];
    clearHints();
    state.selectedId = null;

    if (state.mode === 'shanghai') {
      state.hintIds = [pick[0].id, pick[1].id];
      refreshShanghaiTileStates();
    } else {
      state.hintIds = [pick.a.id, pick.b.id];
      refreshShisenshoTileStates();
      drawShisenshoPath(pick.path);
      setTimeout(function () {
        if (!state.busy && state.hintIds.length > 0) {
          clearPathOverlay();
        }
      }, 950);
    }

    AudioFX.playHint();
    startTimerIfNeeded();
  }

  function handleShuffle() {
    if (state.busy || state.cleared || state.shufflesLeft <= 0) return;
    AudioFX.unlock();
    if (getActiveCount() < 2) return;

    clearHints();
    state.selectedId = null;
    clearPathOverlay();

    var ok = false;
    if (state.mode === 'shanghai') {
      var active = state.shTiles.filter(function (t) { return !t.removed; });
      ok = Shanghai.shuffleRemaining(active);
      renderShanghaiBoard();
    } else {
      ok = Shisensho.shuffleRemaining(state.ssGrid, state.ssRows, state.ssCols);
      renderShisenshoBoard();
    }

    state.shufflesLeft -= 1;
    state.shufflesUsed += 1;
    state.combo = 0;
    state.lastMatchAt = 0;
    state.history = [];
    AudioFX.playShuffle();
    showToast(ok ? '残り牌をシャッフルしました' : 'シャッフル完了（ペアが見つかりませんでした）', 1400);
    updateHud();
  }

  function startNewGame(mode, layoutId) {
    stopTimer();
    clearPathOverlay();
    dom.modalClear.hidden = true;
    dom.deadlockBanner.hidden = true;

    if (mode) state.mode = mode;
    if (layoutId) state.layoutId = layoutId;
    if (state.mode === 'shanghai') {
      state.layoutId = Shanghai.getLayout(state.layoutId).id;
    }
    writeStorage(STORAGE_MODE, state.mode);
    writeStorage(STORAGE_LAYOUT + '_' + state.mode, state.layoutId);

    updateModeTabs();
    populateLayoutSelect();
    updateStagePickerButton();
    resetZoom();

    state.selectedId = null;
    state.hintIds = [];
    state.history = [];
    state.shufflesLeft = MAX_SHUFFLES;
    state.shufflesUsed = 0;
    state.undosUsed = 0;
    state.score = 0;
    state.combo = 0;
    state.lastMatchAt = 0;
    state.elapsedSec = 0;
    state.timerStarted = false;
    state.busy = false;
    state.cleared = false;

    if (state.mode === 'shanghai') {
      var shBoard = Shanghai.generateBoard(state.layoutId);
      state.shTiles = shBoard.tiles;
      renderShanghaiBoard();
    } else {
      var ssBoard = Shisensho.generateBoard(state.layoutId);
      state.ssRows = ssBoard.rows;
      state.ssCols = ssBoard.cols;
      state.ssGrid = ssBoard.grid;
      renderShisenshoBoard();
    }

    updateHud();
  }

  /* ---------- 全画面・PWAインストール ---------- */
  function isIos() {
    var ua = navigator.userAgent || '';
    return /iP(hone|ad|od)/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  }

  function isStandalone() {
    return (global.matchMedia && global.matchMedia('(display-mode: standalone)').matches) ||
      (global.matchMedia && global.matchMedia('(display-mode: fullscreen)').matches) ||
      navigator.standalone === true;
  }

  function handleFullscreen() {
    var doc = document;
    var el = doc.documentElement;
    var fsEl = doc.fullscreenElement || doc.webkitFullscreenElement;
    if (fsEl) {
      if (doc.exitFullscreen) doc.exitFullscreen().catch(function () {});
      else if (doc.webkitExitFullscreen) doc.webkitExitFullscreen();
      return;
    }

    if (el.requestFullscreen) {
      el.requestFullscreen().catch(function () {
        if (isIos() && !isStandalone()) dom.modalIosFs.hidden = false;
      });
    } else if (el.webkitRequestFullscreen) {
      try {
        el.webkitRequestFullscreen();
      } catch (e) {
        if (isIos() && !isStandalone()) dom.modalIosFs.hidden = false;
      }
    } else if (isIos() && !isStandalone()) {
      dom.modalIosFs.hidden = false;
    } else {
      showToast('このブラウザは全画面APIに対応していません', 1800);
    }
  }

  function setupInstallPrompt() {
    var triggerInstall = function () {
      if (!state.deferredInstallPrompt) return;
      state.deferredInstallPrompt.prompt();
      state.deferredInstallPrompt.userChoice.then(function () {
        state.deferredInstallPrompt = null;
        dom.btnInstall.hidden = true;
        if (dom.btnTitleInstall) dom.btnTitleInstall.hidden = true;
      }).catch(function () {});
    };

    global.addEventListener('beforeinstallprompt', function (e) {
      e.preventDefault();
      state.deferredInstallPrompt = e;
      dom.btnInstall.hidden = false;
      if (dom.btnTitleInstall) dom.btnTitleInstall.hidden = false;
    });

    global.addEventListener('appinstalled', function () {
      state.deferredInstallPrompt = null;
      dom.btnInstall.hidden = true;
      if (dom.btnTitleInstall) dom.btnTitleInstall.hidden = true;
      showToast('アプリをインストールしました', 1800);
    });

    dom.btnInstall.addEventListener('click', triggerInstall);
    if (dom.btnTitleInstall) {
      dom.btnTitleInstall.addEventListener('click', triggerInstall);
    }
  }

  /* ---------- 診断用セルフテスト（?selftest=1 のときのみ） ---------- */
  function runSelfTestIfRequested() {
    if (!global.location || global.location.search.indexOf('selftest=1') === -1) return;

    var shResult = Shanghai.validateAllLayouts();

    /* 花牌・季節牌クロスマッチ判定 */
    var flowerOk = Tiles.canMatch({ id: 'f1', matchGroup: 'flower' }, { id: 'f3', matchGroup: 'flower' }) === true;
    var seasonOk = Tiles.canMatch({ id: 'q2', matchGroup: 'season' }, { id: 'q4', matchGroup: 'season' }) === true;
    var crossRejectOk = Tiles.canMatch({ id: 'f1', matchGroup: 'flower' }, { id: 'q1', matchGroup: 'season' }) === false;

    /* 四川省 BFS 0/1/2折れ・外周経由・3折れ拒否テスト */
    function makeGrid(rows, cols) {
      var g = [];
      for (var r = 0; r < rows + 2; r++) {
        var row = [];
        for (var c = 0; c < cols + 2; c++) row.push(null);
        g.push(row);
      }
      return g;
    }
    var g = makeGrid(4, 4);
    var tA = { id: 'a', matchGroup: 'm1' };
    var tB = { id: 'b', matchGroup: 'm1' };
    var blk = { id: 'x', matchGroup: 'p1' };

    g[1][1] = tA; g[1][3] = tB;
    var p0 = Shisensho.findPath(g, 4, 4, 1, 1, 1, 3);

    g = makeGrid(4, 4);
    g[1][1] = tA; g[2][3] = tB; g[1][3] = blk;
    var p1 = Shisensho.findPath(g, 4, 4, 1, 1, 2, 3);

    /* 外周（row=0）経由の2回折れ */
    g = makeGrid(4, 4);
    g[1][1] = tA; g[1][4] = tB; g[1][2] = blk; g[1][3] = blk;
    var p2Outer = Shisensho.findPath(g, 4, 4, 1, 1, 1, 4);
    var outerUsed = !!(p2Outer && p2Outer.some(function (pt) { return pt.r === 0; }));

    /* 3回折れ以上しか存在しないケースは null になること */
    g = makeGrid(5, 5);
    g[2][2] = tA; g[4][4] = tB;
    g[2][1] = blk; g[2][3] = blk; g[1][2] = blk; /* (2,2)の上・左・右を塞ぐ */
    g[3][3] = blk; g[4][3] = blk; g[5][3] = blk; /* 下の列を壁で塞ぐ */
    g[3][4] = blk; g[4][5] = blk; g[5][4] = blk; /* 周囲封鎖 */
    var p3Blocked = Shisensho.findPath(g, 5, 5, 2, 2, 4, 4);

    var report = {
      shanghaiLayouts: shResult,
      tiles: { flowerOk: flowerOk, seasonOk: seasonOk, crossRejectOk: crossRejectOk },
      shisensho: {
        straight0Turn: !!(p0 && p0.length === 2),
        corner1Turn: !!(p1 && p1.length === 3),
        outer2Turn: outerUsed,
        blocked3TurnNull: p3Blocked === null
      }
    };
    report.ALL_PASS = shResult.failed === 0 &&
      shResult.total === 100 &&
      flowerOk && seasonOk && crossRejectOk &&
      report.shisensho.straight0Turn &&
      report.shisensho.corner1Turn &&
      report.shisensho.outer2Turn &&
      report.shisensho.blocked3TurnNull;

    var pre = document.createElement('pre');
    pre.id = 'selftest-report';
    pre.className = 'selftest-overlay';
    if (!report.ALL_PASS) {
      pre.style.color = '#fca5a5';
      pre.style.borderColor = '#ef4444';
    }
    pre.textContent = JSON.stringify(report, null, 2);
    document.body.appendChild(pre);
  }

  /* ---------- リサイズ追従 ---------- */
  function relayoutCurrentBoard() {
    if (state.mode === 'shanghai') layoutShanghaiTiles();
    else layoutShisenshoTiles();
  }

  function bindEvents() {
    dom.tabShanghai.addEventListener('click', function () {
      if (state.mode === 'shanghai') return;
      AudioFX.unlock();
      var saved = readStorage(STORAGE_LAYOUT + '_shanghai', 'turtle');
      startNewGame('shanghai', saved);
    });

    dom.tabShisensho.addEventListener('click', function () {
      if (state.mode === 'shisensho') return;
      AudioFX.unlock();
      var saved = readStorage(STORAGE_LAYOUT + '_shisensho', 'compact');
      startNewGame('shisensho', saved);
    });

    dom.btnStagePicker.addEventListener('click', function () {
      AudioFX.unlock();
      openStageGallery();
    });

    dom.btnStageRandom.addEventListener('click', function () {
      AudioFX.unlock();
      dom.modalStages.hidden = true;
      startNewGame('shanghai', ShanghaiLayouts.getRandomLayoutId(state.layoutId));
      if (state.onTitle) closeTitleScreen();
    });

    dom.btnHome.addEventListener('click', function () {
      AudioFX.unlock();
      openTitleScreen();
    });

    dom.btnTitleResume.addEventListener('click', function () {
      AudioFX.unlock();
      AudioFX.playSelect();
      closeTitleScreen();
    });

    dom.btnTitleShanghai.addEventListener('click', function () {
      AudioFX.unlock();
      AudioFX.playSelect();
      var saved = readStorage(STORAGE_LAYOUT + '_shanghai', 'turtle');
      startNewGame('shanghai', saved);
      closeTitleScreen();
    });

    dom.btnTitleStages.addEventListener('click', function () {
      AudioFX.unlock();
      openStageGallery();
    });

    for (var sp = 0; sp < dom.titleSizePills.length; sp++) {
      dom.titleSizePills[sp].addEventListener('click', function () {
        AudioFX.unlock();
        state.titleSsLayout = this.getAttribute('data-ss-layout') || 'compact';
        updateTitleSizePills();
        AudioFX.playSelect();
      });
    }

    dom.btnTitleShisensho.addEventListener('click', function () {
      AudioFX.unlock();
      AudioFX.playSelect();
      startNewGame('shisensho', state.titleSsLayout);
      closeTitleScreen();
    });

    var toggleThemeHandler = function () {
      AudioFX.unlock();
      applyTheme(state.theme === 'classic' ? 'indigo' : 'classic');
      showToast(state.theme === 'classic' ? 'クラシック緑マット' : 'ダーク藍マット', 1100);
    };

    var toggleMuteHandler = function () {
      AudioFX.unlock();
      AudioFX.toggleMute();
      updateMuteIcon();
      if (!AudioFX.isMuted()) AudioFX.playSelect();
    };

    var openInfoHandler = function () {
      dom.infoVersion.textContent = PaiPuzzle.VERSION || '0.3.0';
      dom.infoBuild.textContent = PaiPuzzle.BUILD_ID || '-';
      dom.modalInfo.hidden = false;
    };

    dom.btnTitleTheme.addEventListener('click', toggleThemeHandler);
    dom.btnTitleMute.addEventListener('click', toggleMuteHandler);
    dom.btnTitleFullscreen.addEventListener('click', function () {
      AudioFX.unlock();
      handleFullscreen();
    });
    dom.btnTitleInfo.addEventListener('click', openInfoHandler);

    dom.layoutSelect.addEventListener('change', function () {
      AudioFX.unlock();
      startNewGame(state.mode, dom.layoutSelect.value);
    });

    dom.btnTheme.addEventListener('click', toggleThemeHandler);

    dom.btnMute.addEventListener('click', toggleMuteHandler);

    dom.btnFullscreen.addEventListener('click', function () {
      AudioFX.unlock();
      handleFullscreen();
    });

    dom.btnUndo.addEventListener('click', handleUndo);
    dom.btnHint.addEventListener('click', handleHint);
    dom.btnShuffle.addEventListener('click', handleShuffle);
    dom.btnDeadlockShuffle.addEventListener('click', handleShuffle);

    dom.btnNew.addEventListener('click', function () {
      AudioFX.unlock();
      startNewGame(state.mode, state.layoutId);
      showToast('新しい盤面を開始しました', 1100);
    });

    dom.btnClearNext.addEventListener('click', function () {
      startNewGame('shanghai', ShanghaiLayouts.getNextLayoutId(state.layoutId));
    });

    dom.btnClearAgain.addEventListener('click', function () {
      startNewGame(state.mode, state.layoutId);
    });

    dom.btnClearSwitch.addEventListener('click', function () {
      var nextMode = state.mode === 'shanghai' ? 'shisensho' : 'shanghai';
      var saved = readStorage(STORAGE_LAYOUT + '_' + nextMode, nextMode === 'shanghai' ? 'turtle' : 'compact');
      startNewGame(nextMode, saved);
    });

    dom.btnInfo.addEventListener('click', openInfoHandler);

    dom.btnClearCache.addEventListener('click', function () {
      dom.btnClearCache.disabled = true;
      dom.btnClearCache.textContent = '削除中...';
      forceClearCacheAndReload();
    });

    var closeBtns = document.querySelectorAll('[data-close-modal]');
    for (var i = 0; i < closeBtns.length; i++) {
      closeBtns[i].addEventListener('click', function () {
        var targetId = this.getAttribute('data-close-modal');
        var modal = $(targetId);
        if (modal) modal.hidden = true;
      });
    }

    [dom.modalStages, dom.modalInfo, dom.modalIosFs].forEach(function (modal) {
      modal.addEventListener('click', function (e) {
        if (e.target === modal) modal.hidden = true;
      });
    });

    var resizeTimer = null;
    var onResize = function () {
      if (resizeTimer) clearTimeout(resizeTimer);
      resizeTimer = setTimeout(relayoutCurrentBoard, 40);
    };

    if ('ResizeObserver' in global) {
      var ro = new ResizeObserver(onResize);
      ro.observe(dom.boardStage);
    }
    global.addEventListener('resize', onResize);
    global.addEventListener('orientationchange', function () {
      resetZoom();
      setTimeout(relayoutCurrentBoard, 120);
      setTimeout(relayoutCurrentBoard, 320);
    });
  }

  function init() {
    bindDom();
    installGestureGuards();
    setupBoardZoomAndPan();
    setupServiceWorkerAndCacheGuard();
    setupInstallPrompt();

    var savedTheme = readStorage(STORAGE_THEME, 'classic');
    applyTheme(savedTheme);
    updateMuteIcon();

    var initialMode = readStorage(STORAGE_MODE, 'shanghai');
    if (initialMode !== 'shanghai' && initialMode !== 'shisensho') initialMode = 'shanghai';
    var defaultLayout = initialMode === 'shanghai' ? 'turtle' : 'compact';
    var initialLayout = readStorage(STORAGE_LAYOUT + '_' + initialMode, defaultLayout);
    state.titleSsLayout = readStorage(STORAGE_LAYOUT + '_shisensho', 'compact');

    renderTitleArtwork();
    bindEvents();
    startNewGame(initialMode, initialLayout);
    openTitleScreen();
    runSelfTestIfRequested();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})(window);
