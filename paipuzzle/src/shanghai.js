/* 上海モード（立体積層・自由牌判定・逆算配置ジェネレータ・100ステージ検証） */
(function (global) {
  'use strict';

  var PaiPuzzle = global.PaiPuzzle = global.PaiPuzzle || {};
  var Tiles = PaiPuzzle.Tiles;
  var LayoutRepo = PaiPuzzle.ShanghaiLayouts;

  var LAYOUTS = LayoutRepo ? LayoutRepo.LAYOUTS : [];

  function getLayout(layoutId) {
    if (LayoutRepo) return LayoutRepo.getLayout(layoutId);
    return LAYOUTS[0];
  }

  /* 自由牌判定: 真上に牌がなく、かつ左右のどちらか一方が空いている */
  function isTileFree(tile, activeTiles) {
    var leftBlocked = false;
    var rightBlocked = false;

    for (var i = 0; i < activeTiles.length; i++) {
      var o = activeTiles[i];
      if (o === tile || o.removed) continue;
      if (o.id !== undefined && tile.id !== undefined && o.id === tile.id) continue;

      if (o.z > tile.z) {
        if (Math.abs(o.x - tile.x) < 2 && Math.abs(o.y - tile.y) < 2) {
          return false;
        }
      } else if (o.z === tile.z) {
        if (Math.abs(o.y - tile.y) < 2) {
          if (o.x === tile.x - 2) leftBlocked = true;
          else if (o.x === tile.x + 2) rightBlocked = true;
          if (leftBlocked && rightBlocked) return false;
        }
      }
    }
    return true;
  }

  function findAvailablePairs(activeTiles) {
    var free = [];
    for (var i = 0; i < activeTiles.length; i++) {
      if (!activeTiles[i].removed && isTileFree(activeTiles[i], activeTiles)) {
        free.push(activeTiles[i]);
      }
    }
    var pairs = [];
    for (var a = 0; a < free.length; a++) {
      for (var b = a + 1; b < free.length; b++) {
        if (Tiles.canMatch(free[a], free[b])) {
          pairs.push([free[a], free[b]]);
        }
      }
    }
    return pairs;
  }

  function pickWeightedFreePair(freeSlots) {
    /* 上層ほど強く重み付けし、高層タワー系（五重塔・灯台・超高層ビル等）でも確実に逆算剥離する */
    var pool = freeSlots.slice();
    var pickOne = function (list) {
      var total = 0;
      var i;
      for (i = 0; i < list.length; i++) {
        total += 1 + Math.pow(list[i].z + 1, 2);
      }
      var r = Math.random() * total;
      for (i = 0; i < list.length; i++) {
        r -= 1 + Math.pow(list[i].z + 1, 2);
        if (r <= 0) return i;
      }
      return list.length - 1;
    };

    var idx1 = pickOne(pool);
    var first = pool.splice(idx1, 1)[0];
    var idx2 = pickOne(pool);
    var second = pool[idx2];
    return [first, second];
  }

  /* 逆算剥離法で確実に解ける配置を生成する */
  function assignByReversePeel(slots, pairList, maxAttempts) {
    var attempts = maxAttempts || 100;
    for (var attempt = 0; attempt < attempts; attempt++) {
      var remaining = slots.map(function (s, idx) {
        return { slotIndex: idx, x: s.x, y: s.y, z: s.z, removed: false };
      });
      var assignment = new Array(slots.length);
      var ok = true;

      for (var p = 0; p < pairList.length; p++) {
        var free = [];
        for (var i = 0; i < remaining.length; i++) {
          if (!remaining[i].removed && isTileFree(remaining[i], remaining)) {
            free.push(remaining[i]);
          }
        }
        if (free.length < 2) {
          ok = false;
          break;
        }
        var chosen = pickWeightedFreePair(free);
        chosen[0].removed = true;
        chosen[1].removed = true;
        assignment[chosen[0].slotIndex] = pairList[p][0];
        assignment[chosen[1].slotIndex] = pairList[p][1];
      }

      if (ok) {
        return assignment;
      }
    }
    return null;
  }

  function generateBoard(layoutId) {
    var layout = getLayout(layoutId);
    var slots = layout.build();
    var pairCount = Math.floor(slots.length / 2);
    var pairList = Tiles.pickPairs(pairCount);
    var assigned = assignByReversePeel(slots, pairList, 120);

    if (!assigned) {
      var flat = [];
      for (var p = 0; p < pairList.length; p++) {
        flat.push(pairList[p][0], pairList[p][1]);
      }
      assigned = Tiles.shuffleArray(flat);
    }

    var tiles = [];
    for (var i = 0; i < slots.length; i++) {
      var def = assigned[i];
      tiles.push({
        id: 'sh-' + i,
        code: def.code,
        suit: def.suit,
        rank: def.rank,
        label: def.label,
        matchGroup: def.matchGroup,
        x: slots[i].x,
        y: slots[i].y,
        z: slots[i].z,
        removed: false
      });
    }

    return {
      layoutId: layout.id,
      layoutName: layout.name,
      tiles: tiles
    };
  }

  /* 残り牌をグループ単位でペア化し、現在の座標上で逆算再配置する */
  function shuffleRemaining(activeTiles) {
    var byGroup = Object.create(null);
    var i;
    for (i = 0; i < activeTiles.length; i++) {
      var t = activeTiles[i];
      if (!byGroup[t.matchGroup]) byGroup[t.matchGroup] = [];
      byGroup[t.matchGroup].push({
        code: t.code,
        suit: t.suit,
        rank: t.rank,
        label: t.label,
        matchGroup: t.matchGroup
      });
    }

    var pairs = [];
    var groups = Object.keys(byGroup);
    for (i = 0; i < groups.length; i++) {
      var arr = Tiles.shuffleArray(byGroup[groups[i]]);
      for (var k = 0; k + 1 < arr.length; k += 2) {
        pairs.push([arr[k], arr[k + 1]]);
      }
    }
    Tiles.shuffleArray(pairs);

    var slots = activeTiles.map(function (t) {
      return { x: t.x, y: t.y, z: t.z };
    });

    var assigned = assignByReversePeel(slots, pairs, 60);
    if (assigned) {
      for (i = 0; i < activeTiles.length; i++) {
        activeTiles[i].code = assigned[i].code;
        activeTiles[i].suit = assigned[i].suit;
        activeTiles[i].rank = assigned[i].rank;
        activeTiles[i].label = assigned[i].label;
        activeTiles[i].matchGroup = assigned[i].matchGroup;
      }
      return true;
    }

    var flat = [];
    for (i = 0; i < pairs.length; i++) {
      flat.push(pairs[i][0], pairs[i][1]);
    }
    for (var retry = 0; retry < 80; retry++) {
      Tiles.shuffleArray(flat);
      for (i = 0; i < activeTiles.length; i++) {
        activeTiles[i].code = flat[i].code;
        activeTiles[i].suit = flat[i].suit;
        activeTiles[i].rank = flat[i].rank;
        activeTiles[i].label = flat[i].label;
        activeTiles[i].matchGroup = flat[i].matchGroup;
      }
      if (findAvailablePairs(activeTiles).length > 0) return true;
    }
    return false;
  }

  /* 描画順ソート: z昇順、y昇順、x昇順（手前・上段が最前面に描画される） */
  function sortForRender(tiles) {
    return tiles.slice().sort(function (a, b) {
      if (a.z !== b.z) return a.z - b.z;
      if (a.y !== b.y) return a.y - b.y;
      return a.x - b.x;
    });
  }

  function getBounds(tiles) {
    var minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity, maxZ = 0;
    for (var i = 0; i < tiles.length; i++) {
      var t = tiles[i];
      if (t.x < minX) minX = t.x;
      if (t.y < minY) minY = t.y;
      if (t.x + 2 > maxX) maxX = t.x + 2;
      if (t.y + 2 > maxY) maxY = t.y + 2;
      if (t.z > maxZ) maxZ = t.z;
    }
    return {
      minX: minX,
      minY: minY,
      maxX: maxX,
      maxY: maxY,
      widthUnits: maxX - minX,
      heightUnits: maxY - minY,
      maxZ: maxZ
    };
  }

  /* 全100ステージの整合性＆逆算生成セルフテスト */
  function validateAllLayouts() {
    var failures = [];
    var seenIds = Object.create(null);
    var total = LAYOUTS.length;

    for (var i = 0; i < total; i++) {
      var layout = LAYOUTS[i];
      var reasons = [];

      if (seenIds[layout.id]) reasons.push('duplicate_id');
      seenIds[layout.id] = true;

      var slots = layout.build();
      var count = slots.length;
      if (count < 24 || count > 144) reasons.push('count_out_of_range:' + count);
      if (count % 2 !== 0) reasons.push('odd_count:' + count);

      /* 同一zレイヤーでの重なりチェック */
      var overlap = false;
      for (var a = 0; a < count && !overlap; a++) {
        for (var b = a + 1; b < count; b++) {
          if (slots[a].z === slots[b].z &&
              Math.abs(slots[a].x - slots[b].x) < 2 &&
              Math.abs(slots[a].y - slots[b].y) < 2) {
            reasons.push('overlap_z' + slots[a].z + ':(' + slots[a].x + ',' + slots[a].y + ')-(' + slots[b].x + ',' + slots[b].y + ')');
            overlap = true;
            break;
          }
        }
      }

      if (reasons.length === 0) {
        var pairList = Tiles.pickPairs(count / 2);
        var assigned = assignByReversePeel(slots, pairList, 100);
        if (!assigned) {
          reasons.push('reverse_peel_failed');
        } else {
          var testTiles = slots.map(function (s, idx) {
            return {
              id: 't-' + idx,
              matchGroup: assigned[idx].matchGroup,
              x: s.x,
              y: s.y,
              z: s.z,
              removed: false
            };
          });
          if (findAvailablePairs(testTiles).length === 0) {
            reasons.push('no_initial_pairs');
          }
        }
      }

      if (reasons.length > 0) {
        failures.push({ num: layout.num, id: layout.id, name: layout.name, count: count, reasons: reasons });
      }
    }

    return {
      total: total,
      passed: total - failures.length,
      failed: failures.length,
      failures: failures
    };
  }

  PaiPuzzle.Shanghai = {
    LAYOUTS: LAYOUTS,
    getLayout: getLayout,
    isTileFree: isTileFree,
    findAvailablePairs: findAvailablePairs,
    generateBoard: generateBoard,
    shuffleRemaining: shuffleRemaining,
    sortForRender: sortForRender,
    getBounds: getBounds,
    validateAllLayouts: validateAllLayouts
  };
})(window);
