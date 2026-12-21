/* KUKU QUEST - NetHack-style 55x41 Labyrinth Generator (10x Scale) & Turn Engine */
(function (global) {
  'use strict';

  const COLS = 55;
  const ROWS = 41;

  function randInt(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
  }

  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function carveRoom(grid, x, y, w, h) {
    for (let r = y; r < y + h; r++) {
      for (let c = x; c < x + w; c++) {
        if (r > 0 && r < ROWS - 1 && c > 0 && c < COLS - 1) {
          grid[r][c] = '.';
        }
      }
    }
    return {
      x,
      y,
      w,
      h,
      cx: Math.floor(x + w / 2),
      cy: Math.floor(y + h / 2)
    };
  }

  function carveCorridor(grid, x1, y1, x2, y2) {
    let x = x1;
    let y = y1;
    const horizFirst = Math.random() < 0.5;
    if (horizFirst) {
      while (x !== x2) { grid[y][x] = '.'; x += x < x2 ? 1 : -1; }
      while (y !== y2) { grid[y][x] = '.'; y += y < y2 ? 1 : -1; }
    } else {
      while (y !== y2) { grid[y][x] = '.'; y += y < y2 ? 1 : -1; }
      while (x !== x2) { grid[y][x] = '.'; x += x < x2 ? 1 : -1; }
    }
    grid[y][x] = '.';
  }

  function roomsOverlap(a, b, pad = 2) {
    return !(
      a.x + a.w + pad <= b.x ||
      b.x + b.w + pad <= a.x ||
      a.y + a.h + pad <= b.y ||
      b.y + b.h + pad <= a.y
    );
  }

  function buildQuestionCards(dan, monsterB) {
    const b = Math.max(1, Math.min(9, Number(monsterB) || 1));
    const rounds = b === 9 ? 3 : (b >= 5 ? 2 : 1);
    const cards = [];
    let lastB = null;
    for (let r = 0; r < rounds; r++) {
      const pool = [];
      for (let qb = 1; qb <= b; qb++) pool.push(qb);
      const seq = shuffle(pool);
      if (seq.length > 1 && lastB !== null && seq[0] === lastB) {
        const swapIdx = randInt(1, seq.length - 1);
        [seq[0], seq[swapIdx]] = [seq[swapIdx], seq[0]];
      }
      seq.forEach((qb) => {
        cards.push({ dan, b: qb, ownerB: b });
      });
      lastB = seq[seq.length - 1];
    }
    return cards;
  }

  function buildBlankCard(aVal, bVal) {
    if (global.KukuData && typeof global.KukuData.makeBlankQuestion === 'function') {
      return global.KukuData.makeBlankQuestion(aVal, bVal);
    }
    const a = Math.max(2, Math.min(9, Number(aVal) || 2));
    const b = Math.max(2, Math.min(9, Number(bVal) || 2));
    const product = a * b;
    const blankSide = Math.random() < 0.5 ? 'left' : 'right';
    return {
      dan: a, a, b, product, blankSide, isBlank: true,
      answer: blankSide === 'left' ? a : b,
      expr: blankSide === 'left' ? `□ × ${b} = ${product}` : `${a} × □ = ${product}`
    };
  }

  function buildMirrorCards(count = 3) {
    const cards = [];
    const seenKeys = new Set();
    for (let i = 0; i < count; i++) {
      let a = randInt(2, 9);
      let b = randInt(2, 9);
      let tries = 0;
      while (seenKeys.has(`${a}x${b}`) && tries < 20) {
        a = randInt(2, 9);
        b = randInt(2, 9);
        tries++;
      }
      seenKeys.add(`${a}x${b}`);
      cards.push(buildBlankCard(a, b));
    }
    return cards;
  }

  function createDungeon(dan, options = {}) {
    const sealedSubs = options.sealedSubs instanceof Set ? options.sealedSubs : new Set();
    const uraSeals = Math.max(0, Math.min(6, Number(options.uraSeals) || 0));
    const bossUnlocked = dan === 10
      ? true
      : (dan === 11
        ? (options.bossUnlocked !== undefined ? !!options.bossUnlocked : uraSeals >= 6)
        : (options.bossUnlocked !== undefined
          ? !!options.bossUnlocked
          : [1, 2, 3, 4, 5, 6, 7, 8].every((b) => sealedSubs.has(b))));
    const grid = Array.from({ length: ROWS }, () => Array(COLS).fill('#'));
    const seen = Array.from({ length: ROWS }, () => Array(COLS).fill(false));
    const visible = Array.from({ length: ROWS }, () => Array(COLS).fill(false));

    // Carve 14..18 varied non-overlapping rooms across 55x41
    const rooms = [];
    for (let attempt = 0; attempt < 95 && rooms.length < 18; attempt++) {
      const w = randInt(5, 9);
      const h = randInt(4, 7);
      const x = randInt(1, COLS - w - 2);
      const y = randInt(1, ROWS - h - 2);
      const cand = { x, y, w, h, cx: Math.floor(x + w / 2), cy: Math.floor(y + h / 2) };
      if (!rooms.some((r) => roomsOverlap(r, cand, 2))) {
        rooms.push(carveRoom(grid, x, y, w, h));
      }
    }

    // Fallback rooms if random placement got fewer than 8
    if (rooms.length < 8) {
      rooms.push(carveRoom(grid, 2, 2, 6, 5));
      rooms.push(carveRoom(grid, 45, 32, 7, 6));
    }

    // Connect rooms via randomized nearest-neighbor chain + extra maze loops
    const connected = [rooms[0]];
    const remaining = rooms.slice(1);
    while (remaining.length > 0) {
      let bestPair = null;
      let bestDist = Infinity;
      connected.forEach((a) => {
        remaining.forEach((b, idx) => {
          const d = Math.abs(a.cx - b.cx) + Math.abs(a.cy - b.cy);
          if (d < bestDist) {
            bestDist = d;
            bestPair = { a, b, idx };
          }
        });
      });
      carveCorridor(grid, bestPair.a.cx, bestPair.a.cy, bestPair.b.cx, bestPair.b.cy);
      connected.push(bestPair.b);
      remaining.splice(bestPair.idx, 1);
    }

    // Extra maze loops & confusing dead-end corridors!
    for (let i = 0; i < 6 && rooms.length >= 4; i++) {
      const rA = rooms[randInt(0, rooms.length - 1)];
      const rB = rooms[randInt(0, rooms.length - 1)];
      if (rA !== rB) {
        carveCorridor(grid, rA.cx, rA.cy, rB.cx, rB.cy);
      }
    }
    for (let i = 0; i < 6; i++) {
      const rm = rooms[randInt(0, rooms.length - 1)];
      const dx = randInt(-10, 10);
      const dy = randInt(-8, 8);
      const tx = Math.max(2, Math.min(COLS - 3, rm.cx + dx));
      const ty = Math.max(2, Math.min(ROWS - 3, rm.cy + dy));
      carveCorridor(grid, rm.cx, rm.cy, tx, ty);
    }

    // Start in Room 0; place Boss & Stairs in the FARTHEST room!
    const startRoom = rooms[0];
    const startX = startRoom.cx;
    const startY = startRoom.cy;

    let bossRoom = rooms[rooms.length - 1];
    let maxDist = -1;
    rooms.slice(1).forEach((rm) => {
      const d = Math.hypot(rm.cx - startX, rm.cy - startY);
      if (d > maxDist) {
        maxDist = d;
        bossRoom = rm;
      }
    });

    const stairsX = bossRoom.x + bossRoom.w - 1;
    const stairsY = bossRoom.y + bossRoom.h - 1;
    grid[stairsY][stairsX] = 'S';

    const occupied = new Set([
      `${startX},${startY}`,
      `${stairsX},${stairsY}`,
      `${bossRoom.cx},${bossRoom.cy}`
    ]);

    function pickTileInRoom(room) {
      const candidates = [];
      for (let ry = room.y; ry < room.y + room.h; ry++) {
        for (let rx = room.x; rx < room.x + room.w; rx++) {
          const k = `${rx},${ry}`;
          if (grid[ry][rx] === '.' && !occupied.has(k)) {
            candidates.push({ x: rx, y: ry });
          }
        }
      }
      if (candidates.length === 0) return null;
      const chosen = candidates[randInt(0, candidates.length - 1)];
      occupied.add(`${chosen.x},${chosen.y}`);
      return chosen;
    }

    // Place 2 Healing Springs
    const otherRooms = shuffle(rooms.filter((rm) => rm !== startRoom && rm !== bossRoom));
    for (let i = 0; i < 2 && i < otherRooms.length; i++) {
      const sp = pickTileInRoom(otherRooms[i]);
      if (sp) grid[sp.y][sp.x] = '~';
    }

    // Place 6 Treasure Chests across the maze
    const chests = [];
    for (let i = 0; i < 6 && otherRooms.length > 0; i++) {
      const rm = otherRooms[(i + 2) % otherRooms.length];
      const pos = pickTileInRoom(rm);
      if (pos) {
        grid[pos.y][pos.x] = 'C';
        const r = Math.random();
        chests.push({
          x: pos.x,
          y: pos.y,
          reward: r < 0.4 ? 'herb' : (r < 0.75 ? 'mp' : 'gold')
        });
      }
    }

    // Place 1-2 Shop Stalls ('$') and 1-2 Wandering Peddlers
    const shopCount = randInt(1, 2);
    for (let i = 0; i < shopCount && otherRooms.length > 0; i++) {
      const rm = otherRooms[(i + 4) % otherRooms.length];
      const spot = pickTileInRoom(rm);
      if (spot) grid[spot.y][spot.x] = '$';
    }
    const peddlers = [];
    const pedCount = randInt(1, 2);
    for (let i = 0; i < pedCount && otherRooms.length > 0; i++) {
      const rm = otherRooms[(i + 6) % otherRooms.length];
      const pSpot = pickTileInRoom(rm);
      if (pSpot) peddlers.push({ x: pSpot.x, y: pSpot.y });
    }

    // Always Random-Only with no-repeat shuffle bag; prioritize unsealed 1..8 first!
    const unsealedFirst = shuffle([1, 2, 3, 4, 5, 6, 7, 8].filter((b) => !sealedSubs.has(b)));
    const alreadySealed = shuffle([1, 2, 3, 4, 5, 6, 7, 8].filter((b) => sealedSubs.has(b)));
    let bag = unsealedFirst.concat(alreadySealed);
    let lastPicked = null;
    const nextB = (excludeSet = null, maxB = 8) => {
      if (bag.length === 0) {
        const u = shuffle([1, 2, 3, 4, 5, 6, 7, 8].filter((b) => !sealedSubs.has(b)));
        const s = shuffle([1, 2, 3, 4, 5, 6, 7, 8].filter((b) => sealedSubs.has(b)));
        bag = u.concat(s);
        if (lastPicked !== null && bag[0] === lastPicked && bag.length > 1) {
          const swapIdx = randInt(1, bag.length - 1);
          [bag[0], bag[swapIdx]] = [bag[swapIdx], bag[0]];
        }
      }
      if (excludeSet || maxB < 8) {
        const idx = bag.findIndex((x) => x <= maxB && (!excludeSet || !excludeSet.has(x)));
        if (idx !== -1) {
          const picked = bag.splice(idx, 1)[0];
          lastPicked = picked;
          return picked;
        }
      }
      const picked = bag.shift();
      lastPicked = picked;
      return picked;
    };

    // Mixed-dan no-repeat bag for World 10 (Ancient Temple)
    let mixedBag = [];
    const buildMixedBag = () => {
      const pairs = [];
      for (let md = 5; md <= 9; md++) {
        for (let mb = 2; mb <= 9; mb++) {
          pairs.push({ dan: md, b: mb });
        }
      }
      return shuffle(pairs);
    };
    const nextMixed = (excludeAnsSet) => {
      if (mixedBag.length === 0) mixedBag = buildMixedBag();
      const idx = mixedBag.findIndex((p) => !excludeAnsSet.has(p.dan * p.b));
      if (idx !== -1) {
        const item = mixedBag.splice(idx, 1)[0];
        excludeAnsSet.add(item.dan * item.b);
        return item;
      }
      return mixedBag.shift();
    };

    const monsters = [];
    const monsterRooms = rooms.filter((rm) => rm !== startRoom);

    const spawnedSubs = new Set();
    monsterRooms.forEach((rm, rIdx) => {
      const spawnsHere = rm === bossRoom ? 1 : (rIdx % 2 === 0 ? 2 : 1);
      for (let s = 0; s < spawnsHere; s++) {
        const pos = pickTileInRoom(rm);
        if (!pos) continue;

        let monsterDefs;
        const usedInGroup = new Set();
        if (dan === 10) {
          const gCount = randInt(1, 3);
          monsterDefs = [];
          for (let g = 0; g < gCount; g++) {
            const first = nextMixed(usedInGroup);
            const cards = [first];
            if (Math.random() < 0.55) {
              cards.push(nextMixed(usedInGroup));
            }
            monsterDefs.push({ ownerB: first.b, cards });
          }
        } else if (dan === 11) {
          const subIdx = randInt(1, 8);
          const qCount = randInt(2, 4);
          monsterDefs = [{ ownerB: subIdx, cards: buildMirrorCards(qCount), isMirror: true }];
        } else {
          const b1 = nextB(usedInGroup);
          usedInGroup.add(b1);
          spawnedSubs.add(b1);
          monsterDefs = [{ ownerB: b1, cards: buildQuestionCards(dan, b1) }];
          // Small monsters (1..4) may occasionally appear as a 2-monster pair; 5..8 fight solo (2-round duels!)
          if (b1 <= 4 && Math.random() < (dan === 1 ? 0.25 : 0.4)) {
            const b2 = nextB(usedInGroup, 4);
            if (b2 <= 4 && b2 !== b1) {
              usedInGroup.add(b2);
              spawnedSubs.add(b2);
              monsterDefs.push({ ownerB: b2, cards: buildQuestionCards(dan, b2) });
            }
          }
        }

        const anyUnsealed = dan >= 10 ? true : monsterDefs.some((gm) => !sealedSubs.has(gm.ownerB));
        monsters.push({
          uid: `m_${monsters.length}`,
          x: pos.x,
          y: pos.y,
          dan: dan === 10 ? monsterDefs[0].cards[0].dan : dan,
          monsterDefs,
          subIndices: monsterDefs.map((gm) => gm.ownerB),
          totalCards: monsterDefs.reduce((acc, gm) => acc + gm.cards.length, 0),
          anyUnsealed,
          isMirror: dan === 11,
          isBoss: false
        });
      }
    });

    // Guarantee every unsealed sub-monster (1..8) definitely exists somewhere on the floor!
    if (dan <= 9) {
      for (let reqB = 1; reqB <= 8; reqB++) {
        if (sealedSubs.has(reqB) || spawnedSubs.has(reqB)) continue;
        const targetRooms = shuffle(monsterRooms);
        let placed = false;
        for (const rm of targetRooms) {
          const pos = pickTileInRoom(rm);
          if (pos) {
            const defs = [{ ownerB: reqB, cards: buildQuestionCards(dan, reqB) }];
            monsters.push({
              uid: `m_${monsters.length}`,
              x: pos.x,
              y: pos.y,
              dan,
              monsterDefs: defs,
              subIndices: [reqB],
              totalCards: defs[0].cards.length,
              anyUnsealed: true,
              isBoss: false
            });
            spawnedSubs.add(reqB);
            placed = true;
            break;
          }
        }
        if (!placed) {
          for (let ry = 1; ry < ROWS - 1 && !placed; ry++) {
            for (let rx = 1; rx < COLS - 1 && !placed; rx++) {
              if (grid[ry][rx] === '.' && !occupied.has(`${rx},${ry}`)) {
                occupied.add(`${rx},${ry}`);
                const defs = [{ ownerB: reqB, cards: buildQuestionCards(dan, reqB) }];
                monsters.push({
                  uid: `m_${monsters.length}`,
                  x: rx,
                  y: ry,
                  dan,
                  monsterDefs: defs,
                  subIndices: [reqB],
                  totalCards: defs[0].cards.length,
                  anyUnsealed: true,
                  isBoss: false
                });
                spawnedSubs.add(reqB);
                placed = true;
              }
            }
          }
        }
      }
    }

    // Place 12 Pitfalls ('^') in Ura World (dan === 11) — fade as uraSeals approaches 6!
    const pitfalls = [];
    if (dan === 11) {
      const targetPits = 12;
      for (let attempt = 0; attempt < 240 && pitfalls.length < targetPits; attempt++) {
        const px = randInt(2, COLS - 3);
        const py = randInt(2, ROWS - 3);
        const key = `${px},${py}`;
        if (grid[py][px] !== '.' || occupied.has(key)) continue;
        if (Math.hypot(px - startX, py - startY) < 3.5) continue;
        if (monsters.some((m) => m.x === px && m.y === py)) continue;
        if (peddlers.some((p) => p.x === px && p.y === py)) continue;
        grid[py][px] = '^';
        occupied.add(key);
        pitfalls.push({ x: px, y: py });
      }
    }

    const dungeon = {
      dan,
      cols: COLS,
      rows: ROWS,
      grid,
      seen,
      visible,
      rooms,
      startX,
      startY,
      playerX: startX,
      playerY: startY,
      stairsX,
      stairsY,
      bossRoomPos: { x: bossRoom.cx, y: bossRoom.cy },
      bossUnlocked,
      bossDefeated: false,
      uraSeals,
      pitfalls,
      monsters,
      peddlers,
      chests
    };

    if (bossUnlocked) {
      spawnBoss(dungeon);
    }

    updateVisibility(dungeon);
    return dungeon;
  }

  function spawnBoss(dungeon) {
    if (!dungeon || dungeon.monsters.some((m) => m.isBoss)) return false;
    const pos = dungeon.bossRoomPos || { x: dungeon.stairsX, y: dungeon.stairsY };
    if (dungeon.dan === 10) {
      const cards = [
        { dan: 7, b: 8 }, { dan: 8, b: 6 }, { dan: 9, b: 7 }, { dan: 6, b: 9 }, { dan: 7, b: 7 },
        { dan: 8, b: 8 }, { dan: 9, b: 6 }, { dan: 6, b: 8 }, { dan: 8, b: 9 }, { dan: 9, b: 9 }
      ];
      dungeon.monsters.push({
        uid: 'boss',
        x: pos.x,
        y: pos.y,
        dan: 10,
        monsterDefs: [{ ownerB: 9, cards }],
        subIndices: [9],
        totalCards: cards.length,
        anyUnsealed: true,
        isBoss: true,
        isTempleBoss: true
      });
    } else if (dungeon.dan === 11) {
      const bossPairs = shuffle([
        [6, 7], [7, 8], [8, 9], [9, 6], [7, 9], [8, 6],
        [9, 7], [6, 8], [8, 8], [9, 9], [7, 7], [6, 9]
      ]);
      const cards = bossPairs.map(([pa, pb]) => buildBlankCard(pa, pb));
      dungeon.monsters.push({
        uid: 'boss',
        x: pos.x,
        y: pos.y,
        dan: 11,
        monsterDefs: [{ ownerB: 9, cards }],
        subIndices: [9],
        totalCards: cards.length,
        anyUnsealed: true,
        isMirror: true,
        isBoss: true,
        isUraBoss: true,
        isTempleBoss: false
      });
    } else {
      const bossCards = buildQuestionCards(dungeon.dan, 9);
      dungeon.monsters.push({
        uid: 'boss',
        x: pos.x,
        y: pos.y,
        dan: dungeon.dan,
        monsterDefs: [{ ownerB: 9, cards: bossCards }],
        subIndices: [9],
        totalCards: bossCards.length,
        anyUnsealed: true,
        isBoss: true,
        isTempleBoss: false
      });
    }
    dungeon.bossUnlocked = true;
    return true;
  }

  function refreshMonsterSealFlags(dungeon, sealedSubs) {
    if (!dungeon || !(sealedSubs instanceof Set) || dungeon.dan > 9) return;
    dungeon.monsters.forEach((m) => {
      if (m.isBoss) {
        m.anyUnsealed = true;
      } else {
        m.anyUnsealed = (m.subIndices || []).some((b) => !sealedSubs.has(b));
      }
    });
  }

  function updateVisibility(dungeon) {
    for (let r = 0; r < dungeon.rows; r++) {
      for (let c = 0; c < dungeon.cols; c++) {
        dungeon.visible[r][c] = false;
      }
    }
    const px = dungeon.playerX;
    const py = dungeon.playerY;
    for (let r = 0; r < dungeon.rows; r++) {
      for (let c = 0; c < dungeon.cols; c++) {
        if (Math.hypot(c - px, r - py) <= 4.0) {
          dungeon.visible[r][c] = true;
          dungeon.seen[r][c] = true;
        }
      }
    }
    dungeon.rooms.forEach((rm) => {
      if (px >= rm.x && px < rm.x + rm.w && py >= rm.y && py < rm.y + rm.h) {
        for (let r = rm.y - 1; r <= rm.y + rm.h; r++) {
          for (let c = rm.x - 1; c <= rm.x + rm.w; c++) {
            if (r >= 0 && r < dungeon.rows && c >= 0 && c < dungeon.cols) {
              dungeon.visible[r][c] = true;
              dungeon.seen[r][c] = true;
            }
          }
        }
      }
    });
  }

  function getMonsterAt(dungeon, x, y) {
    return dungeon.monsters.find((m) => m.x === x && m.y === y) || null;
  }

  function getPeddlerAt(dungeon, x, y) {
    return (dungeon.peddlers || []).find((p) => p.x === x && p.y === y) || null;
  }

  function stepPlayer(dungeon, dx, dy) {
    const nx = dungeon.playerX + dx;
    const ny = dungeon.playerY + dy;
    if (nx < 0 || nx >= dungeon.cols || ny < 0 || ny >= dungeon.rows) {
      return { type: 'blocked' };
    }
    if (dungeon.grid[ny][nx] === '#') {
      return { type: 'blocked' };
    }

    const hitMonster = getMonsterAt(dungeon, nx, ny);
    if (hitMonster) {
      return { type: 'encounter', monsterGroup: hitMonster };
    }

    if (getPeddlerAt(dungeon, nx, ny)) {
      return { type: 'shop', source: 'peddler' };
    }

    if (dungeon.grid[ny][nx] === '$') {
      return { type: 'shop', source: 'stall' };
    }

    dungeon.playerX = nx;
    dungeon.playerY = ny;
    updateVisibility(dungeon);

    let pickup = null;
    const tile = dungeon.grid[ny][nx];
    if (tile === 'C') {
      const chestIdx = dungeon.chests.findIndex((c) => c.x === nx && c.y === ny);
      if (chestIdx !== -1) {
        pickup = { kind: 'chest', reward: dungeon.chests[chestIdx].reward };
        dungeon.chests.splice(chestIdx, 1);
      }
      dungeon.grid[ny][nx] = '.';
    } else if (tile === '~') {
      pickup = { kind: 'spring' };
      dungeon.grid[ny][nx] = '.';
    } else if (tile === '^') {
      return { type: 'pitfall', x: nx, y: ny };
    } else if (tile === 'S') {
      return { type: 'stairs', unlocked: dungeon.bossDefeated };
    }

    // Wandering Peddlers step slowly
    (dungeon.peddlers || []).forEach((pd) => {
      if (Math.random() < 0.4) {
        const pDirs = shuffle([[1, 0], [-1, 0], [0, 1], [0, -1]]);
        for (const [px, py] of pDirs) {
          const tx = pd.x + px;
          const ty = pd.y + py;
          if (
            dungeon.grid[ty] &&
            dungeon.grid[ty][tx] === '.' &&
            !(tx === dungeon.playerX && ty === dungeon.playerY) &&
            !getMonsterAt(dungeon, tx, ty) &&
            !getPeddlerAt(dungeon, tx, ty)
          ) {
            pd.x = tx;
            pd.y = ty;
            break;
          }
        }
      }
    });

    // Nearby wandering monsters
    let ambush = null;
    for (const m of dungeon.monsters) {
      if (m.isBoss) continue;
      const dist = Math.abs(m.x - dungeon.playerX) + Math.abs(m.y - dungeon.playerY);
      if (dist <= 5 && Math.random() < 0.32) {
        const dirs = shuffle([[1, 0], [-1, 0], [0, 1], [0, -1]]);
        dirs.sort((a, b) => {
          const da = Math.abs(m.x + a[0] - dungeon.playerX) + Math.abs(m.y + a[1] - dungeon.playerY);
          const db = Math.abs(m.x + b[0] - dungeon.playerX) + Math.abs(m.y + b[1] - dungeon.playerY);
          return da - db;
        });
        for (const [mx, my] of dirs) {
          const tx = m.x + mx;
          const ty = m.y + my;
          if (tx === dungeon.playerX && ty === dungeon.playerY) {
            ambush = m;
            break;
          }
          if (
            dungeon.grid[ty] &&
            dungeon.grid[ty][tx] === '.' &&
            !getMonsterAt(dungeon, tx, ty) &&
            !getPeddlerAt(dungeon, tx, ty)
          ) {
            m.x = tx;
            m.y = ty;
            break;
          }
        }
      }
      if (ambush) break;
    }

    const bossAltarLocked = Boolean(
      dungeon.bossRoomPos &&
      !dungeon.bossUnlocked &&
      nx === dungeon.bossRoomPos.x &&
      ny === dungeon.bossRoomPos.y
    );

    return { type: 'moved', pickup, encounter: ambush, bossAltarLocked };
  }

  function removeMonster(dungeon, uid) {
    const idx = dungeon.monsters.findIndex((m) => m.uid === uid);
    if (idx !== -1) {
      if (dungeon.monsters[idx].isBoss) {
        dungeon.bossDefeated = true;
      }
      dungeon.monsters.splice(idx, 1);
    }
  }

  function respawnAtGoddess(dungeon) {
    dungeon.playerX = dungeon.startX;
    dungeon.playerY = dungeon.startY;
    updateVisibility(dungeon);
  }

  global.KukuDungeon = {
    createDungeon,
    buildQuestionCards,
    buildMirrorCards,
    buildBlankCard,
    spawnBoss,
    refreshMonsterSealFlags,
    updateVisibility,
    stepPlayer,
    removeMonster,
    respawnAtGoddess
  };
})(window);
