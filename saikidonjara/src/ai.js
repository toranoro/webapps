(function (global) {
  'use strict';

  var NS = (global.SaikiDonjara = global.SaikiDonjara || {});
  var Yaku = NS.Yaku;
  var Tiles = NS.Tiles;
  var REGION_IDS = Tiles.REGION_IDS;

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

    var score = wilds * 350;
    var uniqueRegions = 0;
    var completedSets = melds.length;
    var pairs = 0;
    var singles = 0;
    var maxSame = 0;

    for (var i = 0; i < REGION_IDS.length; i++) {
      var rid = REGION_IDS[i];
      var c = counts[rid];
      if (c > 0) uniqueRegions++;
      if (c > maxSame) maxSame = c;
      var s = Math.floor(c / 3);
      completedSets += s;
      var rem = c % 3;
      if (rem === 2) pairs++;
      else if (rem === 1) singles++;
    }

    score += completedSets * 520;
    score += pairs * 180;
    score -= singles * 40;

    // 同じ地域が多い場合はオール佐伯・セット狙いを少し加点
    if (maxSame >= 4) score += (maxSame - 3) * 140;

    // ポンなし＆7種以上異なる地域がある場合は九地域制覇も考慮
    if (melds.length === 0 && uniqueRegions + wilds >= 7) {
      var nineScore = (uniqueRegions + wilds) * 280;
      if (uniqueRegions + wilds >= 8) nineScore += 500;
      if (nineScore > score) score = nineScore;
    }

    return score;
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
