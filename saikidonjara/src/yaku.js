(function (global) {
  'use strict';

  var NS = (global.SaikiDonjara = global.SaikiDonjara || {});
  var Tiles = NS.Tiles;
  var REGION_IDS = Tiles.REGION_IDS;

  var YAKU_LIST = [
    {
      id: 'all_saiki',
      name: 'オール佐伯（一色）',
      score: 1000,
      condition: '同じ地域1種類だけで9枚すべて揃える（オールマイティ代用可）',
      isSpecial: true
    },
    {
      id: 'nine_regions',
      name: '九地域制覇',
      score: 800,
      condition: 'ポンなしで手牌9枚すべて異なる9地域（オールマイティ代用可）',
      isSpecial: true
    },
    {
      id: 'hanami_scenery',
      name: 'お花見と絶景セット',
      score: 350,
      condition: '弥生 ＋ 宇目 ＋ 米水津 の3組',
      required: ['yayoi', 'ume', 'yonouzu']
    },
    {
      id: 'gourmet',
      name: 'グルメ・特産セット',
      score: 350,
      condition: '佐伯 ＋ 蒲江 ＋ 任意1地域の3組',
      required: ['saiki', 'kamae']
    },
    {
      id: 'sea_capes',
      name: '海と岬セット',
      score: 300,
      condition: '上浦・鶴見・米水津・蒲江 のうち異なる3地域',
      group: ['kamiura', 'tsurumi', 'yonouzu', 'kamae']
    },
    {
      id: 'mountain_flowers',
      name: '山と花の恵みセット',
      score: 300,
      condition: '弥生・本匠・直川・宇目 のうち異なる3地域',
      group: ['yayoi', 'honjo', 'naokawa', 'ume']
    },
    {
      id: 'tour_de_saiki',
      name: 'ツール・ド・佐伯賞',
      score: 250,
      condition: '佐伯 ＋ 本匠 ＋ 米水津 の3組',
      required: ['saiki', 'honjo', 'yonouzu']
    },
    {
      id: 'basic',
      name: '基本セット',
      score: 100,
      condition: 'どの3地域でも3枚1組×3組を揃えれば成立'
    }
  ];

  var YAKU_MAP = {};
  YAKU_LIST.forEach(function (y) { YAKU_MAP[y.id] = y; });

  var SEA_SET = { kamiura: true, tsurumi: true, yonouzu: true, kamae: true };
  var MOUNTAIN_SET = { yayoi: true, honjo: true, naokawa: true, ume: true };

  function scoreSetCombination(sets3) {
    // sets3: array of 3 regionIds (non-wild)
    var unique = {};
    var uniqueList = [];
    for (var i = 0; i < sets3.length; i++) {
      var id = sets3[i];
      if (!unique[id]) {
        unique[id] = true;
        uniqueList.push(id);
      }
    }

    if (uniqueList.length === 1) {
      return YAKU_MAP.all_saiki;
    }

    if (unique.yayoi && unique.ume && unique.yonouzu) {
      return YAKU_MAP.hanami_scenery;
    }

    if (unique.saiki && unique.kamae) {
      return YAKU_MAP.gourmet;
    }

    if (uniqueList.length === 3) {
      var seaCount = 0;
      var mtnCount = 0;
      for (var k = 0; k < uniqueList.length; k++) {
        if (SEA_SET[uniqueList[k]]) seaCount++;
        if (MOUNTAIN_SET[uniqueList[k]]) mtnCount++;
      }
      if (seaCount === 3) return YAKU_MAP.sea_capes;
      if (mtnCount === 3) return YAKU_MAP.mountain_flowers;
    }

    if (unique.saiki && unique.honjo && unique.yonouzu) {
      return YAKU_MAP.tour_de_saiki;
    }

    return YAKU_MAP.basic;
  }

  function countTiles(tileIds) {
    var counts = {};
    for (var i = 0; i < REGION_IDS.length; i++) counts[REGION_IDS[i]] = 0;
    var wilds = 0;
    for (var j = 0; j < tileIds.length; j++) {
      var id = tileIds[j];
      if (Tiles.isWildTile(id)) wilds++;
      else counts[id] = (counts[id] || 0) + 1;
    }
    return { counts: counts, wilds: wilds };
  }

  function checkNineRegions(concealed, melds) {
    if (melds.length !== 0 || concealed.length !== 9) return null;
    var seen = {};
    var uniqueRegions = 0;
    var wilds = 0;
    for (var i = 0; i < concealed.length; i++) {
      var id = concealed[i];
      if (Tiles.isWildTile(id)) {
        wilds++;
      } else {
        if (seen[id]) return null;
        seen[id] = true;
        uniqueRegions++;
      }
    }
    if (uniqueRegions + wilds === 9) {
      return {
        yaku: YAKU_MAP.nine_regions,
        sets: REGION_IDS.slice(),
        isNineRegions: true
      };
    }
    return null;
  }

  function evaluateWin(concealed, melds, opts) {
    var meldList = Array.isArray(melds) ? melds : [];
    var options = opts || {};
    var totalCount = concealed.length + meldList.length * 3;
    if (totalCount !== 9) {
      return { isWin: false };
    }

    var best = null;

    // 1. Check Nine Regions (no melds)
    var nine = checkNineRegions(concealed, meldList);
    if (nine) {
      best = nine;
    }

    // 2. Check 3 x 3 sets
    var parsed = countTiles(concealed);
    var counts = parsed.counts;
    var wilds = parsed.wilds;

    var minWildsNeeded = 0;
    var baseSets = meldList.map(function (m) { return m.tileId; });

    for (var i = 0; i < REGION_IDS.length; i++) {
      var rid = REGION_IDS[i];
      var c = counts[rid];
      var rem = c % 3;
      var need = rem === 0 ? 0 : (3 - rem);
      minWildsNeeded += need;
      var setCount = (c + need) / 3;
      for (var s = 0; s < setCount; s++) {
        baseSets.push(rid);
      }
    }

    if (minWildsNeeded <= wilds) {
      var remWilds = wilds - minWildsNeeded;
      if (remWilds % 3 === 0) {
        var extraSets = remWilds / 3;
        var candidates = [];

        function assignExtra(remaining, startIdx, current) {
          if (remaining === 0) {
            candidates.push(current.slice());
            return;
          }
          for (var r = startIdx; r < REGION_IDS.length; r++) {
            current.push(REGION_IDS[r]);
            assignExtra(remaining - 1, r, current);
            current.pop();
          }
        }

        assignExtra(extraSets, 0, baseSets.slice());

        for (var cIdx = 0; cIdx < candidates.length; cIdx++) {
          var candSets = candidates[cIdx];
          if (candSets.length !== 3) continue;
          var yaku = scoreSetCombination(candSets);
          if (!best || yaku.score > best.yaku.score) {
            best = {
              yaku: yaku,
              sets: candSets.slice().sort(function (a, b) {
                return REGION_IDS.indexOf(a) - REGION_IDS.indexOf(b);
              }),
              isNineRegions: false
            };
          }
        }
      }
    }

    if (!best) return { isWin: false };

    var riichiBonus = options.isRiichi ? 50 : 0;
    return {
      isWin: true,
      yaku: best.yaku,
      baseScore: best.yaku.score,
      riichiBonus: riichiBonus,
      totalScore: best.yaku.score + riichiBonus,
      sets: best.sets,
      isNineRegions: best.isNineRegions
    };
  }

  function getWaitingTiles(concealed8, melds) {
    var meldList = Array.isArray(melds) ? melds : [];
    if (concealed8.length + meldList.length * 3 !== 8) return [];
    var waits = [];
    for (var i = 0; i < Tiles.ALL_TILES.length; i++) {
      var candidate = Tiles.ALL_TILES[i].id;
      var res = evaluateWin(concealed8.concat([candidate]), meldList);
      if (res.isWin) {
        waits.push({
          tileId: candidate,
          yaku: res.yaku,
          baseScore: res.baseScore
        });
      }
    }
    return waits;
  }

  function getRiichiDiscardIndices(concealed9, melds) {
    var meldList = Array.isArray(melds) ? melds : [];
    var indices = [];
    for (var i = 0; i < concealed9.length; i++) {
      var sub = concealed9.slice(0, i).concat(concealed9.slice(i + 1));
      if (getWaitingTiles(sub, meldList).length > 0) {
        indices.push(i);
      }
    }
    return indices;
  }

  function getTileNamesText(ids) {
    return ids.map(function (id) { return Tiles.getTileInfo(id).name; }).join('・');
  }

  NS.Yaku = {
    YAKU_LIST: YAKU_LIST,
    YAKU_MAP: YAKU_MAP,
    evaluateWin: evaluateWin,
    getWaitingTiles: getWaitingTiles,
    getRiichiDiscardIndices: getRiichiDiscardIndices,
    countTiles: countTiles,
    getTileNamesText: getTileNamesText
  };
})(window);
