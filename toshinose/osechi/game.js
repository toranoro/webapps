/* おせち重箱パズル
 * - 6×6 漆塗りの重箱に、おせち具材ポリオミノを回転・配置（ドラッグ＆タップ両対応）
 * - 行／列が揃うと可愛いお客さん（動物含む6種）が登場して「美味しいね！」と言いながら食べる
 * - 「食べてもらう！」ボタンでいつでもお客様たちを呼んで具材を1つずつもぐもぐタイムにできる
 * - 食べた分だけ空きができて何度でも詰め直せるエンドレスお重ループ＆来店図鑑
 */
(function () {
  'use strict';

  const GRID = 6;
  const STORAGE_KEY = 'toshinose_osechi_progress_v1';

  // おせち具材の種類・色・セリフ
  const FOODS = {
    kamaboko: {
      name: '紅白かまぼこ',
      base: '#f9f2e7', accent: '#df6b7d', border: '#c44d60',
      quotes: ['紅白で縁起がいいね！', 'ぷりぷり美味しい〜', 'お正月って感じがする♪']
    },
    datemaki: {
      name: '伊達巻',
      base: '#f5be48', accent: '#c97824', border: '#9c5616',
      quotes: ['伊達巻あまくて大好き！', 'ふわふわだ〜♪', 'もう一個ほしいな！']
    },
    kuromame: {
      name: '黒豆',
      base: '#2b2430', accent: '#756684', border: '#14101a',
      quotes: ['黒豆つやつやだね！', 'まめに暮らせそう♪', 'やさしい甘みだね〜']
    },
    ebi: {
      name: '海老の旨煮',
      base: '#dc5435', accent: '#fbe8d4', border: '#912915',
      quotes: ['わぁ！ごちそう海老だ！', '香ばしくて美味しいね！', 'ぷりっぷり〜♪']
    },
    kinton: {
      name: '栗きんとん',
      base: '#f6ce4c', accent: '#c9881c', border: '#96610c',
      quotes: ['黄金色でキラキラ！', 'お芋と栗が最高だね〜', 'しあわせの味♪']
    },
    tamago: {
      name: 'だし巻玉子',
      base: '#f7d86c', accent: '#d99e34', border: '#a3711a',
      quotes: ['お出汁がじゅわっ！', 'ほっとする味だね〜', 'きれいに焼けてるね♪']
    },
    kazunoko: {
      name: '数の子',
      base: '#ebbd44', accent: '#fff0ad', border: '#a37718',
      quotes: ['プチプチ食感が楽しい！', '噛む音が気持ちいいね♪', 'おせちの花形だね！']
    },
    renkon: {
      name: '花れんこん',
      base: '#efe3ca', accent: '#8f6b47', border: '#6c4d30',
      quotes: ['先が見通せそうだね！', 'シャキシャキ美味しい〜', '飾り切りがきれい♪']
    },
    konbu: {
      name: '昆布巻',
      base: '#394f3c', accent: '#b7894c', border: '#1f2e22',
      quotes: ['よろこぶ〜って言うんだよね', 'お出汁がしみてて旨い！', 'カンピョウまで美味しいね']
    }
  };

  // ポリオミノ形状テンプレート
  const SHAPES = [
    { cells: [[0, 0]], food: 'kuromame' },
    { cells: [[0, 0], [1, 0]], food: 'kamaboko' },
    { cells: [[0, 0], [1, 0]], food: 'ebi' },
    { cells: [[0, 0], [1, 0], [2, 0]], food: 'datemaki' },
    { cells: [[0, 0], [1, 0], [2, 0]], food: 'konbu' },
    { cells: [[0, 0], [1, 0], [0, 1], [1, 1]], food: 'kinton' },
    { cells: [[0, 0], [1, 0], [0, 1], [1, 1]], food: 'tamago' },
    { cells: [[0, 0], [0, 1], [1, 1]], food: 'renkon' },
    { cells: [[0, 0], [1, 0], [2, 0], [2, 1]], food: 'ebi' },
    { cells: [[0, 0], [1, 0], [2, 0], [0, 1]], food: 'kazunoko' },
    { cells: [[0, 0], [1, 0], [2, 0], [1, 1]], food: 'kamaboko' },
    { cells: [[0, 0], [1, 0], [1, 1], [2, 1]], food: 'datemaki' },
    { cells: [[0, 0], [1, 0], [2, 0], [3, 0]], food: 'kazunoko' }
  ];

  // お客さんキャラクター（動物含む6種・すべてオリジナル Canvas 描画）
  const GUESTS = [
    { id: 'shiba', name: '柴犬のまめ', emoji: '🐕', pitch: 0.95, greeting: 'くんくん、いい香り！美味しそうだね！' },
    { id: 'cat', name: '三毛猫のきなこ', emoji: '🐈', pitch: 1.15, greeting: 'にゃ〜、きれいに詰まってるね♪' },
    { id: 'rabbit', name: '白うさぎのもち', emoji: '🐇', pitch: 1.25, greeting: 'わぁ！どれから食べようかな〜' },
    { id: 'fox', name: 'きつねのこはく', emoji: '🦊', pitch: 1.05, greeting: 'ありがたく頂戴するよ、おせち大好き！' },
    { id: 'tanuki', name: 'たぬきのふく', emoji: '🦝', pitch: 0.85, greeting: 'ぽんぽこ！お腹いっぱい食べるぞ〜' },
    { id: 'sparrow', name: 'すずめのちゅん', emoji: '🐦', pitch: 1.38, greeting: 'チュン！みんなと一緒に食べたいな♪' }
  ];

  const TIER_NAMES = ['一の重', '二の重', '三の重', '四の重', '五の重', '六の重', '七の重', '八の重', '九の重', '十の重'];

  // DOM
  const boardCanvas = document.getElementById('jubako-canvas');
  const bCtx = boardCanvas.getContext('2d');
  const guestCanvas = document.getElementById('guest-canvas');
  const gCtx = guestCanvas.getContext('2d');
  const guestNameEl = document.getElementById('guest-name');
  const guestTextEl = document.getElementById('guest-text');
  const tierEl = document.getElementById('tier-count');
  const eatenEl = document.getElementById('eaten-count');
  const fillEl = document.getElementById('fill-rate');
  const traySlotsEl = document.getElementById('tray-slots');
  const rotateBtn = document.getElementById('btn-rotate');
  const undoBtn = document.getElementById('btn-undo');
  const refreshBtn = document.getElementById('btn-refresh');
  const eatBtn = document.getElementById('btn-eat');
  const dexCountEl = document.getElementById('dex-count');
  const dexListEl = document.getElementById('dex-list');

  // 状態
  let progress = loadProgress();
  let grid = Array.from({ length: GRID }, () => Array(GRID).fill(null));
  // placedParts: Map<partId, { id, food, cells: [{r,c}], bites: 0..2 }>
  let nextPartId = 1;
  let tray = [null, null, null];
  let selectedSlot = 0;
  let hoverCell = null; // { r, c }
  let history = [];
  let eatingQueue = []; // [{ r, c, partId, food, guest }]
  let isEating = false;
  let eatTimer = 0;
  let activeGuest = GUESTS[0];
  let guestBounce = 0;
  let guestChomp = 0;
  let particles = []; // { x, y, vx, vy, r, color, life, maxLife }
  let floatTexts = []; // { x, y, text, life, maxLife }
  let dragGhost = null; // { slot, px, py }
  let layout = { cell: 52, pad: 18, size: 348 };
  let rafId = 0;
  let lastNow = 0;

  function loadProgress() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const p = JSON.parse(raw);
        return {
          eaten: p.eaten || 0,
          tier: p.tier || 1,
          met: Array.isArray(p.met) ? p.met : []
        };
      }
    } catch (e) {}
    return { eaten: 0, tier: 1, met: [] };
  }

  function saveProgress() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
    } catch (e) {}
  }

  function recordGuest(guest) {
    if (!progress.met.includes(guest.id)) {
      progress.met.push(guest.id);
      saveProgress();
      renderDex();
    }
  }

  function tierLabel(n) {
    return n <= TIER_NAMES.length ? TIER_NAMES[n - 1] : `${n}の重`;
  }

  function normalizeCells(cells) {
    let minX = Infinity, minY = Infinity;
    for (const [x, y] of cells) {
      if (x < minX) minX = x;
      if (y < minY) minY = y;
    }
    return cells.map(([x, y]) => [x - minX, y - minY]);
  }

  function rotateCells(cells) {
    return normalizeCells(cells.map(([x, y]) => [-y, x]));
  }

  function makeRandomPiece() {
    const tpl = SHAPES[Math.floor(Math.random() * SHAPES.length)];
    let cells = normalizeCells(tpl.cells.map((c) => [...c]));
    const rots = Math.floor(Math.random() * 4);
    for (let i = 0; i < rots; i++) cells = rotateCells(cells);
    return {
      cells,
      food: tpl.food,
      name: FOODS[tpl.food].name
    };
  }

  function refillTray(forceAll = false) {
    for (let i = 0; i < 3; i++) {
      if (forceAll || !tray[i]) {
        tray[i] = makeRandomPiece();
      }
    }
    if (!tray[selectedSlot]) {
      const idx = tray.findIndex((x) => !!x);
      selectedSlot = idx >= 0 ? idx : 0;
    }
    renderTray();
  }

  function canPlace(piece, row, col) {
    if (!piece) return false;
    for (const [dx, dy] of piece.cells) {
      const r = row + dy;
      const c = col + dx;
      if (r < 0 || r >= GRID || c < 0 || c >= GRID) return false;
      if (grid[r][c] !== null) return false;
    }
    return true;
  }

  function canPlaceAnywhere(piece) {
    if (!piece) return false;
    let cells = piece.cells;
    for (let rot = 0; rot < 4; rot++) {
      for (let r = 0; r < GRID; r++) {
        for (let c = 0; c < GRID; c++) {
          let ok = true;
          for (const [dx, dy] of cells) {
            const nr = r + dy, nc = c + dx;
            if (nr < 0 || nr >= GRID || nc < 0 || nc >= GRID || grid[nr][nc] !== null) {
              ok = false; break;
            }
          }
          if (ok) return true;
        }
      }
      cells = rotateCells(cells);
    }
    return false;
  }

  function countFilled() {
    let n = 0;
    for (let r = 0; r < GRID; r++)
      for (let c = 0; c < GRID; c++)
        if (grid[r][c] !== null) n++;
    return n;
  }

  function cloneGrid() {
    return grid.map((row) => row.map((cell) => (cell ? { ...cell } : null)));
  }

  function pushHistory() {
    history.push({
      grid: cloneGrid(),
      tray: tray.map((p) => (p ? { ...p, cells: p.cells.map((c) => [...c]) } : null)),
      selectedSlot
    });
    if (history.length > 20) history.shift();
  }

  function placePiece(slotIdx, row, col) {
    if (isEating) return false;
    const piece = tray[slotIdx];
    if (!canPlace(piece, row, col)) return false;

    pushHistory();
    const partId = nextPartId++;
    for (const [dx, dy] of piece.cells) {
      grid[row + dy][col + dx] = {
        partId,
        food: piece.food,
        bitten: false
      };
    }
    tray[slotIdx] = null;
    if (window.WaAudio) window.WaAudio.playPlace();

    // 小さな金のきらめき
    for (const [dx, dy] of piece.cells) {
      const cx = layout.pad + (col + dx + 0.5) * layout.cell;
      const cy = layout.pad + (row + dy + 0.5) * layout.cell;
      spawnSparkles(cx, cy, 4, '#ffe18c');
    }

    // 行・列が揃ったかチェック
    const fullRows = [];
    const fullCols = [];
    for (let r = 0; r < GRID; r++) {
      if (grid[r].every((v) => v !== null)) fullRows.push(r);
    }
    for (let c = 0; c < GRID; c++) {
      let ok = true;
      for (let r = 0; r < GRID; r++) if (grid[r][c] === null) { ok = false; break; }
      if (ok) fullCols.push(c);
    }

    if (fullRows.length > 0 || fullCols.length > 0) {
      const toEat = new Map();
      fullRows.forEach((r) => {
        for (let c = 0; c < GRID; c++) toEat.set(`${r},${c}`, { r, c });
      });
      fullCols.forEach((c) => {
        for (let r = 0; r < GRID; r++) toEat.set(`${r},${c}`, { r, c });
      });
      startEatingCells(Array.from(toEat.values()), true);
    }

    // トレイ補充（全部使い切ったら補充）
    if (tray.every((p) => p === null)) {
      refillTray(true);
    } else {
      if (!tray[selectedSlot]) {
        selectedSlot = tray.findIndex((p) => !!p);
        if (selectedSlot < 0) selectedSlot = 0;
      }
      renderTray();
    }

    updateStats();

    // もし全マス埋まったら大宴会もぐもぐタイム！
    if (!isEating && countFilled() >= GRID * GRID) {
      startBanquet();
    } else if (!isEating && tray.some((p) => !!p) && !tray.some((p) => canPlaceAnywhere(p))) {
      // 置ける場所がなくなったら自動でお客さんを呼んで空けてもらう！
      setSpeech(pickRandomGuest(), 'いっぱいだね！美味しいうちに少しいただくよ〜♪');
      setTimeout(() => {
        if (!isEating) startEatingSome(Math.min(12, countFilled()));
      }, 650);
    }

    return true;
  }

  function pickRandomGuest() {
    const g = GUESTS[Math.floor(Math.random() * GUESTS.length)];
    return g;
  }

  function setSpeech(guest, text) {
    activeGuest = guest;
    recordGuest(guest);
    guestNameEl.textContent = guest.name;
    guestTextEl.textContent = text;
    guestBounce = 1;
  }

  function startEatingCells(cells, isLineClear = false) {
    const g = pickRandomGuest();
    setSpeech(g, isLineClear ? 'わぁ、きれいに並んでる！いただきま〜す♪' : g.greeting);
    eatingQueue = cells.map((cell) => ({
      r: cell.r,
      c: cell.c,
      guest: g
    }));
    isEating = true;
    eatTimer = 0.25;
    updateStats();
  }

  function startEatingSome(count) {
    const filled = [];
    for (let r = 0; r < GRID; r++)
      for (let c = 0; c < GRID; c++)
        if (grid[r][c] !== null) filled.push({ r, c });
    if (filled.length === 0) return;

    // ランダムにシャッフル
    for (let i = filled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [filled[i], filled[j]] = [filled[j], filled[i]];
    }
    const chosen = filled.slice(0, count);
    const guestA = pickRandomGuest();
    setSpeech(guestA, guestA.greeting);
    eatingQueue = chosen.map((cell, idx) => ({
      r: cell.r,
      c: cell.c,
      guest: idx > 0 && idx % 4 === 0 ? pickRandomGuest() : guestA
    }));
    isEating = true;
    eatTimer = 0.22;
    updateStats();
  }

  function startBanquet() {
    const filled = [];
    for (let r = 0; r < GRID; r++)
      for (let c = 0; c < GRID; c++)
        if (grid[r][c] !== null) filled.push({ r, c });
    if (filled.length === 0) return;

    // 左上から螺旋 or 順番に楽しく食べていく
    for (let i = filled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [filled[i], filled[j]] = [filled[j], filled[i]];
    }
    const g0 = pickRandomGuest();
    setSpeech(g0, `お重が完成したね！みんなでいただきま〜す！`);
    eatingQueue = filled.map((cell, idx) => ({
      r: cell.r,
      c: cell.c,
      guest: idx % 3 === 0 ? pickRandomGuest() : activeGuest
    }));
    isEating = true;
    eatTimer = 0.22;
    if (window.WaAudio) window.WaAudio.playHappyChime();
    updateStats();
  }

  function processEating(dt) {
    if (!isEating) return;
    eatTimer -= dt;
    if (eatTimer > 0) return;

    const item = eatingQueue.shift();
    if (!item) {
      isEating = false;
      const left = countFilled();
      if (left === 0) {
        progress.tier += 1;
        saveProgress();
        if (window.WaAudio) window.WaAudio.playClear();
        setSpeech(activeGuest, `ごちそうさまでした！次は「${tierLabel(progress.tier)}」だね♪`);
      } else {
        setSpeech(activeGuest, '美味しかった〜！また空いたところに詰めてね♪');
      }
      updateStats();
      return;
    }

    const cellData = grid[item.r] && grid[item.r][item.c];
    if (cellData) {
      const food = FOODS[cellData.food] || FOODS.kamaboko;
      const quote = food.quotes[Math.floor(Math.random() * food.quotes.length)];
      if (item.guest.id !== activeGuest.id || Math.random() < 0.45) {
        setSpeech(item.guest, quote);
      } else {
        guestBounce = 0.9;
      }
      guestChomp = 1;

      const cx = layout.pad + (item.c + 0.5) * layout.cell;
      const cy = layout.pad + (item.r + 0.5) * layout.cell;
      spawnSparkles(cx, cy, 8, food.accent);
      floatTexts.push({
        x: cx,
        y: cy - 4,
        text: Math.random() < 0.5 ? 'パクッ' : '美味しい！',
        life: 0,
        maxLife: 0.78
      });

      grid[item.r][item.c] = null;
      progress.eaten += 1;
      saveProgress();
      if (window.WaAudio) window.WaAudio.playMunch(item.guest.pitch);
      updateStats();
    }
    eatTimer = eatingQueue.length > 10 ? 0.14 : 0.24;
  }

  function spawnSparkles(x, y, count, color) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 28 + Math.random() * 68;
      particles.push({
        x, y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 22,
        r: 2 + Math.random() * 3.2,
        color,
        life: 0,
        maxLife: 0.45 + Math.random() * 0.35
      });
    }
  }

  function updateStats() {
    const filled = countFilled();
    tierEl.textContent = tierLabel(progress.tier);
    eatenEl.textContent = String(progress.eaten);
    fillEl.textContent = Math.round((filled / (GRID * GRID)) * 100) + '%';
    undoBtn.disabled = history.length === 0 || isEating;
    eatBtn.disabled = filled === 0 || isEating;
  }

  function renderDex() {
    dexCountEl.textContent = String(progress.met.length);
    dexListEl.innerHTML = '';
    GUESTS.forEach((g) => {
      const el = document.createElement('div');
      el.className = 'dex-chip' + (progress.met.includes(g.id) ? ' is-met' : '');
      el.title = progress.met.includes(g.id) ? g.name : 'まだ来ていないお客さん';
      el.innerHTML = `<span>${progress.met.includes(g.id) ? g.emoji : '？'}</span>`;
      dexListEl.appendChild(el);
    });
  }

  function renderTray() {
    traySlotsEl.innerHTML = '';
    tray.forEach((piece, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'tray-slot' + (idx === selectedSlot && piece ? ' is-selected' : '');
      btn.disabled = !piece;
      if (piece) {
        const mini = document.createElement('canvas');
        const mw = 64, mh = 52;
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        mini.width = mw * dpr;
        mini.height = mh * dpr;
        mini.style.width = mw + 'px';
        mini.style.height = mh + 'px';
        const mCtx = mini.getContext('2d');
        mCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

        let maxX = 0, maxY = 0;
        for (const [x, y] of piece.cells) {
          if (x > maxX) maxX = x;
          if (y > maxY) maxY = y;
        }
        const pw = maxX + 1, ph = maxY + 1;
        const cs = Math.min((mw - 8) / pw, (mh - 8) / ph, 18);
        const ox = (mw - pw * cs) * 0.5;
        const oy = (mh - ph * cs) * 0.5;
        for (const [x, y] of piece.cells) {
          drawFoodCell(mCtx, ox + x * cs, oy + y * cs, cs, piece.food, 0.9);
        }
        btn.appendChild(mini);

        const lbl = document.createElement('span');
        lbl.className = 'tray-slot-label';
        lbl.textContent = piece.name;
        btn.appendChild(lbl);

        // タップで選択 / 同じスロット再タップで回転
        btn.addEventListener('click', () => {
          if (isEating) return;
          if (selectedSlot === idx) {
            rotateSelected();
          } else {
            selectedSlot = idx;
            if (window.WaAudio) window.WaAudio.playClick();
            renderTray();
          }
        });

        // ドラッグで重箱へ直接ドロップ
        btn.addEventListener('pointerdown', (e) => {
          if (isEating) return;
          if (e.button !== undefined && e.button !== 0) return;
          selectedSlot = idx;
          renderTray();
          dragGhost = { slot: idx, startX: e.clientX, startY: e.clientY, px: e.clientX, py: e.clientY, dragging: false };
          const onMove = (ev) => {
            if (!dragGhost) return;
            if (Math.hypot(ev.clientX - dragGhost.startX, ev.clientY - dragGhost.startY) > 6) {
              dragGhost.dragging = true;
            }
            dragGhost.px = ev.clientX;
            dragGhost.py = ev.clientY;
            updateHoverFromClient(ev.clientX, ev.clientY);
          };
          const onUp = (ev) => {
            window.removeEventListener('pointermove', onMove);
            window.removeEventListener('pointerup', onUp);
            window.removeEventListener('pointercancel', onUp);
            if (dragGhost && dragGhost.dragging) {
              const target = clientToGridCell(ev.clientX, ev.clientY);
              if (target) {
                placePiece(dragGhost.slot, target.r, target.c);
              }
            }
            dragGhost = null;
            hoverCell = null;
          };
          window.addEventListener('pointermove', onMove);
          window.addEventListener('pointerup', onUp);
          window.addEventListener('pointercancel', onUp);
        });
      }
      traySlotsEl.appendChild(btn);
    });
  }

  function rotateSelected() {
    if (isEating) return;
    const p = tray[selectedSlot];
    if (!p) return;
    p.cells = rotateCells(p.cells);
    if (window.WaAudio) window.WaAudio.playRotate();
    renderTray();
  }

  function resizeBoard() {
    const wrap = boardCanvas.parentElement;
    if (!wrap) return;
    const rect = wrap.getBoundingClientRect();
    const side = Math.max(200, Math.min(rect.width - 6, rect.height - 6, 520));
    const pad = Math.max(12, Math.round(side * 0.055));
    const cell = Math.floor((side - pad * 2) / GRID);
    const total = cell * GRID + pad * 2;
    layout = { cell, pad, size: total };

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    boardCanvas.width = Math.floor(total * dpr);
    boardCanvas.height = Math.floor(total * dpr);
    boardCanvas.style.width = total + 'px';
    boardCanvas.style.height = total + 'px';
    bCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function clientToGridCell(clientX, clientY) {
    const rect = boardCanvas.getBoundingClientRect();
    const x = clientX - rect.left - layout.pad;
    const y = clientY - rect.top - layout.pad;
    if (x < -layout.cell * 0.4 || y < -layout.cell * 0.4 ||
        x > layout.cell * GRID + layout.cell * 0.4 || y > layout.cell * GRID + layout.cell * 0.4) {
      return null;
    }
    const piece = tray[selectedSlot];
    let ox = 0, oy = 0;
    if (piece) {
      let maxX = 0, maxY = 0;
      for (const [cx, cy] of piece.cells) {
        if (cx > maxX) maxX = cx;
        if (cy > maxY) maxY = cy;
      }
      ox = maxX * 0.5;
      oy = maxY * 0.5;
    }
    const c = Math.round(x / layout.cell - 0.5 - ox);
    const r = Math.round(y / layout.cell - 0.5 - oy);
    return { r, c };
  }

  function updateHoverFromClient(cx, cy) {
    hoverCell = clientToGridCell(cx, cy);
  }

  // ===== 描画：おせち具材 =====
  function roundRect(ctx, x, y, w, h, r) {
    const rr = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.arcTo(x + w, y, x + w, y + h, rr);
    ctx.arcTo(x + w, y + h, x, y + h, rr);
    ctx.arcTo(x, y + h, x, y, rr);
    ctx.arcTo(x, y, x + w, y, rr);
    ctx.closePath();
  }

  function drawFoodCell(ctx, x, y, s, foodKey, alpha = 1) {
    const food = FOODS[foodKey] || FOODS.kamaboko;
    const pad = Math.max(1.5, s * 0.06);
    const rx = x + pad, ry = y + pad, rw = s - pad * 2, rh = s - pad * 2;
    const r = Math.max(4, s * 0.16);

    ctx.save();
    ctx.globalAlpha = alpha;
    roundRect(ctx, rx, ry, rw, rh, r);
    ctx.fillStyle = food.base;
    ctx.fill();
    ctx.strokeStyle = food.border;
    ctx.lineWidth = Math.max(1, s * 0.035);
    ctx.stroke();

    const cx = rx + rw * 0.5, cy = ry + rh * 0.5;
    const rad = Math.min(rw, rh) * 0.36;

    if (foodKey === 'kamaboko') {
      // 紅白の半円かまぼこ
      ctx.fillStyle = food.accent;
      ctx.beginPath();
      ctx.arc(cx, cy + rh * 0.08, rad * 1.05, Math.PI, 0, false);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#fff9f2';
      ctx.beginPath();
      ctx.arc(cx, cy + rh * 0.08, rad * 0.72, Math.PI, 0, false);
      ctx.closePath();
      ctx.fill();
    } else if (foodKey === 'datemaki') {
      // うずまき断面
      ctx.strokeStyle = food.accent;
      ctx.lineWidth = Math.max(1.2, s * 0.05);
      ctx.beginPath();
      for (let t = 0; t < Math.PI * 4.5; t += 0.25) {
        const rr = (t / (Math.PI * 4.5)) * rad * 0.92;
        const px = cx + Math.cos(t) * rr;
        const py = cy + Math.sin(t) * rr;
        if (t === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.stroke();
    } else if (foodKey === 'kuromame') {
      // つやつや黒豆3粒
      [[-0.22, -0.14], [0.22, -0.1], [0, 0.2]].forEach(([dx, dy]) => {
        const mx = cx + dx * rw, my = cy + dy * rh;
        ctx.fillStyle = '#18121f';
        ctx.beginPath(); ctx.arc(mx, my, rad * 0.48, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.45)';
        ctx.beginPath(); ctx.arc(mx - rad * 0.14, my - rad * 0.14, rad * 0.14, 0, Math.PI * 2); ctx.fill();
      });
    } else if (foodKey === 'ebi') {
      // 海老の縞模様
      ctx.strokeStyle = food.accent;
      ctx.lineWidth = Math.max(2, s * 0.09);
      ctx.beginPath(); ctx.moveTo(rx + rw * 0.25, ry + rh * 0.2); ctx.lineTo(rx + rw * 0.25, ry + rh * 0.8); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(rx + rw * 0.62, ry + rh * 0.2); ctx.lineTo(rx + rw * 0.62, ry + rh * 0.8); ctx.stroke();
    } else if (foodKey === 'kinton') {
      // 艶やかな栗
      ctx.fillStyle = '#c88014';
      ctx.beginPath(); ctx.ellipse(cx, cy + rh * 0.04, rad * 0.86, rad * 0.68, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,215,0.5)';
      ctx.beginPath(); ctx.ellipse(cx - rad * 0.25, cy - rad * 0.18, rad * 0.26, rad * 0.14, -0.4, 0, Math.PI * 2); ctx.fill();
    } else if (foodKey === 'tamago') {
      // だし巻きの層線
      ctx.strokeStyle = food.accent;
      ctx.lineWidth = Math.max(1.2, s * 0.04);
      ctx.beginPath(); ctx.moveTo(rx + rw * 0.18, cy - rh * 0.14); ctx.lineTo(rx + rw * 0.82, cy - rh * 0.14); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(rx + rw * 0.18, cy + rh * 0.14); ctx.lineTo(rx + rw * 0.82, cy + rh * 0.14); ctx.stroke();
    } else if (foodKey === 'kazunoko') {
      // プチプチ粒
      ctx.fillStyle = food.accent;
      for (let gx = -1; gx <= 1; gx++) {
        for (let gy = -1; gy <= 1; gy++) {
          ctx.beginPath(); ctx.arc(cx + gx * rw * 0.2, cy + gy * rh * 0.2, Math.max(1.2, s * 0.055), 0, Math.PI * 2); ctx.fill();
        }
      }
    } else if (foodKey === 'renkon') {
      // 花れんこんの穴
      ctx.fillStyle = '#735132';
      ctx.beginPath(); ctx.arc(cx, cy, rad * 0.2, 0, Math.PI * 2); ctx.fill();
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        ctx.beginPath();
        ctx.arc(cx + Math.cos(a) * rad * 0.56, cy + Math.sin(a) * rad * 0.56, rad * 0.18, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (foodKey === 'konbu') {
      // 昆布巻の結び帯
      ctx.fillStyle = food.accent;
      ctx.fillRect(cx - rw * 0.12, ry + rh * 0.06, rw * 0.24, rh * 0.88);
    }

    ctx.restore();
  }

  // ===== 描画：可愛い動物キャラクター =====
  function drawGuest(now) {
    const w = guestCanvas.width, h = guestCanvas.height;
    gCtx.clearRect(0, 0, w, h);

    const bounceY = Math.sin(guestBounce * Math.PI) * -9 + Math.sin(now * 0.003) * 1.5;
    const scaleX = 1 + Math.sin(guestChomp * Math.PI) * 0.08;
    const scaleY = 1 - Math.sin(guestChomp * Math.PI) * 0.07;

    gCtx.save();
    gCtx.translate(w * 0.5, h * 0.62 + bounceY);
    gCtx.scale(scaleX, scaleY);

    const id = activeGuest.id;
    // 耳
    if (id === 'shiba' || id === 'fox') {
      const earCol = id === 'fox' ? '#de7530' : '#d6974f';
      gCtx.fillStyle = earCol;
      gCtx.beginPath(); gCtx.moveTo(-24, -10); gCtx.lineTo(-28, -36); gCtx.lineTo(-6, -22); gCtx.closePath(); gCtx.fill();
      gCtx.beginPath(); gCtx.moveTo(24, -10); gCtx.lineTo(28, -36); gCtx.lineTo(6, -22); gCtx.closePath(); gCtx.fill();
      gCtx.fillStyle = '#fff3e2';
      gCtx.beginPath(); gCtx.moveTo(-20, -14); gCtx.lineTo(-23, -29); gCtx.lineTo(-11, -20); gCtx.closePath(); gCtx.fill();
      gCtx.beginPath(); gCtx.moveTo(20, -14); gCtx.lineTo(23, -29); gCtx.lineTo(11, -20); gCtx.closePath(); gCtx.fill();
    } else if (id === 'cat') {
      gCtx.fillStyle = '#f5ead6';
      gCtx.beginPath(); gCtx.moveTo(-22, -8); gCtx.lineTo(-25, -34); gCtx.lineTo(-5, -20); gCtx.closePath(); gCtx.fill();
      gCtx.fillStyle = '#c9783a';
      gCtx.beginPath(); gCtx.moveTo(22, -8); gCtx.lineTo(25, -34); gCtx.lineTo(5, -20); gCtx.closePath(); gCtx.fill();
    } else if (id === 'rabbit') {
      gCtx.fillStyle = '#fdf8f2';
      gCtx.strokeStyle = '#d9c7b6';
      gCtx.lineWidth = 1.5;
      gCtx.beginPath(); gCtx.ellipse(-11, -30, 8, 22, -0.15, 0, Math.PI * 2); gCtx.fill(); gCtx.stroke();
      gCtx.beginPath(); gCtx.ellipse(11, -30, 8, 22, 0.15, 0, Math.PI * 2); gCtx.fill(); gCtx.stroke();
      gCtx.fillStyle = '#f4b5be';
      gCtx.beginPath(); gCtx.ellipse(-11, -30, 4, 14, -0.15, 0, Math.PI * 2); gCtx.fill();
      gCtx.beginPath(); gCtx.ellipse(11, -30, 4, 14, 0.15, 0, Math.PI * 2); gCtx.fill();
    } else if (id === 'tanuki') {
      gCtx.fillStyle = '#6c523b';
      gCtx.beginPath(); gCtx.arc(-20, -20, 10, 0, Math.PI * 2); gCtx.fill();
      gCtx.beginPath(); gCtx.arc(20, -20, 10, 0, Math.PI * 2); gCtx.fill();
    }

    // 顔ベース
    const faceCol =
      id === 'shiba' ? '#dfa258' :
      id === 'cat' ? '#f8efe0' :
      id === 'rabbit' ? '#fdf8f2' :
      id === 'fox' ? '#e57e38' :
      id === 'tanuki' ? '#8c6b4d' :
      '#c8a782';
    gCtx.fillStyle = faceCol;
    gCtx.beginPath();
    gCtx.ellipse(0, 0, 27, 23, 0, 0, Math.PI * 2);
    gCtx.fill();
    gCtx.strokeStyle = 'rgba(42, 24, 14, 0.35)';
    gCtx.lineWidth = 1.6;
    gCtx.stroke();

    // 模様
    if (id === 'shiba' || id === 'fox') {
      gCtx.fillStyle = '#fff5e4';
      gCtx.beginPath(); gCtx.ellipse(0, 9, 17, 12, 0, 0, Math.PI * 2); gCtx.fill();
    } else if (id === 'cat') {
      gCtx.fillStyle = '#3b3332';
      gCtx.beginPath(); gCtx.arc(-14, -12, 9, 0, Math.PI * 2); gCtx.fill();
      gCtx.fillStyle = '#d4823b';
      gCtx.beginPath(); gCtx.arc(14, -11, 8, 0, Math.PI * 2); gCtx.fill();
    } else if (id === 'tanuki') {
      gCtx.fillStyle = '#473322';
      gCtx.beginPath(); gCtx.ellipse(-10, -2, 8, 7, 0.2, 0, Math.PI * 2); gCtx.fill();
      gCtx.beginPath(); gCtx.ellipse(10, -2, 8, 7, -0.2, 0, Math.PI * 2); gCtx.fill();
      // 頭の葉っぱ
      gCtx.fillStyle = '#6da650';
      gCtx.beginPath(); gCtx.ellipse(4, -22, 11, 5, -0.3, 0, Math.PI * 2); gCtx.fill();
    } else if (id === 'sparrow') {
      gCtx.fillStyle = '#fdf8f0';
      gCtx.beginPath(); gCtx.ellipse(0, 10, 21, 12, 0, 0, Math.PI * 2); gCtx.fill();
      gCtx.fillStyle = '#3a2b24';
      gCtx.beginPath(); gCtx.ellipse(-15, 2, 5, 4, 0, 0, Math.PI * 2); gCtx.fill();
      gCtx.beginPath(); gCtx.ellipse(15, 2, 5, 4, 0, 0, Math.PI * 2); gCtx.fill();
    }

    // ほっぺ
    gCtx.fillStyle = 'rgba(242, 130, 140, 0.52)';
    gCtx.beginPath(); gCtx.ellipse(-16, 6, 5, 3, 0, 0, Math.PI * 2); gCtx.fill();
    gCtx.beginPath(); gCtx.ellipse(16, 6, 5, 3, 0, 0, Math.PI * 2); gCtx.fill();

    // 目（嬉しい時はニッコリアーチ）
    gCtx.strokeStyle = '#241812';
    gCtx.fillStyle = '#241812';
    gCtx.lineWidth = 2.4;
    if (guestChomp > 0.2 || guestBounce > 0.35) {
      gCtx.beginPath(); gCtx.arc(-9, -2, 4, Math.PI * 1.1, Math.PI * 1.9); gCtx.stroke();
      gCtx.beginPath(); gCtx.arc(9, -2, 4, Math.PI * 1.1, Math.PI * 1.9); gCtx.stroke();
    } else {
      gCtx.beginPath(); gCtx.arc(-9, -2, 3, 0, Math.PI * 2); gCtx.fill();
      gCtx.beginPath(); gCtx.arc(9, -2, 3, 0, Math.PI * 2); gCtx.fill();
    }

    // 鼻・くちばし・口
    if (id === 'sparrow') {
      gCtx.fillStyle = '#eba434';
      gCtx.beginPath(); gCtx.moveTo(-5, 3); gCtx.lineTo(5, 3); gCtx.lineTo(0, 10); gCtx.closePath(); gCtx.fill();
    } else {
      gCtx.fillStyle = '#332018';
      gCtx.beginPath(); gCtx.ellipse(0, 4, 3.2, 2.3, 0, 0, Math.PI * 2); gCtx.fill();
      gCtx.strokeStyle = '#332018';
      gCtx.lineWidth = 1.6;
      if (guestChomp > 0.15) {
        gCtx.fillStyle = '#df6872';
        gCtx.beginPath(); gCtx.ellipse(0, 10, 5.5, 4.5, 0, 0, Math.PI * 2); gCtx.fill();
      } else {
        gCtx.beginPath(); gCtx.arc(-3.5, 7, 3.5, 0.1, Math.PI * 0.9); gCtx.stroke();
        gCtx.beginPath(); gCtx.arc(3.5, 7, 3.5, 0.1, Math.PI * 0.9); gCtx.stroke();
      }
    }

    // 首輪／前掛け
    if (id === 'shiba' || id === 'fox') {
      gCtx.fillStyle = '#c83b2b';
      roundRect(gCtx, -14, 19, 28, 7, 3);
      gCtx.fill();
      gCtx.fillStyle = '#f2ca63';
      gCtx.beginPath(); gCtx.arc(0, 23, 3.2, 0, Math.PI * 2); gCtx.fill();
    }

    gCtx.restore();
  }

  // ===== 描画：重箱ボード =====
  function drawBoard(now) {
    const { cell, pad, size } = layout;
    bCtx.clearRect(0, 0, size, size);

    // 外枠：黒漆＋金縁
    roundRect(bCtx, 0, 0, size, size, 14);
    const outerGrad = bCtx.createLinearGradient(0, 0, size, size);
    outerGrad.addColorStop(0, '#2a1816');
    outerGrad.addColorStop(1, '#140c0b');
    bCtx.fillStyle = outerGrad;
    bCtx.fill();
    bCtx.strokeStyle = '#d9b15c';
    bCtx.lineWidth = 3;
    bCtx.stroke();

    // 内側：朱漆の重箱底
    const inner = cell * GRID;
    roundRect(bCtx, pad - 3, pad - 3, inner + 6, inner + 6, 8);
    bCtx.fillStyle = '#751f17';
    bCtx.fill();

    // マス目（暗朱の市松）
    for (let r = 0; r < GRID; r++) {
      for (let c = 0; c < GRID; c++) {
        const px = pad + c * cell;
        const py = pad + r * cell;
        bCtx.fillStyle = (r + c) % 2 === 0 ? '#5c1811' : '#50140e';
        bCtx.fillRect(px, py, cell, cell);
        bCtx.strokeStyle = 'rgba(217, 177, 92, 0.22)';
        bCtx.lineWidth = 1;
        bCtx.strokeRect(px, py, cell, cell);
      }
    }

    // 置かれたおせち具材
    for (let r = 0; r < GRID; r++) {
      for (let c = 0; c < GRID; c++) {
        const item = grid[r][c];
        if (!item) continue;
        drawFoodCell(bCtx, pad + c * cell, pad + r * cell, cell, item.food, 1);
      }
    }

    // 配置プレビュー（ドラッグ中 or ホバー中）
    const activePiece = !isEating ? tray[selectedSlot] : null;
    if (activePiece && hoverCell) {
      const ok = canPlace(activePiece, hoverCell.r, hoverCell.c);
      for (const [dx, dy] of activePiece.cells) {
        const nr = hoverCell.r + dy;
        const nc = hoverCell.c + dx;
        if (nr < 0 || nr >= GRID || nc < 0 || nc >= GRID) continue;
        const px = pad + nc * cell;
        const py = pad + nr * cell;
        if (ok) {
          drawFoodCell(bCtx, px, py, cell, activePiece.food, 0.56);
          bCtx.strokeStyle = '#ffe38d';
          bCtx.lineWidth = 2.2;
          bCtx.strokeRect(px + 2, py + 2, cell - 4, cell - 4);
        } else {
          bCtx.fillStyle = 'rgba(255, 80, 70, 0.42)';
          bCtx.fillRect(px + 2, py + 2, cell - 4, cell - 4);
        }
      }
    }

    // もぐもぐ中のターゲットに淡い丸
    if (isEating && eatingQueue.length > 0) {
      const next = eatingQueue[0];
      const cx = pad + (next.c + 0.5) * cell;
      const cy = pad + (next.r + 0.5) * cell;
      bCtx.strokeStyle = 'rgba(255, 224, 130, 0.8)';
      bCtx.lineWidth = 2.6;
      bCtx.beginPath();
      bCtx.arc(cx, cy, cell * 0.44, 0, Math.PI * 2);
      bCtx.stroke();
    }

    // パーティクル
    for (const p of particles) {
      const a = Math.max(0, 1 - p.life / p.maxLife);
      bCtx.fillStyle = p.color;
      bCtx.globalAlpha = a;
      bCtx.beginPath();
      bCtx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      bCtx.fill();
    }
    bCtx.globalAlpha = 1;

    // 浮き上がるセリフ（「パクッ」「美味しい！」）
    bCtx.font = `700 ${Math.max(12, Math.round(cell * 0.28))}px "Hiragino Kaku Gothic ProN", sans-serif`;
    bCtx.textAlign = 'center';
    for (const ft of floatTexts) {
      const t = ft.life / ft.maxLife;
      bCtx.save();
      bCtx.globalAlpha = Math.max(0, 1 - t);
      bCtx.lineWidth = 3;
      bCtx.strokeStyle = 'rgba(30, 14, 10, 0.85)';
      bCtx.strokeText(ft.text, ft.x, ft.y - t * 26);
      bCtx.fillStyle = '#fff5cf';
      bCtx.fillText(ft.text, ft.x, ft.y - t * 26);
      bCtx.restore();
    }
  }

  function loop(now) {
    const dt = Math.min(0.05, (now - lastNow) * 0.001 || 0.016);
    lastNow = now;

    guestBounce = Math.max(0, guestBounce - dt * 2.4);
    guestChomp = Math.max(0, guestChomp - dt * 3.8);

    processEating(dt);

    particles.forEach((p) => {
      p.life += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 120 * dt;
    });
    particles = particles.filter((p) => p.life < p.maxLife);

    floatTexts.forEach((ft) => { ft.life += dt; });
    floatTexts = floatTexts.filter((ft) => ft.life < ft.maxLife);

    drawBoard(now);
    drawGuest(now);
    rafId = requestAnimationFrame(loop);
  }

  // ===== イベント =====
  boardCanvas.addEventListener('pointermove', (e) => {
    if (isEating) return;
    updateHoverFromClient(e.clientX, e.clientY);
  });

  boardCanvas.addEventListener('pointerleave', () => {
    if (!dragGhost) hoverCell = null;
  });

  boardCanvas.addEventListener('pointerdown', (e) => {
    if (isEating) return;
    if (e.button !== undefined && e.button !== 0) return;
    if (window.WaAudio) window.WaAudio.unlock();
    const target = clientToGridCell(e.clientX, e.clientY);
    if (target) {
      if (!placePiece(selectedSlot, target.r, target.c)) {
        window.ToshinoseApp.toast('そこには置けません。回転か別の場所を試してね', 1400);
      }
    }
  });

  rotateBtn.addEventListener('click', rotateSelected);

  undoBtn.addEventListener('click', () => {
    if (isEating || history.length === 0) return;
    const prev = history.pop();
    grid = prev.grid;
    tray = prev.tray;
    selectedSlot = prev.selectedSlot;
    if (window.WaAudio) window.WaAudio.playUndo();
    renderTray();
    updateStats();
  });

  refreshBtn.addEventListener('click', () => {
    if (isEating) return;
    pushHistory();
    refillTray(true);
    if (window.WaAudio) window.WaAudio.playRotate();
    setSpeech(activeGuest, '別の具材を持ってきたよ！');
    updateStats();
  });

  eatBtn.addEventListener('click', () => {
    if (isEating || countFilled() === 0) return;
    startBanquet();
  });

  window.addEventListener('resize', resizeBoard);
  window.addEventListener('orientationchange', () => setTimeout(resizeBoard, 120));
  window.addEventListener('pagehide', () => cancelAnimationFrame(rafId));

  // 初期化
  window.ToshinoseApp.init({ swPath: '../sw.js', allowScroll: false });
  recordGuest(GUESTS[0]);
  renderDex();
  refillTray(true);
  updateStats();
  resizeBoard();
  lastNow = performance.now();
  rafId = requestAnimationFrame(loop);
})();
