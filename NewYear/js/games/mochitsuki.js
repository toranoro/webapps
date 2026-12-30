/* New Year Game Pack - Game #2: 高速餅つき
 * Modes:
 *   - 'rhythm' (太鼓リズム): Scrolling horizontal lane with circular ペ / は notes
 *   - 'free'   (自由連打):   Classic rapid alternating tap mode
 * Features a growing festival crowd that swarms the mochi mortar as combos rise!
 */
'use strict';

window.NYGP = window.NYGP || {};
NYGP.Games = NYGP.Games || {};

NYGP.Games.mochitsuki = (function () {
  const PLAY_STYLES = {
    rhythm: {
      id: 'rhythm',
      label: '🎵 太鼓リズム',
      tip: '横線を流れてくる「ペ」「は」が判定丸に来たらタップ！'
    },
    free: {
      id: 'free',
      label: '⚡ 自由連打',
      tip: '自分のペースで「ペッタン！」「はい！」を交互に超連打！'
    }
  };

  const MODES = {
    easy: {
      id: 'easy',
      label: 'のんびり',
      descRhythm: '40秒 / ミス5回まで / ゆったり判定',
      descFree: '40秒 / ミス3回まで / ゆっくりペース',
      duration: 40,
      livesRhythm: 5,
      livesFree: 3,
      scoreMult: 0.9,
      baseBpm: 92,
      maxBpm: 150,
      travelSec: 2.35,
      perfectWin: 0.145,
      goodWin: 0.27
    },
    normal: {
      id: 'normal',
      label: 'お祭り',
      descRhythm: '35秒 / ミス5回まで / ほどよく加速',
      descFree: '30秒 / ミス3回で終了 / 標準バランス',
      durationRhythm: 35,
      duration: 30,
      livesRhythm: 5,
      livesFree: 3,
      scoreMult: 1.0,
      baseBpm: 112,
      maxBpm: 190,
      travelSec: 1.85,
      perfectWin: 0.115,
      goodWin: 0.22
    },
    hyper: {
      id: 'hyper',
      label: '爆速',
      descRhythm: '35秒 / ミス3回で終了 / スコア1.5倍',
      descFree: '30秒 / ミス1回で即終了！ / スコア1.5倍',
      durationRhythm: 35,
      duration: 30,
      livesRhythm: 3,
      livesFree: 1,
      scoreMult: 1.5,
      baseBpm: 132,
      maxBpm: 225,
      travelSec: 1.45,
      perfectWin: 0.095,
      goodWin: 0.185
    }
  };

  // Crowd members appear progressively around the mortar as combo climbs!
  const CROWD_ROSTER = [
    { emoji: '🧒', x: 16, y: 72, row: 1, at: 2, cheer: 'わぁ！' },
    { emoji: '👵', x: 84, y: 72, row: 1, at: 4, cheer: 'よいしょ！' },
    { emoji: '👧', x: 25, y: 58, row: 2, at: 6, cheer: 'いいぞ！' },
    { emoji: '👴', x: 75, y: 58, row: 2, at: 8, cheer: 'ほれ！' },
    { emoji: '🐱', x: 9, y: 80, row: 1, at: 10, cheer: 'にゃ！' },
    { emoji: '👩', x: 91, y: 80, row: 1, at: 12, cheer: 'すごい！' },
    { emoji: '👨', x: 10, y: 52, row: 2, at: 14, cheer: 'ペッタン！' },
    { emoji: '🧑', x: 90, y: 52, row: 2, at: 16, cheer: 'はいっ！' },
    { emoji: '🐕', x: 35, y: 82, row: 1, at: 18, cheer: 'ワン！' },
    { emoji: '🧑‍🍳', x: 65, y: 82, row: 1, at: 20, cheer: 'うまい！' },
    { emoji: '👦', x: 3, y: 66, row: 2, at: 23, cheer: 'お祭りだ！' },
    { emoji: '👩‍🦰', x: 97, y: 66, row: 2, at: 26, cheer: '最高〜！' },
    { emoji: '🐻', x: 44, y: 48, row: 3, at: 29, cheer: 'わっしょい！' },
    { emoji: '🦊', x: 56, y: 48, row: 3, at: 32, cheer: 'コンコン！' },
    { emoji: '🧓', x: 34, y: 46, row: 3, at: 36, cheer: '名人だ！' },
    { emoji: '🎉', x: 66, y: 46, row: 3, at: 40, cheer: '神速！！' }
  ];

  const TITLES = [
    { min: 1800, name: '神速・餅神さま', emoji: '👑', className: 'rank-god' },
    { min: 1200, name: '伝説の高速職人', emoji: '🔥', className: 'rank-legend' },
    { min: 600, name: '餅つき名人', emoji: '🏅', className: 'rank-master' },
    { min: 350, name: 'お祭りの達人', emoji: '🎉', className: 'rank-pro' },
    { min: 150, name: '町内のつき手', emoji: '🥢', className: 'rank-good' },
    { min: 0, name: '見習いもちっ子', emoji: '🍡', className: 'rank-rookie' }
  ];

  const SPEED_TIERS = [
    { combo: 0, label: 'リズムよく！' },
    { combo: 8, label: '人だかり発生！' },
    { combo: 16, label: '大にぎわい！' },
    { combo: 26, label: 'お祭りフィーバー！' },
    { combo: 36, label: '満員御礼！！' },
    { combo: 50, label: '伝説の餅つき！！' }
  ];

  let containerEl = null;
  let callbacksRef = null;
  let phase = 'ready'; // ready | countdown | playing | result
  let selectedStyleId = 'rhythm';
  let selectedModeId = 'normal';

  // Active gameplay state
  let expectedSide = 'left';
  let score = 0;
  let combo = 0;
  let maxCombo = 0;
  let hits = 0;
  let misses = 0;
  let perfects = 0;
  let goods = 0;
  let lives = 5;
  let maxLives = 5;
  let totalDuration = 35;
  let elapsedSec = 0;
  let timeLeft = 35;
  let lastFrameTs = 0;
  let beatPhase = 0;
  let stunUntil = 0;
  let lastSpeedTierIdx = 0;
  let crowdCount = 0;
  let maxCrowdCount = 0;
  let lastCheerTs = 0;

  // Rhythm chart state
  let notes = [];
  let nextNoteId = 1;
  let chartCursorSec = 0;

  // Timers / handlers
  let rafId = null;
  let countdownTimer = null;
  let animTimers = new Set();
  let keyHandler = null;
  let ui = {};

  function getMode() {
    return MODES[selectedModeId] || MODES.normal;
  }

  function getModeDuration() {
    const m = getMode();
    if (selectedStyleId === 'rhythm' && m.durationRhythm) return m.durationRhythm;
    return m.duration;
  }

  function getModeLives() {
    const m = getMode();
    return selectedStyleId === 'rhythm' ? m.livesRhythm : m.livesFree;
  }

  function getTitleForScore(val) {
    return TITLES.find((t) => val >= t.min) || TITLES[TITLES.length - 1];
  }

  function getCurrentBpm() {
    const m = getMode();
    const progress = selectedStyleId === 'rhythm'
      ? Math.min(1, elapsedSec / Math.max(1, totalDuration))
      : Math.min(1, combo / 70);
    return Math.round(m.baseBpm + (m.maxBpm - m.baseBpm) * progress);
  }

  function getSpeedTierIndex(c) {
    let idx = 0;
    for (let i = 0; i < SPEED_TIERS.length; i++) {
      if (c >= SPEED_TIERS[i].combo) idx = i;
    }
    return idx;
  }

  function addAnimTimer(fn, ms) {
    const id = setTimeout(() => {
      animTimers.delete(id);
      fn();
    }, ms);
    animTimers.add(id);
    return id;
  }

  function clearAllTimers() {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    if (countdownTimer) {
      clearTimeout(countdownTimer);
      countdownTimer = null;
    }
    animTimers.forEach((id) => clearTimeout(id));
    animTimers.clear();
  }

  // ---------- Musical Phrase Generator (Rhythm Lane) ----------
  function ensureChartAhead() {
    const m = getMode();
    const horizon = elapsedSec + m.travelSec + 2.5;
    // Stop spawning notes near the very end so the final note lands cleanly before time-up
    const lastAllowedTime = totalDuration - 0.55;

    while (chartCursorSec < horizon && chartCursorSec <= lastAllowedTime) {
      const progress = Math.min(1, chartCursorSec / Math.max(1, totalDuration));
      const bpm = m.baseBpm + (m.maxBpm - m.baseBpm) * progress;
      const beat = 60 / bpm;

      // Pick a readable alternating phrase (always ペ → は → ペ → は rhythm!)
      let pattern; // array of beat-step multipliers
      const roll = Math.random();
      if (progress < 0.22 || m.id === 'easy') {
        pattern = [1, 1, 1, 1];
      } else if (progress < 0.55) {
        if (roll < 0.55) {
          pattern = [1, 1, 0.5, 0.5, 1];
        } else {
          pattern = [1, 1, 1, 1];
        }
      } else {
        if (roll < 0.4) {
          pattern = [0.5, 0.5, 0.5, 0.5, 1, 1];
        } else if (roll < 0.78) {
          pattern = [1, 0.5, 0.5, 1, 0.5, 0.5];
        } else {
          pattern = [1, 1, 1, 1];
        }
      }

      let side = 'left';
      for (let i = 0; i < pattern.length; i++) {
        if (chartCursorSec > lastAllowedTime) break;
        notes.push({
          id: nextNoteId++,
          side,
          hitTime: chartCursorSec,
          state: 'pending',
          el: null
        });
        side = side === 'left' ? 'right' : 'left';
        chartCursorSec += beat * pattern[i];
      }
      // Small breathing gap between phrases on easy/early game
      if (progress < 0.4 || m.id === 'easy') {
        chartCursorSec += beat * (m.id === 'easy' ? 0.85 : 0.45);
      }
    }
  }

  function renderCrowdHtml() {
    return CROWD_ROSTER.map((c, idx) => `
      <div
        class="crowd-member row-${c.row}"
        data-idx="${idx}"
        style="left:${c.x}%; top:${c.y}%;"
        aria-hidden="true"
      >
        <span class="crowd-cheer">${c.cheer}</span>
        <span class="crowd-emoji">${c.emoji}</span>
      </div>
    `).join('');
  }

  function updateCrowd(scared) {
    if (!ui.crowdLayer) return;
    const active = CROWD_ROSTER.filter((c) => combo >= c.at).length;
    crowdCount = active;
    if (active > maxCrowdCount) maxCrowdCount = active;

    if (ui.crowdCount) ui.crowdCount.textContent = `${active} 人`;
    if (ui.stage) ui.stage.classList.toggle('has-crowd', active >= 4);
    if (ui.lanterns) ui.lanterns.classList.toggle('is-lit', active >= 6);

    const nodes = ui.crowdLayer.querySelectorAll('.crowd-member');
    const now = performance.now();
    nodes.forEach((node, idx) => {
      const member = CROWD_ROSTER[idx];
      const shouldShow = combo >= member.at;
      const wasShown = node.classList.contains('is-present');
      node.classList.toggle('is-present', shouldShow);
      node.classList.toggle('is-bouncing', shouldShow && !scared);
      if (shouldShow && !wasShown) {
        node.classList.add('is-entering');
        addAnimTimer(() => node.classList.remove('is-entering'), 420);
      }
      if (scared && wasShown) {
        node.classList.add('is-scared');
        addAnimTimer(() => node.classList.remove('is-scared'), 500);
      }
    });

    // Periodically pop a cheerful speech bubble from a random present villager
    if (!scared && active > 0 && now - lastCheerTs > 1350) {
      lastCheerTs = now;
      const presentNodes = ui.crowdLayer.querySelectorAll('.crowd-member.is-present');
      if (presentNodes.length > 0) {
        const pick = presentNodes[Math.floor(Math.random() * presentNodes.length)];
        pick.classList.add('show-cheer');
        addAnimTimer(() => pick.classList.remove('show-cheer'), 950);
      }
    }
  }

  function renderStageSvg() {
    return `
      <svg class="mochi-svg" viewBox="0 0 320 210" width="320" height="210" aria-hidden="true">
        <defs>
          <linearGradient id="usuWood" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stop-color="#6b3e1b"/>
            <stop offset="28%" stop-color="#a86d3b"/>
            <stop offset="68%" stop-color="#8b5428"/>
            <stop offset="100%" stop-color="#532f14"/>
          </linearGradient>
          <linearGradient id="usuTop" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stop-color="#d7a774"/>
            <stop offset="100%" stop-color="#a46a38"/>
          </linearGradient>
          <radialGradient id="mochiGrad" cx="42%" cy="32%" r="65%">
            <stop offset="0%" stop-color="#ffffff"/>
            <stop offset="72%" stop-color="#f8f2e4"/>
            <stop offset="100%" stop-color="#e5d8be"/>
          </radialGradient>
          <linearGradient id="kineWood" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stop-color="#c28e54"/>
            <stop offset="50%" stop-color="#f2d2a2"/>
            <stop offset="100%" stop-color="#a46f38"/>
          </linearGradient>
        </defs>

        <!-- Rhythm Pulse Ring -->
        <ellipse class="mochi-pulse-ring" id="mochi-pulse-ring" cx="160" cy="142" rx="90" ry="28" fill="none" stroke="#f59e0b" stroke-width="4" opacity="0.38"/>

        <!-- Ground Shadow -->
        <ellipse cx="160" cy="196" rx="84" ry="11" fill="rgba(68, 30, 12, 0.2)"/>

        <!-- Wooden Mortar (臼) -->
        <path d="M88,122 L232,122 L218,188 Q160,202 102,188 Z" fill="url(#usuWood)" stroke="#47270e" stroke-width="3"/>
        <path d="M94,148 Q160,160 226,148" fill="none" stroke="#e9c87a" stroke-width="7" stroke-linecap="round"/>
        <path d="M94,148 Q160,160 226,148" fill="none" stroke="#b45309" stroke-width="2" stroke-dasharray="6 6"/>
        <ellipse cx="160" cy="122" rx="72" ry="19" fill="url(#usuTop)" stroke="#47270e" stroke-width="3"/>
        <ellipse cx="160" cy="122" rx="56" ry="13" fill="#6b3e1b"/>

        <!-- Mochi (お餅) -->
        <g class="mochi-blob" id="mochi-blob" transform="translate(160, 122)">
          <ellipse class="mochi-body" cx="0" cy="-10" rx="48" ry="23" fill="url(#mochiGrad)" stroke="#d6c6aa" stroke-width="2.5"/>
          <ellipse class="mochi-gloss" cx="-15" cy="-18" rx="15" ry="6" fill="rgba(255,255,255,0.85)"/>
          <g class="mochi-face" opacity="0.82">
            <circle cx="-11" cy="-10" r="2.5" fill="#5c4033"/>
            <circle cx="11" cy="-10" r="2.5" fill="#5c4033"/>
            <path d="M-5,-4 Q0,0 5,-4" fill="none" stroke="#b91c1c" stroke-width="2" stroke-linecap="round"/>
          </g>
        </g>

        <!-- Flour Puff Group -->
        <g class="mochi-puffs" id="mochi-puffs" opacity="0">
          <circle cx="106" cy="108" r="10" fill="#ffffff"/>
          <circle cx="94" cy="92" r="7" fill="#fffdf7"/>
          <circle cx="214" cy="108" r="10" fill="#ffffff"/>
          <circle cx="226" cy="94" r="6" fill="#fffdf7"/>
          <circle cx="160" cy="78" r="6" fill="#fef9c3"/>
        </g>

        <!-- Left Tool: Mallet / 杵 (ペッタン!) -->
        <g class="mochi-kine" id="mochi-kine">
          <rect x="44" y="42" width="110" height="12" rx="6" fill="url(#kineWood)" stroke="#6b3e1b" stroke-width="2.5" transform="rotate(-12 90 48)"/>
          <rect x="118" y="22" width="44" height="58" rx="12" fill="url(#kineWood)" stroke="#6b3e1b" stroke-width="3" transform="rotate(-12 140 50)"/>
          <line x1="122" y1="68" x2="158" y2="62" stroke="#b91c1c" stroke-width="5" stroke-linecap="round" opacity="0.8"/>
        </g>

        <!-- Right Tool: Flipping Hand / 返し手 (はい!) -->
        <g class="mochi-hand" id="mochi-hand">
          <rect x="242" y="42" width="54" height="32" rx="8" fill="#b91c1c" stroke="#7f1d1d" stroke-width="2.5" transform="rotate(14 268 58)"/>
          <line x1="246" y1="48" x2="252" y2="72" stroke="#fde047" stroke-width="4"/>
          <path d="M242,58 C222,52 204,58 202,70 C200,82 214,90 232,86 C244,83 250,72 246,62 Z" fill="#fcd5b5" stroke="#b07d56" stroke-width="2.5"/>
          <path d="M214,68 Q224,66 232,70" fill="none" stroke="#c9936a" stroke-width="2" stroke-linecap="round"/>
        </g>

        <!-- Bonk Stars -->
        <g class="mochi-bonk-fx" id="mochi-bonk-fx" opacity="0">
          <text x="160" y="92" text-anchor="middle" font-size="34" font-weight="900" fill="#dc2626" stroke="#fff" stroke-width="4" paint-order="stroke">ゴツン!</text>
          <text x="108" y="60" text-anchor="middle" font-size="24">💥</text>
          <text x="212" y="60" text-anchor="middle" font-size="24">💫</text>
        </g>
      </svg>
    `;
  }

  function renderReadyScreen() {
    const state = NYGP.Store.getState();
    const best = state.highScores.mochitsuki || 0;

    const styleButtons = Object.values(PLAY_STYLES).map((st) => `
      <button type="button" class="style-tab ${st.id === selectedStyleId ? 'active' : ''}" data-style="${st.id}">
        ${st.label}
      </button>
    `).join('');

    const modeButtons = Object.values(MODES).map((m) => `
      <button type="button" class="mode-pill ${m.id === selectedModeId ? 'active' : ''}" data-mode="${m.id}">
        <span class="mode-name">${m.label}</span>
        <span class="mode-desc">${selectedStyleId === 'rhythm' ? m.descRhythm : m.descFree}</span>
      </button>
    `).join('');

    containerEl.innerHTML = `
      <div class="mochi-view mochi-ready-view" data-scroll-area="true">
        <div class="mochi-ready-card">
          <div class="mochi-ready-hero">
            <div class="mochi-ready-art">${renderStageSvg()}</div>
            <div class="mochi-ready-info">
              <p class="hero-kicker">リズム・連打アクション</p>
              <h1 class="mochi-title">高速餅つき！</h1>
              <p class="mochi-lead">
                ${PLAY_STYLES[selectedStyleId].tip}<br>
                <strong>コンボが決まると、お餅に人だかりがどんどん群がってくるぞ✨</strong>
              </p>
              <div class="mochi-best-chip">
                🏆 ハイスコア：<strong>${best}</strong> 点
              </div>
            </div>
          </div>

          <div class="style-switch" role="tablist" aria-label="あそびかた選択">
            ${styleButtons}
          </div>

          <div class="mochi-mode-list" role="radiogroup" aria-label="むずかしさ選択">
            ${modeButtons}
          </div>

          <button type="button" class="btn btn-primary mochi-start-btn" id="mochi-start-btn">
            🔨 餅つきスタート！
          </button>

          <p class="mochi-key-tip">
            PC操作：<code>A</code> / <code>←</code> / <code>F</code> ＝ <strong class="tip-red">ペ</strong>（左）、<code>D</code> / <code>→</code> / <code>J</code> ＝ <strong class="tip-green">は</strong>（右）
          </p>
        </div>
      </div>
    `;

    containerEl.querySelectorAll('.style-tab').forEach((btn) => {
      btn.addEventListener('click', () => {
        NYGP.Audio.unlock();
        NYGP.Audio.tap();
        selectedStyleId = btn.dataset.style;
        renderReadyScreen();
      });
    });

    containerEl.querySelectorAll('.mode-pill').forEach((btn) => {
      btn.addEventListener('click', () => {
        NYGP.Audio.unlock();
        NYGP.Audio.tap();
        selectedModeId = btn.dataset.mode;
        renderReadyScreen();
      });
    });

    containerEl.querySelector('#mochi-start-btn').addEventListener('click', () => {
      NYGP.Audio.unlock();
      startCountdown();
    });
  }

  function renderPlayShell() {
    const isRhythm = selectedStyleId === 'rhythm';

    containerEl.innerHTML = `
      <div class="mochi-view mochi-play-view ${isRhythm ? 'is-rhythm-mode' : 'is-free-mode'}">
        <!-- Top HUD -->
        <div class="mochi-hud">
          <div class="mochi-hud-stat">
            <span class="hud-lbl">スコア</span>
            <strong class="hud-val" id="mochi-score">0</strong>
          </div>
          <div class="mochi-hud-stat mochi-hud-timer">
            <div class="timer-head">
              <span class="hud-lbl">のこり</span>
              <strong class="hud-val" id="mochi-time">${totalDuration.toFixed(1)}s</strong>
            </div>
            <div class="timer-bar"><div class="timer-fill" id="mochi-timer-fill"></div></div>
          </div>
          <div class="mochi-hud-stat">
            <span class="hud-lbl">コンボ</span>
            <strong class="hud-val hud-combo" id="mochi-combo">0</strong>
          </div>
          <div class="mochi-hud-lives" id="mochi-lives" aria-label="ライフ"></div>
        </div>

        <!-- Center Stage (Mortar + Growing Crowd!) -->
        <div class="mochi-stage" id="mochi-stage">
          <div class="mochi-lanterns" id="mochi-lanterns" aria-hidden="true">
            <span>🏮</span><span>🏮</span><span>🏮</span><span>🏮</span>
          </div>
          <div class="mochi-stage-badges">
            <div class="mochi-speed-badge" id="mochi-speed-badge">リズムよく！</div>
            <div class="mochi-crowd-badge" id="mochi-crowd-badge">👥 見物人：<strong id="mochi-crowd-count">0 人</strong></div>
          </div>
          <div class="mochi-callout" id="mochi-callout">ようい…</div>
          <div class="mochi-crowd-layer" id="mochi-crowd-layer">${renderCrowdHtml()}</div>
          <div class="mochi-art-wrap" id="mochi-art-wrap">
            ${renderStageSvg()}
            <div class="mochi-float-layer" id="mochi-float-layer" aria-hidden="true"></div>
            <div class="mochi-countdown-overlay" id="mochi-countdown-overlay">3</div>
          </div>
        </div>

        ${isRhythm ? `
          <!-- Taiko-Style Horizontal Scrolling Rhythm Lane -->
          <div class="rhythm-lane-wrap" id="rhythm-lane-wrap" aria-label="リズムレーン">
            <div class="rhythm-lane" id="rhythm-lane">
              <div class="rhythm-line"></div>
              <div class="rhythm-judge" id="rhythm-judge">
                <span class="judge-inner"></span>
              </div>
              <div class="rhythm-notes-layer" id="rhythm-notes-layer"></div>
              <div class="rhythm-judge-text" id="rhythm-judge-text" aria-hidden="true"></div>
            </div>
          </div>
        ` : ''}

        <!-- Big Ergonomic Left / Right Pads -->
        <div class="mochi-pads">
          <button
            type="button"
            class="mochi-pad mochi-pad-left"
            id="mochi-pad-left"
            data-allow-rapid-tap="true"
            aria-label="左 ペッタン（つく）"
          >
            <span class="pad-circle pad-circle-left" aria-hidden="true">ペ</span>
            <span class="pad-texts">
              <span class="pad-label">ペッタン！</span>
              <span class="pad-sub">左 / A / ←</span>
            </span>
          </button>

          <button
            type="button"
            class="mochi-pad mochi-pad-right"
            id="mochi-pad-right"
            data-allow-rapid-tap="true"
            aria-label="右 はい（かえす）"
          >
            <span class="pad-circle pad-circle-right" aria-hidden="true">は</span>
            <span class="pad-texts">
              <span class="pad-label">はい！</span>
              <span class="pad-sub">右 / D / →</span>
            </span>
          </button>
        </div>
      </div>
    `;

    ui = {
      score: containerEl.querySelector('#mochi-score'),
      time: containerEl.querySelector('#mochi-time'),
      timerFill: containerEl.querySelector('#mochi-timer-fill'),
      combo: containerEl.querySelector('#mochi-combo'),
      lives: containerEl.querySelector('#mochi-lives'),
      stage: containerEl.querySelector('#mochi-stage'),
      lanterns: containerEl.querySelector('#mochi-lanterns'),
      callout: containerEl.querySelector('#mochi-callout'),
      speedBadge: containerEl.querySelector('#mochi-speed-badge'),
      crowdCount: containerEl.querySelector('#mochi-crowd-count'),
      crowdLayer: containerEl.querySelector('#mochi-crowd-layer'),
      artWrap: containerEl.querySelector('#mochi-art-wrap'),
      floatLayer: containerEl.querySelector('#mochi-float-layer'),
      countdown: containerEl.querySelector('#mochi-countdown-overlay'),
      padLeft: containerEl.querySelector('#mochi-pad-left'),
      padRight: containerEl.querySelector('#mochi-pad-right'),
      kine: containerEl.querySelector('#mochi-kine'),
      hand: containerEl.querySelector('#mochi-hand'),
      blob: containerEl.querySelector('#mochi-blob'),
      puffs: containerEl.querySelector('#mochi-puffs'),
      bonkFx: containerEl.querySelector('#mochi-bonk-fx'),
      pulseRing: containerEl.querySelector('#mochi-pulse-ring'),
      lane: containerEl.querySelector('#rhythm-lane'),
      judge: containerEl.querySelector('#rhythm-judge'),
      notesLayer: containerEl.querySelector('#rhythm-notes-layer'),
      judgeText: containerEl.querySelector('#rhythm-judge-text')
    };

    bindPlayInputs();
    updateHud();
    updateNextIndicator();
    updateCrowd(false);
  }

  function bindPlayInputs() {
    const attachPad = (el, side) => {
      el.addEventListener('pointerdown', (e) => {
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        e.preventDefault();
        NYGP.Audio.unlock();
        handleTap(side);
      });
    };
    attachPad(ui.padLeft, 'left');
    attachPad(ui.padRight, 'right');

    ui.stage.addEventListener('pointerdown', (e) => {
      if (phase !== 'playing') return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      const rect = ui.stage.getBoundingClientRect();
      const side = (e.clientX - rect.left) < rect.width / 2 ? 'left' : 'right';
      NYGP.Audio.unlock();
      handleTap(side);
    });
  }

  function updateHud() {
    if (!ui.score) return;
    ui.score.textContent = String(score);
    ui.combo.textContent = String(combo);
    ui.combo.classList.toggle('is-fever', combo >= 18);
    ui.time.textContent = `${Math.max(0, timeLeft).toFixed(1)}s`;
    const ratio = Math.max(0, Math.min(1, timeLeft / Math.max(1, totalDuration)));
    ui.timerFill.style.width = `${ratio * 100}%`;
    ui.timerFill.classList.toggle('is-danger', timeLeft <= 5);

    const hearts = '❤️'.repeat(Math.max(0, lives)) + '🤍'.repeat(Math.max(0, maxLives - lives));
    ui.lives.textContent = hearts;

    const tierIdx = getSpeedTierIndex(combo);
    ui.speedBadge.textContent = `${SPEED_TIERS[tierIdx].label}`;
    ui.stage.classList.toggle('is-fever', combo >= 18);
  }

  function updateNextIndicator() {
    if (!ui.padLeft) return;
    let nextSide = expectedSide;
    if (selectedStyleId === 'rhythm') {
      const nextNote = notes.find((n) => n.state === 'pending');
      nextSide = nextNote ? nextNote.side : 'left';
    }
    const isLeft = nextSide === 'left';
    ui.padLeft.classList.toggle('is-next', phase === 'playing' && isLeft);
    ui.padRight.classList.toggle('is-next', phase === 'playing' && !isLeft);
    if (phase === 'playing') {
      ui.callout.textContent = isLeft ? '◀ ペッタン！' : 'はい！ ▶';
      ui.callout.classList.toggle('side-left', isLeft);
      ui.callout.classList.toggle('side-right', !isLeft);
    }
  }

  function showJudgeBanner(label, cls) {
    if (!ui.judgeText) return;
    ui.judgeText.textContent = label;
    ui.judgeText.className = `rhythm-judge-text is-pop ${cls || ''}`;
    addAnimTimer(() => {
      if (ui.judgeText) ui.judgeText.classList.remove('is-pop');
    }, 360);
  }

  function spawnFloatText(text, cls) {
    if (!ui.floatLayer) return;
    const span = document.createElement('span');
    span.className = `mochi-float ${cls || ''}`;
    span.textContent = text;
    span.style.left = `${44 + Math.random() * 12}%`;
    ui.floatLayer.appendChild(span);
    addAnimTimer(() => span.remove(), 680);
  }

  function triggerAnimClass(el, cls, ms) {
    if (!el) return;
    el.classList.remove(cls);
    void el.offsetWidth;
    el.classList.add(cls);
    addAnimTimer(() => {
      if (el) el.classList.remove(cls);
    }, ms);
  }

  function playSwingVisual(side) {
    if (side === 'left') {
      triggerAnimClass(ui.kine, 'is-striking', 160);
      triggerAnimClass(ui.blob, 'is-squashed', 160);
      triggerAnimClass(ui.puffs, 'is-puffing', 260);
    } else {
      triggerAnimClass(ui.hand, 'is-flipping', 160);
      triggerAnimClass(ui.blob, 'is-flipped', 160);
    }
  }

  function triggerMiss(btn, labelText) {
    misses += 1;
    combo = 0;
    lastSpeedTierIdx = 0;
    lives -= 1;

    NYGP.Audio.mochiBonk();
    triggerAnimClass(ui.stage, 'is-bonk-shake', 340);
    triggerAnimClass(ui.bonkFx, 'is-bonking', 460);
    if (btn) triggerAnimClass(btn, 'is-wrong', 260);
    spawnFloatText(labelText || 'ゴツン！', 'float-miss');
    if (selectedStyleId === 'rhythm') showJudgeBanner('不可…', 'judge-miss');
    updateCrowd(true);
    updateHud();

    if (lives <= 0) {
      addAnimTimer(() => finishGame('out_of_lives'), 450);
    }
  }

  function awardHit(side, judgeType, bonusPts) {
    hits += 1;
    combo += 1;
    if (combo > maxCombo) maxCombo = combo;

    const m = getMode();
    const comboBonus = Math.min(20, Math.floor(combo / 5) * 2);
    const gained = Math.round((bonusPts + comboBonus) * m.scoreMult);
    score += gained;

    playSwingVisual(side);
    if (side === 'left') {
      NYGP.Audio.mochiPound(combo);
    } else {
      NYGP.Audio.mochiFlip(combo);
    }

    if (judgeType === 'perfect') {
      perfects += 1;
      NYGP.Audio.mochiPerfect();
      spawnFloatText(`良！ +${gained}`, 'float-gold');
      showJudgeBanner('良！', 'judge-perfect');
      triggerAnimClass(ui.judge, 'is-flash-gold', 190);
    } else if (judgeType === 'good') {
      goods += 1;
      spawnFloatText(`可 +${gained}`, side === 'left' ? 'float-left' : 'float-right');
      showJudgeBanner('可', 'judge-good');
      triggerAnimClass(ui.judge, 'is-flash-ok', 160);
    } else {
      spawnFloatText(side === 'left' ? `ペッタン +${gained}` : `はい！ +${gained}`, side === 'left' ? 'float-left' : 'float-right');
    }

    // Celebrate crowd milestones!
    const tierIdx = getSpeedTierIndex(combo);
    if (tierIdx > lastSpeedTierIdx) {
      lastSpeedTierIdx = tierIdx;
      NYGP.Audio.mochiFever();
      spawnFloatText(SPEED_TIERS[tierIdx].label, 'float-fever');
    }

    updateCrowd(false);
    updateHud();
  }

  function handleTap(side) {
    if (phase !== 'playing') return;
    const now = performance.now();
    if (selectedStyleId === 'free' && now < stunUntil) return;

    const btn = side === 'left' ? ui.padLeft : ui.padRight;
    triggerAnimClass(btn, 'is-pressed', 110);

    if (selectedStyleId === 'rhythm') {
      handleRhythmTap(side, btn);
    } else {
      handleFreeTap(side, btn, now);
    }
  }

  function handleRhythmTap(side, btn) {
    const m = getMode();
    const hitWindowMax = m.goodWin + 0.14;

    // Find closest pending note in range
    let bestNote = null;
    let bestAbsDt = Infinity;
    for (let i = 0; i < notes.length; i++) {
      const n = notes[i];
      if (n.state !== 'pending') continue;
      const absDt = Math.abs(n.hitTime - elapsedSec);
      if (absDt < bestAbsDt) {
        bestAbsDt = absDt;
        bestNote = n;
      }
      if (n.hitTime - elapsedSec > hitWindowMax + 0.2) break;
    }

    // If no note is close yet, just swing gently without punishing exploratory taps
    if (!bestNote || bestAbsDt > hitWindowMax) {
      playSwingVisual(side);
      if (side === 'left') NYGP.Audio.mochiPound(0);
      else NYGP.Audio.mochiFlip(0);
      return;
    }

    // Consume note
    bestNote.state = 'hit';
    if (bestNote.el) {
      bestNote.el.classList.add('is-hit');
      const doomed = bestNote.el;
      bestNote.el = null;
      addAnimTimer(() => doomed.remove(), 220);
    }

    if (bestNote.side !== side) {
      triggerMiss(btn, '逆だ！ゴツン！');
      updateNextIndicator();
      return;
    }

    if (bestAbsDt <= m.perfectWin) {
      awardHit(side, 'perfect', 30);
    } else if (bestAbsDt <= m.goodWin) {
      awardHit(side, 'good', 16);
    } else {
      triggerMiss(btn, 'ズレた！');
    }
    updateNextIndicator();
  }

  function handleFreeTap(side, btn, now) {
    if (side === expectedSide) {
      const distToBeat = Math.min(beatPhase, 1 - beatPhase);
      const isPerfect = distToBeat < 0.22 && hits > 1;
      awardHit(side, isPerfect ? 'perfect' : 'free', isPerfect ? 18 : 12);
      expectedSide = side === 'left' ? 'right' : 'left';
      updateNextIndicator();
    } else {
      stunUntil = now + 480;
      triggerMiss(btn, 'ゴツン！ミス！');
      if (lives > 0) {
        ui.callout.textContent = 'イテッ！つぎは交互に！';
        addAnimTimer(() => {
          if (phase === 'playing') updateNextIndicator();
        }, 480);
      }
    }
  }

  function updateRhythmNotes() {
    if (!ui.lane || !ui.notesLayer || !ui.judge) return;
    const m = getMode();
    const laneW = ui.lane.clientWidth;
    const judgeRect = ui.judge.getBoundingClientRect();
    const laneRect = ui.lane.getBoundingClientRect();
    const judgeCenterX = (judgeRect.left - laneRect.left) + judgeRect.width / 2;
    const spawnX = laneW + 46;
    const pxPerSec = (spawnX - judgeCenterX) / m.travelSec;

    ensureChartAhead();

    for (let i = 0; i < notes.length; i++) {
      const n = notes[i];
      if (n.state !== 'pending') continue;

      const dt = n.hitTime - elapsedSec;

      // Auto-miss if passed well beyond judgment line
      if (dt < -(m.goodWin + 0.06)) {
        n.state = 'miss';
        if (n.el) {
          n.el.classList.add('is-missed');
          const doomed = n.el;
          n.el = null;
          addAnimTimer(() => doomed.remove(), 220);
        }
        triggerMiss(null, 'みのがし！');
        updateNextIndicator();
        if (phase !== 'playing') return;
        continue;
      }

      // Spawn DOM circle when approaching the right edge
      if (dt <= m.travelSec + 0.15) {
        if (!n.el) {
          const el = document.createElement('div');
          el.className = `rhythm-note ${n.side === 'left' ? 'note-left' : 'note-right'}`;
          el.textContent = n.side === 'left' ? 'ペ' : 'は';
          ui.notesLayer.appendChild(el);
          n.el = el;
        }
        const x = judgeCenterX + dt * pxPerSec;
        n.el.style.transform = `translate3d(${x.toFixed(1)}px, -50%, 0)`;
      }
    }

    // Prune old resolved notes so array stays tiny
    while (notes.length > 0 && notes[0].state !== 'pending' && !notes[0].el) {
      notes.shift();
    }
  }

  function startCountdown() {
    clearAllTimers();
    phase = 'countdown';
    expectedSide = 'left';
    score = 0;
    combo = 0;
    maxCombo = 0;
    hits = 0;
    misses = 0;
    perfects = 0;
    goods = 0;
    maxLives = getModeLives();
    lives = maxLives;
    totalDuration = getModeDuration();
    elapsedSec = 0;
    timeLeft = totalDuration;
    beatPhase = 0;
    stunUntil = 0;
    lastSpeedTierIdx = 0;
    crowdCount = 0;
    maxCrowdCount = 0;
    lastCheerTs = 0;
    notes = [];
    nextNoteId = 1;
    // Start first note right after player gets eyes on the lane
    chartCursorSec = 0.85;

    NYGP.Audio.playBgm('mochitsuki');
    renderPlayShell();

    if (selectedStyleId === 'rhythm') {
      ensureChartAhead();
    }

    let count = 3;
    const tick = () => {
      if (phase !== 'countdown' || !ui.countdown) return;
      if (count > 0) {
        ui.countdown.textContent = String(count);
        ui.countdown.classList.remove('is-pop');
        void ui.countdown.offsetWidth;
        ui.countdown.classList.add('is-pop');
        NYGP.Audio.mochiCountdown();
        count -= 1;
        countdownTimer = setTimeout(tick, 680);
      } else {
        ui.countdown.textContent = 'はじめ！';
        ui.countdown.classList.remove('is-pop');
        void ui.countdown.offsetWidth;
        ui.countdown.classList.add('is-pop');
        NYGP.Audio.mochiGo();
        countdownTimer = setTimeout(() => {
          if (phase !== 'countdown' || !ui.countdown) return;
          ui.countdown.classList.add('hidden');
          phase = 'playing';
          lastFrameTs = performance.now();
          updateNextIndicator();
          loop(lastFrameTs);
        }, 380);
      }
    };
    tick();
  }

  function loop(ts) {
    if (phase !== 'playing') return;
    const dt = Math.min(0.08, Math.max(0, (ts - lastFrameTs) / 1000));
    lastFrameTs = ts;

    elapsedSec += dt;
    timeLeft = Math.max(0, totalDuration - elapsedSec);

    // Beat pulse ring synced to current BPM
    const bpm = getCurrentBpm();
    beatPhase = (beatPhase + dt * (bpm / 60)) % 1;
    if (ui.pulseRing) {
      const rx = 90 * (0.94 + (1 - beatPhase) * 0.14);
      const ry = 28 * (0.94 + (1 - beatPhase) * 0.14);
      ui.pulseRing.setAttribute('rx', rx.toFixed(1));
      ui.pulseRing.setAttribute('ry', ry.toFixed(1));
      ui.pulseRing.setAttribute('opacity', (0.22 + (1 - beatPhase) * 0.55).toFixed(2));
      ui.pulseRing.setAttribute('stroke', combo >= 18 ? '#fde047' : '#f59e0b');
    }

    if (selectedStyleId === 'rhythm') {
      updateRhythmNotes();
      if (phase !== 'playing') return;
    }

    updateHud();

    if (timeLeft <= 0) {
      finishGame('timeup');
      return;
    }

    rafId = requestAnimationFrame(loop);
  }

  function finishGame(reason) {
    if (phase === 'result') return;
    clearAllTimers();
    phase = 'result';

    const totalTaps = hits + misses;
    const accuracy = totalTaps > 0 ? Math.round((hits / totalTaps) * 100) : 0;
    const titleInfo = getTitleForScore(score);
    const isNewRecord = NYGP.Store.setHighScore('mochitsuki', score);
    NYGP.Store.incrementPlayCount('mochitsuki');

    const crowdBonusCoins = Math.floor(maxCrowdCount * 1.5);
    const rewardCoins = Math.max(5, Math.min(100, Math.floor(score / 22) + crowdBonusCoins + (reason === 'timeup' ? 8 : 3)));
    NYGP.Store.addCoins(rewardCoins);

    const newlyUnlocked = [];
    if (score >= 600 && NYGP.Store.unlockSkin('gold_kine')) newlyUnlocked.push('gold_kine');
    if (maxCombo >= 30 && NYGP.Store.unlockSkin('kagami_mochi')) newlyUnlocked.push('kagami_mochi');

    if (reason === 'timeup') {
      NYGP.Audio.mochiFinish();
      NYGP.Audio.playBgm('result', { forceRestart: true });
    } else {
      NYGP.Audio.playBgm('gameover', { forceRestart: true });
    }
    if (newlyUnlocked.length > 0) {
      addAnimTimer(() => NYGP.Audio.skinUnlock(), 550);
    }

    const unlockHtml = newlyUnlocked.length > 0
      ? `
        <div class="unlock-banner">
          🎁 新しいスキン解放！
          ${newlyUnlocked.map((id) => {
            const s = NYGP.CONFIG.skins.find((x) => x.id === id);
            return s ? `<strong>${s.emoji} ${s.name}</strong>` : id;
          }).join('・')}
        </div>
      `
      : '';

    const mode = getMode();
    const state = NYGP.Store.getState();

    containerEl.innerHTML = `
      <div class="mochi-view mochi-result-view" data-scroll-area="true">
        <div class="mochi-result-card ${titleInfo.className}">
          <div class="result-reason-badge ${reason === 'timeup' ? 'badge-clear' : 'badge-out'}">
            ${reason === 'timeup' ? '🎉 タイムアップ！お疲れさま！' : '💥 手がぶつかった！リトライしよう'}
          </div>
          <div class="result-title-emoji" aria-hidden="true">${titleInfo.emoji}</div>
          <div class="result-rank-label">称号：<strong>${titleInfo.name}</strong></div>
          <div class="result-score-box">
            <span class="result-score-num">${score}</span>
            <span class="result-score-unit">点</span>
            ${isNewRecord ? '<span class="new-record-pill">NEW RECORD!</span>' : ''}
          </div>
          ${unlockHtml}
          <div class="result-stats-grid">
            <div class="res-stat"><span>モード</span><strong>${selectedStyleId === 'rhythm' ? '太鼓リズム' : '自由連打'} / ${mode.label}</strong></div>
            <div class="res-stat"><span>ついた回数</span><strong>${hits} 回</strong></div>
            <div class="res-stat"><span>最大コンボ</span><strong>${maxCombo}</strong></div>
            <div class="res-stat"><span>集まった見物人</span><strong>最大 ${maxCrowdCount} 人</strong></div>
            <div class="res-stat"><span>${selectedStyleId === 'rhythm' ? '良 / 可' : '正確さ'}</span><strong>${selectedStyleId === 'rhythm' ? `${perfects} / ${goods}` : `${accuracy}%`}</strong></div>
            <div class="res-stat"><span>獲得コイン</span><strong class="coin-gain">+${rewardCoins} 🪙</strong></div>
          </div>
          <div class="result-best-line">ベストスコア：<strong>${state.highScores.mochitsuki || score}</strong> 点</div>
          <div class="result-actions">
            <button type="button" class="btn btn-primary" id="mochi-retry-btn">🔄 もう一回！（同じ設定）</button>
            <button type="button" class="btn btn-secondary" id="mochi-mode-btn">⚙️ モード・むずかしさ変更</button>
            <button type="button" class="btn btn-outline" id="mochi-portal-btn">← ポータルへ戻る</button>
          </div>
        </div>
      </div>
    `;

    containerEl.querySelector('#mochi-retry-btn').addEventListener('click', () => {
      NYGP.Audio.unlock();
      startCountdown();
    });
    containerEl.querySelector('#mochi-mode-btn').addEventListener('click', () => {
      NYGP.Audio.unlock();
      NYGP.Audio.tap();
      phase = 'ready';
      NYGP.Audio.playBgm('mochitsuki');
      renderReadyScreen();
    });
    containerEl.querySelector('#mochi-portal-btn').addEventListener('click', () => {
      NYGP.Audio.unlock();
      NYGP.Audio.tap();
      if (callbacksRef && callbacksRef.onBack) callbacksRef.onBack();
    });
  }

  function onKeyDown(e) {
    if (e.repeat) return;
    if (phase === 'playing') {
      if (['ArrowLeft', 'KeyA', 'KeyF', 'KeyZ'].includes(e.code)) {
        e.preventDefault();
        NYGP.Audio.unlock();
        handleTap('left');
      } else if (['ArrowRight', 'KeyD', 'KeyJ', 'KeyM', 'Slash'].includes(e.code)) {
        e.preventDefault();
        NYGP.Audio.unlock();
        handleTap('right');
      }
    } else if (phase === 'ready' || phase === 'result') {
      if (e.code === 'Space' || e.code === 'Enter') {
        const modal = document.getElementById('nygp-modal-backdrop');
        if (modal && !modal.classList.contains('hidden')) return;
        e.preventDefault();
        NYGP.Audio.unlock();
        startCountdown();
      }
    }
  }

  function mount(container, callbacks) {
    containerEl = container;
    callbacksRef = callbacks || {};
    phase = 'ready';
    keyHandler = onKeyDown;
    document.addEventListener('keydown', keyHandler);
    renderReadyScreen();
  }

  function unmount() {
    clearAllTimers();
    if (keyHandler) {
      document.removeEventListener('keydown', keyHandler);
      keyHandler = null;
    }
    phase = 'ready';
    containerEl = null;
    callbacksRef = null;
    notes = [];
    ui = {};
  }

  return { mount, unmount };
})();
