(function (global) {
  'use strict';

  var NS = (global.SaikiDonjara = global.SaikiDonjara || {});
  var Tiles = NS.Tiles;
  var REGION_IDS = Tiles.REGION_IDS;
  var NORMAL_IDS = Tiles.NORMAL_IDS;

  var SHAPE_LABELS = {
    '3-3-3': '3-3-3',
    '4-3-2': '4-3-2',
    '3-2-2-2': '3-2-2-2',
    'nine_regions': '九地域制覇'
  };

  var YAKU_LIST = [
    {
      id: 'all_saiki',
      name: 'オール佐伯（一色）',
      score: 1000,
      shapeHint: '3-3-3',
      condition: '同じ種類1つだけで9枚すべて揃える（オールマイティ代用可）',
      isSpecial: true
    },
    {
      id: 'nine_regions',
      name: '九地域制覇',
      score: 800,
      shapeHint: '九地域制覇',
      condition: 'ポンなしで旧9地域牌すべてを1枚ずつ揃える（オールマイティ代用可）',
      isSpecial: true
    },
    {
      id: 'sea_capes_quartet',
      name: '海と岬カルテット',
      score: 500,
      shapeHint: '3-2-2-2',
      condition: '3-2-2-2形で 上浦 ＋ 鶴見 ＋ 米水津 ＋ 蒲江 の4地域すべてを含む',
      required: ['kamiura', 'tsurumi', 'yonouzu', 'kamae'],
      isSpecial: true
    },
    {
      id: 'mountain_flowers_quartet',
      name: '山と花の恵みカルテット',
      score: 500,
      shapeHint: '3-2-2-2',
      condition: '3-2-2-2形で 弥生 ＋ 本匠 ＋ 直川 ＋ 宇目 の4地域すべてを含む',
      required: ['yayoi', 'honjo', 'naokawa', 'ume'],
      isSpecial: true
    },
    {
      id: 'meibutsu_all',
      name: '佐伯グルメ三昧',
      score: 450,
      shapeHint: '3-3-3 / 4-3-2 / 3-2-2-2',
      condition: '異なる3種類以上の「名物」牌だけであがり形を完成させる',
      isSpecial: true
    },
    {
      id: 'meisho_all',
      name: '絶景・名所めぐり',
      score: 450,
      shapeHint: '3-3-3 / 4-3-2 / 3-2-2-2',
      condition: '異なる3種類以上の「名所・島」牌だけであがり形を完成させる',
      isSpecial: true
    },
    {
      id: 'ooiri_voyage',
      name: '大入島クルーズ',
      score: 400,
      shapeHint: '3-3-3 / 4-3-2 / 3-2-2-2',
      condition: '大入島 ＋ 海の地域・名所牌を2種類以上含む',
      isSpecial: true
    },
    {
      id: 'hanami_scenery',
      name: 'お花見と絶景セット',
      score: 350,
      shapeHint: '3-3-3 / 4-3-2 / 3-2-2-2',
      condition: '弥生 ＋ 宇目 ＋ 米水津 を含む',
      required: ['yayoi', 'ume', 'yonouzu']
    },
    {
      id: 'gourmet',
      name: 'グルメ・特産セット',
      score: 350,
      shapeHint: '3-3-3 / 4-3-2 / 3-2-2-2',
      condition: '佐伯 ＋ 蒲江 ＋ 任意牌を含む',
      required: ['saiki', 'kamae']
    },
    {
      id: 'saiki_combo',
      name: '佐伯満喫セット',
      score: 350,
      shapeHint: '3-3-3 / 4-3-2 / 3-2-2-2',
      condition: '佐伯 ＋ 佐伯代表名物（ごまだし・佐伯寿司・ラーメン等）を含む'
    },
    {
      id: 'sea_capes',
      name: '海と岬セット',
      score: 300,
      shapeHint: '3-3-3 / 4-3-2 / 3-2-2-2',
      condition: '上浦・鶴見・米水津・蒲江 のうち異なる3地域以上',
      group: ['kamiura', 'tsurumi', 'yonouzu', 'kamae']
    },
    {
      id: 'mountain_flowers',
      name: '山と花の恵みセット',
      score: 300,
      shapeHint: '3-3-3 / 4-3-2 / 3-2-2-2',
      condition: '弥生・本匠・直川・宇目 のうち異なる3地域以上',
      group: ['yayoi', 'honjo', 'naokawa', 'ume']
    },
    {
      id: 'tour_de_saiki',
      name: 'ツール・ド・佐伯賞',
      score: 250,
      shapeHint: '3-3-3 / 4-3-2 / 3-2-2-2',
      condition: '佐伯 ＋ 本匠 ＋ 米水津 を含む',
      required: ['saiki', 'honjo', 'yonouzu']
    },
    {
      id: 'quartet_basic',
      name: '四地域カルテット',
      score: 200,
      shapeHint: '3-2-2-2',
      condition: '同じ牌3枚 ＋ 別の牌2枚×3種（計9枚）で成立'
    },
    {
      id: 'oshi_basic',
      name: '推し地域セット',
      score: 150,
      shapeHint: '4-3-2',
      condition: '同じ牌4枚 ＋ 別の牌3枚 ＋ 別の牌2枚（計9枚）で成立'
    },
    {
      id: 'basic',
      name: '王道セット',
      score: 100,
      shapeHint: '3-3-3',
      condition: 'どの3種でも3枚1組×3組（計9枚）を揃えれば成立'
    }
  ];

  var YAKU_MAP = {};
  YAKU_LIST.forEach(function (y) { YAKU_MAP[y.id] = y; });

  var SEA_SET = { kamiura: true, tsurumi: true, yonouzu: true, kamae: true };
  var SEA_ALL_SET = {
    kamiura: true, tsurumi: true, yonouzu: true, kamae: true,
    s_motozaru: true, s_hatozu: true, s_oshima: true, s_hazama: true,
    s_mizunoko: true, s_joyara: true, s_ajisai: true
  };
  var MOUNTAIN_SET = { yayoi: true, honjo: true, naokawa: true, ume: true };
  var SAIKI_SIGNATURE_MEIBUTSU = {
    m_gomadashi: true, m_sushi: true, m_ramen: true,
    m_kujaku: true, m_yukinko: true, m_kaisendon: true
  };

  var ORDER_MAP = {};
  NORMAL_IDS.forEach(function (id, idx) { ORDER_MAP[id] = idx; });

  function scoreSetCombination(regionList, shape) {
    var unique = {};
    var uniqueList = [];
    for (var i = 0; i < regionList.length; i++) {
      var id = regionList[i];
      if (!unique[id]) {
        unique[id] = true;
        uniqueList.push(id);
      }
    }

    if (shape === '3-3-3' && uniqueList.length === 1) {
      return YAKU_MAP.all_saiki;
    }

    var seaCount = 0;
    var seaAllCount = 0;
    var mtnCount = 0;
    var allMeibutsu = uniqueList.length >= 3;
    var allMeisho = uniqueList.length >= 3;
    var hasSaikiSig = false;

    for (var k = 0; k < uniqueList.length; k++) {
      var uid = uniqueList[k];
      if (SEA_SET[uid]) seaCount++;
      if (SEA_ALL_SET[uid]) seaAllCount++;
      if (MOUNTAIN_SET[uid]) mtnCount++;
      if (!Tiles.isMeibutsuTile(uid)) allMeibutsu = false;
      if (!Tiles.isMeishoTile(uid)) allMeisho = false;
      if (SAIKI_SIGNATURE_MEIBUTSU[uid]) hasSaikiSig = true;
    }

    if (seaCount === 4) {
      return YAKU_MAP.sea_capes_quartet;
    }
    if (mtnCount === 4) {
      return YAKU_MAP.mountain_flowers_quartet;
    }
    if (allMeibutsu) {
      return YAKU_MAP.meibutsu_all;
    }
    if (allMeisho) {
      return YAKU_MAP.meisho_all;
    }
    if (unique.s_ooiri && seaAllCount >= 2) {
      return YAKU_MAP.ooiri_voyage;
    }
    if (unique.yayoi && unique.ume && unique.yonouzu) {
      return YAKU_MAP.hanami_scenery;
    }
    if (unique.saiki && unique.kamae) {
      return YAKU_MAP.gourmet;
    }
    if (unique.saiki && hasSaikiSig) {
      return YAKU_MAP.saiki_combo;
    }
    if (seaCount >= 3) {
      return YAKU_MAP.sea_capes;
    }
    if (mtnCount >= 3) {
      return YAKU_MAP.mountain_flowers;
    }
    if (unique.saiki && unique.honjo && unique.yonouzu) {
      return YAKU_MAP.tour_de_saiki;
    }

    if (shape === '3-2-2-2') {
      return YAKU_MAP.quartet_basic;
    }
    if (shape === '4-3-2') {
      return YAKU_MAP.oshi_basic;
    }
    return YAKU_MAP.basic;
  }

  function countTiles(tileIds) {
    var counts = {};
    for (var i = 0; i < NORMAL_IDS.length; i++) counts[NORMAL_IDS[i]] = 0;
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
        if (!Tiles.isRegionTile(id)) return null;
        if (seen[id]) return null;
        seen[id] = true;
        uniqueRegions++;
      }
    }
    if (uniqueRegions + wilds === 9) {
      return {
        yaku: YAKU_MAP.nine_regions,
        shape: 'nine_regions',
        sets: REGION_IDS.slice(),
        isNineRegions: true
      };
    }
    return null;
  }

  function sortTileList(list) {
    return list.slice().sort(function (a, b) {
      return (ORDER_MAP[a] ?? 99) - (ORDER_MAP[b] ?? 99);
    });
  }

  function checkClassic333(counts, wilds, meldList, poolIds) {
    var minWildsNeeded = 0;
    var baseSets = meldList.map(function (m) { return m.tileId; });

    for (var i = 0; i < NORMAL_IDS.length; i++) {
      var rid = NORMAL_IDS[i];
      var c = counts[rid];
      if (!c) continue;
      var rem = c % 3;
      var need = rem === 0 ? 0 : (3 - rem);
      minWildsNeeded += need;
      var setCount = (c + need) / 3;
      for (var s = 0; s < setCount; s++) {
        baseSets.push(rid);
      }
    }

    if (minWildsNeeded > wilds) return null;
    var remWilds = wilds - minWildsNeeded;
    if (remWilds % 3 !== 0) return null;

    var extraSets = remWilds / 3;
    var best = null;
    var candPool = (Array.isArray(poolIds) && poolIds.length > 0) ? poolIds : NORMAL_IDS;

    function assignExtra(remaining, startIdx, current) {
      if (remaining === 0) {
        if (current.length !== 3) return;
        var yaku = scoreSetCombination(current, '3-3-3');
        if (!best || yaku.score > best.yaku.score) {
          best = {
            yaku: yaku,
            shape: '3-3-3',
            sets: sortTileList(current),
            isNineRegions: false
          };
        }
        return;
      }
      for (var r = startIdx; r < candPool.length; r++) {
        current.push(candPool[r]);
        assignExtra(remaining - 1, r, current);
        current.pop();
      }
    }

    assignExtra(extraSets, 0, baseSets.slice());
    return best;
  }

  function checkDistinctShape(shapeName, targetSlots, counts, wilds, meldList, poolIds) {
    var remainingSlots = targetSlots.slice();
    var usedRegions = {};
    var lockedRegions = [];

    for (var m = 0; m < meldList.length; m++) {
      var mId = meldList[m].tileId;
      if (usedRegions[mId]) return null;
      var slotIdx = remainingSlots.indexOf(3);
      if (slotIdx < 0) return null;
      remainingSlots.splice(slotIdx, 1);
      usedRegions[mId] = true;
      lockedRegions.push(mId);
    }

    var active = [];
    for (var i = 0; i < NORMAL_IDS.length; i++) {
      var rid = NORMAL_IDS[i];
      if (counts[rid] > 0) {
        if (usedRegions[rid]) return null;
        active.push({ id: rid, count: counts[rid] });
      }
    }

    if (active.length > remainingSlots.length) return null;

    var slotCount = remainingSlots.length;
    var slotUsed = [];
    var slotRegion = [];
    for (var z = 0; z < slotCount; z++) {
      slotUsed.push(false);
      slotRegion.push(null);
    }

    var candPool = (Array.isArray(poolIds) && poolIds.length > 0) ? poolIds : NORMAL_IDS;
    var best = null;

    function fillEmptySlots(sIdx, chosenRegions, usedMap) {
      if (sIdx === slotCount) {
        var allRegs = lockedRegions.concat(chosenRegions);
        var yaku = scoreSetCombination(allRegs, shapeName);
        if (!best || yaku.score > best.yaku.score) {
          best = {
            yaku: yaku,
            shape: shapeName,
            sets: sortTileList(allRegs),
            isNineRegions: false
          };
        }
        return;
      }
      if (slotRegion[sIdx] !== null) {
        chosenRegions.push(slotRegion[sIdx]);
        fillEmptySlots(sIdx + 1, chosenRegions, usedMap);
        chosenRegions.pop();
        return;
      }
      for (var r = 0; r < candPool.length; r++) {
        var cand = candPool[r];
        if (usedMap[cand]) continue;
        usedMap[cand] = true;
        chosenRegions.push(cand);
        fillEmptySlots(sIdx + 1, chosenRegions, usedMap);
        chosenRegions.pop();
        delete usedMap[cand];
      }
    }

    function assignActive(aIdx, wildsUsed) {
      if (aIdx === active.length) {
        var usedCopy = {};
        var keys = Object.keys(usedRegions);
        for (var k = 0; k < keys.length; k++) {
          usedCopy[keys[k]] = true;
        }
        fillEmptySlots(0, [], usedCopy);
        return;
      }
      var item = active[aIdx];
      var triedSizes = {};
      for (var s = 0; s < slotCount; s++) {
        if (slotUsed[s]) continue;
        var sz = remainingSlots[s];
        if (sz < item.count) continue;
        if (triedSizes[sz]) continue;
        var need = sz - item.count;
        if (wildsUsed + need > wilds) continue;
        triedSizes[sz] = true;
        slotUsed[s] = true;
        slotRegion[s] = item.id;
        usedRegions[item.id] = true;
        assignActive(aIdx + 1, wildsUsed + need);
        delete usedRegions[item.id];
        slotRegion[s] = null;
        slotUsed[s] = false;
      }
    }

    assignActive(0, 0);
    return best;
  }

  function consider(currentBest, candidate) {
    if (!candidate) return currentBest;
    if (!currentBest || candidate.yaku.score > currentBest.yaku.score) {
      return candidate;
    }
    return currentBest;
  }

  function evaluateWin(concealed, melds, opts) {
    var meldList = Array.isArray(melds) ? melds : [];
    var options = opts || {};
    var totalCount = concealed.length + meldList.length * 3;
    if (totalCount !== 9) {
      return { isWin: false };
    }

    var poolIds = (Array.isArray(options.poolIds) && options.poolIds.length > 0)
      ? options.poolIds
      : NORMAL_IDS;

    var parsed = countTiles(concealed);
    var counts = parsed.counts;
    var wilds = parsed.wilds;

    var best = null;

    best = consider(best, checkNineRegions(concealed, meldList));
    best = consider(best, checkClassic333(counts, wilds, meldList, poolIds));
    best = consider(best, checkDistinctShape('4-3-2', [4, 3, 2], counts, wilds, meldList, poolIds));
    best = consider(best, checkDistinctShape('3-2-2-2', [3, 2, 2, 2], counts, wilds, meldList, poolIds));

    if (!best) return { isWin: false };

    var riichiBonus = options.isRiichi ? 50 : 0;
    return {
      isWin: true,
      yaku: best.yaku,
      shape: best.shape,
      shapeLabel: SHAPE_LABELS[best.shape] || best.shape,
      baseScore: best.yaku.score,
      riichiBonus: riichiBonus,
      totalScore: best.yaku.score + riichiBonus,
      sets: best.sets,
      isNineRegions: best.isNineRegions
    };
  }

  function getWaitingTiles(concealed8, melds, poolOpts) {
    var meldList = Array.isArray(melds) ? melds : [];
    if (concealed8.length + meldList.length * 3 !== 8) return [];

    var normalPool = NORMAL_IDS;
    var includeWild = true;
    var evalOpts = {};

    if (Array.isArray(poolOpts) && poolOpts.length > 0) {
      normalPool = poolOpts;
      evalOpts.poolIds = poolOpts;
    } else if (poolOpts && typeof poolOpts === 'object') {
      if (Array.isArray(poolOpts.tileIds) && poolOpts.tileIds.length > 0) {
        normalPool = poolOpts.tileIds;
        evalOpts.poolIds = poolOpts.tileIds;
      }
      if (poolOpts.includeWild === false) {
        includeWild = false;
      }
    }

    var candidates = includeWild ? normalPool.concat(Tiles.WILD_IDS) : normalPool;
    var waits = [];
    for (var i = 0; i < candidates.length; i++) {
      var candidate = candidates[i];
      var res = evaluateWin(concealed8.concat([candidate]), meldList, evalOpts);
      if (res.isWin) {
        waits.push({
          tileId: candidate,
          yaku: res.yaku,
          shape: res.shape,
          shapeLabel: res.shapeLabel,
          baseScore: res.baseScore
        });
      }
    }
    return waits;
  }

  function getRiichiDiscardIndices(concealed9, melds, poolOpts) {
    var meldList = Array.isArray(melds) ? melds : [];
    var indices = [];
    for (var i = 0; i < concealed9.length; i++) {
      var sub = concealed9.slice(0, i).concat(concealed9.slice(i + 1));
      if (getWaitingTiles(sub, meldList, poolOpts).length > 0) {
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
    SHAPE_LABELS: SHAPE_LABELS,
    evaluateWin: evaluateWin,
    getWaitingTiles: getWaitingTiles,
    getRiichiDiscardIndices: getRiichiDiscardIndices,
    countTiles: countTiles,
    getTileNamesText: getTileNamesText
  };
})(window);
