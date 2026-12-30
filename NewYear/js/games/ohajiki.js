/* New Year Game Pack - Game #10: おはじき (Ohajiki)
 * 3 Complete Modes:
 *   1. 'take'  (おはじき取り - Traditional rules! vs AI ふつう / AI 鬼 / 2P):
 *      - Draw a line between two ohajiki (touching any disc = instant foul!)
 *      - Closest disc on each side becomes the pair; pick which one to flick
 *      - Stop the power indicator to hit partner WITHOUT touching any 3rd disc!
 *   2. 'snipe' (狙い撃ち - All 100 Levels!):
 *      - Pull-back slingshot to hit all glowing target ohajiki within shot limit.
 *   3. 'gap'   (間通し - All 100 Levels!):
 *      - Pull-back slingshot to glide cleanly BETWEEN gate pairs without touching!
 */
'use strict';

window.NYGP = window.NYGP || {};
NYGP.Games = NYGP.Games || {};

NYGP.Games.ohajiki = (function () {
  const CW = NYGP.OhajikiLevels.CW; // 400
  const CH = NYGP.OhajikiLevels.CH; // 500
  const BORDER = 16;
  const DISC_R = NYGP.OhajikiLevels.DISC_R; // 17
  const PROG_KEY = 'nygp_ohajiki_progress_v1';

  const GLASS_COLORS = [
    { main: '#ec4899', rim: '#9d174d', hi: '#fbcfe8', swirl: '#fff1f2' }, // 桜
    { main: '#0ea5e9', rim: '#0369a1', hi: '#bae6fd', swirl: '#f0f9ff' }, // 瑠璃
    { main: '#10b981', rim: '#047857', hi: '#a7f3d0', swirl: '#ecfdf5' }, // 翡翠
    { main: '#f59e0b', rim: '#b45309', hi: '#fef08a', swirl: '#fffbeb' }, // 琥珀
    { main: '#8b5cf6', rim: '#5b21b6', hi: '#ddd6fe', swirl: '#f5f3ff' }  // 藤紫
  ];

  const MODES = {
    take:    { id: 'take',    label: '🎴 おはじき取り', desc: '線を引いて弾き取り！（12〜40個）' },
    snipe:   { id: 'snipe',   label: '🎯 狙い撃ち（全100）', desc: '引いて当てろ！100レベル挑戦' },
    gap:     { id: 'gap',     label: '〰️ 間通し（全100）', desc: '2個の間を綺麗に通過！100レベル' },
    stack:   { id: 'stack',   label: '🗼 おはじき積み', desc: '順番に乗せて倒した人が負け！' },
    pick:    { id: 'pick',    label: '🏔️ おはじき倒し', desc: '横積み山からお盆を落とさず取れ！' },
    soccer:  { id: 'soccer',  label: '⚽ おはじきサッカー', desc: '11対11・棒GK・オフサイド・3分前後半！' },
    curling: { id: 'curling', label: '🥌 カーリングおはじき', desc: '5投ずつ！同心円ハウス得点戦！' }
  };

  let containerEl = null;
  let callbacksRef = null;
  let canvas = null;
  let ctx = null;
  let rafId = null;
  let keyDownHandler = null;
  let aiTimer = null;
  let endTimer = null;

  let selectedMode = 'take'; // take | snipe | gap | stack | pick
  let vsMode = 'ai_normal';  // ai_normal | ai_oni | pvp
  let takeCount = 20;        // 12 | 20 | 30 | 40
  let pickCount = 24;        // 16 | 24 | 32
  let selectedSkin = 'normal'; // normal | gold | kiriko
  let extraCtrl = null;

  let phase = 'ready'; // ready | line | power | sling | sim | result
  let discs = [];
  let pegs = [];
  let gates = [];
  let particles = [];
  let floats = [];

  // Traditional Take mode state
  let turn = 'p1'; // p1 | p2
  let scores = { p1: 0, p2: 0 };
  let drawLine = null; // { x1, y1, x2, y2, invalid }
  let pairA = null;
  let pairB = null;
  let strikerId = null;
  let partnerId = null;
  let gaugePos = 0;
  let gaugeDir = 1;
  let hitPartner = false;
  let hitThird = false;
  let simElapsed = 0;
  let nextDiscUid = 1;
  let takeChain = 0;

  // Puzzle mode state (Snipe / Gap)
  let currentLevelNum = 1;
  let levelData = null;
  let shotsLeft = 0;
  let strikerDisc = null;
  let dragStart = null;
  let dragCur = null;
  let touchedGate = false;
  let progress = loadProgress();
  let lastTs = 0;
  let ui = {};

  function loadProgress() {
    try {
      const raw = localStorage.getItem(PROG_KEY);
      if (raw) {
        const p = JSON.parse(raw);
        return {
          snipeCleared: Array.isArray(p.snipeCleared) ? p.snipeCleared : [],
          gapCleared: Array.isArray(p.gapCleared) ? p.gapCleared : [],
          snipeMax: Number(p.snipeMax) || 1,
          gapMax: Number(p.gapMax) || 1
        };
      }
    } catch (_err) {}
    return { snipeCleared: [], gapCleared: [], snipeMax: 1, gapMax: 1 };
  }

  function saveProgress() {
    try { localStorage.setItem(PROG_KEY, JSON.stringify(progress)); } catch (_err) {}
  }

  function hasSkin(id) {
    const st = NYGP.Store.getState();
    return Boolean(st.skins && st.skins.unlocked && st.skins.unlocked.includes(id));
  }

  function getStrikerPalette(fallback) {
    if (selectedSkin === 'gold') {
      return { main: '#f59e0b', rim: '#78350f', hi: '#fef9c3', swirl: '#ffffff', special: 'gold' };
    }
    if (selectedSkin === 'kiriko') {
      return { main: '#0284c7', rim: '#1e1b4b', hi: '#e0f2fe', swirl: '#fde047', special: 'kiriko' };
    }
    return fallback || { main: '#dc2626', rim: '#7f1d1d', hi: '#fecaca', swirl: '#fffdf7' };
  }

  function segCircleDist(px, py, x1, y1, x2, y2) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const lenSq = dx * dx + dy * dy;
    if (lenSq < 1) return Math.hypot(px - x1, py - y1);
    const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lenSq));
    return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
  }

  function segsIntersect(ax, ay, bx, by, cx, cy, dx, dy) {
    const ccw = (p1x, p1y, p2x, p2y, p3x, p3y) =>
      (p3y - p1y) * (p2x - p1x) > (p2y - p1y) * (p3x - p1x);
    return (ccw(ax, ay, cx, cy, dx, dy) !== ccw(bx, by, cx, cy, dx, dy)) &&
           (ccw(ax, ay, bx, by, cx, cy) !== ccw(ax, ay, bx, by, dx, dy));
  }

  function spawnSparkles(x, y, color, count) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 45 + Math.random() * 145;
      particles.push({
        x, y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        r: 2.5 + Math.random() * 3.5,
        color: color || '#fef08a',
        life: 0.35 + Math.random() * 0.28,
        maxLife: 0.63
      });
    }
  }

  function spawnFloat(x, y, text, color, big) {
    floats.push({ x, y, text, color, big: Boolean(big), life: 1.0, maxLife: 1.0 });
  }

  function setupCanvas() {
    canvas = containerEl.querySelector('#ohajiki-canvas');
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = CW * dpr;
    canvas.height = CH * dpr;
    ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function mapClient(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / Math.max(1, rect.width)) * CW,
      y: ((clientY - rect.top) / Math.max(1, rect.height)) * CH
    };
  }

  function makeDisc(x, y, role, pal) {
    return {
      id: nextDiscUid++,
      x, y,
      prevX: x,
      prevY: y,
      vx: 0,
      vy: 0,
      r: DISC_R,
      role, // 'normal' | 'striker' | 'target' | 'decoy' | 'gate'
      pal: pal || GLASS_COLORS[(nextDiscUid) % GLASS_COLORS.length],
      alive: true,
      hitFlash: 0
    };
  }

  // ---------- Mode 1: Traditional Take Setup ----------
  function initTakeBoard() {
    discs = [];
    pegs = [];
    gates = [];
    scores = { p1: 0, p2: 0 };
    turn = 'p1';
    takeChain = 0;
    drawLine = null;
    pairA = null;
    pairB = null;
    strikerId = null;
    partnerId = null;

    const total = takeCount;
    // Slightly smaller radius on huge piles so drawing clean lines stays fun & doable!
    const r = total >= 40 ? 13 : (total >= 30 ? 14.5 : DISC_R);
    const minGap = total >= 40 ? 10 : (total >= 30 ? 13 : (total >= 20 ? 18 : 28));
    const margin = BORDER + r + 14;

    for (let i = 0; i < total; i++) {
      let placed = false;
      for (let t = 0; t < 240; t++) {
        const x = margin + Math.random() * (CW - margin * 2);
        const y = margin + 8 + Math.random() * (CH - margin * 2 - 16);
        if (discs.every((d) => Math.hypot(x - d.x, y - d.y) >= d.r + r + minGap)) {
          const disc = makeDisc(x, y, 'normal', GLASS_COLORS[i % GLASS_COLORS.length]);
          disc.r = r;
          discs.push(disc);
          placed = true;
          break;
        }
      }
      if (!placed) {
        // Fallback slightly tighter pass so requested count fills cleanly
        for (let t = 0; t < 180; t++) {
          const x = margin + Math.random() * (CW - margin * 2);
          const y = margin + 8 + Math.random() * (CH - margin * 2 - 16);
          if (discs.every((d) => Math.hypot(x - d.x, y - d.y) >= d.r + r + 4)) {
            const disc = makeDisc(x, y, 'normal', GLASS_COLORS[i % GLASS_COLORS.length]);
            disc.r = r;
            discs.push(disc);
            break;
          }
        }
      }
    }
    phase = 'line';
  }

  function checkLineTouch(x1, y1, x2, y2) {
    for (let i = 0; i < discs.length; i++) {
      const d = discs[i];
      if (!d.alive) continue;
      if (segCircleDist(d.x, d.y, x1, y1, x2, y2) <= d.r + 2) {
        return true;
      }
    }
    return false;
  }

  function findClosestPairAcrossLine(x1, y1, x2, y2) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.hypot(dx, dy);
    if (len < 24) return null;
    const ux = dx / len;
    const uy = dy / len;
    const nx = -uy;
    const ny = ux;

    let bestPos = null, bestPosD = Infinity;
    let bestNeg = null, bestNegD = Infinity;

    discs.forEach((d) => {
      if (!d.alive) return;
      const rx = d.x - x1;
      const ry = d.y - y1;
      const signed = rx * nx + ry * ny;
      const along = rx * ux + ry * uy;
      // Only consider discs reasonably near the drawn line segment!
      if (along < -60 || along > len + 60) return;
      const absD = Math.abs(signed);
      if (signed > 0 && absD < bestPosD) {
        bestPosD = absD;
        bestPos = d;
      } else if (signed < 0 && absD < bestNegD) {
        bestNegD = absD;
        bestNeg = d;
      }
    });

    if (!bestPos || !bestNeg) return null;
    return { a: bestPos, b: bestNeg };
  }

  function getTurnName() {
    if (vsMode === 'pvp') return turn === 'p1' ? '1P' : '2P';
    return turn === 'p1' ? 'あなた' : 'AI';
  }

  function switchTakeTurn(reasonText) {
    drawLine = null;
    pairA = null;
    pairB = null;
    strikerId = null;
    partnerId = null;
    takeChain = 0;
    turn = turn === 'p1' ? 'p2' : 'p1';
    if (reasonText) spawnFloat(CW / 2, CH / 2 - 20, reasonText, '#b91c1c', true);
    updateHud();

    if (vsMode !== 'pvp' && turn === 'p2') {
      phase = 'ai_wait';
      aiTimer = setTimeout(runAiTurn, 950);
    } else {
      phase = 'line';
      updateActionBtn();
    }
  }

  function runAiTurn() {
    if (phase !== 'ai_wait') return;
    const alive = discs.filter((d) => d.alive);
    if (alive.length < 2) { finishTakeMatch(); return; }

    // Find the cleanest close pair with a non-touching bisecting line
    let bestPair = null;
    let bestScore = Infinity;
    for (let i = 0; i < alive.length; i++) {
      for (let j = i + 1; j < alive.length; j++) {
        const a = alive[i];
        const b = alive[j];
        const dist = Math.hypot(a.x - b.x, a.y - b.y);
        const mx = (a.x + b.x) / 2;
        const my = (a.y + b.y) / 2;
        const px = -(b.y - a.y) / dist;
        const py = (b.x - a.x) / dist;
        const lx1 = mx - px * 48;
        const ly1 = my - py * 48;
        const lx2 = mx + px * 48;
        const ly2 = my + py * 48;
        if (!checkLineTouch(lx1, ly1, lx2, ly2)) {
          // Prefer short unobstructed distance
          const lineClear = alive.every((d) => d === a || d === b || segCircleDist(d.x, d.y, a.x, a.y, b.x, b.y) > DISC_R * 2.2);
          const sc = dist + (lineClear ? 0 : 220);
          if (sc < bestScore) {
            bestScore = sc;
            bestPair = { a, b, lx1, ly1, lx2, ly2, lineClear };
          }
        }
      }
    }

    if (!bestPair) {
      NYGP.Audio.ohajikiFoul();
      switchTakeTurn('AI：線引きパス！');
      return;
    }

    drawLine = { x1: bestPair.lx1, y1: bestPair.ly1, x2: bestPair.lx2, y2: bestPair.ly2, invalid: false };
    pairA = bestPair.a;
    pairB = bestPair.b;
    strikerId = pairA.id;
    partnerId = pairB.id;
    NYGP.Audio.ohajikiDraw();
    spawnFloat(CW / 2, 48, 'AIが線を引き、弾きます！', '#7c3aed', false);

    aiTimer = setTimeout(() => {
      if (phase !== 'ai_wait') return;
      const dist = Math.hypot(pairB.x - pairA.x, pairB.y - pairA.y);
      const idealPower = Math.min(0.88, Math.max(0.28, dist / 280));
      const jitter = vsMode === 'ai_oni' ? (Math.random() - 0.5) * 0.14 : (Math.random() - 0.5) * 0.42;
      fireTakeShot(Math.max(0.22, Math.min(0.95, idealPower + jitter)), vsMode === 'ai_oni' ? 0.03 : 0.14);
    }, 900);
  }

  function fireTakeShot(powerRatio, angleSpread) {
    const s = discs.find((d) => d.id === strikerId && d.alive);
    const p = discs.find((d) => d.id === partnerId && d.alive);
    if (!s || !p) { switchTakeTurn('弾が見つかりません'); return; }

    const baseAng = Math.atan2(p.y - s.y, p.x - s.x);
    const spread = (Math.random() - 0.5) * (angleSpread || 0);
    const spd = 210 + powerRatio * 460;
    s.vx = Math.cos(baseAng + spread) * spd;
    s.vy = Math.sin(baseAng + spread) * spd;

    hitPartner = false;
    hitThird = false;
    simElapsed = 0;
    phase = 'sim';
    NYGP.Audio.ohajikiFlick();
    spawnSparkles(s.x, s.y, '#ffffff', 6);
    updateActionBtn();
  }

  function finishTakeMatch() {
    phase = 'result';
    const p1Win = scores.p1 >= scores.p2;
    if (vsMode !== 'pvp' && p1Win) {
      const prev = NYGP.Store.getState().highScores.ohajiki || 0;
      NYGP.Store.setHighScore('ohajiki', Math.max(prev, scores.p1));
    }
    NYGP.Store.incrementPlayCount('ohajiki');
    const coins = 18 + scores.p1 * 5 + (p1Win ? 20 : 0);
    NYGP.Store.addCoins(coins);

    const newly = [];
    if (vsMode !== 'pvp' && p1Win && NYGP.Store.unlockSkin('gold_ohajiki')) newly.push('gold_ohajiki');
    if (vsMode === 'ai_oni' && p1Win && NYGP.Store.unlockSkin('kiriko_ohajiki')) newly.push('kiriko_ohajiki');

    NYGP.Audio.playBgm(p1Win || vsMode === 'pvp' ? 'result' : 'gameover', { forceRestart: true });
    if (newly.length > 0) setTimeout(() => NYGP.Audio.skinUnlock(), 550);

    const winner = scores.p1 === scores.p2 ? '引き分け！' : (scores.p1 > scores.p2 ? `${vsMode === 'pvp' ? '1P' : 'あなた'} の勝利！` : `${vsMode === 'pvp' ? '2P' : 'AI'} の勝利！`);
    renderResultCard(winner, `${scores.p1} 枚 vs ${scores.p2} 枚`, coins, newly, null);
  }

  // ---------- Mode 2 & 3: Snipe & Gap (100 Levels each!) ----------
  function initPuzzleLevel(mode, lvNum) {
    currentLevelNum = Math.max(1, Math.min(100, lvNum));
    levelData = mode === 'snipe'
      ? NYGP.OhajikiLevels.getSnipeLevel(currentLevelNum)
      : NYGP.OhajikiLevels.getGapLevel(currentLevelNum);

    discs = [];
    pegs = levelData.pegs || [];
    gates = [];
    shotsLeft = levelData.maxShots;
    touchedGate = false;
    drawLine = null;
    dragStart = null;
    dragCur = null;

    strikerDisc = makeDisc(levelData.striker.x, levelData.striker.y, 'striker', getStrikerPalette());
    discs.push(strikerDisc);

    if (mode === 'snipe') {
      levelData.targets.forEach((t, i) => {
        discs.push(makeDisc(t.x, t.y, 'target', { main: '#f59e0b', rim: '#b45309', hi: '#fef08a', swirl: '#ffffff', num: i + 1 }));
      });
      levelData.decoys.forEach((d) => {
        discs.push(makeDisc(d.x, d.y, 'decoy', { main: '#64748b', rim: '#334155', hi: '#cbd5e1', swirl: '#e2e8f0' }));
      });
    } else {
      levelData.gates.forEach((g) => {
        const dA = makeDisc(g.a.x, g.a.y, 'gate', { main: '#0284c7', rim: '#0c4a6e', hi: '#bae6fd', swirl: '#e0f2fe' });
        const dB = makeDisc(g.b.x, g.b.y, 'gate', { main: '#0284c7', rim: '#0c4a6e', hi: '#bae6fd', swirl: '#e0f2fe' });
        discs.push(dA, dB);
        gates.push({ a: dA, b: dB, passed: false });
      });
    }

    phase = 'sling';
  }

  function finishPuzzle(cleared) {
    phase = 'result';
    let coins = cleared ? (12 + Math.floor(currentLevelNum / 4)) : 4;
    const newly = [];
    if (cleared) {
      if (selectedMode === 'snipe') {
        if (!progress.snipeCleared.includes(currentLevelNum)) progress.snipeCleared.push(currentLevelNum);
        progress.snipeMax = Math.max(progress.snipeMax, Math.min(100, currentLevelNum + 1));
      } else {
        if (!progress.gapCleared.includes(currentLevelNum)) progress.gapCleared.push(currentLevelNum);
        progress.gapMax = Math.max(progress.gapMax, Math.min(100, currentLevelNum + 1));
      }
      saveProgress();
      NYGP.Store.setHighScore('ohajiki', Math.max(NYGP.Store.getState().highScores.ohajiki || 0, currentLevelNum));
      if ((progress.snipeCleared.length + progress.gapCleared.length) >= 5 && NYGP.Store.unlockSkin('gold_ohajiki')) {
        newly.push('gold_ohajiki');
      }
      if ((progress.snipeCleared.length >= 20 || progress.gapCleared.length >= 20) && NYGP.Store.unlockSkin('kiriko_ohajiki')) {
        newly.push('kiriko_ohajiki');
      }
    }
    NYGP.Store.addCoins(coins);
    NYGP.Store.incrementPlayCount('ohajiki');
    NYGP.Audio.playBgm(cleared ? 'result' : 'gameover', { forceRestart: true });
    if (newly.length > 0) setTimeout(() => NYGP.Audio.skinUnlock(), 550);

    const title = cleared ? `Lv.${currentLevelNum} クリア！` : `Lv.${currentLevelNum} 失敗…`;
    renderResultCard(title, `${MODES[selectedMode].label}・残り手数 ${shotsLeft}`, coins, newly, cleared && currentLevelNum < 100 ? currentLevelNum + 1 : null);
  }

  // ---------- 2D Glass Disc Physics ----------
  function updateSim(dt) {
    simElapsed += dt;

    // Move & friction
    let moving = false;
    discs.forEach((d) => {
      if (!d.alive) return;
      d.prevX = d.x;
      d.prevY = d.y;
      if (d.hitFlash > 0) d.hitFlash = Math.max(0, d.hitFlash - dt);

      d.x += d.vx * dt;
      d.y += d.vy * dt;

      // Smooth tatami friction
      const damp = Math.pow(0.24, dt);
      d.vx *= damp;
      d.vy *= damp;
      if (Math.hypot(d.vx, d.vy) < 10) { d.vx = 0; d.vy = 0; }
      else moving = true;

      // Wooden rim walls bounce cleanly!
      const minX = BORDER + d.r;
      const maxX = CW - BORDER - d.r;
      const minY = BORDER + d.r;
      const maxY = CH - BORDER - d.r;
      if (d.x < minX) { d.x = minX; d.vx = Math.abs(d.vx) * 0.78; NYGP.Audio.ohajikiClack(0.5); }
      if (d.x > maxX) { d.x = maxX; d.vx = -Math.abs(d.vx) * 0.78; NYGP.Audio.ohajikiClack(0.5); }
      if (d.y < minY) { d.y = minY; d.vy = Math.abs(d.vy) * 0.78; NYGP.Audio.ohajikiClack(0.5); }
      if (d.y > maxY) { d.y = maxY; d.vy = -Math.abs(d.vy) * 0.78; NYGP.Audio.ohajikiClack(0.5); }

      // Wooden peg bumpers
      pegs.forEach((pg) => {
        const dx = d.x - pg.x;
        const dy = d.y - pg.y;
        const dist = Math.hypot(dx, dy);
        const minD = d.r + pg.r;
        if (dist < minD && dist > 0.001) {
          const nx = dx / dist;
          const ny = dy / dist;
          d.x += nx * (minD - dist);
          d.y += ny * (minD - dist);
          const vn = d.vx * nx + d.vy * ny;
          if (vn < 0) {
            d.vx -= 1.85 * vn * nx;
            d.vy -= 1.85 * vn * ny;
            NYGP.Audio.ohajikiClack(0.75);
            spawnSparkles(pg.x + nx * pg.r, pg.y + ny * pg.r, '#fde68a', 6);
          }
        }
      });
    });

    // Disc-disc elastic glass collisions
    for (let i = 0; i < discs.length; i++) {
      const a = discs[i];
      if (!a.alive) continue;
      for (let j = i + 1; j < discs.length; j++) {
        const b = discs[j];
        if (!b.alive) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.hypot(dx, dy);
        const minD = a.r + b.r;
        if (dist < minD && dist > 0.001) {
          const nx = dx / dist;
          const ny = dy / dist;
          const overlap = (minD - dist) * 0.5;
          a.x -= nx * overlap; a.y -= ny * overlap;
          b.x += nx * overlap; b.y += ny * overlap;

          const rvx = b.vx - a.vx;
          const rvy = b.vy - a.vy;
          const velN = rvx * nx + rvy * ny;
          if (velN < 0) {
            const jImp = -0.92 * velN;
            a.vx -= jImp * nx; a.vy -= jImp * ny;
            b.vx += jImp * nx; b.vy += jImp * ny;
            a.hitFlash = 0.2;
            b.hitFlash = 0.2;
            NYGP.Audio.ohajikiClack(Math.min(1.4, 0.7 + Math.abs(velN) / 360));
            spawnSparkles((a.x + b.x) / 2, (a.y + b.y) / 2, '#fffdf7', 8);

            // Rule hooks!
            if (selectedMode === 'take') {
              const isPair = (a.id === strikerId && b.id === partnerId) || (b.id === strikerId && a.id === partnerId);
              if (isPair) {
                hitPartner = true;
              } else {
                // Any collision involving a 3rd disc invalidates the take!
                hitThird = true;
              }
            } else if (selectedMode === 'snipe') {
              if (a.role === 'target') { a.alive = false; spawnSparkles(a.x, a.y, '#fde047', 16); spawnFloat(a.x, a.y - 16, 'ヒット！', '#d97706', true); NYGP.Audio.ohajikiGet(); }
              if (b.role === 'target') { b.alive = false; spawnSparkles(b.x, b.y, '#fde047', 16); spawnFloat(b.x, b.y - 16, 'ヒット！', '#d97706', true); NYGP.Audio.ohajikiGet(); }
            } else if (selectedMode === 'gap') {
              if (a.role === 'gate' || b.role === 'gate') {
                touchedGate = true;
                spawnFloat((a.x + b.x) / 2, (a.y + b.y) / 2 - 14, 'ゲート接触！', '#dc2626', true);
              }
            }
          }
        }
      }
    }

    // Gap mode: check clean line crossing between gateA and gateB!
    if (selectedMode === 'gap' && strikerDisc && !touchedGate) {
      gates.forEach((g) => {
        if (g.passed) return;
        if (segsIntersect(strikerDisc.prevX, strikerDisc.prevY, strikerDisc.x, strikerDisc.y, g.a.x, g.a.y, g.b.x, g.b.y)) {
          g.passed = true;
          NYGP.Audio.ohajikiGate();
          const mx = (g.a.x + g.b.x) / 2;
          const my = (g.a.y + g.b.y) / 2;
          spawnSparkles(mx, my, '#38bdf8', 22);
          spawnFloat(mx, my - 18, '間通し成功！！', '#0284c7', true);
        }
      });
    }

    // Settle!
    if (!moving || simElapsed > 4.2) {
      discs.forEach((d) => { d.vx = 0; d.vy = 0; });
      if (selectedMode === 'take') {
        resolveTakeOutcome();
      } else if (selectedMode === 'snipe') {
        const rem = discs.filter((d) => d.alive && d.role === 'target').length;
        if (rem === 0) {
          endTimer = setTimeout(() => finishPuzzle(true), 450);
          phase = 'wait';
        } else if (shotsLeft <= 0) {
          endTimer = setTimeout(() => finishPuzzle(false), 450);
          phase = 'wait';
        } else {
          phase = 'sling';
          updateHud();
        }
      } else if (selectedMode === 'gap') {
        const allPassed = gates.every((g) => g.passed);
        if (allPassed && !touchedGate) {
          endTimer = setTimeout(() => finishPuzzle(true), 450);
          phase = 'wait';
        } else if (shotsLeft <= 0) {
          endTimer = setTimeout(() => finishPuzzle(false), 450);
          phase = 'wait';
        } else {
          // Reset striker to start on retry inside level so player gets another crisp shot!
          touchedGate = false;
          gates.forEach((g) => { g.passed = false; });
          strikerDisc.x = levelData.striker.x;
          strikerDisc.y = levelData.striker.y;
          phase = 'sling';
          updateHud();
        }
      }
    }
  }

  function resolveTakeOutcome() {
    if (hitPartner && !hitThird) {
      const s = discs.find((d) => d.id === strikerId);
      const p = discs.find((d) => d.id === partnerId);
      if (s) { s.alive = false; spawnSparkles(s.x, s.y, '#fde047', 16); }
      if (p) { p.alive = false; spawnSparkles(p.x, p.y, '#fde047', 16); }
      scores[turn] += 2;
      takeChain += 1;
      NYGP.Audio.ohajikiGet();
      const aliveCount = discs.filter((d) => d.alive).length;
      if (aliveCount <= 1) {
        spawnFloat(CW / 2, CH / 2 - 14, `${getTurnName()} ゲット！+2個`, '#15803d', true);
        updateHud();
        endTimer = setTimeout(finishTakeMatch, 850);
        phase = 'wait';
        return;
      }

      // Cap consecutive turns at 2 for exciting back-and-forth matches!
      if (takeChain >= 2) {
        spawnFloat(CW / 2, CH / 2 - 14, `${getTurnName()} 2連続ゲット！交代！`, '#15803d', true);
        updateHud();
        endTimer = setTimeout(() => {
          switchTakeTurn('');
        }, 700);
        phase = 'wait';
        return;
      }

      spawnFloat(CW / 2, CH / 2 - 14, `${getTurnName()} ゲット！+2個（連続あと1回！）`, '#15803d', true);
      updateHud();

      // 1 bonus continuous turn
      drawLine = null;
      pairA = null; pairB = null;
      strikerId = null; partnerId = null;
      if (vsMode !== 'pvp' && turn === 'p2') {
        phase = 'ai_wait';
        aiTimer = setTimeout(runAiTurn, 900);
      } else {
        phase = 'line';
        updateActionBtn();
      }
    } else {
      NYGP.Audio.ohajikiFoul();
      const msg = hitThird ? '別の玉に接触！アウト！' : '当たらず…交代！';
      switchTakeTurn(msg);
    }
  }

  function updateFx(dt) {
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.94; p.vy *= 0.94;
      if (p.life <= 0) particles.splice(i, 1);
    }
    for (let i = floats.length - 1; i >= 0; i--) {
      const ft = floats[i];
      ft.life -= dt;
      ft.y -= 24 * dt;
      if (ft.life <= 0) floats.splice(i, 1);
    }
  }

  // ---------- Rendering ----------
  function drawBoard() {
    // Wooden lacquer tray frame
    ctx.fillStyle = '#78350f';
    ctx.fillRect(0, 0, CW, CH);

    // Warm woven tatami mat interior
    const g = ctx.createLinearGradient(0, 0, 0, CH);
    g.addColorStop(0, '#ecfccb');
    g.addColorStop(0.5, '#d9f99d');
    g.addColorStop(1, '#bef264');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.roundRect(BORDER, BORDER, CW - BORDER * 2, CH - BORDER * 2, 16); ctx.fill();

    // Fine tatami weave lines
    ctx.strokeStyle = 'rgba(77, 124, 15, 0.14)';
    ctx.lineWidth = 1;
    for (let y = BORDER + 8; y < CH - BORDER; y += 6) {
      ctx.beginPath(); ctx.moveTo(BORDER, y); ctx.lineTo(CW - BORDER, y); ctx.stroke();
    }

    // Gold border trim
    ctx.strokeStyle = '#d97706';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.roundRect(BORDER, BORDER, CW - BORDER * 2, CH - BORDER * 2, 16); ctx.stroke();
  }

  function drawDisc(d) {
    if (!d.alive) return;
    ctx.save();
    ctx.translate(d.x, d.y);

    // Shadow
    ctx.fillStyle = 'rgba(20, 40, 10, 0.24)';
    ctx.beginPath(); ctx.ellipse(3, 5, d.r, d.r * 0.9, 0, 0, Math.PI * 2); ctx.fill();

    // Translucent glass body
    const g = ctx.createRadialGradient(-5, -5, 2, 0, 0, d.r);
    g.addColorStop(0, d.pal.hi);
    g.addColorStop(0.58, d.pal.main);
    g.addColorStop(1, d.pal.rim);
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(0, 0, d.r, 0, Math.PI * 2); ctx.fill();

    // Decorative swirl inside glass ohajiki
    ctx.strokeStyle = d.pal.swirl;
    ctx.lineWidth = 2.6;
    ctx.globalAlpha = 0.7;
    ctx.beginPath(); ctx.arc(0, 0, d.r * 0.56, 0.3, 2.2); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, d.r * 0.42, 3.4, 5.1); ctx.stroke();
    ctx.globalAlpha = 1;

    // Kiriko star facets
    if (d.pal.special === 'kiriko') {
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 1.6;
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3;
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * d.r * 0.85, Math.sin(a) * d.r * 0.85); ctx.stroke();
      }
    }

    // Specular highlight & hit flash
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.beginPath(); ctx.ellipse(-5, -6, 5.5, 3.2, -0.6, 0, Math.PI * 2); ctx.fill();

    ctx.strokeStyle = d.hitFlash > 0 ? '#ffffff' : (d.role === 'target' ? '#fef08a' : d.pal.rim);
    ctx.lineWidth = d.role === 'target' || d.hitFlash > 0 ? 3 : 2;
    ctx.beginPath(); ctx.arc(0, 0, d.r, 0, Math.PI * 2); ctx.stroke();

    // Selected Take-Mode pair halos
    if (pairA && d.id === pairA.id || pairB && d.id === pairB.id) {
      const isStriker = d.id === strikerId;
      ctx.strokeStyle = isStriker ? '#fde047' : '#ffffff';
      ctx.lineWidth = isStriker ? 4 : 3;
      ctx.setLineDash([5, 4]);
      ctx.beginPath(); ctx.arc(0, 0, d.r + 6, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.restore();
  }

  function draw() {
    if (!ctx) return;
    if (extraCtrl) {
      extraCtrl.draw();
      return;
    }
    drawBoard();

    // Gap mode dashed golden crossing lines
    gates.forEach((g) => {
      ctx.save();
      ctx.strokeStyle = g.passed ? '#22c55e' : '#f59e0b';
      ctx.lineWidth = 4;
      ctx.setLineDash([7, 5]);
      ctx.beginPath(); ctx.moveTo(g.a.x, g.a.y); ctx.lineTo(g.b.x, g.b.y); ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    });

    // Drawn dividing line (Take mode)
    if (drawLine) {
      ctx.save();
      ctx.strokeStyle = drawLine.invalid ? '#dc2626' : '#0f766e';
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.setLineDash([8, 6]);
      ctx.beginPath(); ctx.moveTo(drawLine.x1, drawLine.y1); ctx.lineTo(drawLine.x2, drawLine.y2); ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    // Aim line between striker & partner in Take power phase
    if (phase === 'power' && strikerId && partnerId) {
      const s = discs.find((d) => d.id === strikerId && d.alive);
      const p = discs.find((d) => d.id === partnerId && d.alive);
      if (s && p) {
        ctx.save();
        ctx.strokeStyle = '#dc2626';
        ctx.lineWidth = 3;
        ctx.setLineDash([5, 5]);
        ctx.beginPath(); ctx.moveTo(s.x, s.y); ctx.lineTo(p.x, p.y); ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }
    }

    // Slingshot aim preview (Snipe / Gap)
    if (phase === 'sling' && dragStart && dragCur && strikerDisc) {
      const dx = dragStart.x - dragCur.x;
      const dy = dragStart.y - dragCur.y;
      const dist = Math.min(130, Math.hypot(dx, dy));
      if (dist > 8) {
        const ang = Math.atan2(dy, dx);
        ctx.save();
        ctx.strokeStyle = '#dc2626';
        ctx.lineWidth = 3.5;
        ctx.setLineDash([6, 5]);
        ctx.beginPath();
        ctx.moveTo(strikerDisc.x, strikerDisc.y);
        ctx.lineTo(strikerDisc.x + Math.cos(ang) * dist * 1.4, strikerDisc.y + Math.sin(ang) * dist * 1.4);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }
    }

    // Wooden peg bumpers
    pegs.forEach((pg) => {
      ctx.fillStyle = '#92400e';
      ctx.strokeStyle = '#451a03';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(pg.x, pg.y, pg.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#fde68a';
      ctx.beginPath(); ctx.arc(pg.x - 3, pg.y - 3, 3.5, 0, Math.PI * 2); ctx.fill();
    });

    discs.forEach(drawDisc);

    // Sparkles
    particles.forEach((p) => {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
    });
    ctx.globalAlpha = 1;

    // Power indicator bar during Take 'power' phase
    if (phase === 'power' && strikerId && partnerId) {
      const gx = 60, gw = CW - 120, gy = CH - 52, gh = 22;
      ctx.fillStyle = 'rgba(28, 25, 23, 0.85)';
      ctx.beginPath(); ctx.roundRect(gx - 6, gy - 6, gw + 12, gh + 12, 14); ctx.fill();
      ctx.fillStyle = '#334155';
      ctx.beginPath(); ctx.roundRect(gx, gy, gw, gh, 9); ctx.fill();

      // Dynamic sweet zone based on distance between A and B!
      const s = discs.find((d) => d.id === strikerId);
      const p = discs.find((d) => d.id === partnerId);
      const dist = (s && p) ? Math.hypot(p.x - s.x, p.y - s.y) : 120;
      const sweetCenter = Math.max(0.22, Math.min(0.84, dist / 280));
      ctx.fillStyle = '#22c55e';
      ctx.beginPath(); ctx.roundRect(gx + Math.max(0, sweetCenter - 0.14) * gw, gy + 3, 0.28 * gw, gh - 6, 7); ctx.fill();
      ctx.fillStyle = '#fde047';
      ctx.beginPath(); ctx.roundRect(gx + Math.max(0, sweetCenter - 0.05) * gw, gy + 3, 0.10 * gw, gh - 6, 5); ctx.fill();

      const mx = gx + gaugePos * gw;
      ctx.fillStyle = '#ef4444';
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.roundRect(mx - 5, gy - 4, 10, gh + 8, 4); ctx.fill(); ctx.stroke();
    }

    // Floats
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

  function loop(ts) {
    if (!ctx || phase === 'ready' || phase === 'result') return;
    const dt = Math.min(0.04, Math.max(0, (ts - lastTs) / 1000));
    lastTs = ts;

    if (extraCtrl) {
      extraCtrl.update(dt);
      extraCtrl.draw();
      if (ui.actionBtn) ui.actionBtn.textContent = extraCtrl.getActionLabel();
      rafId = requestAnimationFrame(loop);
      return;
    }

    if (phase === 'power') {
      gaugePos += gaugeDir * dt * 1.25;
      if (gaugePos >= 1) { gaugePos = 1; gaugeDir = -1; }
      else if (gaugePos <= 0) { gaugePos = 0; gaugeDir = 1; }
    } else if (phase === 'sim') {
      updateSim(dt);
    }
    updateFx(dt);
    draw();
    rafId = requestAnimationFrame(loop);
  }

  // ---------- UI Screens ----------
  function updateHud() {
    if (!ui.hud) return;
    if (selectedMode === 'take') {
      const rem = discs.filter((d) => d.alive).length;
      ui.hud.innerHTML = `
        <div class="hud-item"><span>${vsMode === 'pvp' ? '1P' : 'あなた'}</span><strong>${scores.p1} 個</strong></div>
        <div class="hud-item"><span>手番</span><strong style="color:#be123c">${getTurnName()}</strong></div>
        <div class="hud-item"><span>場残り</span><strong>${rem} 個</strong></div>
        <div class="hud-item"><span>${vsMode === 'pvp' ? '2P' : 'AI'}</span><strong>${scores.p2} 個</strong></div>
      `;
    } else {
      ui.hud.innerHTML = `
        <div class="hud-item"><span>モード</span><strong>${selectedMode === 'snipe' ? '狙い撃ち' : '間通し'}</strong></div>
        <div class="hud-item"><span>レベル</span><strong>Lv.${currentLevelNum}</strong></div>
        <div class="hud-item"><span>残り手数</span><strong style="color:#be123c">${shotsLeft}</strong></div>
        <div class="hud-item"><span>進捗</span><strong>${selectedMode === 'snipe' ? progress.snipeCleared.length : progress.gapCleared.length}/100</strong></div>
      `;
    }
  }

  function updateActionBtn() {
    if (!ui.actionBtn) return;
    if (selectedMode === 'take') {
      if (phase === 'line') {
        ui.actionBtn.disabled = true;
        ui.actionBtn.textContent = '〰️ 2つの間に指・マウスで線を引こう！';
      } else if (phase === 'power') {
        ui.actionBtn.disabled = false;
        ui.actionBtn.textContent = '💥 力を止めて弾く！（タップ / Space）';
      } else if (phase === 'ai_wait') {
        ui.actionBtn.disabled = true;
        ui.actionBtn.textContent = '🤖 AI の手番…';
      } else {
        ui.actionBtn.disabled = true;
        ui.actionBtn.textContent = '✨ 判定中…';
      }
    } else {
      ui.actionBtn.disabled = false;
      ui.actionBtn.textContent = selectedMode === 'snipe'
        ? '🎯 引いて離して狙い撃ち！（↻リトライ）'
        : '〰️ 引いて離して間通し！（↻リトライ）';
    }
  }

  function openLevelPicker() {
    const cleared = selectedMode === 'snipe' ? progress.snipeCleared : progress.gapCleared;
    const grid = Array.from({ length: 100 }, (_, i) => {
      const n = i + 1;
      const done = cleared.includes(n);
      return `<button type="button" class="ohj-lv-btn ${done ? 'is-done' : ''} ${n === currentLevelNum ? 'is-cur' : ''}" data-lv="${n}">${n}${done ? '✓' : ''}</button>`;
    }).join('');
    NYGP.Modal.open({
      title: `${MODES[selectedMode].label} レベル選択（${cleared.length}/100）`,
      content: `<div class="ohj-lv-grid">${grid}</div>`,
      actions: [{ label: '閉じる', variant: 'secondary' }]
    });
    document.querySelectorAll('.ohj-lv-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        NYGP.Audio.tap();
        currentLevelNum = Number(btn.dataset.lv);
        NYGP.Modal.close();
        startPlay();
      });
    });
  }

  function renderReady() {
    const hasGold = hasSkin('gold_ohajiki');
    const hasKiriko = hasSkin('kiriko_ohajiki');
    if (selectedSkin === 'gold' && !hasGold) selectedSkin = 'normal';
    if (selectedSkin === 'kiriko' && !hasKiriko) selectedSkin = 'normal';

    const modeBtns = Object.values(MODES).map((m) => `
      <button type="button" class="mode-pill ${m.id === selectedMode ? 'active' : ''}" data-mode="${m.id}">
        <span class="mode-name">${m.label}</span>
        <span class="mode-desc">${m.desc}</span>
      </button>
    `).join('');

    containerEl.innerHTML = `
      <div class="ohj-view ohj-ready-view" data-scroll-area="true">
        <div class="mochi-ready-card ohj-card">
          <p class="hero-kicker">第10弾・グランドフィナーレ！</p>
          <h1 class="mochi-title">おはじき</h1>
          <p class="mochi-lead">
            <strong>おはじき取り・狙い撃ち100面・間通し100面・積み・倒し</strong>に加え、<br>
            <strong>「サッカー」「カーリング」</strong>の超豪華7モード収録！
          </p>
          <div class="mochi-best-chip">
            🎯 狙い撃ち ${progress.snipeCleared.length}/100 ／ 〰️ 間通し ${progress.gapCleared.length}/100
          </div>

          <div class="mochi-mode-list">${modeBtns}</div>

          ${(selectedMode === 'take' || selectedMode === 'stack' || selectedMode === 'pick' || selectedMode === 'soccer' || selectedMode === 'curling') ? `
            <div class="skin-toggle-bar">
              <span>対戦：</span>
              <button type="button" class="link-btn ${vsMode === 'ai_normal' ? 'is-selected' : ''}" data-vs="ai_normal">🤖 AIふつう</button>
              <button type="button" class="link-btn ${vsMode === 'ai_oni' ? 'is-selected' : ''}" data-vs="ai_oni">🔥 AI鬼</button>
              <button type="button" class="link-btn ${vsMode === 'pvp' ? 'is-selected' : ''}" data-vs="pvp">👥 2P</button>
            </div>
            ${selectedMode === 'take' ? `
              <div class="skin-toggle-bar">
                <span>枚数：</span>
                <button type="button" class="link-btn ${takeCount === 12 ? 'is-selected' : ''}" data-count="12">12個</button>
                <button type="button" class="link-btn ${takeCount === 20 ? 'is-selected' : ''}" data-count="20">20個</button>
                <button type="button" class="link-btn ${takeCount === 30 ? 'is-selected' : ''}" data-count="30">30個</button>
                <button type="button" class="link-btn ${takeCount === 40 ? 'is-selected' : ''}" data-count="40">40個！</button>
              </div>
            ` : ''}
            ${selectedMode === 'pick' ? `
              <div class="skin-toggle-bar">
                <span>山の大きさ：</span>
                <button type="button" class="link-btn ${pickCount === 16 ? 'is-selected' : ''}" data-pickcount="16">16個</button>
                <button type="button" class="link-btn ${pickCount === 24 ? 'is-selected' : ''}" data-pickcount="24">24個</button>
                <button type="button" class="link-btn ${pickCount === 32 ? 'is-selected' : ''}" data-pickcount="32">32個！</button>
              </div>
            ` : ''}
          ` : `
            <div class="skin-toggle-bar">
              <button type="button" class="link-btn" id="ohj-pick-lv">📋 レベル選択（現在 Lv.${currentLevelNum}）</button>
            </div>
          `}

          ${(hasGold || hasKiriko) ? `
            <div class="skin-toggle-bar">
              <span>見た目：</span>
              <button type="button" class="link-btn ${selectedSkin === 'normal' ? 'is-selected' : ''}" data-skin="normal">通常</button>
              ${hasGold ? `<button type="button" class="link-btn ${selectedSkin === 'gold' ? 'is-selected' : ''}" data-skin="gold">✨ 黄金</button>` : ''}
              ${hasKiriko ? `<button type="button" class="link-btn ${selectedSkin === 'kiriko' ? 'is-selected' : ''}" data-skin="kiriko">💎 江戸切子</button>` : ''}
            </div>
          ` : ''}

          <button type="button" class="btn btn-primary mochi-start-btn" id="ohj-start-btn">
            💠 おはじきスタート！
          </button>
        </div>
      </div>
    `;

    containerEl.querySelectorAll('[data-mode]').forEach((b) => {
      b.addEventListener('click', () => {
        NYGP.Audio.unlock(); NYGP.Audio.tap();
        selectedMode = b.dataset.mode;
        if (selectedMode === 'snipe') currentLevelNum = progress.snipeMax;
        if (selectedMode === 'gap') currentLevelNum = progress.gapMax;
        renderReady();
      });
    });
    containerEl.querySelectorAll('[data-vs]').forEach((b) => {
      b.addEventListener('click', () => { NYGP.Audio.unlock(); NYGP.Audio.tap(); vsMode = b.dataset.vs; renderReady(); });
    });
    containerEl.querySelectorAll('[data-count]').forEach((b) => {
      b.addEventListener('click', () => { NYGP.Audio.unlock(); NYGP.Audio.tap(); takeCount = Number(b.dataset.count) || 20; renderReady(); });
    });
    containerEl.querySelectorAll('[data-pickcount]').forEach((b) => {
      b.addEventListener('click', () => { NYGP.Audio.unlock(); NYGP.Audio.tap(); pickCount = Number(b.dataset.pickcount) || 24; renderReady(); });
    });
    containerEl.querySelectorAll('[data-skin]').forEach((b) => {
      b.addEventListener('click', () => { NYGP.Audio.unlock(); NYGP.Audio.tap(); selectedSkin = b.dataset.skin; renderReady(); });
    });
    const pickBtn = containerEl.querySelector('#ohj-pick-lv');
    if (pickBtn) pickBtn.addEventListener('click', () => { NYGP.Audio.unlock(); NYGP.Audio.tap(); openLevelPicker(); });
    containerEl.querySelector('#ohj-start-btn').addEventListener('click', () => { NYGP.Audio.unlock(); startPlay(); });
  }

  function startPlay() {
    if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
    if (aiTimer) { clearTimeout(aiTimer); aiTimer = null; }
    if (endTimer) { clearTimeout(endTimer); endTimer = null; }
    if (extraCtrl) { extraCtrl.destroy(); extraCtrl = null; }
    particles = [];
    floats = [];
    dragStart = null;
    dragCur = null;

    const isPuzzle = selectedMode === 'snipe' || selectedMode === 'gap';
    const isExtra = selectedMode === 'stack' || selectedMode === 'pick' || selectedMode === 'soccer' || selectedMode === 'curling';

    if (selectedMode === 'take') initTakeBoard();
    else if (isPuzzle) initPuzzleLevel(selectedMode, currentLevelNum);
    else phase = 'extra';

    NYGP.Audio.playBgm('ohajiki');

    containerEl.innerHTML = `
      <div class="ohj-view ohj-play-view" id="ohj-play-root">
        <div class="ohj-hud" id="ohj-hud"></div>
        <div class="ohj-canvas-wrap">
          <canvas id="ohajiki-canvas" aria-label="おはじき盤面"></canvas>
        </div>
        <div class="ohj-footer-bar">
          <button type="button" class="btn btn-primary ohj-action-btn" id="ohj-action-btn"></button>
          ${isPuzzle ? `<button type="button" class="link-btn ohj-lv-open-btn" id="ohj-play-lv">Lv</button>` : ''}
        </div>
      </div>
    `;

    ui = {
      hud: containerEl.querySelector('#ohj-hud'),
      actionBtn: containerEl.querySelector('#ohj-action-btn')
    };

    setupCanvas();

    if (isExtra && NYGP.OhajikiExtra) {
      const renderExtraHud = (h) => {
        if (!ui.hud) return;
        ui.hud.innerHTML = `
          <div class="hud-item"><span>${h.col1[0]}</span><strong>${h.col1[1]}</strong></div>
          <div class="hud-item"><span>${h.col2[0]}</span><strong style="color:#be123c">${h.col2[1]}</strong></div>
          <div class="hud-item"><span>${h.col3[0]}</span><strong>${h.col3[1]}</strong></div>
          <div class="hud-item"><span>${h.col4[0]}</span><strong>${h.col4[1]}</strong></div>
        `;
      };
      const finishExtra = (res) => {
        if (extraCtrl) { extraCtrl.destroy(); extraCtrl = null; }
        phase = 'result';
        const p1Win = res.winner === 'p1';
        const coins = p1Win ? 28 : 10;
        NYGP.Store.addCoins(coins);
        NYGP.Store.incrementPlayCount('ohajiki');
        const newly = [];
        if (vsMode !== 'pvp' && p1Win && NYGP.Store.unlockSkin('gold_ohajiki')) newly.push('gold_ohajiki');
        NYGP.Audio.playBgm(p1Win || vsMode === 'pvp' ? 'result' : 'gameover', { forceRestart: true });
        if (newly.length > 0) setTimeout(() => NYGP.Audio.skinUnlock(), 550);
        const wName = vsMode === 'pvp' ? (p1Win ? '1P' : '2P') : (p1Win ? 'あなた' : 'AI');
        const detail = selectedMode === 'stack'
          ? `記録：${res.height} 段で崩壊！`
          : (selectedMode === 'pick'
            ? (res.perfectClear ? 'パーフェクト完取！' : `お盆落下決着！（${res.taken}個ゲット）`)
            : (res.scoreText || '試合終了！'));
        const heading = res.winner === 'draw' ? '引き分け！' : `${wName} の勝利！`;
        renderResultCard(heading, detail, coins, newly, null);
      };
      if (selectedMode === 'stack') {
        extraCtrl = NYGP.OhajikiExtra.createStackController({
          ctx, vsMode, onHud: renderExtraHud, onFinish: finishExtra,
          getSkinPalette: () => (selectedSkin === 'normal' ? null : getStrikerPalette())
        });
      } else if (selectedMode === 'pick') {
        extraCtrl = NYGP.OhajikiExtra.createPickController({
          ctx, vsMode, count: pickCount, onHud: renderExtraHud, onFinish: finishExtra
        });
      } else if (selectedMode === 'soccer') {
        extraCtrl = NYGP.OhajikiSoccer.createSoccerController({
          ctx, vsMode, onHud: renderExtraHud, onFinish: finishExtra
        });
      } else {
        extraCtrl = NYGP.OhajikiCurling.createCurlingController({
          ctx, vsMode, onHud: renderExtraHud, onFinish: finishExtra
        });
      }
      ui.actionBtn.disabled = false;
      ui.actionBtn.textContent = extraCtrl.getActionLabel();
    } else {
      updateHud();
      updateActionBtn();
    }

    ui.actionBtn.addEventListener('click', () => {
      NYGP.Audio.unlock();
      if (extraCtrl) {
        extraCtrl.handleAction();
      } else if (selectedMode === 'take' && phase === 'power') {
        fireTakeShot(gaugePos, 0.02);
      } else if (isPuzzle) {
        NYGP.Audio.tap();
        initPuzzleLevel(selectedMode, currentLevelNum);
        updateHud();
      }
    });

    const lvOpenBtn = containerEl.querySelector('#ohj-play-lv');
    if (lvOpenBtn) lvOpenBtn.addEventListener('click', () => { NYGP.Audio.unlock(); NYGP.Audio.tap(); openLevelPicker(); });

    canvas.addEventListener('pointerdown', (e) => {
      NYGP.Audio.unlock();
      e.preventDefault();
      const pt = mapClient(e.clientX, e.clientY);

      if (extraCtrl) {
        extraCtrl.handlePointerDown(pt.x, pt.y);
        return;
      }

      if (selectedMode === 'take') {
        if (phase === 'line') {
          drawLine = { x1: pt.x, y1: pt.y, x2: pt.x, y2: pt.y, invalid: false };
          try { canvas.setPointerCapture(e.pointerId); } catch (_err) {}
        } else if (phase === 'power') {
          // Clicking either A or B switches striker; clicking elsewhere shoots!
          if (pairA && Math.hypot(pt.x - pairA.x, pt.y - pairA.y) <= DISC_R + 14) {
            strikerId = pairA.id; partnerId = pairB.id; NYGP.Audio.tap();
          } else if (pairB && Math.hypot(pt.x - pairB.x, pt.y - pairB.y) <= DISC_R + 14) {
            strikerId = pairB.id; partnerId = pairA.id; NYGP.Audio.tap();
          } else {
            fireTakeShot(gaugePos, 0.02);
          }
        }
      } else if (phase === 'sling' && strikerDisc) {
        dragStart = { x: strikerDisc.x, y: strikerDisc.y };
        dragCur = pt;
        try { canvas.setPointerCapture(e.pointerId); } catch (_err) {}
      }
    });

    canvas.addEventListener('pointermove', (e) => {
      const pt = mapClient(e.clientX, e.clientY);
      if (extraCtrl) {
        extraCtrl.handlePointerMove(pt.x, pt.y);
        return;
      }
      if (selectedMode === 'take' && phase === 'line' && drawLine) {
        drawLine.x2 = pt.x;
        drawLine.y2 = pt.y;
        drawLine.invalid = checkLineTouch(drawLine.x1, drawLine.y1, drawLine.x2, drawLine.y2);
      } else if (selectedMode !== 'take' && phase === 'sling' && dragStart) {
        dragCur = pt;
      }
    });

    const onUp = () => {
      if (extraCtrl) {
        if (typeof extraCtrl.handlePointerUp === 'function') extraCtrl.handlePointerUp();
        return;
      }
      if (selectedMode === 'take' && phase === 'line' && drawLine) {
        const len = Math.hypot(drawLine.x2 - drawLine.x1, drawLine.y2 - drawLine.y1);
        if (len < 18) { drawLine = null; return; }
        if (drawLine.invalid) {
          NYGP.Audio.ohajikiFoul();
          switchTakeTurn('線がおはじきに触れた！アウト！');
          return;
        }
        const pair = findClosestPairAcrossLine(drawLine.x1, drawLine.y1, drawLine.x2, drawLine.y2);
        if (!pair) {
          spawnFloat(CW / 2, 54, '両側におはじきがありません', '#64748b', false);
          drawLine = null;
          return;
        }
        NYGP.Audio.ohajikiDraw();
        pairA = pair.a;
        pairB = pair.b;
        strikerId = pairA.id;
        partnerId = pairB.id;
        gaugePos = 0.05;
        gaugeDir = 1;
        phase = 'power';
        spawnFloat(CW / 2, 48, '弾く方をタップか、そのまま力加減で発射！', '#0f766e', false);
        updateActionBtn();
      } else if (selectedMode !== 'take' && phase === 'sling' && dragStart && dragCur && strikerDisc) {
        const dx = dragStart.x - dragCur.x;
        const dy = dragStart.y - dragCur.y;
        const dist = Math.min(135, Math.hypot(dx, dy));
        dragStart = null;
        dragCur = null;
        if (dist > 14) {
          const ang = Math.atan2(dy, dx);
          const spd = dist * 5.6;
          strikerDisc.vx = Math.cos(ang) * spd;
          strikerDisc.vy = Math.sin(ang) * spd;
          shotsLeft = Math.max(0, shotsLeft - 1);
          simElapsed = 0;
          phase = 'sim';
          NYGP.Audio.ohajikiFlick();
          updateHud();
        }
      }
    };
    canvas.addEventListener('pointerup', onUp);
    canvas.addEventListener('pointercancel', onUp);

    lastTs = performance.now();
    draw();
    rafId = requestAnimationFrame(loop);
  }

  function renderResultCard(title, sub, coins, newly, nextLv) {
    const unlockHtml = newly.length > 0
      ? `<div class="unlock-banner">🎁 新スキン解放！${newly.map((id) => { const s = NYGP.CONFIG.skins.find((x) => x.id === id); return s ? `<strong>${s.emoji} ${s.name}</strong>` : id; }).join('・')}</div>`
      : '';
    containerEl.innerHTML = `
      <div class="ohj-view ohj-ready-view" data-scroll-area="true">
        <div class="mochi-result-card ohj-card">
          <div class="result-reason-badge badge-clear">${title}</div>
          <div class="result-title-emoji">💠</div>
          <p class="mochi-lead">${sub}</p>
          ${unlockHtml}
          <div class="result-stats-grid">
            <div class="res-stat"><span>獲得コイン</span><strong class="coin-gain">+${coins} 🪙</strong></div>
            <div class="res-stat"><span>狙い撃ち</span><strong>${progress.snipeCleared.length}/100</strong></div>
            <div class="res-stat"><span>間通し</span><strong>${progress.gapCleared.length}/100</strong></div>
          </div>
          <div class="result-actions">
            ${nextLv ? `<button type="button" class="btn btn-primary" id="ohj-next">➡️ Lv.${nextLv} へ進む</button>` : ''}
            <button type="button" class="btn ${nextLv ? 'btn-secondary' : 'btn-primary'}" id="ohj-retry">🔄 もう一度</button>
            <button type="button" class="btn btn-secondary" id="ohj-mode">⚙️ モード選択</button>
            <button type="button" class="btn btn-outline" id="ohj-portal">← ポータルへ戻る</button>
          </div>
        </div>
      </div>
    `;
    const nextBtn = containerEl.querySelector('#ohj-next');
    if (nextBtn) nextBtn.addEventListener('click', () => { NYGP.Audio.unlock(); currentLevelNum = nextLv; startPlay(); });
    containerEl.querySelector('#ohj-retry').addEventListener('click', () => { NYGP.Audio.unlock(); startPlay(); });
    containerEl.querySelector('#ohj-mode').addEventListener('click', () => { NYGP.Audio.unlock(); NYGP.Audio.tap(); phase = 'ready'; NYGP.Audio.playBgm('ohajiki'); renderReady(); });
    containerEl.querySelector('#ohj-portal').addEventListener('click', () => { NYGP.Audio.unlock(); NYGP.Audio.tap(); if (callbacksRef && callbacksRef.onBack) callbacksRef.onBack(); });
  }

  function onKeyDown(e) {
    if (e.repeat) return;
    const modal = document.getElementById('nygp-modal-backdrop');
    if (modal && !modal.classList.contains('hidden')) return;
    if (e.code === 'Space') {
      if (extraCtrl) {
        e.preventDefault();
        extraCtrl.handleAction();
      } else if (phase === 'power' && selectedMode === 'take') {
        e.preventDefault();
        fireTakeShot(gaugePos, 0.02);
      } else if (phase === 'ready' || phase === 'result') {
        e.preventDefault();
        NYGP.Audio.unlock();
        startPlay();
      }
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
    if (aiTimer) { clearTimeout(aiTimer); aiTimer = null; }
    if (endTimer) { clearTimeout(endTimer); endTimer = null; }
    if (extraCtrl) { extraCtrl.destroy(); extraCtrl = null; }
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
