/* 年越しミニゲーム集 共通基盤スクリプト
 * - 厳格なキャッシュ削除＆Network-only Service Worker登録
 * - Chrome PWAインストール / Fullscreen API / iOS Safari 全画面ガイド
 * - ダブルタップ・ピンチ・スクロール・ドラッグ誤操作防止
 * - 音声ミュートボタン自動連携
 * - 控えめな ⓘ 著作権表示モーダル（MITライセンス＆外部部品不使用明記）
 */
(function (global) {
  'use strict';

  const APP_VERSION = '2026.12.31-proto2';
  let deferredInstallPrompt = null;

  const isIOS = () => /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

  const isStandalone = () =>
    (window.matchMedia && window.matchMedia('(display-mode: fullscreen)').matches) ||
    (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) ||
    window.navigator.standalone === true;

  function showToast(msg, duration = 2400) {
    let el = document.getElementById('app-toast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'app-toast';
      el.className = 'toast';
      document.body.appendChild(el);
    }
    el.textContent = msg;
    el.classList.add('is-visible');
    clearTimeout(el._timer);
    el._timer = setTimeout(() => {
      el.classList.remove('is-visible');
    }, duration);
  }

  // 厳格なキャッシュ削除＋Network-only Service Worker 登録
  async function initNoCacheAndSW(swPath) {
    try {
      if ('caches' in global) {
        const keys = await global.caches.keys();
        await Promise.all(keys.map((k) => global.caches.delete(k)));
      }
    } catch (e) {
      // ignore
    }

    const isHttp = location.protocol === 'http:' || location.protocol === 'https:';
    if (!isHttp || !('serviceWorker' in navigator) || !swPath) return;

    try {
      const reg = await navigator.serviceWorker.register(swPath + '?v=' + encodeURIComponent(APP_VERSION), {
        updateViaCache: 'none'
      });
      if (reg && reg.update) {
        reg.update().catch(() => {});
      }
    } catch (e) {
      // ignore SW registration failure in restricted environments
    }
  }

  // 操作以外のダブルタップ・ピンチ・スクロール・長押しメニュー防止
  function initGestureGuards() {
    // 2本指以上のピンチ・ズーム抑止
    document.addEventListener('touchstart', (e) => {
      if (e.touches && e.touches.length > 1) {
        e.preventDefault();
      }
    }, { passive: false });

    document.addEventListener('touchmove', (e) => {
      // モーダル内の縦スクロールと明示的スクロール領域は許可
      if (e.target && e.target.closest && e.target.closest('.allow-scroll, .modal-card')) {
        if (!e.touches || e.touches.length <= 1) {
          return;
        }
      }
      e.preventDefault();
    }, { passive: false });

    // iOS Safari 固有のピンチジェスチャ抑止
    ['gesturestart', 'gesturechange', 'gestureend'].forEach((evtName) => {
      document.addEventListener(evtName, (e) => {
        e.preventDefault();
      }, { passive: false });
    });

    // ダブルタップズーム抑止
    let lastTouchEnd = 0;
    document.addEventListener('touchend', (e) => {
      const now = Date.now();
      if (now - lastTouchEnd <= 320) {
        // インタラクティブなボタンの連続タップ自体は click として通すため、明示的要素以外は抑止
        if (!e.target || !e.target.closest || !e.target.closest('button, a, [data-allow-fast-tap]')) {
          e.preventDefault();
        }
      }
      lastTouchEnd = now;
    }, { passive: false });

    // ダブルクリックでの意図しない拡大・選択防止
    document.addEventListener('dblclick', (e) => {
      if (!e.target || !e.target.closest || !e.target.closest('.modal-license-box')) {
        e.preventDefault();
      }
    }, { passive: false });

    // 長押しコンテキストメニュー・ドラッグ選択防止
    document.addEventListener('contextmenu', (e) => {
      if (!e.target || !e.target.closest || !e.target.closest('.modal-license-box')) {
        e.preventDefault();
      }
    });

    document.addEventListener('dragstart', (e) => {
      e.preventDefault();
    });

    // 初回操作時に Web Audio API をアンロック
    const unlockOnce = () => {
      if (global.WaAudio && global.WaAudio.unlock) {
        global.WaAudio.unlock();
      }
    };
    window.addEventListener('pointerdown', unlockOnce, { once: true, passive: true });
    window.addEventListener('touchstart', unlockOnce, { once: true, passive: true });
  }

  // 全画面表示トグル（Chrome/Android + iOS Safari 案内）
  function toggleFullscreen() {
    const doc = document;
    const el = doc.documentElement;
    const fsEl = doc.fullscreenElement || doc.webkitFullscreenElement;

    if (fsEl) {
      const exit = doc.exitFullscreen || doc.webkitExitFullscreen;
      if (exit) exit.call(doc).catch(() => {});
      return;
    }

    const req = el.requestFullscreen || el.webkitRequestFullscreen;
    if (req && !isIOS()) {
      Promise.resolve(req.call(el)).catch(() => {
        showToast('このブラウザ環境では全画面表示が制限されています');
      });
    } else if (isIOS()) {
      openIosFullscreenModal();
    } else {
      showToast('ブラウザのメニューから全画面表示をお試しください');
    }
  }

  function updateFullscreenButtons() {
    const isFs = !!(document.fullscreenElement || document.webkitFullscreenElement);
    document.querySelectorAll('[data-action="fullscreen"]').forEach((btn) => {
      btn.title = isFs ? '全画面を解除' : '全画面表示';
      btn.setAttribute('aria-label', isFs ? '全画面を解除' : '全画面表示');
      const icon = btn.querySelector('.fs-icon');
      if (icon) icon.textContent = isFs ? '⤢' : '⛶';
    });
  }

  function updateMuteButtons() {
    const muted = global.WaAudio ? global.WaAudio.isMuted() : false;
    document.querySelectorAll('[data-action="mute"]').forEach((btn) => {
      btn.title = muted ? '音声をオンにする' : '音声をミュート';
      btn.setAttribute('aria-label', muted ? '音声をオンにする' : '音声をミュート');
      btn.setAttribute('aria-pressed', muted ? 'true' : 'false');
      const icon = btn.querySelector('.mute-icon');
      if (icon) icon.textContent = muted ? '🔇' : '🔔';
    });
  }

  // iOS Safari 向け全画面追加ガイドモーダル
  function openIosFullscreenModal() {
    let backdrop = document.getElementById('ios-guide-modal');
    if (!backdrop) {
      backdrop = document.createElement('div');
      backdrop.id = 'ios-guide-modal';
      backdrop.className = 'modal-backdrop';
      backdrop.innerHTML = `
        <div class="modal-card" role="dialog" aria-modal="true" aria-labelledby="ios-guide-title">
          <h2 id="ios-guide-title">全画面で遊ぶ（iPad / iPhone）</h2>
          <p>Safari の画面下（または右上）の <strong>共有ボタン（□に↑）</strong> をタップし、メニューから <strong>「ホーム画面に追加」</strong> を選んでください。</p>
          <p>追加されたアイコンから起動すると、アドレスバーのない全画面で快適に遊べます。</p>
          <div class="modal-actions">
            <button type="button" class="btn btn-gold" data-close-modal="ios-guide-modal">閉じる</button>
          </div>
        </div>
      `;
      backdrop.addEventListener('click', (e) => {
        if (e.target === backdrop || e.target.closest('[data-close-modal]')) {
          backdrop.classList.remove('is-open');
        }
      });
      document.body.appendChild(backdrop);
    }
    backdrop.classList.add('is-open');
  }

  // 控えめな著作権 ⓘ ボタン & MITライセンスモーダル
  function initCopyrightWidget() {
    if (document.getElementById('copyright-btn')) return;

    const btn = document.createElement('button');
    btn.id = 'copyright-btn';
    btn.type = 'button';
    btn.className = 'copyright-btn';
    btn.title = '著作権・ライセンス情報';
    btn.setAttribute('aria-label', '著作権・ライセンス情報');
    btn.textContent = 'i';
    document.body.appendChild(btn);

    const backdrop = document.createElement('div');
    backdrop.id = 'copyright-modal';
    backdrop.className = 'modal-backdrop';
    backdrop.innerHTML = `
      <div class="modal-card" role="dialog" aria-modal="true" aria-labelledby="copyright-title">
        <h2 id="copyright-title">著作権・ライセンス情報</h2>
        <p><strong>年越しミニゲーム集</strong>（バージョン ${APP_VERSION}）</p>
        <p>本アプリは MIT License のもとで提供されています。外部ライブラリ・外部フォント・外部音声・外部画像は一切使用せず、すべて HTML5 / CSS3 / Vanilla JavaScript で独自実装しています（他ライセンス部品なし）。</p>
        <div class="modal-license-box">MIT License

Copyright (c) 2026 toshinose project contributors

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
SOFTWARE.</div>
        <div class="modal-actions">
          <button type="button" class="btn btn-gold" data-close-modal="copyright-modal">閉じる</button>
        </div>
      </div>
    `;
    document.body.appendChild(backdrop);

    btn.addEventListener('click', () => {
      if (global.WaAudio) global.WaAudio.playClick();
      backdrop.classList.add('is-open');
    });

    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop || e.target.closest('[data-close-modal]')) {
        backdrop.classList.remove('is-open');
      }
    });
  }

  // PWA インストールボタン管理
  function initInstallPrompt() {
    const installBtns = () => document.querySelectorAll('[data-action="install"]');

    const refresh = () => {
      installBtns().forEach((btn) => {
        if (isStandalone()) {
          btn.classList.add('hidden');
        } else if (deferredInstallPrompt || isIOS()) {
          btn.classList.remove('hidden');
        }
      });
    };

    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      deferredInstallPrompt = e;
      refresh();
    });

    window.addEventListener('appinstalled', () => {
      deferredInstallPrompt = null;
      refresh();
      showToast('アプリをインストールしました');
    });

    document.addEventListener('click', (e) => {
      const btn = e.target && e.target.closest && e.target.closest('[data-action="install"]');
      if (!btn) return;
      if (global.WaAudio) global.WaAudio.playClick();
      if (deferredInstallPrompt) {
        deferredInstallPrompt.prompt();
        deferredInstallPrompt.userChoice.finally(() => {
          deferredInstallPrompt = null;
          refresh();
        });
      } else if (isIOS()) {
        openIosFullscreenModal();
      } else {
        showToast('ブラウザのメニューから「アプリをインストール」を選択できます');
      }
    });

    refresh();
  }

  function bindGlobalActions() {
    document.addEventListener('click', (e) => {
      const fsBtn = e.target && e.target.closest && e.target.closest('[data-action="fullscreen"]');
      if (fsBtn) {
        if (global.WaAudio) global.WaAudio.playClick();
        toggleFullscreen();
        return;
      }
      const muteBtn = e.target && e.target.closest && e.target.closest('[data-action="mute"]');
      if (muteBtn && global.WaAudio) {
        const muted = global.WaAudio.toggleMute();
        showToast(muted ? '音声をミュートしました' : '音声をオンにしました', 1400);
        return;
      }
    });

    document.addEventListener('fullscreenchange', updateFullscreenButtons);
    document.addEventListener('webkitfullscreenchange', updateFullscreenButtons);

    if (global.WaAudio) {
      global.WaAudio.onChange(updateMuteButtons);
    }
    updateFullscreenButtons();
    updateMuteButtons();
  }

  // ページ初期化エントリ
  function initApp(options = {}) {
    const opts = Object.assign({
      swPath: './sw.js',
      allowScroll: false
    }, options);

    if (!opts.allowScroll) {
      initGestureGuards();
    }
    initNoCacheAndSW(opts.swPath);
    initCopyrightWidget();
    initInstallPrompt();
    bindGlobalActions();
  }

  global.ToshinoseApp = {
    version: APP_VERSION,
    init: initApp,
    toast: showToast,
    toggleFullscreen,
    openIosFullscreenModal,
    isIOS,
    isStandalone
  };
})(window);
