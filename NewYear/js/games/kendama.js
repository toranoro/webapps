/* New Year Game Pack - Game #10: けん玉 (Real Pendulum & Toss Physics)
 * Authentic feel:
 *   - Long braided string (~1.5x ken height) with real rope-tether pendulum physics
 *   - Oversized deformed ball (R=40) swinging freely below compact side cups
 *   - 3-step challenge per round (3 misses max):
 *       STEP 1: 中皿 (base cup) -> STEP 2: サイド皿 (大皿/小皿) -> STEP 3: けん先 (とめけん)
 *   - Controls:
 *       * PC / Touch (Plan A): Drag/swipe upward & stop suddenly (or release) to toss!
 *         Sway left/right to swing the pendulum before lifting.
 *       * Mobile Gyro / Accelerometer: Tilt & flick the phone upward and stop!
 */
'use strict';

window.NYGP = window.NYGP || {};
NYGP.Games = NYGP.Games || {};

NYGP.Games.kendama = (function () {
  const CW = 380;
  const CH = 520;

  // Compact ken proportions + long string (1.5x ken height) + oversized deformed ball
  const KEN_HEIGHT = 124;     // spike (-66) to base (+58)
  const STRING_LEN = 186;     // 1.5 x KEN_HEIGHT!
  const BALL_R = 40;          // bold deformed oversized ball (diameter 80px)

  const REST_KEN_X = CW / 2;
  const REST_KEN_Y = 205;

  // Compact pulled-in side cups!
  const CUPS = {
    base:  { id: 'base',  label: '中皿（底の皿）', short: '中皿', dx: 0,   dy: 58,  rx: 22, ry: 11, catchR: 48, color: '#15803d', hint: '下から上へグイッと上げてピタッ！' },
    big:   { id: 'big',   label: '大皿（横の皿）', short: '大皿', dx: 48,  dy: -18, rx: 22, ry: 13, catchR: 48, color: '#d97706', hint: 'クィッと上げて右の皿へ！' },
    small: { id: 'small', label: '小皿（横の皿）', short: '小皿', dx: -46, dy: -18, rx: 19, ry: 12, catchR: 44, color: '#0284c7', hint: 'クィッと上げて左の皿へ！' },
    spike: { id: 'spike', label: 'けん先（とめけん）', short: 'けん先', dx: 0, dy: -66, rx: 12, ry: 12, catchR: 38, color: '#be123c', hint: '真っ直ぐ浮かせてプスッと刺せ！' }
  };

  let containerEl = null;
  let callbacksRef = null;
  let canvas = null;
  let ctx = null;
  let rafId = null;
  let endTimer = null;
  let keyDownHandler = null;

  let selectedSkin = 'normal'; // normal | gold | obsidian
  let motionEnabled = false;
  let motionStatus = 'off'; // off | on | unsupported | denied | insecure

  let phase = 'ready'; // ready | playing | result
  let score = 0;
  let round = 1;
  let stepIndex = 0; // 0: base, 1: side (big/small), 2: spike
  let lives = 3;
  let totalCatches = 0;
  let spikeCount = 0;
  let lastTs = 0;
  let shakeTimer = 0;
  let celebrateTimer = 0;
  let tossAttemptActive = false;
  let tossApexY = 999;
  let lastLaunchSpeed = 0;

  // Ken (handle) state
  const ken = {
    x: REST_KEN_X,
    y: REST_KEN_Y,
    vx: 0,
    vy: 0,
    angle: 0,        // radians (tilts playfully during flick/tilt)
    targetAngle: 0,
    anchorLocalX: -18,
    anchorLocalY: -18
  };

  // Ball state (real gravity + rope constraint)
  const ball = {
    x: REST_KEN_X + 18,
    y: REST_KEN_Y - 18 + STRING_LEN,
    vx: 0,
    vy: 0,
    angle: 0,
    angVel: 0,
    caughtOn: null   // null | 'base' | 'big' | 'small' | 'spike'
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

  function localToWorld(lx, ly) {
    const c = Math.cos(ken.angle);
    const s = Math.sin(ken.angle);
    return {
      x: ken.x + lx * c - ly * s,
      y: ken.y + lx * s + ly * c
    };
  }

  function getCupWorld(cupId) {
    const cup = CUPS[cupId];
    return localToWorld(cup.dx, cup.dy);
  }

  function getAnchorWorld() {
    return localToWorld(ken.anchorLocalX, ken.anchorLocalY);
  }

  function resetBallDangling(pushX) {
    ball.caughtOn = null;
    const anc = getAnchorWorld();
    ball.x = anc.x + (pushX || 26);
    ball.y = anc.y + Math.sqrt(Math.max(100, STRING_LEN * STRING_LEN - 26 * 26));
    ball.vx = pushX ? -pushX * 2.5 : -65;
    ball.vy = 0;
    ball.angVel = (Math.random() - 0.5) * 1.4;
    tossAttemptActive = false;
    tossApexY = 999;
  }

  function spawnParticles(x, y, count, color) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 70 + Math.random() * 210;
      particles.push({
        x, y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 50,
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

  // Launch the ball cleanly from pendulum with real upward impulse!
  function launchBall(upStrength, sideVx) {
    if (phase !== 'playing') return;
    // Allow launching from dangling OR from caught cup (moving to next step!)
    const tid = getCurrentTargetId();
    const cup = CUPS[tid];
    const isFromCatch = ball.caughtOn !== null;
    if (isFromCatch) {
      ball.caughtOn = null;
    }

    // Sweet spot scales per target (spike needs taller straight pop, base needs crisp medium pop)
    const minSweet = tid === 'spike' ? 620 : (tid === 'base' ? 560 : 590);
    const impulse = Math.max(260, Math.min(980, upStrength));
    lastLaunchSpeed = impulse;

    // Give slight natural aiming help toward the active cup ONLY when close to sweet spot
    const cupW = getCupWorld(tid);
    const dx = cupW.x - ball.x;
    const sweet = Math.abs(impulse - minSweet) < 170;
    const assistVx = sweet ? dx * 1.45 : dx * 0.4;

    ball.vy = -impulse;
    ball.vx = (ball.vx * 0.35) + (sideVx || 0) * 0.32 + assistVx;
    ball.angVel = (Math.random() - 0.5) * 4.5 + (sideVx || 0) * 0.008;
    tossAttemptActive = true;
    tossApexY = ball.y;
    NYGP.Audio.kendamaToss();

    const label = impulse > 820 ? '強すぎっ！' : (impulse < 420 ? 'ふわっ…' : 'グイッ！');
    const col = impulse > 820 ? '#b91c1c' : (impulse < 420 ? '#64748b' : cup.color);
    spawnFloat(ken.x, ken.y - 96, label, col, false);
  }

  function registerMiss(reason) {
    lives = Math.max(0, lives - 1);
    shakeTimer = 0.22;
    NYGP.Audio.kendamaMiss();
    spawnFloat(CW / 2, REST_KEN_Y - 110, reason || 'コトン…おしい！', '#b91c1c', true);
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
    tossApexY = 999;
    celebrateTimer = 0.72;
    totalCatches += 1;

    const basePts = tid === 'spike' ? 180 : (tid === 'base' ? 80 : 110);
    const pts = basePts + (round - 1) * 35;
    score += pts;

    const cw = getCupWorld(tid);
    if (tid === 'spike') {
      spikeCount += 1;
      NYGP.Audio.kendamaSpike();
      spawnParticles(cw.x, cw.y - 10, 28, '#fde047');
      spawnFloat(cw.x, cw.y - 54, `とめけん成功！！ +${pts}`, '#be123c', true);
    } else {
      NYGP.Audio.kendamaCup(totalCatches);
      spawnParticles(cw.x, cw.y - 10, 14, cup.color);
      spawnFloat(cw.x, cw.y - 52, `${cup.short} 成功！ +${pts}`, cup.color, true);
    }

    // Advance 3-step sequence: base -> side -> spike -> next round!
    if (stepIndex < 2) {
      stepIndex += 1;
    } else {
      round += 1;
      stepIndex = 0;
      NYGP.Audio.kendamaCombo(round);
      spawnFloat(CW / 2, 118, `🎉 ${round - 1}周クリア！`, '#b45309', true);
      // Drop ball gently after spike celebration to start the next round hanging!
      setTimeout(() => {
        if (phase === 'playing' && stepIndex === 0 && ball.caughtOn === 'spike') {
          resetBallDangling(28);
        }
      }, 950);
    }
    updateHud();
  }

  function handleMotionSample(sample) {
    if (!motionEnabled || !sample || phase !== 'playing') return;

    // Gentle tilt maps directly to ken angle & slight horizontal shift
    const g = Math.max(-35, Math.min(35, sample.gamma || 0));
    ken.targetAngle = (g / 35) * 0.48;
    if (!drag.active) {
      drag.targetX = REST_KEN_X + (g / 35) * 58;
      // Gently swing dangling ball with phone tilt!
      if (!ball.caughtOn && !tossAttemptActive) {
        ball.vx += (sample.screenX || 0) * 18;
      }
    }

    // Upward flick/rotation -> launch ball!
    const now = performance.now();
    if (now - lastGyroTossAt > 560 && (sample.screenY < -6.5 || (sample.isShake && sample.mag >= 11.0))) {
      lastGyroTossAt = now;
      const upSpeed = 420 + Math.min(540, sample.mag * 32);
      launchBall(upSpeed, (sample.screenX || 0) * 26);
    }
  }

  function activateMotionSensor(onDone) {
    if (!NYGP.Motion) { motionStatus = 'unsupported'; if (onDone) onDone(); return; }
    NYGP.Motion.requestPermission().then((res) => {
      if (res.ok) {
        motionEnabled = true;
        motionStatus = 'on';
        if (phase === 'playing') {
          NYGP.Motion.start(handleMotionSample, { threshold: 9.8, cooldownMs: 420 });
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
    if (motionStatus === 'unsupported') return '📱 センサー非対応（マウス/指で操作）';
    if (motionStatus === 'denied') return '📱 センサー拒否（再許可可）';
    if (motionStatus === 'insecure') return '📱 HTTPS配信時のみ動作';
    return '📱 スマホ振りセンサー OFF';
  }

  function update(dt) {
    if (shakeTimer > 0) shakeTimer = Math.max(0, shakeTimer - dt);
    if (celebrateTimer > 0) celebrateTimer = Math.max(0, celebrateTimer - dt);
    if (drag.flickCooldown > 0) drag.flickCooldown = Math.max(0, drag.flickCooldown - dt);

    // Smoothly track ken toward drag target or spring back to rest
    const prevX = ken.x;
    const prevY = ken.y;
    const goalX = drag.active ? drag.targetX : (motionEnabled ? drag.targetX : REST_KEN_X);
    const goalY = drag.active ? drag.targetY : REST_KEN_Y;
    const kFollow = drag.active ? 22 : 9;
    ken.x += (goalX - ken.x) * Math.min(1, dt * kFollow);
    ken.y += (goalY - ken.y) * Math.min(1, dt * kFollow);
    ken.vx = (ken.x - prevX) / Math.max(0.001, dt);
    ken.vy = (ken.y - prevY) / Math.max(0.001, dt);

    // Tilt playfully during horizontal drag / rapid vertical flick
    if (drag.active) {
      ken.targetAngle = Math.max(-0.55, Math.min(0.55, ken.vx * 0.0011));
    } else if (!motionEnabled) {
      ken.targetAngle = 0;
    }
    ken.angle += (ken.targetAngle - ken.angle) * Math.min(1, dt * 11);

    const tid = getCurrentTargetId();
    const cupW = getCupWorld(tid);
    const anc = getAnchorWorld();

    if (ball.caughtOn) {
      // Ball rides snugly on the cup/spike
      const rest = getCupWorld(ball.caughtOn);
      const offsetY = ball.caughtOn === 'spike' ? -BALL_R + 12 : -BALL_R + 8;
      ball.x = rest.x;
      ball.y = rest.y + offsetY;
      ball.vx = ken.vx;
      ball.vy = ken.vy;
      ball.angle += (0 - ball.angle) * Math.min(1, dt * 10);
    } else {
      // Free physics with real gravity + air drag
      ball.vy += 980 * dt;
      ball.vx += (drag.active ? -ken.vx * 0.25 : 0) * dt;
      ball.vx *= Math.pow(0.86, dt);
      ball.vy *= Math.pow(0.96, dt);
      ball.x += ball.vx * dt;
      ball.y += ball.vy * dt;
      ball.angle += ball.angVel * dt;

      // Track toss apex while in flight
      if (tossAttemptActive && ball.y < tossApexY) {
        tossApexY = ball.y;
      }

      // Rope constraint (real pendulum below & max reach!)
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
          // Gently couple slight angular velocity
          ball.angVel += (nx * ball.vy - ny * ball.vx) * 0.0005;
        }
      }

      // Soft horizontal canvas bounce so ball stays fully visible
      if (ball.x < BALL_R + 6) { ball.x = BALL_R + 6; ball.vx = Math.abs(ball.vx) * 0.55; }
      if (ball.x > CW - BALL_R - 6) { ball.x = CW - BALL_R - 6; ball.vx = -Math.abs(ball.vx) * 0.55; }

      // Keep slight lively swing at rest so it feels alive!
      if (!tossAttemptActive && Math.abs(ball.vx) < 28 && ball.y > anc.y + STRING_LEN - 20) {
        ball.vx += (ball.x > anc.x ? -1 : 1) * 45 * dt;
      }

      // Catch detection when falling downward onto target cup/spike!
      if (tossAttemptActive && ball.vy > -35) {
        const cup = CUPS[tid];
        const catchCenterY = tid === 'spike' ? cupW.y - BALL_R + 14 : cupW.y - BALL_R + 10;
        const dx = ball.x - cupW.x;
        const dy = ball.y - catchCenterY;
        const speedOk = tid === 'spike' ? Math.abs(ball.vy) < 760 : Math.abs(ball.vy) < 880;
        if (Math.abs(dx) <= cup.catchR && Math.abs(dy) <= 34 && speedOk && tossApexY < cupW.y - 24) {
          registerSuccess(tid);
        } else if (ball.y > cupW.y + 115) {
          // Only count a miss if the player actually tossed it high enough near/past the cup!
          if (tossApexY < cupW.y + 10) {
            const msg = tossApexY > cupW.y - 20
              ? '届かず…もうひと押し！'
              : (lastLaunchSpeed > 820 ? '強すぎてオーバー！' : '惜しい！ズレた〜');
            registerMiss(msg);
          } else {
            tossAttemptActive = false;
            tossApexY = 999;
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
      p.vy += 340 * dt;
      if (p.life <= 0) particles.splice(i, 1);
    }
    for (let i = floats.length - 1; i >= 0; i--) {
      const ft = floats[i];
      ft.life -= dt;
      ft.y -= 28 * dt;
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

    // Subtle shoji grid
    ctx.strokeStyle = 'rgba(180, 83, 9, 0.08)';
    ctx.lineWidth = 2;
    for (let x = 64; x < CW; x += 64) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, CH); ctx.stroke();
    }
    for (let y = 74; y < CH; y += 74) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(CW, y); ctx.stroke();
    }

    // Soft rising sun medallion behind rest ken
    ctx.fillStyle = 'rgba(190, 18, 60, 0.07)';
    ctx.beginPath(); ctx.arc(CW / 2, REST_KEN_Y, 130, 0, Math.PI * 2); ctx.fill();
  }

  function drawString(pal) {
    const anc = getAnchorWorld();
    const dx = ball.x - anc.x;
    const dy = ball.y - anc.y;
    const dist = Math.hypot(dx, dy);
    const slack = Math.max(0, STRING_LEN - dist);
    const midX = (anc.x + ball.x) / 2 + (ball.vx > 0 ? -slack * 0.25 : slack * 0.25) - 10;
    const midY = (anc.y + ball.y) / 2 + slack * 0.42;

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

    // Compact pulled-in crossbar (sarado)
    const gradBar = ctx.createLinearGradient(-52, -18, 52, -18);
    gradBar.addColorStop(0, pal.wood2);
    gradBar.addColorStop(0.5, pal.wood1);
    gradBar.addColorStop(1, pal.wood2);
    ctx.fillStyle = gradBar;
    ctx.strokeStyle = pal.woodStroke;
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.roundRect(-50, -30, 100, 24, 11); ctx.fill(); ctx.stroke();

    // Small cup (compact left)
    ctx.fillStyle = pal.wood1;
    ctx.beginPath(); ctx.ellipse(-46, -18, 17, 11, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(120, 53, 15, 0.22)';
    ctx.beginPath(); ctx.ellipse(-46, -20, 12, 6, 0, 0, Math.PI * 2); ctx.fill();

    // Big cup (compact right)
    ctx.fillStyle = pal.wood1;
    ctx.beginPath(); ctx.ellipse(48, -18, 20, 12, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(120, 53, 15, 0.22)';
    ctx.beginPath(); ctx.ellipse(48, -20, 14, 7, 0, 0, Math.PI * 2); ctx.fill();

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

    // Base cup (chuzara - facing downward / catching bottom!)
    ctx.fillStyle = pal.wood1;
    ctx.beginPath(); ctx.ellipse(0, 58, 21, 10, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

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
    const pulse = 1 + Math.sin(performance.now() * 0.008) * 0.12;

    ctx.save();
    ctx.strokeStyle = cup.color;
    ctx.lineWidth = 3.5;
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.arc(cw.x, cw.y, (tid === 'spike' ? 18 : 26) * pulse, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Step indicator badge above target
    const ly = tid === 'base' ? cw.y + 34 : (tid === 'spike' ? cw.y - 26 : cw.y - 30);
    ctx.font = '900 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.strokeStyle = '#fffdf7'; ctx.lineWidth = 4;
    ctx.strokeText(`STEP ${stepIndex + 1}：${cup.short}`, cw.x, ly);
    ctx.fillStyle = cup.color;
    ctx.fillText(`STEP ${stepIndex + 1}：${cup.short}`, cw.x, ly);
    ctx.restore();
  }

  function drawBall(pal) {
    ctx.save();
    ctx.translate(ball.x, ball.y);

    // Subtle ground shadow directly beneath ball
    ctx.restore();
    ctx.save();
    ctx.fillStyle = 'rgba(120, 53, 15, 0.14)';
    const shScale = Math.max(0.35, 1 - (CH - ball.y) / CH * 0.65);
    ctx.beginPath();
    ctx.ellipse(ball.x, CH - 18, BALL_R * shScale * 0.85, 8 * shScale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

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

    // Tournament equator stripe (makes ball rotation unmistakable!)
    ctx.strokeStyle = 'rgba(255, 253, 247, 0.85)';
    ctx.lineWidth = 6;
    ctx.beginPath(); ctx.arc(0, 0, BALL_R - 9, 0.2, 1.35); ctx.stroke();

    // Dark hole at bottom of ball
    ctx.fillStyle = '#1c1917';
    ctx.beginPath(); ctx.arc(0, BALL_R - 9, 8.5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#fde68a';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Glossy specular shine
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
      ctx.font = ft.big ? '900 22px "Hiragino Mincho ProN", serif' : '900 15px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.strokeStyle = '#fffdf7'; ctx.lineWidth = 4;
      ctx.strokeText(ft.text, ft.x, ft.y);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
    });
    ctx.globalAlpha = 1;

    // Top helper banner
    if (phase === 'playing') {
      const tid = getCurrentTargetId();
      ctx.fillStyle = 'rgba(255, 253, 247, 0.9)';
      ctx.beginPath(); ctx.roundRect(14, 10, CW - 28, 30, 15); ctx.fill();
      ctx.fillStyle = CUPS[tid].color;
      ctx.font = '800 12px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(CUPS[tid].hint, CW / 2, 29);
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
          <p class="hero-kicker">第10弾・リアル物理リニューアル！</p>
          <h1 class="mochi-title">けん玉</h1>
          <p class="mochi-lead">
            長い紐の下で<strong>大玉がブランブラン！</strong><br>
            下から上へ<strong>グイッと上げてピタッと止め</strong>、<br>
            <strong>①中皿 → ②サイド皿 → ③けん先</strong> を連続成功させよう！（失敗3回まで）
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

          <button type="button" class="btn btn-primary mochi-start-btn" id="kd-start-btn">
            🔴 けん玉スタート！
          </button>
          <p class="mochi-key-tip">
            <strong>PC・タッチ</strong>：ドラッグで揺らして、<strong>上へグイッとスイング＆離す！</strong><br>
            <strong>スマホ</strong>：センサーONで本物の「振り上げ→ピタッ止め！」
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
    round = 1;
    stepIndex = 0;
    lives = 3;
    totalCatches = 0;
    spikeCount = 0;
    shakeTimer = 0;
    celebrateTimer = 0;
    particles = [];
    floats = [];
    ken.x = REST_KEN_X;
    ken.y = REST_KEN_Y;
    ken.vx = 0;
    ken.vy = 0;
    ken.angle = 0;
    ken.targetAngle = 0;
    drag.active = false;
    drag.targetX = REST_KEN_X;
    drag.targetY = REST_KEN_Y;
    drag.peakUpSpeed = 0;
    drag.flickCooldown = 0;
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
          <canvas id="kendama-canvas" aria-label="けん玉物理アクション画面"></canvas>
        </div>

        <div class="kd-footer-bar">
          <div class="kd-swing-tip">
            ${motionEnabled ? '📱 スマホを振ってピタッと止めろ！' : '🖱️/👆 上へグイッとドラッグして離す！'}
          </div>
          <button type="button" class="link-btn kd-gyro-btn ${motionEnabled ? 'is-selected' : ''}" id="kd-play-gyro" title="スマホ振りセンサー ON/OFF">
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
          if (motionStatus === 'unsupported') NYGP.Modal.toast('この端末はセンサー非対応です（マウス・指スイングで遊べます）');
          else if (motionStatus === 'insecure') NYGP.Modal.toast('センサーは HTTPS または localhost で動作します');
          else if (motionStatus === 'denied') NYGP.Modal.toast('モーション許可がオフです');
          else if (motionEnabled) NYGP.Modal.toast('📱 下から上へグイッと振ってピタッと止めよう！');
        });
      }
    });

    // Plan A: Full-area pointer drag/swing -> flick upward & stop/release launches ball!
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
      drag.targetY = Math.max(120, Math.min(285, pt.y));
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
      drag.targetY = Math.max(120, Math.min(285, pt.y));

      // Detect crisp upward swing then sudden stop!
      if (vy < -280) {
        drag.peakUpSpeed = Math.max(drag.peakUpSpeed, -vy);
      } else if (drag.peakUpSpeed > 420 && vy > -110 && drag.flickCooldown <= 0) {
        const upPower = Math.min(920, 320 + drag.peakUpSpeed * 0.42);
        launchBall(upPower, vx * 0.25);
        drag.peakUpSpeed = 0;
        drag.flickCooldown = 0.48;
      }

      drag.lastX = pt.x;
      drag.lastY = pt.y;
      drag.lastT = now;
    });

    const endDrag = (e) => {
      if (!drag.active || e.pointerId !== drag.pointerId) return;
      // Releasing right after an upward pull also launches cleanly!
      if (drag.peakUpSpeed > 320 && drag.flickCooldown <= 0 && !tossAttemptActive) {
        const upPower = Math.min(920, 330 + drag.peakUpSpeed * 0.42);
        launchBall(upPower, ken.vx * 0.22);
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
    if (e.repeat) return;
    const modal = document.getElementById('nygp-modal-backdrop');
    if (modal && !modal.classList.contains('hidden')) return;
    if ((phase === 'ready' || phase === 'result') && (e.code === 'Space' || e.code === 'Enter')) {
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
