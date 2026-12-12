/* KUKU QUEST - NetHack-style Procedural Dungeon Generator & Turn Engine */
(function (global) {
  'use strict';

  const COLS = 17;
  const ROWS = 13;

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
    while (x !== x2) {
      grid[y][x] = '.';
      x += x < x2 ? 1 : -1;
    }
    while (y !== y2) {
      grid[y][x] = '.';
      y += y < y2 ? 1 : -1;
    }
    grid[y][x] = '.';
  }

  function createDungeon(dan, orderMode = 'order') {
    const grid = Array.from({ length: ROWS }, () => Array(COLS).fill('#'));
    const seen = Array.from({ length: ROWS }, () => Array(COLS).fill(false));
    const visible = Array.from({ length: ROWS }, () => Array(COLS).fill(false));

    // 4 quadrant rooms
    const r0 = carveRoom(grid, randInt(1, 2), randInt(1, 2), randInt(4, 5), randInt(3, 4));
    const r1 = carveRoom(grid, randInt(9, 10), randInt(1, 2), randInt(4, 5), randInt(3, 4));
    const r2 = carveRoom(grid, randInt(1, 2), randInt(7, 8), randInt(4, 5), randInt(3, 4));
    const r3 = carveRoom(grid, randInt(9, 10), randInt(7, 8), randInt(5, 6), randInt(3, 4));

    carveCorridor(grid, r0.cx, r0.cy, r1.cx, r1.cy);
    carveCorridor(grid, r0.cx, r0.cy, r2.cx, r2.cy);
    carveCorridor(grid, r1.cx, r1.cy, r3.cx, r3.cy);
    carveCorridor(grid, r2.cx, r2.cy, r3.cx, r3.cy);

    const startX = r0.cx;
    const startY = r0.cy;

    // Stairs in Room 3 corner
    const stairsX = r3.x + r3.w - 1;
    const stairsY = r3.y + r3.h - 1;
    grid[stairsY][stairsX] = 'S';

    // Healing spring in Room 1 or 2
    const springRoom = Math.random() < 0.5 ? r1 : r2;
    const springX = springRoom.x;
    const springY = springRoom.y;
    grid[springY][springX] = '~';

    // Treasure chests in other spots
    const chests = [];
    const chestSpot1 = { x: r1.x + r1.w - 1, y: r1.y };
    const chestSpot2 = { x: r2.x, y: r2.y + r2.h - 1 };
    [chestSpot1, chestSpot2].forEach((spot, idx) => {
      if (grid[spot.y][spot.x] === '.') {
        grid[spot.y][spot.x] = 'C';
        chests.push({
          x: spot.x,
          y: spot.y,
          reward: idx === 0 ? 'herb' : 'mp'
        });
      }
    });

    // Build monster groups covering 1..8 across Rooms 1, 2, 3
    let nums = [1, 2, 3, 4, 5, 6, 7, 8];
    if (orderMode === 'shuffle') {
      nums = shuffle(nums);
    }

    // Group sizes grow deeper in the dungeon & higher dan
    let groups = [];
    if (dan === 1) {
      // 1-2 per group on floor 1? Actually 1 each in early rooms, 2 in deeper room so 6 encounters
      groups = nums.slice(0, 4).map((n) => [n]);
      groups.push([nums[4], nums[5]]);
      groups.push([nums[6], nums[7]]);
    } else if (dan <= 4) {
      groups = [
        [nums[0]],
        [nums[1], nums[2]],
        [nums[3], nums[4]],
        [nums[5], nums[6]],
        [nums[7]]
      ];
    } else {
      // Deep floors: 2-3 monsters per battle!
      groups = [
        [nums[0], nums[1]],
        [nums[2], nums[3], nums[4]],
        [nums[5], nums[6], nums[7]]
      ];
    }

    // Collect valid floor spawn points in Rooms 1, 2, 3 (avoiding start, stairs, chests, spring)
    const occupied = new Set([
      `${startX},${startY}`,
      `${stairsX},${stairsY}`,
      `${springX},${springY}`,
      ...chests.map((c) => `${c.x},${c.y}`)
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

    const spawnRooms = [r1, r2, r3];
    const monsters = [];
    groups.forEach((subIndices, idx) => {
      const room = spawnRooms[idx % spawnRooms.length];
      const pos = pickTileInRoom(room) || pickTileInRoom(r3) || pickTileInRoom(r1);
      if (pos) {
        monsters.push({
          uid: `m_${idx}`,
          x: pos.x,
          y: pos.y,
          dan,
          subIndices,
          isBoss: false
        });
      }
    });

    // Place Floor Boss (×9) guarding Room 3 near stairs
    const bossPos = { x: r3.cx, y: r3.cy };
    occupied.add(`${bossPos.x},${bossPos.y}`);
    monsters.push({
      uid: 'boss',
      x: bossPos.x,
      y: bossPos.y,
      dan,
      subIndices: [9],
      isBoss: true
    });

    const dungeon = {
      dan,
      cols: COLS,
      rows: ROWS,
      grid,
      seen,
      visible,
      rooms: [r0, r1, r2, r3],
      startX,
      startY,
      playerX: startX,
      playerY: startY,
      stairsX,
      stairsY,
      bossDefeated: false,
      monsters,
      chests,
      springUsed: false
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
        if (Math.hypot(c - px, r - py) <= 3.6) {
          dungeon.visible[r][c] = true;
          dungeon.seen[r][c] = true;
        }
      }
    }
    // Reveal entire room if player is inside it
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
    } else if (tile === '~' && !dungeon.springUsed) {
      dungeon.springUsed = true;
      pickup = { kind: 'spring' };
      dungeon.grid[ny][nx] = '.';
    } else if (tile === 'S') {
      return { type: 'stairs', unlocked: dungeon.bossDefeated };
    }

    // Wandering monsters (skip boss so boss stays near throne/stairs)
    let ambush = null;
    for (const m of dungeon.monsters) {
      if (m.isBoss) continue;
      const dist = Math.abs(m.x - dungeon.playerX) + Math.abs(m.y - dungeon.playerY);
      if (dist <= 4 && Math.random() < 0.35) {
        const dirs = shuffle([[1, 0], [-1, 0], [0, 1], [0, -1]]);
        // Prefer stepping closer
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
            !getMonsterAt(dungeon, tx, ty)
          ) {
            m.x = tx;
            m.y = ty;
            break;
          }
        }
      }
      if (ambush) break;
    }

    return {
      type: 'moved',
      pickup,
      encounter: ambush
    };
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
