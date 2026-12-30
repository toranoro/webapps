/* New Year Game Pack - Game #6: 1on1 羽つき (Hanetsuki Arcade Versus)
 * Modes:
 *   - ai_normal: 1P vs AI (ふつう)
 *   - ai_oni:    1P vs AI (おに強い!)
 *   - pvp:       2P ローカル対戦 (multi-touch top/bottom split & dual keyboard)
 * Features:
 *   - Auto-return on paddle intercept + timed SMASH (パーン!!) with hit-stop
 *   - Parabolic 3D-feel arc height & shadow, escalating rally fire trail
 *   - Hilarious Sumi-ink face painting (墨ぬり) every time someone drops the shuttle!
 *   - Honors unlocked Omikuji skin: 金の羽子板 (gold_hagoita) & 漆黒の羽子板 (ebony_hagoita)
 */
'use strict';

window.NYGP = window.NYGP || {};
NYGP.Games = NYGP.Games || {};

NYGP.Games.hanetsuki = (function () {
  const CW = 360;
  const CH = 520;
  const COURT_L = 18;
  const COURT_R = CW - 18;
  const P1_Y = CH - 56;
  const P2_Y = 56;
  const PADDLE_W = 68;
  const PADDLE_H = 14;
  const MAX_SPEED_Y = 520;

  const MODES = {
    ai_normal: {
      id: 'ai_normal',
      label: '🤖 1P vs AI（ふつう）',
      desc: 'ラリーを楽しもう！初めての羽つきにおすすめ'
    },
    ai_oni: {
      id: 'ai_oni',
      label: '🔥 1P vs AI（おに強い）',
      desc: '鋭いスマッシュ使い！勝利で限定スキン解放'
    },
    pvp: {
      id: 'pvp',
      label: '👥 2P ローカル対戦',
      desc: '1台で向かい合ってバトル！（上下タッチ／キーボード）'
    }
  };

  const INK_MARKS = [
    { id: 'x_cheek', label: 'ほっぺに×' },
    { id: 'forehead', label: 'おでこに○' },
    { id: 'mustache', label: 'ちょびヒゲ' },
    { id: 'nose', label: '鼻ポチ' },
    { id: 'swirl', label: 'グルグル' }
  ];

  let containerEl = null;
  let callbacksRef = null;
  let canvas = null;
  let ctx = null;
  let rafId = null;
  let keyDownHandler = null;
  let keyUpHandler = null;
  let roundTimer = null;

  let phase = 'ready'; // ready | serve | playing | ink | result
  let selectedView = 'side'; // 'side' (着物ジャンプ対戦) | 'top' (トップビュー従来)
  let selectedModeId = 'ai_normal';
  let targetScore = 3; // 3 or 5
  let selectedSkin = 'normal'; // normal | gold | ebony

  // Players
  let p1 = null;
  let p2 = null;
  let shuttle = null;
  let trail = [];
  let particles = [];
  let floatTexts = [];
  let rally = 0;
  let maxRally = 0;
  let smashCount = 0;
  let server = 'p1'; // who serves next
  let hitStop = 0;
  let shakeTimer = 0;
  let shakePower = 0;
  let inkBanner = null; // { loser: 'p1'|'p2', markIdx, timer }
  let lastTs = 0;

  // Input state
  const keys = new Set();
  const activePointers = new Map(); // pointerId -> 'p1'|'p2'
  let ui = {};

  function hasSkin(id) {
    const st = NYGP.Store.getState();
    return Boolean(st.skins && st.skins.unlocked && st.skins.unlocked.includes(id));
  }

  function resetPlayers() {
    p1 = { x: CW / 2, y: P1_Y, score: 0, ink: 0, swing: 0, smashWindow: 0, side: 'p1' };
    p2 = { x: CW / 2, y: P2_Y, score: 0, ink: 0, swing: 0, smashWindow: 0, side: 'p2' };
  }

  function resetShuttle(nextServer) {
    server = nextServer;
    shuttle = {
      x: nextServer === 'p1' ? p1.x : p2.x,
      y: nextServer === 'p1' ? P1_Y - 26 : P2_Y + 26,
      vx: 0,
      vy: 0,
      z: 0, // simulated arc height
      rot: 0,
      isFire: false,
      lastHitter: nextServer
    };
    trail = [];
    rally = 0;
    phase = 'serve';
    updateHud();

    if (roundTimer) clearTimeout(roundTimer);
    roundTimer = setTimeout(() => {
      if (phase !== 'serve') return;
      launchServe(nextServer);
    }, 950);
  }

  function launchServe(who) {
    phase = 'playing';
    const dirY = who === 'p1' ? -1 : 1;
    const vx = (Math.random() - 0.5) * 140;
    shuttle.x = who === 'p1' ? p1.x : p2.x;
    shuttle.y = who === 'p1' ? P1_Y - 22 : P2_Y + 22;
    shuttle.vx = vx;
    shuttle.vy = dirY * 250;
    shuttle.isFire = false;
    shuttle.lastHitter = who;
    if (who === 'p1') p1.swing = 1.0;
    else p2.swing = 1.0;
    NYGP.Audio.haneServe();
    spawnFloat(shuttle.x, shuttle.y + dirY * 24, 'サーブ！', '#0369a1');
  }

  function spawnParticles(x, y, color, count, speed) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = (0.3 + Math.random() * 0.9) * (speed || 150);
      particles.push({
        x, y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        r: 2 + Math.random() * 4,
        color,
        life: 0.3 + Math.random() * 0.3,
        maxLife: 0.6
      });
    }
  }

  function spawnFloat(x, y, text, color, big) {
    floatTexts.push({ x, y, text, color, big: Boolean(big), life: 0.78, maxLife: 0.78 });
  }

  function triggerSwing(who) {
    const p = who === 'p1' ? p1 : p2;
    if (!p) return;
    p.swing = 1.0;
    p.smashWindow = 0.24;
  }

  function setupCanvas() {
    canvas = containerEl.querySelector('#hane-canvas');
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = CW * dpr;
    canvas.height = CH * dpr;
    ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  // ---------- Game Logic ----------
  function handlePaddleHit(player, isSmash) {
    rally += 1;
    if (rally > maxRally) maxRally = rally;
    player.swing = 1.0;
    player.smashWindow = 0;

    // Where on the paddle it struck (-1..1) controls outgoing horizontal angle!
    const offset = Math.max(-1, Math.min(1, (shuttle.x - player.x) / (PADDLE_W / 2)));
    const speedBoost = Math.min(MAX_SPEED_Y, 255 + rally * 20);
    const outSpeedY = isSmash ? Math.min(MAX_SPEED_Y + 60, speedBoost * 1.24) : speedBoost;
    const dirY = player.side === 'p1' ? -1 : 1;

    shuttle.vy = dirY * outSpeedY;
    shuttle.vx = offset * (isSmash ? 285 : 210) + (Math.random() - 0.5) * 32;
    shuttle.y = player.side === 'p1' ? P1_Y - 18 : P2_Y + 18;
    shuttle.isFire = isSmash || rally >= 8;
    shuttle.lastHitter = player.side;

    if (isSmash) {
      if (player.side === 'p1') smashCount += 1;
      hitStop = 0.048;
      shakeTimer = 0.14;
      shakePower = 6;
      NYGP.Audio.haneSmash();
      spawnParticles(shuttle.x, shuttle.y, '#fde047', 16, 210);
      spawnFloat(shuttle.x, shuttle.y + dirY * 22, 'パーン！強打！', '#b45309', true);
    } else {
      shakeTimer = 0.06;
      shakePower = 2.5;
      NYGP.Audio.haneHit(rally);
      const pColor = player.side === 'p1' && selectedSkin === 'gold' ? '#fde047' : '#fffdf7';
      spawnParticles(shuttle.x, shuttle.y, pColor, 7, 110);
      spawnFloat(shuttle.x, shuttle.y + dirY * 18, rally >= 8 ? `カン！(${rally})` : 'カン！', '#991b1b', false);
    }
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
    shakeTimer = 0.25;
    shakePower = 8;
    NYGP.Audio.haneInk();

    inkBanner = {
      loser: loserSide,
      winner: winnerSide,
      inkCount: loser.ink,
      markName: INK_MARKS[(loser.ink - 1) % INK_MARKS.length].label
    };
    spawnFloat(CW / 2, CH / 2, `${loserSide === 'p1' ? (selectedModeId === 'pvp' ? '1P' : 'あなた') : (selectedModeId === 'pvp' ? '2P' : 'AI')}に墨ぬり！`, '#1c1917', true);
    updateHud();

    if (roundTimer) clearTimeout(roundTimer);
    roundTimer = setTimeout(() => {
      inkBanner = null;
      if (winner.score >= targetScore) {
        finishMatch(winnerSide);
      } else {
        resetShuttle(loserSide);
      }
    }, 1450);
  }

  function updateAI(dt) {
    const isOni = selectedModeId === 'ai_oni';
    const maxMove = isOni ? 285 : 195;
    let targetX = CW / 2;

    if (shuttle.vy < 0) {
      // Simple lookahead when shuttle heads toward AI
      const errorMargin = isOni ? 12 : 34;
      const bias = Math.sin(performance.now() * 0.004) * errorMargin;
      targetX = shuttle.x + shuttle.vx * (isOni ? 0.14 : 0.08) + bias;
      // AI occasionally prepares a Smash!
      const distY = shuttle.y - P2_Y;
      if (distY > 0 && distY < 58 && Math.abs(shuttle.x - p2.x) < PADDLE_W * 0.55) {
        if (Math.random() < (isOni ? 0.55 : 0.18)) {
          p2.smashWindow = 0.2;
        }
      }
    }

    const dx = targetX - p2.x;
    const step = Math.sign(dx) * Math.min(Math.abs(dx), maxMove * dt);
    p2.x = Math.max(COURT_L + PADDLE_W / 2, Math.min(COURT_R - PADDLE_W / 2, p2.x + step));
  }

  function update(dt) {
    if (hitStop > 0) {
      hitStop -= dt;
      return;
    }

    if (shakeTimer > 0) shakeTimer = Math.max(0, shakeTimer - dt);
    if (p1.swing > 0) p1.swing = Math.max(0, p1.swing - dt * 5.2);
    if (p2.swing > 0) p2.swing = Math.max(0, p2.swing - dt * 5.2);
    if (p1.smashWindow > 0) p1.smashWindow = Math.max(0, p1.smashWindow - dt);
    if (p2.smashWindow > 0) p2.smashWindow = Math.max(0, p2.smashWindow - dt);

    // Keyboard movement (P1: A/D, P2 or solo P1: Arrows)
    const moveSpeed = 340;
    const p1Left = keys.has('KeyA') || (selectedModeId !== 'pvp' && keys.has('ArrowLeft'));
    const p1Right = keys.has('KeyD') || (selectedModeId !== 'pvp' && keys.has('ArrowRight'));
    if (p1Left) p1.x -= moveSpeed * dt;
    if (p1Right) p1.x += moveSpeed * dt;
    p1.x = Math.max(COURT_L + PADDLE_W / 2, Math.min(COURT_R - PADDLE_W / 2, p1.x));

    if (selectedModeId === 'pvp') {
      if (keys.has('ArrowLeft')) p2.x -= moveSpeed * dt;
      if (keys.has('ArrowRight')) p2.x += moveSpeed * dt;
      p2.x = Math.max(COURT_L + PADDLE_W / 2, Math.min(COURT_R - PADDLE_W / 2, p2.x));
    } else if (phase === 'playing' || phase === 'serve') {
      updateAI(dt);
    }

    if (phase === 'serve') {
      shuttle.x = server === 'p1' ? p1.x : p2.x;
      shuttle.y = server === 'p1' ? P1_Y - 26 : P2_Y + 26;
      shuttle.z = 0.25;
    } else if (phase === 'playing') {
      shuttle.x += shuttle.vx * dt;
      shuttle.y += shuttle.vy * dt;
      shuttle.rot += dt * (shuttle.isFire ? 18 : 9);

      // Parabolic Z height: highest in the middle of court
      const normY = (shuttle.y - P2_Y) / (P1_Y - P2_Y);
      shuttle.z = Math.max(0, Math.sin(Math.max(0, Math.min(1, normY)) * Math.PI));

      // Wall bounce left/right
      if (shuttle.x < COURT_L + 10) {
        shuttle.x = COURT_L + 10;
        shuttle.vx = Math.abs(shuttle.vx) * 0.96;
      } else if (shuttle.x > COURT_R - 10) {
        shuttle.x = COURT_R - 10;
        shuttle.vx = -Math.abs(shuttle.vx) * 0.96;
      }

      // Trail history
      trail.push({ x: shuttle.x, y: shuttle.y, fire: shuttle.isFire });
      if (trail.length > 10) trail.shift();

      // P1 paddle intercept
      if (shuttle.vy > 0 && shuttle.y >= P1_Y - 18 && shuttle.y <= P1_Y + 14) {
        if (Math.abs(shuttle.x - p1.x) <= PADDLE_W / 2 + 12) {
          handlePaddleHit(p1, p1.smashWindow > 0);
        }
      }

      // P2 paddle intercept
      if (shuttle.vy < 0 && shuttle.y <= P2_Y + 18 && shuttle.y >= P2_Y - 14) {
        if (Math.abs(shuttle.x - p2.x) <= PADDLE_W / 2 + 12) {
          handlePaddleHit(p2, p2.smashWindow > 0);
        }
      }

      // Missed! Out past baseline
      if (shuttle.y > CH + 12) {
        scorePoint('p2');
      } else if (shuttle.y < -12) {
        scorePoint('p1');
      }
    }

    // Particles & floating texts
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
      ft.y -= 32 * dt;
      if (ft.life <= 0) floatTexts.splice(i, 1);
    }
  }

  // ---------- Drawing Helpers ----------
  function drawFaceAvatar(cx, cy, r, inkCount, label, isLoser) {
    ctx.save();
    ctx.translate(cx, cy);

    // Face circle
    ctx.fillStyle = isLoser ? '#ffe4e6' : '#fff0db';
    ctx.strokeStyle = isLoser ? '#dc2626' : '#b45309';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

    // Eyes
    ctx.fillStyle = '#1c1917';
    if (isLoser) {
      ctx.lineWidth = 2.4; ctx.strokeStyle = '#1c1917';
      [-r * 0.34, r * 0.34].forEach((ex) => {
        ctx.beginPath(); ctx.moveTo(ex - 4, -r * 0.18 - 4); ctx.lineTo(ex + 4, -r * 0.18 + 4); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(ex + 4, -r * 0.18 - 4); ctx.lineTo(ex - 4, -r * 0.18 + 4); ctx.stroke();
      });
    } else {
      ctx.beginPath(); ctx.arc(-r * 0.34, -r * 0.18, r * 0.1, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(r * 0.34, -r * 0.18, r * 0.1, 0, Math.PI * 2); ctx.fill();
    }

    // Mouth
    ctx.strokeStyle = '#991b1b';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    if (isLoser) ctx.arc(0, r * 0.42, r * 0.22, Math.PI, 0, false);
    else ctx.arc(0, r * 0.24, r * 0.22, 0, Math.PI, false);
    ctx.stroke();

    // Progressive Sumi-Ink marks!!
    ctx.strokeStyle = '#09090b';
    ctx.fillStyle = '#09090b';
    ctx.lineWidth = Math.max(2.4, r * 0.1);
    ctx.lineCap = 'round';
    if (inkCount >= 1) {
      // × on left cheek
      const mx = -r * 0.52, my = r * 0.18, d = r * 0.16;
      ctx.beginPath(); ctx.moveTo(mx - d, my - d); ctx.lineTo(mx + d, my + d); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(mx + d, my - d); ctx.lineTo(mx - d, my + d); ctx.stroke();
    }
    if (inkCount >= 2) {
      // ○ on forehead
      ctx.beginPath(); ctx.arc(0, -r * 0.58, r * 0.16, 0, Math.PI * 2); ctx.stroke();
    }
    if (inkCount >= 3) {
      // Mustache
      ctx.beginPath(); ctx.moveTo(-r * 0.36, r * 0.14); ctx.quadraticCurveTo(0, r * 0.02, r * 0.36, r * 0.14); ctx.stroke();
    }
    if (inkCount >= 4) {
      // Nose dot
      ctx.beginPath(); ctx.arc(0, r * 0.02, r * 0.12, 0, Math.PI * 2); ctx.fill();
    }
    if (inkCount >= 5) {
      // Right cheek swirl
      ctx.beginPath(); ctx.arc(r * 0.5, r * 0.18, r * 0.15, 0, Math.PI * 1.7); ctx.stroke();
    }

    if (label) {
      ctx.fillStyle = '#1c1917';
      ctx.font = 'bold 12px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(label, 0, r + 16);
    }
    ctx.restore();
  }

  function drawPaddle(player, isTop) {
    const skin = isTop ? 'normal' : selectedSkin;
    const swingOff = Math.sin(player.swing * Math.PI) * (isTop ? 14 : -14);
    const py = player.y + swingOff;

    ctx.save();
    ctx.translate(player.x, py);

    // Handle sticking outward
    ctx.fillStyle = '#b45309';
    ctx.strokeStyle = '#451a03';
    ctx.lineWidth = 2;
    ctx.fillRect(-5, isTop ? -PADDLE_H / 2 - 14 : PADDLE_H / 2, 10, 14);
    ctx.strokeRect(-5, isTop ? -PADDLE_H / 2 - 14 : PADDLE_H / 2, 10, 14);

    // Hagoita Paddle body
    ctx.beginPath();
    ctx.roundRect(-PADDLE_W / 2, -PADDLE_H / 2, PADDLE_W, PADDLE_H, 6);
    if (skin === 'gold') {
      const g = ctx.createLinearGradient(-PADDLE_W / 2, 0, PADDLE_W / 2, 0);
      g.addColorStop(0, '#b45309'); g.addColorStop(0.5, '#fde047'); g.addColorStop(1, '#d97706');
      ctx.fillStyle = g;
      ctx.strokeStyle = '#fef9c3';
    } else if (skin === 'ebony') {
      ctx.fillStyle = '#1e1b4b';
      ctx.strokeStyle = '#c4b5fd';
    } else {
      ctx.fillStyle = isTop ? '#7c3aed' : '#b91c1c';
      ctx.strokeStyle = '#fde047';
    }
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // Smash ready glow ring
    if (player.smashWindow > 0) {
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(-PADDLE_W / 2 - 4, -PADDLE_H / 2 - 4, PADDLE_W + 8, PADDLE_H + 8, 9);
      ctx.stroke();
    }

    ctx.restore();
  }

  function drawShuttle() {
    // Trail
    for (let i = 0; i < trail.length; i++) {
      const tr = trail[i];
      const a = (i + 1) / trail.length;
      ctx.fillStyle = tr.fire
        ? `rgba(249, 115, 22, ${a * 0.45})`
        : `rgba(255, 253, 247, ${a * 0.4})`;
      ctx.beginPath();
      ctx.arc(tr.x, tr.y, 4 + a * 6, 0, Math.PI * 2);
      ctx.fill();
    }

    // Ground shadow for 3D arc feel
    ctx.fillStyle = 'rgba(0, 0, 0, 0.16)';
    ctx.beginPath();
    ctx.ellipse(shuttle.x, shuttle.y + 8 + shuttle.z * 14, 9, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Shuttlecock (羽根 + 無患子の玉)
    const scale = 1 + shuttle.z * 0.34;
    ctx.save();
    ctx.translate(shuttle.x, shuttle.y - shuttle.z * 8);
    ctx.scale(scale, scale);
    ctx.rotate(shuttle.rot);

    // 3 colorful feathers
    const fColors = shuttle.isFire ? ['#fde047', '#f97316', '#dc2626'] : ['#ef4444', '#ffffff', '#3b82f6'];
    [-0.55, 0, 0.55].forEach((ang, idx) => {
      ctx.save();
      ctx.rotate(ang);
      ctx.fillStyle = fColors[idx];
      ctx.strokeStyle = '#7f1d1d';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.ellipse(0, -10, 4.5, 9, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    });

    // Black mukuroji seed base
    ctx.fillStyle = shuttle.isFire ? '#fef08a' : '#1c1917';
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, 1, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.restore();
  }

  function drawCourt() {
    // Warm traditional courtyard gradient
    const g = ctx.createLinearGradient(0, 0, 0, CH);
    g.addColorStop(0, '#f5e6c8');
    g.addColorStop(0.5, '#fdf5e6');
    g.addColorStop(1, '#f3dfbe');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, CW, CH);

    // Wood border walls (kouhaku accents)
    ctx.fillStyle = '#991b1b';
    ctx.fillRect(0, 0, COURT_L, CH);
    ctx.fillRect(COURT_R, 0, CW - COURT_R, CH);
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(COURT_L - 3, 0, 3, CH);
    ctx.fillRect(COURT_R, 0, 3, CH);

    // Center dividing court line & festive emblem
    ctx.strokeStyle = 'rgba(185, 28, 28, 0.35)';
    ctx.lineWidth = 2.5;
    ctx.setLineDash([8, 8]);
    ctx.beginPath(); ctx.moveTo(COURT_L, CH / 2); ctx.lineTo(COURT_R, CH / 2); ctx.stroke();
    ctx.setLineDash([]);

    ctx.strokeStyle = 'rgba(217, 119, 6, 0.28)';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(CW / 2, CH / 2, 46, 0, Math.PI * 2); ctx.stroke();

    if (rally >= 3 && phase === 'playing') {
      ctx.fillStyle = rally >= 8 ? 'rgba(217, 119, 6, 0.3)' : 'rgba(185, 28, 28, 0.16)';
      ctx.font = '900 32px "Hiragino Mincho ProN", serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`${rally}`, CW / 2, CH / 2 - 4);
      ctx.font = 'bold 11px system-ui, sans-serif';
      ctx.fillText('RALLY', CW / 2, CH / 2 + 20);
    }

    // Strike guide lines
    ctx.strokeStyle = 'rgba(124, 58, 237, 0.18)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(COURT_L, P2_Y); ctx.lineTo(COURT_R, P2_Y); ctx.stroke();
    ctx.strokeStyle = 'rgba(185, 28, 28, 0.2)';
    ctx.beginPath(); ctx.moveTo(COURT_L, P1_Y); ctx.lineTo(COURT_R, P1_Y); ctx.stroke();
  }

  function draw() {
    if (!ctx) return;
    ctx.save();
    if (shakeTimer > 0) {
      ctx.translate((Math.random() - 0.5) * shakePower * 2, (Math.random() - 0.5) * shakePower * 2);
    }

    drawCourt();
    if (p2) drawPaddle(p2, true);
    if (p1) drawPaddle(p1, false);
    if (shuttle && phase !== 'ink') drawShuttle();

    // Particles
    particles.forEach((pt) => {
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2); ctx.fill();
    });
    ctx.globalAlpha = 1;

    // Floating callouts
    floatTexts.forEach((ft) => {
      ctx.globalAlpha = Math.max(0, ft.life / ft.maxLife);
      ctx.font = ft.big ? '900 22px "Hiragino Mincho ProN", serif' : '900 15px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.strokeStyle = '#fffdf7';
      ctx.lineWidth = 4;
      ctx.strokeText(ft.text, ft.x, ft.y);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
    });
    ctx.globalAlpha = 1;

    // Dramatic Sumi-Ink Face Painting Overlay!
    if (phase === 'ink' && inkBanner) {
      ctx.fillStyle = 'rgba(28, 16, 12, 0.62)';
      ctx.fillRect(0, 0, CW, CH);

      ctx.fillStyle = '#fffdf7';
      ctx.strokeStyle = '#b91c1c';
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.roundRect(42, 130, CW - 84, 250, 20); ctx.fill(); ctx.stroke();

      const loserLabel = inkBanner.loser === 'p1'
        ? (selectedModeId === 'pvp' ? '1P' : 'あなた')
        : (selectedModeId === 'pvp' ? '2P' : 'AI');
      drawFaceAvatar(CW / 2, 232, 56, inkBanner.inkCount, '', true);

      ctx.fillStyle = '#b91c1c';
      ctx.font = '900 22px "Hiragino Mincho ProN", serif';
      ctx.textAlign = 'center';
      ctx.fillText(`🖌️ 墨ぬり！`, CW / 2, 164);

      ctx.fillStyle = '#1c1917';
      ctx.font = 'bold 16px system-ui, sans-serif';
      ctx.fillText(`${loserLabel}：「${inkBanner.markName}」追加！`, CW / 2, 326);
      ctx.font = 'bold 14px system-ui, sans-serif';
      ctx.fillStyle = '#574c44';
      ctx.fillText(`${p1.score} - ${p2.score}`, CW / 2, 354);
    }

    ctx.restore();
  }

  function loop(ts) {
    if (!ctx || phase === 'ready' || phase === 'result') return;
    const dt = Math.min(0.05, Math.max(0, (ts - lastTs) / 1000));
    lastTs = ts;
    update(dt);
    draw();
    rafId = requestAnimationFrame(loop);
  }

  function updateHud() {
    if (!ui.p1Score) return;
    ui.p1Score.textContent = String(p1.score);
    ui.p2Score.textContent = String(p2.score);
    ui.rally.textContent = String(rally);
    ui.p1Ink.textContent = p1.ink > 0 ? `🖌️${p1.ink}` : '';
    ui.p2Ink.textContent = p2.ink > 0 ? `🖌️${p2.ink}` : '';
  }

  function renderReady() {
    const state = NYGP.Store.getState();
    const best = state.highScores.hanetsuki || 0;
    const hasGold = hasSkin('gold_hagoita');
    const hasEbony = hasSkin('ebony_hagoita');
    if (selectedSkin === 'gold' && !hasGold) selectedSkin = 'normal';
    if (selectedSkin === 'ebony' && !hasEbony) selectedSkin = 'normal';

    const modeBtns = Object.values(MODES).map((m) => `
      <button type="button" class="mode-pill ${m.id === selectedModeId ? 'active' : ''}" data-mode="${m.id}">
        <span class="mode-name">${m.label}</span>
        <span class="mode-desc">${m.desc}</span>
      </button>
    `).join('');

    containerEl.innerHTML = `
      <div class="hane-view hane-ready-view" data-scroll-area="true">
        <div class="mochi-ready-card hane-card">
          <p class="hero-kicker">対戦アクション（目玉！）</p>
          <h1 class="mochi-title">1on1 羽つき！</h1>
          <p class="mochi-lead">
            ${selectedView === 'side'
              ? '着物姿で<strong>ドラッグ移動＆タップでジャンプ強打！</strong>ポーンと放物線ラリー！'
              : '羽子板をスライドして打ち合い、タイミングよく<strong>強打（スマッシュ）</strong>！'}<br>
            落としたら顔に<strong>🖌️ 墨ぬり</strong>のお仕置きだ！
          </p>
          <div class="mochi-best-chip">🏆 最長ラリー記録：<strong>${best}</strong> 回</div>

          <div class="style-switch" role="tablist" aria-label="視点モード選択">
            <button type="button" class="style-tab ${selectedView === 'side' ? 'active' : ''}" data-view="side">👘 サイドビュー（ジャンプ）</button>
            <button type="button" class="style-tab ${selectedView === 'top' ? 'active' : ''}" data-view="top">🎾 トップビュー（従来）</button>
          </div>

          <div class="skin-toggle-bar">
            <span>勝負：</span>
            <button type="button" class="link-btn ${targetScore === 3 ? 'is-selected' : ''}" data-target="3">3本先取</button>
            <button type="button" class="link-btn ${targetScore === 5 ? 'is-selected' : ''}" data-target="5">5本先取</button>
          </div>

          ${(hasGold || hasEbony) ? `
            <div class="skin-toggle-bar">
              <span>羽子板：</span>
              <button type="button" class="link-btn ${selectedSkin === 'normal' ? 'is-selected' : ''}" data-skin="normal">紅（通常）</button>
              ${hasGold ? `<button type="button" class="link-btn ${selectedSkin === 'gold' ? 'is-selected' : ''}" data-skin="gold">🏆 金の羽子板</button>` : ''}
              ${hasEbony ? `<button type="button" class="link-btn ${selectedSkin === 'ebony' ? 'is-selected' : ''}" data-skin="ebony">🖤 漆黒の羽子板</button>` : ''}
            </div>
          ` : ''}

          <div class="mochi-mode-list">${modeBtns}</div>

          <button type="button" class="btn btn-primary mochi-start-btn" id="hane-start-btn">
            🏸 試合開始！
          </button>

          <p class="mochi-key-tip">
            ${selectedView === 'side'
              ? `1P（左）：ドラッグ移動／タップでジャンプ強打（<code>A</code><code>D</code> + <code>Space</code>/<code>W</code>）${selectedModeId === 'pvp' ? '<br>2P（右）：右半分ドラッグ／タップ（<code>←</code><code>→</code> + <code>↑</code>/<code>Enter</code>）' : ''}`
              : `1P：ドラッグ / <code>A</code><code>D</code> / <code>←</code><code>→</code> ＋ <code>Space</code>強打${selectedModeId === 'pvp' ? '<br>2P（上側）：上半分ドラッグ / <code>←</code><code>→</code> ＋ <code>Enter</code>強打' : ''}`}
          </p>
        </div>
      </div>
    `;

    containerEl.querySelectorAll('[data-view]').forEach((b) => {
      b.addEventListener('click', () => {
        NYGP.Audio.unlock(); NYGP.Audio.tap();
        selectedView = b.dataset.view;
        renderReady();
      });
    });
    containerEl.querySelectorAll('[data-mode]').forEach((b) => {
      b.addEventListener('click', () => {
        NYGP.Audio.unlock(); NYGP.Audio.tap();
        selectedModeId = b.dataset.mode;
        renderReady();
      });
    });
    containerEl.querySelectorAll('[data-target]').forEach((b) => {
      b.addEventListener('click', () => {
        NYGP.Audio.unlock(); NYGP.Audio.tap();
        targetScore = Number(b.dataset.target);
        renderReady();
      });
    });
    containerEl.querySelectorAll('[data-skin]').forEach((b) => {
      b.addEventListener('click', () => {
        NYGP.Audio.unlock(); NYGP.Audio.tap();
        selectedSkin = b.dataset.skin;
        renderReady();
      });
    });
    containerEl.querySelector('#hane-start-btn').addEventListener('click', () => {
      NYGP.Audio.unlock();
      startMatch();
    });
  }

  function startMatch() {
    if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
    if (roundTimer) { clearTimeout(roundTimer); roundTimer = null; }
    if (NYGP.Games.hanetsuki_side) NYGP.Games.hanetsuki_side.unmount();
    activePointers.clear();
    keys.clear();

    if (selectedView === 'side' && NYGP.Games.hanetsuki_side) {
      phase = 'playing_side';
      NYGP.Games.hanetsuki_side.start(
        containerEl,
        { modeId: selectedModeId, targetScore, skin: selectedSkin },
        {
          onFinish: (res) => {
            p1 = { score: res.p1Score, ink: res.p1Ink };
            p2 = { score: res.p2Score, ink: res.p2Ink };
            maxRally = res.maxRally;
            smashCount = res.smashCount;
            finishMatch(res.winnerSide);
          },
          onBack: () => {
            if (callbacksRef && callbacksRef.onBack) callbacksRef.onBack();
          }
        }
      );
      return;
    }

    resetPlayers();
    particles = [];
    floatTexts = [];
    maxRally = 0;
    smashCount = 0;
    hitStop = 0;
    shakeTimer = 0;
    inkBanner = null;

    NYGP.Audio.playBgm('hanetsuki');

    const p2Name = selectedModeId === 'pvp' ? '2P（上）' : (selectedModeId === 'ai_oni' ? 'AI（鬼）' : 'AI');
    const p1Name = selectedModeId === 'pvp' ? '1P（下）' : 'あなた';

    containerEl.innerHTML = `
      <div class="hane-view hane-play-view">
        <div class="hane-hud">
          <div class="hane-score-chip p2-chip">
            <span class="chip-name">${p2Name}</span>
            <strong id="hane-p2-score">0</strong>
            <span class="chip-ink" id="hane-p2-ink"></span>
          </div>
          <div class="hane-rally-chip">
            <span>ラリー</span>
            <strong id="hane-rally">0</strong>
          </div>
          <div class="hane-score-chip p1-chip">
            <span class="chip-name">${p1Name}</span>
            <strong id="hane-p1-score">0</strong>
            <span class="chip-ink" id="hane-p1-ink"></span>
          </div>
        </div>

        <div class="hane-canvas-wrap" id="hane-canvas-wrap">
          <canvas id="hane-canvas" aria-label="1on1 羽つきゲーム画面"></canvas>
        </div>

        <div class="daruma-btn-wrap hane-btn-wrap">
          <button
            type="button"
            class="btn btn-primary hane-smash-btn"
            id="hane-p1-smash"
            data-allow-rapid-tap="true"
          >
            🔥 強打スマッシュ！（Space / タップ）
          </button>
        </div>
      </div>
    `;

    ui = {
      p1Score: containerEl.querySelector('#hane-p1-score'),
      p2Score: containerEl.querySelector('#hane-p2-score'),
      p1Ink: containerEl.querySelector('#hane-p1-ink'),
      p2Ink: containerEl.querySelector('#hane-p2-ink'),
      rally: containerEl.querySelector('#hane-rally'),
      smashBtn: containerEl.querySelector('#hane-p1-smash'),
      canvasWrap: containerEl.querySelector('#hane-canvas-wrap')
    };

    setupCanvas();
    bindCanvasPointers();

    ui.smashBtn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      NYGP.Audio.unlock();
      triggerSwing('p1');
    });

    resetShuttle('p1');
    lastTs = performance.now();
    draw();
    rafId = requestAnimationFrame(loop);
  }

  function bindCanvasPointers() {
    const moveToClientX = (playerSide, clientX) => {
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      const x = ((clientX - rect.left) / rect.width) * CW;
      const clamped = Math.max(COURT_L + PADDLE_W / 2, Math.min(COURT_R - PADDLE_W / 2, x));
      if (playerSide === 'p1') p1.x = clamped;
      else p2.x = clamped;
    };

    canvas.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      e.preventDefault();
      NYGP.Audio.unlock();
      const rect = canvas.getBoundingClientRect();
      const isTopHalf = (e.clientY - rect.top) < rect.height / 2;
      const who = (selectedModeId === 'pvp' && isTopHalf) ? 'p2' : 'p1';
      activePointers.set(e.pointerId, who);
      moveToClientX(who, e.clientX);
      triggerSwing(who);
      try { canvas.setPointerCapture(e.pointerId); } catch (_err) {}
    });

    canvas.addEventListener('pointermove', (e) => {
      const who = activePointers.get(e.pointerId);
      if (who) {
        moveToClientX(who, e.clientX);
      } else if (e.pointerType === 'mouse' && selectedModeId !== 'pvp' && phase === 'playing') {
        moveToClientX('p1', e.clientX);
      }
    });

    const release = (e) => {
      activePointers.delete(e.pointerId);
    };
    canvas.addEventListener('pointerup', release);
    canvas.addEventListener('pointercancel', release);
  }

  function renderResultFaceSvg(inkCount, label, isWinner) {
    let marks = '';
    if (inkCount >= 1) marks += '<path d="M22,42 L34,54 M34,42 L22,54" stroke="#09090b" stroke-width="4" stroke-linecap="round"/>';
    if (inkCount >= 2) marks += '<circle cx="48" cy="24" r="7" fill="none" stroke="#09090b" stroke-width="4"/>';
    if (inkCount >= 3) marks += '<path d="M32,56 Q48,48 64,56" fill="none" stroke="#09090b" stroke-width="4" stroke-linecap="round"/>';
    if (inkCount >= 4) marks += '<circle cx="48" cy="48" r="5" fill="#09090b"/>';
    if (inkCount >= 5) marks += '<path d="M68,42 A6,6 0 1,1 62,48" fill="none" stroke="#09090b" stroke-width="4" stroke-linecap="round"/>';

    const eyes = isWinner
      ? '<circle cx="34" cy="40" r="4" fill="#1c1917"/><circle cx="62" cy="40" r="4" fill="#1c1917"/>'
      : '<path d="M30,36 L38,44 M38,36 L30,44 M58,36 L66,44 M66,36 L58,44" stroke="#1c1917" stroke-width="3"/>';

    const mouth = isWinner
      ? '<path d="M36,60 Q48,70 60,60" fill="none" stroke="#991b1b" stroke-width="3.2" stroke-linecap="round"/>'
      : '<path d="M36,66 Q48,58 60,66" fill="none" stroke="#991b1b" stroke-width="3.2" stroke-linecap="round"/>';

    return `
      <div class="hane-result-avatar ${isWinner ? 'is-win' : 'is-lose'}">
        <svg viewBox="0 0 96 96" width="84" height="84" aria-hidden="true">
          <circle cx="48" cy="48" r="38" fill="${isWinner ? '#fff3d6' : '#ffe4e6'}" stroke="${isWinner ? '#d97706' : '#dc2626'}" stroke-width="4"/>
          ${eyes}${mouth}${marks}
        </svg>
        <div class="avatar-name">${label}</div>
        <div class="avatar-ink">墨 ${inkCount} カ所</div>
      </div>
    `;
  }

  function finishMatch(winnerSide) {
    if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
    if (roundTimer) { clearTimeout(roundTimer); roundTimer = null; }
    if (NYGP.Games.hanetsuki_side) NYGP.Games.hanetsuki_side.unmount();
    phase = 'result';

    const p1Win = winnerSide === 'p1';
    NYGP.Store.setHighScore('hanetsuki', maxRally);
    NYGP.Store.incrementPlayCount('hanetsuki');

    const coinGain = Math.max(8, (p1Win ? 26 : 12) + maxRally * 2 + smashCount * 2);
    NYGP.Store.addCoins(coinGain);

    const newly = [];
    if (maxRally >= 10 && NYGP.Store.unlockSkin('ebony_hagoita')) newly.push('ebony_hagoita');
    if (p1Win && selectedModeId === 'ai_oni' && NYGP.Store.unlockSkin('sumi_brush')) newly.push('sumi_brush');

    NYGP.Audio.playBgm(p1Win || selectedModeId === 'pvp' ? 'result' : 'gameover', { forceRestart: true });
    if (p1Win || selectedModeId === 'pvp') NYGP.Audio.haneWin();
    if (newly.length > 0) setTimeout(() => NYGP.Audio.skinUnlock(), 550);

    const p1Name = selectedModeId === 'pvp' ? '1P' : 'あなた';
    const p2Name = selectedModeId === 'pvp' ? '2P' : (selectedModeId === 'ai_oni' ? 'AI（鬼）' : 'AI');
    const winLabel = p1Win ? p1Name : p2Name;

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

    const state = NYGP.Store.getState();

    containerEl.innerHTML = `
      <div class="hane-view hane-ready-view" data-scroll-area="true">
        <div class="mochi-result-card hane-card">
          <div class="result-reason-badge ${p1Win ? 'badge-clear' : 'badge-out'}">
            🏆 勝負あり！${winLabel} の勝利！！
          </div>

          <div class="hane-result-faces">
            ${renderResultFaceSvg(p1.ink, `${p1Name}（${p1.score}点）`, p1Win)}
            <div class="hane-vs">VS</div>
            ${renderResultFaceSvg(p2.ink, `${p2Name}（${p2.score}点）`, !p1Win)}
          </div>

          ${unlockHtml}

          <div class="result-stats-grid">
            <div class="res-stat"><span>最長ラリー</span><strong>${maxRally} 回</strong></div>
            <div class="res-stat"><span>強打スマッシュ</span><strong>${smashCount} 回</strong></div>
            <div class="res-stat"><span>ラリー記録</span><strong>${state.highScores.hanetsuki || maxRally} 回</strong></div>
            <div class="res-stat"><span>獲得コイン</span><strong class="coin-gain">+${coinGain} 🪙</strong></div>
          </div>

          <div class="result-actions">
            <button type="button" class="btn btn-primary" id="hane-retry-btn">🔄 もう一勝負！</button>
            <button type="button" class="btn btn-secondary" id="hane-mode-btn">⚙️ 対戦設定へ</button>
            <button type="button" class="btn btn-outline" id="hane-portal-btn">← ポータルへ戻る</button>
          </div>
        </div>
      </div>
    `;

    containerEl.querySelector('#hane-retry-btn').addEventListener('click', () => {
      NYGP.Audio.unlock();
      startMatch();
    });
    containerEl.querySelector('#hane-mode-btn').addEventListener('click', () => {
      NYGP.Audio.unlock(); NYGP.Audio.tap();
      phase = 'ready';
      NYGP.Audio.playBgm('hanetsuki');
      renderReady();
    });
    containerEl.querySelector('#hane-portal-btn').addEventListener('click', () => {
      NYGP.Audio.unlock(); NYGP.Audio.tap();
      if (callbacksRef && callbacksRef.onBack) callbacksRef.onBack();
    });
  }

  function onKeyDown(e) {
    if (phase === 'playing_side') return;
    keys.add(e.code);
    if (e.code === 'Space' && !e.repeat) {
      const modal = document.getElementById('nygp-modal-backdrop');
      if (modal && !modal.classList.contains('hidden')) return;
      e.preventDefault();
      NYGP.Audio.unlock();
      if (phase === 'playing') triggerSwing('p1');
      else if (phase === 'ready' || phase === 'result') startMatch();
    } else if (e.code === 'Enter' && !e.repeat) {
      if (phase === 'playing' && selectedModeId === 'pvp') {
        e.preventDefault();
        triggerSwing('p2');
      } else if (phase === 'playing') {
        e.preventDefault();
        triggerSwing('p1');
      }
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
    if (roundTimer) { clearTimeout(roundTimer); roundTimer = null; }
    if (NYGP.Games.hanetsuki_side) NYGP.Games.hanetsuki_side.unmount();
    activePointers.clear();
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
