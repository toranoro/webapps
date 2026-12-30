/* New Year Game Pack - Game #10 Extra Modes:
 *   4. 'stack' (おはじき積み): Take turns stacking glass ohajiki. Whoever topples the tower loses!
 *   5. 'pick'  (おはじき倒し): Take turns pulling one glass ohajiki from a mountain. Whoever collapses it loses!
 */
'use strict';

window.NYGP = window.NYGP || {};

NYGP.OhajikiExtra = (function () {
  const CW = 400;
  const CH = 500;

  const GLASS_COLORS = [
    { main: '#ec4899', rim: '#9d174d', hi: '#fbcfe8' }, // 桜
    { main: '#0ea5e9', rim: '#0369a1', hi: '#bae6fd' }, // 瑠璃
    { main: '#10b981', rim: '#047857', hi: '#a7f3d0' }, // 翡翠
    { main: '#f59e0b', rim: '#b45309', hi: '#fef08a' }, // 琥珀
    { main: '#8b5cf6', rim: '#5b21b6', hi: '#ddd6fe' }  // 藤紫
  ];

  // =========================================================
  // Mode 4: おはじき積み (Stacking Balance Tower)
  // =========================================================
  function createStackController(opts) {
    const { ctx, onFinish, onHud, vsMode, getSkinPalette } = opts;
    const DISC_W = 84;
    const DISC_H = 18;
    const BASE_Y = CH - 52;
    const BASE_HALF = 48; // wooden stand half-width

    let tower = []; // [{ x, y, w, h, pal, vx, vy, rot, vrot }]
    let active = null; // dropping or hovering disc
    let hoverDir = 1;
    let hoverSpeed = 135;
    let turn = 'p1'; // p1 | p2
    let phase = 'hover'; // hover | drop | collapse | done
    let towerTilt = 0;
    let camY = 0;
    let aiTimer = null;
    let particles = [];
    let floats = [];
    let elapsed = 0;

    function getTurnName() {
      if (vsMode === 'pvp') return turn === 'p1' ? '1P' : '2P';
      return turn === 'p1' ? 'あなた' : 'AI';
    }

    function nextPalette(idx) {
      if (getSkinPalette && idx % 5 === 0) {
        const sp = getSkinPalette();
        if (sp) return sp;
      }
      return GLASS_COLORS[idx % GLASS_COLORS.length];
    }

    function spawnFloat(x, y, text, color, big) {
      floats.push({ x, y, text, color, big: Boolean(big), life: 1.0, maxLife: 1.0 });
    }

    function spawnBurst(x, y, color, count) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const spd = 50 + Math.random() * 160;
        particles.push({ x, y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd - 40, r: 2.5 + Math.random() * 3, color, life: 0.5, maxLife: 0.5 });
      }
    }

    function getTopY() {
      return tower.length === 0 ? BASE_Y : tower[tower.length - 1].y - DISC_H;
    }

    function spawnActive() {
      const y = Math.min(84, getTopY() - 108);
      active = {
        x: CW / 2,
        y,
        w: DISC_W,
        h: DISC_H,
        pal: nextPalette(tower.length),
        vy: 0
      };
      hoverSpeed = Math.min(250, 128 + tower.length * 8);
      phase = 'hover';
      onHud({
        col1: ['高さ', `${tower.length} 段`],
        col2: ['手番', getTurnName()],
        col3: ['傾き', `${Math.round(Math.abs(towerTilt) * 180 / Math.PI)}°`],
        col4: ['勝負', vsMode === 'pvp' ? '2P' : 'AI戦']
      });

      if (vsMode !== 'pvp' && turn === 'p2') {
        const baseTop = tower.length > 0 ? tower[tower.length - 1].x : CW / 2;
        const jitter = vsMode === 'ai_oni' ? (Math.random() - 0.5) * 18 : (Math.random() - 0.5) * 44;
        const targetX = Math.max(70, Math.min(CW - 70, baseTop + jitter));
        active.x = targetX;
        aiTimer = setTimeout(() => {
          if (phase === 'hover' && turn === 'p2') dropActive();
        }, 720);
      }
    }

    function dropActive() {
      if (phase !== 'hover' || !active) return;
      phase = 'drop';
      active.vy = 180;
      NYGP.Audio.ohajikiFlick();
    }

    function checkTowerBalance() {
      // Check cumulative Center of Mass over EVERY support disc below it (and the stand)
      let maxRatio = 0;
      for (let i = tower.length - 1; i >= 0; i--) {
        let sumX = 0;
        let cnt = 0;
        for (let j = i; j < tower.length; j++) {
          sumX += tower[j].x;
          cnt++;
        }
        const comX = sumX / cnt;
        const supX = i === 0 ? CW / 2 : tower[i - 1].x;
        const supHalf = i === 0 ? BASE_HALF : (tower[i - 1].w * 0.44);
        const ratio = Math.abs(comX - supX) / supHalf;
        if (ratio > maxRatio) maxRatio = ratio;
        if (ratio > 1.0) {
          return { collapsed: true, tiltDir: Math.sign(comX - supX) || 1, ratio };
        }
      }
      return { collapsed: false, tiltDir: 0, ratio: maxRatio };
    }

    function triggerCollapse(tiltDir) {
      phase = 'collapse';
      NYGP.Audio.ohajikiFoul();
      setTimeout(() => NYGP.Audio.ohajikiClack(0.9), 120);
      setTimeout(() => NYGP.Audio.ohajikiClack(0.65), 260);
      tower.forEach((d, idx) => {
        d.vx = tiltDir * (90 + idx * 18 + Math.random() * 80);
        d.vy = -80 - Math.random() * 140;
        d.vrot = tiltDir * (2 + Math.random() * 4);
      });
      spawnFloat(CW / 2, camY + 130, `ガシャーン！${getTurnName()}が倒した…`, '#dc2626', true);
      const loser = turn;
      aiTimer = setTimeout(() => {
        phase = 'done';
        onFinish({
          loser,
          winner: loser === 'p1' ? 'p2' : 'p1',
          height: tower.length
        });
      }, 1450);
    }

    function handlePointerMove(x) {
      if (phase === 'hover' && active && !(vsMode !== 'pvp' && turn === 'p2')) {
        active.x = Math.max(58, Math.min(CW - 58, x));
      }
    }

    function handlePointerDown(x) {
      if (phase === 'hover' && !(vsMode !== 'pvp' && turn === 'p2')) {
        if (typeof x === 'number') active.x = Math.max(58, Math.min(CW - 58, x));
        dropActive();
      }
    }

    function update(dt) {
      elapsed += dt;
      // Camera pans smoothly upward as tower grows tall
      const desiredCam = Math.max(0, (tower.length - 7) * DISC_H);
      camY += (desiredCam - camY) * Math.min(1, dt * 6);

      if (phase === 'hover' && active && !(vsMode !== 'pvp' && turn === 'p2')) {
        active.x += hoverDir * hoverSpeed * dt;
        if (active.x > CW - 66) { active.x = CW - 66; hoverDir = -1; }
        if (active.x < 66) { active.x = 66; hoverDir = 1; }
      } else if (phase === 'drop' && active) {
        active.vy += 980 * dt;
        active.y += active.vy * dt;
        const landY = getTopY();
        if (active.y >= landY) {
          active.y = landY;
          const prevX = tower.length > 0 ? tower[tower.length - 1].x : CW / 2;
          const diff = Math.abs(active.x - prevX);

          // Check completely missed support
          if (tower.length > 0 && diff > DISC_W * 0.85) {
            tower.push({ ...active, vx: Math.sign(active.x - prevX) * 140, vy: 40, rot: 0, vrot: Math.sign(active.x - prevX) * 4 });
            active = null;
            triggerCollapse(Math.sign(active.x - prevX) || 1);
            return;
          }

          tower.push({ ...active, vx: 0, vy: 0, rot: 0, vrot: 0 });
          NYGP.Audio.ohajikiClack(diff < 12 ? 1.25 : 0.9);
          spawnBurst(active.x, active.y, active.pal.hi, diff < 12 ? 14 : 6);
          const placed = active;
          active = null;

          const bal = checkTowerBalance();
          if (bal.collapsed) {
            triggerCollapse(bal.tiltDir);
            return;
          }

          // Smooth sway warning
          const targetTilt = (bal.ratio > 0.55)
            ? (Math.sin(elapsed * 8) * 0.03 * bal.ratio + (placed.x - CW / 2) * 0.0012)
            : 0;
          towerTilt = targetTilt;

          if (diff < 10) spawnFloat(placed.x, placed.y - 24, 'ピタリ！✨', '#0284c7', true);
          else if (bal.ratio > 0.72) spawnFloat(placed.x, placed.y - 24, 'グラッ…ギリギリ！', '#d97706', true);
          else spawnFloat(placed.x, placed.y - 20, `${tower.length}段目！`, '#15803d', false);

          turn = turn === 'p1' ? 'p2' : 'p1';
          spawnActive();
        }
      } else if (phase === 'collapse') {
        tower.forEach((d) => {
          d.vy += 880 * dt;
          d.x += d.vx * dt;
          d.y += d.vy * dt;
          d.rot += d.vrot * dt;
        });
      }

      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 320 * dt;
        if (p.life <= 0) particles.splice(i, 1);
      }
      for (let i = floats.length - 1; i >= 0; i--) {
        const ft = floats[i];
        ft.life -= dt; ft.y -= 26 * dt;
        if (ft.life <= 0) floats.splice(i, 1);
      }
    }

    function drawGlassBar(d) {
      ctx.save();
      ctx.translate(d.x, d.y);
      ctx.rotate(d.rot || 0);
      const g = ctx.createLinearGradient(-d.w / 2, -d.h / 2, d.w / 2, d.h / 2);
      g.addColorStop(0, d.pal.hi);
      g.addColorStop(0.45, d.pal.main);
      g.addColorStop(1, d.pal.rim);
      ctx.fillStyle = g;
      ctx.strokeStyle = d.pal.rim;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-d.w / 2, -d.h / 2, d.w, d.h, d.h / 2);
      ctx.fill();
      ctx.stroke();

      // Glossy top rim
      ctx.fillStyle = 'rgba(255,255,255,0.68)';
      ctx.beginPath();
      ctx.roundRect(-d.w / 2 + 10, -d.h / 2 + 3, d.w - 20, 4, 2);
      ctx.fill();
      ctx.restore();
    }

    function draw() {
      // Soft evening tatami background
      const bg = ctx.createLinearGradient(0, 0, 0, CH);
      bg.addColorStop(0, '#e0f2fe');
      bg.addColorStop(0.65, '#ecfccb');
      bg.addColorStop(1, '#d9f99d');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, CW, CH);

      ctx.save();
      ctx.translate(0, camY);

      // Wooden tatami pedestal
      ctx.fillStyle = '#78350f';
      ctx.strokeStyle = '#451a03';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.roundRect(CW / 2 - BASE_HALF - 16, BASE_Y + 8, (BASE_HALF + 16) * 2, 22, 8); ctx.fill(); ctx.stroke();

      // Slight sway around pedestal when precarious
      ctx.save();
      if (phase !== 'collapse' && Math.abs(towerTilt) > 0.002) {
        ctx.translate(CW / 2, BASE_Y);
        ctx.rotate(towerTilt * Math.sin(elapsed * 5));
        ctx.translate(-CW / 2, -BASE_Y);
      }
      tower.forEach(drawGlassBar);
      ctx.restore();

      if (active) {
        // Dotted drop guideline
        ctx.save();
        ctx.strokeStyle = 'rgba(2, 132, 199, 0.45)';
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 5]);
        ctx.beginPath(); ctx.moveTo(active.x, active.y + active.h / 2); ctx.lineTo(active.x, getTopY()); ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
        drawGlassBar(active);
      }

      particles.forEach((p) => {
        ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
        ctx.fillStyle = p.color;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
      });
      ctx.globalAlpha = 1;
      ctx.restore();

      floats.forEach((ft) => {
        ctx.globalAlpha = Math.max(0, ft.life / ft.maxLife);
        ctx.font = ft.big ? '900 20px "Hiragino Mincho ProN", serif' : '900 14px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.strokeStyle = '#fffdf7'; ctx.lineWidth = 4;
        ctx.strokeText(ft.text, ft.x, ft.y - camY * 0.15);
        ctx.fillStyle = ft.color;
        ctx.fillText(ft.text, ft.x, ft.y - camY * 0.15);
      });
      ctx.globalAlpha = 1;
    }

    function destroy() {
      if (aiTimer) { clearTimeout(aiTimer); aiTimer = null; }
    }

    spawnActive();
    return {
      update,
      draw,
      handlePointerDown,
      handlePointerMove,
      handleAction: () => { if (phase === 'hover' && !(vsMode !== 'pvp' && turn === 'p2')) dropActive(); },
      getActionLabel: () => phase === 'hover' ? '🗼 タップ / Space でそっと乗せる！' : (phase === 'collapse' ? '💥 崩壊中…' : '✨ 落下中…'),
      destroy
    };
  }

  // =========================================================
  // Mode 5: おはじき倒し (Random Horizontal Pile + Big Balanced Tray / お盆!)
  // =========================================================
  function createPickController(opts) {
    const { ctx, onFinish, onHud, vsMode, count } = opts;
    const totalCount = count || 24;
    const BAR_H = 16;
    const FLOOR_Y = CH - 52;
    const TRAY_W = 240;
    const TRAY_H = 16;

    let items = []; // [{ id, x, y, w, h, pal, alive, vx, vy, rot, vrot }]
    let tray = { x: CW / 2, y: FLOOR_Y - 120, w: TRAY_W, h: TRAY_H, angle: 0, vangle: 0, vx: 0, vy: 0, falling: false };
    let turn = 'p1';
    let taken = { p1: 0, p2: 0 };
    let phase = 'play'; // play | collapse | done
    let hoverId = null;
    let aiTimer = null;
    let particles = [];
    let floats = [];

    function getTurnName() {
      if (vsMode === 'pvp') return turn === 'p1' ? '1P' : '2P';
      return turn === 'p1' ? 'あなた' : 'AI';
    }

    function spawnFloat(x, y, text, color, big) {
      floats.push({ x, y, text, color, big: Boolean(big), life: 1.0, maxLife: 1.0 });
    }

    function spawnBurst(x, y, color, n) {
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2;
        const spd = 40 + Math.random() * 140;
        particles.push({ x, y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd - 45, r: 2.5 + Math.random() * 3, color, life: 0.45, maxLife: 0.45 });
      }
    }

    // Build a RANDOM horizontal stacked pile of glossy glass ohajiki bars!
    const layerCount = totalCount >= 32 ? 6 : (totalCount >= 24 ? 5 : 4);
    let nextId = 1;
    let built = 0;
    for (let li = 0; li < layerCount && built < totalCount; li++) {
      const targetPerLayer = Math.max(3, Math.ceil((totalCount - built) / (layerCount - li)));
      const y = FLOOR_Y - li * (BAR_H + 1.5);
      // Slight organic horizontal stagger per layer
      const layerSpread = 220;
      const usedXs = [];
      for (let k = 0; k < targetPerLayer && built < totalCount; k++) {
        const w = 44 + Math.random() * 26;
        let x = CW / 2 + (Math.random() - 0.5) * layerSpread;
        // Avoid exact horizontal overlap on the same layer
        for (let tries = 0; tries < 30; tries++) {
          const cx = CW / 2 + (Math.random() - 0.5) * (layerSpread - 20);
          if (usedXs.every((u) => Math.abs(cx - u.x) >= (u.w + w) * 0.46)) {
            x = cx;
            break;
          }
        }
        usedXs.push({ x, w });
        items.push({
          id: nextId++,
          x,
          y,
          w,
          h: BAR_H,
          pal: GLASS_COLORS[(nextId + li) % GLASS_COLORS.length],
          alive: true,
          vx: 0, vy: 0, rot: 0, vrot: 0,
          layer: li
        });
        built++;
      }
    }

    // Compute tray resting height & tilt purely from alive supporting discs!
    function computeTrayBalance() {
      const alive = items.filter((d) => d.alive);
      if (alive.length === 0) return { fallen: true, dir: 1, targetY: FLOOR_Y, targetAngle: 0.9, span: 0 };

      // Find highest remaining disc supporting LEFT half and RIGHT half of the tray
      let leftTop = Infinity, leftX = CW / 2 - 40;
      let rightTop = Infinity, rightX = CW / 2 + 40;
      let maxTop = Infinity;

      alive.forEach((d) => {
        const topY = d.y - d.h / 2;
        if (topY < maxTop) maxTop = topY;
        if (d.x <= CW / 2 + 12 && topY < leftTop) { leftTop = topY; leftX = d.x; }
        if (d.x >= CW / 2 - 12 && topY < rightTop) { rightTop = topY; rightX = d.x; }
      });

      const hasLeft = leftTop < Infinity;
      const hasRight = rightTop < Infinity;
      if (!hasLeft || !hasRight) {
        return { fallen: true, dir: hasLeft ? 1 : -1, targetY: FLOOR_Y, targetAngle: hasLeft ? 0.85 : -0.85, span: 0 };
      }

      const heightDiff = rightTop - leftTop; // positive => right side lower => tilts CW
      const span = Math.max(24, rightX - leftX);
      const tilt = Math.atan2(heightDiff, span);
      const avgTop = (leftTop + rightTop) / 2 - tray.h / 2;

      // Tray falls off if tilt exceeds ~24° OR top discs became way too narrow on one side!
      const fallen = Math.abs(tilt) > 0.42 || Math.abs(heightDiff) > 46;
      return {
        fallen,
        dir: heightDiff >= 0 ? 1 : -1,
        targetY: avgTop,
        targetAngle: Math.max(-0.55, Math.min(0.55, tilt)),
        tiltDeg: Math.round(Math.abs(tilt) * 180 / Math.PI)
      };
    }

    // Initialize tray neatly on top of the random pile
    const initBal = computeTrayBalance();
    tray.y = initBal.targetY;
    tray.angle = initBal.targetAngle;

    function updateHud() {
      const aliveCount = items.filter((d) => d.alive).length;
      onHud({
        col1: [vsMode === 'pvp' ? '1P' : 'あなた', `${taken.p1} 個`],
        col2: ['手番', getTurnName()],
        col3: ['山残り', `${aliveCount} 個`],
        col4: [vsMode === 'pvp' ? '2P' : 'AI', `${taken.p2} 個`]
      });
    }

    function pickItem(d) {
      if (phase !== 'play' || !d || !d.alive) return;
      d.alive = false;
      spawnBurst(d.x, d.y, d.pal.hi, 12);

      const bal = computeTrayBalance();
      if (bal.fallen) {
        phase = 'collapse';
        tray.falling = true;
        tray.vx = bal.dir * 85;
        tray.vy = -45;
        tray.vangle = bal.dir * 3.8;
        NYGP.Audio.ohajikiFoul();
        setTimeout(() => NYGP.Audio.ohajikiClack(1.0), 110);
        setTimeout(() => NYGP.Audio.ohajikiClack(0.75), 250);
        items.forEach((other) => {
          if (!other.alive) return;
          if (other.y < d.y + 10) {
            const dir = Math.sign(other.x - d.x) || (Math.random() < 0.5 ? -1 : 1);
            other.vx = dir * (65 + Math.random() * 110);
            other.vy = -30 - Math.random() * 95;
            other.vrot = dir * (1.8 + Math.random() * 3);
          }
        });
        spawnFloat(CW / 2, 118, `ガシャーン！${getTurnName()}がお盆を落とした！`, '#dc2626', true);
        const loser = turn;
        aiTimer = setTimeout(() => {
          phase = 'done';
          onFinish({ loser, winner: loser === 'p1' ? 'p2' : 'p1', taken: taken[loser === 'p1' ? 'p2' : 'p1'] });
        }, 1500);
        return;
      }

      taken[turn] += 1;
      NYGP.Audio.ohajikiGet();
      const risky = (bal.tiltDeg || 0) >= 12;
      spawnFloat(d.x, d.y - 18, risky ? 'お盆グラッ…セーフ！ +1' : 'スッ！ +1', risky ? '#d97706' : '#15803d', risky);

      const rem = items.filter((it) => it.alive).length;
      if (rem === 0) {
        phase = 'done';
        const winner = taken.p1 >= taken.p2 ? 'p1' : 'p2';
        onFinish({ loser: winner === 'p1' ? 'p2' : 'p1', winner, taken: taken[winner], perfectClear: true });
        return;
      }

      turn = turn === 'p1' ? 'p2' : 'p1';
      updateHud();

      if (vsMode !== 'pvp' && turn === 'p2') {
        aiTimer = setTimeout(runAiPick, 820);
      }
    }

    function runAiPick() {
      if (phase !== 'play' || turn !== 'p2') return;
      const alive = items.filter((d) => d.alive);
      if (alive.length === 0) return;

      // Test which pulls keep the tray upright
      const safe = alive.filter((d) => {
        d.alive = false;
        const test = computeTrayBalance();
        d.alive = true;
        return !test.fallen;
      });
      const pool = (safe.length > 0 && (vsMode === 'ai_oni' || Math.random() < 0.78)) ? safe : alive;
      pickItem(pool[Math.floor(Math.random() * pool.length)]);
    }

    function findAt(x, y) {
      for (let i = items.length - 1; i >= 0; i--) {
        const d = items[i];
        if (d.alive && Math.abs(x - d.x) <= d.w / 2 + 5 && Math.abs(y - d.y) <= d.h / 2 + 6) return d;
      }
      return null;
    }

    function handlePointerMove(x, y) {
      if (phase !== 'play' || (vsMode !== 'pvp' && turn === 'p2')) { hoverId = null; return; }
      const d = findAt(x, y);
      hoverId = d ? d.id : null;
    }

    function handlePointerDown(x, y) {
      if (phase !== 'play' || (vsMode !== 'pvp' && turn === 'p2')) return;
      const d = findAt(x, y);
      if (d) pickItem(d);
    }

    function update(dt) {
      if (phase === 'play') {
        const bal = computeTrayBalance();
        tray.y += (bal.targetY - tray.y) * Math.min(1, dt * 10);
        tray.angle += (bal.targetAngle - tray.angle) * Math.min(1, dt * 10);
      } else if (phase === 'collapse') {
        if (tray.falling) {
          tray.vy += 860 * dt;
          tray.x += tray.vx * dt;
          tray.y += tray.vy * dt;
          tray.angle += tray.vangle * dt;
          if (tray.y > FLOOR_Y) { tray.y = FLOOR_Y; tray.vy = -Math.abs(tray.vy) * 0.3; tray.vx *= 0.7; tray.vangle *= 0.6; }
        }
        items.forEach((d) => {
          if (!d.alive) return;
          if (Math.hypot(d.vx, d.vy) > 1) {
            d.vy += 860 * dt;
            d.x += d.vx * dt;
            d.y += d.vy * dt;
            d.rot += d.vrot * dt;
            if (d.y > FLOOR_Y) { d.y = FLOOR_Y; d.vy = -Math.abs(d.vy) * 0.38; d.vx *= 0.8; }
          }
        });
      }
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 320 * dt;
        if (p.life <= 0) particles.splice(i, 1);
      }
      for (let i = floats.length - 1; i >= 0; i--) {
        const ft = floats[i];
        ft.life -= dt; ft.y -= 24 * dt;
        if (ft.life <= 0) floats.splice(i, 1);
      }
    }

    function draw() {
      const bg = ctx.createLinearGradient(0, 0, 0, CH);
      bg.addColorStop(0, '#fef3c7');
      bg.addColorStop(0.65, '#ecfccb');
      bg.addColorStop(1, '#d9f99d');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, CW, CH);

      // Wooden tatami floor base
      ctx.fillStyle = '#78350f';
      ctx.fillRect(0, FLOOR_Y + 9, CW, CH - FLOOR_Y);
      ctx.strokeStyle = '#d97706';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(0, FLOOR_Y + 9); ctx.lineTo(CW, FLOOR_Y + 9); ctx.stroke();

      // Horizontal stacked glass ohajiki bars!
      items.forEach((d) => {
        if (!d.alive) return;
        ctx.save();
        ctx.translate(d.x, d.y);
        ctx.rotate(d.rot || 0);
        const isHover = d.id === hoverId;
        const g = ctx.createLinearGradient(-d.w / 2, -d.h / 2, d.w / 2, d.h / 2);
        g.addColorStop(0, d.pal.hi);
        g.addColorStop(0.45, d.pal.main);
        g.addColorStop(1, d.pal.rim);
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.roundRect(-d.w / 2, -d.h / 2, d.w, d.h, d.h / 2); ctx.fill();
        ctx.strokeStyle = isHover ? '#fde047' : d.pal.rim;
        ctx.lineWidth = isHover ? 3.5 : 1.8;
        ctx.stroke();

        ctx.fillStyle = 'rgba(255,255,255,0.68)';
        ctx.beginPath(); ctx.roundRect(-d.w / 2 + 8, -d.h / 2 + 2.5, d.w - 16, 3.5, 2); ctx.fill();
        ctx.restore();
      });

      // Big Golden-Trimmed Lacquer Tray (大きなお盆) balanced on TOP!
      ctx.save();
      ctx.translate(tray.x, tray.y);
      ctx.rotate(tray.angle);
      const tg = ctx.createLinearGradient(0, -tray.h / 2, 0, tray.h / 2);
      tg.addColorStop(0, '#dc2626');
      tg.addColorStop(1, '#7f1d1d');
      ctx.fillStyle = tg;
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.roundRect(-tray.w / 2, -tray.h / 2, tray.w, tray.h, 6); ctx.fill(); ctx.stroke();
      // Turned-up side rims of the tray
      ctx.fillStyle = '#991b1b';
      ctx.beginPath(); ctx.roundRect(-tray.w / 2, -tray.h / 2 - 10, 12, 16, 3); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.roundRect(tray.w / 2 - 12, -tray.h / 2 - 10, 12, 16, 3); ctx.fill(); ctx.stroke();
      // Label on tray
      ctx.fillStyle = '#fef08a';
      ctx.font = 'bold 10px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('お盆（落とすな！）', 0, 4);
      ctx.restore();

      particles.forEach((p) => {
        ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
        ctx.fillStyle = p.color;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
      });
      ctx.globalAlpha = 1;

      floats.forEach((ft) => {
        ctx.globalAlpha = Math.max(0, ft.life / ft.maxLife);
        ctx.font = ft.big ? '900 19px "Hiragino Mincho ProN", serif' : '900 14px system-ui, sans-serif';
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

    updateHud();
    return {
      update,
      draw,
      handlePointerDown,
      handlePointerMove,
      handleAction: () => {},
      getActionLabel: () => phase === 'play' ? '🏔️ お盆を落とさないよう1個タップ！' : '💥 お盆落下！',
      destroy
    };
  }

  return {
    createStackController,
    createPickController
  };
})();
