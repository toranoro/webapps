(function (global) {
  'use strict';

  var APP_VERSION = '0.2.0-20261221';

  function $(id) {
    return document.getElementById(id);
  }

  function init() {
    var appEl = $('app');
    var canvas = $('game-canvas');
    var boardFrame = $('board-frame');

    var hudTime = $('hud-time');
    var cardTime = $('card-time');
    var hudScore = $('hud-score');
    var hudCombo = $('hud-combo');
    var cardCombo = $('card-combo');
    var hudBest = $('hud-best');
    var titleBest = $('title-best');
    var rulePills = $('rule-pills');
    var modeButtons = document.querySelectorAll('[data-mode]');

    var feverBox = $('fever-box');
    var feverBadge = $('fever-badge');
    var feverTrack = $('fever-track');
    var feverFill = $('fever-fill');
    var equationBar = $('equation-bar');

    var overlayTitle = $('overlay-title');
    var overlayResult = $('overlay-result');
    var feverToast = $('fever-toast');
    var bonusToast = $('bonus-toast');
    var globalToast = $('global-toast');

    var modalInfo = $('modal-info');
    var btnInfo = $('btn-info');
    var btnInfoClose = $('btn-info-close');
    var btnClearCache = $('btn-clear-cache');
    var btnSound = $('btn-sound');
    var btnFullscreen = $('btn-fullscreen');
    var btnInstall = $('btn-install');

    var sound = new global.KukuTsumu.SoundManager();
    var toastTimer = null;

    function showGlobalToast(msg, durationMs) {
      globalToast.textContent = msg;
      globalToast.classList.remove('hidden');
      if (toastTimer) clearTimeout(toastTimer);
      toastTimer = setTimeout(function () {
        globalToast.classList.add('hidden');
      }, durationMs || 3400);
    }

    function flashBoardToast(el, text) {
      el.textContent = text;
      el.classList.add('hidden');
      void el.offsetWidth; // Restart CSS animation
      el.classList.remove('hidden');
      setTimeout(function () {
        el.classList.add('hidden');
      }, 980);
    }

    var engine = new global.KukuTsumu.KukuEngine(sound, {
      onPhaseChange: function (phase) {
        appEl.setAttribute('data-screen', phase);
        overlayTitle.classList.toggle('hidden', phase !== 'title');
        overlayResult.classList.toggle('hidden', phase !== 'result');
        if (phase !== 'playing') {
          boardFrame.classList.remove('is-fever');
        }
      },
      onHUD: function (h) {
        var displaySec = Math.max(0, Math.ceil(h.timeLeft));
        hudTime.textContent = String(displaySec);
        cardTime.classList.toggle('is-urgent', engine.phase === 'playing' && h.timeLeft <= 10 && h.timeLeft > 0);
        cardTime.classList.toggle('is-bonus-time', !!h.bonusTimeFlash);

        hudScore.textContent = h.score.toLocaleString('ja-JP');
        hudCombo.textContent = String(h.combo);
        cardCombo.classList.toggle('is-hot', h.combo >= 3);

        hudBest.textContent = h.bestScore.toLocaleString('ja-JP');
        titleBest.textContent = h.bestScore.toLocaleString('ja-JP');

        feverBox.classList.toggle('is-fever', h.isFever);
        feverBadge.classList.toggle('hidden', !h.isFever);
        boardFrame.classList.toggle('is-fever', engine.phase === 'playing' && h.isFever);
        feverFill.style.width = h.feverPct.toFixed(1) + '%';
        feverTrack.setAttribute('aria-valuenow', String(Math.round(h.feverPct)));
      },
      onEquation: function (preview) {
        equationBar.className = 'equation-bar';
        if (preview.state === 'idle') {
          var hintMsg = engine.mode === 'tap'
            ? 'どこでも3こツンツンしよう！'
            : '隣接する3こをなぞろう！';
          equationBar.innerHTML = '<span class="equation-placeholder">' + hintMsg + '</span>';
        } else {
          equationBar.textContent = preview.text;
          if (preview.state === 'valid') equationBar.classList.add('is-valid');
          else if (preview.state === 'hard') equationBar.classList.add('is-hard');
          else if (preview.state === 'invalid') equationBar.classList.add('is-invalid');
        }
      },
      onFeverToast: function (text) {
        flashBoardToast(feverToast, text);
      },
      onBonusToast: function (text) {
        flashBoardToast(bonusToast, text);
      },
      onResult: function (res) {
        $('res-rank').textContent = res.rank;
        $('res-score').textContent = res.score.toLocaleString('ja-JP');
        $('res-new-best').classList.toggle('hidden', !res.newBest);
        $('res-clears').textContent = String(res.clears);
        $('res-max-combo').textContent = String(res.maxCombo);
        $('res-hard').textContent = String(res.hardCount);
        $('res-fever').textContent = String(res.feverCount);

        var histEl = $('res-history');
        var histWrap = $('res-history-wrap');
        histEl.innerHTML = '';
        if (res.history && res.history.length > 0) {
          histWrap.classList.remove('hidden');
          for (var i = 0; i < res.history.length; i++) {
            var item = res.history[i];
            var chip = document.createElement('span');
            chip.className = 'hist-chip' + (item.isHard ? ' is-hard' : '');
            chip.textContent = item.text;
            histEl.appendChild(chip);
          }
        } else {
          histWrap.classList.add('hidden');
        }
      }
    });

    var renderer = new global.KukuTsumu.KukuRenderer(canvas, engine);

    function syncModeUI() {
      var mode = engine.mode;
      for (var mi = 0; mi < modeButtons.length; mi++) {
        var btn = modeButtons[mi];
        var active = btn.getAttribute('data-mode') === mode;
        btn.classList.toggle('is-active', active);
        btn.setAttribute('aria-pressed', active ? 'true' : 'false');
      }
      if (rulePills) {
        if (mode === 'tap') {
          rulePills.innerHTML =
            '<div class="rule-pill">どこでも<strong>3こツンツン</strong>で即消し</div>' +
            '<div class="rule-pill"><strong>順不同OK</strong>（12→3→4も可）</div>' +
            '<div class="rule-pill">6〜9の段同士は<strong>×2</strong> / フィーバー<strong>×3</strong></div>';
        } else {
          rulePills.innerHTML =
            '<div class="rule-pill">隣接する<strong>3こ</strong>をなぞる</div>' +
            '<div class="rule-pill"><strong>順不同OK</strong>（12→3→4も可）</div>' +
            '<div class="rule-pill">6〜9の段同士は<strong>×2</strong> / フィーバー<strong>×3</strong></div>';
        }
      }
    }
    for (var mb = 0; mb < modeButtons.length; mb++) {
      modeButtons[mb].addEventListener('click', function () {
        var nextMode = this.getAttribute('data-mode');
        engine.setMode(nextMode);
        syncModeUI();
      });
    }
    syncModeUI();

    engine.emitHUD();
    engine.emitEquation();

    // Update sound icon state
    function syncSoundIcon() {
      var muted = sound.isMuted();
      btnSound.setAttribute('aria-pressed', muted ? 'false' : 'true');
      btnSound.querySelector('.ico-sound-on').classList.toggle('hidden', muted);
      btnSound.querySelector('.ico-sound-off').classList.toggle('hidden', !muted);
    }
    syncSoundIcon();

    // Main animation loop
    var lastTime = performance.now();
    function loop(now) {
      var dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      engine.update(dt);
      renderer.render();
      global.requestAnimationFrame(loop);
    }
    global.requestAnimationFrame(loop);

    // Responsive resize & orientation handling
    var resizeTimer = null;
    function scheduleResize() {
      document.documentElement.style.setProperty('--vh', (global.innerHeight * 0.01) + 'px');
      renderer.resize();
      if (resizeTimer) clearTimeout(resizeTimer);
      resizeTimer = setTimeout(function () {
        renderer.resize();
      }, 120);
    }
    global.addEventListener('resize', scheduleResize, { passive: true });
    global.addEventListener('orientationchange', function () {
      setTimeout(scheduleResize, 120);
      setTimeout(scheduleResize, 320);
    }, { passive: true });
    if (global.ResizeObserver) {
      var ro = new global.ResizeObserver(function () {
        renderer.resize();
      });
      ro.observe(boardFrame);
    }

    // Pointer Events for smooth PC mouse + iPad/Android/iPhone touch tracing
    var activePointerId = null;
    function getCanvasPoint(e) {
      var rect = canvas.getBoundingClientRect();
      return {
        x: e.clientX - rect.left,
        y: e.clientY - rect.top
      };
    }

    canvas.addEventListener('pointerdown', function (e) {
      if (!modalInfo.classList.contains('hidden')) return;
      if (e.button !== undefined && e.button !== 0 && e.pointerType === 'mouse') return;
      e.preventDefault();
      if (activePointerId !== null) return;
      activePointerId = e.pointerId;
      try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
      var pt = getCanvasPoint(e);
      engine.onPointerDown(pt.x, pt.y);
    }, { passive: false });

    canvas.addEventListener('pointermove', function (e) {
      if (activePointerId !== e.pointerId) return;
      e.preventDefault();
      var pt = getCanvasPoint(e);
      engine.onPointerMove(pt.x, pt.y);
    }, { passive: false });

    function finishPointer(e) {
      if (activePointerId !== e.pointerId) return;
      e.preventDefault();
      activePointerId = null;
      try { canvas.releasePointerCapture(e.pointerId); } catch (err) {}
      engine.onPointerUp();
    }
    canvas.addEventListener('pointerup', finishPointer, { passive: false });
    canvas.addEventListener('pointercancel', finishPointer, { passive: false });
    canvas.addEventListener('contextmenu', function (e) { e.preventDefault(); });

    // Action buttons (Start, Retry, Shuffle, Hint, Restart, To Title)
    $('btn-start').addEventListener('click', function () { engine.startGame(); });
    $('btn-retry').addEventListener('click', function () { engine.startGame(); });
    $('btn-to-title').addEventListener('click', function () { engine.toTitle(); });

    var actionButtons = document.querySelectorAll('[data-action]');
    for (var i = 0; i < actionButtons.length; i++) {
      actionButtons[i].addEventListener('click', function () {
        var act = this.getAttribute('data-action');
        if (act === 'shuffle') engine.shuffleBoard(false);
        else if (act === 'hint') engine.triggerHint();
        else if (act === 'restart') {
          if (engine.phase === 'playing') engine.startGame();
          else engine.startGame();
        }
      });
    }

    btnSound.addEventListener('click', function () {
      sound.toggleMute();
      syncSoundIcon();
    });

    // Info / MIT License Modal
    function openInfoModal() {
      modalInfo.classList.remove('hidden');
      engine.onPointerUp();
    }
    function closeInfoModal() {
      modalInfo.classList.add('hidden');
    }
    btnInfo.addEventListener('click', openInfoModal);
    btnInfoClose.addEventListener('click', closeInfoModal);
    modalInfo.addEventListener('click', function (e) {
      if (e.target === modalInfo) closeInfoModal();
    });

    // Keyboard shortcuts (PC convenience)
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        if (!modalInfo.classList.contains('hidden')) closeInfoModal();
        return;
      }
      if (!modalInfo.classList.contains('hidden')) return;
      if (e.code === 'Space') {
        e.preventDefault();
        if (engine.phase === 'playing') engine.shuffleBoard(false);
        else engine.startGame();
      } else if (e.key === 'Enter' && engine.phase !== 'playing') {
        e.preventDefault();
        engine.startGame();
      } else if ((e.key === 'h' || e.key === 'H') && engine.phase === 'playing') {
        engine.triggerHint();
      } else if ((e.key === 'm' || e.key === 'M')) {
        sound.toggleMute();
        syncSoundIcon();
      }
    });

    // Fullscreen toggle (Chrome / Android / supported browsers + iOS Safari guidance)
    function isFullscreen() {
      return !!(document.fullscreenElement || document.webkitFullscreenElement);
    }
    function syncFullscreenIcon() {
      var fs = isFullscreen();
      btnFullscreen.querySelector('.ico-fs-enter').classList.toggle('hidden', fs);
      btnFullscreen.querySelector('.ico-fs-exit').classList.toggle('hidden', !fs);
    }
    document.addEventListener('fullscreenchange', syncFullscreenIcon);
    document.addEventListener('webkitfullscreenchange', syncFullscreenIcon);

    btnFullscreen.addEventListener('click', function () {
      var docEl = document.documentElement;
      if (isFullscreen()) {
        if (document.exitFullscreen) document.exitFullscreen().catch(function () {});
        else if (document.webkitExitFullscreen) document.webkitExitFullscreen();
        return;
      }
      if (docEl.requestFullscreen) {
        docEl.requestFullscreen().catch(function () {
          showGlobalToast('このブラウザでは全画面表示を利用できません。ホーム画面に追加すると全画面で遊べます。');
        });
      } else if (docEl.webkitRequestFullscreen) {
        try {
          docEl.webkitRequestFullscreen();
        } catch (err) {
          showGlobalToast('共有ボタン →「ホーム画面に追加」から全画面で遊べます。');
        }
      } else {
        showGlobalToast('Safariでは、共有ボタン →「ホーム画面に追加」で全画面表示できます。', 4200);
      }
    });

    // PWA Install prompt (Chrome / Android Chrome)
    var deferredInstallPrompt = null;
    global.addEventListener('beforeinstallprompt', function (e) {
      e.preventDefault();
      deferredInstallPrompt = e;
      btnInstall.classList.remove('hidden');
    });
    btnInstall.addEventListener('click', function () {
      if (!deferredInstallPrompt) return;
      deferredInstallPrompt.prompt();
      deferredInstallPrompt.userChoice.then(function () {
        deferredInstallPrompt = null;
        btnInstall.classList.add('hidden');
      }).catch(function () {});
    });
    global.addEventListener('appinstalled', function () {
      btnInstall.classList.add('hidden');
      showGlobalToast('「くくツンツン」をインストールしました！');
    });

    // Strict protection against unintended scroll, drag, pinch-zoom, double-tap zoom
    function isInsideScrollable(target) {
      return !!(target && target.closest && (target.closest('.modal-body') || target.closest('.overlay-card')));
    }

    document.addEventListener('touchmove', function (e) {
      if (e.touches && e.touches.length > 1) {
        e.preventDefault();
        return;
      }
      if (!isInsideScrollable(e.target)) {
        e.preventDefault();
      }
    }, { passive: false });

    ['gesturestart', 'gesturechange', 'gestureend'].forEach(function (evName) {
      document.addEventListener(evName, function (e) { e.preventDefault(); }, { passive: false });
    });

    document.addEventListener('wheel', function (e) {
      if (e.ctrlKey) e.preventDefault();
    }, { passive: false });

    document.addEventListener('dragstart', function (e) {
      e.preventDefault();
    });

    // Double-tap zoom prevention on non-modal UI
    var lastTouchEnd = 0;
    document.addEventListener('touchend', function (e) {
      var now = Date.now();
      if (now - lastTouchEnd <= 300 && !isInsideScrollable(e.target)) {
        e.preventDefault();
      }
      lastTouchEnd = now;
    }, { passive: false });

    // Strict cache clearing helper & Service Worker registration (only on http/https)
    function clearCachesAndReload() {
      var tasks = [];
      if ('caches' in global) {
        tasks.push(
          global.caches.keys().then(function (keys) {
            return Promise.all(keys.map(function (k) { return global.caches.delete(k); }));
          }).catch(function () {})
        );
      }
      if ('serviceWorker' in navigator) {
        tasks.push(
          navigator.serviceWorker.getRegistrations().then(function (regs) {
            return Promise.all(regs.map(function (r) { return r.unregister(); }));
          }).catch(function () {})
        );
      }
      Promise.all(tasks).then(function () {
        var url = new URL(global.location.href);
        url.searchParams.set('nocache', String(Date.now()));
        global.location.replace(url.toString());
      });
    }
    btnClearCache.addEventListener('click', clearCachesAndReload);

    if ('serviceWorker' in navigator && /^https?:$/.test(global.location.protocol)) {
      global.addEventListener('load', function () {
        navigator.serviceWorker.register('sw.js?v=' + APP_VERSION, { updateViaCache: 'none' })
          .then(function (reg) {
            if (reg && reg.update) reg.update().catch(function () {});
          })
          .catch(function () {});
      });
    }

    global.KukuTsumu.version = APP_VERSION;
    global.KukuTsumu.clearCachesAndReload = clearCachesAndReload;
    global.KukuTsumu.engine = engine;
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})(window);
