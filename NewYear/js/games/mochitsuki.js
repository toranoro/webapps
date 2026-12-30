/* New Year Game Pack - Game #2: 高速餅つき (Mochitsuki Rhythm & Rapid Tap) */
'use strict';

window.NYGP = window.NYGP || {};
NYGP.Games = NYGP.Games || {};

NYGP.Games.mochitsuki = (function () {
  const MODES = {
    easy: {
      id: 'easy',
      label: 'のんびり',
      desc: '40秒 / ミス3回まで / ゆっくりペース',
      duration: 40,
      lives: 3,
      scoreMult: 0.85,
      baseBpm: 92,
      maxBpm: 168
    },
    normal: {
      id: 'normal',
      label: 'お祭り',
      desc: '30秒 / ミス3回で終了 / 標準バランス',
      duration: 30,
      lives: 3,
      scoreMult: 1.0,
      baseBpm: 112,
      maxBpm: 205
    },
    hyper: {
      id: 'hyper',
      label: '爆速',
      desc: '30秒 / ミス1回で即終了！ / スコア1.5倍',
      duration: 30,
      lives: 1,
      scoreMult: 1.5,
      baseBpm: 132,
      maxBpm: 240
    }
  };

  const TITLES = [
    { min: 1300, name: '神速・餅神さま', emoji: '👑', className: 'rank-god' },
    { min: 900, name: '伝説の高速職人', emoji: '🔥', className: 'rank-legend' },
    { min: 600, name: '餅つき名人', emoji: '🏅', className: 'rank-master' },
    { min: 350, name: 'お祭りの達人', emoji: '🎉', className: 'rank-pro' },
    { min: 150, name: '町内のつき手', emoji: '🥢', className: 'rank-good' },
    { min: 0, name: '見習いもちっ子', emoji: '🍡', className: 'rank-rookie' }
  ];

  const SPEED_TIERS = [
    { combo: 0, label: 'リズムよく！' },
    { combo: 10, label: 'スピードアップ！' },
    { combo: 20, label: '快調ハイテンポ！' },
    { combo: 35, label: '超高速フィーバー！' },
    { combo: 55, label: '音速ペッタン！' },
    { combo: 80, label: '神の領域！！' }
  ];

  let containerEl = null;
  let callbacksRef = null;
  let phase = 'ready'; // ready | countdown | playing | result
  let selectedModeId = 'normal';

  // Active gameplay state
  let expectedSide = 'left'; // 'left' (ペッタン) | 'right' (はい)
  let score = 0;
  let combo = 0;
  let maxCombo = 0;
  let hits = 0;
  let misses = 0;
  let perfects = 0;
  let lives = 3;
  let timeLeft = 30;
  let lastFrameTs = 0;
  let beatPhase = 0; // 0..1
  let stunUntil = 0;
  let lastSpeedTierIdx = 0;
  let resultReason = 'timeup'; // timeup | out_of_lives

  // Timers / handlers
  let rafId = null;
  let countdownTimer = null;
  let animTimers = new Set();
  let keyHandler = null;

  // Cached DOM refs during play
  let ui = {};

  function getMode() {
    return MODES[selectedModeId] || MODES.normal;
  }

  function getTitleForScore(val) {
    return TITLES.find((t) => val >= t.min) || TITLES[TITLES.length - 1];
  }

  function getCurrentBpm() {
    const m = getMode();
    const step = Math.min(1, combo / 70);
    return Math.round(m.baseBpm + (m.maxBpm - m.baseBpm) * step);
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

  function renderStageSvg() {
    return `
      <svg class="mochi-svg" viewBox="0 0 320 220" width="320" height="220" aria-hidden="true">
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
        <ellipse class="mochi-pulse-ring" id="mochi-pulse-ring" cx="160" cy="144" rx="92" ry="30" fill="none" stroke="#f59e0b" stroke-width="4" opacity="0.4"/>

        <!-- Ground Shadow -->
        <ellipse cx="160" cy="204" rx="88" ry="12" fill="rgba(68, 30, 12, 0.2)"/>

        <!-- Wooden Mortar (臼) -->
        <path d="M84,126 L236,126 L220,196 Q160,210 100,196 Z" fill="url(#usuWood)" stroke="#47270e" stroke-width="3"/>
        <!-- Straw rope band (しめ縄風バンド) -->
        <path d="M90,152 Q160,166 230,152" fill="none" stroke="#e9c87a" stroke-width="7" stroke-linecap="round"/>
        <path d="M90,152 Q160,166 230,152" fill="none" stroke="#b45309" stroke-width="2" stroke-dasharray="6 6"/>
        <!-- Top rim -->
        <ellipse cx="160" cy="126" rx="76" ry="20" fill="url(#usuTop)" stroke="#47270e" stroke-width="3"/>
        <ellipse cx="160" cy="126" rx="60" ry="14" fill="#6b3e1b"/>

        <!-- Mochi (お餅) -->
        <g class="mochi-blob" id="mochi-blob" transform="translate(160, 126)">
          <ellipse class="mochi-body" cx="0" cy="-10" rx="50" ry="24" fill="url(#mochiGrad)" stroke="#d6c6aa" stroke-width="2.5"/>
          <ellipse class="mochi-gloss" cx="-16" cy="-18" rx="16" ry="6" fill="rgba(255,255,255,0.85)"/>
          <g class="mochi-face" opacity="0.8">
            <circle cx="-12" cy="-10" r="2.6" fill="#5c4033"/>
            <circle cx="12" cy="-10" r="2.6" fill="#5c4033"/>
            <path d="M-5,-4 Q0,0 5,-4" fill="none" stroke="#b91c1c" stroke-width="2" stroke-linecap="round"/>
          </g>
        </g>

        <!-- Flour Puff Group -->
        <g class="mochi-puffs" id="mochi-puffs" opacity="0">
          <circle cx="104" cy="112" r="10" fill="#ffffff"/>
          <circle cx="92" cy="96" r="7" fill="#fffdf7"/>
          <circle cx="216" cy="112" r="10" fill="#ffffff"/>
          <circle cx="228" cy="98" r="6" fill="#fffdf7"/>
          <circle cx="160" cy="82" r="6" fill="#fef9c3"/>
        </g>

        <!-- Left Tool: Mallet / 杵 (ペッタン!) -->
        <g class="mochi-kine" id="mochi-kine">
          <rect x="44" y="42" width="110" height="12" rx="6" fill="url(#kineWood)" stroke="#6b3e1b" stroke-width="2.5" transform="rotate(-12 90 48)"/>
          <rect x="118" y="22" width="44" height="58" rx="12" fill="url(#kineWood)" stroke="#6b3e1b" stroke-width="3" transform="rotate(-12 140 50)"/>
          <line x1="122" y1="68" x2="158" y2="62" stroke="#b91c1c" stroke-width="5" stroke-linecap="round" opacity="0.8"/>
        </g>

        <!-- Right Tool: Flipping Hand / 返し手 (はい!) -->
        <g class="mochi-hand" id="mochi-hand">
          <!-- Sleeve (法被風) -->
          <rect x="242" y="42" width="54" height="32" rx="8" fill="#b91c1c" stroke="#7f1d1d" stroke-width="2.5" transform="rotate(14 268 58)"/>
          <line x1="246" y1="48" x2="252" y2="72" stroke="#fde047" stroke-width="4"/>
          <!-- Hand -->
          <path d="M242,58 C222,52 204,58 202,70 C200,82 214,90 232,86 C244,83 250,72 246,62 Z" fill="#fcd5b5" stroke="#b07d56" stroke-width="2.5"/>
          <path d="M214,68 Q224,66 232,70" fill="none" stroke="#c9936a" stroke-width="2" stroke-linecap="round"/>
        </g>

        <!-- Bonk Stars (shown on miss!) -->
        <g class="mochi-bonk-fx" id="mochi-bonk-fx" opacity="0">
          <text x="160" y="96" text-anchor="middle" font-size="34" font-weight="900" fill="#dc2626" stroke="#fff" stroke-width="4" paint-order="stroke">ゴツン!</text>
          <text x="108" y="64" text-anchor="middle" font-size="24">💥</text>
          <text x="212" y="64" text-anchor="middle" font-size="24">💫</text>
        </g>
      </svg>
    `;
  }

  function renderReadyScreen() {
    const state = NYGP.Store.getState();
    const best = state.highScores.mochitsuki || 0;
    const modeButtons = Object.values(MODES).map((m) => `
      <button type="button" class="mode-pill ${m.id === selectedModeId ? 'active' : ''}" data-mode="${m.id}">
        <span class="mode-name">${m.label}</span>
        <span class="mode-desc">${m.desc}</span>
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
                <strong>左「ペッタン！」→ 右「はい！」</strong>を交互にタップ！<br>
                同じ側を2回続けて叩くと<strong>手がぶつかってミス</strong>になるぞ！
              </p>
              <div class="mochi-best-chip">
                🏆 ハイスコア：<strong>${best}</strong> 点
              </div>
            </div>
          </div>

          <div class="mochi-mode-list" role="radiogroup" aria-label="むずかしさ選択">
            ${modeButtons}
          </div>

          <button type="button" class="btn btn-primary mochi-start-btn" id="mochi-start-btn">
            🔨 餅つきスタート！
          </button>

          <p class="mochi-key-tip">
            PC操作：<code>A</code> / <code>←</code> / <code>F</code> ＝ 左（ペッタン）、<code>D</code> / <code>→</code> / <code>J</code> ＝ 右（はい）
          </p>
        </div>
      </div>
    `;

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
    const mode = getMode();
    containerEl.innerHTML = `
      <div class="mochi-view mochi-play-view">
        <!-- Top HUD -->
        <div class="mochi-hud">
          <div class="mochi-hud-stat">
            <span class="hud-lbl">スコア</span>
            <strong class="hud-val" id="mochi-score">0</strong>
          </div>
          <div class="mochi-hud-stat mochi-hud-timer">
            <div class="timer-head">
              <span class="hud-lbl">のこり</span>
              <strong class="hud-val" id="mochi-time">${mode.duration.toFixed(1)}s</strong>
            </div>
            <div class="timer-bar"><div class="timer-fill" id="mochi-timer-fill"></div></div>
          </div>
          <div class="mochi-hud-stat">
            <span class="hud-lbl">コンボ</span>
            <strong class="hud-val hud-combo" id="mochi-combo">0</strong>
          </div>
          <div class="mochi-hud-lives" id="mochi-lives" aria-label="ライフ"></div>
        </div>

        <!-- Center Stage -->
        <div class="mochi-stage" id="mochi-stage">
          <div class="mochi-callout" id="mochi-callout">ようい…</div>
          <div class="mochi-speed-badge" id="mochi-speed-badge">リズムよく！</div>
          <div class="mochi-art-wrap" id="mochi-art-wrap">
            ${renderStageSvg()}
            <div class="mochi-float-layer" id="mochi-float-layer" aria-hidden="true"></div>
            <div class="mochi-countdown-overlay" id="mochi-countdown-overlay">3</div>
          </div>
        </div>

        <!-- Big Ergonomic Left / Right Pads -->
        <div class="mochi-pads">
          <button
            type="button"
            class="mochi-pad mochi-pad-left"
            id="mochi-pad-left"
            data-allow-rapid-tap="true"
            aria-label="左 ペッタン（つく）"
          >
            <span class="pad-emoji" aria-hidden="true">🔨</span>
            <span class="pad-label">ペッタン！</span>
            <span class="pad-sub">つく（左 / A / ←）</span>
          </button>

          <button
            type="button"
            class="mochi-pad mochi-pad-right"
            id="mochi-pad-right"
            data-allow-rapid-tap="true"
            aria-label="右 はい（かえす）"
          >
            <span class="pad-emoji" aria-hidden="true">🙌</span>
            <span class="pad-label">はい！</span>
            <span class="pad-sub">かえす（右 / D / →）</span>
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
      callout: containerEl.querySelector('#mochi-callout'),
      speedBadge: containerEl.querySelector('#mochi-speed-badge'),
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
      pulseRing: containerEl.querySelector('#mochi-pulse-ring')
    };

    bindPlayInputs();
    updateHud();
    updateNextIndicator();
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

    // Allow tapping directly on left/right side of stage too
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
    const mode = getMode();
    ui.score.textContent = String(score);
    ui.combo.textContent = String(combo);
    ui.combo.classList.toggle('is-fever', combo >= 20);
    ui.time.textContent = `${Math.max(0, timeLeft).toFixed(1)}s`;
    const ratio = Math.max(0, Math.min(1, timeLeft / mode.duration));
    ui.timerFill.style.width = `${ratio * 100}%`;
    ui.timerFill.classList.toggle('is-danger', timeLeft <= 5);

    const hearts = '❤️'.repeat(Math.max(0, lives)) + '🤍'.repeat(Math.max(0, mode.lives - lives));
    ui.lives.textContent = hearts;

    const tierIdx = getSpeedTierIndex(combo);
    ui.speedBadge.textContent = `${SPEED_TIERS[tierIdx].label}（${getCurrentBpm()} BPM）`;
    ui.stage.classList.toggle('is-fever', combo >= 20);
  }

  function updateNextIndicator() {
    if (!ui.padLeft) return;
    const isLeft = expectedSide === 'left';
    ui.padLeft.classList.toggle('is-next', phase === 'playing' && isLeft);
    ui.padRight.classList.toggle('is-next', phase === 'playing' && !isLeft);
    if (phase === 'playing') {
      ui.callout.textContent = isLeft ? '◀ ペッタン！' : 'はい！ ▶';
      ui.callout.classList.toggle('side-left', isLeft);
      ui.callout.classList.toggle('side-right', !isLeft);
    }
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
    // Force reflow so rapid consecutive hits restart animation cleanly
    void el.offsetWidth;
    el.classList.add(cls);
    addAnimTimer(() => {
      if (el) el.classList.remove(cls);
    }, ms);
  }

  function handleTap(side) {
    if (phase !== 'playing') return;
    const now = performance.now();
    if (now < stunUntil) return;

    const btn = side === 'left' ? ui.padLeft : ui.padRight;
    triggerAnimClass(btn, 'is-pressed', 110);

    if (side === expectedSide) {
      hits += 1;
      combo += 1;
      if (combo > maxCombo) maxCombo = combo;

      // Rhythm bonus when close to beat peak (beatPhase near 0 or 1)
      const distToBeat = Math.min(beatPhase, 1 - beatPhase);
      const isPerfect = distToBeat < 0.22 && hits > 1;
      if (isPerfect) perfects += 1;

      const mode = getMode();
      const basePts = 10 + Math.min(18, Math.floor(combo / 6) * 2);
      const rhythmPts = isPerfect ? 5 : 0;
      const gained = Math.round((basePts + rhythmPts) * mode.scoreMult);
      score += gained;

      // Visual & Audio feedback
      if (side === 'left') {
        NYGP.Audio.mochiPound(combo);
        triggerAnimClass(ui.kine, 'is-striking', 160);
        triggerAnimClass(ui.blob, 'is-squashed', 160);
        triggerAnimClass(ui.puffs, 'is-puffing', 260);
        spawnFloatText(isPerfect ? `ぴったり！+${gained}` : `ペッタン +${gained}`, isPerfect ? 'float-gold' : 'float-left');
      } else {
        NYGP.Audio.mochiFlip(combo);
        triggerAnimClass(ui.hand, 'is-flipping', 160);
        triggerAnimClass(ui.blob, 'is-flipped', 160);
        spawnFloatText(isPerfect ? `神返し！+${gained}` : `はい！ +${gained}`, isPerfect ? 'float-gold' : 'float-right');
      }
      if (isPerfect) NYGP.Audio.mochiPerfect();

      // Speed tier banner celebration
      const tierIdx = getSpeedTierIndex(combo);
      if (tierIdx > lastSpeedTierIdx) {
        lastSpeedTierIdx = tierIdx;
        NYGP.Audio.mochiFever();
        spawnFloatText(SPEED_TIERS[tierIdx].label, 'float-fever');
      }

      expectedSide = side === 'left' ? 'right' : 'left';
      updateHud();
      updateNextIndicator();
    } else {
      // MISS — hands collide!
      misses += 1;
      combo = 0;
      lastSpeedTierIdx = 0;
      lives -= 1;
      stunUntil = now + 520;

      NYGP.Audio.mochiBonk();
      triggerAnimClass(ui.stage, 'is-bonk-shake', 360);
      triggerAnimClass(ui.bonkFx, 'is-bonking', 500);
      triggerAnimClass(btn, 'is-wrong', 260);
      spawnFloatText('ゴツン！ミス！', 'float-miss');
      updateHud();

      if (lives <= 0) {
        addAnimTimer(() => finishGame('out_of_lives'), 480);
      } else {
        ui.callout.textContent = 'イテッ！つぎは交互に！';
        addAnimTimer(() => {
          if (phase === 'playing') updateNextIndicator();
        }, 520);
      }
    }
  }

  function startCountdown() {
    clearAllTimers();
    const mode = getMode();
    phase = 'countdown';
    expectedSide = 'left';
    score = 0;
    combo = 0;
    maxCombo = 0;
    hits = 0;
    misses = 0;
    perfects = 0;
    lives = mode.lives;
    timeLeft = mode.duration;
    beatPhase = 0;
    stunUntil = 0;
    lastSpeedTierIdx = 0;
    resultReason = 'timeup';

    NYGP.Audio.playBgm('mochitsuki');
    renderPlayShell();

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
        countdownTimer = setTimeout(tick, 700);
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
        }, 420);
      }
    };
    tick();
  }

  function loop(ts) {
    if (phase !== 'playing') return;
    const dt = Math.min(0.1, Math.max(0, (ts - lastFrameTs) / 1000));
    lastFrameTs = ts;

    timeLeft -= dt;

    // Advance beat ring phase based on current BPM
    const bpm = getCurrentBpm();
    beatPhase = (beatPhase + dt * (bpm / 60)) % 1;
    if (ui.pulseRing) {
      const pulse = 1 + Math.sin(beatPhase * Math.PI * 2) * 0.08;
      const rx = 92 * (0.94 + (1 - beatPhase) * 0.14);
      const ry = 30 * (0.94 + (1 - beatPhase) * 0.14);
      ui.pulseRing.setAttribute('rx', rx.toFixed(1));
      ui.pulseRing.setAttribute('ry', ry.toFixed(1));
      ui.pulseRing.setAttribute('opacity', (0.25 + (1 - beatPhase) * 0.55).toFixed(2));
      ui.pulseRing.setAttribute('stroke', combo >= 20 ? '#fde047' : '#f59e0b');
      ui.pulseRing.style.transform = `scale(${pulse > 1.05 ? 1 : 1})`;
    }

    updateHud();

    if (timeLeft <= 0) {
      timeLeft = 0;
      updateHud();
      finishGame('timeup');
      return;
    }

    rafId = requestAnimationFrame(loop);
  }

  function finishGame(reason) {
    if (phase === 'result') return;
    clearAllTimers();
    phase = 'result';
    resultReason = reason;

    const totalTaps = hits + misses;
    const accuracy = totalTaps > 0 ? Math.round((hits / totalTaps) * 100) : 0;
    const titleInfo = getTitleForScore(score);
    const isNewRecord = NYGP.Store.setHighScore('mochitsuki', score);
    NYGP.Store.incrementPlayCount('mochitsuki');

    // Award New Year coins
    const rewardCoins = Math.max(5, Math.min(80, Math.floor(score / 18) + (reason === 'timeup' ? 8 : 3)));
    NYGP.Store.addCoins(rewardCoins);

    // Check skin unlocks
    const newlyUnlocked = [];
    if (score >= 600 && NYGP.Store.unlockSkin('gold_kine')) {
      newlyUnlocked.push('gold_kine');
    }
    if (maxCombo >= 30 && NYGP.Store.unlockSkin('kagami_mochi')) {
      newlyUnlocked.push('kagami_mochi');
    }

    // Play appropriate finish audio + BGM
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
            <div class="res-stat"><span>モード</span><strong>${mode.label}</strong></div>
            <div class="res-stat"><span>ついた回数</span><strong>${hits} 回</strong></div>
            <div class="res-stat"><span>最大コンボ</span><strong>${maxCombo}</strong></div>
            <div class="res-stat"><span>正確さ</span><strong>${accuracy}%</strong></div>
            <div class="res-stat"><span>ぴったり</span><strong>${perfects} 回</strong></div>
            <div class="res-stat"><span>獲得コイン</span><strong class="coin-gain">+${rewardCoins} 🪙</strong></div>
          </div>
          <div class="result-best-line">ベストスコア：<strong>${state.highScores.mochitsuki || score}</strong> 点</div>
          <div class="result-actions">
            <button type="button" class="btn btn-primary" id="mochi-retry-btn">🔄 もう一回！（同じ設定）</button>
            <button type="button" class="btn btn-secondary" id="mochi-mode-btn">⚙️ むずかしさ変更</button>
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
        // Avoid interfering if a modal is open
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
    ui = {};
  }

  return { mount, unmount };
})();
