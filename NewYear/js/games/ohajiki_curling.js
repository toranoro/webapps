/* New Year Game Pack - Game #10 Mode 7: カーリングおはじき
 *   - 5 ohajiki stones per player (P1 Red vs P2/AI Blue), alternating shots (10 total!)
 *   - Concentric House with printed point rings (100 / 50 / 30 / 10)
 *   - Slick curling ice friction + elastic glass collisions to push rivals out!
 */
'use strict';

window.NYGP = window.NYGP || {};

NYGP.OhajikiCurling = (function () {
  const CW = 400;
  const CH = 500;
  const HOUSE_X = CW / 2;
  const HOUSE_Y = 148;
  const LAUNCH_Y = CH - 72;
  const STONE_R = 17;
  const STONES_PER_SIDE = 5;

  const RINGS = [
    { r: 118, pts: 10, fill: '#f8fafc', stroke: '#94a3b8' },
    { r: 86,  pts: 30, fill: '#bae6fd', stroke: '#0284c7' },
    { r: 54,  pts: 50, fill: '#fef08a', stroke: '#d97706' },
    { r: 26,  pts: 100, fill: '#fca5a5', stroke: '#b91c1c' }
  ];

  function createCurlingController(opts) {
    const { ctx, onFinish, onHud, vsMode } = opts;
    let stones = [];
    let thrown = { p1: 0, p2: 0 };
    let turn = 'p1';
    let phase = 'aim'; // aim | sim | ai_wait | done
    let activeStone = null;
    let dragStart = null;
    let dragCur = null;
    let simElapsed = 0;
    let aiTimer = null;
    let particles = [];
    let floats = [];

    function teamName(t) {
      if (vsMode === 'pvp') return t === 'p1' ? '1P' : '2P';
      return t === 'p1' ? 'あなた' : 'AI';
    }

    function stonePoints(s) {
      const d = Math.hypot(s.x - HOUSE_X, s.y - HOUSE_Y);
      if (d <= RINGS[3].r) return 100;
      if (d <= RINGS[2].r) return 50;
      if (d <= RINGS[1].r) return 30;
      if (d <= RINGS[0].r) return 10;
      return 0;
    }

    function computeScores() {
      let p1 = 0, p2 = 0;
      stones.forEach((s) => {
        if (!s.alive) return;
        const p = stonePoints(s);
        if (s.team === 'p1') p1 += p;
        else p2 += p;
      });
      return { p1, p2 };
    }

    function pushHud() {
      const sc = computeScores();
      onHud({
        col1: [vsMode === 'pvp' ? '1P' : 'あなた', `${sc.p1}点 (${STONES_PER_SIDE - thrown.p1}残)`],
        col2: ['手番', teamName(turn)],
        col3: ['投目', `${thrown.p1 + thrown.p2 + (activeStone ? 1 : 0)}/10`],
        col4: [vsMode === 'pvp' ? '2P' : 'AI', `${sc.p2}点 (${STONES_PER_SIDE - thrown.p2}残)`]
      });
    }

    function spawnFloat(x, y, text, color, big) {
      floats.push({ x, y, text, color, big: Boolean(big), life: 1.0, maxLife: 1.0 });
    }

    function spawnBurst(x, y, color, n) {
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2;
        const spd = 45 + Math.random() * 145;
        particles.push({ x, y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd, r: 2.5 + Math.random() * 2.5, color, life: 0.45, maxLife: 0.45 });
      }
    }

    function spawnNextStone() {
      if (thrown.p1 >= STONES_PER_SIDE && thrown.p2 >= STONES_PER_SIDE) {
        const sc = computeScores();
        phase = 'done';
        onFinish({
          winner: sc.p1 === sc.p2 ? 'draw' : (sc.p1 > sc.p2 ? 'p1' : 'p2'),
          scoreText: `${sc.p1}点 vs ${sc.p2}点`
        });
        return;
      }
      activeStone = {
        team: turn,
        x: CW / 2,
        y: LAUNCH_Y,
        vx: 0, vy: 0,
        r: STONE_R,
        alive: true
      };
      if (vsMode !== 'pvp' && turn === 'p2') {
        phase = 'ai_wait';
        aiTimer = setTimeout(runAiThrow, 800);
      } else {
        phase = 'aim';
      }
      pushHud();
    }

    function launchActive(vx, vy) {
      if (!activeStone) return;
      activeStone.vx = vx;
      activeStone.vy = vy;
      stones.push(activeStone);
      thrown[activeStone.team] += 1;
      activeStone = null;
      simElapsed = 0;
      phase = 'sim';
      NYGP.Audio.ohajikiFlick();
      pushHud();
    }

    function runAiThrow() {
      if (phase !== 'ai_wait' || !activeStone) return;
      // Aim toward center button (or slightly toward high-value P1 stone to knock out!)
      const targetX = HOUSE_X + (vsMode === 'ai_oni' ? (Math.random() - 0.5) * 18 : (Math.random() - 0.5) * 52);
      const targetY = HOUSE_Y + (vsMode === 'ai_oni' ? (Math.random() - 0.5) * 20 : (Math.random() - 0.5) * 52);
      const ang = Math.atan2(targetY - activeStone.y, targetX - activeStone.x);
      const dist = Math.hypot(targetX - activeStone.x, targetY - activeStone.y);
      // With damping = pow(0.32, dt), v0 ~ dist * 1.14
      const spd = dist * (1.13 + (Math.random() - 0.5) * (vsMode === 'ai_oni' ? 0.08 : 0.24));
      launchActive(Math.cos(ang) * spd, Math.sin(ang) * spd);
    }

    function update(dt) {
      if (phase === 'sim') {
        simElapsed += dt;
        let moving = false;

        stones.forEach((s) => {
          if (!s.alive) return;
          s.x += s.vx * dt;
          s.y += s.vy * dt;
          const damp = Math.pow(0.32, dt);
          s.vx *= damp;
          s.vy *= damp;
          if (Math.hypot(s.vx, s.vy) < 8) { s.vx = 0; s.vy = 0; }
          else moving = true;

          // Stones slide smoothly off the ice sides/back (out = 0 pts!)
          if (s.x < -s.r || s.x > CW + s.r || s.y < -s.r || s.y > CH + s.r) {
            s.alive = false;
            spawnFloat(Math.max(40, Math.min(CW - 40, s.x)), Math.max(40, Math.min(CH - 40, s.y)), '場外！', '#64748b', false);
          }
        });

        for (let i = 0; i < stones.length; i++) {
          const a = stones[i];
          if (!a.alive) continue;
          for (let j = i + 1; j < stones.length; j++) {
            const b = stones[j];
            if (!b.alive) continue;
            const dx = b.x - a.x, dy = b.y - a.y;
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
                const jImp = -0.95 * vn;
                a.vx -= jImp * nx; a.vy -= jImp * ny;
                b.vx += jImp * nx; b.vy += jImp * ny;
                NYGP.Audio.ohajikiClack(Math.min(1.3, 0.7 + Math.abs(vn) / 300));
                spawnBurst((a.x + b.x) / 2, (a.y + b.y) / 2, '#e0f2fe', 8);
              }
            }
          }
        }

        if (!moving || simElapsed > 4.8) {
          stones.forEach((s) => { s.vx = 0; s.vy = 0; });
          const last = stones[stones.length - 1];
          if (last && last.alive) {
            const pts = stonePoints(last);
            if (pts > 0) spawnFloat(last.x, last.y - 20, `${pts}点！`, pts >= 100 ? '#b91c1c' : '#0284c7', pts >= 50);
          }
          turn = turn === 'p1' ? 'p2' : 'p1';
          spawnNextStone();
        }
      }

      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt;
        if (p.life <= 0) particles.splice(i, 1);
      }
      for (let i = floats.length - 1; i >= 0; i--) {
        const ft = floats[i];
        ft.life -= dt; ft.y -= 22 * dt;
        if (ft.life <= 0) floats.splice(i, 1);
      }
    }

    function handlePointerDown(x, y) {
      if (phase !== 'aim' || !activeStone) return;
      dragStart = { x: activeStone.x, y: activeStone.y };
      dragCur = { x, y };
    }

    function handlePointerMove(x, y) {
      if (dragStart) dragCur = { x, y };
    }

    function handlePointerUp() {
      if (phase !== 'aim' || !activeStone || !dragStart || !dragCur) { dragStart = null; dragCur = null; return; }
      const dx = dragStart.x - dragCur.x;
      const dy = dragStart.y - dragCur.y;
      const dist = Math.min(135, Math.hypot(dx, dy));
      dragStart = null; dragCur = null;
      if (dist > 14 && dy < -10) {
        const ang = Math.atan2(dy, dx);
        launchActive(Math.cos(ang) * dist * 3.8, Math.sin(ang) * dist * 3.8);
      }
    }

    function drawStone(s) {
      if (!s.alive) return;
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.18)';
      ctx.beginPath(); ctx.ellipse(2, 4, s.r, s.r * 0.9, 0, 0, Math.PI * 2); ctx.fill();

      const g = ctx.createRadialGradient(-4, -4, 2, 0, 0, s.r);
      if (s.team === 'p1') { g.addColorStop(0, '#fecaca'); g.addColorStop(0.58, '#dc2626'); g.addColorStop(1, '#7f1d1d'); }
      else { g.addColorStop(0, '#bae6fd'); g.addColorStop(0.58, '#0284c7'); g.addColorStop(1, '#0c4a6e'); }
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(0, 0, s.r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.5;
      ctx.stroke();

      ctx.fillStyle = 'rgba(255,255,255,0.72)';
      ctx.beginPath(); ctx.ellipse(-5, -6, 5, 3, -0.6, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }

    function draw() {
      // Frosted ice lane
      const bg = ctx.createLinearGradient(0, 0, 0, CH);
      bg.addColorStop(0, '#e0f2fe');
      bg.addColorStop(0.5, '#f0f9ff');
      bg.addColorStop(1, '#bae6fd');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, CW, CH);

      // Concentric House rings with point labels!
      RINGS.forEach((rg) => {
        ctx.fillStyle = rg.fill;
        ctx.strokeStyle = rg.stroke;
        ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.arc(HOUSE_X, HOUSE_Y, rg.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      });

      ctx.fillStyle = '#334155';
      ctx.font = '900 13px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('100', HOUSE_X, HOUSE_Y + 5);
      ctx.fillText('50', HOUSE_X, HOUSE_Y - 36);
      ctx.fillText('30', HOUSE_X, HOUSE_Y - 66);
      ctx.fillText('10', HOUSE_X, HOUSE_Y - 98);

      // Hog/Launch line
      ctx.strokeStyle = 'rgba(185, 28, 28, 0.5)';
      ctx.setLineDash([7, 5]);
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(20, LAUNCH_Y); ctx.lineTo(CW - 20, LAUNCH_Y); ctx.stroke();
      ctx.setLineDash([]);

      stones.forEach(drawStone);
      if (activeStone) drawStone(activeStone);

      if (phase === 'aim' && activeStone && dragStart && dragCur) {
        const dx = dragStart.x - dragCur.x;
        const dy = dragStart.y - dragCur.y;
        const dist = Math.min(135, Math.hypot(dx, dy));
        if (dist > 8 && dy < -6) {
          const ang = Math.atan2(dy, dx);
          ctx.strokeStyle = '#dc2626';
          ctx.lineWidth = 3.5;
          ctx.setLineDash([6, 5]);
          ctx.beginPath();
          ctx.moveTo(activeStone.x, activeStone.y);
          ctx.lineTo(activeStone.x + Math.cos(ang) * dist * 1.45, activeStone.y + Math.sin(ang) * dist * 1.45);
          ctx.stroke();
          ctx.setLineDash([]);
        }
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
        ctx.strokeStyle = '#fffdf7'; ctx.lineWidth = 4;
        ctx.strokeText(ft.text, ft.x, ft.y);
        ctx.fillStyle = ft.color;
        ctx.fillText(ft.text, ft.x, ft.y);
      });
      ctx.globalAlpha = 1;
    }

    function destroy() {
      if (aiTimer) { clearTimeout(aiTimer); aiTimer = null; }
    }

    spawnNextStone();
    return {
      update,
      draw,
      handlePointerDown,
      handlePointerMove,
      handlePointerUp,
      handleAction: () => {},
      getActionLabel: () => phase === 'aim' ? `🥌 ${teamName(turn)}の投球！下へ引いて中央の100点へ！` : '✨ スライド中…',
      destroy
    };
  }

  return { createCurlingController };
})();
