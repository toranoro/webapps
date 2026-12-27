/* 四川省（二角取り）モード: 外周経由・2回折れ以内BFS探索 */
(function (global) {
  'use strict';

  var PaiPuzzle = global.PaiPuzzle = global.PaiPuzzle || {};
  var Tiles = PaiPuzzle.Tiles;

  var LAYOUTS = [
    { id: 'mini', name: 'ミニ 8×6（48枚）', cols: 8, rows: 6 },
    { id: 'compact', name: 'コンパクト 12×6（72枚）', cols: 12, rows: 6 },
    { id: 'standard', name: '標準 18×8（144枚）', cols: 18, rows: 8 }
  ];

  var DIRS = [
    { dr: -1, dc: 0 }, /* 0: 上 */
    { dr: 1, dc: 0 },  /* 1: 下 */
    { dr: 0, dc: -1 }, /* 2: 左 */
    { dr: 0, dc: 1 }   /* 3: 右 */
  ];

  function getLayout(layoutId) {
    for (var i = 0; i < LAYOUTS.length; i++) {
      if (LAYOUTS[i].id === layoutId) return LAYOUTS[i];
    }
    return LAYOUTS[1];
  }

  function createEmptyGrid(rows, cols) {
    var grid = [];
    for (var r = 0; r < rows + 2; r++) {
      var row = [];
      for (var c = 0; c < cols + 2; c++) {
        row.push(null);
      }
      grid.push(row);
    }
    return grid;
  }

  /* 折れ曲がり頂点のみに簡略化する */
  function simplifyPath(points) {
    if (points.length <= 2) return points;
    var out = [points[0]];
    for (var i = 1; i < points.length - 1; i++) {
      var prev = out[out.length - 1];
      var curr = points[i];
      var next = points[i + 1];
      var sameRow = prev.r === curr.r && curr.r === next.r;
      var sameCol = prev.c === curr.c && curr.c === next.c;
      if (!sameRow && !sameCol) {
        out.push(curr);
      }
    }
    out.push(points[points.length - 1]);
    return out;
  }

  /*
   * (r1, c1) から (r2, c2) への折れ回数2回以内（最大3線分）の経路探索。
   * grid は (rows+2)×(cols+2) で外周(0, rows+1, cols+1)は常に空きマス。
   */
  function findPath(grid, rows, cols, r1, c1, r2, c2) {
    if (r1 === r2 && c1 === c2) return null;
    var a = grid[r1][c1];
    var b = grid[r2][c2];
    if (!a || !b || !Tiles.canMatch(a, b)) return null;

    var maxR = rows + 2;
    var maxC = cols + 2;
    var INF = 99;

    /* best[r][c][dir] = 最小折れ回数 */
    var best = new Array(maxR);
    for (var r = 0; r < maxR; r++) {
      best[r] = new Array(maxC);
      for (var c = 0; c < maxC; c++) {
        best[r][c] = [INF, INF, INF, INF];
      }
    }

    var queue = [];
    var head = 0;

    for (var d = 0; d < 4; d++) {
      var nr = r1 + DIRS[d].dr;
      var nc = c1 + DIRS[d].dc;
      if (nr < 0 || nr >= maxR || nc < 0 || nc >= maxC) continue;
      if (nr === r2 && nc === c2) {
        return [{ r: r1, c: c1 }, { r: r2, c: c2 }];
      }
      if (grid[nr][nc] === null) {
        best[nr][nc][d] = 0;
        queue.push({ r: nr, c: nc, dir: d, turns: 0, parent: { r: r1, c: c1, parent: null } });
      }
    }

    var bestGoal = null;
    var bestGoalTurns = 3; /* 2以下のみ有効 */

    while (head < queue.length) {
      var cur = queue[head++];
      if (cur.turns >= bestGoalTurns) continue;
      if (cur.turns > best[cur.r][cur.c][cur.dir]) continue;

      for (var nd = 0; nd < 4; nd++) {
        var nextTurns = cur.dir === nd ? cur.turns : cur.turns + 1;
        if (nextTurns > 2 || nextTurns >= bestGoalTurns) continue;

        var tr = cur.r + DIRS[nd].dr;
        var tc = cur.c + DIRS[nd].dc;
        if (tr < 0 || tr >= maxR || tc < 0 || tc >= maxC) continue;

        if (tr === r2 && tc === c2) {
          if (nextTurns < bestGoalTurns) {
            bestGoalTurns = nextTurns;
            bestGoal = { r: tr, c: tc, parent: cur };
          }
          continue;
        }

        if (grid[tr][tc] !== null) continue;
        if (nextTurns < best[tr][tc][nd]) {
          best[tr][tc][nd] = nextTurns;
          queue.push({ r: tr, c: tc, dir: nd, turns: nextTurns, parent: cur });
        }
      }
    }

    if (!bestGoal) return null;

    var raw = [];
    var node = bestGoal;
    while (node) {
      raw.push({ r: node.r, c: node.c });
      node = node.parent;
    }
    raw.reverse();
    return simplifyPath(raw);
  }

  function findAvailablePairs(grid, rows, cols) {
    var byGroup = Object.create(null);
    for (var r = 1; r <= rows; r++) {
      for (var c = 1; c <= cols; c++) {
        var t = grid[r][c];
        if (!t) continue;
        if (!byGroup[t.matchGroup]) byGroup[t.matchGroup] = [];
        byGroup[t.matchGroup].push(t);
      }
    }

    var pairs = [];
    var groups = Object.keys(byGroup);
    for (var g = 0; g < groups.length; g++) {
      var list = byGroup[groups[g]];
      for (var i = 0; i < list.length; i++) {
        for (var j = i + 1; j < list.length; j++) {
          var a = list[i];
          var b = list[j];
          var path = findPath(grid, rows, cols, a.r, a.c, b.r, b.c);
          if (path) {
            pairs.push({ a: a, b: b, path: path });
          }
        }
      }
    }
    return pairs;
  }

  function generateBoard(layoutId) {
    var layout = getLayout(layoutId);
    var rows = layout.rows;
    var cols = layout.cols;
    var pairCount = (rows * cols) / 2;

    var grid = null;
    for (var attempt = 0; attempt < 60; attempt++) {
      var pairList = Tiles.pickPairs(pairCount);
      var flat = [];
      for (var p = 0; p < pairList.length; p++) {
        flat.push(pairList[p][0], pairList[p][1]);
      }
      Tiles.shuffleArray(flat);

      grid = createEmptyGrid(rows, cols);
      var idx = 0;
      for (var r = 1; r <= rows; r++) {
        for (var c = 1; c <= cols; c++) {
          var def = flat[idx++];
          grid[r][c] = {
            id: 'ss-' + idx,
            code: def.code,
            suit: def.suit,
            rank: def.rank,
            label: def.label,
            matchGroup: def.matchGroup,
            r: r,
            c: c
          };
        }
      }
      if (findAvailablePairs(grid, rows, cols).length >= 3) {
        break;
      }
    }

    return {
      layoutId: layout.id,
      layoutName: layout.name,
      rows: rows,
      cols: cols,
      grid: grid
    };
  }

  function shuffleRemaining(grid, rows, cols) {
    var coords = [];
    var tiles = [];
    for (var r = 1; r <= rows; r++) {
      for (var c = 1; c <= cols; c++) {
        if (grid[r][c]) {
          coords.push({ r: r, c: c });
          tiles.push(grid[r][c]);
        }
      }
    }
    if (tiles.length < 2) return false;

    for (var attempt = 0; attempt < 100; attempt++) {
      Tiles.shuffleArray(tiles);
      for (var i = 0; i < coords.length; i++) {
        var pos = coords[i];
        var t = tiles[i];
        t.r = pos.r;
        t.c = pos.c;
        grid[pos.r][pos.c] = t;
      }
      if (findAvailablePairs(grid, rows, cols).length > 0) {
        return true;
      }
    }
    return false;
  }

  function getActiveTiles(grid, rows, cols) {
    var list = [];
    for (var r = 1; r <= rows; r++) {
      for (var c = 1; c <= cols; c++) {
        if (grid[r][c]) list.push(grid[r][c]);
      }
    }
    return list;
  }

  PaiPuzzle.Shisensho = {
    LAYOUTS: LAYOUTS,
    getLayout: getLayout,
    findPath: findPath,
    findAvailablePairs: findAvailablePairs,
    generateBoard: generateBoard,
    shuffleRemaining: shuffleRemaining,
    getActiveTiles: getActiveTiles
  };
})(window);
