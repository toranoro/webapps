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
  let activeChapterId = 1;
  let isOnTitleScreen = true;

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
      waitingZoneTitle: document.getElementById('waiting-zone-title'),
      bayCounter: document.getElementById('bay-counter'),
      gimmickStrip: document.getElementById('gimmick-strip'),
      parkingZone: document.getElementById('parking-zone'),
      parkingBoard: document.getElementById('parking-board'),
      fxLayer: document.getElementById('fx-layer'),
      toast: document.getElementById('toast'),
      titleScreen: document.getElementById('title-screen'),
      titleCurrentLabel: document.getElementById('title-current-label'),
      titleClearedCount: document.getElementById('title-cleared-count'),
      titleProgressFill: document.getElementById('title-progress-fill'),
      titleVersionNum: document.getElementById('title-version-num'),
      btnHome: document.getElementById('btn-home'),
      btnTitlePlay: document.getElementById('btn-title-play'),
      btnTitleLevels: document.getElementById('btn-title-levels'),
      btnTitleSound: document.getElementById('btn-title-sound'),
      btnTitleFullscreen: document.getElementById('btn-title-fullscreen'),
      btnTitleInstall: document.getElementById('btn-title-install'),
      btnLevelSelect: document.getElementById('btn-level-select'),
      btnHint: document.getElementById('btn-hint'),
      btnColorblind: document.getElementById('btn-colorblind'),
      btnSound: document.getElementById('btn-sound'),
      btnReset: document.getElementById('btn-reset'),
      btnFullscreen: document.getElementById('btn-fullscreen'),
      btnInstall: document.getElementById('btn-install'),
      btnInfo: document.getElementById('btn-info'),
      levelProgressSummary: document.getElementById('level-progress-summary'),
      chapterTabs: document.getElementById('chapter-tabs'),
      levelGrid: document.getElementById('level-grid'),
      loseMessage: document.getElementById('lose-message'),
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
      const muted = Sound.isMuted();
      dom.btnSound.textContent = muted ? '🔇' : '🔊';
      dom.btnSound.classList.toggle('is-active', !muted);
      dom.btnColorblind.classList.toggle('is-active', document.body.classList.contains('colorblind-mode'));
      const fsActive = Boolean(document.fullscreenElement || document.webkitFullscreenElement || isStandalone());
      dom.btnFullscreen.classList.toggle('is-active', fsActive);

      if (dom.btnTitleSound) {
        dom.btnTitleSound.textContent = muted ? '🔇 音OFF' : '🔊 音ON';
        dom.btnTitleSound.classList.toggle('is-active', !muted);
      }
      if (dom.btnTitleFullscreen) {
        dom.btnTitleFullscreen.classList.toggle('is-active', fsActive);
      }
    }

    let renderer = null;
    const engine = new EngineClass({
      onChange() {
        if (renderer) renderer.render(engine.getSnapshot());
      },
      onLevelLoaded(info) {
        saveLastLevelIndex(info.levelIndex);
        updateTitleScreenUI();
        if (renderer) {
          renderer.setHintVehicle(null);
          if (isOnTitleScreen) return;
          if (info.level && info.level.isBoss) {
            renderer.showToast('👑 BOSS: Lv.' + info.level.level + ' ' + info.level.title, 'warn');
          } else if (info.level && info.level.gimmicks && info.level.gimmicks.length > 0 && info.level.level === 11) {
            renderer.showToast('🧱 固定柱が登場！回避して出庫しよう');
          } else if (info.level && info.level.level === 21) {
            renderer.showToast('❓ ミステリー車：前が空くと色が判明！');
          } else if (info.level && info.level.level === 36) {
            renderer.showToast('🚧 工事中の駐車枠は条件達成で解放！');
          } else if (info.level && info.level.level === 41) {
            renderer.showToast('👤 うねり列の乗客はロータリー入りで判明！');
          } else if (info.level && info.level.level === 51) {
            renderer.showToast('❄ 氷結車：他の車を出庫して解凍しよう！');
          } else if (info.level && info.level.level === 56) {
            renderer.showToast('🚇 トンネル車庫：次の車が湧き出ます！');
          } else if (info.level && info.level.level === 66) {
            renderer.showToast('🔑 鍵持ち車を先に出庫してロック解除！');
          } else if (info.level && info.level.level === 68) {
            renderer.showToast('🌈 オレンジ色参戦！全7色チャレンジ');
          } else if (info.level && info.level.level === 71) {
            renderer.showToast('🌈 水色参戦！全8色フルパレット');
          } else if (info.level && info.level.level === 81) {
            renderer.showToast('💣 時限爆弾車：0になる前に出庫しよう！', 'error');
          }
        }
      },
      onBlocked(info) {
        Sound.blocked();
        renderer.animateBlocked(info.vehicle.id, info.blocker.id);
        renderer.showToast('前方に別の車があります', 'warn');
      },
      onVehicleLocked(info) {
        Sound.blocked();
        renderer.animateBlocked(info.vehicle.id, info.keyVehicle ? info.keyVehicle.id : null);
        renderer.showToast('🔑' + info.vehicle.lockedBy + ' の鍵持ち車を先に出庫しよう', 'warn');
      },
      onVehicleFrozen(info) {
        Sound.blocked();
        renderer.animateBlocked(info.vehicle.id, null);
        renderer.showToast('❄ あと ' + info.vehicle.iceCount + ' 台出庫すると解凍されます', 'warn');
      },
      onMysteryReveal(info) {
        Sound.reveal();
        window.setTimeout(() => renderer.animateReveal(info.vehicleIds), 24);
      },
      onIceBroken(info) {
        Sound.iceBreak();
        window.setTimeout(() => renderer.animateIceBreak(info.vehicleIds), 24);
      },
      onKeyUnlocked(info) {
        Sound.unlockKey();
        window.setTimeout(() => renderer.animateKeyUnlock(info.unlockedIds), 24);
        renderer.showToast('🔓 鍵' + info.keyId + ' でロック解除！');
      },
      onTunnelSpawn() {
        Sound.tunnelSpawn();
      },
      onBayUnlocked(info) {
        Sound.bayUnlock();
        renderer.showToast('🎉 駐車枠 P' + (info.bayIndex + 1) + ' が解放されました！');
      },
      onBombWarn() {
        Sound.bombWarn();
        renderer.showToast('💣 爆弾車のカウントが残りわずか！', 'error');
      },
      onBombExploded(info) {
        Sound.bombExplode();
        renderer.animateBombExplode(info.vehicle.id);
        renderer.showToast('💥 時限爆弾が爆発しました…', 'error');
      },
      onBaysFull() {
        Sound.blocked();
        renderer.showToast('利用可能な待機レーンが満車です', 'error');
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
          ? '全100レベル完全制覇おめでとうございます！！🏆'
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
        if (dom.loseMessage) {
          dom.loseMessage.textContent = info.reason === 'bomb'
            ? '時限爆弾車（💣）のカウントが0になり爆発しました！'
            : '利用可能な待機レーンが埋まり、先頭の乗客グループを乗せられる車がありません。';
        }
        openModal(dom.modalLose);
      }
    });

    renderer = new RendererClass(dom, {
      onVehicleTap(vehicleId) {
        Sound.unlock();
        engine.dispatchVehicle(vehicleId);
      }
    });

    function updateTitleScreenUI() {
      if (!dom.titleScreen) return;
      const meta = Levels.getLevelMeta(engine.levelIndex);
      const total = Levels.getCount();
      const cleared = clearedLevels.size;
      const pct = total > 0 ? Math.round((cleared / total) * 100) : 0;

      if (dom.titleCurrentLabel) {
        dom.titleCurrentLabel.textContent = 'Lv.' + meta.level + ' ' + meta.title;
      }
      if (dom.titleClearedCount) {
        dom.titleClearedCount.textContent = cleared + ' / ' + total + ' クリア';
      }
      if (dom.titleProgressFill) {
        dom.titleProgressFill.style.width = pct + '%';
      }
      if (dom.btnTitlePlay) {
        dom.btnTitlePlay.textContent = (cleared > 0 || engine.levelIndex > 0)
          ? '▶ つづきから（Lv.' + meta.level + '）'
          : '▶ ゲームスタート（Lv.1）';
      }
      if (dom.titleVersionNum) {
        dom.titleVersionNum.textContent = Config.APP_VERSION;
      }
    }

    function showTitleScreen() {
      if (!dom.titleScreen) return;
      isOnTitleScreen = true;
      closeModal(dom.modalWin);
      closeModal(dom.modalLose);
      updateTitleScreenUI();
      dom.titleScreen.classList.remove('is-leaving');
      dom.titleScreen.hidden = false;
    }

    function hideTitleScreen(playChime) {
      if (!dom.titleScreen || !isOnTitleScreen) return;
      isOnTitleScreen = false;
      if (playChime) Sound.startGame();
      dom.titleScreen.classList.add('is-leaving');
      window.setTimeout(() => {
        if (!isOnTitleScreen) {
          dom.titleScreen.hidden = true;
          dom.titleScreen.classList.remove('is-leaving');
          if (renderer) renderer.fitLayout();
        }
      }, 220);
    }

    function openModal(modal) {
      if (!modal) return;
      modal.hidden = false;
    }

    function closeModal(modal) {
      if (!modal) return;
      modal.hidden = true;
    }

    function findChapterIdForLevel(levelNum) {
      const chapters = Config.CHAPTERS || [];
      for (let i = 0; i < chapters.length; i++) {
        if (levelNum >= chapters[i].range[0] && levelNum <= chapters[i].range[1]) {
          return chapters[i].id;
        }
      }
      return 1;
    }

    function renderChapterTabs() {
      if (!dom.chapterTabs) return;
      dom.chapterTabs.innerHTML = '';
      const chapters = Config.CHAPTERS || [];
      for (let i = 0; i < chapters.length; i++) {
        const ch = chapters[i];
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'chapter-tab' + (activeChapterId === ch.id ? ' is-active' : '');
        btn.textContent = ch.range[0] + '-' + ch.range[1];
        btn.title = ch.name + '：' + ch.desc;
        btn.addEventListener('click', () => {
          Sound.click();
          activeChapterId = ch.id;
          renderChapterTabs();
          renderLevelGrid();
        });
        dom.chapterTabs.appendChild(btn);
      }
      const allBtn = document.createElement('button');
      allBtn.type = 'button';
      allBtn.className = 'chapter-tab' + (activeChapterId === 'all' ? ' is-active' : '');
      allBtn.textContent = '全100';
      allBtn.addEventListener('click', () => {
        Sound.click();
        activeChapterId = 'all';
        renderChapterTabs();
        renderLevelGrid();
      });
      dom.chapterTabs.appendChild(allBtn);
    }

    function renderLevelGrid() {
      if (dom.levelProgressSummary) {
        dom.levelProgressSummary.textContent =
          'クリア済: ' + clearedLevels.size + ' / ' + Levels.getCount();
      }
      dom.levelGrid.innerHTML = '';
      for (let i = 0; i < Levels.getCount(); i++) {
        const meta = Levels.getLevelMeta(i);
        if (activeChapterId !== 'all' && meta.chapter !== activeChapterId) continue;

        const tile = document.createElement('button');
        tile.type = 'button';
        tile.className = 'level-tile';
        if (i === engine.levelIndex) tile.classList.add('is-current');
        if (clearedLevels.has(meta.level)) tile.classList.add('is-cleared');
        if (meta.isBoss) tile.classList.add('is-boss');

        const top = document.createElement('div');
        top.className = 'level-tile-top';
        const num = document.createElement('span');
        num.className = 'level-tile-num';
        num.textContent = 'Lv.' + meta.level;
        top.appendChild(num);

        if (meta.isBoss) {
          const boss = document.createElement('span');
          boss.className = 'boss-pill';
          boss.textContent = 'BOSS';
          top.appendChild(boss);
        }

        const name = document.createElement('span');
        name.className = 'level-tile-name';
        name.textContent = meta.title;

        const metaEl = document.createElement('span');
        metaEl.className = 'level-tile-meta';
        metaEl.textContent =
          meta.gridSize.rows + '×' + meta.gridSize.cols + ' ・ ' +
          meta.colorCount + '色 ・ ' + meta.vehicleCount + '台 ・ ' +
          meta.groupCount + '組';

        tile.appendChild(top);
        tile.appendChild(name);
        tile.appendChild(metaEl);

        if (meta.gimmicks && meta.gimmicks.length > 0) {
          const gm = document.createElement('span');
          gm.className = 'level-tile-gimmicks';
          gm.textContent = meta.gimmicks
            .map((k) => (Config.GIMMICK_META[k] ? Config.GIMMICK_META[k].icon : ''))
            .join(' ');
          tile.appendChild(gm);
        }

        tile.addEventListener('click', () => {
          Sound.unlock();
          Sound.click();
          closeModal(dom.modalLevels);
          engine.loadLevel(i);
          hideTitleScreen(false);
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
      activeChapterId = findChapterIdForLevel(engine.levelIndex + 1);
      renderChapterTabs();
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

    async function handleFullscreenToggle() {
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
    }

    async function handleInstallPrompt() {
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
      if (dom.btnInstall) dom.btnInstall.hidden = true;
      if (dom.btnTitleInstall) dom.btnTitleInstall.hidden = true;
    }

    dom.btnFullscreen.addEventListener('click', handleFullscreenToggle);

    if (dom.btnHome) {
      dom.btnHome.addEventListener('click', () => {
        Sound.unlock();
        Sound.click();
        showTitleScreen();
      });
    }
    if (dom.btnTitlePlay) {
      dom.btnTitlePlay.addEventListener('click', () => {
        Sound.unlock();
        hideTitleScreen(true);
      });
    }
    if (dom.btnTitleLevels) {
      dom.btnTitleLevels.addEventListener('click', () => {
        Sound.unlock();
        Sound.click();
        activeChapterId = findChapterIdForLevel(engine.levelIndex + 1);
        renderChapterTabs();
        renderLevelGrid();
        openModal(dom.modalLevels);
      });
    }
    if (dom.btnTitleSound) {
      dom.btnTitleSound.addEventListener('click', () => {
        Sound.toggleMute();
        syncToggleButtons();
        renderer.showToast(Sound.isMuted() ? 'サウンド OFF' : 'サウンド ON');
      });
    }
    if (dom.btnTitleFullscreen) {
      dom.btnTitleFullscreen.addEventListener('click', handleFullscreenToggle);
    }
    if (dom.btnTitleInstall) {
      dom.btnTitleInstall.addEventListener('click', handleInstallPrompt);
    }

    document.addEventListener('fullscreenchange', () => {
      syncToggleButtons();
      window.setTimeout(() => renderer.fitLayout(), 120);
    });

    // PWA Install prompt (Chrome / Edge / Android Chrome)
    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      deferredInstallPrompt = e;
      if (dom.btnInstall) dom.btnInstall.hidden = false;
      if (dom.btnTitleInstall) dom.btnTitleInstall.hidden = false;
    });

    window.addEventListener('appinstalled', () => {
      deferredInstallPrompt = null;
      if (dom.btnInstall) dom.btnInstall.hidden = true;
      if (dom.btnTitleInstall) dom.btnTitleInstall.hidden = true;
      renderer.showToast('アプリをインストールしました！');
    });

    dom.btnInstall.addEventListener('click', handleInstallPrompt);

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
      activeChapterId = findChapterIdForLevel(engine.levelIndex + 1);
      renderChapterTabs();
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
      closeModal: closeModal,
      showTitleScreen: showTitleScreen,
      hideTitleScreen: hideTitleScreen
    };

    syncToggleButtons();
    engine.loadLevel(loadLastLevelIndex());
    updateTitleScreenUI();

    // Optional read-only 100-level full-replay self-test (?selftest=1)
    if (window.location.search.indexOf('selftest=1') !== -1) {
      window.setTimeout(() => {
        const t0 = performance.now();
        const results = Levels.validateAllLevels();
        const elapsed = Math.round(performance.now() - t0);
        const passed = results.filter((r) => r.valid).length;
        const failed = results.filter((r) => !r.valid);

        const chStats = {};
        results.forEach((r) => {
          const c = r.chapter || 1;
          if (!chStats[c]) chStats[c] = { pass: 0, total: 0 };
          chStats[c].total += 1;
          if (r.valid) chStats[c].pass += 1;
        });

        const lines = [
          '=== TRAFFIC JAM v' + Config.APP_VERSION + ' SELF-TEST ===',
          'PASS: ' + passed + '/' + results.length + '  (' + elapsed + ' ms, avg ' + (elapsed / results.length).toFixed(1) + ' ms/lv)',
          ''
        ];
        Object.keys(chStats).sort((a, b) => Number(a) - Number(b)).forEach((c) => {
          lines.push('Chapter ' + c + ': ' + chStats[c].pass + '/' + chStats[c].total);
        });
        if (failed.length > 0) {
          lines.push('', '--- FAILURES ---');
          failed.forEach((f) => lines.push('Lv.' + f.level + ' (' + f.title + '): ' + f.errors.join('; ')));
        }

        const pre = document.createElement('pre');
        pre.id = 'selftest-report';
        pre.setAttribute('data-scrollable', '');
        pre.style.cssText =
          'position:fixed;inset:8px;z-index:9999;background:#0f172a;color:' +
          (failed.length === 0 ? '#4ade80' : '#f87171') +
          ';border:2px solid ' + (failed.length === 0 ? '#22c55e' : '#ef4444') +
          ';border-radius:12px;padding:14px;overflow:auto;font-size:12px;line-height:1.5;margin:0;white-space:pre-wrap;user-select:text;';
        pre.textContent = lines.join('\n');
        document.body.appendChild(pre);
      }, 60);
    }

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
