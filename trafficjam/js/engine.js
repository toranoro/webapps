(function () {
  'use strict';

  window.TrafficJam = window.TrafficJam || {};

  const Config = window.TrafficJam.Config;
  const Levels = window.TrafficJam.Levels;

  // 16 tightly packed concentric rotary positions (22.5° apart)
  const SLOT_NAMES = [
    'head',
    'L1', 'L2', 'L3', 'L4', 'L5', 'L6', 'L7',
    'top',
    'R7', 'R6', 'R5', 'R4', 'R3', 'R2', 'R1'
  ];

  const SLOT_ANGLES = {
    head: 90,     // 6:00 (boarding gate - vertical)
    L1:   112.5,
    L2:   135,
    L3:   157.5,
    L4:   180,    // 9:00 (perfectly horizontal!)
    L5:   202.5,
    L6:   225,    // Left side door (facing left sine-curve queue!)
    L7:   247.5,
    top:  270,    // 12:00 (vertical)
    R7:   292.5,
    R6:   315,    // Right side door (facing right sine-curve queue!)
    R5:   337.5,
    R4:   0,      // 3:00 (perfectly horizontal!)
    R3:   22.5,
    R2:   45,
    R1:   67.5
  };

  function makeEmptyRing() {
    const r = {};
    for (let i = 0; i < SLOT_NAMES.length; i++) r[SLOT_NAMES[i]] = null;
    return r;
  }

  function hasLeftSupply(ring, leftLen) {
    return Boolean(
      ring.L1 || ring.L2 || ring.L3 || ring.L4 || ring.L5 || ring.L6 || ring.L7 || ring.top || leftLen > 0
    );
  }

  function hasRightSupply(ring, rightLen) {
    return Boolean(
      ring.R1 || ring.R2 || ring.R3 || ring.R4 || ring.R5 || ring.R6 || ring.R7 || ring.top || rightLen > 0
    );
  }

  function chooseShiftSide(ring, leftLen, rightLen, preferredSide) {
    const l = hasLeftSupply(ring, leftLen);
    const r = hasRightSupply(ring, rightLen);
    if (!l && !r) return null;
    if (preferredSide === 'left') return l ? 'left' : 'right';
    return r ? 'right' : 'left';
  }

  /* Pure single-step shift using true non-crossing side doors (L6=225° / R6=315°)!
     While leftQueue has squads, L1..L6 slide down & leftQueue[0] enters directly at L6.
     Once leftQueue runs empty, L7 & top drain cleanly through L6 -> head. */
  function applyStepShift(ring, leftQ, rightQ, side) {
    const arcMoves = [];
    let incomingGroup = null;

    if (side === 'left') {
      if (ring.L1) arcMoves.push({ group: ring.L1, fromAngle: 112.5, toAngle: 90 });
      if (ring.L2) arcMoves.push({ group: ring.L2, fromAngle: 135,   toAngle: 112.5 });
      if (ring.L3) arcMoves.push({ group: ring.L3, fromAngle: 157.5, toAngle: 135 });
      if (ring.L4) arcMoves.push({ group: ring.L4, fromAngle: 180,   toAngle: 157.5 });
      if (ring.L5) arcMoves.push({ group: ring.L5, fromAngle: 202.5, toAngle: 180 });
      if (ring.L6) arcMoves.push({ group: ring.L6, fromAngle: 225,   toAngle: 202.5 });

      ring.head = ring.L1;
      ring.L1 = ring.L2;
      ring.L2 = ring.L3;
      ring.L3 = ring.L4;
      ring.L4 = ring.L5;
      ring.L5 = ring.L6;

      if (leftQ.length > 0) {
        incomingGroup = leftQ.shift();
        ring.L6 = incomingGroup;
      } else {
        if (ring.L7)  arcMoves.push({ group: ring.L7,  fromAngle: 247.5, toAngle: 225 });
        if (ring.top) arcMoves.push({ group: ring.top, fromAngle: 270,   toAngle: 247.5 });
        ring.L6 = ring.L7;
        ring.L7 = ring.top;
        ring.top = null;
      }
    } else {
      if (ring.R1) arcMoves.push({ group: ring.R1, fromAngle: 67.5,  toAngle: 90 });
      if (ring.R2) arcMoves.push({ group: ring.R2, fromAngle: 45,    toAngle: 67.5 });
      if (ring.R3) arcMoves.push({ group: ring.R3, fromAngle: 22.5,  toAngle: 45 });
      if (ring.R4) arcMoves.push({ group: ring.R4, fromAngle: 0,     toAngle: 22.5 });
      if (ring.R5) arcMoves.push({ group: ring.R5, fromAngle: 337.5, toAngle: 360 });
      if (ring.R6) arcMoves.push({ group: ring.R6, fromAngle: 315,   toAngle: 337.5 });

      ring.head = ring.R1;
      ring.R1 = ring.R2;
      ring.R2 = ring.R3;
      ring.R3 = ring.R4;
      ring.R4 = ring.R5;
      ring.R5 = ring.R6;

      if (rightQ.length > 0) {
        incomingGroup = rightQ.shift();
        ring.R6 = incomingGroup;
      } else {
        if (ring.R7)  arcMoves.push({ group: ring.R7,  fromAngle: 292.5, toAngle: 315 });
        if (ring.top) arcMoves.push({ group: ring.top, fromAngle: 270,   toAngle: 292.5 });
        ring.R6 = ring.R7;
        ring.R7 = ring.top;
        ring.top = null;
      }
    }

    return { arcMoves: arcMoves, incomingGroup: incomingGroup };
  }

  /* Dry-run maps lvl.passengerQueue[0..N-1] onto exact initial 16-slot ring + left/right queues
     so HEAD receives colors in the 100% guaranteed solvable order! */
  function buildExactRotarySetup(rawQ) {
    const total = rawQ.length;
    const initRing = makeEmptyRing();
    const initLeft = [];
    const initRight = [];

    let tok = 0;
    const nextTok = () => 'T' + (tok++);
    const initOrder = [
      'head', 'L1', 'R1', 'L2', 'R2', 'L3', 'R3', 'L4', 'R4',
      'L5', 'R5', 'L6', 'R6', 'L7', 'R7', 'top'
    ];
    for (let i = 0; i < initOrder.length && tok < total; i++) {
      initRing[initOrder[i]] = nextTok();
    }
    let idx = 0;
    while (tok < total) {
      if (idx % 2 === 0) initLeft.push(nextTok());
      else initRight.push(nextTok());
      idx += 1;
    }

    const simRing = Object.assign({}, initRing);
    const simLeft = initLeft.slice();
    const simRight = initRight.slice();
    let simSide = 'left';
    const arrivalTokens = [];

    let safety = total * 4 + 32;
    while (arrivalTokens.length < total && safety-- > 0) {
      if (simRing.head) {
        arrivalTokens.push(simRing.head);
        simRing.head = null;
      }
      let innerSafety = 20;
      while (!simRing.head && innerSafety-- > 0) {
        const s = chooseShiftSide(simRing, simLeft.length, simRight.length, simSide);
        if (!s) break;
        applyStepShift(simRing, simLeft, simRight, s);
        simSide = s === 'left' ? 'right' : 'left';
      }
    }

    const tokenToGroup = {};
    for (let i = 0; i < arrivalTokens.length && i < total; i++) {
      tokenToGroup[arrivalTokens[i]] = rawQ[i];
    }

    const realRing = makeEmptyRing();
    for (let i = 0; i < SLOT_NAMES.length; i++) {
      const name = SLOT_NAMES[i];
      const t = initRing[name];
      realRing[name] = t ? tokenToGroup[t] || null : null;
    }
    const realLeft = initLeft.map((t) => tokenToGroup[t]).filter(Boolean);
    const realRight = initRight.map((t) => tokenToGroup[t]).filter(Boolean);

    return { ring: realRing, leftQueue: realLeft, rightQueue: realRight };
  }

  class GameEngine {
    constructor(callbacks) {
      this.cb = callbacks || {};
      this.levelIndex = 0;
      this.level = null;
      this.gridSize = { rows: 8, cols: 8 };
      this.lotVehicles = [];
      this.waitingBays = new Array(Config.MAX_WAITING_SLOTS).fill(null);

      this.ring = makeEmptyRing();
      this.leftQueue = [];
      this.rightQueue = [];
      this.nextSide = 'left';

      this.totalGroups = 0;
      this.boardedGroups = 0;
      this.moves = 0;
      this.status = 'playing';
      this.isBoarding = false;
      this.isShifting = false;
      this.exitingVehicleId = null;
      this.runToken = 0;
      this.timers = [];
    }

    clearTimers() {
      for (let i = 0; i < this.timers.length; i++) window.clearTimeout(this.timers[i]);
      this.timers = [];
    }

    schedule(fn, ms) {
      const token = this.runToken;
      const id = window.setTimeout(() => {
        if (this.runToken !== token) return;
        fn();
      }, ms);
      this.timers.push(id);
      return id;
    }

    loadLevel(index) {
      this.runToken += 1;
      this.clearTimers();

      const count = Levels.getCount();
      const safeIdx = Math.max(0, Math.min(count - 1, Number(index) || 0));
      const lvl = Levels.getLevel(safeIdx);

      this.levelIndex = safeIdx;
      this.level = lvl;
      this.gridSize = { rows: lvl.gridSize.rows, cols: lvl.gridSize.cols };
      this.lotVehicles = lvl.vehicles.map((v) => ({
        id: v.id, type: v.type, color: v.color, capacity: v.capacity,
        groups: v.groups, length: v.length, row: v.row, col: v.col, direction: v.direction
      }));
      this.waitingBays = new Array(Config.MAX_WAITING_SLOTS).fill(null);

      const rawQ = lvl.passengerQueue.map((p) => ({ id: p.id, color: p.color, count: p.count }));
      const setup = buildExactRotarySetup(rawQ);
      this.ring = setup.ring;
      this.leftQueue = setup.leftQueue;
      this.rightQueue = setup.rightQueue;
      this.nextSide = 'left';

      this.totalGroups = rawQ.length;
      this.boardedGroups = 0;
      this.moves = 0;
      this.status = 'playing';
      this.isBoarding = false;
      this.isShifting = false;
      this.exitingVehicleId = null;

      this.emit('change');
      this.emit('levelLoaded', { levelIndex: safeIdx, level: lvl });
    }

    restartLevel() {
      this.loadLevel(this.levelIndex);
    }

    getBlockingVehicle(vehicle) {
      return Levels.getBlockingVehicle(vehicle, this.lotVehicles, this.gridSize);
    }

    getRemainingCount() {
      let count = this.leftQueue.length + this.rightQueue.length;
      for (let i = 0; i < SLOT_NAMES.length; i++) {
        if (this.ring[SLOT_NAMES[i]]) count += 1;
      }
      return count;
    }

    findBestMatchingBay(color) {
      let bestIdx = -1;
      for (let i = 0; i < this.waitingBays.length; i++) {
        const b = this.waitingBays[i];
        if (!b || b.status !== 'parked') continue;
        if (b.color !== color) continue;
        if (b.boarded + Config.GROUP_SIZE > b.capacity) continue;

        if (bestIdx === -1) {
          bestIdx = i;
          continue;
        }
        const curr = this.waitingBays[bestIdx];
        if (b.boarded > curr.boarded) bestIdx = i;
        else if (b.boarded === curr.boarded && (b.capacity - b.boarded) < (curr.capacity - curr.boarded)) bestIdx = i;
      }
      return bestIdx;
    }

    dispatchVehicle(vehicleId) {
      if (this.status !== 'playing') return { ok: false, reason: 'ended' };
      if (this.exitingVehicleId !== null) return { ok: false, reason: 'busy' };

      const vIndex = this.lotVehicles.findIndex((v) => v.id === vehicleId);
      if (vIndex === -1) return { ok: false, reason: 'missing' };

      const vehicle = this.lotVehicles[vIndex];
      const blocker = this.getBlockingVehicle(vehicle);
      if (blocker) {
        this.emit('blocked', { vehicle: vehicle, blocker: blocker });
        return { ok: false, reason: 'blocked', blockerId: blocker.id };
      }

      const bayIndex = this.waitingBays.findIndex((b) => b === null);
      if (bayIndex === -1) {
        this.emit('baysFull', { vehicle: vehicle });
        return { ok: false, reason: 'full' };
      }

      this.exitingVehicleId = vehicle.id;
      this.moves += 1;
      this.lotVehicles.splice(vIndex, 1);

      const bayEntry = {
        id: vehicle.id, type: vehicle.type, color: vehicle.color,
        capacity: vehicle.capacity, groups: vehicle.groups, boarded: 0, status: 'arriving'
      };
      this.waitingBays[bayIndex] = bayEntry;

      this.emit('dispatchStart', { vehicle: vehicle, bayIndex: bayIndex, bay: bayEntry });
      this.emit('change');

      this.schedule(() => {
        if (this.exitingVehicleId === vehicle.id) this.exitingVehicleId = null;
      }, 130);

      this.schedule(() => {
        if (this.waitingBays[bayIndex] && this.waitingBays[bayIndex].id === vehicle.id) {
          this.waitingBays[bayIndex].status = 'parked';
        }
        this.emit('dispatchComplete', { vehicle: vehicle, bayIndex: bayIndex, bay: bayEntry });
        this.emit('change');
        this.tick();
      }, 410);

      return { ok: true, bayIndex: bayIndex, vehicle: vehicle };
    }

    departBay(bayIndex) {
      const bay = this.waitingBays[bayIndex];
      if (!bay || bay.status === 'departing') return;
      bay.status = 'departing';
      this.emit('departStart', { bayIndex: bayIndex, bay: bay });
      this.emit('change');

      this.schedule(() => {
        if (this.waitingBays[bayIndex] && this.waitingBays[bayIndex].id === bay.id) {
          this.waitingBays[bayIndex] = null;
        }
        this.emit('departComplete', { bayIndex: bayIndex, bay: bay });
        this.emit('change');
        this.tick();
      }, 310);
    }

    shiftRotary() {
      if (this.isShifting || this.ring.head !== null) return false;
      const side = chooseShiftSide(this.ring, this.leftQueue.length, this.rightQueue.length, this.nextSide);
      if (!side) return false;

      this.isShifting = true;
      const shiftRes = applyStepShift(this.ring, this.leftQueue, this.rightQueue, side);
      this.nextSide = side === 'left' ? 'right' : 'left';

      this.emit('rotaryShift', {
        side: side,
        arcMoves: shiftRes.arcMoves,
        incomingGroup: shiftRes.incomingGroup,
        entryAngle: side === 'left' ? 225 : 315,
        duration: 240
      });

      this.schedule(() => {
        this.isShifting = false;
        this.emit('change');
        this.tick();
      }, 250);

      return true;
    }

    tick() {
      if (this.status !== 'playing') return;
      if (this.isBoarding || this.isShifting) return;

      if (this.ring.head === null) {
        if (this.shiftRotary()) return;
      }

      if (this.ring.head !== null) {
        const bayIndex = this.findBestMatchingBay(this.ring.head.color);
        if (bayIndex !== -1) {
          const group = this.ring.head;
          const bay = this.waitingBays[bayIndex];
          this.isBoarding = true;
          this.ring.head = null;

          this.emit('boardStart', { group: group, bayIndex: bayIndex, bay: bay });

          const landTimes = [150, 210, 270, 330];
          for (let p = 0; p < Config.GROUP_SIZE; p++) {
            this.schedule(() => {
              if (this.waitingBays[bayIndex] && this.waitingBays[bayIndex].id === bay.id) {
                bay.boarded = Math.min(bay.capacity, bay.boarded + 1);
                this.emit('boardPerson', { group: group, bayIndex: bayIndex, bay: bay, stepIndex: p });
              }
            }, landTimes[p]);
          }

          this.schedule(() => {
            this.boardedGroups += 1;
            this.isBoarding = false;
            this.emit('boardComplete', { group: group, bayIndex: bayIndex, bay: bay });

            if (bay.boarded >= bay.capacity) this.departBay(bayIndex);
            else this.emit('change');
            this.tick();
          }, 360);
          return;
        }
      }

      const hasInFlight =
        this.exitingVehicleId !== null ||
        this.waitingBays.some((b) => b && (b.status === 'arriving' || b.status === 'departing'));
      if (hasInFlight) return;

      if (
        this.lotVehicles.length === 0 &&
        this.getRemainingCount() === 0 &&
        this.waitingBays.every((b) => b === null)
      ) {
        this.status = 'won';
        this.emit('change');
        this.emit('win', { levelIndex: this.levelIndex, level: this.level, moves: this.moves });
        return;
      }

      if (this.waitingBays.every((b) => b !== null && b.status === 'parked')) {
        this.status = 'lost';
        this.emit('change');
        this.emit('lose', { levelIndex: this.levelIndex, level: this.level, moves: this.moves });
      }
    }

    getHint() {
      if (this.status !== 'playing') return { ok: false, reason: 'ended' };
      if (this.lotVehicles.length === 0) return { ok: false, reason: 'waiting' };

      const occ = Levels.buildOccupancyMap(this.lotVehicles);
      const free = this.lotVehicles.filter((v) => !Levels.getBlockingVehicle(v, this.lotVehicles, this.gridSize, occ));
      if (free.length === 0) return { ok: false, reason: 'deadlock' };

      const headColor = this.ring.head ? this.ring.head.color : null;
      if (headColor) {
        const direct = free.find((v) => v.color === headColor);
        if (direct) return { ok: true, vehicleId: direct.id };
        const blockers = Levels.findTransitiveBlockers(this.lotVehicles, this.gridSize, occ, headColor);
        const blockerHit = free.find((v) => blockers.has(v.id));
        if (blockerHit) return { ok: true, vehicleId: blockerHit.id };
      }

      if (this.level && Array.isArray(this.level.solutionOrder)) {
        const lotSet = new Set(this.lotVehicles.map((v) => v.id));
        const freeSet = new Set(free.map((v) => v.id));
        for (let i = 0; i < this.level.solutionOrder.length; i++) {
          const id = this.level.solutionOrder[i];
          if (lotSet.has(id)) {
            if (freeSet.has(id)) return { ok: true, vehicleId: id };
            break;
          }
        }
      }

      const ringPriority = ['L1','R1','L2','R2','L3','R3','L4','R4','L5','R5','L6','R6','L7','R7','top'];
      for (let i = 0; i < ringPriority.length; i++) {
        const g = this.ring[ringPriority[i]];
        if (!g) continue;
        const hit = free.find((v) => v.color === g.color);
        if (hit) return { ok: true, vehicleId: hit.id };
      }

      return { ok: true, vehicleId: free[0].id };
    }

    getSnapshot() {
      const filledBays = this.waitingBays.filter((b) => b !== null).length;
      return {
        levelIndex: this.levelIndex,
        level: this.level,
        gridSize: this.gridSize,
        lotVehicles: this.lotVehicles,
        waitingBays: this.waitingBays,
        ring: this.ring,
        leftQueue: this.leftQueue,
        rightQueue: this.rightQueue,
        nextSide: this.nextSide,
        totalGroups: this.totalGroups,
        boardedGroups: this.boardedGroups,
        remainingGroups: this.getRemainingCount(),
        filledBays: filledBays,
        moves: this.moves,
        status: this.status
      };
    }

    emit(name, payload) {
      const handlerName = 'on' + name.charAt(0).toUpperCase() + name.slice(1);
      if (typeof this.cb[handlerName] === 'function') {
        this.cb[handlerName](payload);
      }
    }
  }

  GameEngine.SLOT_NAMES = SLOT_NAMES;
  GameEngine.SLOT_ANGLES = SLOT_ANGLES;

  window.TrafficJam.Engine = GameEngine;
})();
