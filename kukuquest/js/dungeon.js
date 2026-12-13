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

  function createDungeon(dan) {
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

    // Always Random-Only with no-repeat shuffle bag!
    let bag = shuffle([1, 2, 3, 4, 5, 6, 7, 8]);
    let lastPicked = null;
    const nextB = (excludeSet = null) => {
      if (bag.length === 0) {
        bag = shuffle([1, 2, 3, 4, 5, 6, 7, 8]);
        if (lastPicked !== null && bag[0] === lastPicked && bag.length > 1) {
          const swapIdx = randInt(1, bag.length - 1);
          [bag[0], bag[swapIdx]] = [bag[swapIdx], bag[0]];
        }
      }
      if (excludeSet) {
        const idx = bag.findIndex((x) => !excludeSet.has(x));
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
            monsterDefs.push({ cards });
          }
        } else if (dan === 1) {
          const b1 = nextB(usedInGroup); usedInGroup.add(b1);
          const cards = [{ dan, b: b1 }];
          if (Math.random() < 0.3) {
            const b2 = nextB(usedInGroup); usedInGroup.add(b2);
            cards.push({ dan, b: b2 });
          }
          monsterDefs = [{ cards }];
        } else if (dan <= 4) {
          const gCount = Math.random() < 0.45 ? 2 : 1;
          monsterDefs = [];
          for (let g = 0; g < gCount; g++) {
            const b1 = nextB(usedInGroup); usedInGroup.add(b1);
            const cards = [{ dan, b: b1 }];
            if (Math.random() < 0.45) {
              const b2 = nextB(usedInGroup); usedInGroup.add(b2);
              cards.push({ dan, b: b2 });
            }
            monsterDefs.push({ cards });
          }
        } else {
          const gCount = randInt(1, 3);
          monsterDefs = [];
          for (let g = 0; g < gCount; g++) {
            const b1 = nextB(usedInGroup); usedInGroup.add(b1);
            const cards = [{ dan, b: b1 }];
            if (Math.random() < 0.6) {
              const b2 = nextB(usedInGroup); usedInGroup.add(b2);
              cards.push({ dan, b: b2 });
            }
            monsterDefs.push({ cards });
          }
        }

        monsters.push({
          uid: `m_${monsters.length}`,
          x: pos.x,
          y: pos.y,
          dan: dan === 10 ? monsterDefs[0].cards[0].dan : dan,
          monsterDefs,
          subIndices: monsterDefs.map((gm) => gm.cards[0].b),
          totalCards: monsterDefs.reduce((acc, gm) => acc + gm.cards.length, 0),
          isBoss: false
        });
      }
    });

    // Place Floor Boss at Boss Room center
    if (dan === 10) {
      monsters.push({
        uid: 'boss',
        x: bossRoom.cx,
        y: bossRoom.cy,
        dan: 10,
        monsterDefs: [{ cards: [{ dan: 7, b: 8 }, { dan: 8, b: 6 }, { dan: 9, b: 7 }, { dan: 6, b: 9 }] }],
        subIndices: [9],
        totalCards: 4,
        isBoss: true,
        isTempleBoss: true
      });
    } else {
      const bossCards = dan >= 5 ? [{ dan, b: 9 }, { dan, b: randInt(6, 8) }] : [{ dan, b: 9 }];
      monsters.push({
        uid: 'boss',
        x: bossRoom.cx,
        y: bossRoom.cy,
        dan,
        monsterDefs: [{ cards: bossCards }],
        subIndices: [9],
        totalCards: bossCards.length,
        isBoss: true,
        isTempleBoss: false
      });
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
      bossDefeated: false,
      monsters,
      peddlers,
      chests
    };

    updateVisibility(dungeon);
    return dungeon;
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

    return { type: 'moved', pickup, encounter: ambush };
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
    updateVisibility,
    stepPlayer,
    removeMonster,
    respawnAtGoddess
  };
})(window);
