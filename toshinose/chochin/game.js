/* 年越し・提灯リレー 3D（ライツアウト系 3Dパズル）
 * - 外部ライブラリ不使用（Vanilla JS + Canvas 2D 透視投影3Dエンジン）
 * - 夜の神社参道・石畳・朱色の大鳥居・揺れる和紙提灯・温かい照り返し
 * - カメラ視点プリセット + 背景ドラッグでの自由回転（Yaw / Pitch）
 * - すべてのステージは全灯状態から既知の反転タップ集合で生成するため 100% クリア可能
 * - GF(2) パリティ追跡により、どの手順を踏んでも常に正確なヒントを表示可能
 */
(function () {
  'use strict';

  const STORAGE_KEY = 'toshinose_chochin_progress_v1';

  // 各ステージ：taps は「全灯状態から適用する反転座標 [r, c] の組」
  // 同じ taps をプレイヤーが押せば必ず全灯になる（数学的に 100% 解法保証）
  const STAGES = [
    {
      id: 1,
      badge: '第1夜 / 入門 (3×3)',
      name: '鳥居前の灯り',
      goal: '提灯をタップして、自分と十字（上下左右）の灯りを灯しましょう。',
      size: 3,
      taps: [[1, 1], [0, 0]]
    },
    {
      id: 2,
      badge: '第2夜 / 初級 (3×3)',
      name: '三つ灯りの参道',
      goal: '隅と中央の組み合わせを読み解いて、9灯すべてに光を。',
      size: 3,
      taps: [[0, 1], [1, 0], [2, 2]]
    },
    {
      id: 3,
      badge: '第3夜 / 中級 (3×3)',
      name: '四隅の呼び灯',
      goal: '左右対称の模様。焦らず一手ずつ灯りを繋げよう。',
      size: 3,
      taps: [[0, 0], [0, 2], [2, 0], [2, 2]]
    },
    {
      id: 4,
      badge: '第4夜 / 中級 (4×4)',
      name: '境内の十六夜',
      goal: '参道が広がって16灯に。上から順に揃えるのもコツです。',
      size: 4,
      taps: [[0, 1], [1, 2], [2, 0], [3, 3]]
    },
    {
      id: 5,
      badge: '第5夜 / 上級 (4×4)',
      name: '石畳と連なる灯',
      goal: '斜めと十字が交わる美しい難題。ヒントも活用してみてね。',
      size: 4,
      taps: [[0, 0], [0, 3], [1, 1], [2, 2], [3, 1]]
    },
    {
      id: 6,
      badge: '第6夜 / 大参道 (5×5)',
      name: '除夜の大提灯',
      goal: '25灯すべてに温かい灯りをともして、清らかな新年へ！',
      size: 5,
      taps: [[0, 2], [1, 1], [1, 3], [2, 2], [3, 0], [4, 4]]
    }
  ];

  // カメラプリセット
  const CAM_PRESETS = {
    front: { yaw: 0.0, pitch: 0.34, dist: 1.05 },
    angle: { yaw: 0.48, pitch: 0.38, dist: 1.1 },
    top:   { yaw: 0.0, pitch: 0.96, dist: 1.08 }
  };

  // DOM 参照
  const canvas = document.getElementById('lantern-canvas');
  const ctx = canvas.getContext('2d');
  const stageBadgeEl = document.getElementById('stage-badge');
  const stageNameEl = document.getElementById('stage-name');
  const stageGoalEl = document.getElementById('stage-goal');
  const litEl = document.getElementById('lit-count');
  const movesEl = document.getElementById('moves-count');
  const parEl = document.getElementById('par-count');
  const undoBtn = document.getElementById('btn-undo');
  const resetBtn = document.getElementById('btn-reset');
  const hintBtn = document.getElementById('btn-hint');
  const pillsEl = document.getElementById('stage-pills');
  const camBtns = Array.from(document.querySelectorAll('.cam-btn'));
  const clearModal = document.getElementById('clear-modal');
  const clearMovesEl = document.getElementById('clear-moves');
  const clearParEl = document.getElementById('clear-par');
  const clearMsgEl = document.getElementById('clear-message');
  const clearReplayBtn = document.getElementById('btn-clear-replay');
  const clearNextBtn = document.getElementById('btn-clear-next');

  // 状態
  let progress = loadProgress();
  let stageIdx = 0;
  let size = 3;
  let lit = [];          // boolean[r][c]
  let glow = [];         // number[r][c] 0..1 滑らか補間用
  let swayPhase = [];    // number[r][c]
  let solutionSet = new Set(); // "r,c" 残りの正解タップ集合（GF(2) XOR管理）
  let history = [];      // [{r, c}]
  let moves = 0;
  let cleared = false;
  let hintCell = null;   // { r, c, time }
  let hoverCell = null;  // { r, c }
  let tapRipples = [];   // [{ r, c, start }]

  // 3Dカメラ
  let cam = { ...CAM_PRESETS.front };
  let camTarget = { ...CAM_PRESETS.front };

  // ポインタ / 描画
  let width = 640, height = 480;
  let renderedLanterns = []; // 当たり判定用（前面優先ソート済みのスクリーン座標）
  let pointerState = null;
  let stars = [];
  let rafId = 0;
  let lastTime = 0;

  function loadProgress() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch (e) {
      return {};
    }
  }

  function saveProgress() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
    } catch (e) {
      // ignore
    }
  }

  function currentStage() {
    return STAGES[stageIdx];
  }

  function cellKey(r, c) {
    return r + ',' + c;
  }

  function toggleCross(grid, r, c) {
    const dirs = [[0, 0], [-1, 0], [1, 0], [0, -1], [0, 1]];
    for (const [dr, dc] of dirs) {
      const nr = r + dr, nc = c + dc;
      if (nr >= 0 && nr < size && nc >= 0 && nc < size) {
        grid[nr][nc] = !grid[nr][nc];
      }
    }
  }

  function buildStagePills() {
    pillsEl.innerHTML = '';
    STAGES.forEach((st, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'stage-pill';
      if (idx === stageIdx) btn.classList.add('is-active');
      if (progress[st.id] && progress[st.id].best) btn.classList.add('is-cleared');
      btn.textContent = st.id;
      btn.title = st.name;
      btn.addEventListener('click', () => {
        if (window.WaAudio) window.WaAudio.playClick();
        loadStage(idx);
      });
      pillsEl.appendChild(btn);
    });
  }

  function loadStage(idx) {
    stageIdx = Math.max(0, Math.min(STAGES.length - 1, idx));
    const st = currentStage();
    size = st.size;
    lit = Array.from({ length: size }, () => Array(size).fill(true));
    swayPhase = Array.from({ length: size }, (_, r) =>
      Array.from({ length: size }, (__, c) => r * 1.13 + c * 1.71)
    );
    solutionSet = new Set();
    for (const [r, c] of st.taps) {
      toggleCross(lit, r, c);
      const k = cellKey(r, c);
      if (solutionSet.has(k)) solutionSet.delete(k);
      else solutionSet.add(k);
    }
    glow = lit.map((row) => row.map((v) => (v ? 1 : 0)));
    history = [];
    moves = 0;
    cleared = false;
    hintCell = null;
    tapRipples = [];
    clearModal.classList.remove('is-open');
    updateHUD();
    buildStagePills();
  }

  function countLit() {
    let n = 0;
    for (let r = 0; r < size; r++)
      for (let c = 0; c < size; c++)
        if (lit[r][c]) n++;
    return n;
  }

  function updateHUD() {
    const st = currentStage();
    const total = size * size;
    const nLit = countLit();
    stageBadgeEl.textContent = st.badge;
    stageNameEl.textContent = st.name;
    stageGoalEl.textContent = st.goal;
    litEl.textContent = `${nLit}/${total}`;
    movesEl.textContent = String(moves);
    parEl.textContent = String(st.taps.length);
    undoBtn.disabled = history.length === 0 || cleared;
  }

  function initStars() {
    stars = [];
    for (let i = 0; i < 65; i++) {
      stars.push({
        x: Math.random(),
        y: Math.random() * 0.46,
        r: 0.7 + Math.random() * 1.4,
        a: 0.25 + Math.random() * 0.6,
        p: Math.random() * Math.PI * 2
      });
    }
  }

  function resize() {
    const rect = canvas.parentElement.getBoundingClientRect();
    width = Math.max(240, rect.width);
    height = Math.max(220, rect.height);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    canvas.style.width = width + 'px';
    canvas.style.height = height + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  // ===== 3D 透視投影 =====
  function project(x, y, z) {
    // y: 上向き正, x: 右向き正, z: 奥向き正（鳥居が奥側 +Z）
    const cy = Math.cos(cam.yaw), sy = Math.sin(cam.yaw);
    const cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch);

    // Yaw 回転（Y軸回り）
    const rx = x * cy - z * sy;
    const rz1 = x * sy + z * cy;
    const ry1 = y;

    // Pitch 回転（X軸回り：カメラを上前方から見下ろす。+Zほど画面上・奥へ縮小）
    const ry = ry1 * cp + rz1 * sp;
    const rz = -ry1 * sp + rz1 * cp;

    const camDist = (size * 1.55 + 3.2) * cam.dist;
    const dz = rz + camDist;
    if (dz <= 0.3) return null;

    const minSide = Math.min(width, height);
    const fov = minSide * 1.12;
    const scale = fov / dz;
    const centerY = height * 0.62;
    return {
      sx: width * 0.5 + rx * scale,
      sy: centerY - ry * scale,
      scale,
      depth: dz
    };
  }

  function gridToWorld(r, c) {
    const spacing = size >= 5 ? 1.18 : size === 4 ? 1.32 : 1.52;
    const offset = (size - 1) * 0.5 * spacing;
    return {
      x: c * spacing - offset,
      z: ((size - 1) - r) * spacing - offset, // r=0 が奥（鳥居側）
      spacing
    };
  }

  function applyMove(r, c, isUndo = false) {
    if (cleared && !isUndo) return;
    toggleCross(lit, r, c);
    const k = cellKey(r, c);
    if (solutionSet.has(k)) solutionSet.delete(k);
    else solutionSet.add(k);

    if (isUndo) {
      moves = Math.max(0, moves - 1);
      if (window.WaAudio) window.WaAudio.playUndo();
    } else {
      history.push({ r, c });
      moves++;
      tapRipples.push({ r, c, start: performance.now() });
      const litNow = countLit();
      if (window.WaAudio) window.WaAudio.playLanternToggle(litNow, lit[r][c]);
    }
    hintCell = null;
    updateHUD();

    if (!isUndo && countLit() === size * size) {
      cleared = true;
      const st = currentStage();
      const prevBest = progress[st.id] && progress[st.id].best;
      if (!prevBest || moves < prevBest) {
        progress[st.id] = { best: moves, clearedAt: Date.now() };
        saveProgress();
      }
      buildStagePills();
      if (window.WaAudio) window.WaAudio.playClear();
      setTimeout(() => {
        if (!cleared) return;
        const isLast = stageIdx >= STAGES.length - 1;
        clearMovesEl.textContent = String(moves);
        clearParEl.textContent = String(st.taps.length);
        clearMsgEl.textContent = isLast
          ? 'すべての夜の参道に光が満ちました！清々しい新年をお迎えください。'
          : 'すべての提灯に温かい灯りがともりました！次の参道へ進みましょう。';
        clearNextBtn.textContent = isLast ? '第1夜へ戻る' : '次の夜へ →';
        clearModal.classList.add('is-open');
      }, 900);
    }
  }

  function undo() {
    if (cleared || history.length === 0) return;
    const last = history.pop();
    applyMove(last.r, last.c, true);
  }

  function showHint() {
    if (cleared) return;
    if (window.WaAudio) window.WaAudio.playClick();
    const first = solutionSet.values().next().value;
    if (!first) {
      // 万が一空になっていればやり直し案内
      window.ToshinoseApp.toast('すべての灯りが揃う手前です。そのままお試しください。');
      return;
    }
    const [r, c] = first.split(',').map(Number);
    hintCell = { r, c, startedAt: performance.now() };
    window.ToshinoseApp.toast(`ヒント：光る輪が出ている提灯（${r + 1}段・左から${c + 1}番目）をタップ`, 2800);
  }

  // ===== 3D 描画 =====
  function render(now) {
    const dt = Math.min(0.05, (now - lastTime) * 0.001 || 0.016);
    lastTime = now;

    // カメラ滑らか補間
    const lerp = 1 - Math.pow(0.001, dt);
    cam.yaw += (camTarget.yaw - cam.yaw) * lerp;
    cam.pitch += (camTarget.pitch - cam.pitch) * lerp;
    cam.dist += (camTarget.dist - cam.dist) * lerp;

    // 灯りの滑らか補間
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        const target = lit[r][c] ? 1 : 0;
        glow[r][c] += (target - glow[r][c]) * Math.min(1, dt * 8.5);
      }
    }

    const totalGlowRatio = countLit() / (size * size);

    // 1. 夜空グラデーション（点灯が進むほどほんのり温かく夜明け前の茜が差す）
    const sky = ctx.createLinearGradient(0, 0, 0, height);
    const warm = Math.round(totalGlowRatio * 28);
    sky.addColorStop(0, `rgb(${11 + Math.round(warm * 0.4)}, ${15 + Math.round(warm * 0.3)}, ${30 + Math.round(warm * 0.35)})`);
    sky.addColorStop(0.48, `rgb(${22 + warm}, ${22 + Math.round(warm * 0.65)}, ${42 + Math.round(warm * 0.3)})`);
    sky.addColorStop(1, '#11131b');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, width, height);

    // 星
    for (const s of stars) {
      const tw = 0.72 + 0.28 * Math.sin(now * 0.0012 + s.p);
      ctx.fillStyle = `rgba(255, 244, 214, ${s.a * tw * (1 - totalGlowRatio * 0.28)})`;
      ctx.beginPath();
      ctx.arc(s.x * width, s.y * height, s.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // 月（右上）
    const mx = width * 0.82, my = height * 0.16, mr = Math.max(16, Math.min(width, height) * 0.042);
    const moonGlow = ctx.createRadialGradient(mx, my, mr * 0.2, mx, my, mr * 3.2);
    moonGlow.addColorStop(0, 'rgba(255, 238, 190, 0.32)');
    moonGlow.addColorStop(1, 'rgba(255, 238, 190, 0)');
    ctx.fillStyle = moonGlow;
    ctx.beginPath(); ctx.arc(mx, my, mr * 3.2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f8ebc4';
    ctx.beginPath(); ctx.arc(mx, my, mr, 0, Math.PI * 2); ctx.fill();

    // 2. 参道の石畳フロア（3Dポリゴン）
    const halfSpan = (size * (size >= 5 ? 1.18 : size === 4 ? 1.32 : 1.52)) * 0.5 + 0.9;
    const pFL = project(-halfSpan, 0, -halfSpan);
    const pFR = project(halfSpan, 0, -halfSpan);
    const pBR = project(halfSpan, 0, halfSpan + 1.4);
    const pBL = project(-halfSpan, 0, halfSpan + 1.4);

    if (pFL && pFR && pBR && pBL) {
      ctx.beginPath();
      ctx.moveTo(pFL.sx, pFL.sy);
      ctx.lineTo(pFR.sx, pFR.sy);
      ctx.lineTo(pBR.sx, pBR.sy);
      ctx.lineTo(pBL.sx, pBL.sy);
      ctx.closePath();
      const groundGrad = ctx.createLinearGradient(0, pBL.sy, 0, pFL.sy);
      groundGrad.addColorStop(0, '#1e1c24');
      groundGrad.addColorStop(1, '#2b2528');
      ctx.fillStyle = groundGrad;
      ctx.fill();
      ctx.strokeStyle = 'rgba(217, 177, 92, 0.25)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    // 石畳の目地ライン
    ctx.strokeStyle = 'rgba(255, 232, 190, 0.08)';
    ctx.lineWidth = 1;
    for (let i = 0; i <= size; i++) {
      const sp = size >= 5 ? 1.18 : size === 4 ? 1.32 : 1.52;
      const off = (size - 1) * 0.5 * sp + sp * 0.5;
      const v = i * sp - off;
      const a = project(v, 0.01, -halfSpan);
      const b = project(v, 0.01, halfSpan + 1.0);
      if (a && b) {
        ctx.beginPath(); ctx.moveTo(a.sx, a.sy); ctx.lineTo(b.sx, b.sy); ctx.stroke();
      }
      const c1 = project(-halfSpan, 0.01, v);
      const c2 = project(halfSpan, 0.01, v);
      if (c1 && c2) {
        ctx.beginPath(); ctx.moveTo(c1.sx, c1.sy); ctx.lineTo(c2.sx, c2.sy); ctx.stroke();
      }
    }

    // 3. 朱色の大鳥居（参道の奥）
    drawTorii(halfSpan + 1.05, totalGlowRatio);

    // 4. 提灯の地面への照り返し（先に描く）
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        const g = glow[r][c];
        const wp = gridToWorld(r, c);
        const pg = project(wp.x, 0.02, wp.z);
        if (!pg) continue;
        const rad = Math.max(12, pg.scale * 0.78);
        if (g > 0.02) {
          const refl = ctx.createRadialGradient(pg.sx, pg.sy, 2, pg.sx, pg.sy, rad);
          refl.addColorStop(0, `rgba(255, 190, 88, ${g * 0.42})`);
          refl.addColorStop(1, 'rgba(255, 150, 50, 0)');
          ctx.fillStyle = refl;
          ctx.beginPath();
          ctx.ellipse(pg.sx, pg.sy, rad, rad * 0.58, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        // 台座（小さな石の基礎）
        ctx.fillStyle = g > 0.5 ? 'rgba(90, 74, 58, 0.85)' : 'rgba(42, 42, 54, 0.8)';
        ctx.beginPath();
        ctx.ellipse(pg.sx, pg.sy, rad * 0.24, rad * 0.14, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 十字連動の波紋エフェクト（タップ時）
    tapRipples = tapRipples.filter((rp) => now - rp.start < 420);
    for (const rp of tapRipples) {
      const t = (now - rp.start) / 420;
      const wp = gridToWorld(rp.r, rp.c);
      const pg = project(wp.x, 0.05, wp.z);
      if (!pg) continue;
      ctx.strokeStyle = `rgba(255, 224, 140, ${(1 - t) * 0.65})`;
      ctx.lineWidth = 2.5;
      const rr = pg.scale * (0.28 + t * 1.15);
      ctx.beginPath();
      ctx.ellipse(pg.sx, pg.sy, rr, rr * 0.58, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    // 5. 提灯（奥から手前の順に Zソートして描画）
    const items = [];
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        const wp = gridToWorld(r, c);
        const sway = Math.sin(now * 0.0014 + swayPhase[r][c]) * 0.06;
        const baseP = project(wp.x, 0, wp.z);
        const topP = project(wp.x, 1.55, wp.z);
        const lanternP = project(wp.x + sway, 1.02, wp.z);
        if (!baseP || !topP || !lanternP) continue;
        items.push({ r, c, wp, sway, baseP, topP, lanternP, depth: lanternP.depth });
      }
    }

    items.sort((a, b) => b.depth - a.depth);
    renderedLanterns = [];

    for (const it of items) {
      const isHint = hintCell && hintCell.r === it.r && hintCell.c === it.c;
      const isHover = hoverCell && hoverCell.r === it.r && hoverCell.c === it.c;
      // 十字プレビュー判定（ホバー時）
      const isCrossHover = hoverCell && !cleared &&
        (Math.abs(hoverCell.r - it.r) + Math.abs(hoverCell.c - it.c) === 1);

      const g = glow[it.r][it.c];
      const lr = Math.max(11, it.lanternP.scale * 0.36);
      const lh = lr * 1.18;

      // 支柱（黒い竹柱＋腕木）
      ctx.strokeStyle = '#3b2e26';
      ctx.lineWidth = Math.max(2, it.baseP.scale * 0.065);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(it.baseP.sx, it.baseP.sy);
      ctx.lineTo(it.topP.sx, it.topP.sy);
      ctx.stroke();

      // 提灯を吊るす細い紐
      ctx.strokeStyle = '#a88a55';
      ctx.lineWidth = Math.max(1, it.lanternP.scale * 0.02);
      ctx.beginPath();
      ctx.moveTo(it.topP.sx, it.topP.sy);
      ctx.lineTo(it.lanternP.sx, it.lanternP.sy - lh * 0.92);
      ctx.stroke();

      // 外光ハロー
      if (g > 0.02) {
        const halo = ctx.createRadialGradient(it.lanternP.sx, it.lanternP.sy, lr * 0.15, it.lanternP.sx, it.lanternP.sy, lr * 2.5);
        halo.addColorStop(0, `rgba(255, 224, 130, ${g * 0.56})`);
        halo.addColorStop(0.45, `rgba(245, 145, 58, ${g * 0.24})`);
        halo.addColorStop(1, 'rgba(245, 120, 40, 0)');
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(it.lanternP.sx, it.lanternP.sy, lr * 2.5, 0, Math.PI * 2);
        ctx.fill();
      }

      // 提灯本体（消灯時は落ち着いた暗朱／生成り、点灯時は温かい琥珀色）
      const bodyGrad = ctx.createRadialGradient(
        it.lanternP.sx - lr * 0.18,
        it.lanternP.sy - lh * 0.12,
        lr * 0.12,
        it.lanternP.sx,
        it.lanternP.sy,
        lh * 1.1
      );
      if (g > 0.05) {
        const rC = Math.round(92 + g * 163);
        const gC = Math.round(58 + g * 176);
        const bC = Math.round(64 + g * 76);
        bodyGrad.addColorStop(0, `rgb(${Math.min(255, rC + 25)}, ${Math.min(255, gC + 25)}, ${Math.min(255, bC + 35)})`);
        bodyGrad.addColorStop(0.55, `rgb(${Math.round(90 + g * 150)}, ${Math.round(50 + g * 95)}, ${Math.round(50 + g * 12)})`);
        bodyGrad.addColorStop(1, `rgb(${Math.round(60 + g * 110)}, ${Math.round(32 + g * 34)}, ${Math.round(34)})`);
      } else {
        bodyGrad.addColorStop(0, '#6a5b58');
        bodyGrad.addColorStop(0.6, '#43383c');
        bodyGrad.addColorStop(1, '#262028');
      }

      ctx.beginPath();
      ctx.ellipse(it.lanternP.sx, it.lanternP.sy, lr, lh, 0, 0, Math.PI * 2);
      ctx.fillStyle = bodyGrad;
      ctx.fill();
      ctx.strokeStyle = isHover ? '#fff0ba' : isCrossHover ? 'rgba(255, 224, 150, 0.7)' : 'rgba(35, 18, 12, 0.7)';
      ctx.lineWidth = isHover ? 2.8 : isCrossHover ? 2.0 : 1.3;
      ctx.stroke();

      // 提灯のひご（横筋）
      ctx.strokeStyle = `rgba(60, 24, 14, ${0.28 + g * 0.1})`;
      ctx.lineWidth = Math.max(0.8, lr * 0.045);
      for (const frac of [-0.5, -0.18, 0.18, 0.5]) {
        const ry = it.lanternP.sy + lh * frac;
        const rw = lr * Math.sqrt(Math.max(0.05, 1 - frac * frac)) * 0.96;
        ctx.beginPath();
        ctx.moveTo(it.lanternP.sx - rw, ry);
        ctx.quadraticCurveTo(it.lanternP.sx, ry + lh * 0.09, it.lanternP.sx + rw, ry);
        ctx.stroke();
      }

      // 上下の黒い口輪（木枠）
      const capW = lr * 0.62;
      const capH = Math.max(3, lh * 0.14);
      ctx.fillStyle = '#1f1816';
      ctx.fillRect(it.lanternP.sx - capW, it.lanternP.sy - lh - capH * 0.35, capW * 2, capH);
      ctx.fillRect(it.lanternP.sx - capW * 0.9, it.lanternP.sy + lh - capH * 0.65, capW * 1.8, capH);

      // 小さな房（下飾り）
      ctx.strokeStyle = g > 0.5 ? '#d9b15c' : '#6c5a44';
      ctx.lineWidth = Math.max(1.2, lr * 0.06);
      ctx.beginPath();
      ctx.moveTo(it.lanternP.sx, it.lanternP.sy + lh + capH * 0.35);
      ctx.lineTo(it.lanternP.sx, it.lanternP.sy + lh + capH * 0.35 + lr * 0.28);
      ctx.stroke();

      // ヒント時の静かな黄金リング
      if (isHint) {
        const pulse = 0.55 + 0.45 * Math.sin((now - hintCell.startedAt) * 0.007);
        ctx.strokeStyle = `rgba(255, 230, 128, ${0.65 + pulse * 0.35})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(it.lanternP.sx, it.lanternP.sy, lr * (1.28 + pulse * 0.12), lh * (1.2 + pulse * 0.1), 0, 0, Math.PI * 2);
        ctx.stroke();
      }

      renderedLanterns.push({
        r: it.r,
        c: it.c,
        sx: it.lanternP.sx,
        sy: it.lanternP.sy,
        rx: Math.max(20, lr * 1.18),
        ry: Math.max(22, lh * 1.18)
      });
    }

    // ヒットテストは手前（配列末尾）から行うためにそのまま保持
    rafId = requestAnimationFrame(render);
  }

  function drawTorii(zPos, glowRatio) {
    const w = 1.9;
    const h = 3.1;
    const pLB = project(-w, 0, zPos);
    const pLT = project(-w, h, zPos);
    const pRB = project(w, 0, zPos);
    const pRT = project(w, h, zPos);
    const pKasagiL = project(-w - 0.75, h + 0.25, zPos);
    const pKasagiR = project(w + 0.75, h + 0.25, zPos);
    const pNukiL = project(-w - 0.45, h - 0.72, zPos);
    const pNukiR = project(w + 0.45, h - 0.72, zPos);
    if (!pLB || !pLT || !pRB || !pRT || !pKasagiL || !pKasagiR || !pNukiL || !pNukiR) return;

    // 鳥居の奥の柔らかな御光
    const center = project(0, h * 0.55, zPos + 0.3);
    if (center && glowRatio > 0.1) {
      const aura = ctx.createRadialGradient(center.sx, center.sy, 8, center.sx, center.sy, Math.max(90, center.scale * 2.8));
      aura.addColorStop(0, `rgba(255, 200, 110, ${glowRatio * 0.28})`);
      aura.addColorStop(1, 'rgba(255, 160, 60, 0)');
      ctx.fillStyle = aura;
      ctx.beginPath(); ctx.arc(center.sx, center.sy, Math.max(90, center.scale * 2.8), 0, Math.PI * 2); ctx.fill();
    }

    const vermilion = `rgb(${Math.round(130 + glowRatio * 75)}, ${Math.round(38 + glowRatio * 24)}, ${Math.round(30 + glowRatio * 14)})`;
    ctx.save();
    ctx.lineCap = 'round';

    // 柱
    ctx.strokeStyle = vermilion;
    ctx.lineWidth = Math.max(6, pLB.scale * 0.26);
    ctx.beginPath(); ctx.moveTo(pLB.sx, pLB.sy); ctx.lineTo(pLT.sx, pLT.sy); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(pRB.sx, pRB.sy); ctx.lineTo(pRT.sx, pRT.sy); ctx.stroke();

    // 貫（横木）
    ctx.lineWidth = Math.max(5, pLT.scale * 0.19);
    ctx.beginPath(); ctx.moveTo(pNukiL.sx, pNukiL.sy); ctx.lineTo(pNukiR.sx, pNukiR.sy); ctx.stroke();

    // 島木・笠木
    ctx.lineWidth = Math.max(7, pLT.scale * 0.28);
    ctx.beginPath();
    ctx.moveTo(pKasagiL.sx, pKasagiL.sy - 4);
    ctx.quadraticCurveTo((pKasagiL.sx + pKasagiR.sx) * 0.5, pKasagiL.sy + 12, pKasagiR.sx, pKasagiR.sy - 4);
    ctx.stroke();

    // 笠木の黒い上縁
    ctx.strokeStyle = '#1b1616';
    ctx.lineWidth = Math.max(3, pLT.scale * 0.11);
    ctx.beginPath();
    ctx.moveTo(pKasagiL.sx, pKasagiL.sy - 8);
    ctx.quadraticCurveTo((pKasagiL.sx + pKasagiR.sx) * 0.5, pKasagiL.sy + 7, pKasagiR.sx, pKasagiR.sy - 8);
    ctx.stroke();

    ctx.restore();
  }

  function pickLantern(x, y) {
    // renderedLanterns は奥→手前なので逆順に検査
    for (let i = renderedLanterns.length - 1; i >= 0; i--) {
      const l = renderedLanterns[i];
      const dx = (x - l.sx) / l.rx;
      const dy = (y - l.sy) / l.ry;
      if (dx * dx + dy * dy <= 1.0) {
        return { r: l.r, c: l.c };
      }
    }
    return null;
  }

  function getCanvasPos(e) {
    const rect = canvas.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }

  // ===== イベント =====
  canvas.addEventListener('pointerdown', (e) => {
    if (e.button !== undefined && e.button !== 0) return;
    if (window.WaAudio) window.WaAudio.unlock();
    const pt = getCanvasPos(e);
    canvas.setPointerCapture(e.pointerId);
    pointerState = {
      id: e.pointerId,
      startX: pt.x,
      startY: pt.y,
      lastX: pt.x,
      lastY: pt.y,
      moved: false,
      startYaw: camTarget.yaw,
      startPitch: camTarget.pitch
    };
  });

  canvas.addEventListener('pointermove', (e) => {
    const pt = getCanvasPos(e);
    if (!pointerState || pointerState.id !== e.pointerId) {
      hoverCell = pickLantern(pt.x, pt.y);
      canvas.style.cursor = hoverCell ? 'pointer' : 'grab';
      return;
    }
    const totalDist = Math.hypot(pt.x - pointerState.startX, pt.y - pointerState.startY);
    if (totalDist > 8) {
      pointerState.moved = true;
      const dx = pt.x - pointerState.startX;
      const dy = pt.y - pointerState.startY;
      camTarget.yaw = Math.max(-1.05, Math.min(1.05, pointerState.startYaw + dx * 0.0065));
      camTarget.pitch = Math.max(0.22, Math.min(1.22, pointerState.startPitch - dy * 0.0055));
      camBtns.forEach((b) => b.classList.remove('is-active'));
      canvas.style.cursor = 'grabbing';
    }
  });

  function finishPointer(e) {
    if (!pointerState || pointerState.id !== e.pointerId) return;
    try { canvas.releasePointerCapture(e.pointerId); } catch (err) {}
    const wasTap = !pointerState.moved;
    const pt = getCanvasPos(e);
    pointerState = null;
    canvas.style.cursor = 'pointer';

    if (wasTap && !cleared) {
      const hit = pickLantern(pt.x, pt.y);
      if (hit) {
        applyMove(hit.r, hit.c, false);
      }
    }
  }

  canvas.addEventListener('pointerup', finishPointer);
  canvas.addEventListener('pointercancel', finishPointer);
  canvas.addEventListener('pointerleave', () => { hoverCell = null; });

  camBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const key = btn.dataset.cam;
      if (!CAM_PRESETS[key]) return;
      if (window.WaAudio) window.WaAudio.playClick();
      camTarget = { ...CAM_PRESETS[key] };
      camBtns.forEach((b) => b.classList.toggle('is-active', b === btn));
    });
  });

  undoBtn.addEventListener('click', undo);
  resetBtn.addEventListener('click', () => {
    if (window.WaAudio) window.WaAudio.playUndo();
    loadStage(stageIdx);
  });
  hintBtn.addEventListener('click', showHint);

  clearReplayBtn.addEventListener('click', () => {
    if (window.WaAudio) window.WaAudio.playClick();
    loadStage(stageIdx);
  });
  clearNextBtn.addEventListener('click', () => {
    if (window.WaAudio) window.WaAudio.playClick();
    loadStage((stageIdx + 1) % STAGES.length);
  });

  window.addEventListener('resize', resize);
  window.addEventListener('orientationchange', () => setTimeout(resize, 120));
  window.addEventListener('pagehide', () => cancelAnimationFrame(rafId));

  // 初期化
  window.ToshinoseApp.init({ swPath: '../sw.js', allowScroll: false });
  initStars();
  loadStage(0);
  resize();
  lastTime = performance.now();
  rafId = requestAnimationFrame(render);
})();
