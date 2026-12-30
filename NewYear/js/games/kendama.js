/* New Year Game Pack - Game #10 (Grand Finale!): けん玉 (Kendama)
 * Dual controls:
 *   - Tap / 4 cup buttons / Canvas swipe / Keyboard (WASD, Arrows, Space)
 *   - Optional DeviceMotion / Gyroscope (iOS 13+ requestPermission safe!)
 * Modes:
 *   1. 'moshikame': Rhythm combo (大皿 <-> 中皿 -> 小皿 -> とめけん!)
 *   2. 'trick': Precision trick challenge (free aim + streak bonus)
 */
'use strict';

window.NYGP = window.NYGP || {};
NYGP.Games = NYGP.Games || {};

NYGP.Games.kendama = (function () {
  const CW = 360;
  const CH = 440;

  // Base geometry of the kendama (centered, shifts vertically on knee-dip)
  const BASE_CX = CW / 2;
  const BASE_CY = 278;

  const TARGETS = {
    small: { id: 'small', label: '小皿', short: '小皿', dx: -82, dy: -26, r: 28, color: '#0284c7', key: '←' },
    big:   { id: 'big',   label: '大皿', short: '大皿', dx: 82,  dy: -26, r: 34, color: '#d97706', key: '→' },
    base:  { id: 'base',  label: '中皿', short: '中皿', dx: 0,   dy: 108, r: 26, color: '#15803d', key: '↓' },
    spike: { id: 'spike', label: 'けん先', short: 'とめけん', dx: 0, dy: -116, r: 20, color: '#be123c', key: '↑' }
  };

  const TARGET_ORDER = ['small', 'spike', 'big', 'base'];

  const MODES = {
    moshikame: {
      id: 'moshikame',
      label: '🎵 もしもしかめよ',
      desc: 'リズムに合わせて連続キャッチ！',
      beatMs: 920
    },
    trick: {
      id: 'trick',
      label: '🎯 技チャレンジ',
      desc: '大皿・小皿・中皿・とめけんを決めろ！',
      beatMs: 1450
    }
  };

  let containerEl = null;
  let callbacksRef = null;
  let canvas = null;
  let ctx = null;
  let rafId = null;
  let keyDownHandler = null;
  let endTimer = null;

  let selectedMode = 'moshikame';
  let selectedSkin = 'normal'; // normal | gold | obsidian
  let motionEnabled = false;
  let motionStatus = 'off'; // off | on | unsupported | denied | insecure
  let tiltAim = 'big'; // updated from device orientation when sensor ON

  let phase = 'ready'; // ready | playing | result
  let score = 0;
  let combo = 0;
  let maxCombo = 0;
  let spikeCount = 0;
  let lives = 3;
  let beatStep = 0;
  let targetId = 'big';
  let beatTimer = 0;
  let beatDuration = 0.92;
  let beatJudged = false;
  let kneeDip = 0;
  let kneeVel = 0;
  let lastTs = 0;
  let shakeTimer = 0;
  let lastFlickAt = 0;

  // Ball physics state (parabolic arc between rest cup & target cup)
  const ball = {
    x: BASE_CX + TARGETS.base.dx,
    y: BASE_CY + TARGETS.base.dy - 14,
    fromX: BASE_CX + TARGETS.base.dx,
    fromY: BASE_CY + TARGETS.base.dy - 14,
    toX: BASE_CX + TARGETS.base.dx,
    toY: BASE_CY + TARGETS.base.dy - 14,
    cupId: 'base',
    flightT: 1,
    flightDur: 0.34,
    arcHeight: 130,
    inFlight: false,
    pendingResult: null, // { hit, target, quality, text }
    spin: 0,
    missDrop: false
  };

  let particles = [];
  let floats = [];
  let swipeStart = null;
  let ui = {};

  function hasSkin(id) {
    const st = NYGP.Store.getState();
    return Boolean(st.skins && st.skins.unlocked && st.skins.unlocked.includes(id));
  }

  function getBallColors() {
    if (selectedSkin === 'gold') {
      return { main: '#f59e0b', hi: '#fef9c3', rim: '#92400e', wood1: '#fef3c7', wood2: '#d97706', woodStroke: '#78350f' };
    }
    if (selectedSkin === 'obsidian') {
      return { main: '#1e293b', hi: '#94a3b8', rim: '#fbbf24', wood1: '#475569', wood2: '#0f172a', woodStroke: '#eab308' };
    }
    return { main: '#be123c', hi: '#fda4af', rim: '#4c0519', wood1: '#fde68a', wood2: '#b45309', woodStroke: '#78350f' };
  }

  function getTargetPos(id, dip) {
    const t = TARGETS[id] || TARGETS.big;
    return { x: BASE_CX + t.dx, y: BASE_CY + t.dy + (dip || 0) };
  }

  function pickNextTarget() {
    if (selectedMode === 'moshikame') {
      beatStep += 1;
      // Classic Moshikame groove with exciting flourishes!
      if (beatStep % 10 === 0) return 'spike';
      if (beatStep % 6 === 0) return 'small';
      return (beatStep % 2 === 1) ? 'big' : 'base';
    }
    // Trick challenge: pick a different trick each time with occasional spikes
    const choices = ['big', 'small', 'base', 'spike'].filter((id) => id !== targetId);
    if (Math.random() < 0.34 && targetId !== 'spike') return 'spike';
    return choices[Math.floor(Math.random() * choices.length)];
  }

  function spawnParticles(x, y, count, color) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 70 + Math.random() * 190;
      particles.push({
        x, y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 45,
        r: 3 + Math.random() * 4,
        color: color || (Math.random() < 0.5 ? '#fde047' : '#fb7185'),
        life: 0.45 + Math.random() * 0.3,
        maxLife: 0.75
      });
    }
  }

  function spawnFloat(x, y, text, color, big) {
    floats.push({ x, y, text, color, big: Boolean(big), life: 0.9, maxLife: 0.9 });
  }

  function setupCanvas() {
    canvas = containerEl.querySelector('#kendama-canvas');
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = CW * dpr;
    canvas.height = CH * dpr;
    ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function updateHud() {
    if (!ui.score) return;
    ui.score.textContent = String(score);
    ui.combo.textContent = `${combo}`;
    ui.lives.textContent = '🔴'.repeat(Math.max(0, lives)) + '⚪'.repeat(Math.max(0, 3 - lives));
    ui.target.textContent = TARGETS[targetId].short;
    ui.target.style.color = TARGETS[targetId].color;
    containerEl.querySelectorAll('.kd-cup-btn').forEach((btn) => {
      btn.classList.toggle('is-target', btn.dataset.cup === targetId);
    });
  }

  function finishGame() {
    if (phase === 'result') return;
    phase = 'result';
    if (NYGP.Motion) NYGP.Motion.stop();
    endTimer = setTimeout(showResult, 650);
  }

  function registerMiss(msg) {
    combo = 0;
    lives = Math.max(0, lives - 1);
    shakeTimer = 0.22;
    NYGP.Audio.kendamaMiss();
    spawnFloat(BASE_CX, BASE_CY - 82, msg || 'おしい！', '#b91c1c', true);
    updateHud();
    if (lives <= 0) {
      finishGame();
    } else {
      beatTimer = 0;
      beatJudged = false;
      targetId = pickNextTarget();
      updateHud();
    }
  }

  function attemptCup(chosenId, fromGyro) {
    if (phase !== 'playing' || ball.inFlight) return;
    NYGP.Audio.unlock();
    NYGP.Audio.kendamaToss();

    // Knee dip impulse!
    kneeDip = 18;
    kneeVel = -90;

    const hit = chosenId === targetId;
    const progress = beatDuration > 0 ? (beatTimer / beatDuration) : 0.5;
    let quality = 'good';
    if (selectedMode === 'moshikame') {
      const dist = Math.abs(progress - 0.85);
      quality = dist < 0.28 ? 'perfect' : 'good';
    } else {
      quality = chosenId === 'spike' ? 'perfect' : 'good';
    }

    const fromPos = getTargetPos(ball.cupId, kneeDip);
    const toPos = getTargetPos(chosenId, 0);

    ball.fromX = ball.x || fromPos.x;
    ball.fromY = ball.y || fromPos.y;
    ball.toX = toPos.x;
    ball.toY = toPos.y - (chosenId === 'spike' ? 6 : 16);
    ball.flightT = 0;
    ball.flightDur = chosenId === 'spike' ? 0.36 : 0.28;
    ball.arcHeight = chosenId === 'spike' ? 148 : (chosenId === 'base' ? 88 : 112);
    ball.inFlight = true;
    ball.missDrop = !hit;
    ball.pendingResult = { hit, chosenId, quality, fromGyro };
    beatJudged = true;
  }

  function resolveLanding() {
    const res = ball.pendingResult;
    ball.pendingResult = null;
    if (!res) return;

    kneeDip = 14;
    kneeVel = -65;

    if (res.hit) {
      ball.cupId = res.chosenId;
      combo += 1;
      if (combo > maxCombo) maxCombo = combo;
      if (res.chosenId === 'spike') spikeCount += 1;

      const basePts = res.chosenId === 'spike' ? 100 : (res.chosenId === 'small' ? 50 : 35);
      const comboBonus = Math.min(80, combo * 5);
      const gyroBonus = res.fromGyro ? 15 : 0;
      const pts = (res.quality === 'perfect' ? Math.round(basePts * 1.25) : basePts) + comboBonus + gyroBonus;
      score += pts;

      const pos = getTargetPos(res.chosenId, 0);
      if (res.chosenId === 'spike') {
        NYGP.Audio.kendamaSpike();
        spawnParticles(pos.x, pos.y - 8, 22, '#fde047');
        spawnFloat(pos.x, pos.y - 34, `とめけん成功！ +${pts}`, '#be123c', true);
      } else {
        NYGP.Audio.kendamaCup(combo);
        if (combo > 0 && combo % 5 === 0) NYGP.Audio.kendamaCombo(combo);
        spawnParticles(pos.x, pos.y - 10, combo >= 5 ? 14 : 8, TARGETS[res.chosenId].color);
        const tag = res.quality === 'perfect' ? '良！' : '可';
        spawnFloat(pos.x, pos.y - 32, `${TARGETS[res.chosenId].short} ${tag} +${pts}`, TARGETS[res.chosenId].color, combo >= 5);
      }

      // Gradually speed up moshikame beat as combo climbs!
      if (selectedMode === 'moshikame') {
        beatDuration = Math.max(0.58, (MODES.moshikame.beatMs / 1000) - Math.min(0.32, combo * 0.015));
      } else {
        beatDuration = Math.max(0.95, (MODES.trick.beatMs / 1000) - Math.min(0.45, Math.floor(score / 250) * 0.08));
      }

      beatTimer = 0;
      beatJudged = false;
      targetId = pickNextTarget();
      updateHud();
    } else {
      registerMiss(`${TARGETS[res.chosenId].short}… 狙いは${TARGETS[targetId].short}！`);
    }
  }

  function mapMotionToCup(sample) {
    // Use lateral flick (screenX) and vertical flick (screenY), with tilt fallback
    const sx = sample.screenX || 0;
    const sy = sample.screenY || 0;
    if (Math.abs(sx) > Math.abs(sy) * 0.9 && Math.abs(sx) > 3.5) {
      return sx > 0 ? 'big' : 'small';
    }
    if (sy > 4.5) return 'base';
    if (sy < -4.5) return 'spike';
    return tiltAim || targetId;
  }

  function handleMotionSample(sample) {
    if (!motionEnabled || !sample) return;
    // Live tilt aim indicator
    const g = sample.gamma || 0;
    const b = sample.beta || 45;
    if (g < -14) tiltAim = 'small';
    else if (g > 14) tiltAim = 'big';
    else if (b > 72) tiltAim = 'base';
    else if (b < 32) tiltAim = 'spike';
    else tiltAim = targetId; // neutral hold assists current beat cleanly!

    if (phase === 'playing' && sample.isShake && !ball.inFlight) {
      const now = performance.now();
      if (now - lastFlickAt < 340) return;
      lastFlickAt = now;
      // Blend intuitive shake feel: strong upward/neutral shake snaps to current target when aiming close!
      const chosen = Math.abs(sample.screenX) < 5.5 && sample.screenY < 4 ? targetId : mapMotionToCup(sample);
      attemptCup(chosen, true);
    }
  }

  function activateMotionSensor(onDone) {
    if (!NYGP.Motion) { motionStatus = 'unsupported'; if (onDone) onDone(); return; }
    NYGP.Motion.requestPermission().then((res) => {
      if (res.ok) {
        motionEnabled = true;
        motionStatus = 'on';
        if (phase === 'playing') {
          NYGP.Motion.start(handleMotionSample, { threshold: 9.2, cooldownMs: 360 });
        }
      } else {
        motionEnabled = false;
        motionStatus = res.reason || 'denied';
      }
      if (onDone) onDone();
    });
  }

  function getMotionBadgeText() {
    if (motionStatus === 'on') return '📱 振って遊ぶ ON';
    if (motionStatus === 'unsupported') return '📱 センサー非対応（タップ/スワイプで！）';
    if (motionStatus === 'denied') return '📱 センサー拒否（再許可可）';
    if (motionStatus === 'insecure') return '📱 HTTPS配信時のみ動作';
    return '📱 振って遊ぶ OFF';
  }

  function update(dt) {
    if (shakeTimer > 0) shakeTimer = Math.max(0, shakeTimer - dt);

    // Knee spring recovery
    const springK = 140;
    const damp = 14;
    const force = -springK * kneeDip - damp * kneeVel;
    kneeVel += force * dt;
    kneeDip += kneeVel * dt;

    // Beat timer (auto-miss if too slow in moshikame or trick mode)
    if (phase === 'playing' && !ball.inFlight && !beatJudged) {
      beatTimer += dt;
      if (beatTimer > beatDuration * 1.48) {
        registerMiss('タイミング遅れ！');
      }
    }

    // Ball parabolic flight
    if (ball.inFlight) {
      ball.flightT += dt / ball.flightDur;
      ball.spin += dt * 16;
      const t = Math.min(1, ball.flightT);
      const easeX = t;
      const baseX = ball.fromX + (ball.toX - ball.fromX) * easeX;
      const baseY = ball.fromY + (ball.toY - ball.fromY) * t;
      const arc = Math.sin(t * Math.PI) * ball.arcHeight;
      ball.x = baseX;
      ball.y = baseY - arc + (ball.missDrop && t > 0.65 ? Math.pow((t - 0.65) / 0.35, 2) * 55 : 0);
      if (ball.flightT >= 1) {
        ball.inFlight = false;
        const p = getTargetPos(ball.pendingResult && ball.pendingResult.hit ? ball.pendingResult.chosenId : ball.cupId, kneeDip);
        ball.x = p.x;
        ball.y = p.y - (ball.cupId === 'spike' ? 6 : 16);
        resolveLanding();
      }
    } else {
      const rest = getTargetPos(ball.cupId, kneeDip);
      ball.x += (rest.x - ball.x) * Math.min(1, dt * 22);
      ball.y += (rest.y - (ball.cupId === 'spike' ? 6 : 16) - ball.y) * Math.min(1, dt * 22);
    }

    // Particles
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 320 * dt;
      if (p.life <= 0) particles.splice(i, 1);
    }

    // Float texts
    for (let i = floats.length - 1; i >= 0; i--) {
      const ft = floats[i];
      ft.life -= dt;
      ft.y -= 32 * dt;
      if (ft.life <= 0) floats.splice(i, 1);
    }
  }

  function drawBackground() {
    // Festive warm sunlit shoji room
    const bg = ctx.createLinearGradient(0, 0, 0, CH);
    bg.addColorStop(0, '#fff7ed');
    bg.addColorStop(0.55, '#fef3c7');
    bg.addColorStop(1, '#fde68a');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, CW, CH);

    // Subtle shoji lattice lines
    ctx.strokeStyle = 'rgba(180, 83, 9, 0.1)';
    ctx.lineWidth = 2;
    for (let x = 60; x < CW; x += 60) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, CH); ctx.stroke();
    }
    for (let y = 72; y < CH; y += 72) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(CW, y); ctx.stroke();
    }

    // Gold rising sun medallion behind kendama
    ctx.fillStyle = 'rgba(220, 38, 38, 0.08)';
    ctx.beginPath(); ctx.arc(BASE_CX, BASE_CY - 20, 128, 0, Math.PI * 2); ctx.fill();
  }

  function drawKendamaBody(pal) {
    const cx = BASE_CX;
    const cy = BASE_CY + kneeDip;

    // Crossbar (sarado) connecting small & big cup
    const gradBar = ctx.createLinearGradient(cx - 90, cy - 30, cx + 90, cy - 30);
    gradBar.addColorStop(0, pal.wood2);
    gradBar.addColorStop(0.5, pal.wood1);
    gradBar.addColorStop(1, pal.wood2);
    ctx.fillStyle = gradBar;
    ctx.strokeStyle = pal.woodStroke;
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.roundRect(cx - 88, cy - 42, 176, 32, 14); ctx.fill(); ctx.stroke();

    // Small cup (left)
    ctx.fillStyle = pal.wood1;
    ctx.beginPath(); ctx.ellipse(cx - 82, cy - 26, 26, 16, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(120, 53, 15, 0.2)';
    ctx.beginPath(); ctx.ellipse(cx - 82, cy - 28, 19, 9, 0, 0, Math.PI * 2); ctx.fill();

    // Big cup (right)
    ctx.fillStyle = pal.wood1;
    ctx.beginPath(); ctx.ellipse(cx + 82, cy - 26, 32, 19, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(120, 53, 15, 0.2)';
    ctx.beginPath(); ctx.ellipse(cx + 82, cy - 28, 24, 11, 0, 0, Math.PI * 2); ctx.fill();

    // Handle (sword / ken)
    const gradKen = ctx.createLinearGradient(cx - 18, cy, cx + 18, cy);
    gradKen.addColorStop(0, pal.wood2);
    gradKen.addColorStop(0.5, pal.wood1);
    gradKen.addColorStop(1, pal.wood2);
    ctx.fillStyle = gradKen;
    ctx.beginPath();
    ctx.moveTo(cx - 16, cy - 44);
    ctx.lineTo(cx + 16, cy - 44);
    ctx.lineTo(cx + 22, cy + 102);
    ctx.lineTo(cx - 22, cy + 102);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Slip stop ridge (suberidome)
    ctx.fillStyle = pal.wood2;
    ctx.beginPath(); ctx.roundRect(cx - 28, cy + 52, 56, 14, 7); ctx.fill(); ctx.stroke();

    // Base cup (chuzara)
    ctx.fillStyle = pal.wood1;
    ctx.beginPath(); ctx.ellipse(cx, cy + 106, 28, 14, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

    // Spike (kensaki)
    ctx.fillStyle = pal.wood1;
    ctx.beginPath();
    ctx.moveTo(cx - 12, cy - 42);
    ctx.lineTo(cx, cy - 116);
    ctx.lineTo(cx + 12, cy - 42);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Metallic tip sheen
    ctx.fillStyle = '#fffdf7';
    ctx.beginPath();
    ctx.moveTo(cx - 4, cy - 88);
    ctx.lineTo(cx, cy - 115);
    ctx.lineTo(cx + 4, cy - 88);
    ctx.closePath();
    ctx.fill();
  }

  function drawTargetRing() {
    if (phase !== 'playing') return;
    const t = TARGETS[targetId];
    const pos = getTargetPos(targetId, kneeDip);
    const p = Math.min(1, beatTimer / Math.max(0.1, beatDuration));
    const outerR = t.r + (1 - p) * 34;

    ctx.save();
    // Glowing cup halo
    ctx.strokeStyle = t.color;
    ctx.lineWidth = 4;
    ctx.globalAlpha = 0.85;
    ctx.beginPath(); ctx.arc(pos.x, pos.y, t.r + 4, 0, Math.PI * 2); ctx.stroke();

    // Shrinking rhythm ring
    ctx.lineWidth = 3.5;
    ctx.globalAlpha = 0.65;
    ctx.strokeStyle = p > 0.68 ? '#fde047' : t.color;
    ctx.beginPath(); ctx.arc(pos.x, pos.y, outerR, 0, Math.PI * 2); ctx.stroke();

    // Label pill next to target
    ctx.globalAlpha = 1;
    const labelY = targetId === 'base' ? pos.y + 42 : pos.y - t.r - 18;
    ctx.font = '900 14px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.strokeStyle = '#fffdf7'; ctx.lineWidth = 4;
    ctx.strokeText(`狙え！${t.short}`, pos.x, labelY);
    ctx.fillStyle = t.color;
    ctx.fillText(`狙え！${t.short}`, pos.x, labelY);

    // Subtle gyro tilt highlight
    if (motionEnabled && tiltAim && tiltAim !== targetId) {
      const gp = getTargetPos(tiltAim, kneeDip);
      ctx.strokeStyle = 'rgba(15, 118, 110, 0.55)';
      ctx.setLineDash([5, 5]);
      ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(gp.x, gp.y, TARGETS[tiltAim].r, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.restore();
  }

  function drawStringAndBall(pal) {
    // Anchor hole on crossbar left-center
    const ax = BASE_CX - 34;
    const ay = BASE_CY + kneeDip - 26;
    const midX = (ax + ball.x) / 2 - 22;
    const midY = Math.max(ay, ball.y) + 52;

    // Braided string (Bezier)
    ctx.save();
    ctx.strokeStyle = selectedSkin === 'obsidian' ? '#eab308' : '#78350f';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.quadraticCurveTo(midX, midY, ball.x, ball.y + 12);
    ctx.stroke();

    // Glossy Ball (Tama)
    ctx.translate(ball.x, ball.y);
    ctx.rotate(ball.spin);
    const r = 24;
    const g = ctx.createRadialGradient(-7, -7, 3, 0, 0, r);
    g.addColorStop(0, pal.hi);
    g.addColorStop(0.5, pal.main);
    g.addColorStop(1, pal.rim);
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = pal.rim;
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // Painted equator band (classic tournament stripe)
    ctx.strokeStyle = 'rgba(255, 253, 247, 0.8)';
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(0, 0, r - 6, 0.25, 1.35); ctx.stroke();

    // Hole (bottom)
    ctx.fillStyle = '#1c1917';
    ctx.beginPath(); ctx.arc(0, r - 5, 5.5, 0, Math.PI * 2); ctx.fill();

    // Specular shine
    ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.beginPath(); ctx.ellipse(-8, -9, 6, 3.5, -0.5, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  function draw() {
    if (!ctx) return;
    const pal = getBallColors();
    ctx.save();
    if (shakeTimer > 0) {
      ctx.translate((Math.random() - 0.5) * 9, (Math.random() - 0.5) * 9);
    }

    drawBackground();
    drawKendamaBody(pal);
    drawTargetRing();
    drawStringAndBall(pal);

    // Particles
    particles.forEach((p) => {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
    });
    ctx.globalAlpha = 1;

    // Floats
    floats.forEach((ft) => {
      ctx.globalAlpha = Math.max(0, ft.life / ft.maxLife);
      ctx.font = ft.big ? '900 21px "Hiragino Mincho ProN", serif' : '900 15px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.strokeStyle = '#fffdf7'; ctx.lineWidth = 4;
      ctx.strokeText(ft.text, ft.x, ft.y);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
    });
    ctx.globalAlpha = 1;

    // Top instruction chip inside canvas
    if (phase === 'playing') {
      ctx.fillStyle = 'rgba(255, 253, 247, 0.88)';
      ctx.beginPath(); ctx.roundRect(14, 12, CW - 28, 30, 15); ctx.fill();
      ctx.fillStyle = '#881337';
      ctx.font = '800 12px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(
        motionEnabled
          ? '📱 スマホを軽く振る（傾けて皿を狙う）またはタップ！'
          : 'スワイプ・下ボタン・矢印キーで狙った皿へ！',
        CW / 2,
        31
      );
    }

    ctx.restore();
  }

  function loop(ts) {
    if (!ctx || phase !== 'playing') return;
    const dt = Math.min(0.05, Math.max(0, (ts - lastTs) / 1000));
    lastTs = ts;
    update(dt);
    draw();
    rafId = requestAnimationFrame(loop);
  }

  function renderReady() {
    const state = NYGP.Store.getState();
    const best = state.highScores.kendama || 0;
    const hasGold = hasSkin('gold_kendama');
    const hasObs = hasSkin('obsidian_kendama');
    if (selectedSkin === 'gold' && !hasGold) selectedSkin = 'normal';
    if (selectedSkin === 'obsidian' && !hasObs) selectedSkin = 'normal';

    const modeBtns = Object.values(MODES).map((m) => `
      <button type="button" class="mode-pill ${m.id === selectedMode ? 'active' : ''}" data-mode="${m.id}">
        <span class="mode-name">${m.label}</span>
        <span class="mode-desc">${m.desc}</span>
      </button>
    `).join('');

    containerEl.innerHTML = `
      <div class="kd-view kd-ready-view" data-scroll-area="true">
        <div class="mochi-ready-card kd-card">
          <p class="hero-kicker">第10弾・グランドフィナーレ！</p>
          <h1 class="mochi-title">けん玉</h1>
          <p class="mochi-lead">
            <strong>大皿・小皿・中皿・とめけん</strong>に玉を決めろ！<br>
            スマホの<strong>ジャイロ／加速度センサー（振る操作）</strong>にも完全対応！
          </p>
          <div class="mochi-best-chip">🏆 ハイスコア：<strong>${best}</strong> 点</div>

          <div class="skin-toggle-bar">
            <button type="button" class="link-btn ${motionEnabled ? 'is-selected' : ''}" id="kd-motion-toggle">
              ${getMotionBadgeText()}
            </button>
          </div>

          ${(hasGold || hasObs) ? `
            <div class="skin-toggle-bar">
              <span>見た目：</span>
              <button type="button" class="link-btn ${selectedSkin === 'normal' ? 'is-selected' : ''}" data-skin="normal">通常</button>
              ${hasGold ? `<button type="button" class="link-btn ${selectedSkin === 'gold' ? 'is-selected' : ''}" data-skin="gold">🌸 黄金桜</button>` : ''}
              ${hasObs ? `<button type="button" class="link-btn ${selectedSkin === 'obsidian' ? 'is-selected' : ''}" data-skin="obsidian">🖤 漆黒</button>` : ''}
            </div>
          ` : ''}

          <div class="mochi-mode-list">${modeBtns}</div>

          <button type="button" class="btn btn-primary mochi-start-btn" id="kd-start-btn">
            🔴 けん玉スタート！
          </button>
          <p class="mochi-key-tip">スワイプ（<code>←</code>小皿 <code>→</code>大皿 <code>↓</code>中皿 <code>↑</code>とめけん）／ボタン／スマホ振り！</p>
        </div>
      </div>
    `;

    containerEl.querySelectorAll('[data-mode]').forEach((b) => {
      b.addEventListener('click', () => { NYGP.Audio.unlock(); NYGP.Audio.tap(); selectedMode = b.dataset.mode; renderReady(); });
    });
    containerEl.querySelectorAll('[data-skin]').forEach((b) => {
      b.addEventListener('click', () => { NYGP.Audio.unlock(); NYGP.Audio.tap(); selectedSkin = b.dataset.skin; renderReady(); });
    });
    const mBtn = containerEl.querySelector('#kd-motion-toggle');
    if (mBtn) {
      mBtn.addEventListener('click', () => {
        NYGP.Audio.unlock(); NYGP.Audio.tap();
        if (motionEnabled) {
          motionEnabled = false;
          motionStatus = 'off';
          if (NYGP.Motion) NYGP.Motion.stop();
          renderReady();
        } else {
          activateMotionSensor(() => renderReady());
        }
      });
    }
    containerEl.querySelector('#kd-start-btn').addEventListener('click', () => {
      NYGP.Audio.unlock();
      startGame();
    });
  }

  function startGame() {
    if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
    if (endTimer) { clearTimeout(endTimer); endTimer = null; }

    phase = 'playing';
    score = 0;
    combo = 0;
    maxCombo = 0;
    spikeCount = 0;
    lives = 3;
    beatStep = 1;
    targetId = 'big';
    beatDuration = MODES[selectedMode].beatMs / 1000;
    beatTimer = 0;
    beatJudged = false;
    kneeDip = 0;
    kneeVel = 0;
    shakeTimer = 0;
    particles = [];
    floats = [];
    ball.cupId = 'base';
    ball.inFlight = false;
    ball.pendingResult = null;
    ball.missDrop = false;
    const initPos = getTargetPos('base', 0);
    ball.x = initPos.x;
    ball.y = initPos.y - 16;

    if (motionEnabled && NYGP.Motion) {
      NYGP.Motion.start(handleMotionSample, { threshold: 9.2, cooldownMs: 360 });
    }
    NYGP.Audio.playBgm('kendama');

    containerEl.innerHTML = `
      <div class="kd-view kd-play-view">
        <div class="kd-hud">
          <div class="hud-item"><span>スコア</span><strong id="kd-score">0</strong></div>
          <div class="hud-item"><span>連続</span><strong id="kd-combo">0</strong></div>
          <div class="hud-item"><span>次</span><strong id="kd-target">大皿</strong></div>
          <div class="hud-item"><span id="kd-lives">🔴🔴🔴</span></div>
        </div>

        <div class="kd-canvas-wrap" id="kd-swipe-area">
          <canvas id="kendama-canvas" aria-label="けん玉ゲーム画面"></canvas>
        </div>

        <div class="kd-controls">
          ${TARGET_ORDER.map((id) => {
            const t = TARGETS[id];
            return `<button type="button" class="kd-cup-btn" data-cup="${id}" style="--cup-color:${t.color}" data-allow-rapid-tap="true">
              <span class="cup-key">${t.key}</span>
              <strong>${t.short}</strong>
            </button>`;
          }).join('')}
          <button type="button" class="link-btn kd-gyro-btn ${motionEnabled ? 'is-selected' : ''}" id="kd-play-gyro" title="スマホ振り操作 ON/OFF">
            ${motionEnabled ? '📱ON' : '📱振'}
          </button>
        </div>
      </div>
    `;

    ui = {
      score: containerEl.querySelector('#kd-score'),
      combo: containerEl.querySelector('#kd-combo'),
      target: containerEl.querySelector('#kd-target'),
      lives: containerEl.querySelector('#kd-lives')
    };

    setupCanvas();
    updateHud();

    containerEl.querySelectorAll('.kd-cup-btn').forEach((btn) => {
      btn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        attemptCup(btn.dataset.cup, false);
      });
    });

    const playGyro = containerEl.querySelector('#kd-play-gyro');
    playGyro.addEventListener('click', () => {
      NYGP.Audio.unlock(); NYGP.Audio.tap();
      if (motionEnabled) {
        motionEnabled = false;
        motionStatus = 'off';
        if (NYGP.Motion) NYGP.Motion.stop();
        playGyro.classList.remove('is-selected');
        playGyro.textContent = '📱振';
      } else {
        activateMotionSensor(() => {
          playGyro.classList.toggle('is-selected', motionEnabled);
          playGyro.textContent = motionEnabled ? '📱ON' : '📱振';
          if (motionStatus === 'unsupported') NYGP.Modal.toast('この端末はセンサー非対応です（タップ・スワイプで遊べます）');
          else if (motionStatus === 'insecure') NYGP.Modal.toast('センサーは HTTPS または localhost で動作します');
          else if (motionStatus === 'denied') NYGP.Modal.toast('モーション許可がオフです');
          else if (motionEnabled) NYGP.Modal.toast('📱 スマホを振って玉を弾こう！傾きで皿を選択！');
        });
      }
    });

    const swipeArea = containerEl.querySelector('#kd-swipe-area');
    swipeArea.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      swipeStart = { x: e.clientX, y: e.clientY };
    });
    swipeArea.addEventListener('pointerup', (e) => {
      if (!swipeStart) return;
      const dx = e.clientX - swipeStart.x;
      const dy = e.clientY - swipeStart.y;
      swipeStart = null;
      const dist = Math.hypot(dx, dy);
      if (dist < 22) {
        attemptCup(targetId, false); // Quick tap assists current target!
      } else if (Math.abs(dx) > Math.abs(dy)) {
        attemptCup(dx > 0 ? 'big' : 'small', false);
      } else {
        attemptCup(dy < 0 ? 'spike' : 'base', false);
      }
    });
    swipeArea.addEventListener('pointercancel', () => { swipeStart = null; });

    lastTs = performance.now();
    draw();
    rafId = requestAnimationFrame(loop);
  }

  function showResult() {
    if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
    const isNew = NYGP.Store.setHighScore('kendama', score);
    NYGP.Store.incrementPlayCount('kendama');

    const coins = 12 + Math.floor(score / 22) + (spikeCount * 3);
    NYGP.Store.addCoins(coins);

    const newly = [];
    if (score >= 400 && NYGP.Store.unlockSkin('gold_kendama')) newly.push('gold_kendama');
    if ((maxCombo >= 10 || spikeCount >= 3) && NYGP.Store.unlockSkin('obsidian_kendama')) newly.push('obsidian_kendama');

    NYGP.Audio.playBgm(score >= 250 ? 'result' : 'gameover', { forceRestart: true });
    if (newly.length > 0) setTimeout(() => NYGP.Audio.skinUnlock(), 550);

    const rank = score >= 800 ? 'けん玉の神さま' : (score >= 500 ? '初段の達人' : (score >= 250 ? 'もしかめ名人' : 'けん玉見習い'));
    const unlockHtml = newly.length > 0
      ? `<div class="unlock-banner">🎁 新スキン解放！${newly.map((id) => { const s = NYGP.CONFIG.skins.find((x) => x.id === id); return s ? `<strong>${s.emoji} ${s.name}</strong>` : id; }).join('・')}</div>`
      : '';

    containerEl.innerHTML = `
      <div class="kd-view kd-ready-view" data-scroll-area="true">
        <div class="mochi-result-card kd-card">
          <div class="result-reason-badge ${score >= 250 ? 'badge-clear' : 'badge-out'}">
            ${isNew ? '🎉 NEW RECORD!! ' : ''}称号：${rank}
          </div>
          <div class="result-title-emoji">🔴</div>
          <div class="result-big-score">${score} <span>点</span></div>
          ${unlockHtml}
          <div class="result-stats-grid">
            <div class="res-stat"><span>最大連続</span><strong>${maxCombo} 回</strong></div>
            <div class="res-stat"><span>とめけん</span><strong>${spikeCount} 回</strong></div>
            <div class="res-stat"><span>モード</span><strong>${MODES[selectedMode].label}</strong></div>
            <div class="res-stat"><span>獲得コイン</span><strong class="coin-gain">+${coins} 🪙</strong></div>
          </div>
          <div class="result-actions">
            <button type="button" class="btn btn-primary" id="kd-retry">🔄 もう一回！</button>
            <button type="button" class="btn btn-secondary" id="kd-mode">⚙️ モード変更</button>
            <button type="button" class="btn btn-outline" id="kd-portal">← ポータルへ戻る</button>
          </div>
        </div>
      </div>
    `;
    containerEl.querySelector('#kd-retry').addEventListener('click', () => { NYGP.Audio.unlock(); startGame(); });
    containerEl.querySelector('#kd-mode').addEventListener('click', () => { NYGP.Audio.unlock(); NYGP.Audio.tap(); phase = 'ready'; NYGP.Audio.playBgm('kendama'); renderReady(); });
    containerEl.querySelector('#kd-portal').addEventListener('click', () => { NYGP.Audio.unlock(); NYGP.Audio.tap(); if (callbacksRef && callbacksRef.onBack) callbacksRef.onBack(); });
  }

  function onKeyDown(e) {
    if (e.repeat) return;
    const modal = document.getElementById('nygp-modal-backdrop');
    if (modal && !modal.classList.contains('hidden')) return;

    if (phase === 'playing') {
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') { e.preventDefault(); attemptCup('small', false); }
      else if (e.code === 'ArrowRight' || e.code === 'KeyD') { e.preventDefault(); attemptCup('big', false); }
      else if (e.code === 'ArrowDown' || e.code === 'KeyS') { e.preventDefault(); attemptCup('base', false); }
      else if (e.code === 'ArrowUp' || e.code === 'KeyW') { e.preventDefault(); attemptCup('spike', false); }
      else if (e.code === 'Space') { e.preventDefault(); attemptCup(targetId, false); }
    } else if ((phase === 'ready' || phase === 'result') && (e.code === 'Space' || e.code === 'Enter')) {
      e.preventDefault();
      NYGP.Audio.unlock();
      startGame();
    }
  }

  function mount(container, callbacks) {
    containerEl = container;
    callbacksRef = callbacks || {};
    phase = 'ready';
    keyDownHandler = onKeyDown;
    document.addEventListener('keydown', keyDownHandler);
    renderReady();
  }

  function unmount() {
    if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
    if (endTimer) { clearTimeout(endTimer); endTimer = null; }
    if (NYGP.Motion) NYGP.Motion.stop();
    if (keyDownHandler) { document.removeEventListener('keydown', keyDownHandler); keyDownHandler = null; }
    phase = 'ready';
    containerEl = null;
    callbacksRef = null;
    canvas = null;
    ctx = null;
    ui = {};
  }

  return { mount, unmount };
})();
