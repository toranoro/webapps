(function (global) {
  'use strict';

  var NS = (global.SaikiDonjara = global.SaikiDonjara || {});
  var Tiles = NS.Tiles;
  var Yaku = NS.Yaku;
  var AI = NS.AI;
  var AudioFX = NS.Audio;

  var APP_VERSION = '20261228-235004';
  var STORAGE_VERSION_KEY = 'saiki_donjara_version';
  var STORAGE_SETTINGS_KEY = 'saiki_donjara_settings';
  var STORAGE_STATS_KEY = 'saiki_donjara_stats';

  var DEFAULT_SETTINGS = {
    playerCount: 4,         // 4 | 2
    deckPreset: 'balanced', // 'balanced' | 'full' | 'classic' | 'custom'
    customTileIds: Tiles.DECK_PRESETS.balanced.tileIds.slice(),
    copies: 5,              // 4 | 5 | 6 | 9
    wildCount: 2,           // 0 | 1 | 2 | 3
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

  var SEAT_NAMES = ['あなた', '西（つるみ）', '北（うめ）', '東（かまえ）'];
  var SEAT_SHORT = ['あなた', '西', '北', '東'];

  var settings = loadJSON(STORAGE_SETTINGS_KEY, DEFAULT_SETTINGS);
  var stats = loadJSON(STORAGE_STATS_KEY, DEFAULT_STATS);
  if (!stats.achievedYaku || typeof stats.achievedYaku !== 'object') {
    stats.achievedYaku = {};
  }

  var state = {
    round: 1,
    dealer: 0,
    activeSeats: [0, 1, 2, 3],
    scores: [0, 0, 0, 0],
    deck: [],
    hands: [[], [], [], []],
    melds: [[], [], [], []],
    discards: [[], [], [], []],
    riichi: [false, false, false, false],
    turn: 0,
    phase: 'TITLE', // TITLE | INIT | PLAYER_TURN | PLAYER_REACT | CPU_TURN | RESULT
    selectedIndex: -1,
    drawnIndex: -1,
    riichiMode: false,
    lastDiscard: null, // { seat, tileId }
    pendingReaction: null, // { canRon, canPon, tileId, fromSeat, ronResult }
    timerId: null,
    roundToken: 0,
    wildCountInRound: 2,
    activeTileIds: Tiles.DECK_PRESETS.balanced.tileIds.slice(),
    copiesInRound: 5
  };

  var tempCustomSelection = [];

  function getActiveDeckConfig() {
    var presetKey = settings.deckPreset || 'balanced';
    if (presetKey !== 'custom' && Tiles.DECK_PRESETS[presetKey]) {
      var p = Tiles.DECK_PRESETS[presetKey];
      return {
        preset: presetKey,
        tileIds: p.tileIds.slice(),
        copies: Number(settings.copies) || p.copies,
        wildCount: Number.isFinite(Number(settings.wildCount)) ? Number(settings.wildCount) : p.wildCount
      };
    }
    var customIds = Array.isArray(settings.customTileIds)
      ? settings.customTileIds.filter(function (id) { return Tiles.NORMAL_IDS.indexOf(id) >= 0; })
      : [];
    if (customIds.length < 9) {
      customIds = Tiles.DECK_PRESETS.balanced.tileIds.slice();
    }
    return {
      preset: 'custom',
      tileIds: customIds,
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

  function applyDeckPreset(presetKey, startImmediately) {
    if (presetKey === 'custom') {
      openDeckPickerModal();
      return;
    }
    var p = Tiles.DECK_PRESETS[presetKey] || Tiles.DECK_PRESETS.balanced;
    settings.deckPreset = p.id;
    settings.customTileIds = p.tileIds.slice();
    settings.copies = p.copies;
    settings.wildCount = p.wildCount;
    saveJSON(STORAGE_SETTINGS_KEY, settings);
    syncSettingsUI();
    renderTitleScreen();
    if (startImmediately && state.phase !== 'TITLE') {
      startNewRound(0);
    } else {
      showToast(p.name + ' に変更しました（次の局から反映）', 1800);
    }
  }

  var deferredInstallPrompt = null;
  var toastTimer = null;
  var calloutTimer = null;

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

  function getActiveSeatsForSetting() {
    return Number(settings.playerCount) === 2 ? [0, 2] : [0, 1, 2, 3];
  }

  function getNextSeat(seat) {
    var list = state.activeSeats;
    var idx = list.indexOf(seat);
    if (idx < 0) return list[0];
    return list[(idx + 1) % list.length];
  }

  function getOtherSeatsInOrder(fromSeat) {
    var list = state.activeSeats;
    var idx = list.indexOf(fromSeat);
    if (idx < 0) return list.slice();
    var out = [];
    for (var i = 1; i < list.length; i++) {
      out.push(list[(idx + i) % list.length]);
    }
    return out;
  }

  function setPlayerCount(count) {
    var normalized = Number(count) === 2 ? 2 : 4;
    if (state.phase === 'TITLE') {
      settings.playerCount = normalized;
      saveJSON(STORAGE_SETTINGS_KEY, settings);
      syncSettingsUI();
      renderTitleScreen();
      return;
    }
    if (Number(settings.playerCount) === normalized && state.activeSeats.length === normalized) {
      return;
    }
    settings.playerCount = normalized;
    saveJSON(STORAGE_SETTINGS_KEY, settings);
    state.round = 1;
    state.scores = [0, 0, 0, 0];
    syncSettingsUI();
    renderTitleScreen();
    startNewRound(0);
    showToast(normalized === 2 ? '2人対戦モード（あなた vs 北）に切り替えました' : '4人対戦モードに切り替えました');
  }

  function renderTitleScreen() {
    var strip = el('title-tile-strip');
    if (strip && strip.children.length === 0) {
      // 実写写真牌＋地域牌の代表12種を並べて華やかに紹介
      var showcase = [
        'saiki', 'kamiura', 'yayoi', 'm_gomadashi', 'm_kujaku', 'm_yukinko',
        'm_inbiocha', 's_fujigochi', 's_ajisai', 's_joyara', 's_ooiri', 'wild_banjo'
      ];
      showcase.forEach(function (id) {
        strip.appendChild(Tiles.createTileNode(id, {}));
      });
    }

    var is2p = Number(settings.playerCount) === 2;
    var b4 = el('btn-title-mode-4');
    var b2 = el('btn-title-mode-2');
    if (b4) {
      b4.classList.toggle('is-selected', !is2p);
      b4.setAttribute('aria-pressed', !is2p ? 'true' : 'false');
    }
    if (b2) {
      b2.classList.toggle('is-selected', is2p);
      b2.setAttribute('aria-pressed', is2p ? 'true' : 'false');
    }

    var presetKey = settings.deckPreset || 'balanced';
    document.querySelectorAll('.title-deck-pill').forEach(function (pill) {
      var active = pill.getAttribute('data-deck-preset') === presetKey;
      pill.classList.toggle('is-selected', active);
    });
    var customBtn = el('btn-title-custom-deck');
    if (customBtn) {
      var cnt = Array.isArray(settings.customTileIds) ? settings.customTileIds.length : 18;
      customBtn.textContent = presetKey === 'custom' ? 'カスタム(' + cnt + ')' : 'カスタム';
    }

    var statsEl = el('title-stats');
    if (statsEl) {
      var achievedKinds = Object.keys(stats.achievedYaku).length;
      if (stats.plays > 0) {
        statsEl.textContent =
          'これまでの戦績：対局 ' + stats.plays + '回 ／ 勝利 ' + stats.wins + '回 ／ 最高 ' + stats.bestScore + '点 ／ 達成役 ' + achievedKinds + '/' + Yaku.YAKU_LIST.length;
      } else {
        statsEl.textContent = '佐伯の9地域・名物・名所を揃えて「いいじゃん」を目指そう！';
      }
    }
  }

  function showTitleScreen() {
    clearScheduled();
    state.roundToken++;
    state.phase = 'TITLE';
    closeAllModals();
    renderTitleScreen();
    var ts = el('title-screen');
    if (ts) ts.classList.remove('hidden');
  }

  function startMatchFromTitle() {
    AudioFX.unlock();
    AudioFX.playSelect();
    var ts = el('title-screen');
    if (ts) ts.classList.add('hidden');
    state.round = 1;
    state.scores = [0, 0, 0, 0];
    startNewRound(0);
  }

  function getCpuDelay() {
    if (settings.cpuSpeed === 'fast') return 180;
    if (settings.cpuSpeed === 'slow') return 700;
    return 400;
  }

  function el(id) {
    return document.getElementById(id);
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
    // アニメーション再トリガ
    label.style.animation = 'none';
    void label.offsetWidth;
    label.style.animation = '';
    if (calloutTimer) clearTimeout(calloutTimer);
    calloutTimer = setTimeout(function () {
      overlay.classList.add('hidden');
    }, 950);
  }

  function setStatus(msg) {
    var node = el('status-message');
    if (node) node.textContent = msg;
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
        .then(function (reg) {
          reg.update().catch(function () {});
        })
        .catch(function () {});
    }

    var v1 = el('app-version-label');
    var v2 = el('license-version-label');
    if (v1) v1.textContent = APP_VERSION;
    if (v2) v2.textContent = APP_VERSION;
  }

  /* ========== 誤操作・ジェスチャ完全防止 ========== */
  function bindGestureProtection() {
    // iOS Safari ピンチズーム防止
    ['gesturestart', 'gesturechange', 'gestureend'].forEach(function (evName) {
      document.addEventListener(evName, function (e) {
        e.preventDefault();
      }, { passive: false });
    });

    // マルチタッチピンチ防止
    document.addEventListener('touchstart', function (e) {
      AudioFX.unlock();
      if (e.touches && e.touches.length > 1) {
        e.preventDefault();
      }
    }, { passive: false });

    // モーダル内のスクロール領域以外のスクロール/バウンス防止
    document.addEventListener('touchmove', function (e) {
      if (e.touches && e.touches.length > 1) {
        e.preventDefault();
        return;
      }
      var target = e.target;
      if (target && target.closest && target.closest('.scrollable-area')) {
        return;
      }
      e.preventDefault();
    }, { passive: false });

    // ダブルタップ・右クリック・ドラッグ崩れ防止
    document.addEventListener('dblclick', function (e) {
      e.preventDefault();
    }, { passive: false });

    document.addEventListener('dragstart', function (e) {
      e.preventDefault();
    });

    document.addEventListener('contextmenu', function (e) {
      if (!e.target || !e.target.closest || !e.target.closest('.scrollable-area')) {
        e.preventDefault();
      }
    });

    // 音声ロック解除（PC/Android含む）
    document.addEventListener('pointerdown', function () {
      AudioFX.unlock();
    }, { once: true });

    // 画面回転・仮想ビューポート変化に追従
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
    var iOS = /iP(ad|hone|od)/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    return iOS;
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
        try {
          docEl.webkitRequestFullscreen();
        } catch (e) {
          openModal('modal-ios-guide');
        }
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
      showToast('アプリをインストールしました！');
    });

    if (btnInstall) btnInstall.addEventListener('click', triggerInstall);
    if (btnTitleInstall) btnTitleInstall.addEventListener('click', triggerInstall);
    if (btnFs) btnFs.addEventListener('click', triggerFullscreen);
    if (btnTitleFs) btnTitleFs.addEventListener('click', triggerFullscreen);

    if (isIosSafari() && !isStandalone()) {
      setInstallButtonsVisible(true);
    }
  }

  /* ========== ゲーム進行ロジック ========== */
  function startNewRound(nextDealer) {
    clearScheduled();
    state.roundToken++;
    closeAllModals();

    state.activeSeats = getActiveSeatsForSetting();
    if (typeof nextDealer === 'number' && state.activeSeats.indexOf(nextDealer) >= 0) {
      state.dealer = nextDealer;
    } else if (state.activeSeats.indexOf(state.dealer) < 0) {
      state.dealer = 0;
    }

    var deckCfg = getActiveDeckConfig();
    state.activeTileIds = deckCfg.tileIds.slice();
    state.copiesInRound = deckCfg.copies;
    state.wildCountInRound = deckCfg.wildCount;
    state.deck = Tiles.buildDeck(deckCfg);
    state.hands = [[], [], [], []];
    state.melds = [[], [], [], []];
    state.discards = [[], [], [], []];
    state.riichi = [false, false, false, false];
    state.selectedIndex = -1;
    state.drawnIndex = -1;
    state.riichiMode = false;
    state.lastDiscard = null;
    state.pendingReaction = null;

    // 参加各家に初期8枚を配牌
    for (var i = 0; i < 8; i++) {
      for (var k = 0; k < state.activeSeats.length; k++) {
        var s = state.activeSeats[k];
        state.hands[s].push(state.deck.pop());
      }
    }
    for (var pk = 0; pk < state.activeSeats.length; pk++) {
      var p = state.activeSeats[pk];
      state.hands[p] = Tiles.sortHand(state.hands[p]);
    }

    state.turn = state.dealer;
    state.phase = 'INIT';
    renderAll();
    var modeLabel = state.activeSeats.length === 2 ? '【2人戦】' : '';
    setStatus(modeLabel + '第' + state.round + '局スタート！' + SEAT_SHORT[state.dealer] + 'から開始します');

    schedule(function () {
      beginTurn(state.turn);
    }, 320);
  }

  function beginTurn(seat) {
    state.turn = seat;
    state.selectedIndex = -1;
    state.riichiMode = false;
    state.pendingReaction = null;

    if (state.deck.length === 0) {
      handleDrawGame();
      return;
    }

    var drawn = state.deck.pop();
    state.hands[seat].push(drawn);
    state.drawnIndex = state.hands[seat].length - 1;
    AudioFX.playDraw();

    if (seat === 0) {
      state.phase = 'PLAYER_TURN';
      var winRes = Yaku.evaluateWin(state.hands[0], state.melds[0], {
        isRiichi: state.riichi[0],
        poolIds: state.activeTileIds
      });
      renderAll();

      if (winRes.isWin) {
        setStatus('ツモあがり可能！「ツモ！」ボタンを押してください');
      } else if (state.riichi[0]) {
        setStatus('リーチ中…自動ツモ切りします');
        schedule(function () {
          executeDiscard(0, state.hands[0].length - 1);
        }, Math.max(300, getCpuDelay()));
      } else {
        setStatus(settings.discardMode === 'instant'
          ? 'あなたの番：捨てる牌をタップしてください'
          : 'あなたの番：牌を選んで捨ててください');
      }
    } else {
      state.phase = 'CPU_TURN';
      renderAll();
      setStatus(SEAT_SHORT[seat] + 'が考えています…');
      schedule(function () {
        runCpuTurn(seat);
      }, getCpuDelay());
    }
  }

  function runCpuTurn(seat) {
    var hand = state.hands[seat];
    var melds = state.melds[seat];

    // ツモあがり判定
    var winRes = Yaku.evaluateWin(hand, melds, { isRiichi: state.riichi[seat], poolIds: state.activeTileIds });
    if (winRes.isWin) {
      handleWin(seat, 'ツモ', winRes, null);
      return;
    }

    // リーチ中はツモ切り
    if (state.riichi[seat]) {
      executeDiscard(seat, hand.length - 1);
      return;
    }

    // リーチ判定
    var riichiIdx = AI.shouldRiichi(hand, melds, state.deck.length, getPoolOpts());
    if (riichiIdx >= 0) {
      state.riichi[seat] = true;
      AudioFX.playRiichi();
      showCallout('リーチ！');
      showToast(SEAT_SHORT[seat] + 'がリーチ！');
      executeDiscard(seat, riichiIdx);
      return;
    }

    var discardIdx = AI.chooseDiscard(hand, melds, getPoolOpts());
    executeDiscard(seat, discardIdx);
  }

  function executeDiscard(seat, handIndex) {
    var hand = state.hands[seat];
    if (handIndex < 0 || handIndex >= hand.length) return;

    var tileId = hand.splice(handIndex, 1)[0];
    state.hands[seat] = Tiles.sortHand(hand);
    state.discards[seat].push(tileId);
    state.lastDiscard = { seat: seat, tileId: tileId };
    state.selectedIndex = -1;
    state.drawnIndex = -1;
    state.riichiMode = false;

    AudioFX.playDiscard();
    renderAll();

    // ロン判定（ツモ番の次の席から優先チェック）
    var others = getOtherSeatsInOrder(seat);
    var playerCanRon = false;
    var playerRonRes = null;
    for (var oi = 0; oi < others.length; oi++) {
      var checker = others[oi];
      var res = Yaku.evaluateWin(
        state.hands[checker].concat([tileId]),
        state.melds[checker],
        { isRiichi: state.riichi[checker], poolIds: state.activeTileIds }
      );
      if (res.isWin) {
        if (checker === 0) {
          playerCanRon = true;
          playerRonRes = res;
        } else {
          // プレイヤーもロン可能な場合はプレイヤーへの提示を優先
          if (!playerCanRon) {
            handleWin(checker, 'ロン', res, { fromSeat: seat, tileId: tileId });
            return;
          }
        }
      }
    }

    // プレイヤーへの反応確認（ロン / ポン）
    var playerCanPon = false;
    if (seat !== 0 && settings.allowPon && !state.riichi[0] && !Tiles.isWildTile(tileId) && state.melds[0].length < 2) {
      var matchCount = 0;
      for (var i = 0; i < state.hands[0].length; i++) {
        if (state.hands[0][i] === tileId) matchCount++;
      }
      if (matchCount >= 2) playerCanPon = true;
    }

    if (playerCanRon || playerCanPon) {
      state.phase = 'PLAYER_REACT';
      state.pendingReaction = {
        canRon: playerCanRon,
        canPon: playerCanPon,
        tileId: tileId,
        fromSeat: seat,
        ronResult: playerRonRes
      };
      renderAll();
      if (playerCanRon) {
        setStatus('ロン可能！「ロン！」で ' + Tiles.getTileInfo(tileId).name + ' であがれます');
      } else {
        setStatus('「' + Tiles.getTileInfo(tileId).name + '」をポンできます');
      }
      return;
    }

    proceedAfterNoPlayerReaction(seat, tileId);
  }

  function proceedAfterNoPlayerReaction(fromSeat, tileId) {
    // CPUのポン確認
    if (settings.allowPon && !Tiles.isWildTile(tileId)) {
      var others = getOtherSeatsInOrder(fromSeat);
      for (var oi = 0; oi < others.length; oi++) {
        var checker = others[oi];
        if (checker === 0 || state.riichi[checker]) continue;
        if (AI.shouldPon(state.hands[checker], state.melds[checker], tileId, getPoolOpts())) {
          performPon(checker, fromSeat, tileId);
          return;
        }
      }
    }

    // 次の人のツモへ
    var nextSeat = getNextSeat(fromSeat);
    if (state.deck.length === 0) {
      handleDrawGame();
      return;
    }
    schedule(function () {
      beginTurn(nextSeat);
    }, nextSeat === 0 ? 180 : Math.min(260, getCpuDelay()));
  }

  function performPon(seat, fromSeat, tileId) {
    // 捨て牌から最後の1枚を取り除く
    var river = state.discards[fromSeat];
    if (river.length > 0 && river[river.length - 1] === tileId) {
      river.pop();
    }
    state.lastDiscard = null;

    // 手牌から同種2枚を削除
    var removed = 0;
    var nextHand = [];
    for (var i = 0; i < state.hands[seat].length; i++) {
      if (state.hands[seat][i] === tileId && removed < 2) {
        removed++;
      } else {
        nextHand.push(state.hands[seat][i]);
      }
    }
    state.hands[seat] = nextHand;
    state.melds[seat].push({ tileId: tileId, tiles: [tileId, tileId, tileId] });

    AudioFX.playPon();
    showCallout('ポン！');
    state.turn = seat;
    state.pendingReaction = null;
    state.selectedIndex = -1;
    state.drawnIndex = -1;

    if (seat === 0) {
      state.phase = 'PLAYER_TURN';
      renderAll();
      setStatus('ポンしました！不要な1枚を捨ててください');
    } else {
      state.phase = 'CPU_TURN';
      renderAll();
      setStatus(SEAT_SHORT[seat] + 'がポン！牌を選んでいます…');
      schedule(function () {
        var idx = AI.chooseDiscard(state.hands[seat], state.melds[seat], getPoolOpts());
        executeDiscard(seat, idx);
      }, getCpuDelay());
    }
  }

  function handleWin(winner, method, winRes, ronInfo) {
    clearScheduled();
    state.phase = 'RESULT';
    state.pendingReaction = null;

    if (ronInfo && ronInfo.tileId) {
      state.hands[winner].push(ronInfo.tileId);
    }

    var pts = winRes.totalScore;
    state.scores[winner] += pts;

    AudioFX.playWin();
    showCallout(winner === 0 ? 'いいじゃん！' : method + '！');

    // 記録保存（プレイヤーの戦績）
    stats.plays += 1;
    if (winner === 0) {
      stats.wins += 1;
      if (pts > stats.bestScore) stats.bestScore = pts;
      var yid = winRes.yaku.id;
      stats.achievedYaku[yid] = (stats.achievedYaku[yid] || 0) + 1;
    }
    saveJSON(STORAGE_STATS_KEY, stats);

    renderAll();

    // 少し余韻を残してからリザルトモーダル表示
    schedule(function () {
      openResultModal(winner, method, winRes, ronInfo);
    }, 520);
  }

  function handleDrawGame() {
    clearScheduled();
    state.phase = 'RESULT';
    state.pendingReaction = null;
    AudioFX.playDrawGame();
    stats.plays += 1;
    saveJSON(STORAGE_STATS_KEY, stats);

    renderAll();
    openResultModal(-1, '流局', null, null);
  }

  function openResultModal(winner, method, winRes, ronInfo) {
    var titleEl = el('result-title');
    var winnerEl = el('result-winner');
    var yakuBox = el('result-yaku-box');
    var shapeBadge = el('result-shape-badge');
    var yakuName = el('result-yaku-name');
    var breakdown = el('result-score-breakdown');
    var handBox = el('result-hand');
    var scoresTable = el('result-scores-table');

    handBox.innerHTML = '';
    scoresTable.innerHTML = '';

    if (winner < 0) {
      titleEl.textContent = '流局（引き分け）';
      winnerEl.textContent = '山牌がなくなりました';
      yakuBox.classList.add('hidden');
      if (shapeBadge) shapeBadge.classList.add('hidden');
    } else {
      titleEl.textContent = winner === 0 ? 'いいじゃん！（あなたの勝ち）' : SEAT_NAMES[winner] + ' の' + method;
      winnerEl.textContent = (winner === 0 ? 'おめでとうございます！ ' : '') + SEAT_SHORT[winner] + ' が ' + method + ' あがり';
      yakuBox.classList.remove('hidden');
      if (shapeBadge) {
        var shapeKey = winRes.shape || (winRes.isNineRegions ? 'nine_regions' : '3-3-3');
        var shapeText = winRes.shapeLabel || (Yaku.SHAPE_LABELS && Yaku.SHAPE_LABELS[shapeKey]) || shapeKey;
        shapeBadge.textContent = 'あがり形: ' + shapeText;
        shapeBadge.className = 'result-shape-badge shape-' + shapeKey;
      }
      yakuName.textContent = winRes.yaku.name + '  ＋' + winRes.totalScore + '点';
      breakdown.textContent = winRes.riichiBonus > 0
        ? '役点 ' + winRes.baseScore + '点 ＋ リーチボーナス ' + winRes.riichiBonus + '点'
        : winRes.yaku.condition;

      // 副露を表示
      state.melds[winner].forEach(function (m) {
        var grp = document.createElement('div');
        grp.className = 'meld-group';
        m.tiles.forEach(function (tid) {
          grp.appendChild(Tiles.createTileNode(tid, { size: 'result' }));
        });
        handBox.appendChild(grp);
      });

      // 手牌を表示
      var sortedConcealed = Tiles.sortHand(state.hands[winner]);
      sortedConcealed.forEach(function (tid) {
        var isWinTile = ronInfo && ronInfo.tileId === tid;
        var node = Tiles.createTileNode(tid, { size: 'result', drawn: isWinTile });
        if (isWinTile) ronInfo = null; // 1枚だけ強調
        handBox.appendChild(node);
      });
    }

    for (var k = 0; k < state.activeSeats.length; k++) {
      var s = state.activeSeats[k];
      var card = document.createElement('div');
      card.className = 'score-card' + (s === winner ? ' is-winner' : '');
      card.innerHTML = '<span>' + SEAT_NAMES[s] + '</span><strong>' + state.scores[s] + '点</strong>';
      scoresTable.appendChild(card);
    }

    openModal('modal-result');
  }

  /* ========== 描画関数 ========== */
  function renderAll() {
    var is2p = state.activeSeats.length === 2;
    var felt = document.querySelector('.table-felt');
    if (felt) felt.classList.toggle('is-2p', is2p);

    var modeBtn = el('btn-mode');
    var modeText = el('mode-btn-text');
    if (modeBtn) modeBtn.classList.toggle('is-2p', is2p);
    if (modeText) modeText.textContent = is2p ? '2人戦' : '4人戦';

    el('round-label').textContent = (is2p ? '2人戦・' : '') + '第' + state.round + '局';
    el('player-score-top').textContent = state.scores[0] + '点';
    el('wall-count').textContent = String(state.deck.length);
    el('wild-badge').textContent = '万能' + state.wildCountInRound + '枚';

    var turnPill = el('turn-pill');
    if (state.phase === 'PLAYER_REACT') {
      turnPill.textContent = 'チャンス！';
    } else if (state.phase === 'RESULT') {
      turnPill.textContent = '決着';
    } else {
      turnPill.textContent = SEAT_SHORT[state.turn] + 'の番';
    }

    // 参加各席のスコア・バッジ・アクティブ枠
    for (var sk = 0; sk < state.activeSeats.length; sk++) {
      var s = state.activeSeats[sk];
      el('score-' + s).textContent = state.scores[s] + '点';
      var seatEl = el(s === 0 ? 'seat-south' : s === 1 ? 'seat-west' : s === 2 ? 'seat-north' : 'seat-east');
      seatEl.classList.toggle('is-active', state.turn === s && state.phase !== 'RESULT');

      var badge = el('badge-' + s);
      if (state.riichi[s]) {
        badge.textContent = 'リーチ';
        badge.className = 'seat-badge';
      } else if (s !== 0 && state.turn === s && state.phase === 'CPU_TURN') {
        badge.textContent = '思考中';
        badge.className = 'seat-badge is-thinking';
      } else {
        badge.className = 'seat-badge hidden';
      }
    }

    // CPU手牌・副露（参加席のみ）
    for (var ck = 0; ck < state.activeSeats.length; ck++) {
      var c = state.activeSeats[ck];
      if (c === 0) continue;
      var cpuHand = el('hand-' + c);
      cpuHand.innerHTML = '';
      var reveal = state.phase === 'RESULT';
      var tilesToDraw = reveal ? Tiles.sortHand(state.hands[c]) : state.hands[c];
      for (var i = 0; i < tilesToDraw.length; i++) {
        cpuHand.appendChild(Tiles.createTileNode(tilesToDraw[i], {
          size: 'cpu',
          back: !reveal
        }));
      }
      renderMelds(el('melds-' + c), state.melds[c]);
    }

    // 捨て牌（参加席のみ）
    for (var dk = 0; dk < state.activeSeats.length; dk++) {
      var d = state.activeSeats[dk];
      var river = el('river-' + d);
      river.innerHTML = '';
      var list = state.discards[d];
      for (var r = 0; r < list.length; r++) {
        var node = Tiles.createTileNode(list[r], { size: 'discard' });
        if (state.lastDiscard && state.lastDiscard.seat === d && r === list.length - 1) {
          node.classList.add('is-last-discard');
        }
        river.appendChild(node);
      }
    }

    // プレイヤー手牌・副露・待ち牌
    renderMelds(el('melds-0'), state.melds[0]);
    renderPlayerHand();
    renderWaitBar();
    renderActionBar();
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
    var riichiCandidates = [];
    if (state.riichiMode && state.phase === 'PLAYER_TURN') {
      riichiCandidates = Yaku.getRiichiDiscardIndices(hand, state.melds[0]);
    }

    hand.forEach(function (tileId, idx) {
      var isSel = state.selectedIndex === idx;
      var isDrawn = state.drawnIndex === idx && hand.length + state.melds[0].length * 3 === 9;
      var btn = Tiles.createTileNode(tileId, {
        asButton: true,
        selected: isSel,
        drawn: isDrawn
      });
      if (state.riichiMode && riichiCandidates.indexOf(idx) >= 0) {
        btn.classList.add('is-riichi-candidate');
      }
      btn.addEventListener('click', function () {
        onPlayerTileClick(idx);
      });
      container.appendChild(btn);
    });
  }

  function renderWaitBar() {
    var bar = el('wait-bar');
    var box = el('wait-tiles');
    box.innerHTML = '';

    var hand = state.hands[0];
    var total = hand.length + state.melds[0].length * 3;
    if (total !== 8) {
      bar.classList.add('hidden');
      return;
    }

    var waits = Yaku.getWaitingTiles(hand, state.melds[0], getPoolOpts());
    if (waits.length === 0) {
      bar.classList.add('hidden');
      return;
    }

    bar.classList.remove('hidden');
    waits.forEach(function (w) {
      box.appendChild(Tiles.createTileNode(w.tileId, { size: 'mini' }));
    });
  }

  function renderActionBar() {
    var btnRon = el('btn-ron');
    var btnTsumo = el('btn-tsumo');
    var btnPon = el('btn-pon');
    var btnRiichi = el('btn-riichi');
    var btnDiscard = el('btn-discard');
    var btnPass = el('btn-pass');
    var btnSort = el('btn-sort');

    [btnRon, btnTsumo, btnPon, btnRiichi, btnDiscard, btnPass].forEach(function (b) {
      b.classList.add('hidden');
    });

    if (state.phase === 'PLAYER_REACT' && state.pendingReaction) {
      if (state.pendingReaction.canRon) btnRon.classList.remove('hidden');
      if (state.pendingReaction.canPon) btnPon.classList.remove('hidden');
      btnPass.classList.remove('hidden');
      btnSort.disabled = true;
      return;
    }

    btnSort.disabled = false;

    if (state.phase === 'PLAYER_TURN') {
      var hand = state.hands[0];
      var total = hand.length + state.melds[0].length * 3;
      if (total === 9) {
        var winRes = Yaku.evaluateWin(hand, state.melds[0], { isRiichi: state.riichi[0], poolIds: state.activeTileIds });
        if (winRes.isWin) {
          btnTsumo.classList.remove('hidden');
        }
        if (!state.riichi[0] && state.deck.length >= 2) {
          var rCandidates = Yaku.getRiichiDiscardIndices(hand, state.melds[0], getPoolOpts());
          if (rCandidates.length > 0) {
            btnRiichi.textContent = state.riichiMode ? 'リーチ取消' : 'リーチ';
            btnRiichi.classList.remove('hidden');
          }
        }
      }
      if (state.selectedIndex >= 0 && !state.riichi[0]) {
        btnDiscard.classList.remove('hidden');
      }
    }
  }

  function onPlayerTileClick(idx) {
    AudioFX.unlock();
    if (state.phase !== 'PLAYER_TURN' || state.riichi[0]) return;

    var hand = state.hands[0];
    if (idx < 0 || idx >= hand.length) return;

    if (state.riichiMode) {
      var candidates = Yaku.getRiichiDiscardIndices(hand, state.melds[0], getPoolOpts());
      if (candidates.indexOf(idx) < 0) {
        showToast('「立直」マークの付いた牌を選ぶとリーチできます');
        return;
      }
      state.riichi[0] = true;
      AudioFX.playRiichi();
      showCallout('リーチ！');
      executeDiscard(0, idx);
      return;
    }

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
      renderActionBar();
    }
  }

  /* ========== モーダル・図鑑・地域一覧 ========== */
  function openModal(id) {
    var node = el(id);
    if (!node) return;
    node.classList.remove('hidden');
    if (id === 'modal-help') {
      renderHelpContent();
    } else if (id === 'modal-settings') {
      syncSettingsUI();
    }
  }

  function closeModal(id) {
    var node = el(id);
    if (node) node.classList.add('hidden');
  }

  function closeAllModals() {
    document.querySelectorAll('.modal-backdrop').forEach(function (m) {
      m.classList.add('hidden');
    });
  }

  function renderHelpContent() {
    // 戦績サマリー
    var achievedKinds = Object.keys(stats.achievedYaku).length;
    el('stats-summary').innerHTML =
      '<div class="stat-chip"><span class="val">' + stats.plays + '</span><span class="lbl">対局数</span></div>' +
      '<div class="stat-chip"><span class="val">' + stats.wins + '</span><span class="lbl">勝利数</span></div>' +
      '<div class="stat-chip"><span class="val">' + stats.bestScore + '</span><span class="lbl">最高得点</span></div>' +
      '<div class="stat-chip"><span class="val">' + achievedKinds + '/' + Yaku.YAKU_LIST.length + '</span><span class="lbl">達成役</span></div>';

    // 役一覧＋図鑑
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
          '<span class="yaku-pts">' + y.score + '点</span>' +
          '<span class="yaku-count">' + (cnt > 0 ? '達成 ' + cnt + '回' : '未達成') + '</span>' +
        '</div>';
      yakuBox.appendChild(item);
    });

    // カテゴリ別全牌プレビュー
    var regionsBox = el('regions-grid');
    regionsBox.innerHTML = '';
    var groups = [
      { title: '旧9地域（9種・地名覚えのコア）', list: Tiles.REGIONS },
      { title: '名物・グルメ（9種）', list: Tiles.MEIBUTSU_TILES },
      { title: '名所・スポット・島（11種）', list: Tiles.MEISHO_TILES },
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

    var groups = [
      { title: '旧9地域（9種）', list: Tiles.REGIONS },
      { title: '名物・グルメ（9種）', list: Tiles.MEIBUTSU_TILES },
      { title: '名所・スポット・島（11種）', list: Tiles.MEISHO_TILES }
    ];

    groups.forEach(function (grp) {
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

    var statusEl = el('deck-picker-status');
    if (statusEl) {
      statusEl.textContent = '選択中: ' + tempCustomSelection.length + '種';
    }
  }

  function syncSettingsUI() {
    var deckCfg = getActiveDeckConfig();
    el('opt-player-count').value = String(Number(settings.playerCount) === 2 ? 2 : 4);
    el('opt-deck-preset').value = deckCfg.preset;
    el('selected-deck-count').textContent = String(deckCfg.tileIds.length);
    el('opt-copies').value = String(deckCfg.copies);
    el('opt-wild-count').value = String(deckCfg.wildCount);
    el('opt-allow-pon').checked = !!settings.allowPon;
    el('opt-discard-mode').value = settings.discardMode;
    el('opt-cpu-speed').value = settings.cpuSpeed;
  }

  function updateSoundIcon() {
    el('sound-icon').textContent = AudioFX.isMuted() ? '🔇' : '🔊';
  }

  /* ========== イベントバインド ========== */
  function bindEvents() {
    el('btn-title-mode-4').addEventListener('click', function () {
      AudioFX.unlock();
      AudioFX.playSelect();
      setPlayerCount(4);
    });
    el('btn-title-mode-2').addEventListener('click', function () {
      AudioFX.unlock();
      AudioFX.playSelect();
      setPlayerCount(2);
    });
    el('btn-title-start').addEventListener('click', startMatchFromTitle);
    el('btn-title-help').addEventListener('click', function () { openModal('modal-help'); });
    el('btn-title-settings').addEventListener('click', function () { openModal('modal-settings'); });
    el('btn-to-title-result').addEventListener('click', showTitleScreen);
    el('btn-to-title-settings').addEventListener('click', showTitleScreen);

    document.querySelectorAll('.title-deck-pill').forEach(function (pill) {
      pill.addEventListener('click', function () {
        AudioFX.unlock();
        AudioFX.playSelect();
        applyDeckPreset(pill.getAttribute('data-deck-preset'), false);
      });
    });

    el('btn-open-deck-modal').addEventListener('click', openDeckPickerModal);
    el('btn-deck-all').addEventListener('click', function () {
      tempCustomSelection = Tiles.NORMAL_IDS.slice();
      renderDeckPicker();
    });
    el('btn-deck-balanced').addEventListener('click', function () {
      tempCustomSelection = Tiles.DECK_PRESETS.balanced.tileIds.slice();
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

    el('btn-mode').addEventListener('click', function () {
      AudioFX.unlock();
      AudioFX.playSelect();
      setPlayerCount(Number(settings.playerCount) === 2 ? 4 : 2);
    });

    el('btn-sound').addEventListener('click', function () {
      AudioFX.setMuted(!AudioFX.isMuted());
      updateSoundIcon();
      if (!AudioFX.isMuted()) {
        AudioFX.unlock();
        AudioFX.playSelect();
      }
      showToast(AudioFX.isMuted() ? '効果音をオフにしました' : '効果音をオンにしました', 1500);
    });

    el('btn-help').addEventListener('click', function () { openModal('modal-help'); });
    el('btn-settings').addEventListener('click', function () { openModal('modal-settings'); });
    el('btn-license').addEventListener('click', function () { openModal('modal-license'); });

    document.querySelectorAll('[data-close]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        closeModal(btn.getAttribute('data-close'));
      });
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

    // アクションバー
    el('btn-ron').addEventListener('click', function () {
      if (state.phase !== 'PLAYER_REACT' || !state.pendingReaction || !state.pendingReaction.canRon) return;
      var pr = state.pendingReaction;
      handleWin(0, 'ロン', pr.ronResult, { fromSeat: pr.fromSeat, tileId: pr.tileId });
    });

    el('btn-tsumo').addEventListener('click', function () {
      if (state.phase !== 'PLAYER_TURN') return;
      var res = Yaku.evaluateWin(state.hands[0], state.melds[0], { isRiichi: state.riichi[0], poolIds: state.activeTileIds });
      if (res.isWin) {
        handleWin(0, 'ツモ', res, null);
      }
    });

    el('btn-pon').addEventListener('click', function () {
      if (state.phase !== 'PLAYER_REACT' || !state.pendingReaction || !state.pendingReaction.canPon) return;
      var pr = state.pendingReaction;
      performPon(0, pr.fromSeat, pr.tileId);
    });

    el('btn-pass').addEventListener('click', function () {
      if (state.phase !== 'PLAYER_REACT' || !state.pendingReaction) return;
      var pr = state.pendingReaction;
      state.pendingReaction = null;
      state.phase = 'CPU_TURN';
      renderActionBar();
      proceedAfterNoPlayerReaction(pr.fromSeat, pr.tileId);
    });

    el('btn-riichi').addEventListener('click', function () {
      if (state.phase !== 'PLAYER_TURN' || state.riichi[0]) return;
      state.riichiMode = !state.riichiMode;
      state.selectedIndex = -1;
      AudioFX.playSelect();
      setStatus(state.riichiMode
        ? 'リーチする捨て牌（「立直」マーク）をタップしてください'
        : 'あなたの番：牌を選んで捨ててください');
      renderPlayerHand();
      renderActionBar();
    });

    el('btn-discard').addEventListener('click', function () {
      if (state.phase !== 'PLAYER_TURN' || state.selectedIndex < 0) return;
      executeDiscard(0, state.selectedIndex);
    });

    el('btn-sort').addEventListener('click', function () {
      state.hands[0] = Tiles.sortHand(state.hands[0]);
      state.selectedIndex = -1;
      state.drawnIndex = -1;
      AudioFX.playSelect();
      renderPlayerHand();
      renderActionBar();
    });

    el('btn-restart-inline').addEventListener('click', function () {
      startNewRound(0);
    });

    // リザルトボタン
    el('btn-next-round').addEventListener('click', function () {
      state.round += 1;
      startNewRound(getNextSeat(state.dealer));
    });

    el('btn-reset-match').addEventListener('click', function () {
      state.round = 1;
      state.scores = [0, 0, 0, 0];
      startNewRound(0);
    });

    // 設定変更
    el('opt-player-count').addEventListener('change', function (e) {
      setPlayerCount(Number(e.target.value));
    });

    el('opt-deck-preset').addEventListener('change', function (e) {
      applyDeckPreset(e.target.value, false);
    });

    el('opt-copies').addEventListener('change', function (e) {
      settings.copies = Number(e.target.value) || 5;
      saveJSON(STORAGE_SETTINGS_KEY, settings);
      showToast('次の局から各牌' + settings.copies + '枚になります');
    });

    el('opt-wild-count').addEventListener('change', function (e) {
      var v = Number(e.target.value);
      settings.wildCount = Number.isFinite(v) ? v : 2;
      saveJSON(STORAGE_SETTINGS_KEY, settings);
      showToast('次の局からオールマイティ' + settings.wildCount + '枚になります');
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
  }

  function init() {
    initServiceWorkerAndCachePolicy();
    bindGestureProtection();
    initInstallAndFullscreen();
    updateSoundIcon();
    bindEvents();
    showTitleScreen();
  }

  NS.Main = {
    init: init,
    showTitleScreen: showTitleScreen,
    startNewRound: startNewRound,
    getState: function () { return state; }
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})(window);
