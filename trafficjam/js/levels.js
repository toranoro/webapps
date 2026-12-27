(function () {
  'use strict';

  window.TrafficJam = window.TrafficJam || {};

  const Config = window.TrafficJam.Config;

  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function shuffle(arr, rng) {
    const out = arr.slice();
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      const tmp = out[i];
      out[i] = out[j];
      out[j] = tmp;
    }
    return out;
  }

  function makeVehicle(id, type, color, row, col, direction, extra) {
    const spec = Config.VEHICLE_TYPES[type];
    const v = {
      id: id,
      type: type,
      color: color,
      capacity: spec.capacity,
      groups: spec.groups,
      length: spec.length,
      row: row,
      col: col,
      direction: direction
    };
    if (extra) Object.assign(v, extra);
    return v;
  }

  function getVehicleDims(vehicle) {
    const spec = Config.VEHICLE_TYPES[vehicle.type];
    const len = spec ? spec.length : vehicle.length || 2;
    const isHorizontal = vehicle.direction === 'left' || vehicle.direction === 'right';
    return {
      rowSpan: isHorizontal ? 1 : len,
      colSpan: isHorizontal ? len : 1,
      length: len,
      isHorizontal: isHorizontal
    };
  }

  function getOccupiedCells(vehicle) {
    const dims = getVehicleDims(vehicle);
    const cells = [];
    for (let r = vehicle.row; r < vehicle.row + dims.rowSpan; r++) {
      for (let c = vehicle.col; c < vehicle.col + dims.colSpan; c++) {
        cells.push({ r: r, c: c });
      }
    }
    return cells;
  }

  function buildOccupancyMap(vehicles) {
    const occMap = new Map();
    for (let i = 0; i < vehicles.length; i++) {
      const v = vehicles[i];
      const cells = getOccupiedCells(v);
      for (let j = 0; j < cells.length; j++) {
        occMap.set(cells[j].r + ',' + cells[j].c, v);
      }
    }
    return occMap;
  }

  function getBlockingVehicle(vehicle, allVehicles, gridSize, prebuiltOccMap) {
    const dir = Config.DIRECTIONS[vehicle.direction];
    const dims = getVehicleDims(vehicle);
    const occMap = prebuiltOccMap || buildOccupancyMap(allVehicles);

    let startR = vehicle.row;
    let startC = vehicle.col;
    if (vehicle.direction === 'down') startR = vehicle.row + dims.rowSpan - 1;
    if (vehicle.direction === 'right') startC = vehicle.col + dims.colSpan - 1;

    let r = startR + dir.dr;
    let c = startC + dir.dc;
    while (r >= 0 && r < gridSize.rows && c >= 0 && c < gridSize.cols) {
      const blocker = occMap.get(r + ',' + c);
      if (blocker && blocker.id !== vehicle.id) return blocker;
      r += dir.dr;
      c += dir.dc;
    }
    return null;
  }

  /* Fast Int16Array-based acyclicity check respecting solid cells (pillars/portals) & blocked walls */
  function isLotAcyclicFast(vehicles, rows, cols, testExtra, solidCells, blockedWallSet) {
    const n = vehicles.length + (testExtra ? 1 : 0);
    if (n === 0) return true;

    const grid = new Int16Array(rows * cols);
    grid.fill(-1);

    if (solidCells && solidCells.length > 0) {
      for (let s = 0; s < solidCells.length; s++) {
        const sc = solidCells[s];
        if (sc.r >= 0 && sc.r < rows && sc.c >= 0 && sc.c < cols) {
          grid[sc.r * cols + sc.c] = -2;
        }
      }
    }

    const alive = new Uint8Array(n);
    const vR = new Int8Array(n);
    const vC = new Int8Array(n);
    const vRS = new Int8Array(n);
    const vCS = new Int8Array(n);
    const vDR = new Int8Array(n);
    const vDC = new Int8Array(n);

    for (let i = 0; i < n; i++) {
      const v = i < vehicles.length ? vehicles[i] : testExtra;
      if (blockedWallSet && blockedWallSet.has(v.direction)) return false;

      const spec = Config.VEHICLE_TYPES[v.type];
      const len = spec ? spec.length : v.length || 2;
      const isH = v.direction === 'left' || v.direction === 'right';
      const rs = isH ? 1 : len;
      const cs = isH ? len : 1;
      const d = Config.DIRECTIONS[v.direction];

      alive[i] = 1;
      vR[i] = v.row;
      vC[i] = v.col;
      vRS[i] = rs;
      vCS[i] = cs;
      vDR[i] = d.dr;
      vDC[i] = d.dc;

      for (let rr = v.row; rr < v.row + rs; rr++) {
        const base = rr * cols;
        for (let cc = v.col; cc < v.col + cs; cc++) {
          if (grid[base + cc] !== -1) return false;
          grid[base + cc] = i;
        }
      }
    }

    let remaining = n;
    while (remaining > 0) {
      let removedThisPass = 0;
      for (let i = 0; i < n; i++) {
        if (!alive[i]) continue;
        let sr = vR[i];
        let sc = vC[i];
        const dr = vDR[i];
        const dc = vDC[i];
        if (dr === 1) sr = vR[i] + vRS[i] - 1;
        if (dc === 1) sc = vC[i] + vCS[i] - 1;

        let r = sr + dr;
        let c = sc + dc;
        let blocked = false;
        while (r >= 0 && r < rows && c >= 0 && c < cols) {
          if (grid[r * cols + c] !== -1) {
            blocked = true;
            break;
          }
          r += dr;
          c += dc;
        }
        if (!blocked) {
          alive[i] = 0;
          for (let rr = vR[i]; rr < vR[i] + vRS[i]; rr++) {
            const base = rr * cols;
            for (let cc = vC[i]; cc < vC[i] + vCS[i]; cc++) {
              grid[base + cc] = -1;
            }
          }
          remaining -= 1;
          removedThisPass += 1;
        }
      }
      if (removedThisPass === 0) return false;
    }
    return true;
  }

  function isLotAcyclic(vehicles, gridSize, solidCells, blockedWallSet) {
    return isLotAcyclicFast(vehicles, gridSize.rows, gridSize.cols, null, solidCells, blockedWallSet);
  }

  /* Symmetric, corridor-safe pillar patterns */
  function generatePillars(rows, cols, pattern) {
    if (!pattern) return [];
    const mr = Math.floor(rows / 2);
    const mc = Math.floor(cols / 2);
    const list = [];
    const add = (r, c) => {
      if (r >= 0 && r < rows && c >= 0 && c < cols) {
        if (!list.some((p) => p.r === r && p.c === c)) list.push({ r: r, c: c });
      }
    };

    if (pattern === 'corners') {
      add(0, 0);
      add(0, cols - 1);
      add(rows - 1, 0);
      add(rows - 1, cols - 1);
    } else if (pattern === 'twin') {
      add(mr, Math.floor(cols / 3));
      add(mr, cols - 1 - Math.floor(cols / 3));
    } else if (pattern === 'center2') {
      const r0 = Math.max(2, Math.floor((rows - 2) / 2));
      const c0 = Math.max(2, Math.floor((cols - 2) / 2));
      add(r0, c0);
      add(r0, c0 + 1);
      add(r0 + 1, c0);
      add(r0 + 1, c0 + 1);
    } else if (pattern === 'cross4') {
      const r1 = Math.max(2, Math.floor(rows * 0.28));
      const r2 = Math.min(rows - 3, rows - 1 - r1);
      const c1 = Math.max(2, Math.floor(cols * 0.28));
      const c2 = Math.min(cols - 3, cols - 1 - c1);
      add(r1, c1);
      add(r1, c2);
      add(r2, c1);
      add(r2, c2);
    } else if (pattern === 'diamond') {
      const off = Math.max(2, Math.min(3, Math.floor(Math.min(rows, cols) * 0.22)));
      add(mr - off, mc);
      add(mr + off, mc);
      add(mr, mc - off);
      add(mr, mc + off);
    }
    return list;
  }

  /* Perimeter tunnel placement — queued cars reuse the exact anchor footprint! */
  function placeTunnels(spec, rows, cols, solidCells, occ, placed, blockedWallSet, rng, idCounter) {
    const count = spec.tunnels || 0;
    const tunnels = [];
    if (count <= 0) return tunnels;

    const anchorType = spec.tunnelType || 'taxi';
    const anchorLen = Config.VEHICLE_TYPES[anchorType].length;
    const depth = spec.tunnelDepth || 2;
    const candidates = [];

    if (!blockedWallSet.has('down') && rows >= anchorLen + 3) {
      for (let c = 2; c <= cols - 3; c++) {
        candidates.push({ pr: 0, pc: c, vr: 1, vc: c, dir: 'down' });
      }
    }
    if (!blockedWallSet.has('up') && rows >= anchorLen + 3) {
      for (let c = 2; c <= cols - 3; c++) {
        candidates.push({ pr: rows - 1, pc: c, vr: rows - 1 - anchorLen, vc: c, dir: 'up' });
      }
    }
    if (!blockedWallSet.has('right') && cols >= anchorLen + 3) {
      for (let r = 2; r <= rows - 3; r++) {
        candidates.push({ pr: r, pc: 0, vr: r, vc: 1, dir: 'right' });
      }
    }
    if (!blockedWallSet.has('left') && cols >= anchorLen + 3) {
      for (let r = 2; r <= rows - 3; r++) {
        candidates.push({ pr: r, pc: cols - 1, vr: r, vc: cols - 1 - anchorLen, dir: 'left' });
      }
    }

    const shuffled = shuffle(candidates, rng);
    for (let i = 0; i < shuffled.length && tunnels.length < count; i++) {
      const cand = shuffled[i];
      if (occ[cand.pr * cols + cand.pc]) continue;

      // Spread tunnels nicely apart from one another
      let tooClose = false;
      for (let t = 0; t < tunnels.length; t++) {
        if (Math.abs(tunnels[t].row - cand.pr) + Math.abs(tunnels[t].col - cand.pc) < 4) {
          tooClose = true;
          break;
        }
      }
      if (tooClose) continue;

      const isH = cand.dir === 'left' || cand.dir === 'right';
      const rs = isH ? 1 : anchorLen;
      const cs = isH ? anchorLen : 1;

      let fits = true;
      for (let rr = cand.vr; rr < cand.vr + rs && fits; rr++) {
        for (let cc = cand.vc; cc < cand.vc + cs; cc++) {
          if (rr < 0 || rr >= rows || cc < 0 || cc >= cols || occ[rr * cols + cc]) {
            fits = false;
            break;
          }
        }
      }
      if (!fits) continue;

      const tunnelId = 'T' + (tunnels.length + 1);
      const anchorV = makeVehicle('v' + (idCounter.n++), anchorType, spec.colors[0], cand.vr, cand.vc, cand.dir, {
        tunnelId: tunnelId
      });
      const nextSolid = solidCells.concat([{ r: cand.pr, c: cand.pc }]);
      if (!isLotAcyclicFast(placed, rows, cols, anchorV, nextSolid, blockedWallSet)) continue;

      // Commit portal & anchor
      solidCells.push({ r: cand.pr, c: cand.pc });
      occ[cand.pr * cols + cand.pc] = 1;
      for (let rr = cand.vr; rr < cand.vr + rs; rr++) {
        for (let cc = cand.vc; cc < cand.vc + cs; cc++) {
          occ[rr * cols + cc] = 1;
        }
      }
      placed.push(anchorV);

      const q = [];
      for (let d = 0; d < depth; d++) {
        q.push(makeVehicle('v' + (idCounter.n++), anchorType, spec.colors[0], cand.vr, cand.vc, cand.dir, {
          tunnelId: tunnelId
        }));
      }

      tunnels.push({
        id: tunnelId,
        row: cand.pr,
        col: cand.pc,
        direction: cand.dir,
        queue: q
      });
    }

    return tunnels;
  }

  function hasCellInteraction(cand, occ, rows, cols) {
    const d = Config.DIRECTIONS[cand.dir];
    let sr = cand.r;
    let sc = cand.c;
    if (cand.dir === 'down') sr = cand.r + cand.rs - 1;
    if (cand.dir === 'right') sc = cand.c + cand.cs - 1;
    let r = sr + d.dr;
    let c = sc + d.dc;
    while (r >= 0 && r < rows && c >= 0 && c < cols) {
      if (occ[r * cols + c]) return true;
      r += d.dr;
      c += d.dc;
    }
    // Check directly opposite direction behind candidate as well
    r = cand.r - d.dr;
    c = cand.c - d.dc;
    while (r >= 0 && r < rows && c >= 0 && c < cols) {
      if (occ[r * cols + c]) return true;
      r -= d.dr;
      c -= d.dc;
    }
    return false;
  }

  /* High-density deterministic packing with pillars, blocked walls, tunnels & deep-chain preference */
  function packVehiclesForSpec(spec) {
    const rows = spec.gridSize.rows;
    const cols = spec.gridSize.cols;
    const pillars = generatePillars(rows, cols, spec.pillarPattern);
    const blockedWallSet = new Set(spec.blockedWalls || []);
    const allowedDirs = ['up', 'down', 'left', 'right'].filter((d) => !blockedWallSet.has(d));

    const maxAttempts = 220;
    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      const rng = mulberry32(spec.seed + attempt * 9973);
      const occ = new Uint8Array(rows * cols);
      const solidCells = pillars.slice();
      for (let p = 0; p < pillars.length; p++) {
        occ[pillars[p].r * cols + pillars[p].c] = 1;
      }

      const placed = [];
      const idCounter = { n: 1 };
      const tunnels = placeTunnels(spec, rows, cols, solidCells, occ, placed, blockedWallSet, rng, idCounter);
      if ((spec.tunnels || 0) > 0 && tunnels.length < spec.tunnels) continue;

      let remBuses = spec.buses;
      let remWagons = spec.wagons;
      let remTaxis = spec.taxis;
      // Anchor vehicles replace matching counts from the on-board spec
      for (let t = 0; t < tunnels.length; t++) {
        const at = spec.tunnelType || 'taxi';
        if (at === 'wagon' && remWagons > 0) remWagons -= 1;
        else if (remTaxis > 0) remTaxis -= 1;
      }

      const typeQueue = [];
      for (let i = 0; i < remBuses; i++) typeQueue.push('bus');
      for (let i = 0; i < remWagons; i++) typeQueue.push('wagon');
      for (let i = 0; i < remTaxis; i++) typeQueue.push('taxi');

      const totalOnBoard = placed.length + typeQueue.length;
      const preferDeep = (spec.deepChain || 0) > 0 && attempt < 90;
      let failed = false;

      for (let tIdx = 0; tIdx < typeQueue.length; tIdx++) {
        const type = typeQueue[tIdx];
        const len = Config.VEHICLE_TYPES[type].length;
        const candidates = [];

        for (let d = 0; d < allowedDirs.length; d++) {
          const dir = allowedDirs[d];
          const isH = dir === 'left' || dir === 'right';
          const rs = isH ? 1 : len;
          const cs = isH ? len : 1;
          for (let r = 0; r <= rows - rs; r++) {
            for (let c = 0; c <= cols - cs; c++) {
              let fits = true;
              for (let rr = r; rr < r + rs && fits; rr++) {
                const base = rr * cols;
                for (let cc = c; cc < c + cs; cc++) {
                  if (occ[base + cc]) {
                    fits = false;
                    break;
                  }
                }
              }
              if (fits) candidates.push({ r: r, c: c, dir: dir, rs: rs, cs: cs });
            }
          }
        }

        if (candidates.length === 0) {
          failed = true;
          break;
        }

        const sampleSize = Math.min(candidates.length, type === 'bus' ? 28 : 20);
        let picked = null;
        let fallbackPicked = null;
        let fallbackCand = null;

        for (let k = 0; k < sampleSize; k++) {
          const pickIdx = k + Math.floor(rng() * (candidates.length - k));
          const tmp = candidates[k];
          candidates[k] = candidates[pickIdx];
          candidates[pickIdx] = tmp;

          const cand = candidates[k];
          const testV = makeVehicle('v' + idCounter.n, type, spec.colors[0], cand.r, cand.c, cand.dir);
          if (isLotAcyclicFast(placed, rows, cols, testV, solidCells, blockedWallSet)) {
            if (!preferDeep || placed.length === 0 || hasCellInteraction(cand, occ, rows, cols) || rng() > spec.deepChain) {
              picked = testV;
              for (let rr = cand.r; rr < cand.r + cand.rs; rr++) {
                const base = rr * cols;
                for (let cc = cand.c; cc < cand.c + cand.cs; cc++) {
                  occ[base + cc] = 1;
                }
              }
              break;
            }
            if (!fallbackPicked) {
              fallbackPicked = testV;
              fallbackCand = cand;
            }
          }
        }

        if (!picked && fallbackPicked && fallbackCand) {
          picked = fallbackPicked;
          for (let rr = fallbackCand.r; rr < fallbackCand.r + fallbackCand.rs; rr++) {
            const base = rr * cols;
            for (let cc = fallbackCand.c; cc < fallbackCand.c + fallbackCand.cs; cc++) {
              occ[base + cc] = 1;
            }
          }
        }

        if (!picked) {
          failed = true;
          break;
        }
        idCounter.n += 1;
        placed.push(picked);
      }

      if (!failed && placed.length === totalOnBoard && isLotAcyclicFast(placed, rows, cols, null, solidCells, blockedWallSet)) {
        // Assign clean sequential IDs & balanced colors across BOTH on-board and tunnel-queued vehicles
        const allVehicles = placed.slice();
        for (let t = 0; t < tunnels.length; t++) {
          for (let q = 0; q < tunnels[t].queue.length; q++) {
            allVehicles.push(tunnels[t].queue[q]);
          }
        }

        const colRng = mulberry32(spec.seed + 7919 + attempt * 31);
        const colorBag = shuffle(allVehicles.map((_, i) => spec.colors[i % spec.colors.length]), colRng);
        for (let i = 0; i < allVehicles.length; i++) {
          allVehicles[i].color = colorBag[i];
          allVehicles[i].id = 'v' + (i + 1);
        }

        return {
          vehicles: placed,
          pillars: pillars,
          blockedWalls: spec.blockedWalls ? spec.blockedWalls.slice() : [],
          tunnels: tunnels,
          solidCells: solidCells,
          allVehicles: allVehicles
        };
      }
    }

    throw new Error('Failed to pack level ' + spec.level);
  }

  function resolveBayLocks(spec, totalGroups) {
    if (!spec.bayLocks || spec.bayLocks.length === 0) return [];
    return spec.bayLocks.map((lk) => {
      if (lk.unlockAtGroups === Infinity) {
        return { bayIndex: lk.bayIndex, unlockAtGroups: Infinity, permanent: true };
      }
      const at = lk.unlockAtGroups != null
        ? lk.unlockAtGroups
        : Math.max(2, Math.min(totalGroups - 2, Math.round(totalGroups * (lk.unlockAtRatio || 0.45))));
      return { bayIndex: lk.bayIndex, unlockAtGroups: at, permanent: false };
    });
  }

  function getActiveMaxBays(bayLocks, emittedGroups) {
    let lockedCount = 0;
    for (let i = 0; i < bayLocks.length; i++) {
      if (bayLocks[i].unlockAtGroups > emittedGroups) lockedCount += 1;
    }
    return Math.max(1, Config.MAX_WAITING_SLOTS - lockedCount);
  }

  function pickMatchingBayIdx(bays, color) {
    for (let i = 0; i < bays.length; i++) {
      if (bays[i].color === color && bays[i].rem > 0) return i;
    }
    return -1;
  }

  /* Guaranteed-solvable passenger queue via forward simulation honoring bayLocks & tunnels */
  function buildSolvableQueue(packed, spec, bayLocks) {
    const rng = mulberry32(spec.seed ^ 0x51a7c3);
    let remainingLot = packed.vehicles.slice();
    const simTunnelQueues = new Map();
    for (let t = 0; t < packed.tunnels.length; t++) {
      simTunnelQueues.set(packed.tunnels[t].id, packed.tunnels[t].queue.slice());
    }

    const bays = [];
    const queueColors = [];
    const solutionOrder = [];
    const deep = spec.deepChain || 0;

    while (remainingLot.length > 0 || bays.length > 0) {
      const curMaxBays = getActiveMaxBays(bayLocks, queueColors.length);
      const canDispatch = remainingLot.length > 0 && bays.length < curMaxBays;
      const dispatchProb = deep > 0 ? 0.68 : 0.58;
      const shouldDispatch =
        canDispatch &&
        (bays.length === 0 || (bays.length < curMaxBays - 1 && rng() < dispatchProb) || (bays.length === curMaxBays - 1 && rng() < 0.35));

      if (shouldDispatch) {
        const occ = buildOccupancyMap(remainingLot);
        const free = [];
        for (let i = 0; i < remainingLot.length; i++) {
          if (!getBlockingVehicle(remainingLot[i], remainingLot, spec.gridSize, occ)) {
            free.push(remainingLot[i]);
          }
        }
        if (free.length > 0) {
          let pick;
          if (deep > 0 && free.length > 1 && rng() < deep) {
            // Favor buses/wagons or vehicles whose exit frees deeper lanes
            const weighted = free.slice().sort((a, b) => b.groups - a.groups);
            pick = weighted[Math.floor(rng() * Math.min(weighted.length, 3))];
          } else {
            pick = free[Math.floor(rng() * free.length)];
          }
          remainingLot = remainingLot.filter((v) => v.id !== pick.id);
          bays.push({ color: pick.color, groups: pick.groups, rem: pick.groups });
          solutionOrder.push(pick.id);

          // Spawn next car from tunnel into exact vacated footprint
          if (pick.tunnelId && simTunnelQueues.has(pick.tunnelId)) {
            const tq = simTunnelQueues.get(pick.tunnelId);
            if (tq.length > 0) {
              remainingLot.push(tq.shift());
            }
          }
          continue;
        }
      }

      if (bays.length > 0) {
        let pickIdx = Math.floor(rng() * bays.length);
        if (bays.length >= curMaxBays - 1 || curMaxBays <= 4) {
          const seenColors = new Set();
          let minRem = 999;
          for (let i = 0; i < bays.length; i++) {
            const c = bays[i].color;
            if (seenColors.has(c)) continue;
            seenColors.add(c);
            if (bays[i].rem < minRem) {
              minRem = bays[i].rem;
              pickIdx = i;
            }
          }
        }
        const chosenColor = bays[pickIdx].color;
        const burst = bays[pickIdx].rem >= 2 && rng() < (deep > 0 ? 0.30 : 0.42) ? 2 : 1;
        for (let b = 0; b < burst; b++) {
          const targetIdx = pickMatchingBayIdx(bays, chosenColor);
          if (targetIdx === -1) break;
          queueColors.push(chosenColor);
          bays[targetIdx].rem -= 1;
          if (bays[targetIdx].rem <= 0) {
            bays.splice(targetIdx, 1);
          }
        }
      }
    }

    return { queueColors: queueColors, solutionOrder: solutionOrder };
  }

  /* Post-simulation assignment guaranteeing mathematical solvability for all vehicle gimmicks */
  function applyPostSimGimmicks(packed, solutionOrder, spec) {
    const rng = mulberry32(spec.seed ^ 0x9e3779b9);
    const orderIndex = new Map();
    for (let i = 0; i < solutionOrder.length; i++) {
      orderIndex.set(solutionOrder[i], i);
    }

    const occ0 = buildOccupancyMap(packed.vehicles);
    const nonTunnel = packed.vehicles.filter((v) => !v.tunnelId);

    // 1) Key & Lock pairs (keyV strictly precedes lockV in solutionOrder)
    const keyPairs = spec.keyPairs || 0;
    const usedKeyLock = new Set();
    for (let p = 1; p <= keyPairs; p++) {
      const lockCandidates = nonTunnel
        .filter((v) => !usedKeyLock.has(v.id) && orderIndex.get(v.id) >= 3)
        .sort((a, b) => (b.groups - a.groups) || (orderIndex.get(b.id) - orderIndex.get(a.id)));
      if (lockCandidates.length === 0) break;

      const lockPool = lockCandidates.slice(0, Math.min(lockCandidates.length, 6));
      const lockV = lockPool[Math.floor(rng() * lockPool.length)];
      const lockPos = orderIndex.get(lockV.id);

      const keyCandidates = nonTunnel
        .filter((v) => !usedKeyLock.has(v.id) && v.id !== lockV.id && orderIndex.get(v.id) < lockPos);
      if (keyCandidates.length === 0) break;

      const keyV = keyCandidates[Math.floor(rng() * keyCandidates.length)];
      keyV.keyId = p;
      lockV.lockedBy = p;
      usedKeyLock.add(keyV.id);
      usedKeyLock.add(lockV.id);
    }

    // 2) Ice countdown cars (iceCount <= dispatch position in solutionOrder)
    const iceTarget = spec.iceCount || 0;
    if (iceTarget > 0) {
      const icePool = shuffle(
        nonTunnel.filter((v) => !v.lockedBy && orderIndex.get(v.id) >= 2),
        rng
      );
      for (let i = 0; i < icePool.length && i < iceTarget; i++) {
        const v = icePool[i];
        const pos = orderIndex.get(v.id);
        v.iceCount = Math.max(1, Math.min(pos, 2 + Math.floor(rng() * Math.min(5, pos - 1))));
      }
    }

    // 3) Time-bomb cars (bombFuse = pos + margin, margin >= 2!)
    const bombTarget = spec.bombCount || 0;
    if (bombTarget > 0) {
      const margin = Math.max(2, spec.bombMargin || 3);
      let bombPool = nonTunnel.filter((v) => {
        if (v.iceCount || v.lockedBy) return false;
        const pos = orderIndex.get(v.id);
        return pos >= 2 && pos <= 18;
      });
      if (bombPool.length < bombTarget) {
        bombPool = nonTunnel.filter((v) => !v.iceCount && !v.lockedBy && orderIndex.get(v.id) >= 2);
      }
      bombPool = shuffle(bombPool, rng);
      for (let i = 0; i < bombPool.length && i < bombTarget; i++) {
        const v = bombPool[i];
        const pos = orderIndex.get(v.id);
        v.bombFuse = pos + margin;
      }
    }

    // 4) Mystery vehicles (purely visual until unblocked — never break solvability)
    const mysteryRatio = spec.mysteryRatio || 0;
    if (mysteryRatio > 0) {
      const blockedEligible = shuffle(
        nonTunnel.filter((v) => !v.bombFuse && getBlockingVehicle(v, packed.vehicles, spec.gridSize, occ0) !== null),
        rng
      );
      const targetCount = Math.min(blockedEligible.length, Math.max(1, Math.round(blockedEligible.length * mysteryRatio)));
      for (let i = 0; i < targetCount; i++) {
        blockedEligible[i].mystery = true;
      }
    }
  }

  function expandQueue(levelNum, colorList) {
    return colorList.map((color, idx) => ({
      id: 'L' + levelNum + '_p' + (idx + 1),
      color: color,
      count: Config.GROUP_SIZE,
      side: idx % 2 === 0 ? 'left' : 'right'
    }));
  }

  function getGimmickTagsForSpec(s) {
    const tags = [];
    if (s.pillarPattern) tags.push('pillars');
    if (s.blockedWalls && s.blockedWalls.length > 0) tags.push('walls');
    if ((s.mysteryRatio || 0) > 0) tags.push('mysteryVehicles');
    if (s.bayLocks && s.bayLocks.length > 0) tags.push('lockedBays');
    if (s.mysteryPassengers) tags.push('mysteryPassengers');
    if ((s.iceCount || 0) > 0) tags.push('ice');
    if ((s.tunnels || 0) > 0) tags.push('tunnels');
    if ((s.keyPairs || 0) > 0) tags.push('keyLocks');
    if ((s.bombCount || 0) > 0) tags.push('bombs');
    if (s.colors && s.colors.length >= 7) tags.push('colors8');
    return tags;
  }

  function makeColorSlice(count, offset) {
    const order = Config.COLOR_ORDER;
    const out = [];
    for (let i = 0; i < count; i++) {
      out.push(order[(i + (offset || 0)) % order.length]);
    }
    return out;
  }

  /* Safe density-capped vehicle composition builder */
  function buildFleet(rows, cols, targetFill, busRatio, wagonRatio, hasGimmicks) {
    const usable = rows * cols - (hasGimmicks ? Math.max(4, Math.floor(rows * 0.6)) : 0);
    const maxFill = hasGimmicks ? Math.min(targetFill, 0.60) : Math.min(targetFill, 0.72);
    const budget = Math.max(24, Math.floor(usable * maxFill));

    const maxBuses = Math.floor((budget * busRatio) / 4);
    let buses = Math.max(0, maxBuses);
    let rem = budget - buses * 4;

    let wagons = Math.max(2, Math.floor((rem * wagonRatio) / 3));
    rem -= wagons * 3;

    let taxis = Math.max(6, Math.floor(rem / 2));
    // Re-check cap to guarantee effortless fast packing
    while (buses * 4 + wagons * 3 + taxis * 2 > budget && taxis > 6) {
      taxis -= 1;
    }
    return { taxis: taxis, wagons: wagons, buses: buses };
  }

  /* Chapter 1 (Lv.1-10): exact preserved specs from v0.7.1 */
  const LEVEL_SPECS = [
    {
      level: 1, chapter: 1, title: 'にぎやかパーキング入門',
      gridSize: { rows: 8, cols: 8 }, colors: ['red', 'blue', 'yellow'],
      taxis: 14, wagons: 5, buses: 0, seed: 10101
    },
    {
      level: 2, chapter: 1, title: '朝の通勤ラッシュ',
      gridSize: { rows: 8, cols: 8 }, colors: ['red', 'blue', 'yellow'],
      taxis: 13, wagons: 5, buses: 0, seed: 20203
    },
    {
      level: 3, chapter: 1, title: '大型バス参戦！',
      gridSize: { rows: 9, cols: 9 }, colors: ['red', 'blue', 'yellow', 'lime'],
      taxis: 14, wagons: 6, buses: 2, seed: 30307
    },
    {
      level: 4, chapter: 1, title: '駅前ロータリー渋滞',
      gridSize: { rows: 10, cols: 10 }, colors: ['red', 'blue', 'yellow', 'purple'],
      taxis: 16, wagons: 7, buses: 3, seed: 40409
    },
    {
      level: 5, chapter: 1, title: '5色クロスジャム',
      gridSize: { rows: 10, cols: 10 }, colors: ['red', 'blue', 'yellow', 'purple', 'pink'],
      taxis: 17, wagons: 8, buses: 4, seed: 50513
    },
    {
      level: 6, chapter: 1, title: '満員ターミナル',
      gridSize: { rows: 11, cols: 11 }, colors: ['red', 'blue', 'yellow', 'purple', 'lime'],
      taxis: 20, wagons: 10, buses: 5, seed: 60617
    },
    {
      level: 7, chapter: 1, title: '6色メガパーキング',
      gridSize: { rows: 12, cols: 12 }, colors: ['red', 'yellow', 'blue', 'purple', 'pink', 'lime'],
      taxis: 24, wagons: 12, buses: 6, seed: 70719
    },
    {
      level: 8, chapter: 1, title: '大渋滞パニック',
      gridSize: { rows: 13, cols: 13 }, colors: ['red', 'yellow', 'blue', 'purple', 'pink', 'lime'],
      taxis: 26, wagons: 14, buses: 8, seed: 80821
    },
    {
      level: 9, chapter: 1, title: 'ギガ渋滞ラビリンス',
      gridSize: { rows: 14, cols: 14 }, colors: ['red', 'yellow', 'blue', 'purple', 'pink', 'lime'],
      taxis: 30, wagons: 16, buses: 10, seed: 90923
    },
    {
      level: 10, chapter: 1, isBoss: true, title: '第1章ボス・神渋滞',
      gridSize: { rows: 16, cols: 16 }, colors: ['red', 'yellow', 'blue', 'purple', 'pink', 'lime'],
      taxis: 38, wagons: 20, buses: 14, seed: 101029
    }
  ];

  /* Chapters 2-8 (Lv.11-100): curated escalating gimmick wave with breathers & bosses */
  function buildCampaignSpecs() {
    const ch2Titles = [
      '柱のある交差点', 'ツインピラー駐車場', '片側封鎖の朝', '角柱ガードの罠', '呼吸のストリート',
      '中央ブロック渋滞', '二重壁の迷路', '四隅チェックポイント', 'ダイヤモンド柱陣', '第2章ボス・鉄壁要塞'
    ];
    const ch2Patterns = ['twin', 'twin', 'corners', 'center2', 'twin', 'center2', 'cross4', 'corners', 'diamond', 'cross4'];
    const ch2Walls = [[], [], ['up'], ['left'], [], ['right'], ['up', 'left'], ['down'], ['up'], ['up', 'right']];

    for (let i = 0; i < 10; i++) {
      const lv = 11 + i;
      const isBoss = lv === 20;
      const isBreather = lv === 15;
      const dim = isBoss ? 14 : (isBreather ? 10 : Math.min(13, 9 + Math.floor(i * 0.55)));
      const fleet = buildFleet(dim, dim, isBoss ? 0.58 : (isBreather ? 0.52 : 0.56), isBoss ? 0.30 : 0.22, 0.36, true);
      LEVEL_SPECS.push({
        level: lv, chapter: 2, isBoss: isBoss, title: ch2Titles[i],
        gridSize: { rows: dim, cols: dim },
        colors: makeColorSlice(isBoss ? 6 : (i < 3 ? 4 : (i < 7 ? 5 : 6)), i % 3),
        taxis: fleet.taxis, wagons: fleet.wagons, buses: fleet.buses,
        pillarPattern: ch2Patterns[i],
        blockedWalls: ch2Walls[i],
        deepChain: isBoss ? 0.72 : (0.4 + i * 0.03),
        seed: 200000 + lv * 1031
      });
    }

    const ch3Titles = [
      '謎のカバー車', 'ブラインド出庫', '霧中のタクシー', '見えない行列', 'ちょっと一息ゾーン',
      '正体不明のバス', '影のパーキング', '柱と謎車両', '封鎖霧ロード', '第3章ボス・霧の帝都',
      'ミステリー続行', '深霧ラッシュ', '仮面のロータリー', '二重ブラインド', '第3章終盤・幻影迷宮'
    ];
    for (let i = 0; i < 15; i++) {
      const lv = 21 + i;
      const isBoss = lv === 30 || lv === 35;
      const isBreather = lv === 25 || lv === 31;
      const dim = isBoss ? (lv === 35 ? 14 : 13) : (isBreather ? 10 : Math.min(13, 10 + Math.floor(i / 4)));
      const fleet = buildFleet(dim, dim, isBoss ? 0.58 : (isBreather ? 0.52 : 0.56), 0.24, 0.36, true);
      LEVEL_SPECS.push({
        level: lv, chapter: 3, isBoss: isBoss, title: ch3Titles[i],
        gridSize: { rows: dim, cols: dim },
        colors: makeColorSlice(i < 4 ? 4 : (i < 10 ? 5 : 6), (i + 1) % 3),
        taxis: fleet.taxis, wagons: fleet.wagons, buses: fleet.buses,
        pillarPattern: (i % 3 === 2 || isBoss) ? (lv === 35 ? 'diamond' : 'twin') : null,
        blockedWalls: (i >= 8 && i % 3 === 0) ? ['up'] : [],
        mysteryRatio: Math.min(0.55, 0.26 + i * 0.022),
        deepChain: 0.45,
        seed: 300000 + lv * 1061
      });
    }

    const ch4Titles = [
      'P5工事スタート', '狭い待機レーン', '段階開放パーキング', '4枠サバイバル', '常時4枠チャレンジ',
      '謎のうねり行列', 'シルエット合流', '暗闇の乗客列', '一息ミニ広場', '4枠と謎乗客',
      '二重の目隠し', '工事中ラッシュ', '極狭ターミナル', '視界不良の駅', '第4章ボス・3枠試練'
    ];
    for (let i = 0; i < 15; i++) {
      const lv = 36 + i;
      const isBoss = lv === 50;
      const isBreather = lv === 44;
      const dim = isBoss ? 14 : (isBreather ? 10 : Math.min(13, 10 + Math.floor(i / 5)));
      const fleet = buildFleet(dim, dim, isBoss ? 0.58 : 0.55, isBoss ? 0.26 : 0.20, 0.36, true);
      let bayLocks = [];
      if (lv >= 36 && lv <= 38) bayLocks = [{ bayIndex: 4, unlockAtRatio: 0.45 }];
      else if (lv >= 39 && lv <= 40) bayLocks = [{ bayIndex: 4, unlockAtGroups: Infinity }];
      else if (lv >= 45 && lv <= 47) bayLocks = [{ bayIndex: 4, unlockAtRatio: 0.5 }];
      else if (lv >= 48 && lv <= 49) bayLocks = [{ bayIndex: 4, unlockAtGroups: Infinity }];
      else if (isBoss) bayLocks = [{ bayIndex: 3, unlockAtRatio: 0.25 }, { bayIndex: 4, unlockAtRatio: 0.58 }];

      LEVEL_SPECS.push({
        level: lv, chapter: 4, isBoss: isBoss, title: ch4Titles[i],
        gridSize: { rows: dim, cols: dim },
        colors: makeColorSlice(i < 5 ? 5 : 6, i % 4),
        taxis: fleet.taxis, wagons: fleet.wagons, buses: fleet.buses,
        pillarPattern: isBoss ? 'cross4' : (i % 4 === 1 ? 'corners' : null),
        blockedWalls: isBoss ? ['left'] : [],
        bayLocks: bayLocks,
        mysteryPassengers: lv >= 41,
        mysteryRatio: (lv >= 46 || isBoss) ? 0.30 : 0,
        deepChain: 0.48,
        seed: 400000 + lv * 1091
      });
    }

    const ch5Titles = [
      '真冬の凍結車', 'アイスカウント', '霜降りターミナル', 'カチコチ渋滞', '氷解ブレイク',
      '車庫トンネル開通', '湧き出るタクシー', '地下道ラッシュ', '休憩の地下街', '第5章ボス・双子車庫',
      '氷結とトンネル', '極寒の地下駐車場', 'ダブルフリーズ', '無限車庫パニック', '第5章終盤・氷雪要塞'
    ];
    for (let i = 0; i < 15; i++) {
      const lv = 51 + i;
      const isBoss = lv === 60 || lv === 65;
      const isBreather = lv === 59;
      const dim = isBoss ? 14 : (isBreather ? 10 : Math.min(13, 10 + Math.floor(i / 4)));
      const fleet = buildFleet(dim, dim, isBoss ? 0.56 : 0.53, 0.22, 0.34, true);
      const hasTunnels = lv >= 56;
      const tunnelCount = hasTunnels ? ((lv >= 60 && lv !== 61) ? 2 : 1) : 0;
      LEVEL_SPECS.push({
        level: lv, chapter: 5, isBoss: isBoss, title: ch5Titles[i],
        gridSize: { rows: dim, cols: dim },
        colors: makeColorSlice(i < 4 ? 5 : 6, (i + 2) % 4),
        taxis: fleet.taxis, wagons: fleet.wagons, buses: fleet.buses,
        pillarPattern: isBoss ? 'twin' : (lv >= 62 ? 'corners' : null),
        blockedWalls: isBoss ? ['up'] : [],
        iceCount: lv <= 55 ? (3 + (i % 4)) : (lv >= 61 ? (3 + (i % 3)) : 0),
        tunnels: tunnelCount,
        tunnelDepth: isBoss ? 3 : 2,
        mysteryRatio: lv >= 63 ? 0.28 : 0,
        deepChain: 0.50,
        seed: 500000 + lv * 1117
      });
    }

    const ch6Titles = [
      '黄金の鍵車', 'ダブルロック渋滞', 'オレンジ色参戦！', '7色レインボー駅', '第6章ボス・錠前の城',
      '水色デビュー！', '8色フルパレット', '鍵と謎の交響曲', '極彩色の車庫', '休憩・虹色広場',
      'トリプルキー試練', '8色氷結パニック', '鍵付きバス地獄', '全色4枠チャレンジ', '第6章終盤・虹の要塞'
    ];
    for (let i = 0; i < 15; i++) {
      const lv = 66 + i;
      const isBoss = lv === 70 || lv === 80;
      const isBreather = lv === 75;
      const colorCount = lv <= 67 ? 6 : (lv <= 70 ? 7 : 8);
      const dim = isBoss ? (lv === 80 ? 15 : 14) : (isBreather ? 11 : Math.min(14, 11 + Math.floor(i / 4)));
      const fleet = buildFleet(dim, dim, isBoss ? 0.56 : 0.53, 0.24, 0.34, true);
      LEVEL_SPECS.push({
        level: lv, chapter: 6, isBoss: isBoss, title: ch6Titles[i],
        gridSize: { rows: dim, cols: dim },
        colors: makeColorSlice(colorCount, 0),
        taxis: fleet.taxis, wagons: fleet.wagons, buses: fleet.buses,
        pillarPattern: (lv % 3 === 0 || isBoss) ? (lv === 80 ? 'center2' : 'twin') : null,
        blockedWalls: lv >= 78 ? ['left'] : [],
        keyPairs: lv <= 66 ? 1 : ((lv >= 76 || isBoss) ? 3 : 2),
        iceCount: lv >= 77 ? 3 : 0,
        tunnels: (lv >= 74 && lv !== 75) ? (isBoss ? 2 : 1) : 0,
        tunnelDepth: 2,
        bayLocks: lv === 79 ? [{ bayIndex: 4, unlockAtGroups: Infinity }] : (isBoss ? [{ bayIndex: 4, unlockAtRatio: 0.5 }] : []),
        mysteryRatio: lv >= 73 ? 0.26 : 0,
        deepChain: 0.52,
        seed: 600000 + lv * 1151
      });
    }

    const ch7Titles = [
      '時限爆弾車登場', 'カウントダウン開始', '焦燥のロータリー', '導火線の交差点', '少し落ち着いた駅',
      '爆弾と謎車両', 'ダブルボム警報', '氷と炎の駐車場', 'トンネル爆弾網', '第7章ボス・秒読み砦',
      '鍵付き導火線', '8色タイムリミット', '極限の4枠爆弾', '霧中のトリプルボム', '第7章終盤・爆発寸前'
    ];
    for (let i = 0; i < 15; i++) {
      const lv = 81 + i;
      const isBoss = lv === 90;
      const isBreather = lv === 85;
      const dim = isBoss ? 15 : (isBreather ? 11 : Math.min(15, 12 + Math.floor(i / 4)));
      const fleet = buildFleet(dim, dim, isBoss ? 0.56 : 0.52, 0.24, 0.34, true);
      LEVEL_SPECS.push({
        level: lv, chapter: 7, isBoss: isBoss, title: ch7Titles[i],
        gridSize: { rows: dim, cols: dim },
        colors: makeColorSlice(lv >= 89 ? 8 : 7, 0),
        taxis: fleet.taxis, wagons: fleet.wagons, buses: fleet.buses,
        pillarPattern: (lv % 2 === 0 || isBoss) ? (isBoss ? 'cross4' : 'corners') : null,
        blockedWalls: lv >= 91 ? ['up'] : [],
        bombCount: lv <= 86 ? 1 : (lv >= 94 || isBoss ? 3 : 2),
        bombMargin: lv <= 84 ? 4 : (lv <= 92 ? 3 : 2),
        mysteryRatio: lv >= 86 ? 0.28 : 0,
        mysteryPassengers: lv >= 92,
        iceCount: lv >= 88 ? 3 : 0,
        tunnels: (lv >= 89 && lv !== 92) ? (isBoss ? 2 : 1) : 0,
        tunnelDepth: isBoss ? 3 : 2,
        keyPairs: lv >= 91 ? 2 : 0,
        bayLocks: lv >= 93 ? [{ bayIndex: 4, unlockAtRatio: 0.55 }] : [],
        deepChain: 0.56,
        seed: 700000 + lv * 1193
      });
    }

    /* Chapter 8 (Lv.96-100): Final Boss Gauntlet */
    const ch8Specs = [
      {
        level: 96, chapter: 8, isBoss: false, title: '前哨戦・封鎖迷宮',
        gridSize: { rows: 14, cols: 14 }, colors: makeColorSlice(7, 0),
        pillarPattern: 'diamond', blockedWalls: ['up', 'left'],
        mysteryRatio: 0.32, bayLocks: [{ bayIndex: 4, unlockAtGroups: Infinity }],
        bombCount: 2, bombMargin: 3, deepChain: 0.60, seed: 800096
      },
      {
        level: 97, chapter: 8, isBoss: false, title: '前哨戦・氷結双子車庫',
        gridSize: { rows: 14, cols: 14 }, colors: makeColorSlice(7, 1),
        pillarPattern: 'twin', blockedWalls: ['right'],
        tunnels: 2, tunnelDepth: 2, iceCount: 4, mysteryPassengers: true, keyPairs: 2,
        deepChain: 0.60, seed: 800097
      },
      {
        level: 98, chapter: 8, isBoss: false, title: '準決勝・三鍵爆弾陣',
        gridSize: { rows: 15, cols: 15 }, colors: makeColorSlice(8, 0),
        pillarPattern: 'corners', blockedWalls: ['up'],
        keyPairs: 3, bombCount: 2, bombMargin: 3, mysteryRatio: 0.30,
        deepChain: 0.64, seed: 800098
      },
      {
        level: 99, chapter: 8, isBoss: true, title: '最終前夜・全ギミック総力戦',
        gridSize: { rows: 15, cols: 15 }, colors: makeColorSlice(8, 0),
        pillarPattern: 'cross4', blockedWalls: ['left'],
        tunnels: 2, tunnelDepth: 2, iceCount: 4, keyPairs: 2,
        bombCount: 2, bombMargin: 3, mysteryRatio: 0.28, mysteryPassengers: true,
        bayLocks: [{ bayIndex: 4, unlockAtRatio: 0.50 }], deepChain: 0.66, seed: 800099
      },
      {
        level: 100, chapter: 8, isBoss: true, title: '最終決戦・伝説の大渋滞',
        gridSize: { rows: 16, cols: 16 }, colors: makeColorSlice(8, 0),
        pillarPattern: 'center2', blockedWalls: [],
        tunnels: 2, tunnelDepth: 3, iceCount: 5, keyPairs: 3,
        bombCount: 3, bombMargin: 3, mysteryRatio: 0.30, mysteryPassengers: true,
        bayLocks: [{ bayIndex: 4, unlockAtRatio: 0.50 }], deepChain: 0.70, seed: 800100
      }
    ];

    for (let i = 0; i < ch8Specs.length; i++) {
      const s = ch8Specs[i];
      const fleet = buildFleet(s.gridSize.rows, s.gridSize.cols, s.level === 100 ? 0.58 : 0.55, 0.26, 0.34, true);
      s.taxis = fleet.taxis;
      s.wagons = fleet.wagons;
      s.buses = fleet.buses;
      LEVEL_SPECS.push(s);
    }
  }

  buildCampaignSpecs();

  // On-demand generation + cache so startup stays instant even with 100 levels!
  const LEVEL_CACHE = new Array(LEVEL_SPECS.length).fill(null);

  function buildLevelAt(index) {
    if (LEVEL_CACHE[index]) return LEVEL_CACHE[index];
    const spec = LEVEL_SPECS[index];
    const packed = packVehiclesForSpec(spec);

    let totalGroups = 0;
    for (let i = 0; i < packed.allVehicles.length; i++) totalGroups += packed.allVehicles[i].groups;

    const bayLocks = resolveBayLocks(spec, totalGroups);
    const built = buildSolvableQueue(packed, spec, bayLocks);
    applyPostSimGimmicks(packed, built.solutionOrder, spec);

    const lvl = {
      level: spec.level,
      chapter: spec.chapter || 1,
      isBoss: Boolean(spec.isBoss),
      title: spec.title,
      gridSize: { rows: spec.gridSize.rows, cols: spec.gridSize.cols },
      vehicles: packed.vehicles,
      pillars: packed.pillars,
      blockedWalls: packed.blockedWalls,
      tunnels: packed.tunnels.map((t) => ({
        id: t.id, row: t.row, col: t.col, direction: t.direction,
        queue: t.queue.map((v) => Object.assign({}, v))
      })),
      bayLocks: bayLocks,
      mysteryPassengers: Boolean(spec.mysteryPassengers),
      gimmicks: getGimmickTagsForSpec(spec),
      colorCount: spec.colors.length,
      passengerQueue: expandQueue(spec.level, built.queueColors),
      solutionOrder: built.solutionOrder
    };
    LEVEL_CACHE[index] = lvl;
    return lvl;
  }

  function getLevelMeta(index) {
    const safeIdx = Math.max(0, Math.min(LEVEL_SPECS.length - 1, Number(index) || 0));
    const s = LEVEL_SPECS[safeIdx];
    const tunnelExtra = (s.tunnels || 0) * (s.tunnelDepth || 2);
    const vehicleCount = s.taxis + s.wagons + s.buses + tunnelExtra;
    const extraGroups = tunnelExtra * Config.VEHICLE_TYPES[s.tunnelType || 'taxi'].groups;
    const groupCount = s.taxis * 1 + s.wagons * 2 + s.buses * 4 + extraGroups;
    return {
      level: s.level,
      chapter: s.chapter || 1,
      isBoss: Boolean(s.isBoss),
      title: s.title,
      gridSize: { rows: s.gridSize.rows, cols: s.gridSize.cols },
      colorCount: s.colors.length,
      vehicleCount: vehicleCount,
      groupCount: groupCount,
      peopleCount: groupCount * Config.GROUP_SIZE,
      gimmicks: getGimmickTagsForSpec(s)
    };
  }

  function findTransitiveBlockers(lot, gridSize, occ, targetColors) {
    const colorSet = targetColors instanceof Set ? targetColors : new Set([targetColors]);
    const blockers = new Set();
    const stack = [];
    for (let i = 0; i < lot.length; i++) {
      if (colorSet.has(lot[i].color)) stack.push(lot[i]);
    }
    const seen = new Set(stack.map((v) => v.id));
    while (stack.length > 0) {
      const cur = stack.pop();
      const b = getBlockingVehicle(cur, lot, gridSize, occ);
      if (b && !seen.has(b.id)) {
        seen.add(b.id);
        blockers.add(b.id);
        stack.push(b);
      }
    }
    return blockers;
  }

  /* Full static + deterministic step-by-step solutionOrder replay verification */
  function validateLevel(level) {
    const errors = [];
    const grid = level.gridSize;
    const occupied = new Map();
    const solidSet = new Set();
    const solidCells = [];
    const blockedWallSet = new Set(level.blockedWalls || []);

    const pillars = level.pillars || [];
    for (let p = 0; p < pillars.length; p++) {
      const k = pillars[p].r + ',' + pillars[p].c;
      solidSet.add(k);
      solidCells.push(pillars[p]);
    }

    const tunnels = level.tunnels || [];
    for (let t = 0; t < tunnels.length; t++) {
      const k = tunnels[t].row + ',' + tunnels[t].col;
      if (solidSet.has(k)) errors.push(tunnels[t].id + ': portal collides with solid');
      solidSet.add(k);
      solidCells.push({ r: tunnels[t].row, c: tunnels[t].col });
    }

    const vehicleGroupsByColor = {};
    const passengerGroupsByColor = {};

    for (let i = 0; i < level.vehicles.length; i++) {
      const v = level.vehicles[i];
      if (blockedWallSet.has(v.direction)) errors.push(v.id + ': points at blocked wall ' + v.direction);
      const cells = getOccupiedCells(v);
      for (let j = 0; j < cells.length; j++) {
        const cell = cells[j];
        if (cell.r < 0 || cell.r >= grid.rows || cell.c < 0 || cell.c >= grid.cols) {
          errors.push(v.id + ': OOB (' + cell.r + ',' + cell.c + ')');
        }
        const key = cell.r + ',' + cell.c;
        if (solidSet.has(key)) errors.push(v.id + ': overlaps solid ' + key);
        if (occupied.has(key)) errors.push(v.id + ': overlaps ' + occupied.get(key));
        else occupied.set(key, v.id);
      }
      vehicleGroupsByColor[v.color] = (vehicleGroupsByColor[v.color] || 0) + v.groups;
    }

    for (let t = 0; t < tunnels.length; t++) {
      for (let q = 0; q < tunnels[t].queue.length; q++) {
        const tv = tunnels[t].queue[q];
        vehicleGroupsByColor[tv.color] = (vehicleGroupsByColor[tv.color] || 0) + tv.groups;
      }
    }

    if (!isLotAcyclicFast(level.vehicles, grid.rows, grid.cols, null, solidCells, blockedWallSet)) {
      errors.push('blocking cycle detected');
    }

    for (let i = 0; i < level.passengerQueue.length; i++) {
      const p = level.passengerQueue[i];
      passengerGroupsByColor[p.color] = (passengerGroupsByColor[p.color] || 0) + 1;
    }

    const allColors = new Set(Object.keys(vehicleGroupsByColor).concat(Object.keys(passengerGroupsByColor)));
    allColors.forEach((c) => {
      if ((vehicleGroupsByColor[c] || 0) !== (passengerGroupsByColor[c] || 0)) {
        errors.push('color ' + c + ' mismatch');
      }
    });

    // Full step-by-step replay of solutionOrder honoring ALL gimmicks!
    const simLot = level.vehicles.map((v) => Object.assign({}, v));
    const simTunnels = new Map();
    for (let t = 0; t < tunnels.length; t++) {
      simTunnels.set(tunnels[t].id, tunnels[t].queue.map((v) => Object.assign({}, v)));
    }
    const bays = [];
    const unlockedKeys = new Set();
    const bayLocks = level.bayLocks || [];
    let qIdx = 0;
    let boardedGroups = 0;

    function drainBoarding() {
      let progressed = true;
      while (progressed && qIdx < level.passengerQueue.length) {
        progressed = false;
        const c = level.passengerQueue[qIdx].color;
        const targetIdx = pickMatchingBayIdx(bays, c);
        if (targetIdx !== -1) {
          bays[targetIdx].rem -= 1;
          if (bays[targetIdx].rem === 0) bays.splice(targetIdx, 1);
          qIdx += 1;
          boardedGroups += 1;
          progressed = true;
        }
      }
    }

    const order = level.solutionOrder || [];
    for (let s = 0; s < order.length; s++) {
      drainBoarding();
      const activeMaxBays = getActiveMaxBays(bayLocks, boardedGroups);
      const vid = order[s];
      const idx = simLot.findIndex((v) => v.id === vid);
      if (idx === -1) {
        errors.push('replay step ' + s + ': ' + vid + ' missing');
        break;
      }
      const v = simLot[idx];
      if (getBlockingVehicle(v, simLot, grid)) {
        errors.push('replay step ' + s + ': ' + vid + ' blocked');
        break;
      }
      if (v.iceCount && v.iceCount > 0) {
        errors.push('replay step ' + s + ': ' + vid + ' frozen (' + v.iceCount + ')');
        break;
      }
      if (v.lockedBy && !unlockedKeys.has(v.lockedBy)) {
        errors.push('replay step ' + s + ': ' + vid + ' lockedBy ' + v.lockedBy);
        break;
      }
      if (v.bombFuse != null && v.bombFuse <= 0) {
        errors.push('replay step ' + s + ': ' + vid + ' bomb expired');
        break;
      }
      if (bays.length >= activeMaxBays) {
        errors.push('replay step ' + s + ': bays full (' + bays.length + '/' + activeMaxBays + ')');
        break;
      }

      simLot.splice(idx, 1);
      bays.push({ color: v.color, groups: v.groups, rem: v.groups });
      if (v.keyId) unlockedKeys.add(v.keyId);

      for (let i = 0; i < simLot.length; i++) {
        if (simLot[i].iceCount && simLot[i].iceCount > 0) simLot[i].iceCount -= 1;
        if (simLot[i].bombFuse != null && simLot[i].bombFuse > 0) {
          simLot[i].bombFuse -= 1;
          if (simLot[i].bombFuse <= 0) {
            errors.push('replay step ' + s + ': ' + simLot[i].id + ' bomb exploded');
          }
        }
      }

      if (v.tunnelId && simTunnels.has(v.tunnelId)) {
        const tq = simTunnels.get(v.tunnelId);
        if (tq.length > 0) simLot.push(tq.shift());
      }
      drainBoarding();
    }

    drainBoarding();
    if (errors.length === 0) {
      if (simLot.length !== 0) errors.push('replay end: ' + simLot.length + ' cars left');
      if (bays.length !== 0) errors.push('replay end: ' + bays.length + ' bays left');
      if (qIdx !== level.passengerQueue.length) errors.push('replay end: queue ' + qIdx + '/' + level.passengerQueue.length);
      simTunnels.forEach((q, id) => {
        if (q.length > 0) errors.push('replay end: tunnel ' + id + ' has ' + q.length);
      });
    }

    return {
      level: level.level,
      chapter: level.chapter,
      title: level.title,
      grid: grid.rows + 'x' + grid.cols,
      colors: level.colorCount,
      vehicles: level.vehicles.length,
      groups: level.passengerQueue.length,
      people: level.passengerQueue.length * Config.GROUP_SIZE,
      gimmicks: level.gimmicks,
      valid: errors.length === 0,
      errors: errors
    };
  }

  function validateAllLevels() {
    return LEVEL_SPECS.map((_, idx) => validateLevel(buildLevelAt(idx)));
  }

  window.TrafficJam.Levels = {
    getCount() {
      return LEVEL_SPECS.length;
    },
    getLevelMeta: getLevelMeta,
    getLevel(index) {
      const safeIdx = Math.max(0, Math.min(LEVEL_SPECS.length - 1, Number(index) || 0));
      return buildLevelAt(safeIdx);
    },
    getVehicleDims: getVehicleDims,
    getOccupiedCells: getOccupiedCells,
    getBlockingVehicle: getBlockingVehicle,
    buildOccupancyMap: buildOccupancyMap,
    findTransitiveBlockers: findTransitiveBlockers,
    isLotAcyclic: isLotAcyclic,
    validateLevel: validateLevel,
    validateAllLevels: validateAllLevels
  };
})();
