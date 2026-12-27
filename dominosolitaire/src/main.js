/* Domino Solitaire — Main Application Bootstrap, Cache Hygiene & Gesture Guards */
(function (App) {
  'use strict';

  var APP_VERSION = '20261227-2';
  var SEMVER = 'v0.2.0';

  var TITLE_CARD_PIPS = {
    pairs12: [6, 6],
    neighbors: [5, 2],
    pyramid: [4, 3],
    block: [6, 1],
    fives: [5, 5],
    combo: [3, 3]
  };

  var currentGameId = 'pairs12';
  var currentState = null;
  var undoStack = [];
  var settings = App.Stats.getSettings();
  var hintIds = [];
  var hintMeta = null;
  var timerSec = 0;
  var timerHandle = null;
  var gameFinishedRecorded = false;
  var deferredInstallPrompt = null;
  var modalOpenCount = 0;
  var resizeTimer = null;
  var isTitleVisible = true;
  var hasStartedAnyGame = false;
  var titleHideTimer = null;

  var dom = {};

  function cacheDom() {
    dom.gameTabs = document.getElementById('gameTabs');
    dom.gameSelect = document.getElementById('gameSelect');
    dom.boardContainer = document.getElementById('boardContainer');
    dom.toastLayer = document.getElementById('toastLayer');
    dom.floatLayer = document.getElementById('floatLayer');
    dom.hudPrimaryLabel = document.getElementById('hudPrimaryLabel');
    dom.hudPrimaryValue = document.getElementById('hudPrimaryValue');
    dom.hudSecondaryPill = document.getElementById('hudSecondaryPill');
    dom.hudSecondaryLabel = document.getElementById('hudSecondaryLabel');
    dom.hudSecondaryValue = document.getElementById('hudSecondaryValue');
    dom.hudTimer = document.getElementById('hudTimer');
    dom.btnUndo = document.getElementById('btnUndo');
    dom.btnHint = document.getElementById('btnHint');
    dom.btnRestart = document.getElementById('btnRestart');
    dom.btnNew = document.getElementById('btnNew');
    dom.btnSettings = document.getElementById('btnSettings');
    dom.btnFullscreen = document.getElementById('btnFullscreen');
    dom.btnInstall = document.getElementById('btnInstall');
    dom.btnRules = document.getElementById('btnRules');
    dom.btnAbout = document.getElementById('btnAbout');
    dom.btnPurgeCache = document.getElementById('btnPurgeCache');
    dom.btnResetStats = document.getElementById('btnResetStats');
    dom.btnResultTitle = document.getElementById('btnResultTitle');
    dom.btnResultRestart = document.getElementById('btnResultRestart');
    dom.btnResultNew = document.getElementById('btnResultNew');
    dom.btnHome = document.getElementById('btnHome');
    dom.titleScreen = document.getElementById('titleScreen');
    dom.titleDominoFan = document.getElementById('titleDominoFan');
    dom.titleResumeWrap = document.getElementById('titleResumeWrap');
    dom.btnTitleResume = document.getElementById('btnTitleResume');
    dom.titleGameGrid = document.getElementById('titleGameGrid');
    dom.btnTitleSettings = document.getElementById('btnTitleSettings');
    dom.btnTitleFullscreen = document.getElementById('btnTitleFullscreen');
    dom.btnTitleInstall = document.getElementById('btnTitleInstall');
    dom.optHighlight = document.getElementById('optHighlight');
    dom.optColorPips = document.getElementById('optColorPips');
    dom.optSound = document.getElementById('optSound');
    dom.themePicker = document.getElementById('themePicker');
    dom.statsTableWrap = document.getElementById('statsTableWrap');
    dom.rulesTabs = document.getElementById('rulesTabs');
    dom.rulesBody = document.getElementById('rulesBody');
    dom.resultTitle = document.getElementById('resultTitle');
    dom.resultBody = document.getElementById('resultBody');
    dom.aboutVersion = document.getElementById('aboutVersion');
  }

  function formatTime(sec) {
    var m = Math.floor(sec / 60);
    var s = sec % 60;
    return m + ':' + (s < 10 ? '0' : '') + s;
  }

  function applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme || 'felt');
    var btns = dom.themePicker.querySelectorAll('.theme-swatch');
    for (var i = 0; i < btns.length; i++) {
      btns[i].classList.toggle('is-active', btns[i].dataset.theme === theme);
    }
    var metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      var color = theme === 'walnut' ? '#331e12' : theme === 'slate' ? '#121821' : '#0f3d2e';
      metaTheme.setAttribute('content', color);
    }
  }

  function toast(message) {
    if (!dom.toastLayer) return;
    var el = document.createElement('div');
    el.className = 'toast-msg';
    el.textContent = message;
    dom.toastLayer.appendChild(el);
    while (dom.toastLayer.children.length > 2) {
      dom.toastLayer.removeChild(dom.toastLayer.firstChild);
    }
    setTimeout(function () {
      if (el.parentNode) el.parentNode.removeChild(el);
    }, 2500);
  }

  function floatText(text, kind) {
    if (!dom.floatLayer) return;
    var el = document.createElement('div');
    el.className = 'float-pop' + (kind ? ' ' + kind : '');
    el.textContent = text;
    dom.floatLayer.appendChild(el);
    setTimeout(function () {
      if (el.parentNode) el.parentNode.removeChild(el);
    }, 1100);
  }

  /* ===== Strict Cache Hygiene & Service Worker Registration ===== */
  function clearAllCaches() {
    if (!('caches' in window)) return Promise.resolve();
    return caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (k) { return caches.delete(k); }));
    }).catch(function () {});
  }

  function initServiceWorker() {
    var proto = window.location.protocol;
    if (proto !== 'http:' && proto !== 'https:') return;

    clearAllCaches();

    if ('serviceWorker' in navigator) {
      var swUrl = './sw.js?v=' + APP_VERSION;
      navigator.serviceWorker.register(swUrl, { updateViaCache: 'none' })
        .then(function (reg) {
          if (reg && reg.update) reg.update().catch(function () {});
          document.addEventListener('visibilitychange', function () {
            if (document.visibilityState === 'visible' && reg && reg.update) {
              reg.update().catch(function () {});
            }
          });
        })
        .catch(function () {});
    }
  }

  function purgeCacheAndReload() {
    var tasks = [clearAllCaches()];
    if ('serviceWorker' in navigator) {
      tasks.push(
        navigator.serviceWorker.getRegistrations().then(function (regs) {
          return Promise.all(regs.map(function (r) { return r.unregister(); }));
        }).catch(function () {})
      );
    }
    Promise.all(tasks).then(function () {
      var url = new URL(window.location.href);
      url.searchParams.set('reload', String(Date.now()));
      window.location.replace(url.toString());
    });
  }

  /* ===== Gesture & Scroll Protection (PC Chrome, iPad Safari, Android Chrome) ===== */
  function initGestureGuards() {
    // Unlock Web Audio on first user interaction (iOS Safari requirement)
    function unlockOnce() {
      App.Audio.unlock();
      window.removeEventListener('pointerdown', unlockOnce, true);
      window.removeEventListener('touchstart', unlockOnce, true);
    }
    window.addEventListener('pointerdown', unlockOnce, true);
    window.addEventListener('touchstart', unlockOnce, true);

    // Block iOS Safari pinch gestures
    ['gesturestart', 'gesturechange', 'gestureend'].forEach(function (evName) {
      document.addEventListener(evName, function (e) {
        e.preventDefault();
      }, { passive: false });
    });

    // Block multi-touch pinch zoom on Android/iOS
    document.addEventListener('touchstart', function (e) {
      if (e.touches && e.touches.length > 1) {
        e.preventDefault();
      }
    }, { passive: false });

    // Prevent rubber-band scroll outside .scrollable areas
    document.addEventListener('touchmove', function (e) {
      if (e.touches && e.touches.length > 1) {
        e.preventDefault();
        return;
      }
      var target = e.target;
      if (target && target.closest && target.closest('.scrollable')) {
        return;
      }
      e.preventDefault();
    }, { passive: false });

    // Prevent Ctrl+wheel browser zoom on PC Chrome
    document.addEventListener('wheel', function (e) {
      if (e.ctrlKey) {
        e.preventDefault();
      }
    }, { passive: false });

    // Prevent long-press context menu and native HTML5 dragging
    document.addEventListener('contextmenu', function (e) {
      if (e.target && e.target.closest && e.target.closest('.modal-body')) return;
      e.preventDefault();
    });
    document.addEventListener('dragstart', function (e) {
      e.preventDefault();
    });
  }

  /* ===== Fullscreen & PWA Install ===== */
  function isIosSafari() {
    var ua = navigator.userAgent || '';
    var iOS = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    return iOS;
  }

  function isStandalone() {
    return window.navigator.standalone === true ||
      (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches);
  }

  function toggleFullscreen() {
    var docEl = document.documentElement;
    var fsEl = document.fullscreenElement || document.webkitFullscreenElement;
    if (fsEl) {
      var exitFn = document.exitFullscreen || document.webkitExitFullscreen;
      if (exitFn) exitFn.call(document).catch(function () {});
      return;
    }
    var reqFn = docEl.requestFullscreen || docEl.webkitRequestFullscreen;
    if (reqFn) {
      try {
        var res = reqFn.call(docEl);
        if (res && res.catch) {
          res.catch(function () {
            toast('全画面表示はブラウザにより制限されました');
          });
        }
      } catch (e) {
        toast('全画面表示を開始できませんでした');
      }
      return;
    }
    if (isIosSafari()) {
      if (isStandalone()) {
        toast('すでに全画面アプリとして起動中です');
      } else {
        toast('共有ボタン →「ホーム画面に追加」で全画面で遊べます');
      }
    } else {
      toast('このブラウザは全画面APIに未対応です');
    }
  }

  function initInstallPrompt() {
    function syncInstallButtons() {
      var show = !!deferredInstallPrompt;
      dom.btnInstall.hidden = !show;
      if (dom.btnTitleInstall) dom.btnTitleInstall.hidden = !show;
    }

    function runInstallPrompt() {
      if (!deferredInstallPrompt) return;
      deferredInstallPrompt.prompt();
      deferredInstallPrompt.userChoice.then(function () {
        deferredInstallPrompt = null;
        syncInstallButtons();
      }).catch(function () {});
    }

    window.addEventListener('beforeinstallprompt', function (e) {
      e.preventDefault();
      deferredInstallPrompt = e;
      syncInstallButtons();
    });

    window.addEventListener('appinstalled', function () {
      deferredInstallPrompt = null;
      syncInstallButtons();
      toast('アプリをインストールしました！');
    });

    dom.btnInstall.addEventListener('click', runInstallPrompt);
    if (dom.btnTitleInstall) dom.btnTitleInstall.addEventListener('click', runInstallPrompt);
  }

  /* ===== Title Screen ===== */
  function formatCardStat(gameId) {
    var st = App.Stats.getStats(gameId);
    if (!st.plays) return { text: 'NEW', isNew: true };
    if (gameId === 'fives' || gameId === 'combo') {
      return { text: '最高 ' + st.highScore + '点', isNew: false };
    }
    return { text: 'クリア ' + st.wins + ' / ' + st.plays, isNew: false };
  }

  function renderTitleScreen() {
    if (!dom.titleScreen) return;
    // Fanned ivory SVG hero tiles
    var fanTiles = [
      { a: 6, b: 6, cls: 'fan-left' },
      { a: 5, b: 3, cls: 'fan-center' },
      { a: 4, b: 1, cls: 'fan-right' }
    ];
    dom.titleDominoFan.innerHTML = fanTiles.map(function (t) {
      return '<div class="fan-tile ' + t.cls + '">' +
        App.Domino.renderTileSVG(t.a, t.b, { orientation: 'v', colorPips: settings.colorPips }) +
        '</div>';
    }).join('');

    // Resume button if a game is currently in progress
    if (hasStartedAnyGame && currentState) {
      var curInfo = App.Rules.get(currentGameId);
      dom.btnTitleResume.textContent = 'プレイ中の「' + curInfo.name + '」に戻る';
      dom.titleResumeWrap.hidden = false;
    } else {
      dom.titleResumeWrap.hidden = true;
    }

    // 6 interactive game cards
    var games = App.Rules.list;
    dom.titleGameGrid.innerHTML = '';
    for (var i = 0; i < games.length; i++) {
      var g = games[i];
      var pips = TITLE_CARD_PIPS[g.id] || [6, 6];
      var stInfo = formatCardStat(g.id);
      var card = document.createElement('button');
      card.type = 'button';
      card.className = 'title-card';
      card.dataset.game = g.id;
      card.setAttribute('role', 'listitem');
      card.innerHTML =
        '<div class="title-card-icon">' +
        App.Domino.renderTileSVG(pips[0], pips[1], { orientation: 'v', colorPips: settings.colorPips }) +
        '</div>' +
        '<div class="title-card-body">' +
        '<div class="title-card-name">' + g.name + '</div>' +
        '<div class="title-card-sub">' + g.subtitle + '</div>' +
        '<span class="title-card-stat' + (stInfo.isNew ? ' is-new' : '') + '">' + stInfo.text + '</span>' +
        '</div>';

      (function (gid) {
        card.addEventListener('click', function () {
          App.Audio.playShuffle();
          hasStartedAnyGame = true;
          startGame(gid);
          hideTitleScreen();
        });
      })(g.id);

      dom.titleGameGrid.appendChild(card);
    }

    if (dom.btnTitleInstall) {
      dom.btnTitleInstall.hidden = !deferredInstallPrompt;
    }
  }

  function showTitleScreen() {
    if (titleHideTimer) {
      clearTimeout(titleHideTimer);
      titleHideTimer = null;
    }
    isTitleVisible = true;
    renderTitleScreen();
    dom.titleScreen.classList.remove('is-hiding');
    dom.titleScreen.hidden = false;
  }

  function hideTitleScreen() {
    isTitleVisible = false;
    dom.titleScreen.classList.add('is-hiding');
    if (titleHideTimer) clearTimeout(titleHideTimer);
    // Refit chain games immediately and after transition settles
    var mod = getActiveModule();
    if (mod && mod.onResize) {
      window.requestAnimationFrame(function () { mod.onResize(); });
    }
    titleHideTimer = setTimeout(function () {
      dom.titleScreen.hidden = true;
      dom.titleScreen.classList.remove('is-hiding');
      titleHideTimer = null;
      var activeMod = getActiveModule();
      if (activeMod && activeMod.onResize) activeMod.onResize();
    }, 240);
  }

  /* ===== Timer ===== */
  function startTimer() {
    stopTimer();
    timerHandle = setInterval(function () {
      if (modalOpenCount > 0 || gameFinishedRecorded || isTitleVisible) return;
      timerSec += 1;
      dom.hudTimer.textContent = formatTime(timerSec);
    }, 1000);
  }

  function stopTimer() {
    if (timerHandle) {
      clearInterval(timerHandle);
      timerHandle = null;
    }
  }

  /* ===== Game Navigation & Lifecycle ===== */
  function buildGameNav() {
    var games = App.Rules.list;
    dom.gameTabs.innerHTML = '';
    dom.gameSelect.innerHTML = '';

    for (var i = 0; i < games.length; i++) {
      var g = games[i];
      var tab = document.createElement('button');
      tab.type = 'button';
      tab.className = 'game-tab';
      tab.dataset.game = g.id;
      tab.textContent = g.name;
      (function (gid) {
        tab.addEventListener('click', function () {
          switchGame(gid);
        });
      })(g.id);
      dom.gameTabs.appendChild(tab);

      var opt = document.createElement('option');
      opt.value = g.id;
      opt.textContent = g.name;
      dom.gameSelect.appendChild(opt);
    }

    dom.gameSelect.addEventListener('change', function () {
      switchGame(dom.gameSelect.value);
    });
  }

  function syncNavSelection() {
    var tabs = dom.gameTabs.querySelectorAll('.game-tab');
    for (var i = 0; i < tabs.length; i++) {
      tabs[i].classList.toggle('is-active', tabs[i].dataset.game === currentGameId);
    }
    dom.gameSelect.value = currentGameId;
  }

  function getActiveModule() {
    return App.Games[currentGameId];
  }

  function createGameApi() {
    return {
      settings: settings,
      hintIds: hintIds,
      hintMeta: hintMeta,
      pushUndo: function () {
        var mod = getActiveModule();
        undoStack.push(mod.cloneState(currentState));
        dom.btnUndo.disabled = false;
      },
      clearHint: function () {
        hintIds = [];
        hintMeta = null;
      },
      toast: toast,
      floatText: floatText,
      saveSetting: function (patch) {
        settings = App.Stats.saveSettings(patch);
      },
      restart: function (overrideOpts) {
        startGame(currentGameId, currentState.seed, overrideOpts);
      },
      rerender: function () {
        renderActiveGame();
      },
      onStateChange: function () {
        updateHud();
        renderActiveGame();
        checkFinished();
      }
    };
  }

  function updateHud() {
    var mod = getActiveModule();
    var hud = mod.getHud(currentState);
    dom.hudPrimaryLabel.textContent = hud.primaryLabel || '';
    dom.hudPrimaryValue.textContent = hud.primaryValue || '';
    dom.hudSecondaryLabel.textContent = hud.secondaryLabel || '';
    dom.hudSecondaryValue.textContent = hud.secondaryValue || '';
    dom.hudSecondaryPill.classList.toggle('is-accent', !!hud.secondaryAccent);
    dom.hudTimer.textContent = formatTime(timerSec);
    dom.btnUndo.disabled = undoStack.length === 0;
  }

  function renderActiveGame() {
    var mod = getActiveModule();
    mod.render(dom.boardContainer, currentState, createGameApi());
  }

  function checkFinished() {
    var mod = getActiveModule();
    var res = mod.isFinished(currentState);
    if (res.status === 'playing') {
      gameFinishedRecorded = false;
      return;
    }
    if (gameFinishedRecorded) return;
    gameFinishedRecorded = true;

    var won = res.status === 'won';
    App.Stats.recordResult(currentGameId, {
      won: won,
      timeSec: timerSec,
      score: res.score,
      remaining: res.remaining,
      maxCombo: res.maxCombo
    });

    if (won) {
      App.Audio.playWin();
    }
    showResultModal(won, res);
  }

  function startGame(gameId, seed, overrideOpts) {
    currentGameId = gameId;
    var mod = getActiveModule();
    var opts = { pairsMode: settings.pairsMode };
    if (overrideOpts) {
      for (var k in overrideOpts) opts[k] = overrideOpts[k];
    }
    var useSeed = seed !== undefined ? seed : App.Domino.randomSeed();
    currentState = mod.init(useSeed, opts);
    undoStack = [];
    hintIds = [];
    hintMeta = null;
    timerSec = 0;
    gameFinishedRecorded = false;

    App.Stats.recordStart(gameId);
    syncNavSelection();
    updateHud();
    renderActiveGame();
    startTimer();
  }

  function switchGame(gameId) {
    if (!App.Games[gameId]) return;
    App.Audio.playSelect();
    startGame(gameId);
  }

  function doUndo() {
    if (undoStack.length === 0) return;
    currentState = undoStack.pop();
    hintIds = [];
    hintMeta = null;
    gameFinishedRecorded = false;
    App.Audio.playSelect();
    updateHud();
    renderActiveGame();
  }

  function doHint() {
    var mod = getActiveModule();
    var hint = mod.getHint(currentState);
    if (!hint) {
      toast('これ以上選べる手はありません');
      App.Audio.playError();
      return;
    }
    hintIds = hint.tileIds || [];
    hintMeta = hint;
    App.Audio.playSelect();
    toast(hint.message);
    renderActiveGame();
  }

  /* ===== Modals ===== */
  function openModal(id) {
    var el = document.getElementById(id);
    if (!el || !el.hidden) return;
    el.hidden = false;
    modalOpenCount += 1;
  }

  function closeModal(id) {
    var el = document.getElementById(id);
    if (!el || el.hidden) return;
    el.hidden = true;
    modalOpenCount = Math.max(0, modalOpenCount - 1);
  }

  function closeTopModal() {
    var ids = ['modalAbout', 'modalResult', 'modalSettings', 'modalRules'];
    for (var i = 0; i < ids.length; i++) {
      var el = document.getElementById(ids[i]);
      if (el && !el.hidden) {
        closeModal(ids[i]);
        return true;
      }
    }
    return false;
  }

  function renderRulesModal(gameId) {
    var games = App.Rules.list;
    dom.rulesTabs.innerHTML = '';
    for (var i = 0; i < games.length; i++) {
      var g = games[i];
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'modal-tab' + (g.id === gameId ? ' is-active' : '');
      btn.textContent = g.shortName;
      (function (gid) {
        btn.addEventListener('click', function () {
          renderRulesModal(gid);
        });
      })(g.id);
      dom.rulesTabs.appendChild(btn);
    }

    var info = App.Rules.get(gameId);
    var rulesHtml = '';
    for (var j = 0; j < info.rules.length; j++) {
      rulesHtml += '<li>' + info.rules[j] + '</li>';
    }
    dom.rulesBody.innerHTML =
      '<h3>' + info.name + '（' + info.subtitle + '）</h3>' +
      '<div class="rule-box"><strong>目的：</strong>' + info.goal + '</div>' +
      '<h3>基本ルール・操作</h3>' +
      '<ul>' + rulesHtml + '</ul>' +
      '<h3>クリア・終了条件</h3>' +
      '<p>' + info.clearCondition + '</p>' +
      '<h3>攻略ヒント</h3>' +
      '<p>' + info.tips + '</p>';
  }

  function renderStatsTable() {
    var games = App.Rules.list;
    var rows = '';
    for (var i = 0; i < games.length; i++) {
      var g = games[i];
      var st = App.Stats.getStats(g.id);
      var rate = st.plays > 0 ? Math.round((st.wins / st.plays) * 100) + '%' : '-';
      var bestTime = st.bestTime !== null ? formatTime(st.bestTime) : '-';
      var bestScore = st.highScore > 0 ? String(st.highScore) : '-';
      rows +=
        '<tr>' +
        '<td>' + g.shortName + '</td>' +
        '<td>' + st.plays + '</td>' +
        '<td>' + st.wins + '</td>' +
        '<td>' + rate + '</td>' +
        '<td>' + bestTime + '</td>' +
        '<td>' + bestScore + '</td>' +
        '</tr>';
    }
    dom.statsTableWrap.innerHTML =
      '<table class="stats-table">' +
      '<thead><tr><th>ゲーム</th><th>回数</th><th>クリア</th><th>勝率</th><th>最速</th><th>最高点</th></tr></thead>' +
      '<tbody>' + rows + '</tbody></table>';
  }

  function showResultModal(won, res) {
    var info = App.Rules.get(currentGameId);
    dom.resultTitle.textContent = won ? 'クリア！ — ' + info.name : 'ゲーム終了 — ' + info.name;
    var cells =
      '<div class="result-cell"><div class="lbl">タイム</div><div class="val">' + formatTime(timerSec) + '</div></div>' +
      '<div class="result-cell"><div class="lbl">残り枚数</div><div class="val">' + (res.remaining !== undefined ? res.remaining + '枚' : '-') + '</div></div>';
    if (res.score !== undefined) {
      cells += '<div class="result-cell"><div class="lbl">スコア</div><div class="val">' + res.score + '点</div></div>';
    }
    if (res.maxCombo !== undefined) {
      cells += '<div class="result-cell"><div class="lbl">最大連鎖</div><div class="val">×' + res.maxCombo + '</div></div>';
    }
    dom.resultBody.innerHTML =
      '<p class="result-summary">' + res.summary + '</p>' +
      '<div class="result-grid">' + cells + '</div>';
    openModal('modalResult');
  }

  /* ===== Wire Events ===== */
  function wireEvents() {
    dom.btnUndo.addEventListener('click', doUndo);
    dom.btnHint.addEventListener('click', doHint);
    dom.btnRestart.addEventListener('click', function () {
      App.Audio.playShuffle();
      startGame(currentGameId, currentState.seed);
      toast('同じ配置で再開しました');
    });
    dom.btnNew.addEventListener('click', function () {
      App.Audio.playShuffle();
      startGame(currentGameId);
      toast('新しい配置で開始しました');
    });
    dom.btnRules.addEventListener('click', function () {
      renderRulesModal(currentGameId);
      openModal('modalRules');
    });
    dom.btnSettings.addEventListener('click', function () {
      dom.optHighlight.checked = settings.highlight;
      dom.optColorPips.checked = settings.colorPips;
      dom.optSound.checked = !settings.muted;
      renderStatsTable();
      openModal('modalSettings');
    });
    dom.btnFullscreen.addEventListener('click', toggleFullscreen);
    if (dom.btnHome) {
      dom.btnHome.addEventListener('click', function () {
        App.Audio.playSelect();
        showTitleScreen();
      });
    }
    if (dom.btnTitleResume) {
      dom.btnTitleResume.addEventListener('click', function () {
        App.Audio.playSelect();
        hideTitleScreen();
      });
    }
    if (dom.btnTitleSettings) {
      dom.btnTitleSettings.addEventListener('click', function () {
        dom.optHighlight.checked = settings.highlight;
        dom.optColorPips.checked = settings.colorPips;
        dom.optSound.checked = !settings.muted;
        renderStatsTable();
        openModal('modalSettings');
      });
    }
    if (dom.btnTitleFullscreen) {
      dom.btnTitleFullscreen.addEventListener('click', toggleFullscreen);
    }
    dom.btnAbout.addEventListener('click', function () {
      dom.aboutVersion.textContent = SEMVER + ' (' + APP_VERSION + ')';
      openModal('modalAbout');
    });
    dom.btnPurgeCache.addEventListener('click', purgeCacheAndReload);

    if (dom.btnResultTitle) {
      dom.btnResultTitle.addEventListener('click', function () {
        closeModal('modalResult');
        showTitleScreen();
      });
    }
    dom.btnResultRestart.addEventListener('click', function () {
      closeModal('modalResult');
      startGame(currentGameId, currentState.seed);
    });
    dom.btnResultNew.addEventListener('click', function () {
      closeModal('modalResult');
      startGame(currentGameId);
    });

    dom.btnResetStats.addEventListener('click', function () {
      App.Stats.resetStats();
      renderStatsTable();
      if (isTitleVisible) renderTitleScreen();
      toast('記録をリセットしました');
    });

    // Settings controls
    var themeBtns = dom.themePicker.querySelectorAll('.theme-swatch');
    for (var i = 0; i < themeBtns.length; i++) {
      (function (btn) {
        btn.addEventListener('click', function () {
          settings = App.Stats.saveSettings({ theme: btn.dataset.theme });
          applyTheme(settings.theme);
          App.Audio.playSelect();
        });
      })(themeBtns[i]);
    }
    dom.optHighlight.addEventListener('change', function () {
      settings = App.Stats.saveSettings({ highlight: dom.optHighlight.checked });
      if (hasStartedAnyGame) renderActiveGame();
    });
    dom.optColorPips.addEventListener('change', function () {
      settings = App.Stats.saveSettings({ colorPips: dom.optColorPips.checked });
      if (hasStartedAnyGame) renderActiveGame();
      if (isTitleVisible) renderTitleScreen();
    });
    dom.optSound.addEventListener('change', function () {
      settings = App.Stats.saveSettings({ muted: !dom.optSound.checked });
      App.Audio.setMuted(settings.muted);
      if (!settings.muted) App.Audio.playSelect();
    });

    // Modal close buttons & backdrop click
    var closeBtns = document.querySelectorAll('[data-close]');
    for (var c = 0; c < closeBtns.length; c++) {
      (function (btn) {
        btn.addEventListener('click', function () {
          closeModal(btn.dataset.close);
        });
      })(closeBtns[c]);
    }
    var backdrops = document.querySelectorAll('.modal-backdrop');
    for (var b = 0; b < backdrops.length; b++) {
      (function (bd) {
        bd.addEventListener('click', function (e) {
          if (e.target === bd) closeModal(bd.id);
        });
      })(backdrops[b]);
    }

    // Keyboard shortcuts
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        closeTopModal();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        doUndo();
        return;
      }
      if (modalOpenCount > 0 || isTitleVisible) return;
      if (e.key.toLowerCase() === 'h') {
        doHint();
      } else if (e.key === '?') {
        renderRulesModal(currentGameId);
        openModal('modalRules');
      }
    });

    // Resize / orientation change
    function handleResize() {
      if (resizeTimer) clearTimeout(resizeTimer);
      resizeTimer = setTimeout(function () {
        var mod = getActiveModule();
        if (mod && mod.onResize) mod.onResize();
      }, 60);
    }
    window.addEventListener('resize', handleResize);
    window.addEventListener('orientationchange', handleResize);
  }

  function init() {
    cacheDom();
    App.Audio.setMuted(settings.muted);
    applyTheme(settings.theme);
    buildGameNav();
    wireEvents();
    initGestureGuards();
    initInstallPrompt();
    initServiceWorker();
    showTitleScreen();
  }

  App.VERSION = APP_VERSION;
  App.SEMVER = SEMVER;

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})(window.DominoApp = window.DominoApp || {});
