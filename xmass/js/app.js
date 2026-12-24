(function (global) {
  'use strict';

  var Xmas = global.XmasApp = global.XmasApp || {};
  var C = Xmas.CONFIG;

  function $(id) {
    return document.getElementById(id);
  }

  var game = null;
  var deferredInstallPrompt = null;
  var isIos = /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  var isStandalone = (global.matchMedia && global.matchMedia('(display-mode: fullscreen)').matches) ||
    (global.matchMedia && global.matchMedia('(display-mode: standalone)').matches) ||
    global.navigator.standalone === true;

  function updateViewportMetrics() {
    var w = global.innerWidth || document.documentElement.clientWidth;
    var h = global.innerHeight || document.documentElement.clientHeight;
    document.documentElement.style.setProperty('--app-h', h + 'px');
    document.documentElement.style.setProperty('--app-w', w + 'px');
    if (game) game.resize(w, h);
  }

  function formatTime(sec) {
    var s = Math.max(0, Math.ceil(sec));
    var m = Math.floor(s / 60);
    var r = s % 60;
    return m + ':' + (r < 10 ? '0' : '') + r;
  }

  function showScreen(screenId) {
    var ids = ['screen-title', 'screen-pause', 'screen-result'];
    for (var i = 0; i < ids.length; i++) {
      var el = $(ids[i]);
      if (el) el.classList.toggle('is-visible', ids[i] === screenId);
    }
    var isAmbient = game && game.mode === 'ambient' && screenId === 'playing';
    var hud = $('hud-bar');
    if (hud) {
      hud.classList.toggle('is-visible', screenId === 'playing' && !isAmbient);
    }
    var amb = $('ambient-bar');
    if (amb) {
      amb.classList.toggle('is-visible', isAmbient);
    }
  }

  function updateHud(snap) {
    if ($('hud-score')) $('hud-score').textContent = snap.score.toLocaleString();
    if ($('hud-delivered')) $('hud-delivered').textContent = String(snap.delivered);
    if ($('hud-time')) {
      $('hud-time').textContent = snap.mode === 'classic' ? formatTime(snap.timeLeft) : '∞';
      $('hud-time').classList.toggle('is-urgent', snap.mode === 'classic' && snap.timeLeft <= 10);
    }
    var comboEl = $('hud-combo');
    if (comboEl) {
      if (snap.combo >= 2) {
        comboEl.textContent = snap.combo + 'コンボ!';
        comboEl.classList.add('is-active');
      } else {
        comboEl.classList.remove('is-active');
      }
    }
  }

  function showResult(snap) {
    if ($('result-score')) $('result-score').textContent = snap.score.toLocaleString();
    if ($('result-delivered')) $('result-delivered').textContent = snap.delivered + ' こ';
    if ($('result-combo')) $('result-combo').textContent = snap.maxCombo + ' コンボ';
    if ($('result-best')) $('result-best').textContent = snap.bestScore.toLocaleString();
    if ($('result-rank-badge')) $('result-rank-badge').textContent = snap.rank.badge;
    if ($('result-rank-title')) $('result-rank-title').textContent = snap.rank.title;
    showScreen('screen-result');
  }

  function openDialog(id) {
    var d = $(id);
    if (!d) return;
    d.classList.add('is-open');
    d.setAttribute('aria-hidden', 'false');
    if (game && game.state === 'playing' && id === 'dialog-info') {
      game.togglePause();
    }
  }

  function closeDialog(id) {
    var d = $(id);
    if (!d) return;
    d.classList.remove('is-open');
    d.setAttribute('aria-hidden', 'true');
  }

  // Strict gesture prevention (no accidental double-tap zoom, pinch zoom, scroll, drag, context menu)
  function installTouchGuards() {
    document.addEventListener('contextmenu', function (e) {
      if (e.target.closest && e.target.closest('.allow-scroll')) return;
      e.preventDefault();
    });

    document.addEventListener('dragstart', function (e) {
      e.preventDefault();
    });

    document.addEventListener('selectstart', function (e) {
      if (e.target.closest && e.target.closest('.allow-scroll')) return;
      e.preventDefault();
    });

    // Block iOS Safari pinch gestures
    ['gesturestart', 'gesturechange', 'gestureend'].forEach(function (evt) {
      document.addEventListener(evt, function (e) {
        e.preventDefault();
      }, { passive: false });
    });

    // Block wheel/pinch zoom on desktop Chrome/trackpad
    document.addEventListener('wheel', function (e) {
      if (e.target.closest && e.target.closest('.allow-scroll')) return;
      if (e.ctrlKey || Math.abs(e.deltaY) > 0) {
        e.preventDefault();
      }
    }, { passive: false });

    // Block multi-touch pinch & background rubber-band scrolling
    document.addEventListener('touchmove', function (e) {
      if (e.target.closest && e.target.closest('.allow-scroll')) {
        if (e.touches.length > 1) e.preventDefault();
        return;
      }
      e.preventDefault();
    }, { passive: false });

    // Block double-tap zoom on touch devices while preserving quick tapping on game canvas
    var lastTouchEnd = 0;
    document.addEventListener('touchend', function (e) {
      var now = Date.now();
      if (now - lastTouchEnd <= 320 && e.target && e.target.id === 'overlay-canvas') {
        e.preventDefault();
      }
      lastTouchEnd = now;
    }, { passive: false });
  }

  // Fullscreen helper (PC Chrome, Android Chrome, iPad Safari + graceful iOS iPhone hint)
  function isFullscreen() {
    return !!(document.fullscreenElement || document.webkitFullscreenElement);
  }

  function updateFullscreenButton() {
    var btn = $('btn-fullscreen');
    if (!btn) return;
    var active = isFullscreen() || isStandalone;
    btn.title = active ? '全画面を解除' : '全画面表示';
    btn.setAttribute('aria-label', btn.title);
    btn.textContent = active ? '🗗' : '⛶';
  }

  function toggleFullscreen() {
    var docEl = document.documentElement;
    if (isFullscreen()) {
      var exit = document.exitFullscreen || document.webkitExitFullscreen;
      if (exit) {
        try { exit.call(document); } catch (e) {}
      }
      return;
    }
    var req = docEl.requestFullscreen || docEl.webkitRequestFullscreen;
    if (req) {
      try {
        var res = req.call(docEl);
        if (res && res.catch) {
          res.catch(function () {
            if (isIos) openDialog('dialog-ios-fs');
          });
        }
      } catch (e) {
        if (isIos) openDialog('dialog-ios-fs');
      }
    } else if (isIos) {
      openDialog('dialog-ios-fs');
    } else {
      showToast('このブラウザは全画面表示APIに非対応です');
    }
  }

  var toastTimer = null;
  function showToast(msg) {
    var el = $('toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('is-visible');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      el.classList.remove('is-visible');
    }, 2600);
  }

  // Register Service Worker & strictly enforce fresh loads + cache clearing
  function setupServiceWorkerAndCache() {
    if (!('serviceWorker' in navigator) || location.protocol === 'file:') return;

    navigator.serviceWorker.register('./sw.js?v=' + encodeURIComponent(C.version), {
      updateViaCache: 'none'
    }).then(function (reg) {
      reg.update().catch(function () {});
      reg.addEventListener('updatefound', function () {
        var nw = reg.installing;
        if (!nw) return;
        nw.addEventListener('statechange', function () {
          if (nw.state === 'installed' && navigator.serviceWorker.controller) {
            nw.postMessage({ type: 'SKIP_WAITING' });
          }
        });
      });
    }).catch(function () {});

    // Automatically reload once if a new SW takes over
    var reloaded = false;
    navigator.serviceWorker.addEventListener('controllerchange', function () {
      if (reloaded) return;
      reloaded = true;
      location.reload();
    });
  }

  function clearAllCachesAndReload() {
    showToast('キャッシュを削除しています...');
    var tasks = [];
    if ('caches' in global) {
      tasks.push(
        caches.keys().then(function (keys) {
          return Promise.all(keys.map(function (k) { return caches.delete(k); }));
        })
      );
    }
    if ('serviceWorker' in navigator) {
      tasks.push(
        navigator.serviceWorker.getRegistrations().then(function (regs) {
          return Promise.all(regs.map(function (r) { return r.unregister(); }));
        })
      );
    }
    Promise.all(tasks).finally(function () {
      var sep = location.search ? '&' : '?';
      var base = location.href.split('#')[0].replace(/([?&])_r=\d+/g, '$1').replace(/[?&]$/, '');
      location.replace(base + (base.indexOf('?') >= 0 ? '&' : '?') + '_r=' + Date.now());
    });
  }

  // PWA Install Prompt
  function setupInstallPrompt() {
    var btn = $('btn-install');
    if (!btn) return;
    if (isStandalone) {
      btn.style.display = 'none';
      return;
    }

    if (isIos) {
      // Allow iOS users to see quick "Add to Home Screen" guide
      btn.style.display = 'inline-flex';
      btn.addEventListener('click', function () {
        openDialog('dialog-ios-fs');
      });
      return;
    }

    global.addEventListener('beforeinstallprompt', function (e) {
      e.preventDefault();
      deferredInstallPrompt = e;
      btn.style.display = 'inline-flex';
    });

    btn.addEventListener('click', function () {
      if (!deferredInstallPrompt) {
        showToast('ブラウザのメニューからアプリをインストールできます');
        return;
      }
      deferredInstallPrompt.prompt();
      deferredInstallPrompt.userChoice.finally(function () {
        deferredInstallPrompt = null;
        btn.style.display = 'none';
      });
    });

    global.addEventListener('appinstalled', function () {
      deferredInstallPrompt = null;
      btn.style.display = 'none';
      showToast('インストール完了！ホーム画面から遊べます 🎄');
    });
  }

  function updateSoundButton() {
    var btn = $('btn-sound');
    if (!btn) return;
    btn.textContent = Xmas.Audio.muted ? '🔇' : '🔔';
    btn.title = Xmas.Audio.muted ? '音をオンにする' : '音をミュートにする';
    btn.setAttribute('aria-label', btn.title);
  }

  function bindUi() {
    // Version metadata inside info dialog
    if ($('info-version')) $('info-version').textContent = 'v' + C.version + ' (' + C.buildDate + ')';
    if ($('title-best')) {
      var best = 0;
      try { best = parseInt(global.localStorage.getItem('noel_best_score') || '0', 10) || 0; } catch (e) {}
      $('title-best').textContent = best > 0 ? 'ハイスコア: ' + best.toLocaleString() : '';
    }

    // Start buttons
    $('btn-start-classic').addEventListener('click', function () {
      game.startGame('classic');
      showScreen('playing');
    });
    $('btn-start-relax').addEventListener('click', function () {
      game.startGame('relax');
      showScreen('playing');
    });
    $('btn-start-ambient').addEventListener('click', function () {
      game.startGame('ambient');
      showScreen('playing');
      showToast('✨ アンビエントモード（タップで追加投下もできます）');
    });
    if ($('btn-ambient-exit')) {
      $('btn-ambient-exit').addEventListener('click', function () {
        if (!game) return;
        game.returnToTitle();
        showScreen('screen-title');
      });
    }

    // Pause / Resume / Title / Retry
    $('btn-pause').addEventListener('click', function () {
      if (!game) return;
      game.togglePause();
    });
    $('btn-resume').addEventListener('click', function () {
      if (!game) return;
      game.togglePause();
      showScreen('playing');
    });
    $('btn-pause-title').addEventListener('click', function () {
      if (!game) return;
      game.returnToTitle();
      showScreen('screen-title');
    });
    $('btn-retry').addEventListener('click', function () {
      if (!game) return;
      showScreen('playing');
      game.startGame(game.mode);
    });
    $('btn-result-title').addEventListener('click', function () {
      if (!game) return;
      game.returnToTitle();
      showScreen('screen-title');
    });

    // Top bar icon controls
    $('btn-sound').addEventListener('click', function () {
      Xmas.Audio.unlock();
      Xmas.Audio.toggleMute();
      updateSoundButton();
    });
    $('btn-fullscreen').addEventListener('click', toggleFullscreen);
    $('btn-info').addEventListener('click', function () {
      openDialog('dialog-info');
    });

    // Dialog close buttons & backdrop clicks
    document.querySelectorAll('[data-close-dialog]').forEach(function (el) {
      el.addEventListener('click', function () {
        closeDialog(el.getAttribute('data-close-dialog'));
      });
    });
    document.querySelectorAll('.modal-backdrop').forEach(function (bd) {
      bd.addEventListener('click', function (e) {
        if (e.target === bd) closeDialog(bd.id);
      });
    });

    // Cache clear button inside info dialog
    if ($('btn-clear-cache')) {
      $('btn-clear-cache').addEventListener('click', clearAllCachesAndReload);
    }

    // Fullscreen change listener
    document.addEventListener('fullscreenchange', updateFullscreenButton);
    document.addEventListener('webkitfullscreenchange', updateFullscreenButton);

    // Multi-touch / mouse tap on the 3D game overlay canvas
    var ov = $('overlay-canvas');
    ov.addEventListener('pointerdown', function (e) {
      if (!game || game.state !== 'playing') return;
      e.preventDefault();
      var rect = ov.getBoundingClientRect();
      game.handleTap(e.clientX - rect.left, e.clientY - rect.top);
    }, { passive: false });

    // Strictly stop BOTH app loop & BGM when moving to background (PC / iPad / Android / iPhone)
    function handleEnterBackground() {
      if (game) {
        game.suspendLoop();
        if (game.state === 'playing' && game.mode !== 'ambient') {
          game.togglePause();
        }
      }
      Xmas.Audio.suspendAll();
    }

    function handleEnterForeground() {
      if (document.hidden) return;
      if (game) {
        game.resumeLoop();
        if (game.state === 'playing') {
          Xmas.Audio.resumeMusic();
        }
      }
    }

    document.addEventListener('visibilitychange', function () {
      if (document.hidden) {
        handleEnterBackground();
      } else {
        handleEnterForeground();
      }
    });
    global.addEventListener('pagehide', handleEnterBackground);
    global.addEventListener('pageshow', handleEnterForeground);

    // Orientation & resize listeners
    global.addEventListener('resize', updateViewportMetrics);
    global.addEventListener('orientationchange', function () {
      setTimeout(updateViewportMetrics, 120);
      setTimeout(updateViewportMetrics, 360);
    });
  }

  function init() {
    installTouchGuards();
    setupServiceWorkerAndCache();
    setupInstallPrompt();
    bindUi();
    updateSoundButton();
    updateFullscreenButton();

    try {
      game = new Xmas.Game($('gl-canvas'), $('overlay-canvas'), {
        onHudUpdate: updateHud,
        onHudTick: updateHud,
        onFinish: showResult,
        onCloudEvent: function (entering) {
          if (entering) {
            showToast('☁ もくもく雲が…！赤鼻の光があたたかく照らすよ✨');
          } else {
            showToast('🌟 雲を抜けて星空が広がったよ！');
          }
        },
        onStateChange: function (st) {
          if (st === 'paused') showScreen('screen-pause');
          else if (st === 'playing') showScreen('playing');
          else if (st === 'title') showScreen('screen-title');
        }
      });
      // Expose read-only/debug handle for verification & automation
      Xmas.game = game;
    } catch (err) {
      var fallback = $('webgl-fallback');
      if (fallback) {
        fallback.classList.add('is-visible');
        $('webgl-error-msg').textContent = err.message || 'WebGLの初期化に失敗しました。';
      }
      return;
    }

    updateViewportMetrics();
    showScreen('screen-title');
    game.start();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})(window);
