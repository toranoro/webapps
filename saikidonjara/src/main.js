(function (global) {
  'use strict';

  var NS = (global.SaikiDonjara = global.SaikiDonjara || {});
  var Tiles = NS.Tiles;
  var Yaku = NS.Yaku;
  var AI = NS.AI;
  var AudioFX = NS.Audio;

  var APP_VERSION = '20270102-180856';
  var STORAGE_VERSION_KEY = 'saiki_donjara_version';
  var STORAGE_SETTINGS_KEY = 'saiki_donjara_settings';
  var STORAGE_STATS_KEY = 'saiki_donjara_stats';

  var START_SCORE = 10000;
  var CPU_SEAT = 2;
  var ACTIVE_SEATS = [0, CPU_SEAT];

  var DEFAULT_SETTINGS = {
    deckPreset: 'random18', // 'random18' | 'full' | 'classic' | 'custom'
    customTileIds: Tiles.pickRandomTileIds(18),
    copies: 5,
    wildCount: 2,
    maxInnings: 5,          // 3 | 5
    allowPon: true,
    discardMode: 'confirm', // 'confirm' | 'instant'
    cpuSpeed: 'normal'      // 'fast' | 'normal' | 'slow'
  };

  var DEFAULT_STATS = {
    plays: 0,
    wins: 0,
    bestScore: 0,
    achievedYaku: {}
  };

  var settings = loadJSON(STORAGE_SETTINGS_KEY, DEFAULT_SETTINGS);
  // 旧 'balanced' 設定を 'random18' へ移行＆起動時は新しくランダム抽選
  if (settings.deckPreset === 'balanced' || !settings.deckPreset) {
    settings.deckPreset = 'random18';
    settings.customTileIds = Tiles.pickRandomTileIds(18);
  } else if (settings.deckPreset === 'random18') {
    settings.customTileIds = Tiles.pickRandomTileIds(18);
  }
  var stats = loadJSON(STORAGE_STATS_KEY, DEFAULT_STATS);
  if (!stats.achievedYaku || typeof stats.achievedYaku !== 'object') {
    stats.achievedYaku = {};
  }

  var state = {
    round: 1,
    inning: 1,
    half: 'top',       // 'top' (オモテ) | 'bottom' (ウラ)
    parentSeat: 0,     // 0 (あなた) | 2 (CPU)
    streak: 0,         // 親連荘回数
    dealer: 0,
    scores: [START_SCORE, 0, START_SCORE, 0],
    deck: [],
    hands: [[], [], [], []],
    melds: [[], [], [], []],
    discards: [[], [], [], []],
    turn: 0,
    // TITLE | DICE | INIT | PLAYER_DRAW | PLAYER_TURN | CPU_TURN | RESULT | MATCH_END
    phase: 'TITLE',
    selectedIndex: -1,
    drawnIndex: -1,
    lastDiscard: null, // { seat, tileId }
    chanceInfo: null,  // { canRon, canPon, tileId, fromSeat, ronResult }
    pendingNext: null, // { inning, half, parentSeat, streak }
    timerId: null,
    roundToken: 0,
    wildCountInRound: 2,
    activeTileIds: Tiles.DECK_PRESETS.random18.tileIds.slice(),
    copiesInRound: 5
  };

  var odometerValue = {
    'odometer-0': START_SCORE,
    'odometer-2': START_SCORE,
    'res-odometer-0': START_SCORE,
    'res-odometer-2': START_SCORE
  };

  var tempCustomSelection = [];
  var deferredInstallPrompt = null;
  var toastTimer = null;
  var calloutTimer = null;
  var tickTimers = [];

  function loadJSON(key, fallback) {
    try {
      var raw = localStorage.getItem(key);
      if (!raw) return Object.assign({}, fallback);
      return Object.assign({}, fallback, JSON.parse(raw));
    } catch (e) {
      return Object.assign({}, fallback);
    }
  }

  function saveJSON(key, obj) {
    try {
      localStorage.setItem(key, JSON.stringify(obj));
    } catch (e) {}
  }

  function el(id) {
    return document.getElementById(id);
  }

  function getActiveDeckConfig() {
    var presetKey = settings.deckPreset || 'random18';
    if (presetKey === 'balanced') presetKey = 'random18';
    if (presetKey === 'random18') {
      var rIds = Array.isArray(settings.customTileIds)
        ? settings.customTileIds.filter(function (id) { return Tiles.NORMAL_IDS.indexOf(id) >= 0; })
        : [];
      if (rIds.length !== 18) {
        rIds = Tiles.pickRandomTileIds(18);
        settings.customTileIds = rIds.slice();
      }
      return {
        preset: 'random18',
        tileIds: Tiles.sortHand(rIds),
        copies: Number(settings.copies) || 5,
        wildCount: Number.isFinite(Number(settings.wildCount)) ? Number(settings.wildCount) : 2
      };
    }
    if (presetKey !== 'custom' && Tiles.DECK_PRESETS[presetKey]) {
      var p = Tiles.DECK_PRESETS[presetKey];
      return {
        preset: presetKey,
        tileIds: Tiles.sortHand(p.tileIds.slice()),
        copies: Number(settings.copies) || p.copies,
        wildCount: Number.isFinite(Number(settings.wildCount)) ? Number(settings.wildCount) : p.wildCount
      };
    }
    var customIds = Array.isArray(settings.customTileIds)
      ? settings.customTileIds.filter(function (id) { return Tiles.NORMAL_IDS.indexOf(id) >= 0; })
      : [];
    if (customIds.length < 9) {
      customIds = Tiles.pickRandomTileIds(18);
    }
    return {
      preset: 'custom',
      tileIds: Tiles.sortHand(customIds),
      copies: Number(settings.copies) || 5,
      wildCount: Number.isFinite(Number(settings.wildCount)) ? Number(settings.wildCount) : 2
    };
  }

  function getPoolOpts() {
    return {
      tileIds: state.activeTileIds,
      includeWild: state.wildCountInRound > 0
    };
  }

  function getCpuDelay() {
    if (settings.cpuSpeed === 'fast') return 220;
    if (settings.cpuSpeed === 'slow') return 750;
    return 450;
  }

  function showToast(msg, ms) {
    var node = el('toast');
    if (!node) return;
    node.textContent = msg;
    node.classList.remove('hidden');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      node.classList.add('hidden');
    }, ms || 2200);
  }

  function showCallout(text) {
    var overlay = el('callout-overlay');
    var label = el('callout-text');
    if (!overlay || !label) return;
    label.textContent = text;
    overlay.classList.remove('hidden');
    label.style.animation = 'none';
    void label.offsetWidth;
    label.style.animation = '';
    if (calloutTimer) clearTimeout(calloutTimer);
    calloutTimer = setTimeout(function () {
      overlay.classList.add('hidden');
    }, 950);
  }

  var diceTimers = [];
  var DICE_GLYPHS = ['', '⚀', '⚁', '⚂', '⚃', '⚄', '⚅'];

  function clearDiceTimers() {
    while (diceTimers.length > 0) {
      clearTimeout(diceTimers.pop());
    }
    var overlay = el('dice-overlay');
    if (overlay) overlay.classList.add('hidden');
  }

  function getMaxInnings() {
    return Number(settings.maxInnings) === 3 ? 3 : 5;
  }

  function getInningShortLabel() {
    var maxI = getMaxInnings();
    var extra = state.inning > maxI ? '延' : '';
    var h = state.half === 'top' ? '表' : '裏';
    return extra + state.inning + h;
  }

  function getInningFullLabel() {
    var maxI = getMaxInnings();
    var extra = state.inning > maxI ? '延長' : '';
    var h = state.half === 'top' ? 'オモテ' : 'ウラ';
    return extra + state.inning + '回' + h;
  }

  function getParentBonusPts() {
    return 500;
  }

  function clearScheduled() {
    if (state.timerId !== null) {
      clearTimeout(state.timerId);
      state.timerId = null;
    }
  }

  function schedule(fn, delay) {
    clearScheduled();
    var token = state.roundToken;
    state.timerId = setTimeout(function () {
      state.timerId = null;
      if (token !== state.roundToken) return;
      fn();
    }, delay);
  }

  /* ========== 1桁目からクルクル回るオドメーター ========== */
  function ensureOdometerDOM(id) {
    var container = el(id);
    if (!container) return null;
    if (container.dataset.ready === '1') return container;

    container.innerHTML = '';
    // 5桁（10000の位〜1の位）、間にカンマ
    for (var pos = 4; pos >= 0; pos--) {
      var col = document.createElement('span');
      col.className = 'odo-col';
      col.dataset.pos = String(pos);
      var strip = document.createElement('span');
      strip.className = 'odo-strip';
      for (var d = 0; d <= 9; d++) {
        var digit = document.createElement('span');
        digit.className = 'odo-digit';
        digit.textContent = String(d);
        strip.appendChild(digit);
      }
      col.appendChild(strip);
      container.appendChild(col);
      if (pos === 3) {
        var sep = document.createElement('span');
        sep.className = 'odo-sep';
        sep.textContent = ',';
        container.appendChild(sep);
      }
    }
    container.dataset.ready = '1';
    return container;
  }

  function clearTickTimers() {
    while (tickTimers.length > 0) {
      clearTimeout(tickTimers.pop());
    }
  }

  function setOdometer(id, targetVal, animate, boxId, diffClass) {
    var container = ensureOdometerDOM(id);
    if (!container) return;

    var clamped = Math.max(0, Math.min(99999, Math.round(targetVal)));
    var str = String(clamped).padStart(5, '0');
    var firstNonZero = str.search(/[1-9]/);
    if (firstNonZero < 0) firstNonZero = 4; // 0のときは1の位だけ明るく

    var cols = container.querySelectorAll('.odo-col');
    var sep = container.querySelector('.odo-sep');
    if (sep) sep.style.visibility = clamped >= 1000 ? 'visible' : 'hidden';

    var prevVal = odometerValue[id];
    odometerValue[id] = clamped;

    var box = boxId ? el(boxId) : null;
    if (box && animate && diffClass) {
      box.classList.remove('is-gain', 'is-loss');
      void box.offsetWidth;
      box.classList.add(diffClass);
      setTimeout(function () {
        box.classList.remove(diffClass);
      }, 1150);
    }

    cols.forEach(function (col) {
      var pos = Number(col.dataset.pos); // 4..0
      var digitIndex = 4 - pos; // 0..4
      var digit = Number(str.charAt(digitIndex));
      var strip = col.firstElementChild;

      col.classList.toggle('is-lead-zero', digitIndex < firstNonZero);

      if (!animate || prevVal === clamped) {
        strip.style.transition = 'none';
        strip.style.transform = 'translateY(' + (-digit * 1.25) + 'em)';
        return;
      }

      // 1の位(pos=0)から順にクルクル回転開始！
      var delay = pos * 95;
      strip.style.transition = 'none';
      // 少し戻してからターゲットへ回すことで回転感を演出
      var prevStr = String(Math.max(0, Math.min(99999, prevVal))).padStart(5, '0');
      var oldDigit = Number(prevStr.charAt(digitIndex));
      strip.style.transform = 'translateY(' + (-oldDigit * 1.25) + 'em)';
      void strip.offsetHeight;

      strip.style.transition = 'transform 0.52s cubic-bezier(0.22, 1, 0.36, 1) ' + delay + 'ms';
      strip.style.transform = 'translateY(' + (-digit * 1.25) + 'em)';

      if (oldDigit !== digit) {
        tickTimers.push(setTimeout(function () {
          AudioFX.playTick();
        }, delay + 140));
      }
    });
  }

  function formatPts(n) {
    return Number(n || 0).toLocaleString('ja-JP');
  }

  /* ========== 厳格キャッシュ制御 & Service Worker ========== */
  function purgeAllCaches() {
    var tasks = [];
    if ('caches' in global && global.caches && global.caches.keys) {
      tasks.push(
        global.caches.keys().then(function (keys) {
          return Promise.all(keys.map(function (k) { return global.caches.delete(k); }));
        }).catch(function () {})
      );
    }
    if ('serviceWorker' in navigator && navigator.serviceWorker.controller) {
      try {
        navigator.serviceWorker.controller.postMessage({ type: 'PURGE_CACHES' });
      } catch (e) {}
    }
    return Promise.all(tasks);
  }

  function initServiceWorkerAndCachePolicy() {
    try {
      var prevVer = localStorage.getItem(STORAGE_VERSION_KEY);
      if (prevVer !== APP_VERSION) {
        purgeAllCaches();
        localStorage.setItem(STORAGE_VERSION_KEY, APP_VERSION);
      }
    } catch (e) {}

    if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
      navigator.serviceWorker.register('sw.js?v=' + encodeURIComponent(APP_VERSION), { updateViaCache: 'none' })
        .then(function (reg) { reg.update().catch(function () {}); })
        .catch(function () {});
    }

    var v1 = el('app-version-label');
    var v2 = el('license-version-label');
    if (v1) v1.textContent = APP_VERSION;
    if (v2) v2.textContent = APP_VERSION;
  }

  /* ========== 誤操作・ジェスチャ完全防止 ========== */
  function bindGestureProtection() {
    ['gesturestart', 'gesturechange', 'gestureend'].forEach(function (evName) {
      document.addEventListener(evName, function (e) { e.preventDefault(); }, { passive: false });
    });

    document.addEventListener('touchstart', function (e) {
      AudioFX.unlock();
      if (e.touches && e.touches.length > 1) e.preventDefault();
    }, { passive: false });

    document.addEventListener('touchmove', function (e) {
      if (e.touches && e.touches.length > 1) {
        e.preventDefault();
        return;
      }
      if (e.target && e.target.closest && e.target.closest('.scrollable-area')) return;
      e.preventDefault();
    }, { passive: false });

    document.addEventListener('dblclick', function (e) { e.preventDefault(); }, { passive: false });
    document.addEventListener('dragstart', function (e) { e.preventDefault(); });
    document.addEventListener('contextmenu', function (e) {
      if (!e.target || !e.target.closest || !e.target.closest('.scrollable-area')) {
        e.preventDefault();
      }
    });

    document.addEventListener('pointerdown', function () {
      AudioFX.unlock();
    }, { once: true });

    if (global.visualViewport) {
      global.visualViewport.addEventListener('resize', function () {
        document.documentElement.style.height = global.visualViewport.height + 'px';
      });
    }
    global.addEventListener('orientationchange', function () {
      setTimeout(function () {
        document.documentElement.style.height = '';
        renderAll();
      }, 150);
    });
  }

  /* ========== PWAインストール & 全画面表示 ========== */
  function isIosSafari() {
    var ua = navigator.userAgent || '';
    return /iP(ad|hone|od)/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  }

  function isStandalone() {
    return (global.matchMedia && global.matchMedia('(display-mode: standalone)').matches) ||
           (global.matchMedia && global.matchMedia('(display-mode: fullscreen)').matches) ||
           navigator.standalone === true;
  }

  function initInstallAndFullscreen() {
    var btnInstall = el('btn-install');
    var btnTitleInstall = el('btn-title-install');
    var btnFs = el('btn-fullscreen');
    var btnTitleFs = el('btn-title-fullscreen');

    function setInstallButtonsVisible(visible) {
      [btnInstall, btnTitleInstall].forEach(function (b) {
        if (b) b.classList.toggle('hidden', !visible);
      });
    }

    function triggerInstall() {
      if (deferredInstallPrompt) {
        deferredInstallPrompt.prompt();
        deferredInstallPrompt.userChoice.then(function () {
          deferredInstallPrompt = null;
          setInstallButtonsVisible(false);
        }).catch(function () {});
      } else if (isIosSafari()) {
        openModal('modal-ios-guide');
      }
    }

    function triggerFullscreen() {
      closeDrawer();
      if (isStandalone()) {
        showToast('すでに全画面モードで実行中です');
        return;
      }
      var docEl = document.documentElement;
      var fsEl = document.fullscreenElement || document.webkitFullscreenElement;
      if (fsEl) {
        var exit = document.exitFullscreen || document.webkitExitFullscreen;
        if (exit) exit.call(document).catch(function () {});
      } else if (docEl.requestFullscreen) {
        docEl.requestFullscreen().catch(function () {
          if (isIosSafari()) openModal('modal-ios-guide');
          else showToast('このブラウザでは全画面表示を利用できません');
        });
      } else if (docEl.webkitRequestFullscreen) {
        try { docEl.webkitRequestFullscreen(); } catch (e) { openModal('modal-ios-guide'); }
      } else if (isIosSafari()) {
        openModal('modal-ios-guide');
      } else {
        showToast('ブラウザメニューから全画面表示をお試しください');
      }
    }

    global.addEventListener('beforeinstallprompt', function (e) {
      e.preventDefault();
      deferredInstallPrompt = e;
      if (!isStandalone()) setInstallButtonsVisible(true);
    });

    global.addEventListener('appinstalled', function () {
      deferredInstallPrompt = null;
      setInstallButtonsVisible(false);
      showToast('アプリを導入しました！');
    });

    if (btnInstall) btnInstall.addEventListener('click', triggerInstall);
    if (btnTitleInstall) btnTitleInstall.addEventListener('click', triggerInstall);
    if (btnFs) btnFs.addEventListener('click', triggerFullscreen);
    if (btnTitleFs) btnTitleFs.addEventListener('click', triggerFullscreen);

    if (isIosSafari() && !isStandalone()) setInstallButtonsVisible(true);
  }

  /* ========== ドロワー & モーダル管理 ========== */
  function isAnyOverlayOpen() {
    var drawerOpen = !el('drawer-backdrop').classList.contains('hidden');
    if (drawerOpen) return true;
    var modals = document.querySelectorAll('.modal-backdrop');
    for (var i = 0; i < modals.length; i++) {
      if (!modals[i].classList.contains('hidden')) return true;
    }
    return false;
  }

  function openDrawer() {
    el('drawer-backdrop').classList.remove('hidden');
    el('btn-drawer').setAttribute('aria-expanded', 'true');
  }

  function closeDrawer() {
    el('drawer-backdrop').classList.add('hidden');
    el('btn-drawer').setAttribute('aria-expanded', 'false');
  }

  function openModal(id) {
    closeDrawer();
    var node = el(id);
    if (!node) return;
    node.classList.remove('hidden');
    if (id === 'modal-help') renderHelpContent();
    else if (id === 'modal-settings') syncSettingsUI();
    else if (id === 'modal-active-tiles') renderActiveTilesModal();
  }

  function closeModal(id) {
    var node = el(id);
    if (node) node.classList.add('hidden');
  }

  function closeAllModals() {
    closeDrawer();
    document.querySelectorAll('.modal-backdrop').forEach(function (m) {
      m.classList.add('hidden');
    });
  }

  /* ========== タイトル画面 & 牌セット選択 ========== */
  function applyDeckPreset(presetKey) {
    if (presetKey === 'custom') {
      openDeckPickerModal();
      return;
    }
    if (presetKey === 'balanced') presetKey = 'random18';
    var p = Tiles.DECK_PRESETS[presetKey] || Tiles.DECK_PRESETS.random18;
    var wasSame = settings.deckPreset === p.id;
    settings.deckPreset = p.id;
    settings.customTileIds = p.isRandom ? Tiles.pickRandomTileIds(p.randomCount || 18) : p.tileIds.slice();
    settings.copies = p.copies;
    settings.wildCount = p.wildCount;
    saveJSON(STORAGE_SETTINGS_KEY, settings);
    syncSettingsUI();
    renderTitleScreen();
    if (p.isRandom && wasSame) {
      showToast('18種をランダムに選び直しました！', 1600);
    } else if (p.isRandom) {
      showToast('全36種からランダム18種を選びました！', 1700);
    } else {
      showToast(p.name + ' に設定しました', 1700);
    }
  }

  function renderActiveTilesModal() {
    var cfg = getActiveDeckConfig();
    var titleEl = el('active-tiles-title');
    var summaryEl = el('active-tiles-summary');
    var gridRoot = el('active-tiles-grid');
    if (!gridRoot) return;

    if (titleEl) titleEl.textContent = 'この試合で出てくる牌（全' + cfg.tileIds.length + '種）';
    if (summaryEl) {
      summaryEl.textContent =
        '通常牌 ' + cfg.tileIds.length + '種 × 各' + cfg.copies + '枚' +
        (cfg.wildCount > 0 ? ' ＋ 万能牌 ' + cfg.wildCount + '枚（豊後水道・祖母傾大崩・番匠川から選出）' : '（万能牌なし）') +
        ' ＝ 計 ' + (cfg.tileIds.length * cfg.copies + cfg.wildCount) + '枚';
    }

    gridRoot.innerHTML = '';
    var idSet = {};
    cfg.tileIds.forEach(function (id) { idSet[id] = true; });

    var groups = [
      { title: '旧9地域', list: Tiles.REGIONS.filter(function (t) { return idSet[t.id]; }) },
      { title: '名物・グルメ', list: Tiles.MEIBUTSU_TILES.filter(function (t) { return idSet[t.id]; }) },
      { title: '名所・スポット・島', list: Tiles.MEISHO_TILES.filter(function (t) { return idSet[t.id]; }) }
    ];
    if (cfg.wildCount > 0) {
      groups.push({ title: 'オールマイティ候補（3種から' + cfg.wildCount + '枚）', list: Tiles.WILD_TILES });
    }

    groups.forEach(function (grp) {
      if (grp.list.length === 0) return;
      var heading = document.createElement('h3');
      heading.className = 'catalog-group-title';
      heading.textContent = grp.title + '（' + grp.list.length + '種）';
      gridRoot.appendChild(heading);

      var grid = document.createElement('div');
      grid.className = 'active-tiles-grid';
      grp.list.forEach(function (t) {
        var card = document.createElement('div');
        card.className = 'active-tile-chip';
        card.appendChild(Tiles.createTileNode(t.id, {}));
        var lbl = document.createElement('span');
        lbl.textContent = t.tileLabel || t.name;
        card.appendChild(lbl);
        grid.appendChild(card);
      });
      gridRoot.appendChild(grid);
    });
  }

  function renderTitleScreen() {
    var cfg = getActiveDeckConfig();
    var ids = cfg.tileIds;
    var strip = el('title-tile-strip');
    var caption = el('title-tile-caption');
    var allBtn = el('btn-title-all-tiles');

    if (strip) {
      strip.innerHTML = '';
      var isSingle = ids.length <= 10;
      var isDense = ids.length > 18;
      var isMedium = ids.length > 10 && ids.length <= 18;
      strip.className = 'title-tile-strip' + (isSingle ? ' is-single' : isDense ? ' is-dense' : isMedium ? ' is-medium' : '');

      var rows = [];
      if (isSingle) {
        rows.push(ids);
      } else {
        var half = Math.ceil(ids.length / 2);
        rows.push(ids.slice(0, half));
        rows.push(ids.slice(half));
      }

      rows.forEach(function (rowIds) {
        var rowEl = document.createElement('div');
        rowEl.className = 'title-tile-row';
        rowIds.forEach(function (id, idx) {
          var node = Tiles.createTileNode(id, {});
          node.style.zIndex = String(idx + 1);
          rowEl.appendChild(node);
        });
        strip.appendChild(rowEl);
      });

      // 実際に2列から溢れそうか／29種など多い場合は「全部の種類を見る」ボタンを表示
      if (allBtn) {
        var shouldShowBtn = ids.length > 18;
        allBtn.textContent = '全部の種類を見る（' + ids.length + '種）';
        allBtn.classList.toggle('hidden', !shouldShowBtn);
        setTimeout(function () {
          if (!strip || !allBtn) return;
          if (ids.length > 18) return;
          var overflows = strip.scrollWidth > strip.clientWidth + 2;
          var rowEls = strip.querySelectorAll('.title-tile-row');
          for (var i = 0; i < rowEls.length; i++) {
            if (rowEls[i].scrollWidth > rowEls[i].clientWidth + 2) overflows = true;
          }
          if (overflows) allBtn.classList.remove('hidden');
        }, 0);
      }
    }

    if (caption) {
      var labelPrefix = cfg.preset === 'random18'
        ? 'ランダム18種'
        : cfg.preset === 'full'
          ? '全36種'
          : cfg.preset === 'classic'
            ? '旧9地域'
            : 'カスタム' + ids.length + '種';
      caption.textContent =
        labelPrefix + ' × ' + cfg.copies + '枚' + (cfg.wildCount > 0 ? ' ＋ 万能' + cfg.wildCount + '枚' : '') +
        (cfg.preset === 'random18' ? '（再タップで引き直し）' : '');
    }

    var presetKey = cfg.preset;
    document.querySelectorAll('.title-deck-pill').forEach(function (pill) {
      pill.classList.toggle('is-selected', pill.getAttribute('data-deck-preset') === presetKey);
    });
    var customBtn = el('btn-title-custom-deck');
    if (customBtn) {
      customBtn.textContent = presetKey === 'custom' ? 'カスタム(' + ids.length + ')' : 'カスタム';
    }

    var maxI = getMaxInnings();
    document.querySelectorAll('.title-innings-pill').forEach(function (pill) {
      pill.classList.toggle('is-selected', Number(pill.getAttribute('data-max-innings')) === maxI);
    });

    var statsEl = el('title-stats');
    if (statsEl) {
      var achievedKinds = Object.keys(stats.achievedYaku).length;
      if (stats.plays > 0) {
        statsEl.textContent =
          '戦績：勝負 ' + stats.plays + '回 ／ 勝ち ' + stats.wins + '回 ／ 最高役 ' + formatPts(stats.bestScore) + '点 ／ 達成役 ' + achievedKinds + '/' + Yaku.YAKU_LIST.length;
      } else {
        statsEl.textContent = 'お互い10,000点持ち。佐伯の牌を揃えて「できたで！」「もろうた！」';
      }
    }
  }

  function showTitleScreen() {
    clearScheduled();
    clearTickTimers();
    clearDiceTimers();
    state.roundToken++;
    state.phase = 'TITLE';
    closeAllModals();
    renderTitleScreen();
    el('title-screen').classList.remove('hidden');
  }

  function runDiceRollForParent(token) {
    var overlay = el('dice-overlay');
    var faceP = el('dice-face-player');
    var faceC = el('dice-face-cpu');
    var statusEl = el('dice-status');
    if (!overlay || !faceP || !faceC || !statusEl) {
      state.parentSeat = 0;
      startNewRound(0);
      return;
    }

    clearDiceTimers();
    state.phase = 'DICE';
    overlay.classList.remove('hidden');
    faceP.classList.remove('is-win');
    faceC.classList.remove('is-win');
    faceP.classList.add('is-rolling');
    faceC.classList.add('is-rolling');
    statusEl.textContent = 'ふっとるよ〜…';

    var ticks = 0;
    function stepRoll() {
      if (token !== state.roundToken) return;
      ticks++;
      var dp = 1 + Math.floor(Math.random() * 6);
      var dc = 1 + Math.floor(Math.random() * 6);
      faceP.textContent = DICE_GLYPHS[dp];
      faceC.textContent = DICE_GLYPHS[dc];
      AudioFX.playTick();

      if (ticks < 8) {
        diceTimers.push(setTimeout(stepRoll, 95));
        return;
      }

      faceP.classList.remove('is-rolling');
      faceC.classList.remove('is-rolling');

      if (dp === dc) {
        statusEl.textContent = 'あいこじゃ！振り直し！';
        diceTimers.push(setTimeout(function () {
          if (token !== state.roundToken) return;
          runDiceRollForParent(token);
        }, 620));
        return;
      }

      var winner = dp > dc ? 0 : CPU_SEAT;
      state.parentSeat = winner;
      if (winner === 0) {
        faceP.classList.add('is-win');
        statusEl.textContent = 'あなたが 1回オモテの親（先攻）やで！';
      } else {
        faceC.classList.add('is-win');
        statusEl.textContent = 'CPUが 1回オモテの親（先攻）やで！';
      }

      diceTimers.push(setTimeout(function () {
        if (token !== state.roundToken) return;
        overlay.classList.add('hidden');
        startNewRound(winner);
      }, 920));
    }

    diceTimers.push(setTimeout(stepRoll, 80));
  }

  function startNewMatch() {
    AudioFX.unlock();
    AudioFX.playSelect();
    clearScheduled();
    clearTickTimers();
    clearDiceTimers();
    state.roundToken++;
    el('title-screen').classList.add('hidden');
    state.round = 1;
    state.inning = 1;
    state.half = 'top';
    state.streak = 0;
    state.pendingNext = null;
    state.scores = [START_SCORE, 0, START_SCORE, 0];
    setOdometer('odometer-0', START_SCORE, false);
    setOdometer('odometer-2', START_SCORE, false);
    setOdometer('res-odometer-0', START_SCORE, false);
    setOdometer('res-odometer-2', START_SCORE, false);
    runDiceRollForParent(state.roundToken);
  }

  /* ========== ゲーム進行ロジック（2人打ち・手動ツモ・気づき制） ========== */
  function startNewRound(nextDealer) {
    clearScheduled();
    clearTickTimers();
    state.roundToken++;
    closeAllModals();

    if (nextDealer === 0 || nextDealer === CPU_SEAT) {
      state.dealer = nextDealer;
    }

    var deckCfg = getActiveDeckConfig();
    state.activeTileIds = deckCfg.tileIds.slice();
    state.copiesInRound = deckCfg.copies;
    state.wildCountInRound = deckCfg.wildCount;
    state.deck = Tiles.buildDeck(deckCfg);

    state.hands = [[], [], [], []];
    state.melds = [[], [], [], []];
    state.discards = [[], [], [], []];
    state.selectedIndex = -1;
    state.drawnIndex = -1;
    state.lastDiscard = null;
    state.chanceInfo = null;

    // お互い8枚ずつ配牌＆自動整列
    for (var i = 0; i < 8; i++) {
      state.hands[0].push(state.deck.pop());
      state.hands[CPU_SEAT].push(state.deck.pop());
    }
    state.hands[0] = Tiles.sortHand(state.hands[0]);
    state.hands[CPU_SEAT] = Tiles.sortHand(state.hands[CPU_SEAT]);

    state.turn = state.dealer;
    state.phase = 'INIT';
    renderAll();

    schedule(function () {
      if (state.dealer === 0) {
        enterPlayerDrawPhase(null);
      } else {
        beginCpuTurn();
      }
    }, 260);
  }

  function enterPlayerDrawPhase(chance) {
    state.turn = 0;
    state.phase = 'PLAYER_DRAW';
    state.selectedIndex = -1;
    state.drawnIndex = -1;
    state.chanceInfo = chance || null;
    renderAll();
  }

  function playerDrawFromDeck() {
    if (state.phase !== 'PLAYER_DRAW') return;
    AudioFX.unlock();

    // チャンスを見逃して引いた場合はそのままパス
    state.chanceInfo = null;

    if (state.deck.length === 0) {
      handleDrawGame();
      return;
    }

    var drawn = state.deck.pop();
    state.hands[0].push(drawn);
    state.drawnIndex = state.hands[0].length - 1;
    state.selectedIndex = state.drawnIndex; // キーボード派に便利：引いた牌に赤▼
    state.phase = 'PLAYER_TURN';
    AudioFX.playDraw();
    renderAll();
  }

  function claimChanceWithSpaceOrTap() {
    if (state.phase !== 'PLAYER_DRAW' || !state.chanceInfo) return;
    AudioFX.unlock();
    var ch = state.chanceInfo;
    state.chanceInfo = null;

    // 上がれる場合は「もろうた！」を優先、そうでなければ「くーださい」
    if (ch.canRon && ch.ronResult) {
      handleWin(0, 'もろうた！', ch.ronResult, { fromSeat: ch.fromSeat, tileId: ch.tileId });
      return;
    }
    if (ch.canPon) {
      performPon(0, ch.fromSeat, ch.tileId);
    }
  }

  function playerTryTsumo() {
    if (state.phase !== 'PLAYER_TURN') return;
    var res = Yaku.evaluateWin(state.hands[0], state.melds[0], { poolIds: state.activeTileIds });
    if (res.isWin) {
      handleWin(0, 'できたで！', res, null);
    }
  }

  function beginCpuTurn() {
    state.turn = CPU_SEAT;
    state.phase = 'CPU_TURN';
    state.chanceInfo = null;

    if (state.deck.length === 0) {
      handleDrawGame();
      return;
    }

    var drawn = state.deck.pop();
    state.hands[CPU_SEAT].push(drawn);
    AudioFX.playDraw();
    renderAll();

    schedule(function () {
      var hand = state.hands[CPU_SEAT];
      var melds = state.melds[CPU_SEAT];
      var winRes = Yaku.evaluateWin(hand, melds, { poolIds: state.activeTileIds });
      if (winRes.isWin) {
        handleWin(CPU_SEAT, 'できたで！', winRes, null);
        return;
      }
      var discardIdx = AI.chooseDiscard(hand, melds, getPoolOpts());
      executeDiscard(CPU_SEAT, discardIdx);
    }, getCpuDelay());
  }

  function executeDiscard(seat, handIndex) {
    var hand = state.hands[seat];
    if (handIndex < 0 || handIndex >= hand.length) return;

    var tileId = hand.splice(handIndex, 1)[0];
    // 捨てた後に必ず自動で綺麗に並べ直す！
    state.hands[seat] = Tiles.sortHand(hand);
    state.discards[seat].push(tileId);
    state.lastDiscard = { seat: seat, tileId: tileId };
    state.selectedIndex = -1;
    state.drawnIndex = -1;

    AudioFX.playDiscard();
    renderAll();

    if (seat === 0) {
      // CPU側の「もろうた！」「くーださい」判定
      var cpuRonRes = Yaku.evaluateWin(
        state.hands[CPU_SEAT].concat([tileId]),
        state.melds[CPU_SEAT],
        { poolIds: state.activeTileIds }
      );
      if (cpuRonRes.isWin) {
        schedule(function () {
          handleWin(CPU_SEAT, 'もろうた！', cpuRonRes, { fromSeat: 0, tileId: tileId });
        }, Math.min(360, getCpuDelay()));
        return;
      }

      if (settings.allowPon && !Tiles.isWildTile(tileId) && AI.shouldPon(state.hands[CPU_SEAT], state.melds[CPU_SEAT], tileId, getPoolOpts())) {
        schedule(function () {
          performPon(CPU_SEAT, 0, tileId);
        }, Math.min(360, getCpuDelay()));
        return;
      }

      if (state.deck.length === 0) {
        handleDrawGame();
        return;
      }

      state.phase = 'CPU_TURN';
      renderAll();
      schedule(beginCpuTurn, Math.min(340, getCpuDelay()));
    } else {
      // プレイヤー側への「気づき制チャンス」チェック（自動判別なし！）
      var playerRonRes = Yaku.evaluateWin(
        state.hands[0].concat([tileId]),
        state.melds[0],
        { poolIds: state.activeTileIds }
      );
      var canRon = !!playerRonRes.isWin;
      var canPon = false;
      if (settings.allowPon && !Tiles.isWildTile(tileId) && state.melds[0].length < 2) {
        var matchCount = 0;
        for (var i = 0; i < state.hands[0].length; i++) {
          if (state.hands[0][i] === tileId) matchCount++;
        }
        if (matchCount >= 2) canPon = true;
      }

      var chance = (canRon || canPon)
        ? { canRon: canRon, canPon: canPon, tileId: tileId, fromSeat: CPU_SEAT, ronResult: playerRonRes }
        : null;

      enterPlayerDrawPhase(chance);
    }
  }

  function performPon(seat, fromSeat, tileId) {
    var river = state.discards[fromSeat];
    if (river.length > 0 && river[river.length - 1] === tileId) {
      river.pop();
    }
    state.lastDiscard = null;

    var removed = 0;
    var nextHand = [];
    for (var i = 0; i < state.hands[seat].length; i++) {
      if (state.hands[seat][i] === tileId && removed < 2) {
        removed++;
      } else {
        nextHand.push(state.hands[seat][i]);
      }
    }
    state.hands[seat] = Tiles.sortHand(nextHand);
    state.melds[seat].push({ tileId: tileId, tiles: [tileId, tileId, tileId] });

    AudioFX.playPon();
    showCallout('くーださい！');
    state.turn = seat;
    state.chanceInfo = null;
    state.drawnIndex = -1;

    if (seat === 0) {
      state.phase = 'PLAYER_TURN';
      state.selectedIndex = Math.max(0, state.hands[0].length - 1);
      renderAll();
    } else {
      state.phase = 'CPU_TURN';
      state.selectedIndex = -1;
      renderAll();
      schedule(function () {
        var idx = AI.chooseDiscard(state.hands[CPU_SEAT], state.melds[CPU_SEAT], getPoolOpts());
        executeDiscard(CPU_SEAT, idx);
      }, getCpuDelay());
    }
  }

  function computeNextInningOutcome(winner, isColdGame) {
    // 0点コールド終了
    if (isColdGame) {
      return {
        isMatchEnd: true,
        endReason: 'cold',
        outcomeLabel: 'コールド勝ち！',
        pendingNext: null
      };
    }

    // 親が勝ったら連荘（同じ回・オモテ/ウラ続行）
    if (winner >= 0 && winner === state.parentSeat) {
      return {
        isMatchEnd: false,
        endReason: '',
        outcomeLabel: '連荘！ ' + getInningFullLabel() + ' 続行',
        pendingNext: {
          inning: state.inning,
          half: state.half,
          parentSeat: state.parentSeat,
          streak: state.streak + 1
        }
      };
    }

    // 子が勝った or 山切れ引き分け（テンポ重視） → 攻守交代
    var maxI = getMaxInnings();
    var otherSeat = state.parentSeat === 0 ? CPU_SEAT : 0;

    if (state.half === 'top') {
      // 最終回（または延長回）オモテ終了時点で、ウラ側がすでにリードなら即ゲームセット
      if (state.inning >= maxI && state.scores[otherSeat] > state.scores[state.parentSeat]) {
        return {
          isMatchEnd: true,
          endReason: 'walkoff',
          outcomeLabel: 'ゲームセット！（ウラの攻撃なし）',
          pendingNext: null
        };
      }
      return {
        isMatchEnd: false,
        endReason: '',
        outcomeLabel: '攻守交代 → ' + (state.inning > maxI ? '延長' : '') + state.inning + '回ウラ',
        pendingNext: {
          inning: state.inning,
          half: 'bottom',
          parentSeat: otherSeat,
          streak: 0
        }
      };
    }

    // ウラ終了
    if (state.inning >= maxI && state.scores[0] !== state.scores[CPU_SEAT]) {
      return {
        isMatchEnd: true,
        endReason: 'innings',
        outcomeLabel: 'ゲームセット！',
        pendingNext: null
      };
    }

    var nextInning = state.inning + 1;
    var isExtra = nextInning > maxI;
    return {
      isMatchEnd: false,
      endReason: '',
      outcomeLabel: isExtra
        ? '同点！ 延長' + nextInning + '回オモテへ！'
        : '攻守交代 → ' + nextInning + '回オモテ',
      pendingNext: {
        inning: nextInning,
        half: 'top',
        parentSeat: otherSeat,
        streak: 0
      }
    };
  }

  function handleWin(winner, callLabel, winRes, ronInfo) {
    clearScheduled();
    state.chanceInfo = null;

    if (ronInfo && ronInfo.tileId) {
      state.hands[winner].push(ronInfo.tileId);
    }

    var loser = winner === 0 ? CPU_SEAT : 0;
    var isParentWin = winner === state.parentSeat;
    var parentBonus = isParentWin ? getParentBonusPts() : 0;
    var rawPts = winRes.totalScore + parentBonus;
    var transferPts = Math.min(rawPts, state.scores[loser]);

    var prevPlayer = state.scores[0];
    var prevCpu = state.scores[CPU_SEAT];
    state.scores[winner] += transferPts;
    state.scores[loser] -= transferPts;

    var isColdGame = state.scores[0] <= 0 || state.scores[CPU_SEAT] <= 0;
    var outcome = computeNextInningOutcome(winner, isColdGame);
    state.pendingNext = outcome.pendingNext;
    state.phase = outcome.isMatchEnd ? 'MATCH_END' : 'RESULT';

    AudioFX.playWin();
    showCallout(callLabel);

    stats.plays += 1;
    if (winner === 0) {
      stats.wins += 1;
      if (rawPts > stats.bestScore) stats.bestScore = rawPts;
      var yid = winRes.yaku.id;
      stats.achievedYaku[yid] = (stats.achievedYaku[yid] || 0) + 1;
    }
    saveJSON(STORAGE_STATS_KEY, stats);

    renderAll();

    // 盤面のオドメーターを1の位からクルクル回転！
    setOdometer('odometer-0', state.scores[0], true, 'score-box-player',
      state.scores[0] > prevPlayer ? 'is-gain' : state.scores[0] < prevPlayer ? 'is-loss' : '');
    setOdometer('odometer-2', state.scores[CPU_SEAT], true, 'score-box-cpu',
      state.scores[CPU_SEAT] > prevCpu ? 'is-gain' : state.scores[CPU_SEAT] < prevCpu ? 'is-loss' : '');

    schedule(function () {
      openResultModal(winner, callLabel, winRes, ronInfo, transferPts, prevPlayer, prevCpu, outcome, parentBonus);
    }, 950);
  }

  function handleDrawGame() {
    clearScheduled();
    state.chanceInfo = null;
    AudioFX.playDrawGame();
    stats.plays += 1;
    saveJSON(STORAGE_STATS_KEY, stats);
    var outcome = computeNextInningOutcome(-1, false);
    state.pendingNext = outcome.pendingNext;
    state.phase = outcome.isMatchEnd ? 'MATCH_END' : 'RESULT';
    renderAll();
    openResultModal(-1, 'おしまい', null, null, 0, state.scores[0], state.scores[CPU_SEAT], outcome, 0);
  }

  function openResultModal(winner, callLabel, winRes, ronInfo, transferPts, prevPlayer, prevCpu, outcome, parentBonus) {
    var titleEl = el('result-title');
    var winnerEl = el('result-winner');
    var yakuBox = el('result-yaku-box');
    var shapeBadge = el('result-shape-badge');
    var yakuName = el('result-yaku-name');
    var breakdown = el('result-score-breakdown');
    var handBox = el('result-hand');
    var btnNext = el('btn-next-round');

    handBox.innerHTML = '';
    var isMatchEnd = !!(outcome && outcome.isMatchEnd);
    var matchWinnerText = state.scores[0] > state.scores[CPU_SEAT]
      ? '勝負あり！あなたの勝ち！'
      : '勝負あり！CPUの勝ち';
    var nextLabel = 'つぎへ (Enter)';
    if (isMatchEnd) {
      nextLabel = 'もう一回！ (Enter)';
    } else if (outcome && outcome.pendingNext) {
      var pn = outcome.pendingNext;
      if (winner >= 0 && winner === state.parentSeat) {
        nextLabel = '連荘でつぎへ (Enter)';
      } else {
        var extraTag = pn.inning > getMaxInnings() ? '延長' : '';
        nextLabel = extraTag + pn.inning + '回' + (pn.half === 'top' ? 'オモテへ (Enter)' : 'ウラへ (Enter)');
      }
    }

    if (winner < 0) {
      titleEl.textContent = isMatchEnd ? matchWinnerText : getInningFullLabel() + ' おしまい（引き分け）';
      winnerEl.classList.remove('hidden');
      winnerEl.textContent = '山の牌がなくなりました' + (outcome && outcome.outcomeLabel ? ' — ' + outcome.outcomeLabel : '');
      yakuBox.classList.add('hidden');
      if (shapeBadge) shapeBadge.classList.add('hidden');
      btnNext.textContent = nextLabel;
    } else {
      var who = winner === 0 ? 'あなた' : 'CPU';
      titleEl.textContent = isMatchEnd
        ? (outcome.endReason === 'cold' ? 'コールド' : '') + matchWinnerText
        : getInningFullLabel() + ' — ' + who + ' の「' + callLabel + '」';
      winnerEl.classList.add('hidden');
      winnerEl.textContent = '';
      yakuBox.classList.remove('hidden');
      if (shapeBadge) {
        var shapeKey = winRes.shape || (winRes.isNineRegions ? 'nine_regions' : '3-3-3');
        shapeBadge.textContent = '完成形: ' + (winRes.shapeLabel || shapeKey);
        shapeBadge.className = 'result-shape-badge shape-' + shapeKey;
      }
      var finalPts = winRes.totalScore + (parentBonus || 0);
      yakuName.textContent = winRes.yaku.name + '  ' + formatPts(finalPts) + '点';
      var parts = [];
      if (parentBonus > 0) {
        parts.push('役 ' + formatPts(winRes.totalScore) + '点 ＋ 親加算 +' + formatPts(parentBonus) + '点');
      } else {
        parts.push(winRes.yaku.condition);
      }
      if (transferPts < finalPts) {
        parts.push('相手の持ち点ぜんぶ獲得！');
      }
      if (outcome && outcome.outcomeLabel) {
        parts.push(outcome.outcomeLabel);
      }
      breakdown.textContent = parts.join(' ／ ');

      state.melds[winner].forEach(function (m) {
        var grp = document.createElement('div');
        grp.className = 'meld-group';
        m.tiles.forEach(function (tid) {
          grp.appendChild(Tiles.createTileNode(tid, { size: 'result' }));
        });
        handBox.appendChild(grp);
      });

      var sorted = Tiles.sortHand(state.hands[winner]);
      var marked = false;
      sorted.forEach(function (tid) {
        var isWinTile = !marked && ronInfo && ronInfo.tileId === tid;
        if (isWinTile) marked = true;
        handBox.appendChild(Tiles.createTileNode(tid, { size: 'result', drawn: isWinTile }));
      });

      btnNext.textContent = nextLabel;
    }

    // リザルト内オドメーターも直前値からクルクル回転！
    odometerValue['res-odometer-0'] = prevPlayer;
    odometerValue['res-odometer-2'] = prevCpu;
    setOdometer('res-odometer-0', prevPlayer, false);
    setOdometer('res-odometer-2', prevCpu, false);

    openModal('modal-result');

    if (winner >= 0) {
      setTimeout(function () {
        setOdometer('res-odometer-0', state.scores[0], true, 'res-box-player',
          winner === 0 ? 'is-gain' : 'is-loss');
        setOdometer('res-odometer-2', state.scores[CPU_SEAT], true, 'res-box-cpu',
          winner === CPU_SEAT ? 'is-gain' : 'is-loss');
      }, 120);
    }
  }

  /* ========== 盤面描画 ========== */
  function renderAll() {
    el('round-label').textContent = getInningFullLabel() + ' / 全' + getMaxInnings() + '回' + (state.streak > 0 ? '（' + state.streak + '連荘）' : '');
    var inningBadge = el('inning-badge');
    if (inningBadge) {
      inningBadge.textContent = getInningShortLabel();
    }
    var pBadge0 = el('parent-badge-0');
    var pBadge2 = el('parent-badge-2');
    if (pBadge0) pBadge0.classList.toggle('hidden', state.parentSeat !== 0);
    if (pBadge2) pBadge2.classList.toggle('hidden', state.parentSeat !== CPU_SEAT);

    // スコア（通常再描画は即座反映、勝負決着時は handleWin が回転アニメを実行）
    if (state.phase !== 'RESULT' && state.phase !== 'MATCH_END') {
      setOdometer('odometer-0', state.scores[0], false);
      setOdometer('odometer-2', state.scores[CPU_SEAT], false);
    }

    el('score-box-player').classList.toggle('is-turn', state.phase === 'PLAYER_DRAW' || state.phase === 'PLAYER_TURN');
    el('score-box-cpu').classList.toggle('is-turn', state.phase === 'CPU_TURN');
    el('table-felt').classList.toggle('is-draw-wait', state.phase === 'PLAYER_DRAW');

    // CPU 手牌（あなたと同サイズ・終了時は公開）
    var cpuHand = el('hand-2');
    cpuHand.innerHTML = '';
    var revealCpu = state.phase === 'RESULT' || state.phase === 'MATCH_END';
    var cpuTiles = revealCpu ? Tiles.sortHand(state.hands[CPU_SEAT]) : state.hands[CPU_SEAT];
    for (var i = 0; i < cpuTiles.length; i++) {
      cpuHand.appendChild(Tiles.createTileNode(cpuTiles[i], { back: !revealCpu }));
    }
    renderMelds(el('melds-2'), state.melds[CPU_SEAT]);

    // 捨て牌（CPU / あなた）
    renderRiver(CPU_SEAT);
    renderRiver(0);

    // 自分の手牌 & 副露 & 横アクション
    renderMelds(el('melds-0'), state.melds[0]);
    renderPlayerHand();
    renderHintAndInlineActions();
  }

  function renderRiver(seat) {
    var river = el('river-' + seat);
    river.innerHTML = '';
    var list = state.discards[seat];
    var isCpuChance = seat === CPU_SEAT && state.phase === 'PLAYER_DRAW' && !!state.chanceInfo;

    for (var r = 0; r < list.length; r++) {
      var isLast = state.lastDiscard && state.lastDiscard.seat === seat && r === list.length - 1;
      var node = Tiles.createTileNode(list[r], {
        size: 'discard',
        asButton: isLast && isCpuChance
      });
      if (isLast) node.classList.add('is-last-discard');
      if (isLast && isCpuChance) {
        node.classList.add('is-chance-target');
        node.setAttribute('aria-label', 'チャンス！タップして取る');
        node.addEventListener('click', function (e) {
          e.stopPropagation();
          claimChanceWithSpaceOrTap();
        });
      } else {
        node.style.zIndex = String(r + 1);
      }
      river.appendChild(node);
    }
  }

  function renderMelds(container, melds) {
    container.innerHTML = '';
    melds.forEach(function (m) {
      var grp = document.createElement('div');
      grp.className = 'meld-group';
      m.tiles.forEach(function (tid) {
        grp.appendChild(Tiles.createTileNode(tid, { size: 'meld' }));
      });
      container.appendChild(grp);
    });
  }

  function renderPlayerHand() {
    var container = el('player-hand');
    container.innerHTML = '';
    var hand = state.hands[0];
    var total = hand.length + state.melds[0].length * 3;

    hand.forEach(function (tileId, idx) {
      var isSel = state.selectedIndex === idx && state.phase === 'PLAYER_TURN';
      var isDrawn = state.drawnIndex === idx && total === 9 && state.phase === 'PLAYER_TURN';
      var btn = Tiles.createTileNode(tileId, {
        asButton: true,
        selected: isSel,
        drawn: isDrawn
      });
      btn.addEventListener('click', function (e) {
        e.stopPropagation();
        onPlayerTileClick(idx);
      });
      container.appendChild(btn);
    });

    // 自分の引き番は右端に白点線のガイド枠「タップしてな」を表示（引いた牌と完全同位置）
    if (state.phase === 'PLAYER_DRAW') {
      var guide = document.createElement('button');
      guide.type = 'button';
      guide.className = 'tile tile-draw-guide';
      guide.setAttribute('aria-label', 'タップして牌を引く');
      guide.innerHTML = '<span class="draw-guide-label">タップ<br>してな</span>';
      guide.addEventListener('click', function (e) {
        e.stopPropagation();
        playerDrawFromDeck();
      });
      container.appendChild(guide);
    }
  }

  function renderHintAndInlineActions() {
    var hintCorner = el('hint-corner');
    var hintText = el('hint-text');
    var waitBox = el('wait-tiles');
    var btnWin = el('btn-win-inline');
    var btnChance = el('btn-chance-inline');

    hintCorner.className = 'hint-corner';
    waitBox.innerHTML = '';
    waitBox.classList.add('hidden');
    btnWin.classList.add('hidden');
    btnChance.classList.add('hidden');

    var hand = state.hands[0];
    var total = hand.length + state.melds[0].length * 3;

    if (state.phase === 'PLAYER_DRAW') {
      hintCorner.classList.add('is-draw');
      if (state.chanceInfo) {
        hintCorner.classList.add('is-chance');
        hintText.textContent = 'チャンスやで！（Space / 光った牌） 引くとパスやー';
        btnChance.classList.remove('hidden');
      } else {
        hintText.textContent = '自分の番やで';
      }
      return;
    }

    if (state.phase === 'PLAYER_TURN') {
      if (total === 9) {
        var winRes = Yaku.evaluateWin(hand, state.melds[0], { poolIds: state.activeTileIds });
        if (winRes.isWin) {
          hintCorner.classList.add('is-tenpai');
          hintText.textContent = 'そろったで！「できたで！」(Space)';
          btnWin.classList.remove('hidden');
          return;
        }
      }
      hintText.textContent = '←→で選んで Enter で捨ててなー';
      return;
    }

    if (state.phase === 'CPU_TURN') {
      // 待ち牌があれば北部佐伯弁ヒント「あと1枚でできるで！」
      if (total === 8) {
        var waits = Yaku.getWaitingTiles(hand, state.melds[0], getPoolOpts());
        if (waits.length > 0) {
          hintCorner.classList.add('is-tenpai');
          hintText.textContent = 'あと1枚でできるで！';
          waitBox.classList.remove('hidden');
          waits.slice(0, 5).forEach(function (w) {
            waitBox.appendChild(Tiles.createTileNode(w.tileId, { size: 'mini' }));
          });
          return;
        }
      }
      hintText.textContent = 'CPUがしんけん考えよるわぁ';
      return;
    }

    hintText.textContent = 'さいきいいじゃん';
  }

  function onPlayerTileClick(idx) {
    AudioFX.unlock();
    if (state.phase === 'PLAYER_DRAW') {
      // 自分の手牌をタップしても引きやすくはせず、点線枠・空白・Enterで引く
      showToast('「タップしてな」の枠か Enter で引いてな', 1400);
      return;
    }
    if (state.phase !== 'PLAYER_TURN') return;

    var hand = state.hands[0];
    if (idx < 0 || idx >= hand.length) return;

    if (settings.discardMode === 'instant') {
      executeDiscard(0, idx);
      return;
    }

    if (state.selectedIndex === idx) {
      executeDiscard(0, idx);
    } else {
      state.selectedIndex = idx;
      AudioFX.playSelect();
      renderPlayerHand();
    }
  }

  /* ========== キーボード操作（UMPC・PC神快適） ========== */
  function handleKeyDown(e) {
    if (e.metaKey || e.ctrlKey || e.altKey) return;

    if (e.key === 'Escape') {
      if (isAnyOverlayOpen()) {
        // リザルト画面以外を閉じる
        if (el('modal-result').classList.contains('hidden')) {
          closeAllModals();
        }
      }
      return;
    }

    // ドロワー・モーダル表示中はリザルト Enter のみ許可
    if (isAnyOverlayOpen()) {
      if (!el('modal-result').classList.contains('hidden') && e.key === 'Enter') {
        e.preventDefault();
        el('btn-next-round').click();
      }
      return;
    }

    if (state.phase === 'TITLE') {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        startNewMatch();
      }
      return;
    }

    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      if (state.phase !== 'PLAYER_TURN') return;
      var len = state.hands[0].length;
      if (len === 0) return;
      if (state.selectedIndex < 0) {
        state.selectedIndex = e.key === 'ArrowLeft' ? len - 1 : 0;
      } else {
        var delta = e.key === 'ArrowLeft' ? -1 : 1;
        state.selectedIndex = (state.selectedIndex + delta + len) % len;
      }
      AudioFX.unlock();
      AudioFX.playSelect();
      renderPlayerHand();
      return;
    }

    if (e.key === 'Enter') {
      e.preventDefault();
      AudioFX.unlock();
      if (state.phase === 'PLAYER_DRAW') {
        playerDrawFromDeck();
      } else if (state.phase === 'PLAYER_TURN') {
        if (state.selectedIndex < 0) {
          state.selectedIndex = Math.max(0, state.hands[0].length - 1);
          renderPlayerHand();
        } else {
          executeDiscard(0, state.selectedIndex);
        }
      }
      return;
    }

    if (e.key === ' ' || e.code === 'Space') {
      e.preventDefault();
      AudioFX.unlock();
      if (state.phase === 'PLAYER_DRAW' && state.chanceInfo) {
        claimChanceWithSpaceOrTap();
      } else if (state.phase === 'PLAYER_TURN') {
        playerTryTsumo();
      }
    }
  }

  /* ========== 役・全牌ガイド & カスタム選択 ========== */
  function renderHelpContent() {
    var achievedKinds = Object.keys(stats.achievedYaku).length;
    el('stats-summary').innerHTML =
      '<div class="stat-chip"><span class="val">' + stats.plays + '</span><span class="lbl">勝負数</span></div>' +
      '<div class="stat-chip"><span class="val">' + stats.wins + '</span><span class="lbl">勝ち数</span></div>' +
      '<div class="stat-chip"><span class="val">' + formatPts(stats.bestScore) + '</span><span class="lbl">最高役</span></div>' +
      '<div class="stat-chip"><span class="val">' + achievedKinds + '/' + Yaku.YAKU_LIST.length + '</span><span class="lbl">達成役</span></div>';

    var yakuBox = el('yaku-list-container');
    yakuBox.innerHTML = '';
    Yaku.YAKU_LIST.forEach(function (y) {
      var cnt = stats.achievedYaku[y.id] || 0;
      var item = document.createElement('div');
      item.className = 'yaku-item' + (cnt > 0 ? ' is-achieved' : '');
      item.innerHTML =
        '<div>' +
          '<div class="yaku-item-title">' + y.name + (y.shapeHint ? '<span class="yaku-shape-tag">' + y.shapeHint + '</span>' : '') + '</div>' +
          '<div class="yaku-item-cond">' + y.condition + '</div>' +
        '</div>' +
        '<div class="yaku-item-score">' +
          '<span class="yaku-pts">' + formatPts(y.score) + '点</span>' +
          '<span class="yaku-count">' + (cnt > 0 ? '達成 ' + cnt + '回' : '未達成') + '</span>' +
        '</div>';
      yakuBox.appendChild(item);
    });

    var regionsBox = el('regions-grid');
    regionsBox.innerHTML = '';
    var groups = [
      { title: '旧9地域（9種・地名覚えのコア）', list: Tiles.REGIONS },
      { title: '名物・グルメ（9種）', list: Tiles.MEIBUTSU_TILES },
      { title: '名所・スポット・島（18種）', list: Tiles.MEISHO_TILES },
      { title: 'オールマイティ（3種）', list: Tiles.WILD_TILES }
    ];
    groups.forEach(function (grp) {
      var heading = document.createElement('h3');
      heading.className = 'catalog-group-title';
      heading.textContent = grp.title;
      regionsBox.appendChild(heading);

      var grid = document.createElement('div');
      grid.className = 'regions-grid';
      grp.list.forEach(function (t) {
        var card = document.createElement('div');
        card.className = 'region-card';
        card.appendChild(Tiles.createTileNode(t.id, { size: 'preview' }));
        var info = document.createElement('div');
        info.className = 'region-info';
        info.innerHTML =
          '<h4>' + t.name + ' <small>(' + t.reading + ')</small></h4>' +
          '<div class="region-motif">' + t.motif + '</div>' +
          '<p class="region-desc">' + t.desc + '</p>' +
          (t.sourceName ? '<div class="region-credit">' + t.sourceName + '</div>' : '');
        card.appendChild(info);
        grid.appendChild(card);
      });
      regionsBox.appendChild(grid);
    });
  }

  function openDeckPickerModal() {
    var cfg = getActiveDeckConfig();
    tempCustomSelection = cfg.tileIds.slice();
    renderDeckPicker();
    openModal('modal-deck');
  }

  function renderDeckPicker() {
    var container = el('deck-picker-container');
    if (!container) return;
    container.innerHTML = '';

    [
      { title: '旧9地域（9種）', list: Tiles.REGIONS },
      { title: '名物・グルメ（9種）', list: Tiles.MEIBUTSU_TILES },
      { title: '名所・スポット・島（18種）', list: Tiles.MEISHO_TILES }
    ].forEach(function (grp) {
      var heading = document.createElement('h3');
      heading.className = 'catalog-group-title';
      heading.textContent = grp.title;
      container.appendChild(heading);

      var grid = document.createElement('div');
      grid.className = 'deck-picker-grid';
      grp.list.forEach(function (t) {
        var checked = tempCustomSelection.indexOf(t.id) >= 0;
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'deck-tile-option' + (checked ? ' is-checked' : '');
        btn.appendChild(Tiles.createTileNode(t.id, {}));
        var lbl = document.createElement('span');
        lbl.textContent = (checked ? '✓ ' : '') + (t.tileLabel || t.name);
        btn.appendChild(lbl);
        btn.addEventListener('click', function () {
          var pos = tempCustomSelection.indexOf(t.id);
          if (pos >= 0) tempCustomSelection.splice(pos, 1);
          else tempCustomSelection.push(t.id);
          renderDeckPicker();
        });
        grid.appendChild(btn);
      });
      container.appendChild(grid);
    });

    el('deck-picker-status').textContent = '選択中: ' + tempCustomSelection.length + '種';
  }

  function syncSettingsUI() {
    var deckCfg = getActiveDeckConfig();
    if (el('opt-max-innings')) el('opt-max-innings').value = String(getMaxInnings());
    el('opt-deck-preset').value = deckCfg.preset;
    el('selected-deck-count').textContent = String(deckCfg.tileIds.length);
    el('opt-copies').value = String(deckCfg.copies);
    el('opt-wild-count').value = String(deckCfg.wildCount);
    el('opt-allow-pon').checked = !!settings.allowPon;
    el('opt-discard-mode').value = settings.discardMode;
    el('opt-cpu-speed').value = settings.cpuSpeed;
  }

  function updateSoundUI() {
    var muted = AudioFX.isMuted();
    el('sound-icon').textContent = muted ? '🔇' : '🔊';
    el('sound-label').textContent = muted ? '効果音：オフ' : '効果音：オン';
  }

  /* ========== イベントバインド ========== */
  function bindEvents() {
    // ドロワー
    el('btn-drawer').addEventListener('click', openDrawer);
    el('btn-drawer-close').addEventListener('click', closeDrawer);
    el('drawer-backdrop').addEventListener('click', function (e) {
      if (e.target === el('drawer-backdrop')) closeDrawer();
    });
    el('btn-drawer-new').addEventListener('click', function () {
      closeDrawer();
      startNewMatch();
    });
    el('btn-drawer-title').addEventListener('click', showTitleScreen);

    // タイトル画面
    el('btn-title-start').addEventListener('click', startNewMatch);
    el('btn-title-all-tiles').addEventListener('click', function () { openModal('modal-active-tiles'); });
    el('title-tile-strip').addEventListener('click', function () { openModal('modal-active-tiles'); });
    el('title-tile-strip').addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        openModal('modal-active-tiles');
      }
    });
    el('btn-title-help').addEventListener('click', function () { openModal('modal-help'); });
    el('btn-title-settings').addEventListener('click', function () { openModal('modal-settings'); });
    el('btn-to-title-result').addEventListener('click', showTitleScreen);
    el('btn-to-title-settings').addEventListener('click', showTitleScreen);

    document.querySelectorAll('.title-deck-pill').forEach(function (pill) {
      pill.addEventListener('click', function () {
        AudioFX.unlock();
        AudioFX.playSelect();
        applyDeckPreset(pill.getAttribute('data-deck-preset'));
      });
    });

    document.querySelectorAll('.title-innings-pill').forEach(function (pill) {
      pill.addEventListener('click', function () {
        AudioFX.unlock();
        AudioFX.playSelect();
        settings.maxInnings = Number(pill.getAttribute('data-max-innings')) === 3 ? 3 : 5;
        saveJSON(STORAGE_SETTINGS_KEY, settings);
        syncSettingsUI();
        renderTitleScreen();
        showToast(settings.maxInnings + '回戦モードにしました', 1500);
      });
    });

    // カスタム牌モーダル
    el('btn-open-deck-modal').addEventListener('click', openDeckPickerModal);
    el('btn-deck-all').addEventListener('click', function () {
      tempCustomSelection = Tiles.NORMAL_IDS.slice();
      renderDeckPicker();
    });
    el('btn-deck-balanced').addEventListener('click', function () {
      tempCustomSelection = Tiles.pickRandomTileIds(18);
      renderDeckPicker();
    });
    el('btn-deck-regions').addEventListener('click', function () {
      tempCustomSelection = Tiles.REGION_IDS.slice();
      renderDeckPicker();
    });
    el('btn-deck-apply').addEventListener('click', function () {
      if (tempCustomSelection.length < 9) {
        showToast('最低9種類以上の牌を選んでください');
        return;
      }
      settings.deckPreset = 'custom';
      settings.customTileIds = tempCustomSelection.slice();
      saveJSON(STORAGE_SETTINGS_KEY, settings);
      closeModal('modal-deck');
      syncSettingsUI();
      renderTitleScreen();
      showToast('カスタム牌セット（' + settings.customTileIds.length + '種）を適用しました');
    });

    // 空白部分タップで牌を引く！
    el('table-felt').addEventListener('click', function (e) {
      if (state.phase !== 'PLAYER_DRAW') return;
      if (e.target && e.target.closest && e.target.closest('button')) return;
      playerDrawFromDeck();
    });
    el('hint-corner').addEventListener('click', function () {
      if (state.phase === 'PLAYER_DRAW') playerDrawFromDeck();
    });

    // 横出現インラインボタン
    el('btn-win-inline').addEventListener('click', function (e) {
      e.stopPropagation();
      playerTryTsumo();
    });
    el('btn-chance-inline').addEventListener('click', function (e) {
      e.stopPropagation();
      claimChanceWithSpaceOrTap();
    });

    // 音・ガイド・設定・ライセンス
    el('btn-sound').addEventListener('click', function () {
      AudioFX.setMuted(!AudioFX.isMuted());
      updateSoundUI();
      if (!AudioFX.isMuted()) {
        AudioFX.unlock();
        AudioFX.playSelect();
      }
      showToast(AudioFX.isMuted() ? '効果音をオフにしました' : '効果音をオンにしました', 1400);
    });

    el('btn-help').addEventListener('click', function () { openModal('modal-help'); });
    el('btn-settings').addEventListener('click', function () { openModal('modal-settings'); });
    el('btn-license').addEventListener('click', function () { openModal('modal-license'); });

    document.querySelectorAll('[data-close]').forEach(function (btn) {
      btn.addEventListener('click', function () { closeModal(btn.getAttribute('data-close')); });
    });

    document.querySelectorAll('.modal-backdrop').forEach(function (backdrop) {
      backdrop.addEventListener('click', function (e) {
        if (e.target === backdrop && backdrop.id !== 'modal-result') {
          backdrop.classList.add('hidden');
        }
      });
    });

    document.querySelectorAll('.tab-btn').forEach(function (tab) {
      tab.addEventListener('click', function () {
        var name = tab.getAttribute('data-tab');
        document.querySelectorAll('.tab-btn').forEach(function (t) {
          var active = t === tab;
          t.classList.toggle('is-active', active);
          t.setAttribute('aria-selected', active ? 'true' : 'false');
        });
        document.querySelectorAll('.tab-panel').forEach(function (p) {
          p.classList.toggle('hidden', p.id !== 'tab-' + name);
        });
      });
    });

    // リザルト
    el('btn-next-round').addEventListener('click', function () {
      if (state.phase === 'MATCH_END') {
        startNewMatch();
      } else {
        state.round += 1;
        if (state.pendingNext) {
          state.inning = state.pendingNext.inning;
          state.half = state.pendingNext.half;
          state.parentSeat = state.pendingNext.parentSeat;
          state.streak = state.pendingNext.streak;
          state.pendingNext = null;
        }
        startNewRound(state.parentSeat);
      }
    });
    el('btn-reset-match').addEventListener('click', startNewMatch);

    // 設定変更
    if (el('opt-max-innings')) {
      el('opt-max-innings').addEventListener('change', function (e) {
        settings.maxInnings = Number(e.target.value) === 3 ? 3 : 5;
        saveJSON(STORAGE_SETTINGS_KEY, settings);
        renderTitleScreen();
        showToast('次の試合から' + settings.maxInnings + '回戦になります');
      });
    }
    el('opt-deck-preset').addEventListener('change', function (e) {
      applyDeckPreset(e.target.value);
    });
    el('opt-copies').addEventListener('change', function (e) {
      settings.copies = Number(e.target.value) || 5;
      saveJSON(STORAGE_SETTINGS_KEY, settings);
      showToast('次の勝負から各牌' + settings.copies + '枚になります');
    });
    el('opt-wild-count').addEventListener('change', function (e) {
      var v = Number(e.target.value);
      settings.wildCount = Number.isFinite(v) ? v : 2;
      saveJSON(STORAGE_SETTINGS_KEY, settings);
      showToast('次の勝負から万能牌' + settings.wildCount + '枚になります');
    });
    el('opt-allow-pon').addEventListener('change', function (e) {
      settings.allowPon = !!e.target.checked;
      saveJSON(STORAGE_SETTINGS_KEY, settings);
    });
    el('opt-discard-mode').addEventListener('change', function (e) {
      settings.discardMode = e.target.value === 'instant' ? 'instant' : 'confirm';
      saveJSON(STORAGE_SETTINGS_KEY, settings);
    });
    el('opt-cpu-speed').addEventListener('change', function (e) {
      settings.cpuSpeed = e.target.value;
      saveJSON(STORAGE_SETTINGS_KEY, settings);
    });
    el('btn-purge-cache').addEventListener('click', function () {
      showToast('キャッシュを削除しています…', 1500);
      purgeAllCaches().then(function () {
        var base = location.href.split('?')[0].split('#')[0];
        location.replace(base + '?t=' + Date.now());
      });
    });
    el('btn-reset-stats').addEventListener('click', function () {
      stats = { plays: 0, wins: 0, bestScore: 0, achievedYaku: {} };
      saveJSON(STORAGE_STATS_KEY, stats);
      renderTitleScreen();
      showToast('戦績と図鑑を初期化しました');
    });

    document.addEventListener('keydown', handleKeyDown);
  }

  function init() {
    initServiceWorkerAndCachePolicy();
    bindGestureProtection();
    initInstallAndFullscreen();
    updateSoundUI();
    bindEvents();
    setOdometer('odometer-0', START_SCORE, false);
    setOdometer('odometer-2', START_SCORE, false);
    showTitleScreen();
  }

  NS.Main = {
    init: init,
    showTitleScreen: showTitleScreen,
    startNewMatch: startNewMatch,
    getState: function () { return state; }
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})(window);
