/* New Year Game Pack - Game #10 Mode 6: おはじきサッカー (11 vs 11)
 * Authentic tabletop soccer rules:
 *   - 11 red ohajiki (P1/You) vs 11 blue ohajiki (P2/AI) + white/black spotted soccer ball
 *   - ROD-MOUNTED deformed Goalkeeper extending from behind each goal!
 *   - Turn-based Attack / Defense:
 *       * Attack: pull-back slingshot on any of your 11 ohajiki to kick/pass/dribble the ball!
 *       * If ball hits ANY defender ohajiki -> turnover (攻守交代)!
 *       * OFFSIDE check: passing forward to a teammate past the 2nd-last defender line in enemy half!
 *       * Defense: drag your field ohajiki to block lanes (without touching ball) & slide your rod GK!
 *   - Match clock: 1st Half 3:00 -> Halftime 0:30 (with skip button!) -> 2nd Half 3:00!
 */
'use strict';

window.NYGP = window.NYGP || {};

NYGP.OhajikiSoccer = (function () {
  const CW = 400;
  const CH = 500;
  const PITCH_L = 18;
  const PITCH_R = CW - 18;
  const PITCH_T = 36;
  const PITCH_B = CH - 36;
  const GOAL_HALF_W = 54;
  const PLAYER_R = 11.5;
  const BALL_R = 10.5;

  function createSoccerController(opts) {
    const { ctx, onFinish, onHud, vsMode } = opts;

    let half = 1; // 1 | 'ht' | 2 | 'end'
    let clockSec = 180; // 3:00 each half, 0:30 halftime
    let scores = { p1: 0, p2: 0 };
    let offense = 'p1'; // p1 (bottom, attacks UP) | p2 (top, attacks DOWN)
    let subPhase = 'attack'; // attack | sim | defense | ai_wait
    let players = []; // 11 p1 + 11 p2
    let ball = { x: CW / 2, y: CH / 2, vx: 0, vy: 0, r: BALL_R };
    let gk = {
      p1: { x: CW / 2, y: PITCH_B - 14 }, // bottom goal rod
      p2: { x: CW / 2, y: PITCH_T + 14 }  // top goal rod
    };

    let dragMode = null; // null | 'kick' | 'move_def' | 'gk'
    let dragTarget = null;
    let dragCur = null;
    let simElapsed = 0;
    let lastKickerTeam = null;
    let lastKickerId = null;
    let defTouchedBall = false;
    let offsideSnapshot = null; // y-threshold at kick instant
    let aiTimer = null;
    let floats = [];
    let particles = [];

    function teamName(t) {
      if (vsMode === 'pvp') return t === 'p1' ? '1P' : '2P';
      return t === 'p1' ? 'あなた' : 'AI';
    }

    function fmtClock(sec) {
      const s = Math.max(0, Math.ceil(sec));
      const m = Math.floor(s / 60);
      const r = s % 60;
      return `${m}:${String(r).padStart(2, '0')}`;
    }

    function spawnFloat(x, y, text, color, big) {
      floats.push({ x, y, text, color, big: Boolean(big), life: 1.25, maxLife: 1.25 });
    }

    function spawnBurst(x, y, color, count) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const spd = 60 + Math.random() * 170;
        particles.push({ x, y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd, r: 2.8 + Math.random() * 2.5, color, life: 0.5, maxLife: 0.5 });
      }
    }

    function resetFormation(kickoffTeam) {
      players = [];
      let uid = 1;
      // 11 players per side: 1-4-3-3 style compact spread (no GK ohajiki — GK is rod-mounted!)
      const p1Pos = [
        [200, 422],
        [82, 386], [156, 396], [244, 396], [318, 386],
        [108, 332], [200, 342], [292, 332],
        [98, 286], [200, 274], [302, 286]
      ];
      p1Pos.forEach(([x, y]) => {
        players.push({ id: uid++, team: 'p1', x, y, vx: 0, vy: 0, r: PLAYER_R });
      });

      const p2Pos = p1Pos.map(([x, y]) => [CW - x, CH - y]);
      p2Pos.forEach(([x, y]) => {
        players.push({ id: uid++, team: 'p2', x, y, vx: 0, vy: 0, r: PLAYER_R });
      });

      ball.x = CW / 2;
      ball.y = CH / 2;
      ball.vx = 0;
      ball.vy = 0;
      gk.p1.x = CW / 2;
      gk.p2.x = CW / 2;
      offense = kickoffTeam || 'p1';
      defTouchedBall = false;
      offsideSnapshot = null;

      if (vsMode !== 'pvp' && offense === 'p2') {
        subPhase = 'ai_wait';
        aiTimer = setTimeout(runAiKick, 900);
      } else {
        subPhase = 'attack';
      }
    }

    function pushHud() {
      const hLbl = half === 1 ? '前半' : (half === 'ht' ? 'ハーフ' : (half === 2 ? '後半' : '終了'));
      onHud({
        col1: [vsMode === 'pvp' ? '1P' : 'あなた', `${scores.p1}`],
        col2: [hLbl, fmtClock(clockSec)],
        col3: ['攻撃', teamName(offense)],
        col4: [vsMode === 'pvp' ? '2P' : 'AI', `${scores.p2}`]
      });
    }

    function computeOffsideLine(atkTeam) {
      const defTeam = atkTeam === 'p1' ? 'p2' : 'p1';
      const defs = players.filter((p) => p.team === defTeam).sort((a, b) => atkTeam === 'p1' ? a.y - b.y : b.y - a.y);
      // 2nd deepest defender Y (or ball Y, whichever is closer to goal)
      const secondDefY = defs[1] ? defs[1].y : (atkTeam === 'p1' ? PITCH_T + 50 : PITCH_B - 50);
      return atkTeam === 'p1' ? Math.min(secondDefY, ball.y) : Math.max(secondDefY, ball.y);
    }

    function runAiKick() {
      if (subPhase !== 'ai_wait' || half === 'ht' || half === 'end') return;
      const aiPlayers = players.filter((p) => p.team === 'p2');
      // Pick closest AI ohajiki to ball
      let best = aiPlayers[0];
      let bestD = Infinity;
      aiPlayers.forEach((p) => {
        const d = Math.hypot(ball.x - p.x, ball.y - p.y);
        if (d < bestD) { bestD = d; best = p; }
      });
      if (!best) { offense = 'p1'; subPhase = 'attack'; return; }

      // Aim through the ball toward the bottom goal!
      const angToBall = Math.atan2(ball.y - best.y, ball.x - best.x);
      const jitter = vsMode === 'ai_oni' ? (Math.random() - 0.5) * 0.08 : (Math.random() - 0.5) * 0.24;
      const dist = Math.hypot(ball.x - best.x, ball.y - best.y);
      const spd = Math.min(480, Math.max(250, dist * 3.8 + 180));
      best.vx = Math.cos(angToBall + jitter) * spd;
      best.vy = Math.sin(angToBall + jitter) * spd;

      lastKickerTeam = 'p2';
      lastKickerId = best.id;
      defTouchedBall = false;
      offsideSnapshot = computeOffsideLine('p2');
      simElapsed = 0;
      subPhase = 'sim';
      NYGP.Audio.ohajikiFlick();
    }

    function triggerTurnover(reason) {
      offense = offense === 'p1' ? 'p2' : 'p1';
      defTouchedBall = false;
      offsideSnapshot = null;
      if (reason) spawnFloat(CW / 2, CH / 2, reason, '#dc2626', true);
      if (vsMode !== 'pvp' && offense === 'p2') {
        subPhase = 'ai_wait';
        aiTimer = setTimeout(runAiKick, 900);
      } else {
        subPhase = 'attack';
      }
      pushHud();
    }

    function handleGoal(scorer) {
      scores[scorer] += 1;
      NYGP.Audio.ohajikiGate();
      spawnBurst(ball.x, ball.y, '#fde047', 26);
      spawnFloat(CW / 2, CH / 2 - 12, `⚽ GOOOAAAL!! ${teamName(scorer)}！`, '#b45309', true);
      subPhase = 'goal_wait';
      aiTimer = setTimeout(() => {
        if (half === 'end') return;
        resetFormation(scorer === 'p1' ? 'p2' : 'p1');
        pushHud();
      }, 1250);
    }

    function updatePhysics(dt) {
      let moving = false;
      simElapsed += dt;

      // Move rod GK smoothly (AI chases ball; player drags freely)
      if (vsMode !== 'pvp') {
        const aiGkSpd = vsMode === 'ai_oni' ? 140 : 88;
        const dx = ball.x - gk.p2.x;
        gk.p2.x += Math.max(-aiGkSpd * dt, Math.min(aiGkSpd * dt, dx));
        gk.p2.x = Math.max(CW / 2 - GOAL_HALF_W + 10, Math.min(CW / 2 + GOAL_HALF_W - 10, gk.p2.x));
      }

      // Move all field ohajiki + ball
      const all = [...players, ball];
      all.forEach((o) => {
        o.x += o.vx * dt;
        o.y += o.vy * dt;
        const damp = Math.pow(o === ball ? 0.34 : 0.2, dt);
        o.vx *= damp;
        o.vy *= damp;
        if (Math.hypot(o.vx, o.vy) < 9) { o.vx = 0; o.vy = 0; }
        else moving = true;

        // Touchline bounces for players
        if (o !== ball) {
          if (o.x < PITCH_L + o.r) { o.x = PITCH_L + o.r; o.vx = Math.abs(o.vx) * 0.7; }
          if (o.x > PITCH_R - o.r) { o.x = PITCH_R - o.r; o.vx = -Math.abs(o.vx) * 0.7; }
          if (o.y < PITCH_T + o.r) { o.y = PITCH_T + o.r; o.vy = Math.abs(o.vy) * 0.7; }
          if (o.y > PITCH_B - o.r) { o.y = PITCH_B - o.r; o.vy = -Math.abs(o.vy) * 0.7; }
        } else {
          // Ball walls (except goal mouth!)
          if (o.x < PITCH_L + o.r) { o.x = PITCH_L + o.r; o.vx = Math.abs(o.vx) * 0.8; NYGP.Audio.ohajikiClack(0.5); }
          if (o.x > PITCH_R - o.r) { o.x = PITCH_R - o.r; o.vx = -Math.abs(o.vx) * 0.8; NYGP.Audio.ohajikiClack(0.5); }
          const inGoalX = Math.abs(o.x - CW / 2) < GOAL_HALF_W - 4;
          if (o.y < PITCH_T + o.r) {
            if (inGoalX) { handleGoal('p1'); return; }
            o.y = PITCH_T + o.r; o.vy = Math.abs(o.vy) * 0.8;
          }
          if (o.y > PITCH_B - o.r) {
            if (inGoalX) { handleGoal('p2'); return; }
            o.y = PITCH_B - o.r; o.vy = -Math.abs(o.vy) * 0.8;
          }
        }
      });
      if (subPhase === 'goal_wait') return;

      // Collisions: Rod GKs vs Ball
      ['p1', 'p2'].forEach((t) => {
        const g = gk[t];
        const dx = ball.x - g.x;
        const dy = ball.y - g.y;
        const dist = Math.hypot(dx, dy);
        const minD = ball.r + 14;
        if (dist < minD && dist > 0.01) {
          const nx = dx / dist, ny = dy / dist;
          ball.x = g.x + nx * minD;
          ball.y = g.y + ny * minD;
          const speed = Math.max(180, Math.hypot(ball.vx, ball.vy) * 0.9);
          ball.vx = nx * speed;
          ball.vy = ny * speed;
          NYGP.Audio.ohajikiClack(1.1);
          spawnFloat(g.x, g.y + (t === 'p1' ? -18 : 24), 'ナイスセーブ！', '#0f766e', false);
          if (offense !== t) defTouchedBall = true;
        }
      });

      // Elastic collisions among players & ball
      for (let i = 0; i < all.length; i++) {
        const a = all[i];
        for (let j = i + 1; j < all.length; j++) {
          const b = all[j];
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const dist = Math.hypot(dx, dy);
          const minD = a.r + b.r;
          if (dist < minD && dist > 0.001) {
            const nx = dx / dist, ny = dy / dist;
            const ov = (minD - dist) * 0.5;
            a.x -= nx * ov; a.y -= ny * ov;
            b.x += nx * ov; b.y += ny * ov;
            const rvx = b.vx - a.vx, rvy = b.vy - a.vy;
            const vn = rvx * nx + rvy * ny;
            if (vn < 0) {
              const jImp = -0.94 * vn;
              a.vx -= jImp * nx; a.vy -= jImp * ny;
              b.vx += jImp * nx; b.vy += jImp * ny;
              NYGP.Audio.ohajikiClack(Math.min(1.2, 0.55 + Math.abs(vn) / 360));

              const isBallPair = a === ball || b === ball;
              if (isBallPair) {
                const pl = a === ball ? b : a;
                if (pl.team !== offense) {
                  defTouchedBall = true;
                } else if (offsideSnapshot !== null && pl.id !== lastKickerId && pl.team === lastKickerTeam) {
                  // OFFSIDE RULE CHECK! Passed to teammate in enemy half ahead of 2nd-last defender!
                  const inEnemyHalf = pl.team === 'p1' ? pl.y < CH / 2 : pl.y > CH / 2;
                  const aheadOfLine = pl.team === 'p1' ? pl.y < offsideSnapshot - 6 : pl.y > offsideSnapshot + 6;
                  if (inEnemyHalf && aheadOfLine) {
                    NYGP.Audio.ohajikiFoul();
                    triggerTurnover('🚩 オフサイド！攻守交代');
                    return;
                  }
                }
              }
            }
          }
        }
      }

      if (!moving || simElapsed > 3.6) {
        all.forEach((o) => { o.vx = 0; o.vy = 0; });
        if (defTouchedBall) {
          triggerTurnover('カット！攻守交代！');
        } else {
          if (vsMode !== 'pvp' && offense === 'p2') {
            subPhase = 'ai_wait';
            aiTimer = setTimeout(runAiKick, 800);
          } else {
            subPhase = 'attack';
          }
        }
      }
    }

    function update(dt) {
      if (half === 'end') return;
      clockSec -= dt;
      if (clockSec <= 0) {
        if (half === 1) {
          half = 'ht';
          clockSec = 30;
          spawnFloat(CW / 2, CH / 2, 'ハーフタイム（0:30）', '#0284c7', true);
        } else if (half === 'ht') {
          half = 2;
          clockSec = 180;
          resetFormation('p2');
          spawnFloat(CW / 2, CH / 2, '後半キックオフ！', '#15803d', true);
        } else if (half === 2) {
          half = 'end';
          clockSec = 0;
          onFinish({
            winner: scores.p1 === scores.p2 ? 'draw' : (scores.p1 > scores.p2 ? 'p1' : 'p2'),
            scoreText: `${scores.p1} - ${scores.p2}`
          });
          return;
        }
      }
      pushHud();

      if (subPhase === 'sim') updatePhysics(dt);

      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt;
        if (p.life <= 0) particles.splice(i, 1);
      }
      for (let i = floats.length - 1; i >= 0; i--) {
        const ft = floats[i];
        ft.life -= dt; ft.y -= 20 * dt;
        if (ft.life <= 0) floats.splice(i, 1);
      }
    }

    function handlePointerDown(x, y) {
      if (half === 'ht' || half === 'end' || subPhase === 'sim' || subPhase === 'goal_wait') return;
      // Allow dragging YOUR rod GK anytime!
      const myGk = gk.p1;
      if (Math.hypot(x - myGk.x, y - myGk.y) <= 22) {
        dragMode = 'gk'; dragTarget = myGk; dragCur = { x, y }; return;
      }
      if (vsMode === 'pvp' && Math.hypot(x - gk.p2.x, y - gk.p2.y) <= 22) {
        dragMode = 'gk'; dragTarget = gk.p2; dragCur = { x, y }; return;
      }

      // Clicking/dragging an ohajiki player
      let hit = null;
      for (let i = 0; i < players.length; i++) {
        const p = players[i];
        if (Math.hypot(x - p.x, y - p.y) <= p.r + 7) { hit = p; break; }
      }
      if (!hit) return;

      if (hit.team === offense && subPhase === 'attack') {
        dragMode = 'kick'; dragTarget = hit; dragCur = { x, y };
      } else if (hit.team !== offense && (vsMode === 'pvp' || hit.team === 'p1')) {
        // Defender freely repositions field ohajiki without touching ball!
        dragMode = 'move_def'; dragTarget = hit; dragCur = { x, y };
      }
    }

    function handlePointerMove(x, y) {
      if (!dragMode || !dragTarget) return;
      dragCur = { x, y };
      if (dragMode === 'gk') {
        dragTarget.x = Math.max(CW / 2 - GOAL_HALF_W + 10, Math.min(CW / 2 + GOAL_HALF_W - 10, x));
      } else if (dragMode === 'move_def') {
        const nx = Math.max(PITCH_L + dragTarget.r, Math.min(PITCH_R - dragTarget.r, x));
        const ny = Math.max(PITCH_T + dragTarget.r, Math.min(PITCH_B - dragTarget.r, y));
        // Defenders cannot directly collide into the ball during free repositioning
        if (Math.hypot(nx - ball.x, ny - ball.y) > ball.r + dragTarget.r + 8) {
          dragTarget.x = nx; dragTarget.y = ny;
        }
      }
    }

    function handlePointerUp() {
      if (dragMode === 'kick' && dragTarget && dragCur && subPhase === 'attack') {
        const dx = dragTarget.x - dragCur.x;
        const dy = dragTarget.y - dragCur.y;
        const dist = Math.min(120, Math.hypot(dx, dy));
        if (dist > 10) {
          const ang = Math.atan2(dy, dx);
          dragTarget.vx = Math.cos(ang) * dist * 4.5;
          dragTarget.vy = Math.sin(ang) * dist * 4.5;
          lastKickerTeam = dragTarget.team;
          lastKickerId = dragTarget.id;
          defTouchedBall = false;
          offsideSnapshot = computeOffsideLine(offense);
          simElapsed = 0;
          subPhase = 'sim';
          NYGP.Audio.ohajikiFlick();
        }
      }
      dragMode = null; dragTarget = null; dragCur = null;
    }

    function drawRodGk(g, jerseyColor, isTop) {
      const anchorY = isTop ? 6 : CH - 6;
      // Wooden rod extending from behind goal!
      ctx.strokeStyle = '#d97706';
      ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(g.x, anchorY); ctx.lineTo(g.x, g.y); ctx.stroke();
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Cute deformed goalkeeper figure at the tip!
      ctx.fillStyle = jerseyColor;
      ctx.strokeStyle = '#1c1917';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.roundRect(g.x - 13, g.y - 7, 26, 14, 7); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#fde68a';
      ctx.beginPath(); ctx.arc(g.x, g.y, 6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }

    function draw() {
      // Green striped soccer pitch
      ctx.fillStyle = '#15803d';
      ctx.fillRect(0, 0, CW, CH);
      for (let i = 0; i < 8; i++) {
        ctx.fillStyle = i % 2 === 0 ? '#16a34a' : '#15803d';
        ctx.fillRect(PITCH_L, PITCH_T + i * ((PITCH_B - PITCH_T) / 8), PITCH_R - PITCH_L, (PITCH_B - PITCH_T) / 8);
      }

      // Crisp white pitch markings
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.lineWidth = 2.5;
      ctx.strokeRect(PITCH_L, PITCH_T, PITCH_R - PITCH_L, PITCH_B - PITCH_T);
      ctx.beginPath(); ctx.moveTo(PITCH_L, CH / 2); ctx.lineTo(PITCH_R, CH / 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(CW / 2, CH / 2, 42, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeRect(CW / 2 - 80, PITCH_T, 160, 56);
      ctx.strokeRect(CW / 2 - 80, PITCH_B - 56, 160, 56);

      // Goals (top & bottom nets)
      ctx.fillStyle = 'rgba(255,255,255,0.28)';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3;
      ctx.fillRect(CW / 2 - GOAL_HALF_W, PITCH_T - 20, GOAL_HALF_W * 2, 20);
      ctx.strokeRect(CW / 2 - GOAL_HALF_W, PITCH_T - 20, GOAL_HALF_W * 2, 20);
      ctx.fillRect(CW / 2 - GOAL_HALF_W, PITCH_B, GOAL_HALF_W * 2, 20);
      ctx.strokeRect(CW / 2 - GOAL_HALF_W, PITCH_B, GOAL_HALF_W * 2, 20);

      // Rod-mounted Goalkeepers!
      drawRodGk(gk.p2, '#2563eb', true);
      drawRodGk(gk.p1, '#dc2626', false);

      // 11 vs 11 ohajiki players
      players.forEach((p) => {
        ctx.save();
        ctx.translate(p.x, p.y);
        const isAtk = p.team === offense;
        const g = ctx.createRadialGradient(-3, -3, 1, 0, 0, p.r);
        if (p.team === 'p1') { g.addColorStop(0, '#fca5a5'); g.addColorStop(0.6, '#dc2626'); g.addColorStop(1, '#7f1d1d'); }
        else { g.addColorStop(0, '#93c5fd'); g.addColorStop(0.6, '#2563eb'); g.addColorStop(1, '#1e3a8a'); }
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(0, 0, p.r, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = isAtk ? '#fde047' : '#ffffff';
        ctx.lineWidth = isAtk ? 2.2 : 1.5;
        ctx.stroke();
        ctx.restore();
      });

      // White ball with black soccer pentagon spots!
      ctx.save();
      ctx.translate(ball.x, ball.y);
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#1c1917';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, 0, ball.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#1c1917';
      [[0, 0, 3.8], [-5, -4, 2.3], [5, -4, 2.2], [-4, 5, 2.2], [5, 4, 2.1]].forEach(([sx, sy, sr]) => {
        ctx.beginPath(); ctx.arc(sx, sy, sr, 0, Math.PI * 2); ctx.fill();
      });
      ctx.restore();

      // Slingshot aim line
      if (dragMode === 'kick' && dragTarget && dragCur) {
        const dx = dragTarget.x - dragCur.x;
        const dy = dragTarget.y - dragCur.y;
        const dist = Math.min(120, Math.hypot(dx, dy));
        if (dist > 6) {
          const ang = Math.atan2(dy, dx);
          ctx.strokeStyle = '#fde047';
          ctx.lineWidth = 3;
          ctx.setLineDash([5, 4]);
          ctx.beginPath();
          ctx.moveTo(dragTarget.x, dragTarget.y);
          ctx.lineTo(dragTarget.x + Math.cos(ang) * dist * 1.15, dragTarget.y + Math.sin(ang) * dist * 1.15);
          ctx.stroke();
          ctx.setLineDash([]);
        }
      }

      // Halftime banner
      if (half === 'ht') {
        ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
        ctx.fillRect(0, CH / 2 - 44, CW, 88);
        ctx.fillStyle = '#fef08a';
        ctx.font = '900 22px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`ハーフタイム ${fmtClock(clockSec)}`, CW / 2, CH / 2 - 4);
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 13px system-ui, sans-serif';
        ctx.fillText('下ボタンでスキップして後半へ！', CW / 2, CH / 2 + 22);
      }

      particles.forEach((p) => {
        ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
        ctx.fillStyle = p.color;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
      });
      ctx.globalAlpha = 1;

      floats.forEach((ft) => {
        ctx.globalAlpha = Math.max(0, ft.life / ft.maxLife);
        ctx.font = ft.big ? '900 20px "Hiragino Mincho ProN", serif' : '900 14px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.strokeStyle = '#1c1917'; ctx.lineWidth = 4;
        ctx.strokeText(ft.text, ft.x, ft.y);
        ctx.fillStyle = '#fef08a';
        ctx.fillText(ft.text, ft.x, ft.y);
      });
      ctx.globalAlpha = 1;
    }

    function destroy() {
      if (aiTimer) { clearTimeout(aiTimer); aiTimer = null; }
    }

    resetFormation('p1');
    pushHud();
    return {
      update,
      draw,
      handlePointerDown,
      handlePointerMove,
      handlePointerUp,
      handleAction: () => {
        if (half === 'ht') {
          half = 2; clockSec = 180; resetFormation('p2');
          spawnFloat(CW / 2, CH / 2, '後半キックオフ！', '#15803d', true);
          pushHud();
        }
      },
      getActionLabel: () => {
        if (half === 'ht') return '⏩ 後半へ進む（スキップ）';
        if (subPhase === 'attack') return `⚽ ${teamName(offense)}の攻撃！赤/青おはじきを引いてシュート＆パス！`;
        return '🧤 守備GK・選手もドラッグで動かせるよ！';
      },
      destroy
    };
  }

  return { createSoccerController };
})();
