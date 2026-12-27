(function () {
  'use strict';

  const Config = window.TrafficJam.Config;
  const Sound = window.TrafficJam.Sound;
  const Levels = window.TrafficJam.Levels;
  const EngineClass = window.TrafficJam.Engine;
  const RendererClass = window.TrafficJam.Renderer;

  let clearedLevels = new Set();
  let deferredInstallPrompt = null;
  let lastTouchEnd = 0;

  function loadPrefs() {
    try {
      const savedCleared = JSON.parse(window.localStorage.getItem(Config.STORAGE_KEYS.clearedLevels) || '[]');
      if (Array.isArray(savedCleared)) {
        clearedLevels = new Set(savedCleared.map(Number).filter((n) => !Number.isNaN(n)));
      }
    } catch (_err) {
      clearedLevels = new Set();
    }

    try {
      const cb = window.localStorage.getItem(Config.STORAGE_KEYS.colorblind) === '1';
      document.body.classList.toggle('colorblind-mode', cb);
    } catch (_err) {
      // Ignore
    }
  }

  function saveCleared() {
    try {
      window.localStorage.setItem(
        Config.STORAGE_KEYS.clearedLevels,
        JSON.stringify(Array.from(clearedLevels))
      );
    } catch (_err) {
      // Ignore
    }
  }

  function loadLastLevelIndex() {
    try {
      const raw = window.localStorage.getItem(Config.STORAGE_KEYS.lastLevel);
      const idx = raw !== null ? parseInt(raw, 10) : 0;
      if (!Number.isNaN(idx) && idx >= 0 && idx < Levels.getCount()) {
        return idx;
      }
    } catch (_err) {
      // Ignore
    }
    return 0;
  }

  function saveLastLevelIndex(idx) {
    try {
      window.localStorage.setItem(Config.STORAGE_KEYS.lastLevel, String(idx));
    } catch (_err) {
      // Ignore
    }
  }

  function isIOS() {
    const ua = navigator.userAgent || '';
    const isAppleMobile = /iPhone|iPad|iPod/i.test(ua);
    const isIPadOS = navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;
    return isAppleMobile || isIPadOS;
  }

  function isStandalone() {
    return (
      (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) ||
      (window.matchMedia && window.matchMedia('(display-mode: fullscreen)').matches) ||
      window.navigator.standalone === true
    );
  }

  /* Strict Cache Purging & Update Check */
  async function purgeAllCaches() {
    try {
      if ('caches' in window && typeof window.caches.keys === 'function') {
        const keys = await window.caches.keys();
        await Promise.all(keys.map((k) => window.caches.delete(k)));
      }
    } catch (_err) {
      // Ignore
    }
  }

  async function registerNoCacheServiceWorker() {
    if (!('serviceWorker' in navigator)) return;
    if (window.location.protocol !== 'http:' && window.location.protocol !== 'https:') return;

    try {
      const swUrl = './sw.js?v=' + encodeURIComponent(Config.BUILD_ID);
      const reg = await navigator.serviceWorker.register(swUrl, { updateViaCache: 'none' });
      if (reg && typeof reg.update === 'function') {
        reg.update().catch(() => {});
      }
    } catch (_err) {
      // Service worker registration may fail on non-secure origins; ignore gracefully
    }
  }

  async function checkLatestVersion() {
    if (window.location.protocol !== 'http:' && window.location.protocol !== 'https:') return;
    if (Config.BUILD_ID === '__BUILD_ID__') return;

    try {
      const res = await fetch('./version.json?t=' + Date.now(), {
        cache: 'no-store',
        headers: { 'Cache-Control': 'no-cache' }
      });
      if (!res.ok) return;
      const data = await res.json();
      if (!data || !data.buildId || data.buildId === Config.BUILD_ID) return;

      const lastReloaded = window.sessionStorage.getItem(Config.STORAGE_KEYS.reloadedBuild);
      if (lastReloaded === data.buildId) return;
      window.sessionStorage.setItem(Config.STORAGE_KEYS.reloadedBuild, data.buildId);

      await purgeAllCaches();
      const nextUrl = new URL(window.location.href);
      nextUrl.searchParams.set('t', String(Date.now()));
      window.location.replace(nextUrl.toString());
    } catch (_err) {
      // Offline or blocked; continue with current build
    }
  }

  /* Gesture, Zoom, Drag & Unintended Scroll Protection */
  function installTouchGuards() {
    document.addEventListener('gesturestart', (e) => e.preventDefault(), { passive: false });
    document.addEventListener('gesturechange', (e) => e.preventDefault(), { passive: false });
    document.addEventListener('gestureend', (e) => e.preventDefault(), { passive: false });

    document.addEventListener('dragstart', (e) => e.preventDefault(), { passive: false });
    document.addEventListener('selectstart', (e) => {
      if (!e.target.closest('[data-scrollable]')) {
        e.preventDefault();
      }
    }, { passive: false });
    document.addEventListener('contextmenu', (e) => {
      e.preventDefault();
    }, { passive: false });

    // Prevent pinch-to-zoom & unintended page drag outside scrollable modals
    document.addEventListener('touchmove', (e) => {
      if (e.touches && e.touches.length > 1) {
        e.preventDefault();
        return;
      }
      if (!e.target || !e.target.closest('[data-scrollable]')) {
        e.preventDefault();
      }
    }, { passive: false });

    // Prevent iOS Safari double-tap zoom
    document.addEventListener('touchend', (e) => {
      const now = Date.now();
      if (now - lastTouchEnd <= 320) {
        if (e.target && !e.target.closest('button, a')) {
          e.preventDefault();
        }
      }
      lastTouchEnd = now;
    }, { passive: false });

    // Prevent Ctrl+wheel zoom on desktop browsers
    document.addEventListener('wheel', (e) => {
      if (e.ctrlKey || !e.target || !e.target.closest('[data-scrollable]')) {
        e.preventDefault();
      }
    }, { passive: false });
  }

  function init() {
    loadPrefs();
    installTouchGuards();

    const dom = {
      levelBadge: document.getElementById('level-badge'),
      levelSubtitle: document.getElementById('level-subtitle'),
      remainingGroups: document.getElementById('remaining-groups'),
      progressFill: document.getElementById('progress-fill'),
      passengerZone: document.getElementById('passenger-zone'),
      queueTrack: document.getElementById('queue-track'),
      queueOverflow: document.getElementById('queue-overflow'),
      waitingBays: document.getElementById('waiting-bays'),
      bayCounter: document.getElementById('bay-counter'),
      parkingZone: document.getElementById('parking-zone'),
      parkingBoard: document.getElementById('parking-board'),
      fxLayer: document.getElementById('fx-layer'),
      toast: document.getElementById('toast'),
      btnLevelSelect: document.getElementById('btn-level-select'),
      btnHint: document.getElementById('btn-hint'),
      btnColorblind: document.getElementById('btn-colorblind'),
      btnSound: document.getElementById('btn-sound'),
      btnReset: document.getElementById('btn-reset'),
      btnFullscreen: document.getElementById('btn-fullscreen'),
      btnInstall: document.getElementById('btn-install'),
      btnInfo: document.getElementById('btn-info'),
      levelGrid: document.getElementById('level-grid'),
      modalLevels: document.getElementById('modal-levels'),
      modalWin: document.getElementById('modal-win'),
      modalLose: document.getElementById('modal-lose'),
      modalIos: document.getElementById('modal-ios'),
      modalLicense: document.getElementById('modal-license')
    };

    // Populate version/build in license modal
    const verEl = document.getElementById('license-version');
    const buildEl = document.getElementById('license-build');
    if (verEl) verEl.textContent = Config.APP_VERSION;
    if (buildEl) buildEl.textContent = Config.BUILD_ID;

    // Reflect initial sound & colorblind button state
    function syncToggleButtons() {
      dom.btnSound.textContent = Sound.isMuted() ? '🔇' : '🔊';
      dom.btnSound.classList.toggle('is-active', !Sound.isMuted());
      dom.btnColorblind.classList.toggle('is-active', document.body.classList.contains('colorblind-mode'));
      const fsActive = Boolean(document.fullscreenElement || document.webkitFullscreenElement || isStandalone());
      dom.btnFullscreen.classList.toggle('is-active', fsActive);
    }

    let renderer = null;
    const engine = new EngineClass({
      onChange() {
        if (renderer) renderer.render(engine.getSnapshot());
      },
      onLevelLoaded(info) {
        saveLastLevelIndex(info.levelIndex);
        if (renderer) renderer.setHintVehicle(null);
      },
      onBlocked(info) {
        Sound.blocked();
        renderer.animateBlocked(info.vehicle.id, info.blocker.id);
        renderer.showToast('前方に別の車があります', 'warn');
      },
      onBaysFull() {
        Sound.blocked();
        renderer.showToast('待機レーン（5枠）が満車です', 'error');
      },
      onDispatchStart(info) {
        Sound.dispatch();
        renderer.setHintVehicle(null);
        renderer.animateDispatchToBay(info.vehicle, info.bayIndex);
      },
      onBoardStart(info) {
        renderer.animateBoardingOneByOne(info.group, info.bayIndex);
      },
      onBoardPerson(info) {
        Sound.boardStep(info.stepIndex);
        renderer.updateSingleBay(info.bayIndex, info.bay);
      },
      onRotaryShift(info) {
        renderer.animateRotaryShift(info);
      },
      onDepartStart(info) {
        Sound.depart();
        renderer.animateDepartBay(info.bayIndex, info.bay);
      },
      onWin(info) {
        Sound.win();
        clearedLevels.add(info.level.level);
        saveCleared();

        const isLast = info.levelIndex >= Levels.getCount() - 1;
        document.getElementById('win-level').textContent = 'Lv.' + info.level.level + ' ' + info.level.title;
        document.getElementById('win-moves').textContent = '出庫 ' + info.moves + '回';
        document.getElementById('win-message').textContent = isLast
          ? '全10レベル制覇おめでとうございます！'
          : 'すべての乗客グループを送り出しました！';
        const nextBtn = document.getElementById('btn-win-next');
        nextBtn.textContent = isLast ? 'Lv.1から遊ぶ ▶' : '次のレベルへ ▶';
        openModal(dom.modalWin);
      },
      onLose(info) {
        Sound.lose();
        document.getElementById('lose-level').textContent = 'Lv.' + info.level.level + ' ' + info.level.title;
        document.getElementById('lose-progress').textContent =
          engine.boardedGroups + '/' + engine.totalGroups + '組 乗車済';
        openModal(dom.modalLose);
      }
    });

    renderer = new RendererClass(dom, {
      onVehicleTap(vehicleId) {
        Sound.unlock();
        engine.dispatchVehicle(vehicleId);
      }
    });

    function openModal(modal) {
      if (!modal) return;
      modal.hidden = false;
    }

    function closeModal(modal) {
      if (!modal) return;
      modal.hidden = true;
    }

    function renderLevelGrid() {
      dom.levelGrid.innerHTML = '';
      for (let i = 0; i < Levels.getCount(); i++) {
        const meta = Levels.getLevelMeta(i);
        const tile = document.createElement('button');
        tile.type = 'button';
        tile.className = 'level-tile';
        if (i === engine.levelIndex) tile.classList.add('is-current');
        if (clearedLevels.has(meta.level)) tile.classList.add('is-cleared');

        const num = document.createElement('span');
        num.className = 'level-tile-num';
        num.textContent = 'Lv.' + meta.level;

        const name = document.createElement('span');
        name.className = 'level-tile-name';
        name.textContent = meta.title;

        const metaEl = document.createElement('span');
        metaEl.className = 'level-tile-meta';
        metaEl.textContent =
          meta.gridSize.rows + '×' + meta.gridSize.cols + ' ・ ' +
          meta.vehicleCount + '台 ・ ' + meta.groupCount + '組 (' + meta.peopleCount + '人)';

        tile.appendChild(num);
        tile.appendChild(name);
        tile.appendChild(metaEl);

        tile.addEventListener('click', () => {
          Sound.unlock();
          Sound.click();
          closeModal(dom.modalLevels);
          engine.loadLevel(i);
        });

        dom.levelGrid.appendChild(tile);
      }
    }

    // Close modal buttons & backdrop click
    document.querySelectorAll('[data-close-modal]').forEach((btn) => {
      btn.addEventListener('click', () => {
        Sound.click();
        const id = btn.getAttribute('data-close-modal');
        closeModal(document.getElementById(id));
      });
    });

    [dom.modalLevels, dom.modalIos, dom.modalLicense].forEach((m) => {
      m.addEventListener('click', (e) => {
        if (e.target === m) closeModal(m);
      });
    });

    // Header actions
    dom.btnLevelSelect.addEventListener('click', () => {
      Sound.unlock();
      Sound.click();
      renderLevelGrid();
      openModal(dom.modalLevels);
    });

    dom.btnHint.addEventListener('click', () => {
      Sound.unlock();
      const hint = engine.getHint();
      if (hint.ok) {
        Sound.click();
        renderer.setHintVehicle(hint.vehicleId);
        renderer.showToast('光っている車を出庫しよう！');
      } else if (hint.reason === 'deadlock') {
        Sound.blocked();
        renderer.showToast('手詰まりかも？やり直しを検討してください', 'error');
      } else if (hint.reason === 'waiting') {
        renderer.showToast('乗車完了を待ってください');
      }
    });

    dom.btnColorblind.addEventListener('click', () => {
      Sound.unlock();
      Sound.click();
      const next = !document.body.classList.contains('colorblind-mode');
      document.body.classList.toggle('colorblind-mode', next);
      try {
        window.localStorage.setItem(Config.STORAGE_KEYS.colorblind, next ? '1' : '0');
      } catch (_err) {
        // Ignore
      }
      syncToggleButtons();
      renderer.showToast(next ? '色覚サポート：記号強調 ON' : '色覚サポート：通常表示');
    });

    dom.btnSound.addEventListener('click', () => {
      Sound.toggleMute();
      syncToggleButtons();
      renderer.showToast(Sound.isMuted() ? 'サウンド OFF' : 'サウンド ON');
    });

    dom.btnReset.addEventListener('click', () => {
      Sound.unlock();
      Sound.click();
      engine.restartLevel();
      renderer.showToast('レベルをリセットしました');
    });

    dom.btnFullscreen.addEventListener('click', async () => {
      Sound.unlock();
      Sound.click();
      if (isIOS()) {
        if (isStandalone()) {
          renderer.showToast('全画面モードで動作中です');
        } else {
          openModal(dom.modalIos);
        }
        return;
      }

      try {
        const fsEl = document.fullscreenElement || document.webkitFullscreenElement;
        if (!fsEl) {
          const target = document.documentElement;
          if (target.requestFullscreen) {
            await target.requestFullscreen();
          } else if (target.webkitRequestFullscreen) {
            await target.webkitRequestFullscreen();
          } else {
            renderer.showToast('このブラウザは全画面APIに未対応です', 'warn');
          }
        } else {
          if (document.exitFullscreen) {
            await document.exitFullscreen();
          } else if (document.webkitExitFullscreen) {
            await document.webkitExitFullscreen();
          }
        }
      } catch (_err) {
        renderer.showToast('全画面表示を切り替えられませんでした', 'warn');
      }
      syncToggleButtons();
      window.setTimeout(() => renderer.fitLayout(), 160);
    });

    document.addEventListener('fullscreenchange', () => {
      syncToggleButtons();
      window.setTimeout(() => renderer.fitLayout(), 120);
    });

    // PWA Install prompt (Chrome / Edge / Android Chrome)
    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      deferredInstallPrompt = e;
      if (dom.btnInstall) dom.btnInstall.hidden = false;
    });

    window.addEventListener('appinstalled', () => {
      deferredInstallPrompt = null;
      if (dom.btnInstall) dom.btnInstall.hidden = true;
      renderer.showToast('アプリをインストールしました！');
    });

    dom.btnInstall.addEventListener('click', async () => {
      Sound.unlock();
      Sound.click();
      if (!deferredInstallPrompt) return;
      deferredInstallPrompt.prompt();
      try {
        await deferredInstallPrompt.userChoice;
      } catch (_err) {
        // Ignore
      }
      deferredInstallPrompt = null;
      dom.btnInstall.hidden = true;
    });

    // Discreet copyright / MIT license modal button
    dom.btnInfo.addEventListener('click', () => {
      Sound.unlock();
      Sound.click();
      openModal(dom.modalLicense);
    });

    // Win / Lose modal buttons
    document.getElementById('btn-win-retry').addEventListener('click', () => {
      Sound.click();
      closeModal(dom.modalWin);
      engine.restartLevel();
    });

    document.getElementById('btn-win-next').addEventListener('click', () => {
      Sound.click();
      closeModal(dom.modalWin);
      const nextIdx = (engine.levelIndex + 1) % Levels.getCount();
      engine.loadLevel(nextIdx);
    });

    document.getElementById('btn-lose-retry').addEventListener('click', () => {
      Sound.click();
      closeModal(dom.modalLose);
      engine.restartLevel();
    });

    document.getElementById('btn-lose-levels').addEventListener('click', () => {
      Sound.click();
      closeModal(dom.modalLose);
      renderLevelGrid();
      openModal(dom.modalLevels);
    });

    // First user gesture unlocks Web Audio on iOS Safari
    window.addEventListener('pointerdown', () => Sound.unlock(), { once: true, passive: true });

    // Expose debug/verification handle
    window.TrafficJam.app = {
      engine: engine,
      renderer: renderer,
      levels: Levels,
      openModal: openModal,
      closeModal: closeModal
    };

    syncToggleButtons();
    engine.loadLevel(loadLastLevelIndex());

    // Strict cache hygiene on HTTP(S)
    purgeAllCaches().then(() => {
      registerNoCacheServiceWorker();
      checkLatestVersion();
    });

    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') {
        checkLatestVersion();
      }
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
