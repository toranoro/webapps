(function (global) {
  'use strict';

  var NS = (global.SaikiDonjara = global.SaikiDonjara || {});
  var Yaku = NS.Yaku;
  var Tiles = NS.Tiles;
  var REGION_IDS = Tiles.REGION_IDS;

  var SEA_SET = { kamiura: true, tsurumi: true, yonouzu: true, kamae: true };
  var MOUNTAIN_SET = { yayoi: true, honjo: true, naokawa: true, ume: true };

  function matchSlotsScore(countsList, slots) {
    var matched = 0;
    var excess = 0;
    for (var i = 0; i < countsList.length; i++) {
      var c = countsList[i];
      if (i < slots.length) {
        matched += Math.min(c, slots[i]);
        if (c > slots[i]) excess += c - slots[i];
      } else {
        excess += c;
      }
    }
    return matched * 210 - excess * 45;
  }

  function evaluateHandPotential(hand8, melds) {
    var waits = Yaku.getWaitingTiles(hand8, melds);
    if (waits.length > 0) {
      var maxScore = 0;
      for (var w = 0; w < waits.length; w++) {
        if (waits[w].baseScore > maxScore) maxScore = waits[w].baseScore;
      }
      return 10000 + waits.length * 400 + maxScore;
    }

    var parsed = Yaku.countTiles(hand8);
    var counts = parsed.counts;
    var wilds = parsed.wilds;

    var uniqueRegions = 0;
    var completedSets = melds.length;
    var pairs = 0;
    var singles = 0;
    var maxSame = 0;
    var seaRegions = 0;
    var mtnRegions = 0;
    var nonZeroCounts = [];
    var meldUsed = {};
    for (var m = 0; m < melds.length; m++) {
      meldUsed[melds[m].tileId] = true;
      if (SEA_SET[melds[m].tileId]) seaRegions++;
      if (MOUNTAIN_SET[melds[m].tileId]) mtnRegions++;
    }

    var distinctOverlapWithMeld = false;
    for (var i = 0; i < REGION_IDS.length; i++) {
      var rid = REGION_IDS[i];
      var c = counts[rid];
      if (c > 0) {
        uniqueRegions++;
        nonZeroCounts.push(c);
        if (meldUsed[rid]) distinctOverlapWithMeld = true;
        if (SEA_SET[rid]) seaRegions++;
        if (MOUNTAIN_SET[rid]) mtnRegions++;
      }
      if (c > maxSame) maxSame = c;
      completedSets += Math.floor(c / 3);
      var rem = c % 3;
      if (rem === 2) pairs++;
      else if (rem === 1) singles++;
    }

    nonZeroCounts.sort(function (a, b) { return b - a; });

    // 1. 3-3-3 potential
    var score333 = wilds * 350 + completedSets * 520 + pairs * 180 - singles * 40;
    if (maxSame >= 5) score333 += (maxSame - 4) * 200;

    var best = score333;

    // 2. 4-3-2 potential (at most 1 meld, no duplicate region with meld)
    if (melds.length <= 1 && !distinctOverlapWithMeld) {
      var slots432 = melds.length === 1 ? [4, 2] : [4, 3, 2];
      var score432 = wilds * 350 + melds.length * 520 + matchSlotsScore(nonZeroCounts, slots432) + 80;
      if (maxSame === 4) score432 += 120;
      if (score432 > best) best = score432;
    }

    // 3. 3-2-2-2 potential (at most 1 meld, no duplicate region with meld)
    if (melds.length <= 1 && !distinctOverlapWithMeld) {
      var slots3222 = melds.length === 1 ? [2, 2, 2] : [3, 2, 2, 2];
      var score3222 = wilds * 350 + melds.length * 520 + matchSlotsScore(nonZeroCounts, slots3222) + 110;
      if (seaRegions >= 3) score3222 += seaRegions * 60;
      if (mtnRegions >= 3) score3222 += mtnRegions * 60;
      if (score3222 > best) best = score3222;
    }

    // 4. Nine Regions potential (no melds & 7+ unique)
    if (melds.length === 0 && uniqueRegions + wilds >= 7) {
      var nineScore = (uniqueRegions + wilds) * 290;
      if (uniqueRegions + wilds >= 8) nineScore += 500;
      if (nineScore > best) best = nineScore;
    }

    return best;
  }

  function chooseDiscard(concealed9, melds) {
    var meldList = Array.isArray(melds) ? melds : [];
    var bestIdx = 0;
    var bestScore = -Infinity;

    for (var i = 0; i < concealed9.length; i++) {
      var tile = concealed9[i];
      var rest = concealed9.slice(0, i).concat(concealed9.slice(i + 1));
      var val = evaluateHandPotential(rest, meldList);

      // オールマイティは極力捨てない
      if (Tiles.isWildTile(tile)) {
        val -= 5000;
      }

      // 同点時の微妙な揺らぎ（CPUが機械的になりすぎないため）
      val += Math.random() * 6;

      if (val > bestScore) {
        bestScore = val;
        bestIdx = i;
      }
    }

    return bestIdx;
  }

  function shouldPon(concealed8, melds, discardedId) {
    if (Tiles.isWildTile(discardedId)) return false;
    var meldList = Array.isArray(melds) ? melds : [];
    if (meldList.length >= 2) return false;

    var sameIndices = [];
    for (var i = 0; i < concealed8.length; i++) {
      if (concealed8[i] === discardedId) sameIndices.push(i);
    }
    if (sameIndices.length < 2) return false;

    // 九地域制覇間近ならポンしない
    var parsed = Yaku.countTiles(concealed8);
    var unique = 0;
    for (var r = 0; r < REGION_IDS.length; r++) {
      if (parsed.counts[REGION_IDS[r]] > 0) unique++;
    }
    if (meldList.length === 0 && unique + parsed.wilds >= 7) {
      return false;
    }

    // ポン後の残り7枚から1枚捨てて評価
    var rem = concealed8.slice();
    rem.splice(sameIndices[1], 1);
    rem.splice(sameIndices[0], 1);
    var newMelds = meldList.concat([{ tileId: discardedId, tiles: [discardedId, discardedId, discardedId] }]);

    // ポンで既にテンパイに届く、または潜在値が大きく上がるならポン
    var bestAfter = -Infinity;
    for (var d = 0; d < rem.length; d++) {
      var afterDiscard = rem.slice(0, d).concat(rem.slice(d + 1));
      var v = evaluateHandPotential(afterDiscard, newMelds);
      if (v > bestAfter) bestAfter = v;
    }

    var before = evaluateHandPotential(concealed8, meldList);
    if (bestAfter >= 10000) return true;
    return bestAfter > before + 220;
  }

  function shouldRiichi(concealed9, melds, wallRemaining) {
    if (wallRemaining < 8) return -1;
    var indices = Yaku.getRiichiDiscardIndices(concealed9, melds);
    if (indices.length === 0) return -1;

    var bestIdx = -1;
    var bestWaitScore = -Infinity;
    for (var i = 0; i < indices.length; i++) {
      var idx = indices[i];
      if (Tiles.isWildTile(concealed9[idx])) continue;
      var rest = concealed9.slice(0, idx).concat(concealed9.slice(idx + 1));
      var waits = Yaku.getWaitingTiles(rest, melds);
      var s = waits.length * 100;
      for (var w = 0; w < waits.length; w++) {
        if (waits[w].baseScore > s) s += waits[w].baseScore * 0.2;
      }
      if (s > bestWaitScore) {
        bestWaitScore = s;
        bestIdx = idx;
      }
    }
    return bestIdx;
  }

  NS.AI = {
    chooseDiscard: chooseDiscard,
    shouldPon: shouldPon,
    shouldRiichi: shouldRiichi
  };
})(window);
