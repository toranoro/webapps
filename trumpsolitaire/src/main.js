/* src/main.js — Application bootstrap, strict cache invalidation, PWA/fullscreen, UI & modal controller */
(function () {
  'use strict';
  const S = (window.Solitaire = window.Solitaire || {});
  const APP_VERSION = '1.1.0';
  const VERSION_KEY = 'trumpsolitaire_app_version';
  const THEMES = ['green', 'navy', 'wine'];
  const THEME_LABELS = { green: 'クラシックグリーン', navy: 'ダークネイビー', wine: 'ワインレッド' };
  const THEME_COLORS = { green: '#0f4c35', navy: '#132a47', wine: '#4a1723' };

  const GAME_META = {
    klondike:    { suit: 'spades',   desc: '定番・赤黒交互に積む' },
    spider:      { suit: 'spades',   desc: '104枚・同スート連番' },
    golf:        { suit: 'diamonds', desc: '±1 スピードパズル' },
    pyramid:     { suit: 'hearts',   desc: '合計13ペアで消去' },
    calculation: { suit: 'clubs',    desc: '+1〜+4 加算パズル' },
    quadrille:   { suit: 'hearts',   desc: 'Q/J装飾・8つの組札' },
    towers:      { suit: 'clubs',    desc: '全表・4つの塔で攻略' },
    canfield:    { suit: 'diamonds', desc: '変動ベース・予備13枚' }
  };

  let deferredInstallPrompt = null;
  let hasEnteredGame = false;
  let titleFanRendered = false;

  /* ======================== Strict Cache Invalidation & SW ======================== */

  async function clearAllCaches() {
    if ('caches' in window) {
      const keys = await caches.keys();
      await Promise.all(keys.map((k) => caches.delete(k)));
    }
    if (navigator.serviceWorker && navigator.serviceWorker.controller) {
      navigator.serviceWorker.controller.postMessage({ type: 'CLEAR_CACHES' });
    }
  }

  async function initServiceWorker() {
    try {
      const prev = window.localStorage.getItem(VERSION_KEY);
      if (prev !== APP_VERSION) {
        await clearAllCaches();
        window.localStorage.setItem(VERSION_KEY, APP_VERSION);
      }
    } catch (e) {}

    if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
      try {
        const reg = await navigator.serviceWorker.register('./sw.js?v=' + APP_VERSION, {
          scope: './',
          updateViaCache: 'none'
        });
        if (reg && reg.update) reg.update().catch(() => {});
      } catch (err) {
        // Ignore SW errors in restricted environments
      }
    }
  }

  /* ======================== Theme & Mute Helpers ======================== */

  function applyTheme(theme) {
    const t = THEMES.includes(theme) ? theme : 'green';
    THEMES.forEach((name) => document.body.classList.remove('theme-' + name));
    document.body.classList.add('theme-' + t);
    const meta = document.getElementById('meta-theme-color');
    if (meta) meta.setAttribute('content', THEME_COLORS[t]);
    S.stats.saveSettings({ theme: t });
  }

  function applyMute(muted) {
    S.audio.setMuted(muted);
    S.stats.saveSettings({ muted: !!muted });
    const btn = document.getElementById('btn-mute');
    if (btn) btn.textContent = muted ? '🔇' : '🔊';
    const tBtn = document.getElementById('btn-title-mute');
    if (tBtn) tBtn.textContent = muted ? '🔇 効果音OFF' : '🔊 効果音ON';
  }

  /* ======================== Title Screen Controller ======================== */

  function isTitleVisible() {
    const el = document.getElementById('title-screen');
    return !!(el && !el.classList.contains('is-hidden-screen'));
  }

  function renderTitleScreen() {
    if (!titleFanRendered) {
      const fan = document.getElementById('title-card-fan');
      if (fan) {
        const samples = [
          { suit: 'spades', rank: 1, faceUp: true },
          { suit: 'hearts', rank: 12, faceUp: true },
          { suit: 'diamonds', rank: 13, faceUp: true },
          { suit: 'clubs', rank: 1, faceUp: true }
        ];
        fan.innerHTML = samples
          .map((c) => `<div class="title-fan-card">${S.renderCardSVG(c, { compact: false })}</div>`)
          .join('');
        titleFanRendered = true;
      }
    }

    const activeGame = S.engine.activeGame;
    const resumeBtn = document.getElementById('btn-title-resume');
    if (resumeBtn && activeGame) {
      if (hasEnteredGame && !S.engine.won) {
        resumeBtn.textContent = `▶ 今のゲームに戻る（${activeGame.name}・${S.engine.moves}手）`;
      } else {
        resumeBtn.textContent = `▶ ${activeGame.name} ですぐ遊ぶ`;
      }
    }

    const grid = document.getElementById('title-game-grid');
    if (grid) {
      grid.innerHTML = '';
      S.getAllGames().forEach((g) => {
        const meta = GAME_META[g.id] || { suit: 'spades', desc: '' };
        const st = S.stats.getGameStats(g.id);
        const statText = st.played > 0 ? `勝${st.wins}/戦${st.played}` : '未プレイ';
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'title-game-tile' + (g.id === S.engine.activeGameId ? ' is-active' : '');
        btn.setAttribute('role', 'listitem');
        btn.innerHTML = `
          <div class="title-tile-top">
            <span class="title-tile-suit">${S.suitSVG(meta.suit, 14)}</span>
            <span class="title-tile-stat">${statText}</span>
          </div>
          <div class="title-tile-name">${g.name}</div>
          <div class="title-tile-desc">${meta.desc}</div>
        `;
        btn.addEventListener('click', () => {
          S.audio.unlock();
          S.audio.playFlip();
          hasEnteredGame = true;
          S.newGame(g.id);
          hideTitleScreen();
        });
        grid.appendChild(btn);
      });
    }
  }

  function showTitleScreen() {
    const el = document.getElementById('title-screen');
    if (!el) return;
    S.setPaused(true);
    renderTitleScreen();
    el.classList.remove('is-hidden-screen');
    el.setAttribute('aria-hidden', 'false');
  }

  function hideTitleScreen() {
    const el = document.getElementById('title-screen');
    if (!el) return;
    el.classList.add('is-hidden-screen');
    el.setAttribute('aria-hidden', 'true');
    S.setPaused(false);
    S.renderBoard();
  }

  /* ======================== Modal Helper ======================== */

  const backdrop = document.getElementById('modal-backdrop');
  const modalTitle = document.getElementById('modal-title');
  const modalBody = document.getElementById('modal-body');
  const modalFooter = document.getElementById('modal-footer');

  function openModal(title, bodyContent, footerButtons) {
    modalTitle.textContent = title;
    modalBody.innerHTML = '';
    if (typeof bodyContent === 'string') {
      modalBody.innerHTML = bodyContent;
    } else if (bodyContent) {
      modalBody.appendChild(bodyContent);
    }
    modalFooter.innerHTML = '';
    (footerButtons || [{ label: '閉じる', cls: 'is-primary', onClick: closeModal }]).forEach((b) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'action-btn' + (b.cls ? ' ' + b.cls : '');
      btn.textContent = b.label;
      btn.addEventListener('click', b.onClick || closeModal);
      modalFooter.appendChild(btn);
    });
    backdrop.classList.remove('is-hidden');
    backdrop.setAttribute('aria-hidden', 'false');
  }

  function closeModal() {
    backdrop.classList.add('is-hidden');
    backdrop.setAttribute('aria-hidden', 'true');
  }

  /* ======================== Specific Modals ======================== */

  function openGamePickerModal() {
    const grid = document.createElement('div');
    grid.className = 'game-picker-grid';
    S.getAllGames().forEach((g) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'game-picker-item' + (g.id === S.engine.activeGameId ? ' is-active' : '');
      btn.textContent = g.name;
      btn.addEventListener('click', () => {
        closeModal();
        S.newGame(g.id);
      });
      grid.appendChild(btn);
    });
    openModal('ゲームを選択（全8種）', grid);
  }

  function openRulesModal() {
    const g = S.engine.activeGame;
    if (!g) return;
    const html = (g.rulesHtml || '<p>ルール情報が見つかりません。</p>') +
      `<hr style="border:none;border-top:1px solid rgba(255,255,255,0.12);margin:12px 0">
       <p style="margin:0"><strong>操作：</strong>ドラッグ＆ドロップ／ワンタップ自動移動／選択して移動先タップ／ダブルタップで組札送り</p>
       <p style="margin:6px 0 0"><a class="modal-link" href="./manual/index.html" target="_blank" rel="noopener">オンラインマニュアルを開く ↗</a></p>`;
    openModal(`ルール：${g.name}`, html);
  }

  function openStatsModal() {
    const games = S.getAllGames();
    const wrap = document.createElement('div');
    const table = document.createElement('table');
    table.className = 'stats-table';
    table.innerHTML = '<thead><tr><th>ゲーム</th><th>プレイ</th><th>勝利</th><th>勝率</th><th>ベスト時間</th><th>最小手数</th></tr></thead>';
    const tbody = document.createElement('tbody');
    games.forEach((g) => {
      const st = S.stats.getGameStats(g.id);
      const rate = st.played > 0 ? Math.round((st.wins / st.played) * 100) + '%' : '-';
      const tr = document.createElement('tr');
      tr.innerHTML = `<td>${g.name}</td><td>${st.played}</td><td>${st.wins}</td><td>${rate}</td><td>${st.bestTime != null ? S.formatTime(st.bestTime) : '-'}</td><td>${st.bestMoves != null ? st.bestMoves : '-'}</td>`;
      tbody.appendChild(tr);
    });
    table.appendChild(tbody);
    wrap.appendChild(table);
    const note = document.createElement('p');
    note.style.cssText = 'font-size:11px;opacity:0.75;margin:10px 0 0';
    note.textContent = '※ 戦績はこのブラウザの localStorage に保存されます。';
    wrap.appendChild(note);

    openModal('戦績・統計', wrap, [
      {
        label: '戦績リセット',
        onClick() {
          if (window.confirm('全8ゲームの戦績をリセットしますか？')) {
            S.stats.resetAll();
            openStatsModal();
            S.showToast('戦績をリセットしました', 1600);
          }
        }
      },
      { label: '閉じる', cls: 'is-primary', onClick: closeModal }
    ]);
  }

  function openOptionsModal() {
    const g = S.engine.activeGame;
    const settings = S.stats.getSettings();
    const body = document.createElement('div');

    // Theme picker
    const themeRow = document.createElement('div');
    themeRow.className = 'opt-row';
    themeRow.innerHTML = '<label for="opt-theme">背景マットテーマ</label>';
    const themeSel = document.createElement('select');
    themeSel.id = 'opt-theme';
    THEMES.forEach((t) => {
      const o = document.createElement('option');
      o.value = t;
      o.textContent = THEME_LABELS[t];
      if (settings.theme === t) o.selected = true;
      themeSel.appendChild(o);
    });
    themeSel.addEventListener('change', () => {
      applyTheme(themeSel.value);
      S.renderBoard();
    });
    themeRow.appendChild(themeSel);
    body.appendChild(themeRow);

    // Auto-move toggle
    const autoRow = document.createElement('div');
    autoRow.className = 'opt-row';
    autoRow.innerHTML = '<label for="opt-automove">ワンタップ自動移動アシスト</label>';
    const autoChk = document.createElement('input');
    autoChk.type = 'checkbox';
    autoChk.id = 'opt-automove';
    autoChk.checked = settings.autoMove !== false;
    autoChk.addEventListener('change', () => {
      S.stats.saveSettings({ autoMove: autoChk.checked });
    });
    autoRow.appendChild(autoChk);
    body.appendChild(autoRow);

    // Active game options
    let requiresRestart = false;
    if (g && g.getOptionsSchema) {
      const h = document.createElement('h3');
      h.style.marginTop = '14px';
      h.textContent = `${g.name} の設定`;
      body.appendChild(h);

      g.getOptionsSchema().forEach((item) => {
        const row = document.createElement('div');
        row.className = 'opt-row';
        const lbl = document.createElement('label');
        lbl.textContent = item.label;
        row.appendChild(lbl);

        const curVal = S.stats.getOption(item.key);
        if (item.type === 'select') {
          const sel = document.createElement('select');
          item.choices.forEach((ch) => {
            const opt = document.createElement('option');
            opt.value = String(ch.value);
            opt.textContent = ch.label;
            if (curVal === ch.value) opt.selected = true;
            sel.appendChild(opt);
          });
          sel.addEventListener('change', () => {
            const parsed = isNaN(Number(sel.value)) ? sel.value : Number(sel.value);
            S.stats.setOption(item.key, parsed);
            requiresRestart = true;
            S.renderBoard();
          });
          row.appendChild(sel);
        } else if (item.type === 'checkbox') {
          const chk = document.createElement('input');
          chk.type = 'checkbox';
          chk.checked = !!curVal;
          chk.addEventListener('change', () => {
            S.stats.setOption(item.key, chk.checked);
            S.renderBoard();
          });
          row.appendChild(chk);
        }
        body.appendChild(row);
      });
    }

    openModal('設定', body, [
      {
        label: 'キャッシュクリア＆再読込',
        onClick: async () => {
          await clearAllCaches();
          location.replace(location.pathname + '?r=' + Date.now());
        }
      },
      {
        label: '閉じる',
        cls: 'is-primary',
        onClick() {
          closeModal();
          if (requiresRestart) {
            S.newGame(S.engine.activeGameId);
            S.showToast('設定を反映して新しいゲームを開始しました', 2000);
          }
        }
      }
    ]);
  }

  function openLicenseModal() {
    const html = `
      <h3>8種総合トランプソリティア v${APP_VERSION}</h3>
      <p>HTML5 / CSS3 / Vanilla JavaScript（Node.js・外部ライブラリ依存なし）で構成されたソリティアコレクションです。</p>
      <div class="license-pre">MIT License

Copyright (c) 2026 trumpsolitaire contributors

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
      <p style="margin:10px 0 4px"><strong>使用外部部品・サードパーティライセンス：</strong>なし（すべて自作のインラインSVG／Web Audio API／Vanilla JS）</p>
      <p style="margin:4px 0 0"><a class="modal-link" href="./manual/index.html" target="_blank" rel="noopener">オンラインマニュアルを開く ↗</a></p>
    `;
    openModal('著作権・ライセンス情報', html, [
      {
        label: 'キャッシュクリア＆再読込',
        onClick: async () => {
          await clearAllCaches();
          location.replace(location.pathname + '?r=' + Date.now());
        }
      },
      { label: '閉じる', cls: 'is-primary', onClick: closeModal }
    ]);
  }

  function openWinModal(info) {
    const st = info.stats;
    const html = `
      <h3>${info.game.name} クリア！ 🎉</h3>
      <p>おめでとうございます！見事にクリアしました。</p>
      <ul>
        <li>クリア時間：<strong>${S.formatTime(info.elapsedSec)}</strong>（ベスト：${st.bestTime != null ? S.formatTime(st.bestTime) : '-'}）</li>
        <li>手数：<strong>${info.moves}手</strong>（最小：${st.bestMoves != null ? st.bestMoves + '手' : '-'}）</li>
        <li>通算勝利：<strong>${st.wins} / ${st.played}</strong>（連勝：${st.streak}）</li>
      </ul>
    `;
    openModal('🎉 クリアおめでとうございます！', html, [
      { label: 'タイトルへ', onClick() { closeModal(); showTitleScreen(); } },
      { label: '閉じる', onClick: closeModal },
      { label: '新しいゲーム', cls: 'is-primary', onClick() { closeModal(); S.newGame(info.game.id); } }
    ]);
  }

  /* ======================== Fullscreen & PWA Install ======================== */

  function toggleFullscreen() {
    const docEl = document.documentElement;
    const fsEl = document.fullscreenElement || document.webkitFullscreenElement;
    if (fsEl) {
      if (document.exitFullscreen) document.exitFullscreen().catch(() => {});
      else if (document.webkitExitFullscreen) document.webkitExitFullscreen();
      return;
    }
    if (docEl.requestFullscreen) {
      docEl.requestFullscreen().catch(() => {
        S.showToast('このブラウザでは全画面APIを利用できません', 2200);
      });
    } else if (docEl.webkitRequestFullscreen) {
      docEl.webkitRequestFullscreen();
    } else {
      // iOS Safari guidance
      S.showToast('iPhone/iPad Safariは共有ボタン →「ホーム画面に追加」で全画面表示できます', 3800);
    }
  }

  function setupPWAInstall() {
    const btn = document.getElementById('btn-install');
    const tBtn = document.getElementById('btn-title-install');
    async function triggerInstall() {
      if (!deferredInstallPrompt) return;
      deferredInstallPrompt.prompt();
      try { await deferredInstallPrompt.userChoice; } catch (e) {}
      deferredInstallPrompt = null;
      if (btn) btn.classList.add('is-hidden');
      if (tBtn) tBtn.classList.add('is-hidden');
    }
    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      deferredInstallPrompt = e;
      if (btn) btn.classList.remove('is-hidden');
      if (tBtn) tBtn.classList.remove('is-hidden');
    });
    if (btn) btn.addEventListener('click', triggerInstall);
    if (tBtn) tBtn.addEventListener('click', triggerInstall);
    window.addEventListener('appinstalled', () => {
      if (btn) btn.classList.add('is-hidden');
      if (tBtn) tBtn.classList.add('is-hidden');
      S.showToast('アプリをインストールしました！', 2200);
    });
  }

  /* ======================== Build Tabs & Wire Events ======================== */

  function buildGameTabs() {
    const nav = document.getElementById('game-tabs');
    nav.innerHTML = '';
    S.getAllGames().forEach((g) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'game-tab';
      btn.dataset.gameId = g.id;
      btn.textContent = g.shortName || g.name;
      btn.addEventListener('click', () => {
        if (S.engine.activeGameId !== g.id) S.newGame(g.id);
      });
      nav.appendChild(btn);
    });
  }

  function updateActiveTab(game) {
    const lbl = document.getElementById('current-game-label');
    if (lbl) lbl.textContent = game.name;
    document.querySelectorAll('.game-tab').forEach((el) => {
      el.classList.toggle('is-active', el.dataset.gameId === game.id);
    });
  }

  function updateHUD(info) {
    const timeEl = document.getElementById('hud-time');
    const movesEl = document.getElementById('hud-moves');
    const badgeEl = document.getElementById('hud-badge');
    const undoBtn = document.getElementById('btn-undo');
    const autoBtn = document.getElementById('btn-autocomplete');

    if (timeEl) timeEl.textContent = S.formatTime(info.elapsedSec);
    if (movesEl) movesEl.textContent = info.moves + '手';
    if (badgeEl) {
      badgeEl.textContent = (info.game && info.game.getBadge)
        ? info.game.getBadge(info.state, S.stats.getSettings().options)
        : '';
    }
    if (undoBtn) undoBtn.disabled = !info.canUndo;
    if (autoBtn) autoBtn.classList.toggle('is-hidden', !info.canAutoComplete);
  }

  function boot() {
    const settings = S.stats.getSettings();
    applyTheme(settings.theme);
    applyMute(settings.muted);

    buildGameTabs();

    const boardEl = document.getElementById('board');
    S.initEngine(boardEl, {
      onHUD: updateHUD,
      onGameChange: updateActiveTab,
      onWin: openWinModal
    });

    // Header actions
    document.getElementById('btn-home').addEventListener('click', showTitleScreen);
    document.getElementById('btn-game-picker').addEventListener('click', openGamePickerModal);
    document.getElementById('btn-undo').addEventListener('click', () => S.undo());
    document.getElementById('btn-hint').addEventListener('click', () => S.showHint());
    document.getElementById('btn-restart').addEventListener('click', () => S.restartGame());
    document.getElementById('btn-new').addEventListener('click', () => S.newGame(S.engine.activeGameId));
    document.getElementById('btn-autocomplete').addEventListener('click', () => S.runAutoComplete());
    document.getElementById('btn-rules').addEventListener('click', openRulesModal);
    document.getElementById('btn-stats').addEventListener('click', openStatsModal);
    document.getElementById('btn-options').addEventListener('click', openOptionsModal);
    document.getElementById('btn-info').addEventListener('click', openLicenseModal);
    document.getElementById('btn-fullscreen').addEventListener('click', toggleFullscreen);

    function handleToggleMute() {
      const next = !S.audio.isMuted();
      applyMute(next);
      S.showToast(next ? '効果音をミュートしました' : '効果音をオンにしました', 1400);
    }
    function handleCycleTheme() {
      const cur = S.stats.getSettings().theme || 'green';
      const next = THEMES[(THEMES.indexOf(cur) + 1) % THEMES.length];
      applyTheme(next);
      S.renderBoard();
      S.showToast('テーマ: ' + THEME_LABELS[next], 1400);
    }
    document.getElementById('btn-mute').addEventListener('click', handleToggleMute);
    document.getElementById('btn-theme').addEventListener('click', handleCycleTheme);

    // Title screen actions
    document.getElementById('btn-title-resume').addEventListener('click', () => {
      S.audio.unlock();
      S.audio.playFlip();
      if (!hasEnteredGame || S.engine.won) {
        hasEnteredGame = true;
        if (S.engine.won) S.newGame(S.engine.activeGameId);
      }
      hideTitleScreen();
    });
    document.getElementById('btn-title-stats').addEventListener('click', openStatsModal);
    document.getElementById('btn-title-theme').addEventListener('click', handleCycleTheme);
    document.getElementById('btn-title-mute').addEventListener('click', handleToggleMute);
    document.getElementById('btn-title-fullscreen').addEventListener('click', toggleFullscreen);

    // Modal close handlers
    document.getElementById('modal-close').addEventListener('click', closeModal);
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) closeModal();
    });

    // Keyboard shortcuts (PC Chrome)
    window.addEventListener('keydown', (e) => {
      if (!backdrop.classList.contains('is-hidden')) {
        if (e.key === 'Escape') closeModal();
        return;
      }
      if (isTitleVisible()) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        S.undo();
      } else if (e.key.toLowerCase() === 'h' && !e.ctrlKey && !e.metaKey) {
        S.showHint();
      } else if (e.key.toLowerCase() === 'n' && !e.ctrlKey && !e.metaKey) {
        S.newGame(S.engine.activeGameId);
      }
    });

    setupPWAInstall();
    initServiceWorker();

    const initialGame = S.getGame(settings.lastGame) ? settings.lastGame : 'klondike';
    S.newGame(initialGame);
    showTitleScreen();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
