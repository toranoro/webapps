/* 麻雀牌定義・インラインSVG描画・マッチ判定モジュール */
(function (global) {
  'use strict';

  var PaiPuzzle = global.PaiPuzzle = global.PaiPuzzle || {};

  var KANJI_NUM = ['', '一', '二', '三', '四', '五', '六', '七', '八', '九'];
  var WINDS = [
    { code: 'w1', label: '東', rank: 1 },
    { code: 'w2', label: '南', rank: 2 },
    { code: 'w3', label: '西', rank: 3 },
    { code: 'w4', label: '北', rank: 4 }
  ];
  var DRAGONS = [
    { code: 'd1', label: '白', rank: 1 },
    { code: 'd2', label: '發', rank: 2 },
    { code: 'd3', label: '中', rank: 3 }
  ];
  var FLOWERS = [
    { code: 'f1', label: '梅', rank: 1, color: '#d83b7a', accent: '#f9a8c9' },
    { code: 'f2', label: '蘭', rank: 2, color: '#8e44ad', accent: '#d2b4de' },
    { code: 'f3', label: '菊', rank: 3, color: '#d97706', accent: '#fcd34d' },
    { code: 'f4', label: '竹', rank: 4, color: '#15803d', accent: '#86efac' }
  ];
  var SEASONS = [
    { code: 'q1', label: '春', rank: 1, color: '#e11d48', accent: '#fda4af' },
    { code: 'q2', label: '夏', rank: 2, color: '#0284c7', accent: '#7dd3fc' },
    { code: 'q3', label: '秋', rank: 3, color: '#c2410c', accent: '#fdba74' },
    { code: 'q4', label: '冬', rank: 4, color: '#334155', accent: '#cbd5e1' }
  ];

  var svgCache = Object.create(null);

  function buildDeckDefs() {
    var defs = [];
    var r, c;
    for (r = 1; r <= 9; r++) {
      defs.push({ code: 'm' + r, suit: 'man', rank: r, label: KANJI_NUM[r] + '萬', matchGroup: 'm' + r, count: 4 });
    }
    for (r = 1; r <= 9; r++) {
      defs.push({ code: 'p' + r, suit: 'pin', rank: r, label: r + '筒', matchGroup: 'p' + r, count: 4 });
    }
    for (r = 1; r <= 9; r++) {
      defs.push({ code: 's' + r, suit: 'sou', rank: r, label: r + '索', matchGroup: 's' + r, count: 4 });
    }
    for (c = 0; c < WINDS.length; c++) {
      defs.push({ code: WINDS[c].code, suit: 'wind', rank: WINDS[c].rank, label: WINDS[c].label, matchGroup: WINDS[c].code, count: 4 });
    }
    for (c = 0; c < DRAGONS.length; c++) {
      defs.push({ code: DRAGONS[c].code, suit: 'dragon', rank: DRAGONS[c].rank, label: DRAGONS[c].label, matchGroup: DRAGONS[c].code, count: 4 });
    }
    for (c = 0; c < FLOWERS.length; c++) {
      defs.push({ code: FLOWERS[c].code, suit: 'flower', rank: FLOWERS[c].rank, label: '花・' + FLOWERS[c].label, matchGroup: 'flower', count: 1 });
    }
    for (c = 0; c < SEASONS.length; c++) {
      defs.push({ code: SEASONS[c].code, suit: 'season', rank: SEASONS[c].rank, label: '季・' + SEASONS[c].label, matchGroup: 'season', count: 1 });
    }
    return defs;
  }

  var ALL_DEFS = buildDeckDefs();
  var DEF_BY_CODE = Object.create(null);
  ALL_DEFS.forEach(function (d) { DEF_BY_CODE[d.code] = d; });

  function shuffleArray(arr) {
    for (var i = arr.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var tmp = arr[i];
      arr[i] = arr[j];
      arr[j] = tmp;
    }
    return arr;
  }

  function createFullDeck() {
    var deck = [];
    for (var i = 0; i < ALL_DEFS.length; i++) {
      var d = ALL_DEFS[i];
      for (var k = 0; k < d.count; k++) {
        deck.push({
          code: d.code,
          suit: d.suit,
          rank: d.rank,
          label: d.label,
          matchGroup: d.matchGroup
        });
      }
    }
    return deck;
  }

  /* 全144枚を72ペアに分割し、指定ペア数ぶんバランスよく返す */
  function pickPairs(pairCount) {
    var allPairs = [];
    var i, r;

    for (r = 1; r <= 9; r++) {
      var m = DEF_BY_CODE['m' + r];
      allPairs.push([{ code: m.code, suit: m.suit, rank: m.rank, label: m.label, matchGroup: m.matchGroup },
                     { code: m.code, suit: m.suit, rank: m.rank, label: m.label, matchGroup: m.matchGroup }]);
      allPairs.push([{ code: m.code, suit: m.suit, rank: m.rank, label: m.label, matchGroup: m.matchGroup },
                     { code: m.code, suit: m.suit, rank: m.rank, label: m.label, matchGroup: m.matchGroup }]);

      var p = DEF_BY_CODE['p' + r];
      allPairs.push([{ code: p.code, suit: p.suit, rank: p.rank, label: p.label, matchGroup: p.matchGroup },
                     { code: p.code, suit: p.suit, rank: p.rank, label: p.label, matchGroup: p.matchGroup }]);
      allPairs.push([{ code: p.code, suit: p.suit, rank: p.rank, label: p.label, matchGroup: p.matchGroup },
                     { code: p.code, suit: p.suit, rank: p.rank, label: p.label, matchGroup: p.matchGroup }]);

      var s = DEF_BY_CODE['s' + r];
      allPairs.push([{ code: s.code, suit: s.suit, rank: s.rank, label: s.label, matchGroup: s.matchGroup },
                     { code: s.code, suit: s.suit, rank: s.rank, label: s.label, matchGroup: s.matchGroup }]);
      allPairs.push([{ code: s.code, suit: s.suit, rank: s.rank, label: s.label, matchGroup: s.matchGroup },
                     { code: s.code, suit: s.suit, rank: s.rank, label: s.label, matchGroup: s.matchGroup }]);
    }

    for (i = 0; i < WINDS.length; i++) {
      var w = DEF_BY_CODE[WINDS[i].code];
      allPairs.push([{ code: w.code, suit: w.suit, rank: w.rank, label: w.label, matchGroup: w.matchGroup },
                     { code: w.code, suit: w.suit, rank: w.rank, label: w.label, matchGroup: w.matchGroup }]);
      allPairs.push([{ code: w.code, suit: w.suit, rank: w.rank, label: w.label, matchGroup: w.matchGroup },
                     { code: w.code, suit: w.suit, rank: w.rank, label: w.label, matchGroup: w.matchGroup }]);
    }

    for (i = 0; i < DRAGONS.length; i++) {
      var dr = DEF_BY_CODE[DRAGONS[i].code];
      allPairs.push([{ code: dr.code, suit: dr.suit, rank: dr.rank, label: dr.label, matchGroup: dr.matchGroup },
                     { code: dr.code, suit: dr.suit, rank: dr.rank, label: dr.label, matchGroup: dr.matchGroup }]);
      allPairs.push([{ code: dr.code, suit: dr.suit, rank: dr.rank, label: dr.label, matchGroup: dr.matchGroup },
                     { code: dr.code, suit: dr.suit, rank: dr.rank, label: dr.label, matchGroup: dr.matchGroup }]);
    }

    var fl = shuffleArray(FLOWERS.map(function (x) {
      var d = DEF_BY_CODE[x.code];
      return { code: d.code, suit: d.suit, rank: d.rank, label: d.label, matchGroup: d.matchGroup };
    }));
    allPairs.push([fl[0], fl[1]]);
    allPairs.push([fl[2], fl[3]]);

    var se = shuffleArray(SEASONS.map(function (x) {
      var d = DEF_BY_CODE[x.code];
      return { code: d.code, suit: d.suit, rank: d.rank, label: d.label, matchGroup: d.matchGroup };
    }));
    allPairs.push([se[0], se[1]]);
    allPairs.push([se[2], se[3]]);

    if (pairCount >= allPairs.length) {
      return shuffleArray(allPairs).slice(0, pairCount);
    }

    /* 少ない枚数のときは種別が偏らないようにシャッフルして抽出 */
    shuffleArray(allPairs);
    return allPairs.slice(0, pairCount);
  }

  function canMatch(tileA, tileB) {
    if (!tileA || !tileB) return false;
    if (tileA.id === tileB.id) return false;
    return tileA.matchGroup === tileB.matchGroup;
  }

  function cornerBadge(text, color) {
    return '<text x="6.5" y="13.5" font-size="11" font-weight="800" font-family="system-ui, sans-serif" fill="' +
      color + '" opacity="0.88">' + text + '</text>';
  }

  function renderMan(rank) {
    var numColor = '#1c2530';
    var wanColor = '#c1272d';
    var numeral = KANJI_NUM[rank];
    return (
      cornerBadge(String(rank), '#9b1c1c') +
      '<text x="32" y="38" text-anchor="middle" font-size="30" font-weight="900" ' +
      'font-family="Hiragino Mincho ProN, Yu Mincho, Noto Serif JP, serif" fill="' + numColor + '">' + numeral + '</text>' +
      '<text x="32" y="72" text-anchor="middle" font-size="31" font-weight="900" ' +
      'font-family="Hiragino Mincho ProN, Yu Mincho, Noto Serif JP, serif" fill="' + wanColor + '">萬</text>'
    );
  }

  function pinDot(cx, cy, r, color) {
    if (r >= 13) {
      return (
        '<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="#15616d" stroke="#0d3b43" stroke-width="1.4"/>' +
        '<circle cx="' + cx + '" cy="' + cy + '" r="' + (r - 3.6) + '" fill="#fffdf7" stroke="#c1272d" stroke-width="2.1"/>' +
        '<circle cx="' + cx + '" cy="' + cy + '" r="' + (r - 7.8) + '" fill="#1f7a3e"/>' +
        '<circle cx="' + cx + '" cy="' + cy + '" r="3.2" fill="#c1272d"/>' +
        '<circle cx="' + (cx - 6) + '" cy="' + (cy - 6) + '" r="1.5" fill="#fffdf7"/>' +
        '<circle cx="' + (cx + 6) + '" cy="' + (cy - 6) + '" r="1.5" fill="#fffdf7"/>' +
        '<circle cx="' + (cx - 6) + '" cy="' + (cy + 6) + '" r="1.5" fill="#fffdf7"/>' +
        '<circle cx="' + (cx + 6) + '" cy="' + (cy + 6) + '" r="1.5" fill="#fffdf7"/>'
      );
    }
    return (
      '<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="' + color + '"/>' +
      '<circle cx="' + cx + '" cy="' + cy + '" r="' + (r * 0.56).toFixed(1) + '" fill="none" stroke="#fffdf7" stroke-width="1.8"/>' +
      '<circle cx="' + cx + '" cy="' + cy + '" r="' + (r * 0.22).toFixed(1) + '" fill="#fffdf7"/>'
    );
  }

  function renderPin(rank) {
    var BLUE = '#1d4f8c';
    var GREEN = '#1b7a43';
    var RED = '#c1272d';
    var dots = {
      1: [[32, 44, 17, RED]],
      2: [[32, 26, 10.5, GREEN], [32, 60, 10.5, BLUE]],
      3: [[20, 22, 8.2, BLUE], [32, 44, 8.2, RED], [44, 66, 8.2, GREEN]],
      4: [[21, 27, 9.2, BLUE], [43, 27, 9.2, GREEN], [21, 60, 9.2, GREEN], [43, 60, 9.2, BLUE]],
      5: [[19, 23, 8.0, BLUE], [45, 23, 8.0, GREEN], [32, 44, 8.0, RED], [19, 65, 8.0, GREEN], [45, 65, 8.0, BLUE]],
      6: [[21, 22, 8.0, GREEN], [43, 22, 8.0, GREEN], [21, 46, 8.0, RED], [43, 46, 8.0, RED], [21, 66, 8.0, RED], [43, 66, 8.0, RED]],
      7: [[18, 19, 6.8, GREEN], [32, 25, 6.8, GREEN], [46, 31, 6.8, GREEN], [21, 49, 7.2, RED], [43, 49, 7.2, RED], [21, 67, 7.2, RED], [43, 67, 7.2, RED]],
      8: [[21, 18, 6.8, BLUE], [43, 18, 6.8, BLUE], [21, 35, 6.8, BLUE], [43, 35, 6.8, BLUE], [21, 52, 6.8, BLUE], [43, 52, 6.8, BLUE], [21, 69, 6.8, BLUE], [43, 69, 6.8, BLUE]],
      9: [[17, 22, 6.6, BLUE], [32, 22, 6.6, BLUE], [47, 22, 6.6, BLUE],
          [17, 44, 6.6, RED], [32, 44, 6.6, RED], [47, 44, 6.6, RED],
          [17, 66, 6.6, GREEN], [32, 66, 6.6, GREEN], [47, 66, 6.6, GREEN]]
    };
    var s = cornerBadge(String(rank), '#1d4f8c');
    var list = dots[rank] || [];
    for (var i = 0; i < list.length; i++) {
      s += pinDot(list[i][0], list[i][1], list[i][2], list[i][3]);
    }
    return s;
  }

  function bamboo(x, y, h, color, tilt) {
    var w = 6.2;
    var transform = tilt ? ' transform="rotate(' + tilt + ' ' + x + ' ' + (y + h / 2) + ')"' : '';
    var rx = x - w / 2;
    var mid = y + h / 2;
    return (
      '<g' + transform + '>' +
      '<rect x="' + rx.toFixed(1) + '" y="' + y.toFixed(1) + '" width="' + w + '" height="' + h.toFixed(1) + '" rx="3" fill="' + color + '"/>' +
      '<line x1="' + (rx - 0.8).toFixed(1) + '" y1="' + mid.toFixed(1) + '" x2="' + (rx + w + 0.8).toFixed(1) + '" y2="' + mid.toFixed(1) + '" stroke="#fffdf7" stroke-width="1.6"/>' +
      '<circle cx="' + x.toFixed(1) + '" cy="' + (y + 3.2).toFixed(1) + '" r="1.2" fill="#fffdf7"/>' +
      '<circle cx="' + x.toFixed(1) + '" cy="' + (y + h - 3.2).toFixed(1) + '" r="1.2" fill="#fffdf7"/>' +
      '</g>'
    );
  }

  function renderSou(rank) {
    var GREEN = '#1b7a43';
    var RED = '#c1272d';
    var BLUE = '#1d4f8c';
    var s = cornerBadge(String(rank), '#1b7a43');

    if (rank === 1) {
      /* 1索（鳥のシンボル） */
      return s +
        '<g transform="translate(0,3)">' +
        '<ellipse cx="32" cy="48" rx="14" ry="12" fill="#1b7a43"/>' +
        '<path d="M26 42 Q32 22 44 20 Q40 31 37 42 Z" fill="#1b7a43"/>' +
        '<path d="M20 50 Q12 62 18 70 Q28 66 32 58 Z" fill="#0f5132"/>' +
        '<path d="M35 52 Q47 62 49 71 Q38 69 32 59 Z" fill="#c1272d"/>' +
        '<path d="M25 46 Q32 42 40 48 Q33 56 24 53 Z" fill="#f59e0b"/>' +
        '<circle cx="38" cy="24" r="6.5" fill="#1b7a43"/>' +
        '<circle cx="40" cy="22.8" r="1.6" fill="#fffdf7"/>' +
        '<polygon points="44,23 51,25 44,27" fill="#c1272d"/>' +
        '<path d="M27 59 L25 70 M36 59 L38 70" stroke="#92400e" stroke-width="2.2" stroke-linecap="round"/>' +
        '</g>';
    }

    var layouts = {
      2: [[32, 18, 22, GREEN], [32, 46, 22, GREEN]],
      3: [[32, 17, 22, GREEN], [21, 45, 22, GREEN], [43, 45, 22, GREEN]],
      4: [[21, 17, 22, GREEN], [43, 17, 22, BLUE], [21, 45, 22, BLUE], [43, 45, 22, GREEN]],
      5: [[18, 17, 21, GREEN], [46, 17, 21, BLUE], [32, 32, 21, RED], [18, 47, 21, BLUE], [46, 47, 21, GREEN]],
      6: [[18, 17, 22, GREEN], [32, 17, 22, GREEN], [46, 17, 22, GREEN],
          [18, 45, 22, GREEN], [32, 45, 22, GREEN], [46, 45, 22, GREEN]],
      7: [[32, 14, 17, RED],
          [18, 34, 17, GREEN], [32, 34, 17, BLUE], [46, 34, 17, GREEN],
          [18, 54, 17, GREEN], [32, 54, 17, BLUE], [46, 54, 17, GREEN]],
      8: [[16, 16, 18, GREEN], [48, 16, 18, GREEN],
          [26, 21, 17, GREEN, -28], [38, 21, 17, GREEN, 28],
          [26, 47, 17, GREEN, 28], [38, 47, 17, GREEN, -28],
          [16, 51, 18, GREEN], [48, 51, 18, GREEN]],
      9: [[17, 14, 17, RED], [32, 14, 17, BLUE], [47, 14, 17, GREEN],
          [17, 34, 17, RED], [32, 34, 17, BLUE], [47, 34, 17, GREEN],
          [17, 54, 17, RED], [32, 54, 17, BLUE], [47, 54, 17, GREEN]]
    };

    var list = layouts[rank] || [];
    for (var i = 0; i < list.length; i++) {
      s += bamboo(list[i][0], list[i][1], list[i][2], list[i][3], list[i][4]);
    }
    return s;
  }

  function renderWind(code) {
    var map = { w1: '東', w2: '南', w3: '西', w4: '北' };
    var ch = map[code] || '?';
    return (
      cornerBadge('風', '#475569') +
      '<text x="32" y="56" text-anchor="middle" font-size="40" font-weight="900" ' +
      'font-family="Hiragino Mincho ProN, Yu Mincho, Noto Serif JP, serif" fill="#1e293b">' + ch + '</text>'
    );
  }

  function renderDragon(code) {
    if (code === 'd1') {
      /* 白（青枠） */
      return (
        '<rect x="13" y="14" width="38" height="56" rx="5" fill="none" stroke="#1d4f8c" stroke-width="3.6"/>' +
        '<rect x="18" y="19" width="28" height="46" rx="3" fill="none" stroke="#1d4f8c" stroke-width="1.6" stroke-dasharray="4 3"/>' +
        cornerBadge('白', '#1d4f8c')
      );
    }
    if (code === 'd2') {
      return (
        '<text x="32" y="57" text-anchor="middle" font-size="41" font-weight="900" ' +
        'font-family="Hiragino Mincho ProN, Yu Mincho, Noto Serif JP, serif" fill="#15803d">發</text>'
      );
    }
    return (
      '<text x="32" y="57" text-anchor="middle" font-size="41" font-weight="900" ' +
      'font-family="Hiragino Mincho ProN, Yu Mincho, Noto Serif JP, serif" fill="#c1272d">中</text>'
    );
  }

  function renderBonus(item, badgeText) {
    var petals =
      '<circle cx="32" cy="24" r="6" fill="' + item.accent + '" opacity="0.85"/>' +
      '<circle cx="43" cy="32" r="5" fill="' + item.accent + '" opacity="0.72"/>' +
      '<circle cx="21" cy="32" r="5" fill="' + item.accent + '" opacity="0.72"/>';
    if (badgeText === '季') {
      petals =
        '<rect x="12" y="14" width="40" height="56" rx="7" fill="none" stroke="' + item.accent + '" stroke-width="2.4" stroke-dasharray="5 3"/>';
    }
    return (
      petals +
      cornerBadge(badgeText, item.color) +
      '<text x="32" y="58" text-anchor="middle" font-size="34" font-weight="900" ' +
      'font-family="Hiragino Mincho ProN, Yu Mincho, Noto Serif JP, serif" fill="' + item.color + '">' + item.label + '</text>' +
      '<rect x="16" y="65" width="32" height="11" rx="5.5" fill="' + item.color + '"/>' +
      '<text x="32" y="73.5" text-anchor="middle" font-size="8.2" font-weight="700" font-family="system-ui, sans-serif" fill="#ffffff">' +
      (badgeText === '花' ? '花牌組' : '季節組') + '</text>'
    );
  }

  function getTileSvg(code) {
    if (svgCache[code]) return svgCache[code];
    var inner = '';
    var ch = code.charAt(0);
    var num = parseInt(code.slice(1), 10);

    if (ch === 'm') {
      inner = renderMan(num);
    } else if (ch === 'p') {
      inner = renderPin(num);
    } else if (ch === 's') {
      inner = renderSou(num);
    } else if (ch === 'w') {
      inner = renderWind(code);
    } else if (ch === 'd') {
      inner = renderDragon(code);
    } else if (ch === 'f') {
      inner = renderBonus(FLOWERS[num - 1], '花');
    } else if (ch === 'q') {
      inner = renderBonus(SEASONS[num - 1], '季');
    }

    var svg = '<svg class="tile-svg" viewBox="0 0 64 84" aria-hidden="true" focusable="false">' + inner + '</svg>';
    svgCache[code] = svg;
    return svg;
  }

  PaiPuzzle.Tiles = {
    ALL_DEFS: ALL_DEFS,
    DEF_BY_CODE: DEF_BY_CODE,
    createFullDeck: createFullDeck,
    pickPairs: pickPairs,
    canMatch: canMatch,
    getTileSvg: getTileSvg,
    shuffleArray: shuffleArray
  };
})(window);
