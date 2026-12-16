/**
 * Saiki Push! - パズルゲームコアエンジン
 */

import { STAGES } from './stages.js';

export const DIR_MAP = {
  up: { dx: 0, dy: -1, name: 'up' },
  down: { dx: 0, dy: 1, name: 'down' },
  left: { dx: -1, dy: 0, name: 'left' },
  right: { dx: 1, dy: 0, name: 'right' }
};

export class PuzzleGame {
  constructor() {
    this.stageIndex = 0;
    this.stage = null;
    this.width = 0;
    this.height = 0;
    this.grid = []; // 2D array of '#', ' ', '.', '~'
    this.goals = new Set(); // "x,y"
    this.boxes = []; // [{ id, x, y }]
    this.player = { x: 0, y: 0, dir: 'down' };
    this.hooksLeft = 0;
    this.hookMode = false;
    this.moves = 0;
    this.pushes = 0;
    this.history = [];
    this.solved = false;
  }

  key(x, y) {
    return `${x},${y}`;
  }

  loadStage(index) {
    const safeIdx = Math.max(0, Math.min(STAGES.length - 1, index));
    this.stageIndex = safeIdx;
    this.stage = STAGES[safeIdx];

    const lines = this.stage.map;
    this.height = lines.length;
    this.width = Math.max(...lines.map((l) => l.length));

    this.grid = [];
    this.goals = new Set();
    this.boxes = [];
    this.history = [];
    this.moves = 0;
    this.pushes = 0;
    this.hooksLeft = this.stage.hooks || 0;
    this.hookMode = false;
    this.solved = false;

    let boxId = 1;
    for (let y = 0; y < this.height; y++) {
      const row = [];
      const line = lines[y].padEnd(this.width, ' ');
      for (let x = 0; x < this.width; x++) {
        const ch = line[x];
        if (ch === '#') {
          row.push('#');
        } else if (ch === '.') {
          row.push('.');
          this.goals.add(this.key(x, y));
        } else if (ch === '~') {
          row.push('~');
        } else if (ch === '$') {
          row.push(' ');
          this.boxes.push({ id: boxId++, x, y });
        } else if (ch === '*') {
          row.push('.');
          this.goals.add(this.key(x, y));
          this.boxes.push({ id: boxId++, x, y });
        } else if (ch === '@') {
          row.push(' ');
          this.player = { x, y, dir: 'down' };
        } else if (ch === '+') {
          row.push('.');
          this.goals.add(this.key(x, y));
          this.player = { x, y, dir: 'down' };
        } else {
          row.push(' ');
        }
      }
      this.grid.push(row);
    }
  }

  inBounds(x, y) {
    return x >= 0 && x < this.width && y >= 0 && y < this.height;
  }

  getTile(x, y) {
    if (!this.inBounds(x, y)) return '#';
    return this.grid[y][x];
  }

  getBoxAt(x, y) {
    return this.boxes.find((b) => b.x === x && b.y === y) || null;
  }

  isWallOrBox(x, y) {
    if (this.getTile(x, y) === '#') return true;
    return !!this.getBoxAt(x, y);
  }

  cloneSnapshot() {
    return {
      player: { ...this.player },
      boxes: this.boxes.map((b) => ({ ...b })),
      hooksLeft: this.hooksLeft,
      moves: this.moves,
      pushes: this.pushes
    };
  }

  restoreSnapshot(snap) {
    this.player = { ...snap.player };
    this.boxes = snap.boxes.map((b) => ({ ...b }));
    this.hooksLeft = snap.hooksLeft;
    this.moves = snap.moves;
    this.pushes = snap.pushes;
    this.hookMode = false;
    this.solved = this.checkSolved();
  }

  undo() {
    if (this.history.length === 0) return false;
    const snap = this.history.pop();
    this.restoreSnapshot(snap);
    return true;
  }

  checkSolved() {
    if (this.boxes.length === 0) return false;
    return this.boxes.every((b) => this.goals.has(this.key(b.x, b.y)));
  }

  getStars() {
    const par = this.stage.parMoves || 20;
    if (this.moves <= par) return 3;
    if (this.moves <= Math.ceil(par * 1.45)) return 2;
    return 1;
  }

  /**
   * 隣接する箱で「手鉤で引ける」候補一覧を返す
   */
  getPullableTargets() {
    if (this.hooksLeft <= 0) return [];
    const results = [];
    for (const dirName of ['up', 'down', 'left', 'right']) {
      const { dx, dy } = DIR_MAP[dirName];
      const bx = this.player.x + dx;
      const by = this.player.y + dy;
      const backX = this.player.x - dx;
      const backY = this.player.y - dy;
      const box = this.getBoxAt(bx, by);
      if (box && !this.isWallOrBox(backX, backY)) {
        results.push({ dirName, dx, dy, box, backX, backY });
      }
    }
    return results;
  }

  /**
   * 方向移動・押し出し・または手鉤引き寄せを実行
   * @returns {object} { ok, action: 'move'|'push'|'ice'|'hook'|'blocked', goalReached, solved }
   */
  step(dirName, { forceHook = false } = {}) {
    if (this.solved) return { ok: false, action: 'blocked' };
    const dir = DIR_MAP[dirName];
    if (!dir) return { ok: false, action: 'blocked' };

    const { dx, dy } = dir;
    this.player.dir = dirName;

    const nx = this.player.x + dx;
    const ny = this.player.y + dy;

    if (this.getTile(nx, ny) === '#') {
      return { ok: false, action: 'blocked' };
    }

    const box = this.getBoxAt(nx, ny);

    // 手鉤モードまたはforceHookで、進行方向に箱がある場合 → 手前に引く
    if ((this.hookMode || forceHook) && box) {
      if (this.hooksLeft <= 0) {
        this.hookMode = false;
        return { ok: false, action: 'blocked' };
      }
      const backX = this.player.x - dx;
      const backY = this.player.y - dy;
      if (this.isWallOrBox(backX, backY)) {
        return { ok: false, action: 'blocked' };
      }

      this.history.push(this.cloneSnapshot());
      const prevPx = this.player.x;
      const prevPy = this.player.y;
      box.x = prevPx;
      box.y = prevPy;
      this.player.x = backX;
      this.player.y = backY;
      this.hooksLeft -= 1;
      this.hookMode = false;
      this.moves += 1;
      this.pushes += 1;
      const goalReached = this.goals.has(this.key(box.x, box.y));
      this.solved = this.checkSolved();
      return { ok: true, action: 'hook', goalReached, solved: this.solved };
    }

    // 通常押し出し
    if (box) {
      const bx = nx + dx;
      const by = ny + dy;
      if (this.isWallOrBox(bx, by)) {
        return { ok: false, action: 'blocked' };
      }

      this.history.push(this.cloneSnapshot());

      // 氷床 '~' スライド判定
      let fx = bx;
      let fy = by;
      let slid = false;
      while (this.getTile(fx, fy) === '~') {
        const sx = fx + dx;
        const sy = fy + dy;
        if (this.isWallOrBox(sx, sy)) break;
        fx = sx;
        fy = sy;
        slid = true;
        if (this.getTile(fx, fy) !== '~') break;
      }
      // 最初に踏み込んだ先自体が '~' だった場合も氷効果音対象
      if (this.getTile(bx, by) === '~') {
        slid = true;
      }

      box.x = fx;
      box.y = fy;
      this.player.x = nx;
      this.player.y = ny;
      this.hookMode = false;
      this.moves += 1;
      this.pushes += 1;

      const goalReached = this.goals.has(this.key(fx, fy));
      this.solved = this.checkSolved();
      return {
        ok: true,
        action: slid ? 'ice' : 'push',
        goalReached,
        solved: this.solved
      };
    }

    // 通常移動（空きマス・目標・氷床）
    this.history.push(this.cloneSnapshot());
    this.player.x = nx;
    this.player.y = ny;
    this.hookMode = false;
    this.moves += 1;
    return { ok: true, action: 'move', goalReached: false, solved: false };
  }

  /**
   * タップした空きマスまでの最短歩行パスをBFSで探索（箱は避ける）
   * @returns {string[] | null} 方向名の配列
   */
  findWalkPath(targetX, targetY) {
    if (!this.inBounds(targetX, targetY)) return null;
    if (this.isWallOrBox(targetX, targetY)) return null;
    if (targetX === this.player.x && targetY === this.player.y) return [];

    const visited = new Set([this.key(this.player.x, this.player.y)]);
    const queue = [{ x: this.player.x, y: this.player.y, path: [] }];

    while (queue.length > 0) {
      const cur = queue.shift();
      for (const dirName of ['up', 'down', 'left', 'right']) {
        const { dx, dy } = DIR_MAP[dirName];
        const nx = cur.x + dx;
        const ny = cur.y + dy;
        const k = this.key(nx, ny);
        if (visited.has(k)) continue;
        if (this.isWallOrBox(nx, ny)) continue;

        const nextPath = [...cur.path, dirName];
        if (nx === targetX && ny === targetY) {
          return nextPath;
        }
        visited.add(k);
        queue.push({ x: nx, y: ny, path: nextPath });
      }
    }
    return null;
  }
}
