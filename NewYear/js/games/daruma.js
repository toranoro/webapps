/* New Year Game Pack - Game #4: だるま落とし (Daruma Otoshi Timing & Physics)
 * Pure HTML5 Canvas 2D + lightweight rigid-body collapse physics + hit-stop!
 * Honors unlocked Omikuji skin: red_white_daruma (紅白だるま)
 */
'use strict';

window.NYGP = window.NYGP || {};
NYGP.Games = NYGP.Games || {};

NYGP.Games.daruma = (function () {
  const CW = 360;
  const CH = 420;
  const FLOOR_Y = 382;
  const BLOCK_W = 104;
  const BLOCK_H = 34;
  const HEAD_H = 66;
  const TOWER_X = CW / 2;

  const BLOCK_PALETTE = [
    { fill: '#2563eb', dark: '#1e3a8a', stripe: '#fde047', label: '藍' },
    { fill: '#16a34a', dark: '#14532d', stripe: '#fef08a', label: '松' },
    { fill: '#d97706', dark: '#92400e', stripe: '#fff7ed', label: '山吹' },
    { fill: '#9333ea', dark: '#581c87', stripe: '#fbcfe8', label: '藤' },
    { fill: '#e11d48', dark: '#881337', stripe: '#fde047', label: '梅' },
    { fill: '#0891b2', dark: '#164e63', stripe: '#fef9c3', label: '空' }
  ];

  const MODES = {
    easy5: {
      id: 'easy5',
      label: '定番 5段',
      desc: '5段＋だるま / ゆったりテンポ',
      targetBlocks: 5,
      endless: false,
      baseSpeed: 0.72,
      maxSpeed: 1.25,
      greenHalf: 0.24,
      goldHalf: 0.085,
      feintFrom: 99,
      lives: 3,
      mult: 1.0
    },
    std8: {
      id: 'std8',
      label: '挑戦 8段',
      desc: '8段＋だるま / 終盤フェイントあり！',
      targetBlocks: 8,
      endless: false,
      baseSpeed: 0.88,
      maxSpeed: 1.65,
      greenHalf: 0.20,
      goldHalf: 0.072,
      feintFrom: 4,
      lives: 3,
      mult: 1.25
    },
    endless: {
      id: 'endless',
      label: '無限タワー',
      desc: '終わりなき連撃！金ブロック2倍得点',
      targetBlocks: 999,
      endless: true,
      baseSpeed: 0.85,
      maxSpeed: 2.15,
      greenHalf: 0.19,
      goldHalf: 0.068,
      feintFrom: 4,
      lives: 3,
      mult: 1.3
    }
  };

  const TITLES = [
    { min: 1500, name: '伝説の木槌マスター', emoji: '👑' },
    { min: 900, name: 'スコーンの神技師', emoji: '🔥' },
    { min: 550, name: 'だるま落とし名人', emoji: '🏅' },
    { min: 300, name: 'お正月の達人', emoji: '🎉' },
    { min: 100, name: '町のうでまえ', emoji: '🪵' },
    { min: 0, name: '見習いだるま師', emoji: '😊' }
  ];

  let containerEl = null;
  let callbacksRef = null;
  let canvas = null;
  let ctx = null;
  let rafId = null;
  let keyHandler = null;
  let endTimer = null;

  let phase = 'ready'; // ready | playing | collapsing | clearing | result
  let selectedModeId = 'std8';
  let useRedWhiteSkin = false;

  // Game state
  let blocks = []; // active stack [0 = bottom, ... top]
  let flyingBlocks = []; // launched / tumbling physics bodies
  let particles = [];
  let floatTexts = [];
  let darumaHead = null; // { y, vy, x, vx, rot, vrot, expr, exprTimer }

  let score = 0;
  let clearedCount = 0;
  let combo = 0;
  let maxCombo = 0;
  let perfects = 0;
  let lives = 3;
  let maxLives = 3;

  // Timing marker state (-1..1, target = 0)
  let markerPos = -0.8;
  let markerDir = 1;
  let feintTimer = 0;
  let feintActive = false;
  let feintFactor = 1.0;

  // Juice timers
  let hitStopTimer = 0;
  let shakeTimer = 0;
  let shakePower = 0;
  let malletAnim = 0; // 0 = rest, >0 swinging
  let malletCooldown = 0;
  let stackOffsetY = 0; // smooth drop offset
  let stackVelY = 0;
  let stackTilt = 0;
  let stackTiltVel = 0;
  let lastTs = 0;
  let resultInfo = null;

  let ui = {};

  function getMode() {
    return MODES[selectedModeId] || MODES.std8;
  }

  function hasRedWhiteUnlocked() {
    const st = NYGP.Store.getState();
    return Boolean(st.skins && st.skins.unlocked && st.skins.unlocked.includes('red_white_daruma'));
  }

  function getTitle(val) {
    return TITLES.find((t) => val >= t.min) || TITLES[TITLES.length - 1];
  }

  function makeBlock(index, isGold) {
    const pal = BLOCK_PALETTE[index % BLOCK_PALETTE.length];
    return {
      index,
      fill: isGold ? '#f59e0b' : pal.fill,
      dark: isGold ? '#92400e' : pal.dark,
      stripe: isGold ? '#fef08a' : pal.stripe,
      isGold: Boolean(isGold)
    };
  }

  function initStack() {
    const m = getMode();
    blocks = [];
    flyingBlocks = [];
    particles = [];
    floatTexts = [];
    const count = m.endless ? 7 : m.targetBlocks;
    for (let i = 0; i < count; i++) {
      const isGold = m.endless && i > 0 && i % 5 === 4;
      blocks.push(makeBlock(i, isGold));
    }
    darumaHead = {
      x: TOWER_X,
      y: FLOOR_Y - blocks.length * BLOCK_H,
      vx: 0,
      vy: 0,
      rot: 0,
      vrot: 0,
      expr: 'focus', // focus | happy | worry | dizzy
      exprTimer: 0
    };
    stackOffsetY = 0;
    stackVelY = 0;
    stackTilt = 0;
    stackTiltVel = 0;
    markerPos = -0.85;
    markerDir = 1;
    feintActive = false;
    feintFactor = 1.0;
    feintTimer = 1.0 + Math.random() * 1.2;
    malletAnim = 0;
    malletCooldown = 0;
    hitStopTimer = 0;
    shakeTimer = 0;
  }

  function spawnParticles(x, y, color, count, speed) {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = (0.35 + Math.random() * 0.9) * (speed || 150);
      particles.push({
        x, y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 40,
        r: 2.5 + Math.random() * 4.5,
        color,
        life: 0.35 + Math.random() * 0.35,
        maxLife: 0.7
      });
    }
  }

  function spawnFloat(x, y, text, color, big) {
    floatTexts.push({
      x, y, text, color,
      big: Boolean(big),
      life: 0.85,
      maxLife: 0.85
    });
  }

  function setupCanvas() {
    canvas = containerEl.querySelector('#daruma-canvas');
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = CW * dpr;
    canvas.height = CH * dpr;
    ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  // ---------- Physics & Drawing ----------
  function getCurrentSpeed() {
    const m = getMode();
    if (m.endless) {
      return Math.min(m.maxSpeed, m.baseSpeed + clearedCount * 0.055);
    }
    const p = Math.min(1, clearedCount / Math.max(1, m.targetBlocks - 1));
    return m.baseSpeed + (m.maxSpeed - m.baseSpeed) * p;
  }

  function triggerCollapse() {
    if (phase === 'collapsing' || phase === 'result') return;
    phase = 'collapsing';
    NYGP.Audio.darumaCrash();
    shakeTimer = 0.45;
    shakePower = 11;

    // Convert every remaining block into tumbling rigid bodies
    blocks.forEach((b, i) => {
      const dir = (i % 2 === 0 ? 1 : -1) * (0.6 + Math.random() * 0.8);
      flyingBlocks.push({
        x: TOWER_X,
        y: FLOOR_Y - i * BLOCK_H - BLOCK_H / 2 + stackOffsetY,
        vx: dir * (75 + Math.random() * 110),
        vy: -80 - Math.random() * 110 - i * 16,
        rot: (Math.random() - 0.5) * 0.2,
        vrot: dir * (3.5 + Math.random() * 4.5),
        fill: b.fill,
        dark: b.dark,
        stripe: b.stripe,
        isGold: b.isGold,
        bounce: 0.42
      });
    });
    blocks = [];

    // Launch Daruma head with comic tumble
    darumaHead.y = FLOOR_Y - (flyingBlocks.length) * BLOCK_H + stackOffsetY;
    darumaHead.vx = (Math.random() < 0.5 ? -1 : 1) * 70;
    darumaHead.vy = -170;
    darumaHead.vrot = (Math.random() < 0.5 ? -1 : 1) * 5.2;
    darumaHead.expr = 'dizzy';
    spawnParticles(TOWER_X, FLOOR_Y - 80, '#fde68a', 22, 190);
    spawnFloat(TOWER_X, FLOOR_Y - 170, 'ガシャーン！！', '#dc2626', true);

    endTimer = setTimeout(() => {
      finishGame('crash');
    }, 1250);
  }

  function handleStrike() {
    if (phase !== 'playing' || malletCooldown > 0 || blocks.length === 0) return;

    const m = getMode();
    const absErr = Math.abs(markerPos);
    malletAnim = 1.0;
    malletCooldown = 0.26;
    NYGP.Audio.darumaSwing();

    if (absErr <= m.greenHalf) {
      const isPerfect = absErr <= m.goldHalf;
      const bottom = blocks.shift();
      clearedCount += 1;
      combo += 1;
      if (combo > maxCombo) maxCombo = combo;
      if (isPerfect) perfects += 1;

      const base = isPerfect ? 200 : 100;
      const goldBonus = bottom.isGold ? 2 : 1;
      const comboBonus = Math.min(100, (combo - 1) * 15);
      const gained = Math.round((base + comboBonus) * goldBonus * m.mult);
      score += gained;

      // Launch hit block smoothly spinning off to the right!
      flyingBlocks.push({
        x: TOWER_X,
        y: FLOOR_Y - BLOCK_H / 2,
        vx: isPerfect ? 540 : 410,
        vy: isPerfect ? -65 : -95,
        rot: 0,
        vrot: isPerfect ? 14 : 9,
        fill: bottom.fill,
        dark: bottom.dark,
        stripe: bottom.stripe,
        isGold: bottom.isGold,
        bounce: 0.3
      });

      // Spawn next block on top in Endless mode
      if (m.endless) {
        const nextIdx = clearedCount + blocks.length;
        const nextIsGold = nextIdx > 0 && nextIdx % 5 === 4;
        blocks.push(makeBlock(nextIdx, nextIsGold));
      }

      // Drop stack smoothly from +BLOCK_H height above rest
      stackOffsetY = -BLOCK_H;
      stackVelY = 60;
      stackTiltVel = isPerfect ? (Math.random() - 0.5) * 0.4 : (Math.random() - 0.5) * 1.6;

      if (isPerfect) {
        hitStopTimer = 0.052;
        shakeTimer = 0.14;
        shakePower = 6;
        darumaHead.expr = 'happy';
        darumaHead.exprTimer = 0.55;
        spawnParticles(TOWER_X + 26, FLOOR_Y - BLOCK_H / 2, '#fde047', 16, 200);
        spawnFloat(TOWER_X, FLOOR_Y - 120, `神撃！ +${gained}`, '#b45309', true);
      } else {
        shakeTimer = 0.09;
        shakePower = 3.5;
        darumaHead.expr = 'focus';
        spawnParticles(TOWER_X + 24, FLOOR_Y - BLOCK_H / 2, bottom.stripe, 10, 140);
        spawnFloat(TOWER_X, FLOOR_Y - 110, `スコーン！ +${gained}`, '#15803d', false);
      }
      NYGP.Audio.darumaSkoon(isPerfect);
      updateHud();

      // Check stage clear for fixed-height modes
      if (!m.endless && blocks.length === 0) {
        phase = 'clearing';
        darumaHead.expr = 'happy';
        darumaHead.vy = -120;
        spawnParticles(TOWER_X, FLOOR_Y - 50, '#fde047', 28, 220);
        spawnFloat(TOWER_X, FLOOR_Y - 150, 'お見事クリア！', '#b45309', true);
        NYGP.Audio.darumaClear();
        endTimer = setTimeout(() => {
          finishGame('clear');
        }, 1150);
      }
    } else {
      // Missed the zone!
      lives -= 1;
      combo = 0;
      updateHud();
      if (lives <= 0) {
        triggerCollapse();
      } else {
        NYGP.Audio.darumaWobble();
        shakeTimer = 0.25;
        shakePower = 7;
        stackTiltVel = (markerPos > 0 ? 1 : -1) * 3.8;
        darumaHead.expr = 'worry';
        darumaHead.exprTimer = 0.7;
        spawnFloat(TOWER_X, FLOOR_Y - 140, 'おっと！グラッ！', '#dc2626', false);
      }
    }
  }

  function update(dt) {
    if (hitStopTimer > 0) {
      hitStopTimer -= dt;
      return;
    }

    if (shakeTimer > 0) shakeTimer = Math.max(0, shakeTimer - dt);
    if (malletAnim > 0) malletAnim = Math.max(0, malletAnim - dt * 5.2);
    if (malletCooldown > 0) malletCooldown = Math.max(0, malletCooldown - dt);

    // Update marker during active play
    if (phase === 'playing') {
      const m = getMode();
      let speed = getCurrentSpeed();

      if (clearedCount >= m.feintFrom) {
        feintTimer -= dt;
        if (feintTimer <= 0) {
          if (!feintActive) {
            feintActive = true;
            feintFactor = Math.random() < 0.5 ? 0.35 : 1.75;
            feintTimer = 0.45 + Math.random() * 0.35;
          } else {
            feintActive = false;
            feintFactor = 1.0;
            feintTimer = 1.2 + Math.random() * 1.4;
          }
        }
      } else {
        feintActive = false;
        feintFactor = 1.0;
      }

      markerPos += markerDir * speed * feintFactor * dt * 1.65;
      if (markerPos >= 1) {
        markerPos = 1;
        markerDir = -1;
      } else if (markerPos <= -1) {
        markerPos = -1;
        markerDir = 1;
      }
    }

    // Stack vertical drop physics
    if (stackOffsetY < 0 || Math.abs(stackVelY) > 1) {
      stackVelY += 1250 * dt;
      stackOffsetY += stackVelY * dt;
      if (stackOffsetY >= 0) {
        stackOffsetY = 0;
        if (stackVelY > 140) NYGP.Audio.darumaLand();
        stackVelY = -stackVelY * 0.16;
        if (Math.abs(stackVelY) < 20) stackVelY = 0;
      }
    }

    // Spring tilt damping
    const springK = 90;
    const damping = 8.5;
    stackTiltVel += (-springK * stackTilt - damping * stackTiltVel) * dt;
    stackTilt += stackTiltVel * dt;

    // Daruma head expression timer & clearing bounce
    if (darumaHead) {
      if (darumaHead.exprTimer > 0) {
        darumaHead.exprTimer -= dt;
        if (darumaHead.exprTimer <= 0 && phase === 'playing') {
          darumaHead.expr = 'focus';
        }
      }
      if (phase === 'collapsing') {
        darumaHead.vy += 680 * dt;
        darumaHead.x += darumaHead.vx * dt;
        darumaHead.y += darumaHead.vy * dt;
        darumaHead.rot += darumaHead.vrot * dt;
        if (darumaHead.y > FLOOR_Y - 6) {
          darumaHead.y = FLOOR_Y - 6;
          darumaHead.vy = -darumaHead.vy * 0.36;
          darumaHead.vx *= 0.72;
          darumaHead.vrot *= 0.68;
          if (Math.abs(darumaHead.vy) < 25) darumaHead.vy = 0;
        }
      } else if (phase === 'clearing') {
        darumaHead.vy += 760 * dt;
        darumaHead.y += darumaHead.vy * dt;
        if (darumaHead.y > FLOOR_Y) {
          darumaHead.y = FLOOR_Y;
          darumaHead.vy = -Math.abs(darumaHead.vy) * 0.38;
          if (Math.abs(darumaHead.vy) < 30) darumaHead.vy = 0;
        }
      } else {
        darumaHead.y = FLOOR_Y - blocks.length * BLOCK_H + stackOffsetY;
      }
    }

    // Update flying/collapsed blocks
    for (let i = flyingBlocks.length - 1; i >= 0; i--) {
      const fb = flyingBlocks[i];
      fb.vy += 760 * dt;
      fb.x += fb.vx * dt;
      fb.y += fb.vy * dt;
      fb.rot += fb.vrot * dt;
      if (fb.y > FLOOR_Y - BLOCK_H / 2 && phase === 'collapsing') {
        fb.y = FLOOR_Y - BLOCK_H / 2;
        fb.vy = -fb.vy * fb.bounce;
        fb.vx *= 0.75;
        fb.vrot *= 0.7;
      }
      if (fb.x > CW + 160 || fb.x < -160 || fb.y > CH + 120) {
        flyingBlocks.splice(i, 1);
      }
    }

    // Update particles
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life -= dt;
      p.vy += 420 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.life <= 0) particles.splice(i, 1);
    }

    // Update floating text
    for (let i = floatTexts.length - 1; i >= 0; i--) {
      const ft = floatTexts[i];
      ft.life -= dt;
      ft.y -= 36 * dt;
      if (ft.life <= 0) floatTexts.splice(i, 1);
    }
  }

  function drawRoundedRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function drawBlock(b, cx, cy, rot) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rot);

    // Body
    drawRoundedRect(-BLOCK_W / 2, -BLOCK_H / 2, BLOCK_W, BLOCK_H, 5);
    const grad = ctx.createLinearGradient(-BLOCK_W / 2, 0, BLOCK_W / 2, 0);
    grad.addColorStop(0, b.dark);
    grad.addColorStop(0.28, b.fill);
    grad.addColorStop(0.7, b.fill);
    grad.addColorStop(1, b.dark);
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = b.isGold ? '#fef08a' : '#3d1c0c';
    ctx.stroke();

    // Decorative waist stripe
    ctx.fillStyle = b.stripe;
    ctx.globalAlpha = 0.85;
    ctx.fillRect(-BLOCK_W / 2 + 4, -3, BLOCK_W - 8, 6);
    ctx.globalAlpha = 1;

    if (b.isGold) {
      ctx.fillStyle = '#78350f';
      ctx.font = 'bold 14px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('★×2', 0, 1);
    }
    ctx.restore();
  }

  function drawDarumaHead(x, bottomY, rot, expr) {
    ctx.save();
    ctx.translate(x, bottomY - HEAD_H / 2);
    ctx.rotate(rot);

    const isRW = useRedWhiteSkin;
    const bodyOuter = isRW ? '#fffdf7' : '#dc2626';
    const bodyDark = isRW ? '#e5d5ba' : '#991b1b';
    const faceFill = isRW ? '#dc2626' : '#fff7e6';
    const trim = '#f59e0b';

    // Rounded Daruma body
    ctx.beginPath();
    ctx.ellipse(0, 2, 42, HEAD_H / 2 + 1, 0, 0, Math.PI * 2);
    const g = ctx.createRadialGradient(-12, -14, 6, 0, 4, 46);
    g.addColorStop(0, isRW ? '#ffffff' : '#ef4444');
    g.addColorStop(0.7, bodyOuter);
    g.addColorStop(1, bodyDark);
    ctx.fillStyle = g;
    ctx.fill();
    ctx.lineWidth = 2.8;
    ctx.strokeStyle = isRW ? '#b91c1c' : '#7f1d1d';
    ctx.stroke();

    // Inner face oval
    ctx.beginPath();
    ctx.ellipse(0, -4, 30, 22, 0, 0, Math.PI * 2);
    ctx.fillStyle = faceFill;
    ctx.fill();
    ctx.lineWidth = 2.2;
    ctx.strokeStyle = trim;
    ctx.stroke();

    // Bold eyebrows
    ctx.strokeStyle = isRW ? '#fef08a' : '#1c1917';
    ctx.lineWidth = 3.5;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-18, -14); ctx.quadraticCurveTo(-10, -21, -4, -15); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(4, -15); ctx.quadraticCurveTo(10, -21, 18, -14); ctx.stroke();

    // Eyes by expression
    const eyeInk = isRW ? '#fffdf7' : '#1c1917';
    if (expr === 'dizzy') {
      ctx.strokeStyle = eyeInk; ctx.lineWidth = 2.5;
      [-10, 10].forEach((ex) => {
        ctx.beginPath(); ctx.moveTo(ex - 4, -8); ctx.lineTo(ex + 4, 0); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(ex + 4, -8); ctx.lineTo(ex - 4, 0); ctx.stroke();
      });
    } else if (expr === 'happy') {
      ctx.strokeStyle = eyeInk; ctx.lineWidth = 3;
      [-10, 10].forEach((ex) => {
        ctx.beginPath(); ctx.arc(ex, -4, 5, Math.PI, 0, false); ctx.stroke();
      });
    } else if (expr === 'worry') {
      ctx.fillStyle = eyeInk;
      [-10, 10].forEach((ex) => {
        ctx.beginPath(); ctx.arc(ex, -4, 4.5, 0, Math.PI * 2); ctx.fill();
      });
      // Sweat drop
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath(); ctx.ellipse(26, -12, 3, 5, 0.2, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.fillStyle = eyeInk;
      [-10, 10].forEach((ex) => {
        ctx.beginPath(); ctx.arc(ex, -4, 5.2, 0, Math.PI * 2); ctx.fill();
      });
    }

    // Mouth / Whiskers
    ctx.strokeStyle = isRW ? '#fde047' : '#1c1917';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    if (expr === 'happy') {
      ctx.arc(0, 6, 7, 0, Math.PI, false);
    } else if (expr === 'worry') {
      ctx.arc(0, 10, 6, Math.PI, 0, false);
    } else {
      ctx.moveTo(-8, 7); ctx.quadraticCurveTo(0, 11, 8, 7);
    }
    ctx.stroke();

    // Belly emblem 福
    ctx.fillStyle = isRW ? '#b91c1c' : '#fde047';
    ctx.font = 'bold 14px "Yu Mincho", serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('福', 0, 24);
    ctx.restore();
  }

  function drawMallet() {
    const restX = TOWER_X - BLOCK_W / 2 - 38;
    const targetY = FLOOR_Y - BLOCK_H / 2;
    const swing = Math.sin(malletAnim * Math.PI); // 0 -> 1 -> 0
    const offsetX = swing * 48;
    const rot = -0.35 + swing * 0.45;

    ctx.save();
    ctx.translate(restX + offsetX, targetY);
    ctx.rotate(rot);

    // Handle
    drawRoundedRect(-54, -4, 48, 8, 4);
    ctx.fillStyle = '#c28e54';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#5c3415';
    ctx.stroke();

    // Hammer head
    drawRoundedRect(-12, -18, 28, 36, 6);
    ctx.fillStyle = '#e5bc82';
    ctx.fill();
    ctx.strokeStyle = '#5c3415';
    ctx.lineWidth = 2.2;
    ctx.stroke();

    // Red festive band
    ctx.fillStyle = '#b91c1c';
    ctx.fillRect(-10, -4, 24, 8);
    ctx.restore();
  }

  function drawGauge() {
    const m = getMode();
    const gx = 32;
    const gw = CW - 64;
    const gy = FLOOR_Y + 14;
    const gh = 18;
    const center = gx + gw / 2;

    // Bar background
    drawRoundedRect(gx, gy, gw, gh, 9);
    ctx.fillStyle = '#2d1c12';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = feintActive ? '#f97316' : '#d97706';
    ctx.stroke();

    // Green hit zone
    const greenW = gw * m.greenHalf;
    drawRoundedRect(center - greenW, gy + 2, greenW * 2, gh - 4, 7);
    ctx.fillStyle = '#22c55e';
    ctx.fill();

    // Gold perfect zone
    const goldW = gw * m.goldHalf;
    drawRoundedRect(center - goldW, gy + 2, goldW * 2, gh - 4, 5);
    ctx.fillStyle = '#fde047';
    ctx.fill();

    // Center tick
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(center, gy - 3); ctx.lineTo(center, gy + gh + 3); ctx.stroke();

    // Moving Marker
    const mx = center + markerPos * (gw / 2 - 6);
    ctx.save();
    ctx.translate(mx, gy + gh / 2);
    ctx.fillStyle = '#dc2626';
    ctx.strokeStyle = '#fffdf7';
    ctx.lineWidth = 2.5;
    drawRoundedRect(-7, -13, 14, 26, 5);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    if (feintActive && phase === 'playing') {
      ctx.fillStyle = '#c2410c';
      ctx.font = 'bold 12px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('⚡ フェイント変化！', center, gy - 8);
    }
  }

  function draw() {
    if (!ctx) return;
    ctx.save();

    // Background (warm dojo/tatami alcove)
    const bg = ctx.createLinearGradient(0, 0, 0, CH);
    bg.addColorStop(0, '#fffaf0');
    bg.addColorStop(0.75, '#f7ebd2');
    bg.addColorStop(1, '#e8d2ae');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, CW, CH);

    // Subtle rising sun rays
    ctx.save();
    ctx.translate(TOWER_X, FLOOR_Y - 120);
    ctx.fillStyle = 'rgba(217, 119, 6, 0.06)';
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a - 0.14) * 320, Math.sin(a - 0.14) * 320);
      ctx.lineTo(Math.cos(a + 0.14) * 320, Math.sin(a + 0.14) * 320);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // Apply micro screen shake
    if (shakeTimer > 0) {
      const sx = (Math.random() - 0.5) * shakePower * 2;
      const sy = (Math.random() - 0.5) * shakePower * 2;
      ctx.translate(sx, sy);
    }

    // Wooden floor pedestal
    ctx.fillStyle = '#7c431f';
    ctx.fillRect(0, FLOOR_Y, CW, CH - FLOOR_Y);
    ctx.fillStyle = '#b46935';
    ctx.fillRect(0, FLOOR_Y, CW, 6);
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.beginPath();
    ctx.ellipse(TOWER_X, FLOOR_Y + 3, 72, 7, 0, 0, Math.PI * 2);
    ctx.fill();

    // Active tower with tilt pivot at bottom
    if (blocks.length > 0) {
      ctx.save();
      ctx.translate(TOWER_X, FLOOR_Y);
      ctx.rotate(stackTilt * 0.08);
      for (let i = 0; i < blocks.length; i++) {
        const cy = -i * BLOCK_H - BLOCK_H / 2 + stackOffsetY;
        drawBlock(blocks[i], 0, cy, 0);
      }
      if (darumaHead && phase !== 'collapsing') {
        drawDarumaHead(0, -blocks.length * BLOCK_H + stackOffsetY, 0, darumaHead.expr);
      }
      ctx.restore();
    } else if (darumaHead && phase !== 'collapsing') {
      drawDarumaHead(darumaHead.x, darumaHead.y, darumaHead.rot, darumaHead.expr);
    }

    // Flying / Collapsed blocks
    flyingBlocks.forEach((fb) => drawBlock(fb, fb.x, fb.y, fb.rot));

    // Collapsed Daruma head
    if (darumaHead && phase === 'collapsing') {
      drawDarumaHead(darumaHead.x, darumaHead.y, darumaHead.rot, darumaHead.expr);
    }

    // Mallet
    if (phase === 'playing' || phase === 'clearing') {
      drawMallet();
    }

    // Timing gauge
    drawGauge();

    // Particles
    particles.forEach((p) => {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.globalAlpha = 1;

    // Floating score texts
    floatTexts.forEach((ft) => {
      ctx.globalAlpha = Math.max(0, ft.life / ft.maxLife);
      ctx.font = ft.big ? '900 24px "Hiragino Mincho ProN", serif' : '900 18px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.lineWidth = 5;
      ctx.strokeStyle = '#fffdf7';
      ctx.strokeText(ft.text, ft.x, ft.y);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
    });
    ctx.globalAlpha = 1;

    ctx.restore();
  }

  function loop(ts) {
    if (!ctx || phase === 'result' || phase === 'ready') return;
    const dt = Math.min(0.05, Math.max(0, (ts - lastTs) / 1000));
    lastTs = ts;
    update(dt);
    draw();
    rafId = requestAnimationFrame(loop);
  }

  function updateHud() {
    if (!ui.score) return;
    const m = getMode();
    ui.score.textContent = String(score);
    ui.combo.textContent = String(combo);
    ui.remain.textContent = m.endless ? `${clearedCount} 段` : `あと ${blocks.length} 段`;
    ui.lives.textContent = '❤️'.repeat(Math.max(0, lives)) + '🤍'.repeat(Math.max(0, maxLives - lives));
  }

  function renderReady() {
    const state = NYGP.Store.getState();
    const best = state.highScores.daruma || 0;
    const rwUnlocked = hasRedWhiteUnlocked();
    if (!rwUnlocked) useRedWhiteSkin = false;

    const modeBtns = Object.values(MODES).map((m) => `
      <button type="button" class="mode-pill ${m.id === selectedModeId ? 'active' : ''}" data-mode="${m.id}">
        <span class="mode-name">${m.label}</span>
        <span class="mode-desc">${m.desc}</span>
      </button>
    `).join('');

    containerEl.innerHTML = `
      <div class="daruma-view daruma-ready-view" data-scroll-area="true">
        <div class="mochi-ready-card daruma-card">
          <p class="hero-kicker">タイミング・精密アクション</p>
          <h1 class="mochi-title">だるま落とし！</h1>
          <p class="mochi-lead">
            赤いマーカーが<strong>緑／金ゾーン</strong>に来た瞬間にタップ（または <code>Space</code>）！<br>
            下の段だけを<strong>「スコーン！」</strong>と気持ちよく吹き飛ばそう！
          </p>
          <div class="mochi-best-chip">🏆 ハイスコア：<strong>${best}</strong> 点</div>

          ${rwUnlocked ? `
            <div class="skin-toggle-bar">
              <span>🎎 だるま見た目：</span>
              <button type="button" class="link-btn ${!useRedWhiteSkin ? 'is-selected' : ''}" data-skin="normal">通常（赤）</button>
              <button type="button" class="link-btn ${useRedWhiteSkin ? 'is-selected' : ''}" data-skin="rw">紅白だるま✨</button>
            </div>
          ` : ''}

          <div class="mochi-mode-list">${modeBtns}</div>

          <button type="button" class="btn btn-primary mochi-start-btn" id="daruma-start-btn">
            🪵 だるま落としスタート！
          </button>
        </div>
      </div>
    `;

    containerEl.querySelectorAll('[data-mode]').forEach((b) => {
      b.addEventListener('click', () => {
        NYGP.Audio.unlock(); NYGP.Audio.tap();
        selectedModeId = b.dataset.mode;
        renderReady();
      });
    });

    containerEl.querySelectorAll('[data-skin]').forEach((b) => {
      b.addEventListener('click', () => {
        NYGP.Audio.unlock(); NYGP.Audio.tap();
        useRedWhiteSkin = b.dataset.skin === 'rw';
        renderReady();
      });
    });

    containerEl.querySelector('#daruma-start-btn').addEventListener('click', () => {
      NYGP.Audio.unlock();
      startGame();
    });
  }

  function startGame() {
    if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
    if (endTimer) { clearTimeout(endTimer); endTimer = null; }

    const m = getMode();
    phase = 'playing';
    score = 0;
    clearedCount = 0;
    combo = 0;
    maxCombo = 0;
    perfects = 0;
    maxLives = m.lives;
    lives = m.lives;
    resultInfo = null;

    initStack();
    NYGP.Audio.playBgm('daruma');

    containerEl.innerHTML = `
      <div class="daruma-view daruma-play-view">
        <div class="mochi-hud daruma-hud">
          <div class="mochi-hud-stat">
            <span class="hud-lbl">スコア</span>
            <strong class="hud-val" id="daruma-score">0</strong>
          </div>
          <div class="mochi-hud-stat">
            <span class="hud-lbl">進捗</span>
            <strong class="hud-val" id="daruma-remain"></strong>
          </div>
          <div class="mochi-hud-stat">
            <span class="hud-lbl">コンボ</span>
            <strong class="hud-val hud-combo" id="daruma-combo">0</strong>
          </div>
          <div class="mochi-hud-lives" id="daruma-lives"></div>
        </div>

        <div class="daruma-canvas-wrap" id="daruma-canvas-wrap">
          <canvas id="daruma-canvas" aria-label="だるま落としゲーム画面"></canvas>
        </div>

        <div class="daruma-btn-wrap">
          <button
            type="button"
            class="btn btn-primary daruma-strike-btn"
            id="daruma-strike-btn"
            data-allow-rapid-tap="true"
          >
            🔨 スコーンと打つ！（Space / タップ）
          </button>
        </div>
      </div>
    `;

    ui = {
      score: containerEl.querySelector('#daruma-score'),
      remain: containerEl.querySelector('#daruma-remain'),
      combo: containerEl.querySelector('#daruma-combo'),
      lives: containerEl.querySelector('#daruma-lives'),
      strikeBtn: containerEl.querySelector('#daruma-strike-btn'),
      canvasWrap: containerEl.querySelector('#daruma-canvas-wrap')
    };

    setupCanvas();
    updateHud();

    const trigger = (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      e.preventDefault();
      NYGP.Audio.unlock();
      handleStrike();
    };
    ui.strikeBtn.addEventListener('pointerdown', trigger);
    ui.canvasWrap.addEventListener('pointerdown', trigger);

    lastTs = performance.now();
    draw();
    rafId = requestAnimationFrame(loop);
  }

  function finishGame(reason) {
    if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
    if (endTimer) { clearTimeout(endTimer); endTimer = null; }
    phase = 'result';

    const m = getMode();
    const isClear = reason === 'clear';
    const isNewRecord = NYGP.Store.setHighScore('daruma', score);
    NYGP.Store.incrementPlayCount('daruma');

    const rewardCoins = Math.max(6, Math.min(100, Math.floor(score / 22) + (isClear ? 18 : 4)));
    NYGP.Store.addCoins(rewardCoins);

    const newly = [];
    if (score >= 800 && NYGP.Store.unlockSkin('gold_kizuchi')) newly.push('gold_kizuchi');
    if (isClear && m.id === 'std8' && NYGP.Store.unlockSkin('gold_daruma')) newly.push('gold_daruma');

    NYGP.Audio.playBgm(isClear ? 'result' : 'gameover', { forceRestart: true });
    if (newly.length > 0) {
      setTimeout(() => NYGP.Audio.skinUnlock(), 550);
    }

    const title = getTitle(score);
    const state = NYGP.Store.getState();
    resultInfo = { reason, title, rewardCoins, isNewRecord, newly };

    const unlockHtml = newly.length > 0
      ? `
        <div class="unlock-banner">
          🎁 新しいスキン解放！
          ${newly.map((id) => {
            const s = NYGP.CONFIG.skins.find((x) => x.id === id);
            return s ? `<strong>${s.emoji} ${s.name}</strong>` : id;
          }).join('・')}
        </div>
      `
      : '';

    containerEl.innerHTML = `
      <div class="daruma-view daruma-ready-view" data-scroll-area="true">
        <div class="mochi-result-card daruma-card">
          <div class="result-reason-badge ${isClear ? 'badge-clear' : 'badge-out'}">
            ${isClear ? `🎉 ${m.label} クリア！！` : '💥 ガシャーン！崩れてしまった…'}
          </div>
          <div class="result-title-emoji" aria-hidden="true">${title.emoji}</div>
          <div class="result-rank-label">称号：<strong>${title.name}</strong></div>
          <div class="result-score-box">
            <span class="result-score-num">${score}</span>
            <span class="result-score-unit">点</span>
            ${isNewRecord ? '<span class="new-record-pill">NEW RECORD!</span>' : ''}
          </div>
          ${unlockHtml}
          <div class="result-stats-grid">
            <div class="res-stat"><span>モード</span><strong>${m.label}</strong></div>
            <div class="res-stat"><span>落とした段</span><strong>${clearedCount} 段</strong></div>
            <div class="res-stat"><span>神撃（金）</span><strong>${perfects} 回</strong></div>
            <div class="res-stat"><span>最大コンボ</span><strong>${maxCombo}</strong></div>
            <div class="res-stat"><span>ベスト</span><strong>${state.highScores.daruma || score}</strong></div>
            <div class="res-stat"><span>獲得コイン</span><strong class="coin-gain">+${rewardCoins} 🪙</strong></div>
          </div>
          <div class="result-actions">
            <button type="button" class="btn btn-primary" id="daruma-retry-btn">🔄 もう一回！</button>
            <button type="button" class="btn btn-secondary" id="daruma-mode-btn">⚙️ モード変更</button>
            <button type="button" class="btn btn-outline" id="daruma-portal-btn">← ポータルへ戻る</button>
          </div>
        </div>
      </div>
    `;

    containerEl.querySelector('#daruma-retry-btn').addEventListener('click', () => {
      NYGP.Audio.unlock();
      startGame();
    });
    containerEl.querySelector('#daruma-mode-btn').addEventListener('click', () => {
      NYGP.Audio.unlock(); NYGP.Audio.tap();
      phase = 'ready';
      NYGP.Audio.playBgm('daruma');
      renderReady();
    });
    containerEl.querySelector('#daruma-portal-btn').addEventListener('click', () => {
      NYGP.Audio.unlock(); NYGP.Audio.tap();
      if (callbacksRef && callbacksRef.onBack) callbacksRef.onBack();
    });
  }

  function onKeyDown(e) {
    if (e.repeat) return;
    if (e.code === 'Space' || e.code === 'Enter') {
      const modal = document.getElementById('nygp-modal-backdrop');
      if (modal && !modal.classList.contains('hidden')) return;
      e.preventDefault();
      NYGP.Audio.unlock();
      if (phase === 'playing') handleStrike();
      else if (phase === 'ready' || phase === 'result') startGame();
    }
  }

  function mount(container, callbacks) {
    containerEl = container;
    callbacksRef = callbacks || {};
    phase = 'ready';
    keyHandler = onKeyDown;
    document.addEventListener('keydown', keyHandler);
    renderReady();
  }

  function unmount() {
    if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
    if (endTimer) { clearTimeout(endTimer); endTimer = null; }
    if (keyHandler) {
      document.removeEventListener('keydown', keyHandler);
      keyHandler = null;
    }
    phase = 'ready';
    containerEl = null;
    callbacksRef = null;
    canvas = null;
    ctx = null;
    ui = {};
  }

  return { mount, unmount };
})();
