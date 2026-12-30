/* New Year Game Pack - Game #10: おはじき 100-Level Data Generator
 * Generates 100 deterministic, mathematically solvable levels for BOTH:
 *   1. 'snipe' (狙い撃ち 全100レベル)
 *   2. 'gap'   (間通し 全100レベル)
 * Canvas logical coordinates: 400 x 500 (board inner margin: 22px)
 */
'use strict';

window.NYGP = window.NYGP || {};
NYGP.OhajikiLevels = (function () {
  const CW = 400;
  const CH = 500;
  const PAD = 34;
  const DISC_R = 17;

  // Mulberry32 seeded PRNG -> identical handcrafted feel for every level ID 1..100
  function makeRng(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function isClear(x, y, placed, minDist) {
    if (x < PAD || x > CW - PAD || y < PAD || y > CH - PAD) return false;
    for (let i = 0; i < placed.length; i++) {
      if (Math.hypot(x - placed[i].x, y - placed[i].y) < minDist + (placed[i].r || DISC_R)) {
        return false;
      }
    }
    return true;
  }

  // Distance from point P to segment AB
  function segDist(px, py, ax, ay, bx, by) {
    const abx = bx - ax;
    const aby = by - ay;
    const lenSq = abx * abx + aby * aby || 1;
    const t = Math.max(0, Math.min(1, ((px - ax) * abx + (py - ay) * aby) / lenSq));
    return Math.hypot(px - (ax + t * abx), py - (ay + t * aby));
  }

  function getSnipeLevel(levelNum) {
    const lv = Math.max(1, Math.min(100, Math.floor(levelNum)));
    const rng = makeRng(10000 + lv * 7919);

    const targetCount = lv <= 8 ? 1 : (lv <= 28 ? 2 : (lv <= 60 ? 3 : 4));
    const decoyCount = lv <= 4 ? 0 : Math.min(4, Math.floor((lv + 3) / 14));
    const pegCount = lv < 16 ? 0 : Math.min(4, Math.floor((lv - 6) / 18));
    const maxShots = targetCount + (lv <= 20 ? 3 : (lv <= 60 ? 2 : 2));

    // Striker always starts comfortably near bottom center
    const sx = CW / 2 + (lv <= 5 ? 0 : (rng() - 0.5) * 90);
    const sy = CH - 64;
    const placed = [{ x: sx, y: sy, r: DISC_R }];

    const targets = [];
    for (let i = 0; i < targetCount; i++) {
      let x = CW / 2;
      let y = 130;
      for (let tries = 0; tries < 60; tries++) {
        const cx = PAD + 26 + rng() * (CW - (PAD + 26) * 2);
        const cy = PAD + 36 + rng() * (lv <= 10 ? 150 : 210);
        if (isClear(cx, cy, placed, DISC_R + 18)) {
          x = cx; y = cy; break;
        }
      }
      targets.push({ x, y, r: DISC_R });
      placed.push({ x, y, r: DISC_R });
    }

    const decoys = [];
    for (let i = 0; i < decoyCount; i++) {
      for (let tries = 0; tries < 60; tries++) {
        const cx = PAD + 22 + rng() * (CW - (PAD + 22) * 2);
        const cy = PAD + 48 + rng() * 270;
        if (isClear(cx, cy, placed, DISC_R + 14)) {
          // Ensure Lv < 30 doesn't completely block straight line to target #0
          if (lv < 30 && segDist(cx, cy, sx, sy, targets[0].x, targets[0].y) < DISC_R * 2.1) {
            continue;
          }
          decoys.push({ x: cx, y: cy, r: DISC_R });
          placed.push({ x: cx, y: cy, r: DISC_R });
          break;
        }
      }
    }

    const pegs = [];
    for (let i = 0; i < pegCount; i++) {
      for (let tries = 0; tries < 60; tries++) {
        const cx = PAD + 36 + rng() * (CW - (PAD + 36) * 2);
        const cy = 110 + rng() * 250;
        if (isClear(cx, cy, placed, 26)) {
          // Keep at least one target unobstructed on early peg levels
          if (lv < 45 && segDist(cx, cy, sx, sy, targets[0].x, targets[0].y) < 34) {
            continue;
          }
          pegs.push({ x: cx, y: cy, r: 12 });
          placed.push({ x: cx, y: cy, r: 12 });
          break;
        }
      }
    }

    const label = lv <= 10 ? '初級' : (lv <= 30 ? '中級' : (lv <= 60 ? '上級' : (lv <= 85 ? '達人' : '伝説')));
    return {
      mode: 'snipe',
      level: lv,
      rankLabel: label,
      maxShots,
      striker: { x: sx, y: sy, r: DISC_R },
      targets,
      decoys,
      pegs
    };
  }

  function getGapLevel(levelNum) {
    const lv = Math.max(1, Math.min(100, Math.floor(levelNum)));
    const rng = makeRng(50000 + lv * 6133);

    // Gap width narrows smoothly from generous (104px inner gap) to tight precision (54px inner gap)
    // Disc diameter is 34px, so EVERY level from 1..100 is mathematically guaranteed passable!
    const innerGap = Math.max(54, 108 - Math.floor((lv - 1) * 0.56));
    const centerDist = innerGap + DISC_R * 2; // distance between centers of gateA and gateB

    const maxShots = lv <= 15 ? 3 : (lv <= 50 ? 2 : 2);
    const sx = CW / 2 + (lv <= 6 ? 0 : (rng() - 0.5) * 110);
    const sy = CH - 64;
    const placed = [{ x: sx, y: sy, r: DISC_R }];

    const gates = [];
    const gateCount = lv >= 65 ? 2 : 1;

    for (let gi = 0; gi < gateCount; gi++) {
      const gx = gi === 0
        ? (CW / 2 + (lv <= 4 ? 0 : (rng() - 0.5) * Math.min(140, 40 + lv * 1.4)))
        : (CW / 2 + (rng() - 0.5) * 120);
      const gy = gateCount === 2
        ? (gi === 0 ? 265 : 132)
        : (145 + rng() * (lv <= 10 ? 75 : 120));

      const maxTilt = lv <= 8 ? 0 : Math.min(0.68, (lv - 8) * 0.011);
      const angle = (rng() - 0.5) * 2 * maxTilt;
      const half = centerDist / 2;
      const ax = gx - Math.cos(angle) * half;
      const ay = gy - Math.sin(angle) * half;
      const bx = gx + Math.cos(angle) * half;
      const by = gy + Math.sin(angle) * half;

      // Clamp gate safely inside board
      const dxShift = Math.max(0, PAD - Math.min(ax, bx)) - Math.max(0, Math.max(ax, bx) - (CW - PAD));
      const dyShift = Math.max(0, PAD - Math.min(ay, by)) - Math.max(0, Math.max(ay, by) - (CH - PAD));
      const gA = { x: ax + dxShift, y: ay + dyShift, r: DISC_R };
      const gB = { x: bx + dxShift, y: by + dyShift, r: DISC_R };
      gates.push({ a: gA, b: gB, passed: false });
      placed.push(gA, gB);
    }

    // Add blocker pegs on higher levels (never sealing the gap center!)
    const pegCount = lv < 22 ? 0 : Math.min(3, Math.floor((lv - 10) / 26));
    const pegs = [];
    for (let i = 0; i < pegCount; i++) {
      for (let tries = 0; tries < 60; tries++) {
        const cx = PAD + 32 + rng() * (CW - (PAD + 32) * 2);
        const cy = 115 + rng() * 255;
        if (!isClear(cx, cy, placed, 28)) continue;
        // Keep away from gate crossing midpoint
        let tooClose = false;
        for (let gi = 0; gi < gates.length; gi++) {
          const g = gates[gi];
          const mx = (g.a.x + g.b.x) / 2;
          const my = (g.a.y + g.b.y) / 2;
          if (Math.hypot(cx - mx, cy - my) < 52) tooClose = true;
        }
        if (tooClose) continue;
        pegs.push({ x: cx, y: cy, r: 12 });
        placed.push({ x: cx, y: cy, r: 12 });
        break;
      }
    }

    const label = lv <= 10 ? '初級' : (lv <= 30 ? '中級' : (lv <= 60 ? '上級' : (lv <= 85 ? '達人' : '伝説')));
    return {
      mode: 'gap',
      level: lv,
      rankLabel: label,
      maxShots,
      striker: { x: sx, y: sy, r: DISC_R },
      gates,
      pegs,
      innerGap
    };
  }

  return {
    CW,
    CH,
    DISC_R,
    TOTAL_LEVELS: 100,
    getSnipeLevel,
    getGapLevel
  };
})();
