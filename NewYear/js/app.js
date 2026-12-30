/* New Year Game Pack - Main Application Controller */
'use strict';

window.NYGP = window.NYGP || {};

NYGP.App = (function () {
  let currentRoute = 'portal';
  let activeGameModule = null;
  let deferredInstallPrompt = null;
  let swRegistration = null;

  const els = {};

  function isStandaloneMode() {
    return (
      window.matchMedia('(display-mode: fullscreen)').matches ||
      window.matchMedia('(display-mode: standalone)').matches ||
      window.navigator.standalone === true
    );
  }

  function isIOS() {
    const ua = window.navigator.userAgent || '';
    const isAppleMobile = /iPhone|iPad|iPod/.test(ua);
    const isIPadOS = navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;
    return isAppleMobile || isIPadOS;
  }

  function getFullscreenElement() {
    return document.fullscreenElement || document.webkitFullscreenElement || null;
  }

  function updateFullscreenButton() {
    if (!els.fullscreenBtn) return;
    const isFs = Boolean(getFullscreenElement()) || isStandaloneMode();
    els.fullscreenBtn.textContent = isFs ? '🗗' : '⛶';
    els.fullscreenBtn.setAttribute(
      'aria-label',
      isFs ? '全画面を解除' : '全画面表示'
    );
    els.fullscreenBtn.title = isFs ? '全画面を解除' : '全画面表示';
  }

  function toggleFullscreen() {
    NYGP.Audio.unlock();
    NYGP.Audio.tap();

    if (isStandaloneMode() && !getFullscreenElement()) {
      NYGP.Modal.showToast('すでに全画面アプリモードで表示中です', 'info');
      return;
    }

    const docEl = document.documentElement;
    if (getFullscreenElement()) {
      const exitFn = document.exitFullscreen || document.webkitExitFullscreen;
      if (exitFn) {
        Promise.resolve(exitFn.call(document)).catch(() => {});
      }
      return;
    }

    const reqFn = docEl.requestFullscreen || docEl.webkitRequestFullscreen;
    if (reqFn) {
      Promise.resolve(reqFn.call(docEl))
        .then(() => {
          updateFullscreenButton();
        })
        .catch(() => {
          showIOSFullscreenGuide();
        });
    } else if (isIOS()) {
      showIOSFullscreenGuide();
    } else {
      NYGP.Modal.showToast('このブラウザでは全画面表示APIが利用できません', 'info');
    }
  }

  function showIOSFullscreenGuide() {
    NYGP.Modal.open({
      title: 'iPhone / iPad で全画面表示する方法',
      content: `
        <div class="info-prose">
          <p>iOS / iPadOS の Safari では、ホーム画面に追加することでアドレスバーなしの<strong>全画面アプリ</strong>として快適に遊べます。</p>
          <ol class="guide-steps">
            <li>Safari の画面下（または右上）にある <strong>共有ボタン（↑□）</strong> をタップします。</li>
            <li>メニューから <strong>「ホーム画面に追加」</strong> を選びます。</li>
            <li>右上の <strong>「追加」</strong> をタップすると、ホーム画面にアイコンが作成されます。</li>
            <li>そのアイコンから起動すると、全画面で楽しめます！</li>
          </ol>
          <p class="guide-note">※ このアプリは縦向き・横向きのどちらでも遊べるように調整されています。</p>
        </div>
      `,
      actions: [{ label: 'わかりました', variant: 'primary' }]
    });
  }

  function handleInstallClick() {
    NYGP.Audio.unlock();
    NYGP.Audio.tap();

    if (deferredInstallPrompt) {
      deferredInstallPrompt.prompt();
      deferredInstallPrompt.userChoice.then((choice) => {
        if (choice && choice.outcome === 'accepted') {
          NYGP.Modal.showToast('アプリをインストールしました！', 'gold');
          if (els.installBtn) els.installBtn.classList.add('hidden');
        }
        deferredInstallPrompt = null;
      }).catch(() => {
        deferredInstallPrompt = null;
      });
    } else if (isIOS()) {
      showIOSFullscreenGuide();
    } else {
      NYGP.Modal.open({
        title: 'アプリをインストールする方法',
        content: `
          <div class="info-prose">
            <p>Chrome（PC / Android）をお使いの場合、ブラウザのメニューまたはアドレスバー右端のインストールアイコンから「お正月ゲーム！！」を追加できます。</p>
            <ul class="guide-steps">
              <li><strong>Android Chrome</strong>：右上「⋮」→「ホーム画面に追加 / アプリをインストール」</li>
              <li><strong>PC Chrome</strong>：アドレスバー右端の「インストール」アイコンをクリック</li>
              <li><strong>iPhone / iPad Safari</strong>：共有ボタン（↑□）→「ホーム画面に追加」</li>
            </ul>
            <p class="guide-note">※ インストール機能は HTTPS または localhost 配信時に有効になります。</p>
          </div>
        `,
        actions: [{ label: '閉じる', variant: 'primary' }]
      });
    }
  }

  function updateHeader(state) {
    if (els.coinCount) els.coinCount.textContent = String(state.coins);
    if (els.soundBtn) {
      els.soundBtn.textContent = state.muted ? '🔇' : '🔊';
      els.soundBtn.setAttribute('aria-label', state.muted ? '音をオンにする' : '音をミュートにする');
      els.soundBtn.title = state.muted ? 'サウンド OFF' : 'サウンド ON';
    }

    if (currentRoute === 'portal') {
      els.backBtn.classList.add('hidden');
      els.brandTitle.textContent = NYGP.CONFIG.appName;
    } else {
      els.backBtn.classList.remove('hidden');
      const game = NYGP.CONFIG.games.find((g) => g.id === currentRoute);
      els.brandTitle.textContent = game ? `${game.emoji} ${game.title}` : NYGP.CONFIG.appName;
    }
  }

  function openRoute(routeId) {
    if (activeGameModule && typeof activeGameModule.unmount === 'function') {
      activeGameModule.unmount();
      activeGameModule = null;
    }

    currentRoute = routeId;
    els.main.innerHTML = '';

    if (routeId === 'portal') {
      NYGP.Portal.mount(els.main, {
        onOpenGame: (id) => openRoute(id),
        onOpenSkins: openSkinsModal,
        onOpenSound: openSoundModal
      });
      NYGP.Audio.playBgm('portal');
    } else if (NYGP.Games && NYGP.Games[routeId]) {
      activeGameModule = NYGP.Games[routeId];
      activeGameModule.mount(els.main, {
        onBack: () => openRoute('portal')
      });
      if (NYGP.CONFIG.bgmTracks && NYGP.CONFIG.bgmTracks[routeId]) {
        NYGP.Audio.playBgm(routeId);
      }
    } else {
      openRoute('portal');
      return;
    }

    updateHeader(NYGP.Store.getState());
  }

  function openSoundModal() {
    NYGP.Audio.unlock();
    NYGP.Audio.tap();

    const state = NYGP.Store.getState();
    const oggOk = NYGP.Audio.isOggSupported();
    const info = NYGP.Audio.getBgmInfo();
    const tracks = NYGP.CONFIG.bgmTracks || {};

    const trackButtons = Object.keys(tracks).map((id) => {
      const t = tracks[id];
      const active = info.trackId === id && state.bgmEnabled && !state.muted;
      return `
        <button type="button" class="track-btn ${active ? 'is-active' : ''}" data-track-id="${id}">
          <span class="track-game">${t.game}</span>
          <span class="track-title">${t.title}</span>
        </button>
      `;
    }).join('');

    const contentEl = document.createElement('div');
    contentEl.className = 'sound-modal';
    contentEl.innerHTML = `
      ${!oggOk ? `
        <div class="sound-warn">
          ⚠️ お使いのブラウザ（iOS/iPadOS Safari 等）は <code>.ogg</code>（Ogg Vorbis）の再生に非対応の場合があります。効果音（Web Audio API）は正常に鳴ります。
        </div>
      ` : ''}

      <div class="sound-controls">
        <label class="sound-toggle-row">
          <span>🎵 BGM 再生</span>
          <input type="checkbox" id="snd-bgm-enabled" ${state.bgmEnabled ? 'checked' : ''} />
        </label>

        <div class="sound-slider-row">
          <div class="sound-slider-head">
            <label for="snd-bgm-vol">BGM 音量</label>
            <strong id="snd-bgm-vol-val">${Math.round(state.bgmVolume * 100)}%</strong>
          </div>
          <input type="range" id="snd-bgm-vol" min="0" max="100" step="5" value="${Math.round(state.bgmVolume * 100)}" />
        </div>

        <div class="sound-slider-row">
          <div class="sound-slider-head">
            <label for="snd-se-vol">効果音（SE）音量</label>
            <strong id="snd-se-vol-val">${Math.round(state.seVolume * 100)}%</strong>
          </div>
          <input type="range" id="snd-se-vol" min="0" max="100" step="5" value="${Math.round(state.seVolume * 100)}" />
        </div>
      </div>

      <h3 class="about-heading">全13曲 BGM 試聴（audio/ 収録）</h3>
      <div class="track-grid">${trackButtons}</div>
      <p class="guide-note">※ 別の画面へ移動するか「画面のBGMに戻す」を押すと、その画面のBGMへ切り替わります。</p>
    `;

    const bgmCheck = contentEl.querySelector('#snd-bgm-enabled');
    const bgmSlider = contentEl.querySelector('#snd-bgm-vol');
    const bgmVal = contentEl.querySelector('#snd-bgm-vol-val');
    const seSlider = contentEl.querySelector('#snd-se-vol');
    const seVal = contentEl.querySelector('#snd-se-vol-val');

    bgmCheck.addEventListener('change', () => {
      NYGP.Store.setBgmEnabled(bgmCheck.checked);
      if (bgmCheck.checked && NYGP.Store.getState().muted) {
        NYGP.Store.setMuted(false);
      }
      NYGP.Audio.syncBgmSettings();
    });

    bgmSlider.addEventListener('input', () => {
      const v = Number(bgmSlider.value) / 100;
      bgmVal.textContent = `${bgmSlider.value}%`;
      NYGP.Store.setBgmVolume(v);
      NYGP.Audio.syncBgmSettings();
    });

    seSlider.addEventListener('input', () => {
      const v = Number(seSlider.value) / 100;
      seVal.textContent = `${seSlider.value}%`;
      NYGP.Store.setSeVolume(v);
    });
    seSlider.addEventListener('change', () => {
      NYGP.Audio.coin();
    });

    contentEl.querySelectorAll('.track-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const tid = btn.dataset.trackId;
        if (NYGP.Store.getState().muted) NYGP.Store.setMuted(false);
        if (!NYGP.Store.getState().bgmEnabled) {
          NYGP.Store.setBgmEnabled(true);
          bgmCheck.checked = true;
        }
        NYGP.Audio.unlock();
        NYGP.Audio.tap();
        NYGP.Audio.playBgm(tid, { forceRestart: true });
        contentEl.querySelectorAll('.track-btn').forEach((b) => b.classList.remove('is-active'));
        btn.classList.add('is-active');
      });
    });

    NYGP.Modal.open({
      title: '🎵 サウンド設定・BGM試聴',
      content: contentEl,
      actions: [
        {
          label: '画面のBGMに戻す',
          variant: 'secondary',
          closeOnClick: false,
          onClick: () => {
            const target = currentRoute === 'portal' ? 'portal' : currentRoute;
            NYGP.Audio.playBgm(target);
            contentEl.querySelectorAll('.track-btn').forEach((b) => {
              b.classList.toggle('is-active', b.dataset.trackId === target);
            });
          }
        },
        { label: '閉じる', variant: 'primary' }
      ]
    });
  }

  function openSkinsModal() {
    const state = NYGP.Store.getState();
    const listHtml = NYGP.CONFIG.skins.map((s) => {
      const unlocked = state.skins.unlocked.includes(s.id);
      return `
        <div class="skin-card ${unlocked ? 'is-unlocked' : 'is-locked'}">
          <div class="skin-emoji" aria-hidden="true">${unlocked ? s.emoji : '🔒'}</div>
          <div class="skin-info">
            <div class="skin-name">${s.name} ${unlocked ? '<span class="skin-tag">解放済</span>' : ''}</div>
            <p class="skin-desc">${unlocked ? s.description : '解放条件：' + s.unlockHint}</p>
          </div>
        </div>
      `;
    }).join('');

    NYGP.Modal.open({
      title: `🎁 コレクションスキン（${state.skins.unlocked.length}/${NYGP.CONFIG.skins.length}）`,
      content: `<div class="skins-grid">${listHtml}</div>`,
      actions: [
        { label: '閉じる', variant: 'secondary' },
        {
          label: '🎋 おみくじで集める',
          variant: 'primary',
          onClick: () => openRoute('omikuji')
        }
      ]
    });
  }

  async function purgeCachesAndReload() {
    try {
      if ('caches' in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k)));
      }
      if ('serviceWorker' in navigator) {
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(
          regs.map(async (r) => {
            if (r.active) {
              try {
                r.active.postMessage({ type: 'PURGE_CACHE' });
              } catch (_err) {}
            }
            await r.unregister();
          })
        );
      }
    } catch (_err) {
      // Proceed to reload anyway
    }
    const url = new URL(window.location.href);
    url.searchParams.set('nocache', String(Date.now()));
    window.location.replace(url.toString());
  }

  function openInfoModal() {
    NYGP.Audio.unlock();
    NYGP.Audio.tap();

    const thirdPartyItems = NYGP.CONFIG.thirdPartyNotice
      .map((line) => `<li>${line}</li>`)
      .join('');

    const contentEl = document.createElement('div');
    contentEl.className = 'info-prose';
    contentEl.innerHTML = `
      <div class="about-head">
        <div class="about-app">${NYGP.CONFIG.appName}</div>
        <div class="about-meta">${NYGP.CONFIG.appSubtitle} / Ver. ${NYGP.CONFIG.version}</div>
        <div class="about-build">Build: ${NYGP.CONFIG.buildId}</div>
      </div>

      <h3 class="about-heading">著作権・ライセンス</h3>
      <p>
        <strong>${NYGP.CONFIG.licenseName}</strong><br>
        ${NYGP.CONFIG.copyright}
      </p>
      <details class="license-details">
        <summary>MIT License 全文を表示</summary>
        <pre class="license-pre">MIT License

${NYGP.CONFIG.copyright}

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.</pre>
      </details>

      <h3 class="about-heading">使用技術・第三者ライセンス表記</h3>
      <ul class="about-list">${thirdPartyItems}</ul>

      <h3 class="about-heading">メンテナンス・ヘルプ</h3>
      <div class="about-actions-grid">
        <a class="btn btn-secondary btn-sm" href="${NYGP.CONFIG.manualPath}" target="_blank" rel="noopener">📖 オンラインマニュアル</a>
        <button type="button" class="btn btn-secondary btn-sm" id="info-open-sound">🎵 サウンド設定・BGM試聴</button>
        <button type="button" class="btn btn-secondary btn-sm" id="info-purge-cache">🔄 キャッシュ削除して最新化</button>
        <button type="button" class="btn btn-secondary btn-sm" id="info-install-help">📲 全画面・インストール案内</button>
        <button type="button" class="btn btn-danger-outline btn-sm" id="info-reset-data">🗑 セーブデータ初期化</button>
      </div>
    `;

    contentEl.querySelector('#info-open-sound').addEventListener('click', () => {
      NYGP.Modal.close();
      openSoundModal();
    });

    contentEl.querySelector('#info-purge-cache').addEventListener('click', () => {
      NYGP.Audio.tap();
      purgeCachesAndReload();
    });

    contentEl.querySelector('#info-install-help').addEventListener('click', () => {
      NYGP.Modal.close();
      handleInstallClick();
    });

    contentEl.querySelector('#info-reset-data').addEventListener('click', () => {
      NYGP.Audio.tap();
      NYGP.Modal.open({
        title: 'セーブデータの初期化確認',
        content: '<p>お正月コイン、おみくじ履歴、解放済みスキンをすべて初期状態に戻します。よろしいですか？</p>',
        actions: [
          { label: 'キャンセル', variant: 'secondary' },
          {
            label: '初期化する',
            variant: 'danger',
            onClick: () => {
              NYGP.Store.resetAllData();
              NYGP.Modal.showToast('セーブデータを初期化しました', 'info');
              openRoute(currentRoute);
            }
          }
        ]
      });
    });

    NYGP.Modal.open({
      title: 'ⓘ アプリ情報・著作権表示',
      content: contentEl,
      actions: [{ label: '閉じる', variant: 'primary' }]
    });
  }

  async function initCacheGuardAndSW() {
    // Always wipe any leftover CacheStorage buckets on startup
    if ('caches' in window) {
      try {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k)));
      } catch (_err) {
        // Ignore
      }
    }

    // Service Worker & version.json check only make sense on http(s)
    if (window.location.protocol !== 'http:' && window.location.protocol !== 'https:') {
      return;
    }

    if ('serviceWorker' in navigator) {
      try {
        swRegistration = await navigator.serviceWorker.register(
          `./sw.js?v=${encodeURIComponent(NYGP.CONFIG.buildId)}`,
          { updateViaCache: 'none' }
        );
        swRegistration.update().catch(() => {});
        if (swRegistration.active) {
          swRegistration.active.postMessage({ type: 'PURGE_CACHE' });
        }
      } catch (_err) {
        // Ignore registration errors on restricted environments
      }
    }

    // Check version.json strictly without cache for newer deployments
    try {
      const res = await fetch(`./version.json?t=${Date.now()}`, { cache: 'no-store' });
      if (res.ok) {
        const latest = await res.json();
        const isPlaceholder = NYGP.CONFIG.buildId.startsWith('__');
        if (
          !isPlaceholder &&
          latest &&
          latest.buildId &&
          latest.buildId !== NYGP.CONFIG.buildId
        ) {
          const reloadedFor = sessionStorage.getItem('nygp_reloaded_build');
          if (reloadedFor !== latest.buildId) {
            sessionStorage.setItem('nygp_reloaded_build', latest.buildId);
            NYGP.Modal.showToast('新しいバージョンを読み込んでいます…', 'info');
            setTimeout(() => purgeCachesAndReload(), 600);
          }
        }
      }
    } catch (_err) {
      // Ignore offline/local check errors
    }
  }

  function init() {
    NYGP.Guard.init();

    els.backBtn = document.getElementById('hdr-back-btn');
    els.brandTitle = document.getElementById('hdr-title');
    els.coinCount = document.getElementById('hdr-coin-count');
    els.soundBtn = document.getElementById('hdr-sound-btn');
    els.fullscreenBtn = document.getElementById('hdr-fullscreen-btn');
    els.installBtn = document.getElementById('hdr-install-btn');
    els.infoBtn = document.getElementById('floating-info-btn');
    els.main = document.getElementById('app-main');

    els.backBtn.addEventListener('click', () => {
      NYGP.Audio.unlock();
      NYGP.Audio.tap();
      openRoute('portal');
    });

    els.soundBtn.addEventListener('click', () => {
      const muted = NYGP.Store.toggleMuted();
      if (!muted) {
        NYGP.Audio.unlock();
        NYGP.Audio.tap();
      }
      NYGP.Audio.syncBgmSettings();
      NYGP.Modal.showToast(muted ? 'サウンドをオフにしました' : 'サウンドをオンにしました', 'info');
    });

    // Unlock Web Audio & start scene BGM on the very first user gesture anywhere
    const firstGestureUnlock = () => {
      NYGP.Audio.unlock();
      document.removeEventListener('pointerdown', firstGestureUnlock);
      document.removeEventListener('keydown', firstGestureUnlock);
    };
    document.addEventListener('pointerdown', firstGestureUnlock, { passive: true });
    document.addEventListener('keydown', firstGestureUnlock, { passive: true });

    els.fullscreenBtn.addEventListener('click', toggleFullscreen);
    els.installBtn.addEventListener('click', handleInstallClick);
    els.infoBtn.addEventListener('click', openInfoModal);

    document.addEventListener('fullscreenchange', updateFullscreenButton);
    document.addEventListener('webkitfullscreenchange', updateFullscreenButton);

    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      deferredInstallPrompt = e;
      if (els.installBtn) els.installBtn.classList.remove('hidden');
    });

    window.addEventListener('appinstalled', () => {
      deferredInstallPrompt = null;
      if (els.installBtn) els.installBtn.classList.add('hidden');
      NYGP.Modal.showToast('ホーム画面に追加されました！', 'gold');
    });

    // Show install helper icon on iOS Safari outside standalone mode
    if (isIOS() && !isStandaloneMode() && els.installBtn) {
      els.installBtn.classList.remove('hidden');
      els.installBtn.title = 'ホーム画面に追加';
    }

    NYGP.Store.subscribe((state) => {
      updateHeader(state);
    });

    // Daily returning login bonus
    const daily = NYGP.Store.claimDailyLoginBonus();
    if (daily.claimed) {
      setTimeout(() => {
        NYGP.Modal.showToast(`ログインボーナス！+${daily.bonus}コイン`, 'gold');
      }, 450);
    }

    updateFullscreenButton();
    openRoute('portal');
    initCacheGuardAndSW();
  }

  document.addEventListener('DOMContentLoaded', init);

  return { openRoute, openInfoModal, openSoundModal, purgeCachesAndReload };
})();
