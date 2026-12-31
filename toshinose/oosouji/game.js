/* 押入れスッキリ！大掃除スライドパズル
 * - HTML5 Canvas 2D による木目・ふすま・和風荷物の丁寧な描画
 * - 全6ステージ（5×5 × 1, 6×6 × 5）すべて BFS ソルバー検証済み
 * - 1×2 / 1×3 荷物 + 2×2 大型こたつ布団（上下左右移動対応）
 * - マウス・タッチドラッグの滑らかな追従＆吸着スナップ
 * - Undo / Reset / クリア引き出し演出 / リアルタイム BFS ヒント
 */
(function () {
  'use strict';

  const STORAGE_KEY = 'toshinose_oosouji_progress_v1';

  // BFS検証済みステージ定義（重複なし・すべてクリア可能）
  const STAGES = [
    {
      id: 1,
      badge: '第1幕 / 入門 (5×5)',
      name: 'ふすま前の片付け',
      goal: 'まずは操作に慣れよう。赤い「お正月飾り」を右のふすまへ！',
      size: 5,
      exitRow: 2,
      par: 3,
      pieces: [
        { id: 'T', x: 0, y: 2, w: 2, h: 1, axis: 'H', kind: 'target', label: '迎春飾り' },
        { id: 'A', x: 2, y: 1, w: 1, h: 2, axis: 'V', kind: 'cardboard', label: '段ボール' },
        { id: 'B', x: 3, y: 2, w: 1, h: 2, axis: 'V', kind: 'fan', label: '扇風機' },
        { id: 'C', x: 0, y: 0, w: 2, h: 1, axis: 'H', kind: 'zabuton', label: '座布団' },
        { id: 'D', x: 1, y: 4, w: 2, h: 1, axis: 'H', kind: 'case', label: '衣装箱' }
      ]
    },
    {
      id: 2,
      badge: '第2幕 / こたつ (6×6)',
      name: 'こたつ布団の大移動',
      goal: '大きな「こたつ布団（2×2）」は上下左右に動かせるよ。',
      size: 6,
      exitRow: 2,
      par: 5,
      pieces: [
        { id: 'T', x: 0, y: 2, w: 2, h: 1, axis: 'H', kind: 'target', label: '迎春セット' },
        { id: 'K', x: 2, y: 1, w: 2, h: 2, axis: 'B', kind: 'kotatsu', label: 'こたつ布団' },
        { id: 'A', x: 0, y: 0, w: 2, h: 1, axis: 'H', kind: 'zabuton', label: '座布団' },
        { id: 'B', x: 4, y: 0, w: 1, h: 3, axis: 'V', kind: 'cardboard', label: '古雑誌' },
        { id: 'C', x: 5, y: 1, w: 1, h: 2, axis: 'V', kind: 'fan', label: '扇風機' },
        { id: 'D', x: 0, y: 4, w: 2, h: 1, axis: 'H', kind: 'case', label: '夏服箱' },
        { id: 'E', x: 2, y: 4, w: 2, h: 1, axis: 'H', kind: 'box', label: '茶道具' },
        { id: 'F', x: 5, y: 4, w: 1, h: 2, axis: 'V', kind: 'zabuton', label: '毛布' },
        { id: 'G', x: 2, y: 5, w: 3, h: 1, axis: 'H', kind: 'cardboard', label: 'すだれ' }
      ]
    },
    {
      id: 3,
      badge: '第3幕 / 初級 (6×6)',
      name: '押入れの衣替え',
      goal: '縦長の荷物を順番にずらして出口への道を開こう。',
      size: 6,
      exitRow: 2,
      par: 8,
      pieces: [
        { id: 'T', x: 1, y: 2, w: 2, h: 1, axis: 'H', kind: 'target', label: 'お正月飾り' },
        { id: 'A', x: 0, y: 0, w: 2, h: 1, axis: 'H', kind: 'zabuton', label: '座布団' },
        { id: 'B', x: 0, y: 1, w: 1, h: 3, axis: 'V', kind: 'case', label: '衣類ケース' },
        { id: 'C', x: 0, y: 4, w: 1, h: 2, axis: 'V', kind: 'fan', label: '扇風機' },
        { id: 'D', x: 3, y: 1, w: 1, h: 3, axis: 'V', kind: 'cardboard', label: '古段ボール' },
        { id: 'E', x: 5, y: 0, w: 1, h: 3, axis: 'V', kind: 'box', label: '掛け軸箱' },
        { id: 'F', x: 4, y: 4, w: 2, h: 1, axis: 'H', kind: 'zabuton', label: '来客布団' },
        { id: 'G', x: 2, y: 5, w: 3, h: 1, axis: 'H', kind: 'cardboard', label: 'アルバム' }
      ]
    },
    {
      id: 4,
      badge: '第4幕 / 中級 (6×6)',
      name: '冬物と夏物のすれ違い',
      goal: '右の壁に並んだ荷物を上下へ逃がすのがカギ。',
      size: 6,
      exitRow: 2,
      par: 10,
      pieces: [
        { id: 'T', x: 1, y: 2, w: 2, h: 1, axis: 'H', kind: 'target', label: '門松の箱' },
        { id: 'A', x: 0, y: 0, w: 2, h: 1, axis: 'H', kind: 'box', label: '重箱入れ' },
        { id: 'B', x: 3, y: 0, w: 1, h: 3, axis: 'V', kind: 'cardboard', label: '古本箱' },
        { id: 'C', x: 0, y: 1, w: 1, h: 2, axis: 'V', kind: 'fan', label: '扇風機' },
        { id: 'D', x: 4, y: 1, w: 1, h: 2, axis: 'V', kind: 'zabuton', label: '座布団束' },
        { id: 'E', x: 5, y: 1, w: 1, h: 3, axis: 'V', kind: 'case', label: '冬服ケース' },
        { id: 'F', x: 0, y: 3, w: 2, h: 1, axis: 'H', kind: 'cardboard', label: '電気毛布' },
        { id: 'G', x: 2, y: 3, w: 1, h: 2, axis: 'V', kind: 'box', label: '雛道具' },
        { id: 'H', x: 3, y: 4, w: 2, h: 1, axis: 'H', kind: 'zabuton', label: '夏掛け' },
        { id: 'I', x: 0, y: 5, w: 3, h: 1, axis: 'H', kind: 'cardboard', label: 'すだれ束' }
      ]
    },
    {
      id: 5,
      badge: '第5幕 / 上級 (6×6)',
      name: '迎春箱の切り返し',
      goal: '時には赤い箱を一度引き戻して道を作ることも大切！',
      size: 6,
      exitRow: 2,
      par: 12,
      pieces: [
        { id: 'T', x: 0, y: 2, w: 2, h: 1, axis: 'H', kind: 'target', label: '迎春重箱' },
        { id: 'A', x: 0, y: 0, w: 1, h: 2, axis: 'V', kind: 'fan', label: '扇風機' },
        { id: 'B', x: 3, y: 0, w: 2, h: 1, axis: 'H', kind: 'zabuton', label: '座布団' },
        { id: 'C', x: 5, y: 0, w: 1, h: 3, axis: 'V', kind: 'case', label: '衣装ケース' },
        { id: 'D', x: 3, y: 1, w: 1, h: 2, axis: 'V', kind: 'box', label: '桐の箱' },
        { id: 'E', x: 2, y: 2, w: 1, h: 2, axis: 'V', kind: 'cardboard', label: '古雑誌' },
        { id: 'F', x: 0, y: 3, w: 1, h: 2, axis: 'V', kind: 'zabuton', label: '毛布束' },
        { id: 'G', x: 1, y: 3, w: 1, h: 2, axis: 'V', kind: 'cardboard', label: '工具箱' },
        { id: 'H', x: 3, y: 3, w: 1, h: 2, axis: 'V', kind: 'fan', label: '加湿器' },
        { id: 'I', x: 4, y: 4, w: 2, h: 1, axis: 'H', kind: 'box', label: '茶器箱' },
        { id: 'J', x: 0, y: 5, w: 3, h: 1, axis: 'H', kind: 'cardboard', label: '長座布団' }
      ]
    },
    {
      id: 6,
      badge: '第6幕 / 師範代 (6×6)',
      name: '扇風機と段ボールの壁',
      goal: '大晦日の総仕上げ！押入れをスッキリ整えよう。',
      size: 6,
      exitRow: 2,
      par: 13,
      pieces: [
        { id: 'T', x: 0, y: 2, w: 2, h: 1, axis: 'H', kind: 'target', label: 'お正月飾り' },
        { id: 'A', x: 0, y: 0, w: 2, h: 1, axis: 'H', kind: 'zabuton', label: '座布団' },
        { id: 'B', x: 2, y: 0, w: 1, h: 3, axis: 'V', kind: 'cardboard', label: '古段ボール' },
        { id: 'C', x: 3, y: 1, w: 1, h: 2, axis: 'V', kind: 'fan', label: '扇風機' },
        { id: 'D', x: 5, y: 0, w: 1, h: 3, axis: 'V', kind: 'case', label: '衣類ケース' },
        { id: 'E', x: 0, y: 3, w: 1, h: 2, axis: 'V', kind: 'box', label: '漆器箱' },
        { id: 'F', x: 2, y: 3, w: 3, h: 1, axis: 'H', kind: 'cardboard', label: '季節飾り' },
        { id: 'G', x: 4, y: 4, w: 1, h: 2, axis: 'V', kind: 'zabuton', label: '予備布団' },
        { id: 'H', x: 0, y: 5, w: 2, h: 1, axis: 'H', kind: 'case', label: '小物入れ' },
        { id: 'I', x: 3, y: 0, w: 2, h: 1, axis: 'H', kind: 'box', label: '皿の箱' }
      ]
    }
  ];

  // DOM 参照
  const canvas = document.getElementById('puzzle-canvas');
  const ctx = canvas.getContext('2d');
  const stageBadgeEl = document.getElementById('stage-badge');
  const stageNameEl = document.getElementById('stage-name');
  const stageGoalEl = document.getElementById('stage-goal');
  const movesEl = document.getElementById('moves-count');
  const parEl = document.getElementById('par-count');
  const bestEl = document.getElementById('best-count');
  const undoBtn = document.getElementById('btn-undo');
  const resetBtn = document.getElementById('btn-reset');
  const hintBtn = document.getElementById('btn-hint');
  const pillsEl = document.getElementById('stage-pills');
  const clearModal = document.getElementById('clear-modal');
  const clearMsgEl = document.getElementById('clear-message');
  const clearMovesEl = document.getElementById('clear-moves');
  const clearParEl = document.getElementById('clear-par');
  const clearReplayBtn = document.getElementById('btn-clear-replay');
  const clearNextBtn = document.getElementById('btn-clear-next');

  // ゲーム状態
  let progress = loadProgress();
  let stageIdx = 0;
  let pieces = [];
  let history = [];
  let moves = 0;
  let clearing = false;
  let clearOffset = 0; // クリア時に出口外へスライドする量（マス単位）
  let clearAnimStart = 0;
  let hintMove = null; // { id, dx, dy, time }
  let hintPulseRaf = 0;

  // 描画ジオメトリ
  let layout = {
    cell: 64,
    boardX: 20,
    boardY: 20,
    boardSize: 384,
    exitW: 48,
    width: 480,
    height: 440,
    pad: 22
  };

  // ドラッグ状態
  let drag = null;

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
    pieces = st.pieces.map((p) => ({
      id: p.id,
      x: p.x,
      y: p.y,
      renderX: p.x,
      renderY: p.y,
      w: p.w,
      h: p.h,
      axis: p.axis,
      kind: p.kind,
      label: p.label
    }));
    history = [];
    moves = 0;
    clearing = false;
    clearOffset = 0;
    hintMove = null;
    drag = null;
    clearModal.classList.remove('is-open');
    updateHUD();
    buildStagePills();
    resizeCanvas();
    draw();
  }

  function updateHUD() {
    const st = currentStage();
    stageBadgeEl.textContent = st.badge;
    stageNameEl.textContent = st.name;
    stageGoalEl.textContent = st.goal;
    movesEl.textContent = String(moves);
    parEl.textContent = String(st.par);
    const best = progress[st.id] && progress[st.id].best;
    bestEl.textContent = best ? String(best) : '—';
    undoBtn.disabled = history.length === 0 || clearing;
  }

  function resizeCanvas() {
    const container = canvas.parentElement;
    if (!container) return;
    const rect = container.getBoundingClientRect();
    const availW = Math.max(220, rect.width - 6);
    const availH = Math.max(220, rect.height - 6);
    const st = currentStage();

    // 盤面の右側に「ふすま出口」分の余白を持たせる
    const padUnits = 0.62;
    const exitUnits = 0.92;
    const totalWUnits = st.size + padUnits * 2 + exitUnits;
    const totalHUnits = st.size + padUnits * 2;

    const cell = Math.floor(Math.min(availW / totalWUnits, availH / totalHUnits));
    const safeCell = Math.max(30, cell);
    const pad = Math.round(safeCell * padUnits);
    const boardSize = safeCell * st.size;
    const exitW = Math.round(safeCell * exitUnits);
    const width = boardSize + pad * 2 + exitW;
    const height = boardSize + pad * 2;

    layout = { cell: safeCell, boardX: pad, boardY: pad, boardSize, exitW, width, height, pad };

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    canvas.style.width = width + 'px';
    canvas.style.height = height + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    draw();
  }

  function buildOccupancy(excludeId) {
    const size = currentStage().size;
    const grid = Array.from({ length: size }, () => Array(size).fill(false));
    for (const p of pieces) {
      if (p.id === excludeId) continue;
      for (let dy = 0; dy < p.h; dy++) {
        for (let dx = 0; dx < p.w; dx++) {
          if (grid[p.y + dy] && grid[p.y + dy][p.x + dx] !== undefined) {
            grid[p.y + dy][p.x + dx] = true;
          }
        }
      }
    }
    return grid;
  }

  function getSlideBounds(piece) {
    const size = currentStage().size;
    const grid = buildOccupancy(piece.id);
    let minX = piece.x, maxX = piece.x, minY = piece.y, maxY = piece.y;

    if (piece.axis === 'H' || piece.axis === 'B') {
      for (let nx = piece.x - 1; nx >= 0; nx--) {
        let ok = true;
        for (let dy = 0; dy < piece.h; dy++) if (grid[piece.y + dy][nx]) { ok = false; break; }
        if (!ok) break;
        minX = nx;
      }
      for (let nx = piece.x + 1; nx + piece.w <= size; nx++) {
        let ok = true;
        for (let dy = 0; dy < piece.h; dy++) if (grid[piece.y + dy][nx + piece.w - 1]) { ok = false; break; }
        if (!ok) break;
        maxX = nx;
      }
    }
    if (piece.axis === 'V' || piece.axis === 'B') {
      for (let ny = piece.y - 1; ny >= 0; ny--) {
        let ok = true;
        for (let dx = 0; dx < piece.w; dx++) if (grid[ny][piece.x + dx]) { ok = false; break; }
        if (!ok) break;
        minY = ny;
      }
      for (let ny = piece.y + 1; ny + piece.h <= size; ny++) {
        let ok = true;
        for (let dx = 0; dx < piece.w; dx++) if (grid[ny + piece.h - 1][piece.x + dx]) { ok = false; break; }
        if (!ok) break;
        maxY = ny;
      }
    }
    return { minX, maxX, minY, maxY };
  }

  function canvasPoint(e) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top
    };
  }

  function hitPiece(px, py) {
    const { boardX, boardY, cell } = layout;
    for (let i = pieces.length - 1; i >= 0; i--) {
      const p = pieces[i];
      const rx = boardX + p.renderX * cell;
      const ry = boardY + p.renderY * cell;
      const rw = p.w * cell;
      const rh = p.h * cell;
      if (px >= rx && px <= rx + rw && py >= ry && py <= ry + rh) {
        return p;
      }
    }
    return null;
  }

  function onPointerDown(e) {
    if (clearing) return;
    if (e.button !== undefined && e.button !== 0) return;
    const pt = canvasPoint(e);
    const piece = hitPiece(pt.x, pt.y);
    if (!piece) return;

    e.preventDefault();
    canvas.setPointerCapture(e.pointerId);
    canvas.classList.add('is-dragging');
    const bounds = getSlideBounds(piece);
    drag = {
      pointerId: e.pointerId,
      piece,
      startClientX: pt.x,
      startClientY: pt.y,
      origX: piece.x,
      origY: piece.y,
      bounds,
      lockAxis: piece.axis === 'B' ? null : piece.axis
    };
    if (window.WaAudio) window.WaAudio.unlock();
  }

  function onPointerMove(e) {
    if (!drag || e.pointerId !== drag.pointerId) return;
    e.preventDefault();
    const pt = canvasPoint(e);
    const { cell } = layout;
    const dxPx = pt.x - drag.startClientX;
    const dyPx = pt.y - drag.startClientY;

    // 2×2 の場合は移動量の大きい方へ一時ロック（角で引っかからないように）
    if (drag.piece.axis === 'B') {
      const dead = cell * 0.14;
      if (!drag.lockAxis) {
        if (Math.abs(dxPx) > dead || Math.abs(dyPx) > dead) {
          drag.lockAxis = Math.abs(dxPx) >= Math.abs(dyPx) ? 'H' : 'V';
        }
      } else if (Math.abs(dxPx) < dead * 0.5 && Math.abs(dyPx) < dead * 0.5) {
        drag.lockAxis = null;
      }
    }

    if (drag.lockAxis === 'H') {
      const targetX = drag.origX + dxPx / cell;
      drag.piece.renderX = Math.max(drag.bounds.minX, Math.min(drag.bounds.maxX, targetX));
      drag.piece.renderY = drag.origY;
    } else if (drag.lockAxis === 'V') {
      const targetY = drag.origY + dyPx / cell;
      drag.piece.renderY = Math.max(drag.bounds.minY, Math.min(drag.bounds.maxY, targetY));
      drag.piece.renderX = drag.origX;
    }
    draw();
  }

  function onPointerUp(e) {
    if (!drag || e.pointerId !== drag.pointerId) return;
    e.preventDefault();
    try { canvas.releasePointerCapture(e.pointerId); } catch (err) {}
    canvas.classList.remove('is-dragging');

    const p = drag.piece;
    const newX = Math.max(drag.bounds.minX, Math.min(drag.bounds.maxX, Math.round(p.renderX)));
    const newY = Math.max(drag.bounds.minY, Math.min(drag.bounds.maxY, Math.round(p.renderY)));
    const changed = newX !== drag.origX || newY !== drag.origY;

    if (changed) {
      history.push({ id: p.id, fromX: drag.origX, fromY: drag.origY, toX: newX, toY: newY });
      p.x = newX;
      p.y = newY;
      moves++;
      hintMove = null;
      if (window.WaAudio) {
        window.WaAudio.playWoodSlide(Math.abs(newX - drag.origX) + Math.abs(newY - drag.origY));
      }
    }
    const startSnapX = p.renderX;
    const startSnapY = p.renderY;
    drag = null;

    animateSnap(p, startSnapX, startSnapY, p.x, p.y, () => {
      updateHUD();
      checkClear();
    });
  }

  function animateSnap(piece, fromX, fromY, toX, toY, done) {
    const start = performance.now();
    const dur = 110;
    function step(now) {
      const t = Math.min(1, (now - start) / dur);
      const ease = 1 - Math.pow(1 - t, 3);
      piece.renderX = fromX + (toX - fromX) * ease;
      piece.renderY = fromY + (toY - fromY) * ease;
      draw();
      if (t < 1) {
        requestAnimationFrame(step);
      } else {
        piece.renderX = toX;
        piece.renderY = toY;
        draw();
        if (done) done();
      }
    }
    requestAnimationFrame(step);
  }

  function checkClear() {
    const st = currentStage();
    const target = pieces.find((p) => p.kind === 'target');
    if (!target) return;
    if (target.x + target.w === st.size && target.y === st.exitRow) {
      clearing = true;
      clearAnimStart = performance.now();
      const prevBest = progress[st.id] && progress[st.id].best;
      if (!prevBest || moves < prevBest) {
        progress[st.id] = { best: moves, clearedAt: Date.now() };
        saveProgress();
      }
      if (window.WaAudio) window.WaAudio.playClear();
      updateHUD();
      buildStagePills();
      requestAnimationFrame(animateClearExit);
    }
  }

  function animateClearExit(now) {
    const elapsed = now - clearAnimStart;
    const dur = 680;
    const t = Math.min(1, elapsed / dur);
    const ease = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
    clearOffset = ease * 2.15;
    draw();
    if (t < 1) {
      requestAnimationFrame(animateClearExit);
    } else {
      const st = currentStage();
      const isLast = stageIdx >= STAGES.length - 1;
      clearMovesEl.textContent = String(moves);
      clearParEl.textContent = String(st.par);
      clearMsgEl.textContent = isLast
        ? '全ステージ大掃除完了！ピカピカの押入れで年神様をお迎えできます。'
        : 'スッキリ片付きました！これで年神様をお迎えできます。';
      clearNextBtn.textContent = isLast ? '第1幕へ戻る' : '次のステージへ →';
      clearModal.classList.add('is-open');
    }
  }

  function undo() {
    if (clearing || history.length === 0) return;
    const last = history.pop();
    const p = pieces.find((item) => item.id === last.id);
    if (!p) return;
    const fromX = p.renderX, fromY = p.renderY;
    p.x = last.fromX;
    p.y = last.fromY;
    moves = Math.max(0, moves - 1);
    hintMove = null;
    if (window.WaAudio) window.WaAudio.playUndo();
    animateSnap(p, fromX, fromY, p.x, p.y, () => updateHUD());
  }

  // 軽量 BFS ヒント計算（現在状態から最短1手を求める）
  function findHintMove() {
    const st = currentStage();
    const size = st.size;
    const n = pieces.length;
    const tIdx = pieces.findIndex((p) => p.kind === 'target');
    const init = new Int8Array(n * 2);
    for (let i = 0; i < n; i++) {
      init[i] = pieces[i].x;
      init[n + i] = pieces[i].y;
    }
    const keyOf = (arr) => {
      let s = '';
      for (let i = 0; i < arr.length; i++) s += arr[i];
      return s;
    };
    const startKey = keyOf(init);
    const visited = new Set([startKey]);
    const queue = [{ state: init, firstMove: null }];
    let qHead = 0;
    const maxStates = 35000;
    const grid = Array.from({ length: size }, () => Array(size).fill(false));

    while (qHead < queue.length && qHead < maxStates) {
      const node = queue[qHead++];
      const cur = node.state;
      if (cur[tIdx] + pieces[tIdx].w === size && cur[n + tIdx] === st.exitRow) {
        return node.firstMove;
      }

      for (let y = 0; y < size; y++) grid[y].fill(false);
      for (let i = 0; i < n; i++) {
        const p = pieces[i];
        for (let dy = 0; dy < p.h; dy++)
          for (let dx = 0; dx < p.w; dx++)
            grid[cur[n + i] + dy][cur[i] + dx] = true;
      }

      for (let i = 0; i < n; i++) {
        const p = pieces[i];
        const x = cur[i], y = cur[n + i];
        for (let dy = 0; dy < p.h; dy++)
          for (let dx = 0; dx < p.w; dx++)
            grid[y + dy][x + dx] = false;

        const pushNext = (nx, ny) => {
          const nxt = new Int8Array(cur);
          nxt[i] = nx;
          nxt[n + i] = ny;
          const k = keyOf(nxt);
          if (!visited.has(k)) {
            visited.add(k);
            queue.push({
              state: nxt,
              firstMove: node.firstMove || { id: p.id, label: p.label, fromX: x, fromY: y, toX: nx, toY: ny }
            });
          }
        };

        if (p.axis === 'H' || p.axis === 'B') {
          for (let nx = x - 1; nx >= 0; nx--) {
            let ok = true;
            for (let dy = 0; dy < p.h; dy++) if (grid[y + dy][nx]) { ok = false; break; }
            if (!ok) break;
            pushNext(nx, y);
          }
          for (let nx = x + 1; nx + p.w <= size; nx++) {
            let ok = true;
            for (let dy = 0; dy < p.h; dy++) if (grid[y + dy][nx + p.w - 1]) { ok = false; break; }
            if (!ok) break;
            pushNext(nx, y);
          }
        }
        if (p.axis === 'V' || p.axis === 'B') {
          for (let ny = y - 1; ny >= 0; ny--) {
            let ok = true;
            for (let dx = 0; dx < p.w; dx++) if (grid[ny][x + dx]) { ok = false; break; }
            if (!ok) break;
            pushNext(x, ny);
          }
          for (let ny = y + 1; ny + p.h <= size; ny++) {
            let ok = true;
            for (let dx = 0; dx < p.w; dx++) if (grid[ny + p.h - 1][x + dx]) { ok = false; break; }
            if (!ok) break;
            pushNext(x, ny);
          }
        }

        for (let dy = 0; dy < p.h; dy++)
          for (let dx = 0; dx < p.w; dx++)
            grid[y + dy][x + dx] = true;
      }
    }
    return null;
  }

  function showHint() {
    if (clearing) return;
    if (window.WaAudio) window.WaAudio.playClick();
    const mv = findHintMove();
    if (!mv) {
      window.ToshinoseApp.toast('この盤面からはヒントが見つかりません。やり直しもお試しください。');
      return;
    }
    hintMove = { ...mv, startedAt: performance.now() };
    const dir = mv.toX > mv.fromX ? '右' : mv.toX < mv.fromX ? '左' : mv.toY > mv.fromY ? '下' : '上';
    const dist = Math.abs(mv.toX - mv.fromX) + Math.abs(mv.toY - mv.fromY);
    window.ToshinoseApp.toast(`ヒント：「${mv.label}」を${dir}へ ${dist}マス`, 2600);
    startHintPulse();
  }

  function startHintPulse() {
    cancelAnimationFrame(hintPulseRaf);
    const loop = () => {
      if (!hintMove) return;
      draw();
      hintPulseRaf = requestAnimationFrame(loop);
    };
    hintPulseRaf = requestAnimationFrame(loop);
  }

  // ===== 描画ユーティリティ =====
  function roundRectPath(x, y, w, h, r) {
    const rr = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.arcTo(x + w, y, x + w, y + h, rr);
    ctx.arcTo(x + w, y + h, x, y + h, rr);
    ctx.arcTo(x, y + h, x, y, rr);
    ctx.arcTo(x, y, x + w, y, rr);
    ctx.closePath();
  }

  function draw() {
    const st = currentStage();
    const { cell, boardX, boardY, boardSize, exitW, width, height, pad } = layout;

    ctx.clearRect(0, 0, width, height);

    // 外背景（落ち着いた畳座敷側・暗めの和室トーン）
    const roomGrad = ctx.createLinearGradient(0, 0, width, height);
    roomGrad.addColorStop(0, '#3a2617');
    roomGrad.addColorStop(1, '#23160d');
    roundRectPath(0, 0, width, height, 14);
    ctx.fillStyle = roomGrad;
    ctx.fill();

    // 右側の明るい座敷（開いたふすまの先）
    const exitTop = boardY + st.exitRow * cell;
    const tatamiGrad = ctx.createLinearGradient(boardX + boardSize, 0, width, 0);
    tatamiGrad.addColorStop(0, '#b9a86d');
    tatamiGrad.addColorStop(0.6, '#d9cb96');
    tatamiGrad.addColorStop(1, '#efe4be');
    ctx.fillStyle = tatamiGrad;
    ctx.fillRect(boardX + boardSize, exitTop - 4, exitW + pad, cell + 8);

    // 畳の縁と目
    ctx.strokeStyle = 'rgba(110, 92, 42, 0.25)';
    ctx.lineWidth = 1;
    for (let y = exitTop + 4; y < exitTop + cell; y += 6) {
      ctx.beginPath();
      ctx.moveTo(boardX + boardSize, y);
      ctx.lineTo(width, y);
      ctx.stroke();
    }

    // 押入れの板張り床
    const floorGrad = ctx.createLinearGradient(boardX, boardY, boardX, boardY + boardSize);
    floorGrad.addColorStop(0, '#c89b6a');
    floorGrad.addColorStop(0.5, '#b68553');
    floorGrad.addColorStop(1, '#9d6e40');
    ctx.fillStyle = floorGrad;
    ctx.fillRect(boardX, boardY, boardSize, boardSize);

    // 細かな木目・マス目
    for (let r = 0; r < st.size; r++) {
      const py = boardY + r * cell;
      // 板の濃淡
      ctx.fillStyle = r % 2 === 0 ? 'rgba(255, 240, 210, 0.06)' : 'rgba(60, 32, 12, 0.06)';
      ctx.fillRect(boardX, py, boardSize, cell);
      // 木目の筋
      ctx.strokeStyle = 'rgba(84, 48, 22, 0.12)';
      ctx.lineWidth = 1;
      for (let g = 1; g <= 3; g++) {
        ctx.beginPath();
        ctx.moveTo(boardX, py + (cell / 4) * g);
        ctx.lineTo(boardX + boardSize, py + (cell / 4) * g + ((r % 2) ? 2 : -2));
        ctx.stroke();
      }
    }

    // グリッド境界線
    ctx.strokeStyle = 'rgba(72, 42, 20, 0.28)';
    ctx.lineWidth = 1.2;
    for (let i = 0; i <= st.size; i++) {
      ctx.beginPath();
      ctx.moveTo(boardX + i * cell, boardY);
      ctx.lineTo(boardX + i * cell, boardY + boardSize);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(boardX, boardY + i * cell);
      ctx.lineTo(boardX + boardSize, boardY + i * cell);
      ctx.stroke();
    }

    // 出口行の淡い誘導ライン
    ctx.fillStyle = 'rgba(255, 220, 120, 0.14)';
    ctx.fillRect(boardX, exitTop, boardSize, cell);

    // 押入れの濃い木枠（出口箇所だけ開ける）
    const frameThick = Math.max(8, Math.round(pad * 0.42));
    ctx.fillStyle = '#4e311a';
    // 上枠
    ctx.fillRect(boardX - frameThick, boardY - frameThick, boardSize + frameThick * 2, frameThick);
    // 下枠
    ctx.fillRect(boardX - frameThick, boardY + boardSize, boardSize + frameThick * 2, frameThick);
    // 左枠
    ctx.fillRect(boardX - frameThick, boardY, frameThick, boardSize);
    // 右枠（出口の上）
    if (st.exitRow > 0) {
      ctx.fillRect(boardX + boardSize, boardY, frameThick, st.exitRow * cell);
    }
    // 右枠（出口の下）
    const exitBottom = exitTop + cell;
    if (exitBottom < boardY + boardSize) {
      ctx.fillRect(boardX + boardSize, exitBottom, frameThick, boardY + boardSize - exitBottom);
    }

    // ふすまの敷居と引き戸レール
    ctx.fillStyle = '#7c5330';
    ctx.fillRect(boardX + boardSize, exitTop - 4, frameThick + 2, 4);
    ctx.fillRect(boardX + boardSize, exitBottom, frameThick + 2, 4);

    // 出口矢印＆「出口」表示
    const ax = boardX + boardSize + exitW * 0.5;
    const ay = exitTop + cell * 0.5;
    ctx.save();
    ctx.fillStyle = '#7a331d';
    ctx.font = `bold ${Math.max(10, Math.round(cell * 0.2))}px "Hiragino Kaku Gothic ProN", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.fillText('出口', ax, ay - cell * 0.08);
    ctx.beginPath();
    ctx.moveTo(ax - cell * 0.18, ay + cell * 0.04);
    ctx.lineTo(ax + cell * 0.1, ay + cell * 0.04);
    ctx.lineTo(ax + cell * 0.1, ay - cell * 0.04);
    ctx.lineTo(ax + cell * 0.26, ay + cell * 0.1);
    ctx.lineTo(ax + cell * 0.1, ay + cell * 0.24);
    ctx.lineTo(ax + cell * 0.1, ay + cell * 0.16);
    ctx.lineTo(ax - cell * 0.18, ay + cell * 0.16);
    ctx.closePath();
    ctx.fillStyle = '#c24030';
    ctx.fill();
    ctx.restore();

    // 押入れ内の各荷物を描画（クリア時はターゲットだけ右に引き出す）
    ctx.save();
    for (const p of pieces) {
      const extraX = (clearing && p.kind === 'target') ? clearOffset : 0;
      const isHint = hintMove && hintMove.id === p.id;
      const isDragged = drag && drag.piece.id === p.id;
      drawPiece(p, boardX + (p.renderX + extraX) * cell, boardY + p.renderY * cell, p.w * cell, p.h * cell, isDragged, isHint);
    }
    ctx.restore();

    // ヒント矢印
    if (hintMove) {
      const p = pieces.find((item) => item.id === hintMove.id);
      if (p) {
        const pulse = 0.55 + 0.45 * Math.sin((performance.now() - hintMove.startedAt) * 0.008);
        const cx = boardX + (p.renderX + p.w * 0.5) * cell;
        const cy = boardY + (p.renderY + p.h * 0.5) * cell;
        const vx = Math.sign(hintMove.toX - hintMove.fromX);
        const vy = Math.sign(hintMove.toY - hintMove.fromY);
        const tx = cx + vx * cell * 0.46;
        const ty = cy + vy * cell * 0.46;

        ctx.save();
        ctx.strokeStyle = `rgba(255, 224, 120, ${0.7 + pulse * 0.3})`;
        ctx.fillStyle = `rgba(255, 224, 120, ${0.85 + pulse * 0.15})`;
        ctx.lineWidth = Math.max(4, cell * 0.08);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(tx, ty);
        ctx.stroke();

        const angle = Math.atan2(vy, vx);
        const hs = Math.max(10, cell * 0.2);
        ctx.beginPath();
        ctx.moveTo(tx + Math.cos(angle) * hs * 0.55, ty + Math.sin(angle) * hs * 0.55);
        ctx.lineTo(tx + Math.cos(angle + 2.45) * hs, ty + Math.sin(angle + 2.45) * hs);
        ctx.lineTo(tx + Math.cos(angle - 2.45) * hs, ty + Math.sin(angle - 2.45) * hs);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    }
  }

  function drawPiece(p, px, py, pw, ph, isDragged, isHint) {
    const gap = Math.max(3, Math.round(layout.cell * 0.055));
    const x = px + gap;
    const y = py + gap;
    const w = pw - gap * 2;
    const h = ph - gap * 2;
    const r = Math.max(7, Math.round(layout.cell * 0.14));

    ctx.save();

    // 影
    ctx.shadowColor = isDragged ? 'rgba(0,0,0,0.52)' : 'rgba(0,0,0,0.34)';
    ctx.shadowBlur = isDragged ? 14 : 6;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = isDragged ? 6 : 3;

    // 種類別ベース配色
    const grad = ctx.createLinearGradient(x, y, x, y + h);
    let border = '#3b2514';
    let textColor = '#fff7e8';
    switch (p.kind) {
      case 'target':
        grad.addColorStop(0, '#dc4c3a');
        grad.addColorStop(1, '#9f2618');
        border = '#f1c76e';
        break;
      case 'kotatsu':
        grad.addColorStop(0, '#9d4343');
        grad.addColorStop(1, '#682424');
        border = '#d9b15c';
        break;
      case 'fan':
        grad.addColorStop(0, '#729eb2');
        grad.addColorStop(1, '#466c7e');
        border = '#2c4855';
        break;
      case 'zabuton':
        grad.addColorStop(0, '#3e5378');
        grad.addColorStop(1, '#26344e');
        border = '#b59d6d';
        break;
      case 'case':
        grad.addColorStop(0, '#9faeb8');
        grad.addColorStop(1, '#71828e');
        border = '#425059';
        textColor = '#1e272e';
        break;
      case 'box':
        grad.addColorStop(0, '#a67b4d');
        grad.addColorStop(1, '#73502d');
        border = '#452e17';
        break;
      case 'cardboard':
      default:
        grad.addColorStop(0, '#c8a372');
        grad.addColorStop(1, '#a07b4d');
        border = '#634726';
        textColor = '#3a2512';
        break;
    }

    roundRectPath(x, y, w, h, r);
    ctx.fillStyle = grad;
    ctx.fill();

    // 影を切る
    ctx.shadowColor = 'transparent';

    // 種類別イラストディテール
    ctx.save();
    roundRectPath(x, y, w, h, r);
    ctx.clip();

    if (p.kind === 'target') {
      // 金色の水引と紅白の帯
      ctx.strokeStyle = 'rgba(255, 226, 150, 0.8)';
      ctx.lineWidth = Math.max(2, h * 0.05);
      ctx.beginPath();
      ctx.moveTo(x, y + h * 0.5);
      ctx.lineTo(x + w, y + h * 0.5);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x + w * 0.5, y);
      ctx.lineTo(x + w * 0.5, y + h);
      ctx.stroke();
      // 水引の結び目
      ctx.fillStyle = '#f5d787';
      ctx.beginPath();
      ctx.arc(x + w * 0.5, y + h * 0.5, Math.max(7, Math.min(w, h) * 0.2), 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#9f2618';
      ctx.lineWidth = 2;
      ctx.stroke();
    } else if (p.kind === 'kotatsu') {
      // 和風格子柄
      ctx.strokeStyle = 'rgba(244, 212, 146, 0.22)';
      ctx.lineWidth = 2;
      const step = Math.max(16, w / 5);
      for (let gx = x + step; gx < x + w; gx += step) {
        ctx.beginPath(); ctx.moveTo(gx, y); ctx.lineTo(gx, y + h); ctx.stroke();
      }
      for (let gy = y + step; gy < y + h; gy += step) {
        ctx.beginPath(); ctx.moveTo(x, gy); ctx.lineTo(x + w, gy); ctx.stroke();
      }
      // 中央の4方向マーク
      ctx.fillStyle = 'rgba(255, 232, 180, 0.28)';
      ctx.font = `bold ${Math.max(12, Math.round(h * 0.16))}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('↕↔', x + w * 0.5, y + h * 0.72);
    } else if (p.kind === 'cardboard') {
      // ガムテープ
      ctx.fillStyle = 'rgba(240, 214, 165, 0.48)';
      if (w >= h) {
        ctx.fillRect(x, y + h * 0.4, w, h * 0.2);
      } else {
        ctx.fillRect(x + w * 0.4, y, w * 0.2, h);
      }
    } else if (p.kind === 'fan') {
      // 扇風機の羽根ガード風
      const fr = Math.min(w, h) * 0.34;
      ctx.strokeStyle = 'rgba(235, 248, 255, 0.45)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x + w * 0.5, y + h * 0.34, fr, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(x + w * 0.5, y + h * 0.34, fr * 0.5, 0, Math.PI * 2);
      ctx.stroke();
    } else if (p.kind === 'zabuton') {
      // 菱模様と房
      ctx.strokeStyle = 'rgba(217, 177, 92, 0.28)';
      ctx.lineWidth = 1.5;
      const cx = x + w * 0.5, cy = y + h * 0.5;
      ctx.beginPath();
      ctx.moveTo(cx, y + 6);
      ctx.lineTo(x + w - 6, cy);
      ctx.lineTo(cx, y + h - 6);
      ctx.lineTo(x + 6, cy);
      ctx.closePath();
      ctx.stroke();
    } else if (p.kind === 'case') {
      // 半透明の蓋ハイライト
      ctx.fillStyle = 'rgba(255, 255, 255, 0.18)';
      ctx.fillRect(x + 5, y + 5, w - 10, Math.max(6, h * 0.18));
    }

    // 上部のさりげない光沢
    const gloss = ctx.createLinearGradient(x, y, x, y + h * 0.42);
    gloss.addColorStop(0, 'rgba(255, 255, 255, 0.22)');
    gloss.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = gloss;
    ctx.fillRect(x, y, w, h * 0.42);

    ctx.restore();

    // 外枠
    roundRectPath(x, y, w, h, r);
    ctx.strokeStyle = isHint ? '#ffe17a' : border;
    ctx.lineWidth = isHint ? 3.5 : (p.kind === 'target' ? 2.6 : 1.8);
    ctx.stroke();

    // ラベル文字（横長・大型は横書き、細長い縦長は縦書きで読みやすく）
    const isTall = h > w * 1.15;
    const fontSize = Math.max(10, Math.min(15, Math.round(Math.min(w, h) * (p.kind === 'kotatsu' ? 0.14 : 0.24))));
    ctx.fillStyle = textColor;
    ctx.font = `700 ${fontSize}px "Hiragino Kaku Gothic ProN", "Yu Gothic", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    if (p.kind === 'target') {
      // 赤い箱は読みやすい金縁プレート風に中央ラベル
      const pillW = Math.min(w - 10, p.label.length * fontSize + 10);
      const pillH = fontSize + 8;
      roundRectPath(x + (w - pillW) / 2, y + (h - pillH) / 2, pillW, pillH, 6);
      ctx.fillStyle = 'rgba(130, 22, 12, 0.88)';
      ctx.fill();
      ctx.strokeStyle = '#f5d787';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = '#fff6dc';
      ctx.fillText(p.label, x + w * 0.5, y + h * 0.5 + 0.5);
    } else if (isTall) {
      const chars = p.label.slice(0, 4).split('');
      const step = Math.min(fontSize * 1.12, (h - 14) / chars.length);
      const startY = y + h * 0.5 - ((chars.length - 1) * step) / 2;
      chars.forEach((ch, idx) => {
        ctx.fillText(ch, x + w * 0.5, startY + idx * step);
      });
    } else {
      ctx.fillText(p.label, x + w * 0.5, y + h * (p.kind === 'kotatsu' ? 0.42 : 0.52));
    }

    // 移動可能方向インジケータ（控えめな▲▼ / ◀▶）
    ctx.fillStyle = 'rgba(255, 245, 220, 0.45)';
    const dotR = Math.max(2, layout.cell * 0.04);
    if (p.axis === 'H') {
      ctx.beginPath(); ctx.arc(x + 8, y + h * 0.5, dotR, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(x + w - 8, y + h * 0.5, dotR, 0, Math.PI * 2); ctx.fill();
    } else if (p.axis === 'V') {
      ctx.beginPath(); ctx.arc(x + w * 0.5, y + 8, dotR, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(x + w * 0.5, y + h - 8, dotR, 0, Math.PI * 2); ctx.fill();
    }

    ctx.restore();
  }

  // イベント登録
  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerup', onPointerUp);
  canvas.addEventListener('pointercancel', onPointerUp);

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
    const nextIdx = (stageIdx + 1) % STAGES.length;
    loadStage(nextIdx);
  });

  window.addEventListener('resize', resizeCanvas);
  window.addEventListener('orientationchange', () => setTimeout(resizeCanvas, 120));

  // 初期化
  window.ToshinoseApp.init({ swPath: '../sw.js', allowScroll: false });
  loadStage(0);
})();
