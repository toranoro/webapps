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

  function makeVehicle(id, type, color, row, col, direction) {
    const spec = Config.VEHICLE_TYPES[type];
    return {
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

  /* Fast Int16Array-based acyclicity check (handles 16x16 / 72+ vehicles in <0.5ms!) */
  function isLotAcyclicFast(vehicles, rows, cols, testExtra) {
    const n = vehicles.length + (testExtra ? 1 : 0);
    if (n === 0) return true;
    const grid = new Int16Array(rows * cols);
    grid.fill(-1);

    const alive = new Uint8Array(n);
    const vR = new Int8Array(n);
    const vC = new Int8Array(n);
    const vRS = new Int8Array(n);
    const vCS = new Int8Array(n);
    const vDR = new Int8Array(n);
    const vDC = new Int8Array(n);

    for (let i = 0; i < n; i++) {
      const v = i < vehicles.length ? vehicles[i] : testExtra;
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

  function isLotAcyclic(vehicles, gridSize) {
    return isLotAcyclicFast(vehicles, gridSize.rows, gridSize.cols, null);
  }

  /* High-density deterministic vehicle placement using fast flat occupancy grid */
  function packVehiclesForSpec(spec) {
    const rows = spec.gridSize.rows;
    const cols = spec.gridSize.cols;
    const typeQueue = [];
    for (let i = 0; i < spec.buses; i++) typeQueue.push('bus');
    for (let i = 0; i < spec.wagons; i++) typeQueue.push('wagon');
    for (let i = 0; i < spec.taxis; i++) typeQueue.push('taxi');

    const totalTarget = typeQueue.length;
    const dirList = ['up', 'down', 'left', 'right'];

    for (let attempt = 0; attempt < 180; attempt++) {
      const rng = mulberry32(spec.seed + attempt * 9973);
      const occ = new Uint8Array(rows * cols);
      const placed = [];

      for (let tIdx = 0; tIdx < typeQueue.length; tIdx++) {
        const type = typeQueue[tIdx];
        const len = Config.VEHICLE_TYPES[type].length;
        const candidates = [];

        for (let d = 0; d < 4; d++) {
          const dir = dirList[d];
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

        if (candidates.length === 0) break;

        // Shuffle only a sample when candidate list is large (keeps 16x16 instant!)
        const sampleSize = Math.min(candidates.length, type === 'bus' ? 24 : 18);
        let picked = null;
        for (let k = 0; k < sampleSize; k++) {
          const pickIdx = k + Math.floor(rng() * (candidates.length - k));
          const tmp = candidates[k];
          candidates[k] = candidates[pickIdx];
          candidates[pickIdx] = tmp;

          const cand = candidates[k];
          const testV = makeVehicle('v' + (tIdx + 1), type, spec.colors[0], cand.r, cand.c, cand.dir);
          if (isLotAcyclicFast(placed, rows, cols, testV)) {
            picked = testV;
            for (let rr = cand.r; rr < cand.r + cand.rs; rr++) {
              const base = rr * cols;
              for (let cc = cand.c; cc < cand.c + cand.cs; cc++) {
                occ[base + cc] = 1;
              }
            }
            break;
          }
        }

        if (!picked) break;
        placed.push(picked);
      }

      if (placed.length === totalTarget && isLotAcyclicFast(placed, rows, cols, null)) {
        const colRng = mulberry32(spec.seed + 7919 + attempt * 31);
        const colorBag = shuffle(placed.map((_, i) => spec.colors[i % spec.colors.length]), colRng);
        for (let i = 0; i < placed.length; i++) {
          placed[i].color = colorBag[i];
          placed[i].id = 'v' + (i + 1);
        }
        return placed;
      }
    }

    throw new Error('Failed to pack level ' + spec.level);
  }

  /* Guaranteed-solvable passenger queue via forward 5-bay simulation */
  function buildSolvableQueue(vehicles, gridSize, seed) {
    const rng = mulberry32(seed ^ 0x51a7c3);
    const maxBays = Config.MAX_WAITING_SLOTS;
    let remainingLot = vehicles.slice();
    const bays = [];
    const queueColors = [];
    const solutionOrder = [];

    while (remainingLot.length > 0 || bays.length > 0) {
      const canDispatch = remainingLot.length > 0 && bays.length < maxBays;
      const shouldDispatch =
        canDispatch &&
        (bays.length === 0 || (bays.length < maxBays - 1 && rng() < 0.58) || (bays.length === maxBays - 1 && rng() < 0.35));

      if (shouldDispatch) {
        const occ = buildOccupancyMap(remainingLot);
        const free = [];
        for (let i = 0; i < remainingLot.length; i++) {
          if (!getBlockingVehicle(remainingLot[i], remainingLot, gridSize, occ)) {
            free.push(remainingLot[i]);
          }
        }
        if (free.length > 0) {
          const pick = free[Math.floor(rng() * free.length)];
          remainingLot = remainingLot.filter((v) => v.id !== pick.id);
          bays.push({ color: pick.color, rem: pick.groups });
          solutionOrder.push(pick.id);
          continue;
        }
      }

      if (bays.length > 0) {
        let pickIdx = Math.floor(rng() * bays.length);
        if (bays.length >= maxBays - 1) {
          let minRem = 999;
          for (let i = 0; i < bays.length; i++) {
            if (bays[i].rem < minRem) {
              minRem = bays[i].rem;
              pickIdx = i;
            }
          }
        }
        const chosen = bays[pickIdx];
        const burst = chosen.rem >= 2 && rng() < 0.42 ? 2 : 1;
        for (let b = 0; b < burst && chosen.rem > 0; b++) {
          queueColors.push(chosen.color);
          chosen.rem -= 1;
        }
        if (chosen.rem <= 0) {
          bays.splice(pickIdx, 1);
        }
      }
    }

    return { queueColors: queueColors, solutionOrder: solutionOrder };
  }

  function expandQueue(levelNum, colorList) {
    return colorList.map((color, idx) => ({
      id: 'L' + levelNum + '_p' + (idx + 1),
      color: color,
      count: Config.GROUP_SIZE,
      side: idx % 2 === 0 ? 'left' : 'right'
    }));
  }

  const LEVEL_SPECS = [
    {
      level: 1, title: 'にぎやかパーキング入門', subtitle: '8×8・3色・19台',
      gridSize: { rows: 8, cols: 8 }, colors: ['red', 'blue', 'yellow'],
      taxis: 14, wagons: 5, buses: 0, seed: 10101
    },
    {
      level: 2, title: '朝の通勤ラッシュ', subtitle: '8×8・3色・18台',
      gridSize: { rows: 8, cols: 8 }, colors: ['red', 'blue', 'yellow'],
      taxis: 13, wagons: 5, buses: 0, seed: 20203
    },
    {
      level: 3, title: '大型バス参戦！', subtitle: '9×9・4色・22台',
      gridSize: { rows: 9, cols: 9 }, colors: ['red', 'blue', 'yellow', 'lime'],
      taxis: 14, wagons: 6, buses: 2, seed: 30307
    },
    {
      level: 4, title: '駅前ロータリー渋滞', subtitle: '10×10・4色・26台',
      gridSize: { rows: 10, cols: 10 }, colors: ['red', 'blue', 'yellow', 'purple'],
      taxis: 16, wagons: 7, buses: 3, seed: 40409
    },
    {
      level: 5, title: '5色クロスジャム', subtitle: '10×10・5色・29台',
      gridSize: { rows: 10, cols: 10 }, colors: ['red', 'blue', 'yellow', 'purple', 'pink'],
      taxis: 17, wagons: 8, buses: 4, seed: 50513
    },
    {
      level: 6, title: '満員ターミナル', subtitle: '11×11・5色・35台',
      gridSize: { rows: 11, cols: 11 }, colors: ['red', 'blue', 'yellow', 'purple', 'lime'],
      taxis: 20, wagons: 10, buses: 5, seed: 60617
    },
    {
      level: 7, title: '6色メガパーキング', subtitle: '12×12・6色・42台',
      gridSize: { rows: 12, cols: 12 }, colors: ['red', 'yellow', 'blue', 'purple', 'pink', 'lime'],
      taxis: 24, wagons: 12, buses: 6, seed: 70719
    },
    {
      level: 8, title: '大渋滞パニック', subtitle: '13×13・6色・48台',
      gridSize: { rows: 13, cols: 13 }, colors: ['red', 'yellow', 'blue', 'purple', 'pink', 'lime'],
      taxis: 26, wagons: 14, buses: 8, seed: 80821
    },
    {
      level: 9, title: 'ギガ渋滞ラビリンス', subtitle: '14×14・6色・56台',
      gridSize: { rows: 14, cols: 14 }, colors: ['red', 'yellow', 'blue', 'purple', 'pink', 'lime'],
      taxis: 30, wagons: 16, buses: 10, seed: 90923
    },
    {
      level: 10, title: '難易度MAX・神渋滞', subtitle: '16×16・6色・72台',
      gridSize: { rows: 16, cols: 16 }, colors: ['red', 'yellow', 'blue', 'purple', 'pink', 'lime'],
      taxis: 38, wagons: 20, buses: 14, seed: 101029
    }
  ];

  // On-demand generation + cache so startup stays instant even with 16x16 / 72 cars!
  const LEVEL_CACHE = new Array(LEVEL_SPECS.length).fill(null);

  function buildLevelAt(index) {
    if (LEVEL_CACHE[index]) return LEVEL_CACHE[index];
    const spec = LEVEL_SPECS[index];
    const vehicles = packVehiclesForSpec(spec);
    const built = buildSolvableQueue(vehicles, spec.gridSize, spec.seed);
    const lvl = {
      level: spec.level,
      title: spec.title,
      subtitle: spec.subtitle,
      gridSize: { rows: spec.gridSize.rows, cols: spec.gridSize.cols },
      vehicles: vehicles,
      passengerQueue: expandQueue(spec.level, built.queueColors),
      solutionOrder: built.solutionOrder
    };
    LEVEL_CACHE[index] = lvl;
    return lvl;
  }

  function getLevelMeta(index) {
    const safeIdx = Math.max(0, Math.min(LEVEL_SPECS.length - 1, Number(index) || 0));
    const s = LEVEL_SPECS[safeIdx];
    const vehicleCount = s.taxis + s.wagons + s.buses;
    const groupCount = s.taxis * 1 + s.wagons * 2 + s.buses * 4;
    return {
      level: s.level,
      title: s.title,
      subtitle: s.subtitle,
      gridSize: { rows: s.gridSize.rows, cols: s.gridSize.cols },
      vehicleCount: vehicleCount,
      groupCount: groupCount,
      peopleCount: groupCount * Config.GROUP_SIZE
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

  function validateLevel(level) {
    const errors = [];
    const grid = level.gridSize;
    const occupied = new Map();
    const vehicleGroupsByColor = {};
    const passengerGroupsByColor = {};

    for (let i = 0; i < level.vehicles.length; i++) {
      const v = level.vehicles[i];
      const cells = getOccupiedCells(v);
      for (let j = 0; j < cells.length; j++) {
        const cell = cells[j];
        if (cell.r < 0 || cell.r >= grid.rows || cell.c < 0 || cell.c >= grid.cols) {
          errors.push(v.id + ': OOB (' + cell.r + ',' + cell.c + ')');
        }
        const key = cell.r + ',' + cell.c;
        if (occupied.has(key)) errors.push(v.id + ': overlaps ' + occupied.get(key));
        else occupied.set(key, v.id);
      }
      vehicleGroupsByColor[v.color] = (vehicleGroupsByColor[v.color] || 0) + v.groups;
    }

    if (!isLotAcyclicFast(level.vehicles, grid.rows, grid.cols, null)) {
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

    return {
      level: level.level,
      title: level.title,
      grid: grid.rows + 'x' + grid.cols,
      vehicles: level.vehicles.length,
      groups: level.passengerQueue.length,
      people: level.passengerQueue.length * Config.GROUP_SIZE,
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
