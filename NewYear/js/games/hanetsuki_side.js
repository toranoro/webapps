/* New Year Game Pack - Game #6 (Side-View Mode): 着物ジャンプ羽つき
 * Inspired by classic arcade side-view badminton / volleyball!
 *   - Kimono-clad players on left (P1) & right (P2/AI) across a festive shimenawa net
 *   - Drag to move smoothly, Tap / Space / ↑ to JUMP & SMASH ATTACK!
 *   - Lush parabolic feathery shuttlecock physics with hang-time & air drag
 *   - Progressive Sumi-ink marks painted right on the players' faces & result screen!
 */
'use strict';

window.NYGP = window.NYGP || {};
NYGP.Games = NYGP.Games || {};

NYGP.Games.hanetsuki_side = (function () {
  const CW = 480;
  const CH = 320;
  const GROUND_Y = 278;
  const NET_X = CW / 2;
  const NET_TOP = GROUND_Y - 56;
  const NET_HALF_W = 5;
  const GRAVITY = 860;
  const JUMP_VEL_HIGH = -525; // Desktop / Landscape / iPad: sky-high "びょーん！"
  const JUMP_VEL_PORTRAIT = -385; // Portrait smartphone: moderate jump
  const SHUTTLE_GRAVITY = 285;
  const SHUTTLE_DRAG = 0.28;

  function isPortraitMobile() {
    return window.innerHeight > window.innerWidth && window.innerWidth <= 540;
  }

  function getJumpVel() {
    return isPortraitMobile() ? JUMP_VEL_PORTRAIT : JUMP_VEL_HIGH;
  }

  const INK_MARKS = [
    { label: 'ほっぺに×' },
    { label: 'おでこに○' },
    { label: 'ちょびヒゲ' },
    { label: '鼻ポチ' },
    { label: 'グルグル' }
  ];

  let containerEl = null;
  let canvas = null;
  let ctx = null;
  let rafId = null;
  let keyDownHandler = null;
  let keyUpHandler = null;
  let roundTimer = null;
  let onFinishCallback = null;
  let onBackCallback = null;

  let opts = {
    modeId: 'ai_normal', // ai_normal | ai_oni | pvp
    targetScore: 3,
    skin: 'normal' // normal | gold | ebony
  };

  let phase = 'serve'; // serve | playing | ink | done
  let p1 = null;
  let p2 = null;
  let shuttle = null;
  let trail = [];
  let particles = [];
  let floatTexts = [];
  let rally = 0;
  let maxRally = 0;
  let smashCount = 0;
  let server = 'p1';
  let hitStop = 0;
  let shakeTimer = 0;
  let shakePower = 0;
  let inkBanner = null;
  let lastTs = 0;
  let hitCooldown = 0;

  const keys = new Set();
  const ptrMap = new Map(); // pointerId -> { who, startX, startY, moved, dragOffset }
  let ui = {};

  function resetPlayers() {
    p1 = {
      side: 'p1',
      x: 92,
      y: GROUND_Y,
      vy: 0,
      targetX: null,
      facing: 1,
      swing: 0,
      attackWindow: 0,
      score: 0,
      ink: 0
    };
    p2 = {
      side: 'p2',
      x: CW - 92,
      y: GROUND_Y,
      vy: 0,
      targetX: null,
      facing: -1,
      swing: 0,
      attackWindow: 0,
      score: 0,
      ink: 0
    };
  }

  function resetShuttle(nextServer) {
    server = nextServer;
    const pl = nextServer === 'p1' ? p1 : p2;
    shuttle = {
      x: pl.x + pl.facing * 26,
      y: GROUND_Y - 56,
      vx: 0,
      vy: 0,
      rot: 0,
      isFire: false,
      lastHitter: nextServer
    };
    trail = [];
    rally = 0;
    hitCooldown = 0;
    phase = 'serve';
    updateHud();

    if (roundTimer) clearTimeout(roundTimer);
    roundTimer = setTimeout(() => {
      if (phase !== 'serve') return;
      launchServe(nextServer);
    }, 900);
  }

  function launchServe(who) {
    phase = 'playing';
    const pl = who === 'p1' ? p1 : p2;
    shuttle.x = pl.x + pl.facing * 26;
    shuttle.y = pl.y - 50;
    shuttle.vx = pl.facing * (145 + Math.random() * 40);
    shuttle.vy = -255;
    shuttle.isFire = false;
    shuttle.lastHitter = who;
    pl.swing = 1.0;
    NYGP.Audio.haneServe();
    spawnFloat(shuttle.x, shuttle.y - 18, 'ポーン！', '#0369a1', false);
  }

  function jumpAndAttack(who) {
    const pl = who === 'p1' ? p1 : p2;
    if (!pl) return;
    if (pl.y >= GROUND_Y - 1) {
      // Step 1: On ground -> SOARING "びょーん!" JUMP!
      pl.vy = getJumpVel();
      pl.swing = 0.35;
      pl.attackWindow = 0;
      pl.didAirAttack = false;
      NYGP.Audio.haneJump();
      spawnParticles(pl.x, GROUND_Y, '#fef3c7', 8, 110);
      spawnFloat(pl.x, pl.y - 54, isPortraitMobile() ? 'ぴょん！' : 'びょーん！', '#0369a1', false);
    } else if (pl.attackWindow <= 0) {
      // Step 2: Mid-air tap -> ATTACK SWING! (can whiff if mistimed!)
      pl.swing = 1.0;
      pl.attackWindow = 0.23;
      pl.didAirAttack = true;
      pl.airHitSucceeded = false;
      NYGP.Audio.haneWhiff();
      // Check whiff shortly after swing window expires
      setTimeout(() => {
        if (pl && pl.didAirAttack && !pl.airHitSucceeded && phase === 'playing') {
          spawnFloat(pl.x + pl.facing * 20, pl.y - 46, 'スカッ！', '#64748b', false);
        }
        if (pl) pl.didAirAttack = false;
      }, 240);
    }
  }

  function spawnParticles(x, y, color, count, speed) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = (0.3 + Math.random() * 0.9) * (speed || 150);
      particles.push({
        x, y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        r: 2 + Math.random() * 3.8,
        color,
        life: 0.28 + Math.random() * 0.28,
        maxLife: 0.56
      });
    }
  }

  function spawnFloat(x, y, text, color, big) {
    floatTexts.push({ x, y, text, color, big: Boolean(big), life: 0.8, maxLife: 0.8 });
  }

  function setupCanvas() {
    canvas = containerEl.querySelector('#hane-side-canvas');
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = CW * dpr;
    canvas.height = CH * dpr;
    ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function updateHud() {
    if (!ui.p1Score) return;
    ui.p1Score.textContent = String(p1.score);
    ui.p2Score.textContent = String(p2.score);
    ui.rally.textContent = String(rally);
    ui.p1Ink.textContent = p1.ink > 0 ? `🖌️${p1.ink}` : '';
    ui.p2Ink.textContent = p2.ink > 0 ? `🖌️${p2.ink}` : '';
  }

  function hitShuttle(pl) {
    rally += 1;
    if (rally > maxRally) maxRally = rally;
    hitCooldown = 0.22;
    pl.swing = 1.0;

    const isAir = pl.y < GROUND_Y - 12;
    const isAttack = isAir && pl.attackWindow > 0;
    const speedBoost = 1 + Math.min(0.65, rally * 0.045);

    if (isAttack) {
      pl.airHitSucceeded = true;
      // Dramatic downward Badminton JUMP SMASH!
      if (pl.side === 'p1') smashCount += 1;
      shuttle.vx = pl.facing * (265 + Math.random() * 45) * speedBoost;
      shuttle.vy = -65;
      shuttle.isFire = true;
      hitStop = 0.052;
      shakeTimer = 0.14;
      shakePower = 6;
      NYGP.Audio.haneSmash();
      spawnParticles(shuttle.x, shuttle.y, '#fde047', 18, 210);
      spawnFloat(shuttle.x, shuttle.y - 16, 'ジャンプ強打！', '#b45309', true);
    } else {
      // High, buoyant parabolic "POON!" badminton arc over the net
      shuttle.vx = pl.facing * (155 + Math.random() * 42) * Math.min(1.4, speedBoost);
      shuttle.vy = -(258 + Math.random() * 32);
      shuttle.isFire = rally >= 8;
      shakeTimer = 0.05;
      shakePower = 2.2;
      NYGP.Audio.haneHit(rally);
      const pCol = pl.side === 'p1' && opts.skin === 'gold' ? '#fde047' : '#fffdf7';
      spawnParticles(shuttle.x, shuttle.y, pCol, 7, 110);
      spawnFloat(shuttle.x, shuttle.y - 14, rally >= 8 ? `ポーン！(${rally})` : 'ポーン！', '#991b1b', false);
    }

    shuttle.lastHitter = pl.side;
    pl.attackWindow = 0;
    updateHud();
  }

  function scorePoint(winnerSide) {
    if (phase !== 'playing') return;
    const loserSide = winnerSide === 'p1' ? 'p2' : 'p1';
    const winner = winnerSide === 'p1' ? p1 : p2;
    const loser = loserSide === 'p1' ? p1 : p2;

    winner.score += 1;
    loser.ink += 1;
    phase = 'ink';
    shakeTimer = 0.24;
    shakePower = 7;
    NYGP.Audio.haneInk();

    inkBanner = {
      loser: loserSide,
      inkCount: loser.ink,
      markName: INK_MARKS[(loser.ink - 1) % INK_MARKS.length].label
    };
    spawnParticles(shuttle.x, GROUND_Y, '#fef3c7', 10, 120);
    updateHud();

    if (roundTimer) clearTimeout(roundTimer);
    roundTimer = setTimeout(() => {
      inkBanner = null;
      if (winner.score >= opts.targetScore) {
        phase = 'done';
        if (onFinishCallback) {
          onFinishCallback({
            winnerSide,
            p1Score: p1.score,
            p2Score: p2.score,
            p1Ink: p1.ink,
            p2Ink: p2.ink,
            maxRally,
            smashCount
          });
        }
      } else {
        resetShuttle(loserSide);
      }
    }, 1450);
  }

  function updateAI(dt) {
    const isOni = opts.modeId === 'ai_oni';
    const moveSpd = isOni ? 205 : 145;
    let targetX = CW - 102;

    if (shuttle.x > NET_X - 24 || shuttle.vx > 0) {
      // Predict landing zone softly
      const lead = isOni ? 0.28 : 0.14;
      const noise = Math.sin(performance.now() * 0.0035) * (isOni ? 8 : 26);
      targetX = Math.max(NET_X + 34, Math.min(CW - 32, shuttle.x + shuttle.vx * lead + noise));

      // Jump first when shuttle is overhead, then swing mid-air to attack!
      const dx = Math.abs(shuttle.x - p2.x);
      const overhead = shuttle.y < GROUND_Y - 58 && shuttle.y > GROUND_Y - 190;
      if (phase === 'playing' && overhead && dx < 54 && p2.y >= GROUND_Y - 1) {
        if (Math.random() < (isOni ? 0.09 : 0.03)) {
          jumpAndAttack('p2');
        }
      } else if (phase === 'playing' && p2.y < GROUND_Y - 24 && p2.attackWindow <= 0 && dx < 58 && Math.abs(shuttle.y - (p2.y - 42)) < 58) {
        if (Math.random() < (isOni ? 0.25 : 0.12)) {
          jumpAndAttack('p2');
        }
      }
    }

    const diff = targetX - p2.x;
    p2.x += Math.sign(diff) * Math.min(Math.abs(diff), moveSpd * dt);
  }

  function update(dt) {
    if (hitStop > 0) {
      hitStop -= dt;
      return;
    }
    if (shakeTimer > 0) shakeTimer = Math.max(0, shakeTimer - dt);
    if (hitCooldown > 0) hitCooldown = Math.max(0, hitCooldown - dt);

    // Player movement & vertical jump physics
    [p1, p2].forEach((pl) => {
      if (pl.swing > 0) pl.swing = Math.max(0, pl.swing - dt * 4.8);
      if (pl.attackWindow > 0) pl.attackWindow = Math.max(0, pl.attackWindow - dt);

      if (pl.targetX !== null) {
        const dx = pl.targetX - pl.x;
        pl.x += Math.sign(dx) * Math.min(Math.abs(dx), 360 * dt);
      }
      if (pl.y < GROUND_Y || pl.vy < 0) {
        pl.vy += GRAVITY * dt;
        pl.y += pl.vy * dt;
        // Soft ceiling keep so kimono head stays gracefully inside frame even on mega jump!
        if (pl.y < 70) {
          pl.y = 70;
          if (pl.vy < 0) pl.vy = 0;
        }
        if (pl.y >= GROUND_Y) {
          pl.y = GROUND_Y;
          pl.vy = 0;
        }
      }
    });

    // Keyboard movement
    const keySpd = 250;
    const p1L = keys.has('KeyA') || (opts.modeId !== 'pvp' && keys.has('ArrowLeft'));
    const p1R = keys.has('KeyD') || (opts.modeId !== 'pvp' && keys.has('ArrowRight'));
    if (p1L) { p1.targetX = null; p1.x -= keySpd * dt; }
    if (p1R) { p1.targetX = null; p1.x += keySpd * dt; }
    p1.x = Math.max(28, Math.min(NET_X - 28, p1.x));

    if (opts.modeId === 'pvp') {
      if (keys.has('ArrowLeft')) { p2.targetX = null; p2.x -= keySpd * dt; }
      if (keys.has('ArrowRight')) { p2.targetX = null; p2.x += keySpd * dt; }
    } else if (phase === 'playing' || phase === 'serve') {
      updateAI(dt);
    }
    p2.x = Math.max(NET_X + 28, Math.min(CW - 28, p2.x));

    // Shuttle physics
    if (phase === 'serve') {
      const pl = server === 'p1' ? p1 : p2;
      shuttle.x = pl.x + pl.facing * 24;
      shuttle.y = pl.y - 48;
    } else if (phase === 'playing') {
      // Air drag gives iconic floating feathery hang-time!
      shuttle.vx *= Math.max(0, 1 - SHUTTLE_DRAG * dt);
      shuttle.vy += SHUTTLE_GRAVITY * dt;
      shuttle.x += shuttle.vx * dt;
      shuttle.y += shuttle.vy * dt;
      shuttle.rot = Math.atan2(shuttle.vy, shuttle.vx) + Math.PI / 2;

      // Side wall soft bounce (keep play exciting inside arena!)
      if (shuttle.x < 14) {
        shuttle.x = 14;
        shuttle.vx = Math.abs(shuttle.vx) * 0.85;
      } else if (shuttle.x > CW - 14) {
        shuttle.x = CW - 14;
        shuttle.vx = -Math.abs(shuttle.vx) * 0.85;
      }
      if (shuttle.y < 14) {
        shuttle.y = 14;
        shuttle.vy = Math.abs(shuttle.vy) * 0.45;
      }

      // Shimenawa Net collision
      if (shuttle.y > NET_TOP - 4 && Math.abs(shuttle.x - NET_X) < NET_HALF_W + 9) {
        if (shuttle.y < NET_TOP + 12 && shuttle.vy > 0) {
          // Skim over bamboo bar!
          shuttle.vy = -Math.abs(shuttle.vy) * 0.55;
        } else {
          shuttle.vx = -shuttle.vx * 0.45;
          shuttle.x = shuttle.x < NET_X ? NET_X - NET_HALF_W - 10 : NET_X + NET_HALF_W + 10;
        }
        NYGP.Audio.darumaLand();
      }

      // Trail
      trail.push({ x: shuttle.x, y: shuttle.y, fire: shuttle.isFire });
      if (trail.length > 10) trail.shift();

      // Player paddle hitboxes:
      // - On ground: friendly auto-lob return ("ポーン！")
      // - Mid-air: MUST tap to swing/attack! (allows authentic whiff "スカッ！")
      if (hitCooldown <= 0) {
        [p1, p2].forEach((pl) => {
          const isAir = pl.y < GROUND_Y - 14;
          if (isAir && pl.attackWindow <= 0) return;
          const hitX = pl.x + pl.facing * 14;
          const hitY = pl.y - 42;
          const rangeX = isAir ? 46 : 34;
          const rangeY = isAir ? 54 : 38;
          if (Math.abs(shuttle.x - hitX) <= rangeX && Math.abs(shuttle.y - hitY) <= rangeY) {
            hitShuttle(pl);
          }
        });
      }

      // Floor drop = point scored!
      if (shuttle.y >= GROUND_Y - 5) {
        shuttle.y = GROUND_Y - 5;
        if (shuttle.x < NET_X) scorePoint('p2');
        else scorePoint('p1');
      }
    }

    for (let i = particles.length - 1; i >= 0; i--) {
      const pt = particles[i];
      pt.life -= dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      if (pt.life <= 0) particles.splice(i, 1);
    }
    for (let i = floatTexts.length - 1; i >= 0; i--) {
      const ft = floatTexts[i];
      ft.life -= dt;
      ft.y -= 28 * dt;
      if (ft.life <= 0) floatTexts.splice(i, 1);
    }
  }

  // ---------- Drawing ----------
  function drawBackground() {
    // Bright sunlit winter courtyard sky
    const g = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
    g.addColorStop(0, '#0ea5e9');
    g.addColorStop(0.6, '#bae6fd');
    g.addColorStop(1, '#fef3c7');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, CW, GROUND_Y);

    // Distant Mt. Fuji
    ctx.fillStyle = '#475569';
    ctx.beginPath();
    ctx.moveTo(115, GROUND_Y);
    ctx.quadraticCurveTo(205, GROUND_Y - 82, 224, GROUND_Y - 120);
    ctx.lineTo(256, GROUND_Y - 120);
    ctx.quadraticCurveTo(275, GROUND_Y - 82, 365, GROUND_Y);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#fffdf7';
    ctx.beginPath();
    ctx.moveTo(224, GROUND_Y - 120); ctx.lineTo(256, GROUND_Y - 120);
    ctx.lineTo(276, GROUND_Y - 84); ctx.lineTo(240, GROUND_Y - 94);
    ctx.lineTo(204, GROUND_Y - 84); ctx.closePath();
    ctx.fill();

    // Festive red-white Kouhaku curtain fence along back edge
    for (let i = 0; i < 16; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#b91c1c' : '#fffdf7';
      ctx.fillRect(i * 30, GROUND_Y - 34, 30, 34);
    }
    ctx.fillStyle = 'rgba(0,0,0,0.08)';
    ctx.fillRect(0, GROUND_Y - 34, CW, 4);

    // Wooden Courtyard Ground
    ctx.fillStyle = '#b46935';
    ctx.fillRect(0, GROUND_Y, CW, CH - GROUND_Y);
    ctx.fillStyle = '#e5bc82';
    ctx.fillRect(0, GROUND_Y, CW, 6);
    // Center floor mark
    ctx.fillStyle = '#991b1b';
    ctx.fillRect(NET_X - 2, GROUND_Y, 4, CH - GROUND_Y);

    // Faint rally counter high in sky
    if (rally >= 3 && phase === 'playing') {
      ctx.fillStyle = rally >= 8 ? 'rgba(217, 119, 6, 0.45)' : 'rgba(255, 255, 255, 0.55)';
      ctx.font = '900 34px "Hiragino Mincho ProN", serif';
      ctx.textAlign = 'center';
      ctx.fillText(`${rally}`, CW / 2, 74);
      ctx.font = 'bold 11px system-ui, sans-serif';
      ctx.fillText('RALLY', CW / 2, 92);
    }
  }

  function drawNet() {
    // Bamboo center pole + Shimenawa festive rope
    ctx.fillStyle = '#78350f';
    ctx.fillRect(NET_X - 4, NET_TOP, 8, GROUND_Y - NET_TOP);
    ctx.fillStyle = '#e9c87a';
    ctx.fillRect(NET_X - 6, NET_TOP - 2, 12, 8);
    // Dangling white shide paper zigzag
    ctx.fillStyle = '#fffdf7';
    ctx.strokeStyle = '#d6c6aa';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(NET_X - 4, NET_TOP + 6);
    ctx.lineTo(NET_X + 4, NET_TOP + 6);
    ctx.lineTo(NET_X + 6, NET_TOP + 16);
    ctx.lineTo(NET_X - 2, NET_TOP + 18);
    ctx.lineTo(NET_X + 3, NET_TOP + 28);
    ctx.lineTo(NET_X - 5, NET_TOP + 22);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  function drawKimonoPlayer(pl) {
    const isP1 = pl.side === 'p1';
    const kimonoColor = isP1 ? '#dc2626' : '#5b21b6';
    const kimonoDark = isP1 ? '#991b1b' : '#3b0764';
    const obiColor = isP1 ? '#fde047' : '#fef3c7';
    const skin = isP1 ? opts.skin : 'normal';

    // Ground shadow
    const airRatio = Math.max(0.35, 1 - (GROUND_Y - pl.y) / 140);
    ctx.fillStyle = `rgba(0,0,0,${0.22 * airRatio})`;
    ctx.beginPath();
    ctx.ellipse(pl.x, GROUND_Y + 3, 20 * airRatio, 5 * airRatio, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.translate(pl.x, pl.y);
    ctx.scale(pl.facing, 1);

    // Zori sandals (feet)
    ctx.fillStyle = '#fffdf7';
    ctx.fillRect(-12, -5, 10, 5);
    ctx.fillRect(2, -5, 10, 5);
    ctx.fillStyle = kimonoColor;
    ctx.fillRect(-10, -6, 6, 2);
    ctx.fillRect(4, -6, 6, 2);

    // Kimono flared body (billows slightly on jump!)
    const flare = pl.y < GROUND_Y - 2 ? 4 : 0;
    ctx.fillStyle = kimonoColor;
    ctx.strokeStyle = kimonoDark;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-12, -40);
    ctx.lineTo(12, -40);
    ctx.lineTo(18 + flare, -4);
    ctx.lineTo(-18 - flare, -4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Flowing kimono collar & gold obi sash
    ctx.fillStyle = '#fffdf7';
    ctx.beginPath();
    ctx.moveTo(-6, -40); ctx.lineTo(6, -40); ctx.lineTo(0, -28); ctx.closePath();
    ctx.fill();
    ctx.fillStyle = obiColor;
    ctx.fillRect(-13, -24, 26, 8);
    ctx.strokeStyle = '#92400e';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(-13, -24, 26, 8);

    // Head & Hair bun
    ctx.fillStyle = '#1c1917';
    ctx.beginPath(); ctx.arc(-9, -62, 7, 0, Math.PI * 2); ctx.fill(); // hair bun!
    ctx.fillStyle = isP1 ? '#f59e0b' : '#ec4899';
    ctx.beginPath(); ctx.arc(-6, -64, 3, 0, Math.PI * 2); ctx.fill(); // kanzashi hair pin

    ctx.fillStyle = '#ffe4c4';
    ctx.strokeStyle = '#c78b56';
    ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.arc(0, -52, 13, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

    // Hair bangs
    ctx.fillStyle = '#1c1917';
    ctx.beginPath();
    ctx.arc(0, -54, 13, Math.PI, Math.PI * 2.02);
    ctx.fill();

    // Cute eye & cheek
    ctx.fillStyle = '#1c1917';
    ctx.beginPath(); ctx.arc(5, -52, 2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(251,113,133,0.45)';
    ctx.beginPath(); ctx.ellipse(4, -47, 3.2, 2, 0, 0, Math.PI * 2); ctx.fill();

    // Live Sumi-Ink marks on player face!
    ctx.strokeStyle = '#09090b';
    ctx.fillStyle = '#09090b';
    ctx.lineWidth = 1.8;
    if (pl.ink >= 1) {
      ctx.beginPath(); ctx.moveTo(-2, -49); ctx.lineTo(3, -44); ctx.moveTo(3, -49); ctx.lineTo(-2, -44); ctx.stroke();
    }
    if (pl.ink >= 2) {
      ctx.beginPath(); ctx.arc(1, -59, 2.5, 0, Math.PI * 2); ctx.stroke();
    }
    if (pl.ink >= 3) {
      ctx.beginPath(); ctx.moveTo(-1, -43); ctx.lineTo(7, -43); ctx.stroke();
    }

    // Swinging Sleeve + Hagoita Paddle!
    const armAngle = -0.9 + Math.sin(pl.swing * Math.PI) * 1.65 - (pl.attackWindow > 0 ? 0.5 : 0);
    ctx.save();
    ctx.translate(6, -34);
    ctx.rotate(armAngle);
    // Sleeve
    ctx.fillStyle = kimonoColor;
    ctx.strokeStyle = kimonoDark;
    ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.roundRect(0, -5, 18, 13, 4); ctx.fill(); ctx.stroke();
    // Hagoita Paddle
    ctx.fillStyle = skin === 'gold' ? '#fde047' : (skin === 'ebony' ? '#1e1b4b' : (isP1 ? '#b91c1c' : '#7c3aed'));
    ctx.strokeStyle = skin === 'gold' ? '#b45309' : '#fde047';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(16, -9, 22, 16, 4);
    ctx.fill();
    ctx.stroke();

    if (pl.attackWindow > 0) {
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(28, -1, 16, -1.1, 1.1); ctx.stroke();
    }
    ctx.restore();

    ctx.restore();
  }

  function drawShuttle() {
    for (let i = 0; i < trail.length; i++) {
      const tr = trail[i];
      const a = (i + 1) / trail.length;
      ctx.fillStyle = tr.fire
        ? `rgba(249,115,22,${a * 0.45})`
        : `rgba(255,253,247,${a * 0.42})`;
      ctx.beginPath(); ctx.arc(tr.x, tr.y, 3 + a * 5, 0, Math.PI * 2); ctx.fill();
    }

    // Ground shadow
    ctx.fillStyle = 'rgba(0,0,0,0.16)';
    ctx.beginPath();
    ctx.ellipse(shuttle.x, GROUND_Y + 2, 8, 3.5, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.translate(shuttle.x, shuttle.y);
    ctx.rotate(shuttle.rot);

    const cols = shuttle.isFire ? ['#fde047', '#f97316', '#dc2626'] : ['#ef4444', '#fffdf7', '#2563eb'];
    [-0.5, 0, 0.5].forEach((ang, idx) => {
      ctx.save();
      ctx.rotate(ang);
      ctx.fillStyle = cols[idx];
      ctx.strokeStyle = '#7f1d1d';
      ctx.lineWidth = 0.9;
      ctx.beginPath(); ctx.ellipse(0, -8, 3.8, 7.5, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.restore();
    });
    ctx.fillStyle = shuttle.isFire ? '#fef08a' : '#1c1917';
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.arc(0, 1, 4.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.restore();
  }

  function drawInkPopup() {
    ctx.fillStyle = 'rgba(28, 16, 12, 0.58)';
    ctx.fillRect(0, 0, CW, CH);
    ctx.fillStyle = '#fffdf7';
    ctx.strokeStyle = '#b91c1c';
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.roundRect(105, 58, CW - 210, 198, 18); ctx.fill(); ctx.stroke();

    const loserName = inkBanner.loser === 'p1'
      ? (opts.modeId === 'pvp' ? '1P' : 'あなた')
      : (opts.modeId === 'pvp' ? '2P' : 'AI');

    // Mini face preview with ink marks
    ctx.save();
    ctx.translate(CW / 2, 146);
    ctx.fillStyle = '#ffe4e6'; ctx.strokeStyle = '#dc2626'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(0, 0, 42, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = '#1c1917'; ctx.lineWidth = 2.4;
    [-14, 14].forEach((ex) => {
      ctx.beginPath(); ctx.moveTo(ex - 4, -10); ctx.lineTo(ex + 4, -2); ctx.moveTo(ex + 4, -10); ctx.lineTo(ex - 4, -2); ctx.stroke();
    });
    ctx.strokeStyle = '#09090b'; ctx.lineWidth = 3.2; ctx.lineCap = 'round';
    if (inkBanner.inkCount >= 1) {
      ctx.beginPath(); ctx.moveTo(-26, 4); ctx.lineTo(-14, 16); ctx.moveTo(-14, 4); ctx.lineTo(-26, 16); ctx.stroke();
    }
    if (inkBanner.inkCount >= 2) {
      ctx.beginPath(); ctx.arc(0, -24, 7, 0, Math.PI * 2); ctx.stroke();
    }
    if (inkBanner.inkCount >= 3) {
      ctx.beginPath(); ctx.moveTo(-14, 10); ctx.quadraticCurveTo(0, 3, 14, 10); ctx.stroke();
    }
    if (inkBanner.inkCount >= 4) {
      ctx.fillStyle = '#09090b';
      ctx.beginPath(); ctx.arc(0, 2, 5, 0, Math.PI * 2); ctx.fill();
    }
    if (inkBanner.inkCount >= 5) {
      ctx.beginPath(); ctx.arc(20, 10, 6, 0, Math.PI * 1.7); ctx.stroke();
    }
    ctx.restore();

    ctx.fillStyle = '#b91c1c';
    ctx.font = '900 20px "Hiragino Mincho ProN", serif';
    ctx.textAlign = 'center';
    ctx.fillText('🖌️ 墨ぬり！', CW / 2, 88);
    ctx.fillStyle = '#1c1917';
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.fillText(`${loserName}：「${inkBanner.markName}」追加！`, CW / 2, 214);
    ctx.fillStyle = '#574c44';
    ctx.fillText(`${p1.score} - ${p2.score}`, CW / 2, 238);
  }

  function draw() {
    if (!ctx) return;
    ctx.save();
    if (shakeTimer > 0) {
      ctx.translate((Math.random() - 0.5) * shakePower * 2, (Math.random() - 0.5) * shakePower * 2);
    }

    drawBackground();
    drawNet();
    if (p1) drawKimonoPlayer(p1);
    if (p2) drawKimonoPlayer(p2);
    if (shuttle && phase !== 'ink') drawShuttle();

    particles.forEach((pt) => {
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2); ctx.fill();
    });
    ctx.globalAlpha = 1;

    floatTexts.forEach((ft) => {
      ctx.globalAlpha = Math.max(0, ft.life / ft.maxLife);
      ctx.font = ft.big ? '900 20px "Hiragino Mincho ProN", serif' : '900 14px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.strokeStyle = '#fffdf7'; ctx.lineWidth = 4;
      ctx.strokeText(ft.text, ft.x, ft.y);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
    });
    ctx.globalAlpha = 1;

    if (phase === 'ink' && inkBanner) drawInkPopup();
    ctx.restore();
  }

  function loop(ts) {
    if (!ctx || phase === 'done') return;
    const dt = Math.min(0.05, Math.max(0, (ts - lastTs) / 1000));
    lastTs = ts;
    update(dt);
    draw();
    rafId = requestAnimationFrame(loop);
  }

  function bindPointers() {
    const surface = containerEl.querySelector('.hane-play-view');
    if (!surface) return;

    const getScaleToCourt = () => {
      const rect = canvas.getBoundingClientRect();
      return rect.width > 0 ? CW / rect.width : 1;
    };

    const onDown = (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      // Ignore buttons, links, and floating info button
      if (e.target && e.target.closest && e.target.closest('button, a, #floating-info-btn')) return;
      e.preventDefault();
      NYGP.Audio.unlock();

      const scale = getScaleToCourt();
      let who = 'p1';
      if (opts.modeId === 'pvp') {
        const halfSplit = window.innerWidth / 2;
        who = e.clientX >= halfSplit ? 'p2' : 'p1';
      }
      const pl = who === 'p1' ? p1 : p2;
      ptrMap.set(e.pointerId, {
        who,
        startX: e.clientX,
        startY: e.clientY,
        startPlayerX: pl ? pl.x : 92,
        scale,
        moved: false
      });
      try { surface.setPointerCapture(e.pointerId); } catch (_err) {}
    };

    const onMove = (e) => {
      const st = ptrMap.get(e.pointerId);
      if (!st) return;
      const dx = e.clientX - st.startX;
      const dy = e.clientY - st.startY;
      if (Math.hypot(dx, dy) > 7) st.moved = true;
      if (st.moved) {
        const pl = st.who === 'p1' ? p1 : p2;
        if (!pl) return;
        // Relative trackpad-style drag so finger NEVER covers the player!
        const nextX = st.startPlayerX + dx * st.scale * 1.15;
        pl.targetX = st.who === 'p1'
          ? Math.max(28, Math.min(NET_X - 28, nextX))
          : Math.max(NET_X + 28, Math.min(CW - 28, nextX));
      }
    };

    const onRelease = (e) => {
      const st = ptrMap.get(e.pointerId);
      if (!st) return;
      // Short tap anywhere (outside buttons) = JUMP / MID-AIR ATTACK!
      if (!st.moved && (phase === 'playing' || phase === 'serve')) {
        jumpAndAttack(st.who);
      }
      const pl = st.who === 'p1' ? p1 : p2;
      if (pl) pl.targetX = null;
      ptrMap.delete(e.pointerId);
    };

    surface.addEventListener('pointerdown', onDown);
    surface.addEventListener('pointermove', onMove);
    surface.addEventListener('pointerup', onRelease);
    surface.addEventListener('pointercancel', onRelease);
  }

  function onKeyDown(e) {
    keys.add(e.code);
    if (!e.repeat) {
      if (['Space', 'KeyW'].includes(e.code) || (opts.modeId !== 'pvp' && e.code === 'ArrowUp')) {
        e.preventDefault();
        NYGP.Audio.unlock();
        if (phase === 'playing') jumpAndAttack('p1');
      } else if (opts.modeId === 'pvp' && ['ArrowUp', 'Enter'].includes(e.code)) {
        e.preventDefault();
        NYGP.Audio.unlock();
        if (phase === 'playing') jumpAndAttack('p2');
      }
    }
  }

  function onKeyUp(e) {
    keys.delete(e.code);
  }

  function start(container, options, callbacks) {
    unmount();
    containerEl = container;
    opts = { ...opts, ...(options || {}) };
    onFinishCallback = callbacks && callbacks.onFinish;
    onBackCallback = callbacks && callbacks.onBack;

    keys.clear();
    ptrMap.clear();
    resetPlayers();
    particles = [];
    floatTexts = [];
    maxRally = 0;
    smashCount = 0;
    hitStop = 0;
    shakeTimer = 0;
    inkBanner = null;

    NYGP.Audio.playBgm('hanetsuki');

    const p1Name = opts.modeId === 'pvp' ? '1P（左）' : 'あなた';
    const p2Name = opts.modeId === 'pvp' ? '2P（右）' : (opts.modeId === 'ai_oni' ? 'AI（鬼）' : 'AI');

    containerEl.innerHTML = `
      <div class="hane-view hane-play-view">
        <div class="hane-hud hane-side-hud">
          <div class="hane-score-chip p1-chip">
            <span class="chip-name">${p1Name}</span>
            <strong id="hs-p1-score">0</strong>
            <span class="chip-ink" id="hs-p1-ink"></span>
          </div>
          <div class="hane-rally-chip">
            <span>ラリー</span>
            <strong id="hs-rally">0</strong>
          </div>
          <div class="hane-score-chip p2-chip">
            <span class="chip-name">${p2Name}</span>
            <strong id="hs-p2-score">0</strong>
            <span class="chip-ink" id="hs-p2-ink"></span>
          </div>
        </div>

        <div class="hane-side-canvas-wrap">
          <canvas id="hane-side-canvas" aria-label="着物ジャンプ羽つき 対戦コート"></canvas>
        </div>

        <div class="daruma-btn-wrap hane-btn-wrap">
          <div class="hane-side-controls">
            <button type="button" class="btn btn-primary hane-jump-btn" id="hs-jump-btn" data-allow-rapid-tap="true">
              👘 びょーん ／ 空中アタック！（タップ / Space）
            </button>
          </div>
          <p class="hane-side-hint">画面のどこでも（ボタン以外）ドラッグで移動・タップでジャンプ＆アタック！</p>
        </div>
      </div>
    `;

    ui = {
      p1Score: containerEl.querySelector('#hs-p1-score'),
      p2Score: containerEl.querySelector('#hs-p2-score'),
      p1Ink: containerEl.querySelector('#hs-p1-ink'),
      p2Ink: containerEl.querySelector('#hs-p2-ink'),
      rally: containerEl.querySelector('#hs-rally'),
      jumpBtn: containerEl.querySelector('#hs-jump-btn')
    };

    setupCanvas();
    bindPointers();

    ui.jumpBtn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      NYGP.Audio.unlock();
      if (phase === 'playing' || phase === 'serve') jumpAndAttack('p1');
    });

    keyDownHandler = onKeyDown;
    keyUpHandler = onKeyUp;
    document.addEventListener('keydown', keyDownHandler);
    document.addEventListener('keyup', keyUpHandler);

    resetShuttle('p1');
    lastTs = performance.now();
    draw();
    rafId = requestAnimationFrame(loop);
  }

  function unmount() {
    if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
    if (roundTimer) { clearTimeout(roundTimer); roundTimer = null; }
    ptrMap.clear();
    keys.clear();
    if (keyDownHandler) { document.removeEventListener('keydown', keyDownHandler); keyDownHandler = null; }
    if (keyUpHandler) { document.removeEventListener('keyup', keyUpHandler); keyUpHandler = null; }
    containerEl = null;
    canvas = null;
    ctx = null;
    ui = {};
  }

  return { start, unmount };
})();
