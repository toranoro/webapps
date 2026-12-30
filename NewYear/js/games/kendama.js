/* New Year Game Pack - Game #10: けん玉 (Real 360° Gravity & Flip Physics)
 * Authentic mechanics:
 *   - Long braided string (~1.5x ken height) + oversized deformed ball (R=40) + compact side cups.
 *   - Real gravity drop: ANY caught cup/spike holds the ball ONLY while facing UP against gravity!
 *     Flip the phone (or rotate the ken) upside-down -> ball IMMEDIATELY falls off past the spike!
 *   - 3-step challenge per round (3 misses max):
 *       STEP 1: 中皿 (flip 180° so bottom cup faces UP -> toss & stop!)
 *       STEP 2: サイド皿 (tilt ~90° so 大皿 or 小皿 faces UP -> toss & stop!)
 *       STEP 3: けん先 (upright 0° so spike faces UP -> straight toss & stop!)
 *   - Controls:
 *       * Mobile Gyro ON: The PHONE itself is the handle! Real room gravity pulls the ball!
 *         Flip phone upside-down -> ball drops past けん先 toward the floor!
 *       * PC / Touch: Drag upward & stop/release to toss (Plan A), plus ↺ / 🔄180° / ↻ buttons
 *         (or Q / E / F / Left / Right / Mouse wheel) to rotate the ken 360°.
 */
'use strict';

window.NYGP = window.NYGP || {};
NYGP.Games = NYGP.Games || {};

NYGP.Games.kendama = (function () {
  const CW = 380;
  const CH = 520;

  const KEN_HEIGHT = 124;     // spike (-66) to base (+58)
  const STRING_LEN = 186;     // 1.5 x KEN_HEIGHT
  const BALL_R = 40;          // oversized deformed ball (diameter 80px)
  const GRAVITY = 960;

  const REST_KEN_X = CW / 2;
  const REST_KEN_Y = CH / 2;  // Centered so ball has full room above spike AND below base!

  // Each cup defines its local position and outward opening normal (nx, ny).
  // Ball can be caught/held ONLY when rotated world normal points UP (opposite gravity)!
  const CUPS = {
    base: {
      id: 'base', label: '中皿（底の皿）', short: '中皿',
      dx: 0, dy: 58, nx: 0, ny: 1,
      rx: 22, ry: 11, catchR: 58, color: '#15803d',
      holdDot: 0.24, catchDot: 0.28,
      hintNeedFlip: 'まず 180° ひっくり返して 中皿を上に！',
      hintReady: '中皿が上向き！しゃくり上げてピタッ！'
    },
    big: {
      id: 'big', label: '大皿（右の皿）', short: '大皿',
      dx: 48, dy: -18, nx: 0.92, ny: -0.38,
      rx: 22, ry: 13, catchR: 58, color: '#d97706',
      holdDot: 0.22, catchDot: 0.24,
      hintNeedFlip: '左へ傾けて 大皿（右）を上に！',
      hintReady: '大皿が上向き！クィッとしゃくって乗せろ！'
    },
    small: {
      id: 'small', label: '小皿（左の皿）', short: '小皿',
      dx: -46, dy: -18, nx: -0.92, ny: -0.38,
      rx: 19, ry: 12, catchR: 54, color: '#0284c7',
      holdDot: 0.22, catchDot: 0.24,
      hintNeedFlip: '右へ傾けて 小皿（左）を上に！',
      hintReady: '小皿が上向き！クィッとしゃくって乗せろ！'
    },
    spike: {
      id: 'spike', label: 'けん先（とめけん）', short: 'けん先',
      dx: 0, dy: -66, nx: 0, ny: -1,
      rx: 12, ry: 12, catchR: 48, color: '#be123c',
      holdDot: 0.08, catchDot: 0.36,
      hintNeedFlip: 'けん先を上に戻して狙おう！',
      hintReady: '真っ直ぐ浮かせてプスッと刺せ！'
    }
  };

  let containerEl = null;
  let callbacksRef = null;
  let canvas = null;
  let ctx = null;
  let rafId = null;
  let endTimer = null;
  let keyDownHandler = null;
  let wheelHandler = null;

  let selectedSkin = 'normal'; // normal | gold | obsidian
  let motionEnabled = false;
  let motionStatus = 'off';
  let motionInvert = false;

  let phase = 'ready'; // ready | playing | result
  let score = 0;
  let round = 1;
  let stepIndex = 0; // 0: base, 1: side (big/small), 2: spike
  let lives = 3;
  let totalCatches = 0;
  let spikeCount = 0;
  let lastTs = 0;
  let shakeTimer = 0;
  let tossAttemptActive = false;
  let tossMinHeightProj = 9999;
  let lastLaunchSpeed = 0;
  let releaseGrace = 0;

  // World gravity unit vector (screen-space!)
  // PC mode: always (0, +1) downward on screen.
  // Mobile Gyro mode: follows real Earth gravity from phone sensor!
  let gravX = 0;
  let gravY = 1;

  // Ken (handle) state
  const ken = {
    x: REST_KEN_X,
    y: REST_KEN_Y,
    vx: 0,
    vy: 0,
    angle: 0,
    targetAngle: 0,
    flipOffset: 0,
    anchorLocalX: -18,
    anchorLocalY: -18
  };

  // Ball state (real gravity + rope constraint)
  const ball = {
    x: REST_KEN_X,
    y: REST_KEN_Y + STRING_LEN,
    vx: 0,
    vy: 0,
    angle: 0,
    angVel: 0,
    caughtOn: null
  };

  // Drag / Swing state (Plan A)
  const drag = {
    active: false,
    pointerId: null,
    lastX: 0,
    lastY: 0,
    lastT: 0,
    targetX: REST_KEN_X,
    targetY: REST_KEN_Y,
    peakUpSpeed: 0,
    flickCooldown: 0
  };

  let lastGyroTossAt = 0;
  let particles = [];
  let floats = [];
  let ui = {};

  function hasSkin(id) {
    const st = NYGP.Store.getState();
    return Boolean(st.skins && st.skins.unlocked && st.skins.unlocked.includes(id));
  }

  function getPalette() {
    if (selectedSkin === 'gold') {
      return { main: '#f59e0b', hi: '#fef9c3', rim: '#92400e', wood1: '#fef3c7', wood2: '#d97706', woodStroke: '#78350f', str: '#92400e' };
    }
    if (selectedSkin === 'obsidian') {
      return { main: '#1e293b', hi: '#94a3b8', rim: '#fbbf24', wood1: '#475569', wood2: '#0f172a', woodStroke: '#eab308', str: '#eab308' };
    }
    return { main: '#be123c', hi: '#fda4af', rim: '#4c0519', wood1: '#fde68a', wood2: '#b45309', woodStroke: '#78350f', str: '#78350f' };
  }

  function getCurrentTargetId() {
    if (stepIndex === 0) return 'base';
    if (stepIndex === 1) return (round % 2 === 1) ? 'big' : 'small';
    return 'spike';
  }

  function normAngle(a) {
    let r = a;
    while (r > Math.PI) r -= Math.PI * 2;
    while (r < -Math.PI) r += Math.PI * 2;
    return r;
  }

  function localToWorld(lx, ly) {
    const c = Math.cos(ken.angle);
    const s = Math.sin(ken.angle);
    return {
      x: ken.x + lx * c - ly * s,
      y: ken.y + lx * s + ly * c
    };
  }

  function localDirToWorld(nx, ny) {
    const c = Math.cos(ken.angle);
    const s = Math.sin(ken.angle);
    return {
      x: nx * c - ny * s,
      y: nx * s + ny * c
    };
  }

  function getCupWorld(cupId) {
    const cup = CUPS[cupId];
    const pos = localToWorld(cup.dx, cup.dy);
    const n = localDirToWorld(cup.nx, cup.ny);
    return { x: pos.x, y: pos.y, nx: n.x, ny: n.y };
  }

  // How strongly a cup faces UP against current world gravity (-grav).
  // +1 = perfectly facing ceiling, 0 = sideways, -1 = facing floor!
  function cupUpDot(cupId) {
    const cw = getCupWorld(cupId);
    return -(cw.nx * gravX + cw.ny * gravY);
  }

  function getAnchorWorld() {
    return localToWorld(ken.anchorLocalX, ken.anchorLocalY);
  }

  function resetBallDangling(push) {
    ball.caughtOn = null;
    const anc = getAnchorWorld();
    const px = -gravY;
    const py = gravX;
    const side = (typeof push === 'number' ? push : 26);
    ball.x = anc.x + gravX * (STRING_LEN - 4) + px * side;
    ball.y = anc.y + gravY * (STRING_LEN - 4) + py * side;
    ball.vx = -px * side * 2.2;
    ball.vy = -py * side * 2.2;
    ball.angVel = (Math.random() - 0.5) * 1.4;
    tossAttemptActive = false;
    tossMinHeightProj = 9999;
  }

  function spawnParticles(x, y, count, color) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 70 + Math.random() * 210;
      particles.push({
        x, y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        r: 3.5 + Math.random() * 4.5,
        color: color || (Math.random() < 0.5 ? '#fde047' : '#fb7185'),
        life: 0.45 + Math.random() * 0.35,
        maxLife: 0.8
      });
    }
  }

  function spawnFloat(x, y, text, color, big) {
    floats.push({ x, y, text, color, big: Boolean(big), life: 1.05, maxLife: 1.05 });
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
    const tid = getCurrentTargetId();
    ui.score.textContent = String(score);
    ui.round.textContent = `${round}周目`;
    ui.target.textContent = `${stepIndex + 1}/3 ${CUPS[tid].short}`;
    ui.target.style.color = CUPS[tid].color;
    ui.lives.textContent = '🔴'.repeat(Math.max(0, lives)) + '⚪'.repeat(Math.max(0, 3 - lives));
  }

  // Launch the ball OPPOSITE to current gravity (toward ceiling!)
  function launchBall(upStrength, sideImpulse, customLabel) {
    if (phase !== 'playing') return;
    const tid = getCurrentTargetId();
    const cup = CUPS[tid];
    const upX = -gravX;
    const upY = -gravY;
    const sideX = -gravY;
    const sideY = gravX;

    if (ball.caughtOn) {
      ball.caughtOn = null;
      releaseGrace = 0.22;
    }

    const cw = getCupWorld(tid);
    const minSweet = tid === 'spike' ? 620 : (tid === 'base' ? 560 : 590);
    const impulse = Math.max(380, Math.min(980, upStrength));
    lastLaunchSpeed = impulse;

    // Lateral offset to target cup along axis perpendicular to gravity
    const relX = cw.x - ball.x;
    const relY = cw.y - ball.y;
    const latDiff = relX * sideX + relY * sideY;
    const sweet = Math.abs(impulse - minSweet) < 220;
    const assistLat = (cupUpDot(tid) > cup.catchDot && sweet) ? latDiff * 1.7 : latDiff * 0.65;
    const latVel = (sideImpulse || 0) * 0.28 + assistLat;

    ball.vx = upX * impulse + sideX * latVel;
    ball.vy = upY * impulse + sideY * latVel;
    ball.angVel = (Math.random() - 0.5) * 4.5 + (sideImpulse || 0) * 0.008;
    tossAttemptActive = true;
    // Track minimum projection along gravity (lower projection = higher toward ceiling!)
    tossMinHeightProj = ball.x * gravX + ball.y * gravY;
    NYGP.Audio.kendamaToss();

    const label = customLabel || (impulse > 840 ? '強すぎっ！' : (impulse < 440 ? 'ふわっ…' : 'グイッ！'));
    const col = impulse > 840 ? '#b91c1c' : (impulse < 440 ? '#64748b' : cup.color);
    spawnFloat(ken.x + upX * 82, ken.y + upY * 82, label, col, false);
  }

  function registerMiss(reason) {
    lives = Math.max(0, lives - 1);
    shakeTimer = 0.22;
    NYGP.Audio.kendamaMiss();
    spawnFloat(CW / 2, REST_KEN_Y - 120, reason || 'コトン…おしい！', '#b91c1c', true);
    updateHud();
    if (lives <= 0) {
      phase = 'result';
      if (NYGP.Motion) NYGP.Motion.stop();
      endTimer = setTimeout(showResult, 850);
    } else {
      resetBallDangling((Math.random() < 0.5 ? 1 : -1) * 32);
    }
  }

  function registerSuccess(tid) {
    const cup = CUPS[tid];
    ball.caughtOn = tid;
    ball.vx = 0;
    ball.vy = 0;
    ball.angVel = 0;
    tossAttemptActive = false;
    tossMinHeightProj = 9999;
    totalCatches += 1;

    const basePts = tid === 'spike' ? 180 : (tid === 'base' ? 80 : 110);
    const pts = basePts + (round - 1) * 35;
    score += pts;

    const cw = getCupWorld(tid);
    if (tid === 'spike') {
      spikeCount += 1;
      NYGP.Audio.kendamaSpike();
      spawnParticles(cw.x, cw.y, 28, '#fde047');
      spawnFloat(cw.x, cw.y - 44, `とめけん成功！！ +${pts}`, '#be123c', true);
    } else {
      NYGP.Audio.kendamaCup(totalCatches);
      spawnParticles(cw.x, cw.y, 14, cup.color);
      spawnFloat(cw.x, cw.y - 44, `${cup.short} 成功！ +${pts}`, cup.color, true);
    }

    if (stepIndex < 2) {
      stepIndex += 1;
    } else {
      round += 1;
      stepIndex = 0;
      NYGP.Audio.kendamaCombo(round);
      spawnFloat(CW / 2, 118, `🎉 ${round - 1}周クリア！`, '#b45309', true);
    }
    updateHud();
  }

  function dropBallFromCup(reason) {
    if (!ball.caughtOn) return;
    const cw = getCupWorld(ball.caughtOn);
    ball.caughtOn = null;
    releaseGrace = 0.25;
    // Slight nudge along gravity & cup outward normal so it falls cleanly off!
    ball.vx = ken.vx * 0.4 + cw.nx * 45 + gravX * 60;
    ball.vy = ken.vy * 0.4 + cw.ny * 45 + gravY * 60;
    ball.angVel = (Math.random() - 0.5) * 4;
    if (reason) spawnFloat(cw.x, cw.y, reason, '#64748b', false);
  }

  function handleMotionSample(sample) {
    if (!motionEnabled || !sample || phase !== 'playing') return;

    // 1. REAL ROOM GRAVITY VECTOR on mobile (unified downward direction toward floor!)
    // Upright portrait -> (0, +1) down. Flipped upside-down -> (0, -1) toward spike!
    let gxNew = typeof sample.gravDirX === 'number' ? sample.gravDirX : 0;
    let gyNew = typeof sample.gravDirY === 'number' ? sample.gravDirY : 1;
    if (motionInvert) {
      gxNew = -gxNew;
      gyNew = -gyNew;
    }
    const blend = 0.35;
    const bx = gravX * (1 - blend) + gxNew * blend;
    const by = gravY * (1 - blend) + gyNew * blend;
    const bm = Math.hypot(bx, by) || 1;
    gravX = bx / bm;
    gravY = by / bm;

    // 2. Gentle shake/tilt also nudges the swinging ball
    if (!ball.caughtOn && !tossAttemptActive) {
      ball.vx += (sample.screenX || 0) * 14;
      ball.vy += (sample.screenY || 0) * 14;
    }

    // 3. Upward flick OR "fishing-rod wrist flick (しゃくり)" -> toss ball upward!
    const now = performance.now();
    const upAcc = -(sample.screenX * gravX + sample.screenY * gravY);
    const wristFlick = sample.wristFlickMag || 0;
    const zSnap = Math.abs(sample.az || 0);
    const isRodFlick = wristFlick > 135 || zSnap > 7.8;

    if (now - lastGyroTossAt > 420 && (upAcc > 5.0 || isRodFlick || (sample.isShake && sample.mag >= 9.6))) {
      lastGyroTossAt = now;
      const powerFromRod = wristFlick > 135 ? (510 + Math.min(260, (wristFlick - 135) * 0.9)) : 0;
      const powerFromAcc = 460 + Math.min(460, sample.mag * 26);
      const upSpeed = Math.max(powerFromRod, powerFromAcc);
      const sideAcc = sample.screenX * (-gravY) + sample.screenY * gravX;
      launchBall(upSpeed, sideAcc * 18, isRodFlick ? 'しゃくりっ！' : undefined);
    }
  }

  function activateMotionSensor(onDone) {
    if (!NYGP.Motion) { motionStatus = 'unsupported'; if (onDone) onDone(); return; }
    NYGP.Motion.requestPermission().then((res) => {
      if (res.ok) {
        motionEnabled = true;
        motionStatus = 'on';
        ken.targetAngle = ken.flipOffset;
        if (phase === 'playing') {
          NYGP.Motion.start(handleMotionSample, { threshold: 9.8, cooldownMs: 420 });
        }
      } else {
        motionEnabled = false;
        motionStatus = res.reason || 'denied';
        gravX = 0;
        gravY = 1;
      }
      if (onDone) onDone();
    });
  }

  function getMotionBadgeText() {
    if (motionStatus === 'on') return '📱 スマホ振り・重力連動 ON';
    if (motionStatus === 'unsupported') return '📱 センサー非対応（PC回転・スイングで！）';
    if (motionStatus === 'denied') return '📱 センサー拒否（再許可可）';
    if (motionStatus === 'insecure') return '📱 HTTPS配信時のみ動作';
    return '📱 スマホ振りセンサー OFF';
  }

  function rotateKenBy(deltaRad) {
    ken.targetAngle += deltaRad;
  }

  function flipKen180() {
    const cur = Math.round(ken.targetAngle / Math.PI) * Math.PI;
    ken.targetAngle = normAngle(cur + Math.PI);
    NYGP.Audio.tap();
  }

  function update(dt) {
    if (shakeTimer > 0) shakeTimer = Math.max(0, shakeTimer - dt);
    if (drag.flickCooldown > 0) drag.flickCooldown = Math.max(0, drag.flickCooldown - dt);
    if (releaseGrace > 0) releaseGrace = Math.max(0, releaseGrace - dt);

    // Smoothly track ken position
    const prevX = ken.x;
    const prevY = ken.y;
    const goalX = drag.active ? drag.targetX : REST_KEN_X;
    const goalY = drag.active ? drag.targetY : REST_KEN_Y;
    const kFollow = drag.active ? 22 : 9;
    ken.x += (goalX - ken.x) * Math.min(1, dt * kFollow);
    ken.y += (goalY - ken.y) * Math.min(1, dt * kFollow);
    ken.vx = (ken.x - prevX) / Math.max(0.001, dt);
    ken.vy = (ken.y - prevY) / Math.max(0.001, dt);

    // Smoothly track full 360° target angle (shortest arc!)
    const aDiff = normAngle(ken.targetAngle - ken.angle);
    ken.angle += aDiff * Math.min(1, dt * 12);

    const tid = getCurrentTargetId();
    const cup = CUPS[tid];
    const anc = getAnchorWorld();

    if (ball.caughtOn) {
      // REAL GRAVITY CHECK: If you tilt or flip the cup/spike upside-down, the ball FALLS OFF!
      const holdUp = cupUpDot(ball.caughtOn);
      const heldCup = CUPS[ball.caughtOn];
      if (holdUp < heldCup.holdDot) {
        dropBallFromCup('ストン！');
      } else {
        const cw = getCupWorld(ball.caughtOn);
        const offset = ball.caughtOn === 'spike' ? (BALL_R - 14) : (BALL_R - 8);
        ball.x = cw.x + cw.nx * offset;
        ball.y = cw.y + cw.ny * offset;
        ball.vx = ken.vx;
        ball.vy = ken.vy;
        ball.angVel = 0;
        // Align ball hole roughly toward cup normal
        const holeTarget = Math.atan2(-cw.ny, -cw.nx) - Math.PI / 2;
        ball.angle += normAngle(holeTarget - ball.angle) * Math.min(1, dt * 10);
      }
    }

    if (!ball.caughtOn) {
      // Real gravity along (gravX, gravY)!
      ball.vx += gravX * GRAVITY * dt;
      ball.vy += gravY * GRAVITY * dt;
      ball.vx += (drag.active ? -ken.vx * 0.16 : 0) * dt;
      ball.vy += (drag.active ? -ken.vy * 0.16 : 0) * dt;
      ball.vx *= Math.pow(0.86, dt);
      ball.vy *= Math.pow(0.86, dt);
      ball.x += ball.vx * dt;
      ball.y += ball.vy * dt;
      ball.angle += ball.angVel * dt;

      // Track peak altitude (lowest projection along gravity)
      const ballGravProj = ball.x * gravX + ball.y * gravY;
      if (tossAttemptActive && ballGravProj < tossMinHeightProj) {
        tossMinHeightProj = ballGravProj;
      }

      // Rope tether constraint (pendulum swing in ANY gravity direction!)
      const rx = ball.x - anc.x;
      const ry = ball.y - anc.y;
      const dist = Math.hypot(rx, ry) || 1;
      if (dist > STRING_LEN) {
        const nx = rx / dist;
        const ny = ry / dist;
        ball.x = anc.x + nx * STRING_LEN;
        ball.y = anc.y + ny * STRING_LEN;
        const vn = ball.vx * nx + ball.vy * ny;
        if (vn > 0) {
          ball.vx -= vn * nx * 1.06;
          ball.vy -= vn * ny * 1.06;
          ball.angVel += (nx * ball.vy - ny * ball.vx) * 0.00045;
        }
      }

      // NO wall/ceiling/floor bounce clamps!
      // Let the ball pass smoothly off the canvas edge with 100% momentum preserved
      // so rotating & stopping the phone feels completely natural and unbounded.
      // Only the physical braided string (STRING_LEN) limits how far it travels!

      // Lively idle sway when hanging quietly
      const gravDist = Math.abs((ball.x - anc.x) * (-gravY) + (ball.y - anc.y) * gravX);
      if (!tossAttemptActive && Math.hypot(ball.vx, ball.vy) < 35 && dist > STRING_LEN - 22 && gravDist < 18) {
        const side = Math.random() < 0.5 ? 1 : -1;
        ball.vx += (-gravY) * side * 38 * dt;
        ball.vy += gravX * side * 38 * dt;
      }

      // Catch check! Cup MUST face UP against gravity & ball must be falling onto it!
      if (tossAttemptActive && releaseGrace <= 0) {
        const cw = getCupWorld(tid);
        const cupProj = cw.x * gravX + cw.y * gravY;
        const fallSpeed = ball.vx * gravX + ball.vy * gravY;
        const facingUp = cupUpDot(tid) >= cup.catchDot;

        const targetOffset = tid === 'spike' ? (BALL_R - 14) : (BALL_R - 8);
        const tx = cw.x + cw.nx * targetOffset;
        const ty = cw.y + cw.ny * targetOffset;
        const dCatch = Math.hypot(ball.x - tx, ball.y - ty);

        if (facingUp && fallSpeed > -35 && dCatch <= cup.catchR && tossMinHeightProj < cupProj - 22) {
          registerSuccess(tid);
        } else if (ballGravProj > cupProj + 115) {
          if (tossMinHeightProj < cupProj + 12) {
            const msg = !facingUp
              ? `${cup.short}が上を向いてない！`
              : (tossMinHeightProj > cupProj - 18
                ? '届かず…もうひと押し！'
                : (lastLaunchSpeed > 820 ? '強すぎてオーバー！' : '惜しい！ズレた〜'));
            registerMiss(msg);
          } else {
            tossAttemptActive = false;
            tossMinHeightProj = 9999;
          }
        }
      }
    }

    // Particles & floating texts
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx += gravX * 320 * dt;
      p.vy += gravY * 320 * dt;
      if (p.life <= 0) particles.splice(i, 1);
    }
    for (let i = floats.length - 1; i >= 0; i--) {
      const ft = floats[i];
      ft.life -= dt;
      ft.y -= 24 * dt;
      if (ft.life <= 0) floats.splice(i, 1);
    }
  }

  function drawBackground() {
    const bg = ctx.createLinearGradient(0, 0, 0, CH);
    bg.addColorStop(0, '#fff7ed');
    bg.addColorStop(0.55, '#fef3c7');
    bg.addColorStop(1, '#fed7aa');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, CW, CH);

    ctx.strokeStyle = 'rgba(180, 83, 9, 0.08)';
    ctx.lineWidth = 2;
    for (let x = 64; x < CW; x += 64) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, CH); ctx.stroke();
    }
    for (let y = 74; y < CH; y += 74) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(CW, y); ctx.stroke();
    }

    // Faint rising sun circle behind center
    ctx.fillStyle = 'rgba(190, 18, 60, 0.07)';
    ctx.beginPath(); ctx.arc(CW / 2, REST_KEN_Y, 130, 0, Math.PI * 2); ctx.fill();

    // Subtle gravity direction arrow when phone gyro is ON (shows where "floor" is!)
    if (motionEnabled) {
      ctx.save();
      ctx.translate(42, 76);
      const ga = Math.atan2(gravY, gravX);
      ctx.rotate(ga);
      ctx.fillStyle = 'rgba(15, 118, 110, 0.78)';
      ctx.beginPath();
      ctx.moveTo(14, 0); ctx.lineTo(-8, -7); ctx.lineTo(-4, 0); ctx.lineTo(-8, 7);
      ctx.closePath(); ctx.fill();
      ctx.restore();
      ctx.fillStyle = '#0f766e';
      ctx.font = 'bold 10px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('下方向', 42, 102);
    }
  }

  function drawString(pal) {
    const anc = getAnchorWorld();
    const dx = ball.x - anc.x;
    const dy = ball.y - anc.y;
    const dist = Math.hypot(dx, dy);
    const slack = Math.max(0, STRING_LEN - dist);
    const midX = (anc.x + ball.x) / 2 + gravX * slack * 0.42 - 6;
    const midY = (anc.y + ball.y) / 2 + gravY * slack * 0.42;

    ctx.save();
    ctx.strokeStyle = pal.str;
    ctx.lineWidth = 3.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(anc.x, anc.y);
    ctx.quadraticCurveTo(midX, midY, ball.x, ball.y);
    ctx.stroke();
    ctx.restore();
  }

  function drawKen(pal) {
    ctx.save();
    ctx.translate(ken.x, ken.y);
    ctx.rotate(ken.angle);

    // Compact crossbar (sarado)
    const gradBar = ctx.createLinearGradient(-48, -18, 48, -18);
    gradBar.addColorStop(0, pal.wood2);
    gradBar.addColorStop(0.5, pal.wood1);
    gradBar.addColorStop(1, pal.wood2);
    ctx.fillStyle = gradBar;
    ctx.strokeStyle = pal.woodStroke;
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.roundRect(-48, -30, 96, 24, 11); ctx.fill(); ctx.stroke();

    // Small cup (left-facing rim clearly readable!)
    ctx.fillStyle = pal.wood1;
    ctx.beginPath(); ctx.ellipse(-46, -18, 12, 19, 0.25, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(2, 132, 199, 0.35)';
    ctx.beginPath(); ctx.ellipse(-49, -18, 6, 13, 0.25, 0, Math.PI * 2); ctx.fill();

    // Big cup (right-facing rim clearly readable!)
    ctx.fillStyle = pal.wood1;
    ctx.beginPath(); ctx.ellipse(48, -18, 14, 22, -0.25, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(217, 119, 6, 0.35)';
    ctx.beginPath(); ctx.ellipse(51, -18, 7, 15, -0.25, 0, Math.PI * 2); ctx.fill();

    // Handle (ken)
    const gradKen = ctx.createLinearGradient(-15, 0, 15, 0);
    gradKen.addColorStop(0, pal.wood2);
    gradKen.addColorStop(0.5, pal.wood1);
    gradKen.addColorStop(1, pal.wood2);
    ctx.fillStyle = gradKen;
    ctx.beginPath();
    ctx.moveTo(-12, -30);
    ctx.lineTo(12, -30);
    ctx.lineTo(16, 56);
    ctx.lineTo(-16, 56);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Slip stop ridge
    ctx.fillStyle = pal.wood2;
    ctx.beginPath(); ctx.roundRect(-21, 24, 42, 10, 5); ctx.fill(); ctx.stroke();

    // Base cup (chuzara - opening faces straight OUT bottom!)
    ctx.fillStyle = pal.wood1;
    ctx.beginPath(); ctx.ellipse(0, 58, 22, 10, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(21, 128, 61, 0.38)';
    ctx.beginPath(); ctx.ellipse(0, 61, 15, 5.5, 0, 0, Math.PI * 2); ctx.fill();

    // Spike (kensaki)
    ctx.fillStyle = pal.wood1;
    ctx.beginPath();
    ctx.moveTo(-9, -30);
    ctx.lineTo(0, -66);
    ctx.lineTo(9, -30);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Highlight on spike tip
    ctx.fillStyle = '#fffdf7';
    ctx.beginPath();
    ctx.moveTo(-3, -50);
    ctx.lineTo(0, -65);
    ctx.lineTo(3, -50);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  }

  function drawTargetGuide() {
    if (phase !== 'playing') return;
    const tid = getCurrentTargetId();
    const cup = CUPS[tid];
    const cw = getCupWorld(tid);
    const isUp = cupUpDot(tid) >= cup.catchDot;
    const pulse = 1 + Math.sin(performance.now() * 0.008) * 0.12;

    ctx.save();
    ctx.strokeStyle = isUp ? cup.color : '#94a3b8';
    ctx.lineWidth = isUp ? 4 : 3;
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.arc(cw.x, cw.y, (tid === 'spike' ? 18 : 26) * pulse, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.font = '900 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    const lx = cw.x + cw.nx * 36;
    const ly = cw.y + cw.ny * 36;
    ctx.strokeStyle = '#fffdf7'; ctx.lineWidth = 4;
    ctx.strokeText(isUp ? `OK! ${cup.short}` : `↓ ${cup.short}`, lx, ly);
    ctx.fillStyle = isUp ? cup.color : '#64748b';
    ctx.fillText(isUp ? `OK! ${cup.short}` : `↓ ${cup.short}`, lx, ly);
    ctx.restore();
  }

  function drawBall(pal) {
    ctx.save();
    ctx.translate(ball.x, ball.y);
    ctx.rotate(ball.angle);

    const g = ctx.createRadialGradient(-12, -12, 5, 0, 0, BALL_R);
    g.addColorStop(0, pal.hi);
    g.addColorStop(0.52, pal.main);
    g.addColorStop(1, pal.rim);
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(0, 0, BALL_R, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = pal.rim;
    ctx.lineWidth = 3;
    ctx.stroke();

    // Equator stripe
    ctx.strokeStyle = 'rgba(255, 253, 247, 0.85)';
    ctx.lineWidth = 6;
    ctx.beginPath(); ctx.arc(0, 0, BALL_R - 9, 0.2, 1.35); ctx.stroke();

    // Dark hole
    ctx.fillStyle = '#1c1917';
    ctx.beginPath(); ctx.arc(0, BALL_R - 9, 8.5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#fde68a';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Shine
    ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.beginPath(); ctx.ellipse(-13, -15, 11, 6, -0.5, 0, Math.PI * 2); ctx.fill();

    ctx.restore();
  }

  function draw() {
    if (!ctx) return;
    const pal = getPalette();
    ctx.save();
    if (shakeTimer > 0) {
      ctx.translate((Math.random() - 0.5) * 10, (Math.random() - 0.5) * 10);
    }

    drawBackground();
    drawString(pal);
    drawKen(pal);
    drawTargetGuide();
    drawBall(pal);

    // Subtle off-screen ball pointer when momentum carries the ball past canvas edge
    if (ball.x < -12 || ball.x > CW + 12 || ball.y < -12 || ball.y > CH + 12) {
      const ix = Math.max(18, Math.min(CW - 18, ball.x));
      const iy = Math.max(54, Math.min(CH - 18, ball.y));
      const ang = Math.atan2(ball.y - iy, ball.x - ix);
      ctx.save();
      ctx.translate(ix, iy);
      ctx.rotate(ang);
      ctx.fillStyle = '#be123c';
      ctx.strokeStyle = '#fffdf7';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(12, 0); ctx.lineTo(-8, -7); ctx.lineTo(-5, 0); ctx.lineTo(-8, 7);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.restore();
    }

    particles.forEach((p) => {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
    });
    ctx.globalAlpha = 1;

    floats.forEach((ft) => {
      ctx.globalAlpha = Math.max(0, ft.life / ft.maxLife);
      ctx.font = ft.big ? '900 22px "Hiragino Mincho ProN", serif' : '900 15px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.strokeStyle = '#fffdf7'; ctx.lineWidth = 4;
      ctx.strokeText(ft.text, ft.x, ft.y);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
    });
    ctx.globalAlpha = 1;

    // Live orientation-aware top helper banner!
    if (phase === 'playing') {
      const tid = getCurrentTargetId();
      const cup = CUPS[tid];
      const isUp = cupUpDot(tid) >= cup.catchDot;
      ctx.fillStyle = isUp ? 'rgba(255, 253, 247, 0.94)' : 'rgba(254, 242, 242, 0.94)';
      ctx.strokeStyle = isUp ? cup.color : '#dc2626';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.roundRect(12, 10, CW - 24, 32, 16); ctx.fill(); ctx.stroke();
      ctx.fillStyle = isUp ? cup.color : '#b91c1c';
      ctx.font = '800 12px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(isUp ? cup.hintReady : cup.hintNeedFlip, CW / 2, 30);
    }

    ctx.restore();
  }

  function loop(ts) {
    if (!ctx || phase !== 'playing') return;
    const dt = Math.min(0.04, Math.max(0, (ts - lastTs) / 1000));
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

    containerEl.innerHTML = `
      <div class="kd-view kd-ready-view" data-scroll-area="true">
        <div class="mochi-ready-card kd-card">
          <p class="hero-kicker">第10弾・リアル360°重力けん玉！</p>
          <h1 class="mochi-title">けん玉</h1>
          <p class="mochi-lead">
            <strong>ひっくり返すと玉が剣先の下へストン！</strong><br>
            スマホをひっくり返して（PCは <code>180°</code> / <code>Q・E・F</code>）<br>
            <strong>①中皿（上向きにして振り上げ）→ ②横皿 → ③けん先！</strong>
          </p>
          <div class="mochi-best-chip">🏆 ハイスコア：<strong>${best}</strong> 点</div>

          <div class="skin-toggle-bar">
            <button type="button" class="link-btn ${motionEnabled ? 'is-selected' : ''}" id="kd-motion-toggle">
              ${getMotionBadgeText()}
            </button>
            ${motionEnabled ? `<button type="button" class="link-btn ${motionInvert ? 'is-selected' : ''}" id="kd-invert-btn">⇄ 重力反転${motionInvert ? ' ON' : ''}</button>` : ''}
          </div>

          ${(hasGold || hasObs) ? `
            <div class="skin-toggle-bar">
              <span>見た目：</span>
              <button type="button" class="link-btn ${selectedSkin === 'normal' ? 'is-selected' : ''}" data-skin="normal">通常</button>
              ${hasGold ? `<button type="button" class="link-btn ${selectedSkin === 'gold' ? 'is-selected' : ''}" data-skin="gold">🌸 黄金桜</button>` : ''}
              ${hasObs ? `<button type="button" class="link-btn ${selectedSkin === 'obsidian' ? 'is-selected' : ''}" data-skin="obsidian">🖤 漆黒</button>` : ''}
            </div>
          ` : ''}

          <button type="button" class="btn btn-primary mochi-start-btn" id="kd-start-btn">
            🔴 けん玉スタート！
          </button>
          <p class="mochi-key-tip">
            <strong>スマホ</strong>：センサーONで本体を傾け・反転＆振り上げ！<br>
            <strong>PC・タッチ</strong>：<code>↺</code>/<code>🔄180°</code>/<code>↻</code> で回転、ドラッグで上へグイッと離す！
          </p>
        </div>
      </div>
    `;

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
          gravX = 0; gravY = 1;
          if (NYGP.Motion) NYGP.Motion.stop();
          renderReady();
        } else {
          activateMotionSensor(() => renderReady());
        }
      });
    }
    const invBtn = containerEl.querySelector('#kd-invert-btn');
    if (invBtn) {
      invBtn.addEventListener('click', () => {
        NYGP.Audio.unlock(); NYGP.Audio.tap();
        motionInvert = !motionInvert;
        renderReady();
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
    round = 1;
    stepIndex = 0;
    lives = 3;
    totalCatches = 0;
    spikeCount = 0;
    shakeTimer = 0;
    particles = [];
    floats = [];
    gravX = 0;
    gravY = 1;
    ken.x = REST_KEN_X;
    ken.y = REST_KEN_Y;
    ken.vx = 0;
    ken.vy = 0;
    ken.angle = 0;
    ken.targetAngle = 0;
    ken.flipOffset = 0;
    drag.active = false;
    drag.targetX = REST_KEN_X;
    drag.targetY = REST_KEN_Y;
    drag.peakUpSpeed = 0;
    drag.flickCooldown = 0;
    releaseGrace = 0;
    resetBallDangling(36);

    if (motionEnabled && NYGP.Motion) {
      NYGP.Motion.start(handleMotionSample, { threshold: 9.8, cooldownMs: 420 });
    }
    NYGP.Audio.playBgm('kendama');

    containerEl.innerHTML = `
      <div class="kd-view kd-play-view" id="kd-play-root">
        <div class="kd-hud">
          <div class="hud-item"><span>スコア</span><strong id="kd-score">0</strong></div>
          <div class="hud-item"><span>進行</span><strong id="kd-round">1周目</strong></div>
          <div class="hud-item"><span>狙い</span><strong id="kd-target">1/3 中皿</strong></div>
          <div class="hud-item"><span id="kd-lives">🔴🔴🔴</span></div>
        </div>

        <div class="kd-canvas-wrap" id="kd-swing-area">
          <canvas id="kendama-canvas" aria-label="けん玉360度重力物理アクション画面"></canvas>
        </div>

        <div class="kd-footer-bar">
          <button type="button" class="link-btn kd-rot-btn" id="kd-rot-l" title="左へ回転（Q / ←）">↺</button>
          <button type="button" class="link-btn kd-rot-btn kd-flip-btn" id="kd-rot-flip" title="180°反転（F）">🔄 180°</button>
          <button type="button" class="link-btn kd-rot-btn" id="kd-rot-r" title="右へ回転（E / →）">↻</button>
          <button type="button" class="link-btn kd-gyro-btn ${motionEnabled ? 'is-selected' : ''}" id="kd-play-gyro" title="スマホ振り・実重力 ON/OFF">
            ${motionEnabled ? '📱ON' : '📱振'}
          </button>
        </div>
      </div>
    `;

    ui = {
      score: containerEl.querySelector('#kd-score'),
      round: containerEl.querySelector('#kd-round'),
      target: containerEl.querySelector('#kd-target'),
      lives: containerEl.querySelector('#kd-lives'),
      root: containerEl.querySelector('#kd-play-root')
    };

    setupCanvas();
    updateHud();

    containerEl.querySelector('#kd-rot-l').addEventListener('click', () => { NYGP.Audio.unlock(); NYGP.Audio.tap(); rotateKenBy(-Math.PI / 4); });
    containerEl.querySelector('#kd-rot-r').addEventListener('click', () => { NYGP.Audio.unlock(); NYGP.Audio.tap(); rotateKenBy(Math.PI / 4); });
    containerEl.querySelector('#kd-rot-flip').addEventListener('click', () => { NYGP.Audio.unlock(); flipKen180(); });

    const playGyro = containerEl.querySelector('#kd-play-gyro');
    playGyro.addEventListener('click', () => {
      NYGP.Audio.unlock(); NYGP.Audio.tap();
      if (motionEnabled) {
        motionEnabled = false;
        motionStatus = 'off';
        gravX = 0; gravY = 1;
        if (NYGP.Motion) NYGP.Motion.stop();
        playGyro.classList.remove('is-selected');
        playGyro.textContent = '📱振';
      } else {
        activateMotionSensor(() => {
          playGyro.classList.toggle('is-selected', motionEnabled);
          playGyro.textContent = motionEnabled ? '📱ON' : '📱振';
          if (motionStatus === 'unsupported') NYGP.Modal.showToast('この端末はセンサー非対応です（↺/180°/↻ とドラッグで遊べます）');
          else if (motionStatus === 'insecure') NYGP.Modal.showToast('センサーは HTTPS または localhost で動作します');
          else if (motionStatus === 'denied') NYGP.Modal.showToast('モーション許可がオフです');
          else if (motionEnabled) NYGP.Modal.showToast('📱 スマホ自体がけん玉！ひっくり返すと玉が下に落ちます');
        });
      }
    });

    const mapClientToCanvas = (clientX, clientY) => {
      const rect = canvas.getBoundingClientRect();
      return {
        x: ((clientX - rect.left) / Math.max(1, rect.width)) * CW,
        y: ((clientY - rect.top) / Math.max(1, rect.height)) * CH
      };
    };

    ui.root.addEventListener('pointerdown', (e) => {
      if (e.target && e.target.closest && e.target.closest('button, a, #floating-info-btn')) return;
      e.preventDefault();
      NYGP.Audio.unlock();
      const pt = mapClientToCanvas(e.clientX, e.clientY);
      drag.active = true;
      drag.pointerId = e.pointerId;
      drag.lastX = pt.x;
      drag.lastY = pt.y;
      drag.lastT = performance.now();
      drag.targetX = Math.max(70, Math.min(CW - 70, pt.x));
      drag.targetY = Math.max(140, Math.min(340, pt.y));
      drag.peakUpSpeed = 0;
      try { ui.root.setPointerCapture(e.pointerId); } catch (_err) {}
    });

    ui.root.addEventListener('pointermove', (e) => {
      if (!drag.active || e.pointerId !== drag.pointerId) return;
      const now = performance.now();
      const pt = mapClientToCanvas(e.clientX, e.clientY);
      const dt = Math.max(0.008, (now - drag.lastT) / 1000);
      const vy = (pt.y - drag.lastY) / dt;
      const vx = (pt.x - drag.lastX) / dt;

      drag.targetX = Math.max(70, Math.min(CW - 70, pt.x));
      drag.targetY = Math.max(140, Math.min(340, pt.y));

      // Velocity component OPPOSITE current gravity
      const upVel = -(vx * gravX + vy * gravY);
      if (upVel > 280) {
        drag.peakUpSpeed = Math.max(drag.peakUpSpeed, upVel);
      } else if (drag.peakUpSpeed > 420 && upVel < 110 && drag.flickCooldown <= 0) {
        const sideVel = vx * (-gravY) + vy * gravX;
        const upPower = Math.min(920, 320 + drag.peakUpSpeed * 0.42);
        launchBall(upPower, sideVel * 0.25);
        drag.peakUpSpeed = 0;
        drag.flickCooldown = 0.48;
      }

      drag.lastX = pt.x;
      drag.lastY = pt.y;
      drag.lastT = now;
    });

    const endDrag = (e) => {
      if (!drag.active || e.pointerId !== drag.pointerId) return;
      if (drag.peakUpSpeed > 320 && drag.flickCooldown <= 0 && !tossAttemptActive) {
        const upPower = Math.min(920, 330 + drag.peakUpSpeed * 0.42);
        launchBall(upPower, 0);
        drag.flickCooldown = 0.48;
      }
      drag.active = false;
      drag.pointerId = null;
      drag.peakUpSpeed = 0;
      drag.targetX = REST_KEN_X;
      drag.targetY = REST_KEN_Y;
    };
    ui.root.addEventListener('pointerup', endDrag);
    ui.root.addEventListener('pointercancel', endDrag);

    lastTs = performance.now();
    draw();
    rafId = requestAnimationFrame(loop);
  }

  function showResult() {
    if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
    const isNew = NYGP.Store.setHighScore('kendama', score);
    NYGP.Store.incrementPlayCount('kendama');

    const coins = 15 + Math.floor(score / 18) + (spikeCount * 6);
    NYGP.Store.addCoins(coins);

    const newly = [];
    if ((score >= 300 || round >= 2) && NYGP.Store.unlockSkin('gold_kendama')) newly.push('gold_kendama');
    if ((round >= 3 || spikeCount >= 2) && NYGP.Store.unlockSkin('obsidian_kendama')) newly.push('obsidian_kendama');

    NYGP.Audio.playBgm(round >= 2 || score >= 250 ? 'result' : 'gameover', { forceRestart: true });
    if (newly.length > 0) setTimeout(() => NYGP.Audio.skinUnlock(), 550);

    const rank = round >= 4 ? 'けん玉の神さま' : (round >= 3 ? '初段の達人' : (round >= 2 ? 'とめけん名人' : '大玉チャレンジャー'));
    const unlockHtml = newly.length > 0
      ? `<div class="unlock-banner">🎁 新スキン解放！${newly.map((id) => { const s = NYGP.CONFIG.skins.find((x) => x.id === id); return s ? `<strong>${s.emoji} ${s.name}</strong>` : id; }).join('・')}</div>`
      : '';

    containerEl.innerHTML = `
      <div class="kd-view kd-ready-view" data-scroll-area="true">
        <div class="mochi-result-card kd-card">
          <div class="result-reason-badge ${round >= 2 ? 'badge-clear' : 'badge-out'}">
            ${isNew ? '🎉 NEW RECORD!! ' : ''}称号：${rank}
          </div>
          <div class="result-title-emoji">🔴</div>
          <div class="result-big-score">${score} <span>点</span></div>
          ${unlockHtml}
          <div class="result-stats-grid">
            <div class="res-stat"><span>到達</span><strong>${round} 周目</strong></div>
            <div class="res-stat"><span>成功回数</span><strong>${totalCatches} 回</strong></div>
            <div class="res-stat"><span>とめけん</span><strong>${spikeCount} 回</strong></div>
            <div class="res-stat"><span>獲得コイン</span><strong class="coin-gain">+${coins} 🪙</strong></div>
          </div>
          <div class="result-actions">
            <button type="button" class="btn btn-primary" id="kd-retry">🔄 もう一回！</button>
            <button type="button" class="btn btn-secondary" id="kd-mode">⚙️ タイトルへ</button>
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
    const modal = document.getElementById('nygp-modal-backdrop');
    if (modal && !modal.classList.contains('hidden')) return;
    if (phase === 'playing') {
      if (e.code === 'KeyQ' || e.code === 'ArrowLeft') { e.preventDefault(); rotateKenBy(-Math.PI / 6); }
      else if (e.code === 'KeyE' || e.code === 'ArrowRight') { e.preventDefault(); rotateKenBy(Math.PI / 6); }
      else if ((e.code === 'KeyF' || e.code === 'KeyR') && !e.repeat) { e.preventDefault(); flipKen180(); }
      else if ((e.code === 'ArrowUp' || e.code === 'Space') && !e.repeat) {
        e.preventDefault();
        launchBall(610, 0);
      }
    } else if ((phase === 'ready' || phase === 'result') && (e.code === 'Space' || e.code === 'Enter') && !e.repeat) {
      e.preventDefault();
      NYGP.Audio.unlock();
      startGame();
    }
  }

  function onWheel(e) {
    if (phase !== 'playing') return;
    rotateKenBy(Math.sign(e.deltaY) * (Math.PI / 18));
  }

  function mount(container, callbacks) {
    containerEl = container;
    callbacksRef = callbacks || {};
    phase = 'ready';
    keyDownHandler = onKeyDown;
    wheelHandler = onWheel;
    document.addEventListener('keydown', keyDownHandler);
    document.addEventListener('wheel', wheelHandler, { passive: true });
    renderReady();
  }

  function unmount() {
    if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
    if (endTimer) { clearTimeout(endTimer); endTimer = null; }
    if (NYGP.Motion) NYGP.Motion.stop();
    if (keyDownHandler) { document.removeEventListener('keydown', keyDownHandler); keyDownHandler = null; }
    if (wheelHandler) { document.removeEventListener('wheel', wheelHandler); wheelHandler = null; }
    phase = 'ready';
    containerEl = null;
    callbacksRef = null;
    canvas = null;
    ctx = null;
    ui = {};
  }

  return { mount, unmount };
})();
