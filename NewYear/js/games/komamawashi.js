/* New Year Game Pack - Game #9: コマ回し (Komamawashi 2D Physics Battle)
 * Zero external physics library! Custom elastic momentum + bowl slope + spin stamina.
 * Phases:
 *   1. 'launch': Stop the string-pull power gauge (gold MAX = blazing start!)
 *   2. 'battle': Steer & Dash to Ring-Out or Spin-Out your rival!
 */
'use strict';

window.NYGP = window.NYGP || {};
NYGP.Games = NYGP.Games || {};

NYGP.Games.komamawashi = (function () {
  const CW = 420;
  const CH = 420;
  const ARENA_CX = CW / 2;
  const ARENA_CY = CH / 2;
  const ARENA_R = 178;

  const KOMA_TYPES = {
    balance: {
      id: 'balance',
      label: '⚖️ バランス',
      name: '紅白独楽',
      mass: 1.0,
      radius: 26,
      maxSpin: 100,
      drainRate: 3.1,
      accel: 240,
      dashPower: 250,
      color: '#dc2626',
      accent: '#fde047',
      desc: '扱いやすい万能型'
    },
    power: {
      id: 'power',
      label: '🪨 パワー',
      name: '鉄輪ベーゴマ',
      mass: 1.48,
      radius: 30,
      maxSpin: 96,
      drainRate: 3.5,
      accel: 205,
      dashPower: 235,
      color: '#334155',
      accent: '#38bdf8',
      desc: '重くて弾き飛ばし最強！'
    },
    speed: {
      id: 'speed',
      label: '⚡ スピード',
      name: '疾風コマ',
      mass: 0.82,
      radius: 23,
      maxSpin: 112,
      drainRate: 2.75,
      accel: 295,
      dashPower: 300,
      color: '#0d9488',
      accent: '#fef08a',
      desc: '高速ダッシュ＆長持ち！'
    }
  };

  const MODES = {
    ai_normal: { id: 'ai_normal', label: '🤖 vs AI ふつう', desc: '火花散る標準バトル！' },
    ai_oni: { id: 'ai_oni', label: '🔥 vs AI 鬼', desc: '激しい体当たり！勝利で雷神コマ' },
    pvp: { id: 'pvp', label: '👥 2P ローカル', desc: '1台で激突バトル！' }
  };

  let containerEl = null;
  let callbacksRef = null;
  let canvas = null;
  let ctx = null;
  let rafId = null;
  let keyDownHandler = null;
  let keyUpHandler = null;
  let endTimer = null;

  let selectedType = 'balance';
  let selectedMode = 'ai_normal';
  let selectedSkin = 'normal'; // normal | gold | thunder
  let motionEnabled = false;
  let motionStatus = 'off'; // off | on | unsupported | denied | insecure
  let gyroArrow = null; // { x, y, dx, dy, life, boosted }
  let motionInvertX = false;

  let phase = 'ready'; // ready | launch | battle | finish | result
  let gaugePos = 0; // 0..1
  let gaugeDir = 1;
  let p1 = null;
  let p2 = null;
  let sparks = [];
  let rings = [];
  let floatTexts = [];
  let hitCount = 0;
  let hitStop = 0;
  let shakeTimer = 0;
  let shakePower = 0;
  let battleElapsed = 0;
  let lastTs = 0;

  const keys = new Set();
  const dragMap = new Map(); // pointerId -> { who, startX, startY, curX, curY }
  let ui = {};

  function hasSkin(id) {
    const st = NYGP.Store.getState();
    return Boolean(st.skins && st.skins.unlocked && st.skins.unlocked.includes(id));
  }

  function createTop(side, typeId, skinId, spinRatio) {
    const t = KOMA_TYPES[typeId] || KOMA_TYPES.balance;
    const isP1 = side === 'p1';
    const power = 0.55 + spinRatio * 0.65;
    return {
      side,
      typeId: t.id,
      skinId,
      name: isP1 ? (selectedMode === 'pvp' ? '1P' : 'あなた') : (selectedMode === 'pvp' ? '2P' : 'AI'),
      x: isP1 ? ARENA_CX - 86 : ARENA_CX + 86,
      y: ARENA_CY + (isP1 ? 26 : -26),
      vx: isP1 ? 65 * power : -65 * power,
      vy: isP1 ? -25 : 25,
      r: t.radius,
      mass: t.mass,
      spin: t.maxSpin * Math.min(1.18, 0.55 + spinRatio * 0.63),
      maxSpin: t.maxSpin,
      drainRate: t.drainRate,
      accel: t.accel,
      dashPower: t.dashPower,
      dashCooldown: 0,
      angle: 0,
      color: skinId === 'gold' ? '#f59e0b' : (skinId === 'thunder' ? '#eab308' : (isP1 ? t.color : '#7c3aed')),
      accent: skinId === 'gold' ? '#fef9c3' : (skinId === 'thunder' ? '#38bdf8' : (isP1 ? t.accent : '#fde047')),
      ringOut: false
    };
  }

  function spawnSparks(x, y, count, color) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 90 + Math.random() * 230;
      sparks.push({
        x, y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        len: 5 + Math.random() * 9,
        color: color || (Math.random() < 0.5 ? '#fde047' : '#fb923c'),
        life: 0.25 + Math.random() * 0.22,
        maxLife: 0.47
      });
    }
  }

  function spawnRing(x, y, color) {
    rings.push({ x, y, r: 10, maxR: 78, color: color || '#fde047', life: 0.32, maxLife: 0.32 });
  }

  function spawnFloat(x, y, text, color, big) {
    floatTexts.push({ x, y, text, color, big: Boolean(big), life: 0.85, maxLife: 0.85 });
  }

  function setupCanvas() {
    canvas = containerEl.querySelector('#koma-canvas');
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = CW * dpr;
    canvas.height = CH * dpr;
    ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function performDash(top, targetTop, dirX, dirY, isGyro) {
    if (!top || !targetTop || phase !== 'battle' || top.dashCooldown > 0 || top.spin <= 6) return;
    const rx = targetTop.x - top.x;
    const ry = targetTop.y - top.y;
    const rDist = Math.hypot(rx, ry) || 1;
    const rnx = rx / rDist;
    const rny = ry / rDist;

    let ux = rnx;
    let uy = rny;
    let boosted = false;
    if (typeof dirX === 'number' && typeof dirY === 'number' && Math.hypot(dirX, dirY) > 0.15) {
      const dm = Math.hypot(dirX, dirY);
      const sx = dirX / dm;
      const sy = dirY / dm;
      const dot = sx * rnx + sy * rny;
      if (dot > 0.35) {
        // Swung roughly toward rival -> magnetic lock + bonus power!
        const bx = sx * 0.65 + rnx * 0.35;
        const by = sy * 0.65 + rny * 0.35;
        const bm = Math.hypot(bx, by) || 1;
        ux = bx / bm;
        uy = by / bm;
        boosted = true;
      } else {
        ux = sx;
        uy = sy;
      }
    }

    const mult = isGyro ? (boosted ? 1.28 : 1.05) : 1.0;
    top.vx += ux * top.dashPower * mult;
    top.vy += uy * top.dashPower * mult;
    top.spin = Math.max(2, top.spin - (isGyro ? 3.8 : 4.5));
    top.dashCooldown = isGyro ? 0.78 : 1.05;
    NYGP.Audio.komaDash();
    spawnRing(top.x, top.y, boosted ? '#fde047' : top.accent);
    if (isGyro) {
      gyroArrow = { x: top.x, y: top.y, dx: ux, dy: uy, life: 0.42, boosted };
      spawnFloat(top.x, top.y - top.r - 10, boosted ? '📱 ジャイロ突撃！' : '📱 振り加速！', boosted ? '#b45309' : '#0f766e', boosted);
    } else {
      spawnFloat(top.x, top.y - top.r - 8, '突撃！', '#0f766e', false);
    }
  }

  function handleMotionSample(sample) {
    if (!motionEnabled || !sample || !sample.isShake) return;
    if (phase === 'launch') {
      if (ui.actionBtn) ui.actionBtn.dispatchEvent(new Event('pointerdown'));
      return;
    }
    if (phase === 'battle' && p1 && p2) {
      const sx = motionInvertX ? -sample.screenX : sample.screenX;
      const sy = sample.screenY;
      performDash(p1, p2, sx, sy, true);
    }
  }

  function activateMotionSensor(onDone) {
    if (!NYGP.Motion) { motionStatus = 'unsupported'; if (onDone) onDone(); return; }
    NYGP.Motion.requestPermission().then((res) => {
      if (res.ok) {
        motionEnabled = true;
        motionStatus = 'on';
        if (phase === 'launch' || phase === 'battle') {
          NYGP.Motion.start(handleMotionSample, { threshold: 10.5, cooldownMs: 520 });
        }
      } else {
        motionEnabled = false;
        motionStatus = res.reason || 'denied';
      }
      if (onDone) onDone();
    });
  }

  function getMotionBadgeText() {
    if (motionStatus === 'on') return '📱 振ってアタック ON';
    if (motionStatus === 'unsupported') return '📱 センサー非対応（PC等）';
    if (motionStatus === 'denied') return '📱 センサー拒否（再許可可）';
    if (motionStatus === 'insecure') return '📱 HTTPS配信時のみ動作';
    return '📱 振ってアタック OFF';
  }

  function updateHud() {
    if (!ui.p1Spin) return;
    ui.p1Spin.style.width = `${Math.max(0, Math.min(100, (p1.spin / p1.maxSpin) * 100))}%`;
    ui.p2Spin.style.width = `${Math.max(0, Math.min(100, (p2.spin / p2.maxSpin) * 100))}%`;
    ui.p1Val.textContent = `${Math.max(0, Math.round(p1.spin))}`;
    ui.p2Val.textContent = `${Math.max(0, Math.round(p2.spin))}`;
  }

  function resolveFinish(winnerSide, reason) {
    if (phase === 'finish' || phase === 'result') return;
    phase = 'finish';
    if (reason === 'ringout') NYGP.Audio.komaRingOut();
    else NYGP.Audio.komaWobble();

    const loserName = winnerSide === 'p1' ? p2.name : p1.name;
    spawnFloat(ARENA_CX, ARENA_CY - 20, reason === 'ringout' ? `場外！${loserName}アウト！` : `${loserName}回転停止！`, '#dc2626', true);
    endTimer = setTimeout(() => showResult(winnerSide, reason), 1150);
  }

  function updateBattle(dt) {
    battleElapsed += dt;
    if (hitStop > 0) { hitStop -= dt; return; }
    if (shakeTimer > 0) shakeTimer = Math.max(0, shakeTimer - dt);

    // Steering inputs: P1
    let ax1 = 0, ay1 = 0;
    if (keys.has('KeyA') || (selectedMode !== 'pvp' && keys.has('ArrowLeft'))) ax1 -= 1;
    if (keys.has('KeyD') || (selectedMode !== 'pvp' && keys.has('ArrowRight'))) ax1 += 1;
    if (keys.has('KeyW') || (selectedMode !== 'pvp' && keys.has('ArrowUp'))) ay1 -= 1;
    if (keys.has('KeyS') || (selectedMode !== 'pvp' && keys.has('ArrowDown'))) ay1 += 1;

    dragMap.forEach((d) => {
      const dx = d.curX - d.startX;
      const dy = d.curY - d.startY;
      const mag = Math.hypot(dx, dy);
      if (mag > 6) {
        const nx = dx / Math.max(40, mag);
        const ny = dy / Math.max(40, mag);
        if (d.who === 'p1') { ax1 += nx; ay1 += ny; }
      }
    });

    p1.vx += ax1 * p1.accel * dt;
    p1.vy += ay1 * p1.accel * dt;

    // P2: PvP keyboard/drag or AI
    let ax2 = 0, ay2 = 0;
    if (selectedMode === 'pvp') {
      if (keys.has('ArrowLeft')) ax2 -= 1;
      if (keys.has('ArrowRight')) ax2 += 1;
      if (keys.has('ArrowUp')) ay2 -= 1;
      if (keys.has('ArrowDown')) ay2 += 1;
      dragMap.forEach((d) => {
        if (d.who === 'p2') {
          const dx = d.curX - d.startX;
          const dy = d.curY - d.startY;
          const mag = Math.hypot(dx, dy);
          if (mag > 6) {
            ax2 += dx / Math.max(40, mag);
            ay2 += dy / Math.max(40, mag);
          }
        }
      });
    } else {
      const isOni = selectedMode === 'ai_oni';
      const dx = p1.x - p2.x;
      const dy = p1.y - p2.y;
      const dist = Math.hypot(dx, dy) || 1;
      // AI avoids rim & hunts center/player
      const distFromC = Math.hypot(p2.x - ARENA_CX, p2.y - ARENA_CY);
      if (distFromC > ARENA_R * 0.68) {
        ax2 = (ARENA_CX - p2.x) / distFromC;
        ay2 = (ARENA_CY - p2.y) / distFromC;
      } else {
        ax2 = dx / dist;
        ay2 = dy / dist;
      }
      if (p2.dashCooldown <= 0 && dist > 70 && dist < 170 && p2.spin > 18) {
        if (Math.random() < (isOni ? 0.04 : 0.015)) {
          performDash(p2, p1);
        }
      }
      const aiScale = isOni ? 1.05 : 0.68;
      ax2 *= aiScale;
      ay2 *= aiScale;
    }
    p2.vx += ax2 * p2.accel * dt;
    p2.vy += ay2 * p2.accel * dt;

    // Bowl slope gravity toward center + linear damping + spin drain
    [p1, p2].forEach((top) => {
      if (top.dashCooldown > 0) top.dashCooldown = Math.max(0, top.dashCooldown - dt);
      const dxC = ARENA_CX - top.x;
      const dyC = ARENA_CY - top.y;
      const distC = Math.hypot(dxC, dyC) || 1;
      // Gentle inward concave bowl pull (stronger closer to center-mid, weaker near lip!)
      const slopePull = distC > ARENA_R * 0.85 ? 25 : 85;
      top.vx += (dxC / distC) * slopePull * dt;
      top.vy += (dyC / distC) * slopePull * dt;

      // Air/floor drag
      const damp = Math.pow(0.45, dt);
      top.vx *= damp;
      top.vy *= damp;

      top.x += top.vx * dt;
      top.y += top.vy * dt;

      // Spin angle & stamina drain
      top.angle += (top.spin * 0.28 + 4) * dt;
      top.spin = Math.max(0, top.spin - top.drainRate * dt);
    });

    // Elastic 2D Circle Collision!
    const dx = p2.x - p1.x;
    const dy = p2.y - p1.y;
    const dist = Math.hypot(dx, dy);
    const minDist = p1.r + p2.r;
    if (dist < minDist && dist > 0.001) {
      hitCount += 1;
      const nx = dx / dist;
      const ny = dy / dist;
      const overlap = minDist - dist;
      const totalMass = p1.mass + p2.mass;
      p1.x -= nx * overlap * (p2.mass / totalMass);
      p1.y -= ny * overlap * (p2.mass / totalMass);
      p2.x += nx * overlap * (p1.mass / totalMass);
      p2.y += ny * overlap * (p1.mass / totalMass);

      const rvx = p2.vx - p1.vx;
      const rvy = p2.vy - p1.vy;
      const velAlongNormal = rvx * nx + rvy * ny;
      const restitution = 1.08;
      if (velAlongNormal < 0) {
        const j = -(1 + restitution) * velAlongNormal / (1 / p1.mass + 1 / p2.mass);
        const minKick = 95;
        const impulse = Math.max(j, minKick);
        p1.vx -= (impulse / p1.mass) * nx;
        p1.vy -= (impulse / p1.mass) * ny;
        p2.vx += (impulse / p2.mass) * nx;
        p2.vy += (impulse / p2.mass) * ny;

        // Spin damage scaled inversely by mass!
        const impact = Math.min(2.0, impulse / 180);
        p1.spin = Math.max(0, p1.spin - (4.5 * impact) / p1.mass);
        p2.spin = Math.max(0, p2.spin - (4.5 * impact) / p2.mass);

        const cx = (p1.x + p2.x) / 2;
        const cy = (p1.y + p2.y) / 2;
        hitStop = impact > 0.9 ? 0.036 : 0.02;
        shakeTimer = 0.12;
        shakePower = 3.5 + impact * 3;
        NYGP.Audio.komaClang(impact);
        spawnSparks(cx, cy, Math.round(10 + impact * 8));
        spawnRing(cx, cy, '#fef08a');
        if (impact > 1.1) {
          spawnFloat(cx, cy - 16, 'カキィィン！', '#b45309', true);
        }
      }
    }

    // Check Ring Out!
    const d1 = Math.hypot(p1.x - ARENA_CX, p1.y - ARENA_CY);
    const d2 = Math.hypot(p2.x - ARENA_CX, p2.y - ARENA_CY);
    if (d1 > ARENA_R + 12) {
      p1.ringOut = true;
      resolveFinish('p2', 'ringout');
    } else if (d2 > ARENA_R + 12) {
      p2.ringOut = true;
      resolveFinish('p1', 'ringout');
    } else if (p1.spin <= 0) {
      resolveFinish('p2', 'spinout');
    } else if (p2.spin <= 0) {
      resolveFinish('p1', 'spinout');
    }

    updateHud();
  }

  function updateFx(dt) {
    for (let i = sparks.length - 1; i >= 0; i--) {
      const s = sparks[i];
      s.life -= dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.vx *= 0.94;
      s.vy *= 0.94;
      if (s.life <= 0) sparks.splice(i, 1);
    }
    for (let i = rings.length - 1; i >= 0; i--) {
      const r = rings[i];
      r.life -= dt;
      r.r += (r.maxR - r.r) * dt * 11;
      if (r.life <= 0) rings.splice(i, 1);
    }
    for (let i = floatTexts.length - 1; i >= 0; i--) {
      const ft = floatTexts[i];
      ft.life -= dt;
      ft.y -= 28 * dt;
      if (ft.life <= 0) floatTexts.splice(i, 1);
    }
    if (gyroArrow) {
      gyroArrow.life -= dt;
      if (gyroArrow.life <= 0) gyroArrow = null;
    }
  }

  function drawTop(top) {
    const wobble = top.spin < 22 ? Math.sin(performance.now() * 0.04) * 3 : 0;
    ctx.save();
    ctx.translate(top.x + wobble, top.y);

    // Ground shadow
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.beginPath();
    ctx.ellipse(4, 6, top.r, top.r * 0.85, 0, 0, Math.PI * 2);
    ctx.fill();

    // Rotating body
    ctx.rotate(top.angle);
    const g = ctx.createRadialGradient(-4, -4, 3, 0, 0, top.r);
    g.addColorStop(0, '#fffdf7');
    g.addColorStop(0.32, top.accent);
    g.addColorStop(0.75, top.color);
    g.addColorStop(1, '#1c1917');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(0, 0, top.r, 0, Math.PI * 2); ctx.fill();

    // Traditional spiral / painted bands showing spin clearly
    ctx.strokeStyle = top.accent;
    ctx.lineWidth = 4;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.arc(0, 0, top.r * 0.62, (i * Math.PI * 2) / 3, (i * Math.PI * 2) / 3 + 0.85);
      ctx.stroke();
    }

    // Iron rim
    ctx.strokeStyle = top.skinId === 'gold' ? '#fef08a' : '#e2e8f0';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(0, 0, top.r - 1.5, 0, Math.PI * 2); ctx.stroke();

    // Center spindle tip
    ctx.fillStyle = '#fffdf7';
    ctx.beginPath(); ctx.arc(0, 0, 5.5, 0, Math.PI * 2); ctx.fill();
    ctx.restore();

    // Name tag above top
    ctx.fillStyle = '#fffdf7';
    ctx.strokeStyle = '#1c1917';
    ctx.lineWidth = 3;
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.strokeText(top.name, top.x, top.y - top.r - 6);
    ctx.fillText(top.name, top.x, top.y - top.r - 6);
  }

  function drawArena() {
    ctx.fillStyle = '#134e4a';
    ctx.fillRect(0, 0, CW, CH);

    // Outer wooden rim of bucket
    ctx.fillStyle = '#78350f';
    ctx.beginPath(); ctx.arc(ARENA_CX, ARENA_CY, ARENA_R + 14, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 4;
    ctx.stroke();

    // Concave wooden bowl surface
    const g = ctx.createRadialGradient(ARENA_CX, ARENA_CY, 12, ARENA_CX, ARENA_CY, ARENA_R);
    g.addColorStop(0, '#fef3c7');
    g.addColorStop(0.55, '#fde68a');
    g.addColorStop(0.88, '#d97706');
    g.addColorStop(1, '#92400e');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(ARENA_CX, ARENA_CY, ARENA_R, 0, Math.PI * 2); ctx.fill();

    // Concentric wood rings
    ctx.strokeStyle = 'rgba(120, 53, 15, 0.2)';
    ctx.lineWidth = 2;
    [55, 110, 150].forEach((rr) => {
      ctx.beginPath(); ctx.arc(ARENA_CX, ARENA_CY, rr, 0, Math.PI * 2); ctx.stroke();
    });

    // Rim danger line
    ctx.strokeStyle = 'rgba(185, 28, 28, 0.5)';
    ctx.setLineDash([7, 6]);
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(ARENA_CX, ARENA_CY, ARENA_R - 2, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
  }

  function draw() {
    if (!ctx) return;
    ctx.save();
    if (shakeTimer > 0) {
      ctx.translate((Math.random() - 0.5) * shakePower * 2, (Math.random() - 0.5) * shakePower * 2);
    }

    drawArena();
    if (gyroArrow) {
      const alpha = Math.min(1, gyroArrow.life / 0.42);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = gyroArrow.boosted ? '#fde047' : '#38bdf8';
      ctx.lineWidth = 7;
      ctx.lineCap = 'round';
      const ex = gyroArrow.x + gyroArrow.dx * 78;
      const ey = gyroArrow.y + gyroArrow.dy * 78;
      ctx.beginPath();
      ctx.moveTo(gyroArrow.x, gyroArrow.y);
      ctx.lineTo(ex, ey);
      ctx.stroke();
      const ang = Math.atan2(gyroArrow.dy, gyroArrow.dx);
      ctx.beginPath();
      ctx.moveTo(ex, ey);
      ctx.lineTo(ex - Math.cos(ang - 0.5) * 18, ey - Math.sin(ang - 0.5) * 18);
      ctx.moveTo(ex, ey);
      ctx.lineTo(ex - Math.cos(ang + 0.5) * 18, ey - Math.sin(ang + 0.5) * 18);
      ctx.stroke();
      ctx.restore();
    }
    if (p1) drawTop(p1);
    if (p2) drawTop(p2);

    // Shockwave rings
    rings.forEach((r) => {
      ctx.globalAlpha = Math.max(0, r.life / r.maxLife);
      ctx.strokeStyle = r.color;
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2); ctx.stroke();
    });
    ctx.globalAlpha = 1;

    // Metallic collision sparks
    sparks.forEach((s) => {
      ctx.globalAlpha = Math.max(0, s.life / s.maxLife);
      ctx.strokeStyle = s.color;
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(s.x, s.y);
      ctx.lineTo(s.x - s.vx * 0.04, s.y - s.vy * 0.04);
      ctx.stroke();
    });
    ctx.globalAlpha = 1;

    // Float texts
    floatTexts.forEach((ft) => {
      ctx.globalAlpha = Math.max(0, ft.life / ft.maxLife);
      ctx.font = ft.big ? '900 22px "Hiragino Mincho ProN", serif' : '900 15px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.strokeStyle = '#fffdf7'; ctx.lineWidth = 4;
      ctx.strokeText(ft.text, ft.x, ft.y);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
    });
    ctx.globalAlpha = 1;

    // Launch power gauge overlay
    if (phase === 'launch') {
      ctx.fillStyle = 'rgba(19, 78, 74, 0.55)';
      ctx.fillRect(0, 0, CW, CH);
      ctx.fillStyle = '#fffdf7';
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.roundRect(46, 152, CW - 92, 116, 18); ctx.fill(); ctx.stroke();

      ctx.fillStyle = '#0f766e';
      ctx.font = '900 18px "Hiragino Mincho ProN", serif';
      ctx.textAlign = 'center';
      ctx.fillText('紐引きパワーを止めろ！', CW / 2, 186);

      const gx = 74, gw = CW - 148, gy = 208, gh = 24;
      ctx.fillStyle = '#1e293b';
      ctx.beginPath(); ctx.roundRect(gx, gy, gw, gh, 12); ctx.fill();
      ctx.fillStyle = '#22c55e';
      ctx.beginPath(); ctx.roundRect(gx + gw * 0.58, gy + 3, gw * 0.39, gh - 6, 9); ctx.fill();
      ctx.fillStyle = '#fde047';
      ctx.beginPath(); ctx.roundRect(gx + gw * 0.8, gy + 3, gw * 0.15, gh - 6, 6); ctx.fill();

      const mx = gx + gaugePos * gw;
      ctx.fillStyle = '#dc2626';
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.roundRect(mx - 6, gy - 6, 12, gh + 12, 5); ctx.fill(); ctx.stroke();
    }

    ctx.restore();
  }

  function loop(ts) {
    if (!ctx || phase === 'ready' || phase === 'result') return;
    const dt = Math.min(0.05, Math.max(0, (ts - lastTs) / 1000));
    lastTs = ts;

    if (phase === 'launch') {
      gaugePos += gaugeDir * dt * 1.45;
      if (gaugePos >= 1) { gaugePos = 1; gaugeDir = -1; }
      else if (gaugePos <= 0) { gaugePos = 0; gaugeDir = 1; }
    } else if (phase === 'battle') {
      updateBattle(dt);
      updateFx(dt);
    } else if (phase === 'finish') {
      updateFx(dt);
    }
    draw();
    rafId = requestAnimationFrame(loop);
  }

  function renderReady() {
    const state = NYGP.Store.getState();
    const wins = state.highScores.komamawashi || 0;
    const hasGold = hasSkin('gold_koma');
    const hasThunder = hasSkin('thunder_koma');
    if (selectedSkin === 'gold' && !hasGold) selectedSkin = 'normal';
    if (selectedSkin === 'thunder' && !hasThunder) selectedSkin = 'normal';

    const typeBtns = Object.values(KOMA_TYPES).map((t) => `
      <button type="button" class="mode-pill ${t.id === selectedType ? 'active' : ''}" data-type="${t.id}">
        <span class="mode-name">${t.label}（${t.name}）</span>
        <span class="mode-desc">${t.desc}</span>
      </button>
    `).join('');

    const modeBtns = Object.values(MODES).map((m) => `
      <button type="button" class="link-btn ${m.id === selectedMode ? 'is-selected' : ''}" data-mode="${m.id}">${m.label}</button>
    `).join('');

    containerEl.innerHTML = `
      <div class="koma-view koma-ready-view" data-scroll-area="true">
        <div class="mochi-ready-card koma-card">
          <p class="hero-kicker">2D物理バトル</p>
          <h1 class="mochi-title">コマ回しバトル！</h1>
          <p class="mochi-lead">
            ゲージを止めて紐を引き、火花散る木桶バトル！<br>
            相手を<strong>場外へ弾き出す</strong>か、<strong>長く回り続ければ勝利！</strong>
          </p>
          <div class="mochi-best-chip">🏆 通算勝利：<strong>${wins}</strong> 回</div>

          <div class="skin-toggle-bar">
            <span>対戦：</span>${modeBtns}
          </div>

          <div class="skin-toggle-bar">
            <button type="button" class="link-btn ${motionEnabled ? 'is-selected' : ''}" id="koma-motion-toggle">
              ${getMotionBadgeText()}
            </button>
            ${motionEnabled ? `<button type="button" class="link-btn ${motionInvertX ? 'is-selected' : ''}" id="koma-invert-btn">⇄ 左右反転${motionInvertX ? ' ON' : ''}</button>` : ''}
          </div>

          ${(hasGold || hasThunder) ? `
            <div class="skin-toggle-bar">
              <span>見た目：</span>
              <button type="button" class="link-btn ${selectedSkin === 'normal' ? 'is-selected' : ''}" data-skin="normal">通常</button>
              ${hasGold ? `<button type="button" class="link-btn ${selectedSkin === 'gold' ? 'is-selected' : ''}" data-skin="gold">🌀 黄金</button>` : ''}
              ${hasThunder ? `<button type="button" class="link-btn ${selectedSkin === 'thunder' ? 'is-selected' : ''}" data-skin="thunder">⚡ 雷神</button>` : ''}
            </div>
          ` : ''}

          <div class="mochi-mode-list">${typeBtns}</div>

          <button type="button" class="btn btn-primary mochi-start-btn" id="koma-start-btn">
            🌀 バトル開始！
          </button>
          <p class="mochi-key-tip">ドラッグ／<code>WASD</code><code>矢印</code> で操縦、タップ／<code>Space</code>・<strong>スマホ振り</strong>で体当たりダッシュ！</p>
        </div>
      </div>
    `;

    containerEl.querySelectorAll('[data-type]').forEach((b) => {
      b.addEventListener('click', () => { NYGP.Audio.unlock(); NYGP.Audio.tap(); selectedType = b.dataset.type; renderReady(); });
    });
    containerEl.querySelectorAll('[data-mode]').forEach((b) => {
      b.addEventListener('click', () => { NYGP.Audio.unlock(); NYGP.Audio.tap(); selectedMode = b.dataset.mode; renderReady(); });
    });
    containerEl.querySelectorAll('[data-skin]').forEach((b) => {
      b.addEventListener('click', () => { NYGP.Audio.unlock(); NYGP.Audio.tap(); selectedSkin = b.dataset.skin; renderReady(); });
    });
    const mBtn = containerEl.querySelector('#koma-motion-toggle');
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
    const invBtn = containerEl.querySelector('#koma-invert-btn');
    if (invBtn) {
      invBtn.addEventListener('click', () => {
        NYGP.Audio.unlock(); NYGP.Audio.tap();
        motionInvertX = !motionInvertX;
        renderReady();
      });
    }
    containerEl.querySelector('#koma-start-btn').addEventListener('click', () => {
      NYGP.Audio.unlock();
      startLaunch();
    });
  }

  function startLaunch() {
    if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
    if (endTimer) { clearTimeout(endTimer); endTimer = null; }
    keys.clear();
    dragMap.clear();
    sparks = [];
    rings = [];
    floatTexts = [];
    hitCount = 0;
    hitStop = 0;
    shakeTimer = 0;
    gyroArrow = null;
    battleElapsed = 0;
    gaugePos = 0.05;
    gaugeDir = 1;
    phase = 'launch';

    if (motionEnabled && NYGP.Motion) {
      NYGP.Motion.start(handleMotionSample, { threshold: 10.5, cooldownMs: 520 });
    }

    const rivalTypes = ['balance', 'power', 'speed'];
    const p2Type = rivalTypes[Math.floor(Math.random() * rivalTypes.length)];
    p1 = createTop('p1', selectedType, selectedSkin, 0.5);
    p2 = createTop('p2', p2Type, 'normal', selectedMode === 'ai_oni' ? 0.96 : 0.72);

    NYGP.Audio.playBgm('komamawashi');

    containerEl.innerHTML = `
      <div class="koma-view koma-play-view" id="koma-play-root">
        <div class="koma-hud">
          <div class="koma-gauge-card">
            <div class="kg-head"><span>${p1.name}</span><strong id="koma-p1-val">100</strong></div>
            <div class="kg-bar"><div class="kg-fill p1-fill" id="koma-p1-spin"></div></div>
          </div>
          <div class="koma-vs">VS</div>
          <div class="koma-gauge-card">
            <div class="kg-head"><span>${p2.name}</span><strong id="koma-p2-val">100</strong></div>
            <div class="kg-bar"><div class="kg-fill p2-fill" id="koma-p2-spin"></div></div>
          </div>
        </div>

        <div class="koma-canvas-wrap">
          <canvas id="koma-canvas" aria-label="コマ回しバトル土俵"></canvas>
        </div>

        <div class="daruma-btn-wrap koma-btn-row">
          <button type="button" class="btn btn-primary koma-action-btn" id="koma-action-btn" data-allow-rapid-tap="true">
            🌀 紐を引く！（タップ / Space）
          </button>
          <button type="button" class="link-btn koma-gyro-pill ${motionEnabled ? 'is-selected' : ''}" id="koma-battle-gyro" title="スマホを相手方向へ振るとアタック！">
            ${motionEnabled ? '📱ON' : '📱振'}
          </button>
        </div>
      </div>
    `;

    ui = {
      p1Spin: containerEl.querySelector('#koma-p1-spin'),
      p2Spin: containerEl.querySelector('#koma-p2-spin'),
      p1Val: containerEl.querySelector('#koma-p1-val'),
      p2Val: containerEl.querySelector('#koma-p2-val'),
      actionBtn: containerEl.querySelector('#koma-action-btn'),
      root: containerEl.querySelector('#koma-play-root')
    };

    setupCanvas();
    updateHud();

    const triggerAction = () => {
      NYGP.Audio.unlock();
      if (phase === 'launch') {
        const isMax = gaugePos >= 0.8 && gaugePos <= 0.95;
        const power = isMax ? 1.0 : Math.min(0.95, gaugePos);
        p1 = createTop('p1', selectedType, selectedSkin, power);
        NYGP.Audio.komaPull(isMax);
        phase = 'battle';
        ui.actionBtn.textContent = '⚡ 体当たりダッシュ！（タップ / Space）';
        spawnRing(p1.x, p1.y, isMax ? '#fde047' : '#ffffff');
        spawnFloat(p1.x, p1.y - 34, isMax ? '神の紐引き！MAX!' : 'ゴーシュート！', isMax ? '#b45309' : '#0f766e', isMax);
      } else if (phase === 'battle') {
        performDash(p1, p2);
      }
    };

    ui.actionBtn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      triggerAction();
    });

    const battleGyroBtn = containerEl.querySelector('#koma-battle-gyro');
    if (battleGyroBtn) {
      battleGyroBtn.addEventListener('click', () => {
        NYGP.Audio.unlock(); NYGP.Audio.tap();
        if (motionEnabled) {
          motionEnabled = false;
          motionStatus = 'off';
          if (NYGP.Motion) NYGP.Motion.stop();
          battleGyroBtn.classList.remove('is-selected');
          battleGyroBtn.textContent = '📱振';
        } else {
          activateMotionSensor(() => {
            battleGyroBtn.classList.toggle('is-selected', motionEnabled);
            battleGyroBtn.textContent = motionEnabled ? '📱ON' : '📱振';
            if (motionStatus === 'unsupported') NYGP.Modal.showToast('この端末は加速度センサー非対応です');
            else if (motionStatus === 'insecure') NYGP.Modal.showToast('センサーは HTTPS または localhost で使えます');
            else if (motionStatus === 'denied') NYGP.Modal.showToast('モーション許可がオフです');
            else if (motionEnabled) NYGP.Modal.showToast('📱 相手の方へスマホを振るとジャイロ突撃！');
          });
        }
      });
    }

    ui.root.addEventListener('pointerdown', (e) => {
      if (e.target && e.target.closest && e.target.closest('button, a, #floating-info-btn')) return;
      e.preventDefault();
      if (phase === 'launch') {
        triggerAction();
        return;
      }
      if (phase === 'battle') {
        const who = (selectedMode === 'pvp' && e.clientX >= window.innerWidth / 2) ? 'p2' : 'p1';
        dragMap.set(e.pointerId, { who, startX: e.clientX, startY: e.clientY, curX: e.clientX, curY: e.clientY, moved: false });
        try { ui.root.setPointerCapture(e.pointerId); } catch (_err) {}
      }
    });
    ui.root.addEventListener('pointermove', (e) => {
      const d = dragMap.get(e.pointerId);
      if (!d) return;
      d.curX = e.clientX;
      d.curY = e.clientY;
      if (Math.hypot(d.curX - d.startX, d.curY - d.startY) > 10) d.moved = true;
    });
    const rel = (e) => {
      const d = dragMap.get(e.pointerId);
      if (!d) return;
      if (!d.moved && phase === 'battle') {
        if (d.who === 'p1') performDash(p1, p2);
        else performDash(p2, p1);
      }
      dragMap.delete(e.pointerId);
    };
    ui.root.addEventListener('pointerup', rel);
    ui.root.addEventListener('pointercancel', rel);

    lastTs = performance.now();
    draw();
    rafId = requestAnimationFrame(loop);
  }

  function showResult(winnerSide, reason) {
    if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
    if (NYGP.Motion) NYGP.Motion.stop();
    phase = 'result';

    const p1Win = winnerSide === 'p1';
    if (p1Win) {
      const prev = NYGP.Store.getState().highScores.komamawashi || 0;
      NYGP.Store.setHighScore('komamawashi', prev + 1);
    }
    NYGP.Store.incrementPlayCount('komamawashi');

    const coins = (p1Win ? 30 : 12) + Math.min(20, hitCount * 2);
    NYGP.Store.addCoins(coins);

    const newly = [];
    if (p1Win && NYGP.Store.unlockSkin('gold_koma')) newly.push('gold_koma');
    if (p1Win && selectedMode === 'ai_oni' && NYGP.Store.unlockSkin('thunder_koma')) newly.push('thunder_koma');

    NYGP.Audio.playBgm(p1Win || selectedMode === 'pvp' ? 'result' : 'gameover', { forceRestart: true });
    if (newly.length > 0) setTimeout(() => NYGP.Audio.skinUnlock(), 550);

    const unlockHtml = newly.length > 0
      ? `<div class="unlock-banner">🎁 新スキン解放！${newly.map((id) => { const s = NYGP.CONFIG.skins.find((x) => x.id === id); return s ? `<strong>${s.emoji} ${s.name}</strong>` : id; }).join('・')}</div>`
      : '';

    containerEl.innerHTML = `
      <div class="koma-view koma-ready-view" data-scroll-area="true">
        <div class="mochi-result-card koma-card">
          <div class="result-reason-badge ${p1Win ? 'badge-clear' : 'badge-out'}">
            ${reason === 'ringout' ? '💥 場外弾き出し！' : '⏱ 回転勝ち！'} ${p1Win ? p1.name : p2.name} の勝利！
          </div>
          <div class="result-title-emoji">🌀</div>
          ${unlockHtml}
          <div class="result-stats-grid">
            <div class="res-stat"><span>激突回数</span><strong>${hitCount} 回</strong></div>
            <div class="res-stat"><span>勝負時間</span><strong>${battleElapsed.toFixed(1)} 秒</strong></div>
            <div class="res-stat"><span>残り回転</span><strong>${Math.round(p1.spin)}</strong></div>
            <div class="res-stat"><span>獲得コイン</span><strong class="coin-gain">+${coins} 🪙</strong></div>
          </div>
          <div class="result-actions">
            <button type="button" class="btn btn-primary" id="koma-retry">🔄 もう一勝負！</button>
            <button type="button" class="btn btn-secondary" id="koma-mode">⚙️ コマ変更</button>
            <button type="button" class="btn btn-outline" id="koma-portal">← ポータルへ戻る</button>
          </div>
        </div>
      </div>
    `;
    containerEl.querySelector('#koma-retry').addEventListener('click', () => { NYGP.Audio.unlock(); startLaunch(); });
    containerEl.querySelector('#koma-mode').addEventListener('click', () => { NYGP.Audio.unlock(); NYGP.Audio.tap(); phase = 'ready'; NYGP.Audio.playBgm('komamawashi'); renderReady(); });
    containerEl.querySelector('#koma-portal').addEventListener('click', () => { NYGP.Audio.unlock(); NYGP.Audio.tap(); if (callbacksRef && callbacksRef.onBack) callbacksRef.onBack(); });
  }

  function onKeyDown(e) {
    keys.add(e.code);
    if (e.code === 'Space' && !e.repeat) {
      const modal = document.getElementById('nygp-modal-backdrop');
      if (modal && !modal.classList.contains('hidden')) return;
      e.preventDefault();
      NYGP.Audio.unlock();
      if (phase === 'launch' || phase === 'battle') {
        if (ui.actionBtn) ui.actionBtn.dispatchEvent(new Event('pointerdown'));
      } else if (phase === 'ready' || phase === 'result') {
        startLaunch();
      }
    } else if (e.code === 'Enter' && !e.repeat && selectedMode === 'pvp' && phase === 'battle') {
      e.preventDefault();
      performDash(p2, p1);
    }
  }

  function onKeyUp(e) {
    keys.delete(e.code);
  }

  function mount(container, callbacks) {
    containerEl = container;
    callbacksRef = callbacks || {};
    phase = 'ready';
    keyDownHandler = onKeyDown;
    keyUpHandler = onKeyUp;
    document.addEventListener('keydown', keyDownHandler);
    document.addEventListener('keyup', keyUpHandler);
    renderReady();
  }

  function unmount() {
    if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
    if (endTimer) { clearTimeout(endTimer); endTimer = null; }
    if (NYGP.Motion) NYGP.Motion.stop();
    dragMap.clear();
    keys.clear();
    if (keyDownHandler) { document.removeEventListener('keydown', keyDownHandler); keyDownHandler = null; }
    if (keyUpHandler) { document.removeEventListener('keyup', keyUpHandler); keyUpHandler = null; }
    phase = 'ready';
    containerEl = null;
    callbacksRef = null;
    canvas = null;
    ctx = null;
    ui = {};
  }

  return { mount, unmount };
})();
