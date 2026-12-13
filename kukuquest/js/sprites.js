/* KUKU QUEST - 8-bit Pixel Sprite, Dungeon & Multi-Enemy Battle Renderer */
(function (global) {
  'use strict';

  const TEMPLATES = {
    slime: [
      '.......AA.......',
      '......AAAA......',
      '.....AABAAA.....',
      '....AAABBAAA....',
      '...AAAWWWAAAA...',
      '..AAAWKWWKWAAA..',
      '..AAAWWWWWWAAA..',
      '.AAAAWWKKWWAAAA.',
      '.AAAAAAAAAAAAAA.',
      '.AAAAACCCCAAAAA.',
      '..AAACCCCCCAAA..',
      '..AAACCCCCCAAA..',
      '...CCCCCCCCCC...',
      '....CCCCCCCC....',
      '................',
      '................'
    ],
    bird: [
      '......AAAA......',
      '.....AAWWAA.....',
      '....AAWKWAAA....',
      '..BBAAWWWWAAYY..',
      '.BBBBAAAAAAYYYY.',
      'BBBBAAAAAAAAAYY.',
      '.BBBAAACCCAAA...',
      '..BBAAACCCCAA...',
      '....AAACCCCAA...',
      '....AACCCCAA....',
      '.....AAAAAA.....',
      '.....Y....Y.....',
      '....YY....YY....',
      '...Y.Y....Y.Y...',
      '................',
      '................'
    ],
    bug: [
      '...W........W...',
      '..WWW..KK..WWW..',
      '..WCW.KYYK.WCW..',
      '...WW.YYYY.WW...',
      '.....YYKKYY.....',
      '....YYYYYYYY....',
      '...YYKKKKKKYY...',
      '...YYAAYYAAYY...',
      '...YYKKKKKKYY...',
      '....YYYYYYYY....',
      '.....KKKKKK.....',
      '......YYYY......',
      '.......KK.......',
      '.......K........',
      '................',
      '................'
    ],
    goblin: [
      '....YY....YY....',
      '...YAAY..YAAY...',
      '....AAAAAAAA....',
      '...AAWKWAAWKW...',
      '...AAAAAAAAAA...',
      '....AAKKKKAA....',
      '..BBBBAAAABBBB..',
      '.BBBBBCCCCBBBBB.',
      '.BB.BBCCCCBB.BB.',
      '.Y..BBBBBBBB..Y.',
      '....BBBBBBBB....',
      '....CCC..CCC....',
      '....CCC..CCC....',
      '...DDDD..DDDD...',
      '................',
      '................'
    ],
    fairy: [
      '.WW..........WW.',
      'WWWW..AAAA..WWWW',
      'WWCW.AAAAAA.WCWW',
      '.WWWAAWKKWAAWWW.',
      '..WWAAAAAAAAWW..',
      '....AACCCCAA....',
      '...AAACCCCAAA...',
      '..WAAACCCCAAAW..',
      '..W..ACCCCAA.W..',
      '.....AAAAAA.....',
      '.....AA..AA.....',
      '....YY....YY....',
      '...Y........Y...',
      '................',
      '................',
      '................'
    ],
    ghost: [
      '.....AAAAAA.....',
      '...AAAAAAAAAA...',
      '..AAAAAAAAAAAA..',
      '..AAWKWAAWKWAA..',
      '..AAWKWAAWKWAA..',
      '..AAAAAAAAAAAA..',
      '.AAAAAKKKKAAAAA.',
      '.AAAAAKWWKAAAAA.',
      '.AAAAAAAAAAAAAA.',
      '.AA.AAAAAAAA.AA.',
      '.AA.AAA..AAA.AA.',
      '....AA....AA....',
      '...AA......AA...',
      '..A..........A..',
      '................',
      '................'
    ],
    golem: [
      '...CCCCCCCCCC...',
      '..CCCCCCCCCCCC..',
      '..CCAAAAAAAAACC.',
      '.CCCAAKYYKAAACC.',
      '.CCCAAAAAAAAACC.',
      '.BBBBBBBBBBBBBB.',
      'BBBBCCCCCCCCBBBB',
      'BBB.CCCCCCCC.BBB',
      'BBB.CCCCCCCC.BBB',
      'BB..BBBBBBBB..BB',
      '....BBB..BBB....',
      '....CCC..CCC....',
      '...CCCC..CCCC...',
      '..DDDDD..DDDDD..',
      '................',
      '................'
    ],
    wizard: [
      '.......YY.......',
      '......YYYY......',
      '.....YYYYYY.....',
      '....AAAAAAAA....',
      '..AAAAAAAAAAAA..',
      '....AAKYYKAA....',
      '....AAKKKKAA....',
      '...BBBBBBBBBB...',
      '..BBBBCCCCBBBB..',
      '.BBBBCCCCCCBBBB.',
      '.Y.BBBCCCCBBB.Y.',
      '....BBBBBBBB....',
      '....CCCCCCCC....',
      '...DDDDDDDDDD...',
      '................',
      '................'
    ],
    dragon: [
      '.YY..........YY.',
      '..YY..AAAA..YY..',
      '...YYAAAAAAYY...',
      '..BBAAAAAAAAABB.',
      '.BBBBAAWKWAABBBB',
      'BBBBAAAAAAAAABBB',
      'BBB.AAACCCCAA.BB',
      'BB..AAACCCCAA..B',
      '....AACCCCCCAA..',
      '...AAACCCCCCAAA.',
      '...AA.CCCCCC.AA.',
      '......AA..AA....',
      '.....AAA..AAA...',
      '....YYY....YYY..',
      '................',
      '................'
    ],
    hidden_boss: [
      '......YYYY......YYYY......',
      '.....YYAAYY....YYAAYY.....',
      '....YYAAAAYY..YYAAAAYY....',
      '......AAAAAAAAAAAAAA......',
      '.....AAACCCCCCCCCAAA......',
      '....AAACCKKKKKKKKCCAA.....',
      '....AAACCKYYKKYYKCCAA.....',
      '....AAACCCCCCCCCCCCAA.....',
      '..YY..AAAAAAAAAAAAAA..YY..',
      '.YYYYBBBBBBBBBBBBBBBBYYYY.',
      '.YY.BBBBCCCCCCCCCCBBBB.YY.',
      '....BBBCCCCCCCCCCCCBBB....',
      '...BBBBCCYYYYYYYYCCBBBB...',
      '..Y.BBBCCYYKKKKYYCCBBB.Y..',
      '.Y..BBBCCCCCCCCCCCCBBB..Y.',
      '.Y...BBBBBBBBBBBBBBBB...Y.',
      '.....CCCCCCC..CCCCCCC.....',
      '.....CCCCCC....CCCCCC.....',
      '....AAAAAAA....AAAAAAA....',
      '...DDDDDDDD....DDDDDDDD...'
    ],
    maou: [
      '.YY....................YY.',
      '.YYY......AAAAAA......YYY.',
      '..YYY...AAAAAAAAAA...YYY..',
      '..BBBB.AAAAWWWWAAAA.BBBB..',
      '.BBBBBBAAWWKKKKWWAAABBBBB.',
      'BBBBBBBAAWKYKKYKWAAABBBBBB',
      'BBBBBB.AAAAAAAAAAAA.BBBBBB',
      '.BBBB..AAAKKKKKKAAA..BBBB.',
      '..BB..AAACCCCCCCCAAA..BB..',
      '.....AAAACCCCCCCCAAAA.....',
      '....BBBBCCCCCCCCCCBBBB....',
      '...BBBBBBBBBBBBBBBBBBBB...',
      '...BBB.BBBCCCCCCBBB.BBB...',
      '..YYY..BBBCCCCCCBBB..YYY..',
      '..Y....BBBBBBBBBBBB....Y..',
      '.......CCCC....CCCC.......',
      '......CCCC......CCCC......',
      '.....DDDDD......DDDDD.....',
      '....YYYYYY......YYYYYY....',
      '..........................'
    ],
    true_boss: [
      '..YY..................YY..',
      '.YYYY....WWWWWWWW....YYYY.',
      '..YYYY..WWAAAAAAWW..YYYY..',
      '.BBBBYYWWAAYYYYAAWWYYBBBB.',
      'BBBBBBWWAAYKKKKYAAWWBBBBBB',
      'BBBBBBWAAYKYYYYKYAAWBBBBBB',
      'BBBBBBWAAAKYYYYKAAAWBBBBBB',
      '.BBBB.WWAAAAAAAAAAWW.BBBB.',
      '..BB...WWCCCCCCCCWW...BB..',
      '..YY..BBBBCCCCCCCCBBBB..YY',
      '.YYYYBBBBCCCCCCCCCCBBBBYYY',
      '.YY.BBBBCCYYYYYYYYCCBBBB.Y',
      '....BBBBCCYKKKKKKYCCBBBB..',
      '...BBBBCCCYYYYYYYYCCCBBBB.',
      '..YYYY.BBBBBBBBBBBBBB.YYYY',
      '.YY....CCCCC....CCCCC...YY',
      '......CCCCCC....CCCCCC....',
      '.....AAAAAAA....AAAAAAA...',
      '....YYYYYYYY....YYYYYYYY..',
      '..........................'
    ],
    hero: [
      '.....YYYYYY.....',
      '....BBBBBBBB....',
      '....AAWWWWAA....',
      '....AAWKKWAA....',
      '....AAAAAAAA....',
      '..WCCCCCCCCCCW..',
      '.WWYCCCCCCCCYWW.',
      '....CCCCCCCC....',
      '....BBBBBBBB....',
      '....CCC..CCC....',
      '....DDD..DDD....'
    ],
    knight: [
      '....CCCCCCCC....',
      '...CCCCCCCCCC...',
      '...CCKKKKKKCC...',
      '...CCKYYYYKCC...',
      '..WCCCCCCCCCCW..',
      '.WWBBBBBBBBBBWW.',
      '.W.BBBBYYBBBB.W.',
      '....BBBBBBBB....',
      '....CCCCCCCC....',
      '....CCC..CCC....',
      '....DDD..DDD....'
    ],
    mage: [
      '......PPPP......',
      '.....PPPPPP.....',
      '...PPPPPPPPPP...',
      '....AAWWWWAA....',
      '....AAWKKWAA....',
      '...YPPPPPPPP....',
      '..YYPPPPPPPP....',
      '..Y.CCCCCCCC....',
      '....PPPPPPPP....',
      '....PPP..PPP....',
      '....DDD..DDD....'
    ],
    thief: [
      '....GGGGGGGG....',
      '...GGGGGGGGGG...',
      '....AAWWWWAA....',
      '....AAWKKWAA....',
      '....DDDDDDDD....',
      '..GGGGGGGGGGGG..',
      '..Y.GGGGGGGG.Y..',
      '....GGGGGGGG....',
      '....DDDDDDDD....',
      '....DDD..DDD....',
      '....KKK..KKK....'
    ],
    peddler: [
      '....YYYYYYYY....',
      '...YYYYYYYYYY...',
      '....AAWWWWAA....',
      '....AAWKKWAA....',
      '..DDBBBBBBBBDD..',
      '.DDDBBYYYYBBDDD.',
      '.DD.BBBBBBBB.DD.',
      '....BBBBBBBB....',
      '....DDD..DDD....',
      '....KKK..KKK....'
    ],
    temple_boss: [
      '......YYYYYY......',
      '....YYYYAAYYYY....',
      '...YYYAAAAAAYYY...',
      '..YYAAWWKKWWAAYY..',
      '..YYAAWKKKKWAAYY..',
      '...YAAACCCCAAAY...',
      '..BBBBYYYYYYBBBB..',
      '.BBBBBCCCCCCBBBBB.',
      'BBBBBBBBBBBBBBBBBB',
      'BB.BBBCCCCCCBBB.BB',
      '....AACCCCCCAA....',
      '...AAACCCCCCAAA...',
      '...YYYY....YYYY...',
      '..DDDDD....DDDDD..'
    ],
    chest: [
      '................',
      '..YYYYYYYYYYYY..',
      '.YBBBBBBBBBBBBY.',
      '.YBWWWWBBBBWWBY.',
      '.YBBBBYYYYBBBBY.',
      '.YYYYYYKKYYYYYY.',
      '.YDDDDYYYYDDDDY.',
      '.YDDDDDDDDDDDDY.',
      '.YDDDDDDDDDDDDY.',
      '.YDDDDDDDDDDDDY.',
      '.YDDDDDDDDDDDDY.',
      '.YYYYYYYYYYYYYY.',
      '..KKKKKKKKKKKK..',
      '................'
    ],
    spring: [
      '....CCCCCCCC....',
      '..CCWWWWWWWWCC..',
      '.CCWWBBBBBBWWCC.',
      '.CWBBBBAAABBBWC.',
      'CWBBAAWWWWAAABWC',
      'CWBAAWWKKWWAAAWC',
      'CWBBAAWWWWAAABWC',
      'CWBBAABBBBAAABWC',
      '.CWBBBBBBBBBBWC.',
      '.CCWBBBBBBBBWCC.',
      '..CCWWWWWWWWCC..',
      '....CCCCCCCC....'
    ],
    gate_locked: [
      '..CCCCCCCCCCCC..',
      '.CCKKKKKKKKKKCC.',
      '.CKCCCKKKKCCCKC.',
      '.CKCCCKKKKCCCKC.',
      '.CKKKKKKKKKKKKC.',
      '.CKCCKYYYYKCCKC.',
      '.CKCCKYKKYKCCKC.',
      '.CKCCKYYYYKCCKC.',
      '.CKCCCKKKKCCCKC.',
      '.CKCCCKKKKCCCKC.',
      '.CCCCCCCCCCCCCC.'
    ],
    gate_open: [
      '..YYYYYYYYYYYY..',
      '.YYWWWWWWWWWWYY.',
      '.YWCCCCCCCCCCWY.',
      '.YWCCBBBBBBCCWY.',
      '.YWCBWWWWWWBCWY.',
      '.YWCBBWWWWBBCWY.',
      '.YWCBBWWWWBBCWY.',
      '.YWCBWWWWWWBCWY.',
      '.YWCCBBBBBBCCWY.',
      '.YWCCCCCCCCCCWY.',
      '.YYYYYYYYYYYYYY.'
    ]
  };

  const TRIBE_PALETTES = {
    1: ['#2ec4ff', '#1670c8', '#7ce8ff', '#0b3870', '#ffe040'],
    2: ['#ff9c38', '#c85010', '#ffe090', '#682008', '#fff040'],
    3: ['#ffaa20', '#202028', '#a0f0ff', '#104418', '#ffe038'],
    4: ['#c07840', '#7c4018', '#e8b078', '#482008', '#ff5840'],
    5: ['#ff78d8', '#b83098', '#ffd0f8', '#681058', '#80ffff'],
    6: ['#b898ff', '#6848c0', '#e8dcff', '#382070', '#ff4070'],
    7: ['#98a8b8', '#586878', '#d8e4f0', '#303848', '#ff7020'],
    8: ['#e04060', '#881838', '#ff98b0', '#480820', '#ffe848'],
    9: ['#ff3838', '#981018', '#ffa848', '#480808', '#ffe838']
  };

  const BOSS_PALETTES = {
    hidden_boss: ['#40d8ff', '#184898', '#c0f4ff', '#0c1c48', '#ff3878'],
    maou:        ['#d82848', '#680828', '#ff8868', '#2c0410', '#ffe030'],
    true_boss:   ['#ff48f0', '#6018b8', '#ffffff', '#280858', '#ffe840'],
    temple_boss: ['#f0c038', '#8c5810', '#fff0a0', '#482808', '#40e8ff']
  };

  const HERO_PALETTE = {
    A: '#ffd2a8',
    B: '#2878e8',
    C: '#80d8ff',
    D: '#704020',
    G: '#38c858',
    P: '#a848e8',
    Y: '#ffe038',
    W: '#ffffff',
    K: '#101018',
    E: '#ff3040'
  };

  function adjustColor(hex, shift) {
    if (!shift) return hex;
    const n = parseInt(hex.slice(1), 16);
    let r = (n >> 16) & 255;
    let g = (n >> 8) & 255;
    let b = n & 255;
    if (shift % 3 === 1) {
      r = Math.min(255, Math.max(0, r + shift * 6));
      b = Math.min(255, Math.max(0, b - shift * 4));
    } else if (shift % 3 === 2) {
      g = Math.min(255, Math.max(0, g + shift * 5));
      r = Math.min(255, Math.max(0, r - shift * 3));
    } else {
      b = Math.min(255, Math.max(0, b + shift * 6));
    }
    return '#' + [r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('');
  }

  const PROP_PALETTES = {
    chest:  { Y: '#ffd838', B: '#b85c20', D: '#7c3410', W: '#fff4a8', K: '#18100c' },
    spring: { C: '#6888a8', W: '#b8f4ff', B: '#2098e8', A: '#48d8ff', K: '#ffffff' },
    gate_locked: { C: '#7888a0', K: '#181c28', Y: '#ffd040' },
    gate_open:   { Y: '#ffe038', W: '#ffffff', C: '#48d8ff', B: '#2088e8' }
  };

  function getPalette(dan, subIndex, bossType, templateKey) {
    if (PROP_PALETTES[templateKey]) {
      return PROP_PALETTES[templateKey];
    }
    if (templateKey === 'hero' || templateKey === 'knight' || templateKey === 'mage' || templateKey === 'thief' || templateKey === 'peddler') {
      return HERO_PALETTE;
    }
    let base;
    if (bossType && BOSS_PALETTES[bossType]) {
      base = BOSS_PALETTES[bossType];
    } else {
      base = TRIBE_PALETTES[dan] || TRIBE_PALETTES[1];
    }
    const shift = bossType ? 0 : ((subIndex - 1) % 5);
    return {
      A: adjustColor(base[0], shift),
      B: adjustColor(base[1], shift),
      C: adjustColor(base[2], shift),
      D: adjustColor(base[3], shift),
      Y: base[4],
      W: '#ffffff',
      K: '#101018',
      E: '#ff3040'
    };
  }

  const spriteCache = new Map();

  function getCachedSpriteCanvas(templateKey, palette, options = {}) {
    const cacheKey = `${templateKey}|${JSON.stringify(palette)}|${options.flashWhite ? 1 : 0}|${options.isAreaBoss ? 1 : 0}`;
    if (spriteCache.has(cacheKey)) return spriteCache.get(cacheKey);

    const grid = TEMPLATES[templateKey] || TEMPLATES.slime;
    const rows = grid.length;
    const cols = grid[0].length;
    const topPad = options.isAreaBoss ? 4 : 0;
    const c = document.createElement('canvas');
    c.width = cols;
    c.height = rows + topPad;
    const gctx = c.getContext('2d');
    gctx.imageSmoothingEnabled = false;

    for (let r = 0; r < rows; r++) {
      const row = grid[r];
      for (let col = 0; col < cols; col++) {
        const ch = row[col];
        if (ch === '.') continue;
        gctx.fillStyle = options.flashWhite ? '#ffffff' : (palette[ch] || '#ffffff');
        gctx.fillRect(col, r + topPad, 1, 1);
      }
    }

    if (options.isAreaBoss) {
      const crown = ['Y.YY.Y', 'YYYYYY', 'YWWWWY'];
      const cx0 = Math.floor((cols - crown[0].length) / 2);
      for (let r = 0; r < crown.length; r++) {
        for (let col = 0; col < crown[r].length; col++) {
          const ch = crown[r][col];
          if (ch === '.') continue;
          gctx.fillStyle = ch === 'Y' ? '#ffe038' : '#ffffff';
          gctx.fillRect(cx0 + col, r, 1, 1);
        }
      }
    }

    spriteCache.set(cacheKey, c);
    return c;
  }

  // Exact proportional tile-filling draw (fills boxSize cleanly on every device!)
  function drawSpriteBox(ctx, templateKey, palette, cx, cy, boxSize, options = {}) {
    const spr = getCachedSpriteCanvas(templateKey, palette, options);
    const scale = boxSize / Math.max(spr.width, spr.height);
    const dw = Math.round(spr.width * scale);
    const dh = Math.round(spr.height * scale);
    const x0 = Math.round(cx - dw / 2);
    const y0 = Math.round(cy - dh / 2);

    ctx.save();
    ctx.imageSmoothingEnabled = false;
    if (options.alpha !== undefined) ctx.globalAlpha = options.alpha;
    ctx.drawImage(spr, x0, y0, dw, dh);
    ctx.restore();
  }

  function drawSprite(ctx, templateKey, palette, cx, cy, pixelSize, options = {}) {
    const grid = TEMPLATES[templateKey] || TEMPLATES.slime;
    const boxSize = Math.max(grid.length, grid[0].length) * pixelSize;
    drawSpriteBox(ctx, templateKey, palette, cx, cy, boxSize, options);
  }

  const AREA_THEMES = {
    1: { skyTop: '#081838', skyBot: '#184880', ground: '#186828', accent: '#38a848', wall: '#205028', floor: '#0f2816' },
    2: { skyTop: '#102848', skyBot: '#3878a8', ground: '#886838', accent: '#c09858', wall: '#506880', floor: '#182436' },
    3: { skyTop: '#081c18', skyBot: '#144430', ground: '#183820', accent: '#287838', wall: '#1a4c28', floor: '#0c2014' },
    4: { skyTop: '#241418', skyBot: '#583028', ground: '#503828', accent: '#886048', wall: '#684430', floor: '#261812' },
    5: { skyTop: '#0c2040', skyBot: '#206898', ground: '#185868', accent: '#48c8d8', wall: '#285878', floor: '#0e2438' },
    6: { skyTop: '#0a0818', skyBot: '#201840', ground: '#242034', accent: '#504470', wall: '#3c3058', floor: '#141024' },
    7: { skyTop: '#1c0808', skyBot: '#581810', ground: '#342424', accent: '#ff5018', wall: '#682418', floor: '#241212' },
    8: { skyTop: '#100824', skyBot: '#381868', ground: '#241840', accent: '#9840e8', wall: '#482078', floor: '#180c2e' },
    9: { skyTop: '#18040c', skyBot: '#480818', ground: '#280c14', accent: '#c82038', wall: '#681024', floor: '#200810' },
    10: { skyTop: '#241c08', skyBot: '#685018', ground: '#483814', accent: '#f0c038', wall: '#8c6e28', floor: '#282010' }
  };

  function drawBiomeWallTile(ctx, dan, x, y, tile, r, c, theme) {
    const u = Math.max(2, Math.floor(tile / 6));
    if (dan === 1) {
      // Tall waving prairie grass & tiny flowers
      ctx.fillStyle = '#0e3014';
      ctx.fillRect(x, y, tile, tile);
      ctx.fillStyle = '#288834';
      for (let i = 0; i < 4; i++) {
        const gx = x + Math.floor((tile * (i + 0.3)) / 4.2);
        const gh = Math.floor(tile * (0.62 + ((i + r + c) % 3) * 0.1));
        ctx.fillRect(gx, y + tile - gh, u, gh);
      }
      ctx.fillStyle = '#68d850';
      ctx.fillRect(x + u, y + u, u, Math.floor(tile * 0.45));
      ctx.fillRect(x + tile - u * 2, y + u * 2, u, Math.floor(tile * 0.4));
      if ((r + c) % 3 === 0) {
        ctx.fillStyle = '#ffe860';
        ctx.fillRect(x + Math.floor(tile * 0.45), y + u * 2, u, u);
      }
    } else if (dan === 3) {
      // Dense forest canopy trees
      ctx.fillStyle = '#091f10';
      ctx.fillRect(x, y, tile, tile);
      ctx.fillStyle = '#482814';
      ctx.fillRect(x + Math.floor(tile * 0.4), y + Math.floor(tile * 0.62), Math.max(3, u), Math.floor(tile * 0.38));
      ctx.fillStyle = '#185828';
      ctx.fillRect(x + 2, y + 3, tile - 4, Math.floor(tile * 0.68));
      ctx.fillStyle = '#28903c';
      ctx.fillRect(x + 4, y + 1, tile - 8, Math.floor(tile * 0.48));
      ctx.fillStyle = '#50c858';
      ctx.fillRect(x + Math.floor(tile * 0.25), y + 2, Math.floor(tile * 0.35), u);
    } else if (dan === 2) {
      // Stratified canyon cliff rocks
      ctx.fillStyle = '#38485c';
      ctx.fillRect(x, y, tile, tile);
      ctx.fillStyle = '#607890';
      ctx.fillRect(x + 1, y + 2, tile - 2, u);
      ctx.fillStyle = '#8aa4be';
      ctx.fillRect(x + 2, y + Math.floor(tile * 0.45), tile - 4, u);
      ctx.fillStyle = '#243040';
      ctx.fillRect(x + Math.floor(tile * 0.5), y + u, 2, tile - u);
    } else if (dan === 5) {
      // Crystal hedges
      ctx.fillStyle = '#123850';
      ctx.fillRect(x, y, tile, tile);
      ctx.fillStyle = '#2888b8';
      ctx.fillRect(x + 3, y + 3, tile - 6, tile - 6);
      ctx.fillStyle = '#80f4ff';
      ctx.fillRect(x + 5, y + 2, u, Math.floor(tile * 0.55));
    } else if (dan === 7) {
      // Volcanic basalt + glowing magma cracks
      ctx.fillStyle = '#2c1412';
      ctx.fillRect(x, y, tile, tile);
      ctx.fillStyle = '#54241c';
      ctx.fillRect(x + 2, y + 2, tile - 4, tile - 4);
      ctx.fillStyle = '#ff5818';
      ctx.fillRect(x + 2, y + Math.floor(tile * 0.5), tile - 6, 2);
      ctx.fillStyle = '#ffc030';
      ctx.fillRect(x + Math.floor(tile * 0.5), y + 3, 2, Math.floor(tile * 0.55));
    } else if (dan === 8) {
      // Arcane tower rune bricks
      ctx.fillStyle = '#2c1248';
      ctx.fillRect(x, y, tile, tile);
      ctx.strokeStyle = '#6830a8';
      ctx.lineWidth = 1;
      ctx.strokeRect(x + 1, y + 1, tile - 2, tile - 2);
      ctx.fillStyle = '#d068ff';
      ctx.fillRect(x + Math.floor(tile * 0.4), y + Math.floor(tile * 0.4), u, u);
    } else if (dan === 9) {
      // Crimson Demon Castle blocks
      ctx.fillStyle = '#380814';
      ctx.fillRect(x, y, tile, tile);
      ctx.fillStyle = '#701428';
      ctx.fillRect(x + 2, y + 2, tile - 4, Math.floor(tile * 0.4));
      ctx.fillRect(x + 2, y + Math.floor(tile * 0.55), tile - 4, Math.floor(tile * 0.38));
      ctx.fillStyle = '#d82848';
      ctx.fillRect(x + 3, y + 2, u, 2);
    } else if (dan === 10) {
      // Ancient Temple golden marble pillars
      ctx.fillStyle = '#4c3a14';
      ctx.fillRect(x, y, tile, tile);
      ctx.fillStyle = '#b88e2c';
      ctx.fillRect(x + 3, y + 1, tile - 6, tile - 2);
      ctx.fillStyle = '#ffe078';
      ctx.fillRect(x + 4, y + 2, u, tile - 4);
      ctx.fillStyle = '#389048';
      if ((r + c) % 2 === 0) ctx.fillRect(x + 2, y + tile - u, u * 2, u);
    } else {
      // Fortress / Crypt stone masonry (Dan 4, 6)
      ctx.fillStyle = theme.wall;
      ctx.fillRect(x, y, tile, tile);
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.fillRect(x, y + Math.floor(tile / 2), tile, 2);
      ctx.fillRect(x + ((r % 2) * Math.floor(tile / 2)), y, 2, tile);
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      ctx.fillRect(x + 2, y + 2, tile - 4, 2);
    }
  }

  function getDungeonCamera(w, h, dungeon) {
    const tile = Math.max(28, Math.min(44, Math.floor(Math.min(w, h) / 10)));
    const worldW = dungeon.cols * tile;
    const worldH = dungeon.rows * tile;
    const heroPx = (dungeon.playerX + 0.5) * tile;
    const heroPy = (dungeon.playerY + 0.5) * tile;

    let camX = Math.round(heroPx - w / 2);
    let camY = Math.round(heroPy - h / 2);
    if (worldW <= w) {
      camX = -Math.floor((w - worldW) / 2);
    } else {
      camX = Math.max(0, Math.min(worldW - w, camX));
    }
    if (worldH <= h) {
      camY = -Math.floor((h - worldH) / 2);
    } else {
      camY = Math.max(0, Math.min(worldH - h, camY));
    }
    return { tile, camX, camY };
  }

  function drawDungeon(ctx, w, h, dungeon, heroSpriteKey, time) {
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = '#04060d';
    ctx.fillRect(0, 0, w, h);
    if (!dungeon) return;

    const theme = AREA_THEMES[dungeon.dan] || AREA_THEMES[1];
    const { tile, camX, camY } = getDungeonCamera(w, h, dungeon);

    const cStart = Math.max(0, Math.floor(camX / tile));
    const cEnd = Math.min(dungeon.cols - 1, Math.floor((camX + w) / tile));
    const rStart = Math.max(0, Math.floor(camY / tile));
    const rEnd = Math.min(dungeon.rows - 1, Math.floor((camY + h) / tile));

    for (let r = rStart; r <= rEnd; r++) {
      for (let c = cStart; c <= cEnd; c++) {
        if (!dungeon.seen[r][c]) continue;
        const vis = dungeon.visible[r][c];
        const ch = dungeon.grid[r][c];
        const x = c * tile - camX;
        const y = r * tile - camY;

        ctx.save();
        ctx.globalAlpha = vis ? 1.0 : 0.88;

        if (ch === '#') {
          drawBiomeWallTile(ctx, dungeon.dan, x, y, tile, r, c, theme);
        } else {
          ctx.fillStyle = theme.floor;
          ctx.fillRect(x, y, tile, tile);
          if (vis) {
            ctx.fillStyle = 'rgba(255, 240, 160, 0.06)';
            ctx.fillRect(x, y, tile, tile);
          }
          ctx.fillStyle = 'rgba(255,255,255,0.08)';
          ctx.fillRect(x + Math.floor(tile / 2), y + Math.floor(tile / 2), 2, 2);

          if (c === dungeon.startX && r === dungeon.startY) {
            ctx.strokeStyle = '#78ff98';
            ctx.lineWidth = 2;
            ctx.strokeRect(x + 2, y + 2, tile - 4, tile - 4);
          }

          if (ch === 'C') {
            drawSpriteBox(ctx, 'chest', PROP_PALETTES.chest, x + tile / 2, y + tile / 2, Math.max(12, tile - 3));
          } else if (ch === '~') {
            const bobY = Math.round(Math.sin((time || 0) * 0.006 + c) * 1);
            drawSpriteBox(ctx, 'spring', PROP_PALETTES.spring, x + tile / 2, y + tile / 2 + bobY, Math.max(12, tile - 2));
          } else if (ch === '$') {
            ctx.fillStyle = '#a83820';
            ctx.fillRect(x + 2, y + 2, tile - 4, Math.floor(tile * 0.36));
            ctx.fillStyle = '#ffe038';
            ctx.fillRect(x + 4, y + Math.floor(tile * 0.42), tile - 8, Math.floor(tile * 0.48));
            ctx.fillStyle = '#000000';
            ctx.font = `bold ${Math.max(10, Math.floor(tile * 0.45))}px monospace`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            const shopChar = (global.KukuI18n && global.KukuI18n.getLang() === 'en') ? '$' : '店';
            ctx.fillText(shopChar, x + tile / 2, y + Math.floor(tile * 0.66));
          } else if (ch === 'S') {
            if (dungeon.bossDefeated) {
              const pulse = 0.85 + 0.15 * Math.sin((time || 0) * 0.008);
              drawSpriteBox(ctx, 'gate_open', PROP_PALETTES.gate_open, x + tile / 2, y + tile / 2, Math.max(12, tile - 2), { alpha: pulse });
            } else {
              drawSpriteBox(ctx, 'gate_locked', PROP_PALETTES.gate_locked, x + tile / 2, y + tile / 2, Math.max(12, tile - 2));
            }
          }
        }
        ctx.restore();
      }
    }

    // Tile-filling sprite size (~92% of tile!) so sprites fill their cell consistently on every device
    const spriteBox = Math.max(14, tile - 2);

    // Draw Wandering Peddlers on seen tiles
    (dungeon.peddlers || []).forEach((pd) => {
      if (!dungeon.seen[pd.y] || !dungeon.seen[pd.y][pd.x]) return;
      const pmx = pd.x * tile - camX + tile / 2;
      const pmy = pd.y * tile - camY + tile / 2;
      if (pmx < -tile || pmx > w + tile || pmy < -tile || pmy > h + tile) return;
      const pBob = Math.round(Math.sin((time || 0) * 0.005) * 1.5);
      drawSpriteBox(ctx, 'peddler', HERO_PALETTE, pmx, pmy + pBob, spriteBox);
    });

    // Draw monsters on seen tiles
    const area = global.KukuData ? global.KukuData.getArea(dungeon.dan) : { spriteKey: 'slime' };
    dungeon.monsters.forEach((m) => {
      if (!dungeon.seen[m.y] || !dungeon.seen[m.y][m.x]) return;
      const mx = m.x * tile - camX + tile / 2;
      const my = m.y * tile - camY + tile / 2;
      if (mx < -tile || mx > w + tile || my < -tile || my > h + tile) return;
      const bob = Math.round(Math.sin((time || 0) * 0.006 + m.x) * 2);
      const spriteKey = m.isTempleBoss ? 'temple_boss' : area.spriteKey;
      const bossType = m.isTempleBoss ? 'temple_boss' : null;
      const pal = getPalette(m.dan, m.subIndices[0], bossType, spriteKey);
      drawSpriteBox(ctx, spriteKey, pal, mx, my + bob, spriteBox, {
        isAreaBoss: m.isBoss && !m.isTempleBoss
      });
      const badgeCount = m.totalCards || m.subIndices.length;
      if (badgeCount > 1) {
        ctx.fillStyle = '#ffe038';
        ctx.font = `bold ${Math.max(10, Math.floor(tile * 0.34))}px monospace`;
        ctx.textAlign = 'right';
        ctx.fillText(`🃏${badgeCount}`, m.x * tile - camX + tile - 1, m.y * tile - camY + tile - 2);
      }
    });

    // Draw Player Hero filling tile cleanly!
    const hx = dungeon.playerX * tile - camX + tile / 2;
    const hy = dungeon.playerY * tile - camY + tile / 2;
    const hBob = Math.round(Math.sin((time || 0) * 0.008) * 1.5);
    drawSpriteBox(ctx, heroSpriteKey || 'hero', HERO_PALETTE, hx, hy + hBob, spriteBox);

    // Draw seen-only corner radar minimap so kids can see where they explored inside the 55x41 maze
    const mmScale = w < 440 ? 2 : 2.5;
    const mmW = Math.round(dungeon.cols * mmScale);
    const mmH = Math.round(dungeon.rows * mmScale);
    const mmX = w - mmW - 8;
    const mmY = 8;

    ctx.save();
    ctx.fillStyle = 'rgba(4, 6, 14, 0.82)';
    ctx.fillRect(mmX - 2, mmY - 2, mmW + 4, mmH + 4);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
    ctx.lineWidth = 1;
    ctx.strokeRect(mmX - 2, mmY - 2, mmW + 4, mmH + 4);

    for (let r = 0; r < dungeon.rows; r++) {
      for (let c = 0; c < dungeon.cols; c++) {
        if (!dungeon.seen[r][c]) continue;
        const ch = dungeon.grid[r][c];
        if (ch === '#') {
          ctx.fillStyle = '#384c68';
        } else if (ch === 'S') {
          ctx.fillStyle = dungeon.bossDefeated ? '#ffe038' : '#a0a8b8';
        } else if (ch === '$') {
          ctx.fillStyle = '#ff9838';
        } else if (ch === '~') {
          ctx.fillStyle = '#48d8ff';
        } else {
          ctx.fillStyle = '#182c40';
        }
        ctx.fillRect(mmX + c * mmScale, mmY + r * mmScale, mmScale, mmScale);
      }
    }
    // Player dot on minimap
    ctx.fillStyle = Math.floor((time || 0) / 250) % 2 === 0 ? '#ffffff' : '#ffe038';
    ctx.fillRect(mmX + dungeon.playerX * mmScale - 1, mmY + dungeon.playerY * mmScale - 1, mmScale + 2, mmScale + 2);
    ctx.restore();
  }

  function drawBattleScene(ctx, w, h, state) {
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, w, h);

    const dan = state.dan || 1;
    const isInfinity = !!state.isInfinityCastle;
    const theme = AREA_THEMES[dan] || AREA_THEMES[1];
    const t = state.time || 0;

    if (isInfinity) {
      ctx.fillStyle = '#070310';
      ctx.fillRect(0, 0, w, h);
      const cx = w / 2;
      const cy = h * 0.44;
      const phase = (t * 0.0012) % 1;
      for (let i = 0; i < 8; i++) {
        const k = ((i / 8) + phase) % 1;
        const scale = Math.pow(k, 1.8);
        const rw = w * (0.12 + scale * 1.15);
        const rh = h * (0.12 + scale * 1.15);
        ctx.strokeStyle = i % 2 === 0
          ? `rgba(216, 48, 160, ${0.15 + scale * 0.55})`
          : `rgba(64, 216, 255, ${0.12 + scale * 0.45})`;
        ctx.lineWidth = Math.max(1, Math.floor(scale * 3));
        ctx.strokeRect(Math.round(cx - rw / 2), Math.round(cy - rh / 2), Math.round(rw), Math.round(rh));
      }
      ctx.fillStyle = 'rgba(40, 14, 68, 0.72)';
      ctx.fillRect(0, Math.round(h * 0.72), w, Math.round(h * 0.28));
      ctx.fillStyle = '#b038e0';
      for (let gx = -((t * 0.04) % 24); gx < w; gx += 24) {
        ctx.fillRect(Math.round(gx), Math.round(h * 0.72), 12, 3);
      }
    } else {
      ctx.fillStyle = theme.skyTop;
      ctx.fillRect(0, 0, w, Math.round(h * 0.42));
      ctx.fillStyle = theme.skyBot;
      ctx.fillRect(0, Math.round(h * 0.42), w, Math.round(h * 0.30));

      for (let i = 0; i < 14; i++) {
        const sx = ((i * 73 + dan * 31) % Math.max(1, w - 8)) + 4;
        const sy = ((i * 41 + dan * 17) % Math.max(1, Math.round(h * 0.48))) + 4;
        if (Math.floor(t / 350 + i) % 3 !== 0) {
          ctx.fillStyle = dan === 7 ? '#ff8830' : '#ffffff';
          ctx.fillRect(sx, sy, 2, 2);
        }
      }

      const gy = Math.round(h * 0.70);
      ctx.fillStyle = theme.ground;
      ctx.fillRect(0, gy, w, h - gy);
      ctx.fillStyle = theme.accent;
      ctx.fillRect(0, gy, w, 4);
      for (let hx = 0; hx < w; hx += 32) {
        const bh = 8 + ((hx * 13 + dan * 7) % 16);
        ctx.fillStyle = theme.accent;
        ctx.fillRect(hx, gy - bh, 24, bh);
      }
    }

    // Draw 1..3 enemies across the arena!
    const enemies = state.enemies && state.enemies.length > 0 ? state.enemies : [];
    const count = enemies.length;

    enemies.forEach((e, idx) => {
      const slotX = count === 1 ? w * 0.5 : (w / (count + 1)) * (idx + 1);
      const slotY = h * 0.50;
      const grid = TEMPLATES[e.spriteKey] || TEMPLATES.slime;
      const maxDim = Math.max(grid.length, grid[0].length);
      const maxWidthPerEnemy = count === 1 ? w * 0.44 : (w / count) * 0.68;
      const targetPx = Math.min(maxWidthPerEnemy, h * 0.46);
      const pixelSize = Math.max(2, Math.floor(targetPx / maxDim));
      const alive = e.hp > 0;
      const bob = alive ? Math.round(Math.sin(t * 0.005 + idx * 1.7) * 4) : 0;
      const isHit = e.hitFlashMs > 0;
      const shakeX = isHit ? Math.round((Math.random() - 0.5) * 10) : 0;
      const palette = getPalette(dan, e.subIndex || 1, e.bossType, e.spriteKey);

      if (alive || (e.sealAnimMs > 0 && Math.floor(t / 50) % 2 === 0)) {
        drawSprite(ctx, e.spriteKey, palette, slotX + shakeX, slotY + bob, pixelSize, {
          flashWhite: isHit,
          isAreaBoss: e.isAreaBoss && !e.bossType,
          alpha: alive ? 1 : 0.45
        });
      }

      // Draw Expression Badge + Remaining Card count above each living enemy with >= 4px spacing!
      if (alive) {
        const cardsLeft = e.cardQueue ? e.cardQueue.length : 1;
        const parts = e.isInfinityBoss && state.activeBossExpr
          ? [state.activeBossExpr]
          : [String(e.a), '×', String(e.b)];
        if (cardsLeft > 1) parts.push(`🃏${cardsLeft}`);

        const fontSize = count >= 3 ? 12 : 15;
        ctx.font = `bold ${fontSize}px "DotGothic16", monospace`;
        const gap = 4; // >= 3px clear gap between numbers and symbols!
        const widths = parts.map((p) => ctx.measureText(p).width);
        const totalTextW = widths.reduce((s, cw) => s + cw, 0) + gap * (parts.length - 1);

        const pillW = Math.max(70, totalTextW + 16);
        const pillH = 24;
        const px = Math.round(slotX - pillW / 2);
        const py = 7;

        ctx.fillStyle = '#081028';
        ctx.fillRect(px, py, pillW, pillH);
        ctx.strokeStyle = count > 1 ? '#48d8ff' : '#ffe038';
        ctx.lineWidth = 2;
        ctx.strokeRect(px, py, pillW, pillH);

        ctx.fillStyle = '#ffe038';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        let curX = slotX - totalTextW / 2;
        parts.forEach((p, idx) => {
          ctx.fillStyle = p === '×' ? '#ffffff' : (p.startsWith('🃏') ? '#48d8ff' : '#ffe038');
          ctx.fillText(p, curX, py + pillH / 2 + 1);
          curX += widths[idx] + gap;
        });

        // Mini HP bar under enemy
        const bw = Math.max(44, pillW - 6);
        const bx = Math.round(slotX - bw / 2);
        const by = Math.round(h * 0.80);
        ctx.fillStyle = '#141828';
        ctx.fillRect(bx, by, bw, 7);
        ctx.fillStyle = '#ff4860';
        ctx.fillRect(bx, by, Math.round(bw * Math.max(0, e.hp / e.maxHp)), 7);
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1;
        ctx.strokeRect(bx, by, bw, 7);
      }

      // Card Throw Sealing FX!
      if (e.sealAnimMs > 0) {
        const prog = 1 - e.sealAnimMs / 550;
        const cardX = slotX;
        const cardY = h * 0.85 - prog * (h * 0.36);
        ctx.save();
        ctx.translate(cardX, cardY);
        ctx.rotate(prog * Math.PI * 2);
        ctx.fillStyle = '#ffe038';
        ctx.fillRect(-10, -14, 20, 28);
        ctx.fillStyle = '#38b8ff';
        ctx.fillRect(-7, -11, 14, 22);
        ctx.restore();
      }
    });

    // Slash / Fire Spell FX
    if (state.slashMs > 0) {
      const targetIdx = state.lastHitIndex >= 0 ? state.lastHitIndex : 0;
      const tx = count <= 1 ? w * 0.5 : (w / (count + 1)) * (targetIdx + 1);
      const p = 1 - state.slashMs / 260;
      ctx.save();
      ctx.strokeStyle = state.lastWasCrit ? '#ffe848' : '#ffffff';
      ctx.lineWidth = state.lastWasCrit ? 6 : 4;
      const span = count === 1 ? w * 0.2 : w * 0.12;
      ctx.beginPath();
      ctx.moveTo(tx - span, h * 0.25);
      ctx.lineTo(tx - span + span * 2 * Math.min(1, p * 1.4), h * 0.65);
      ctx.stroke();
      if (state.lastWasCrit) {
        ctx.beginPath();
        ctx.moveTo(tx + span, h * 0.25);
        ctx.lineTo(tx + span - span * 2 * Math.min(1, p * 1.4), h * 0.65);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Floating Damage / Sealing Popup
    if (state.popupText && state.popupMs > 0) {
      ctx.save();
      const lift = (1 - state.popupMs / 950) * 18;
      ctx.font = `bold ${Math.max(15, Math.round(h * 0.088))}px "DotGothic16", monospace`;
      ctx.textAlign = 'center';
      ctx.fillStyle = '#000000';
      ctx.fillText(state.popupText, w / 2 + 2, h * 0.30 - lift + 2);
      ctx.fillStyle = state.popupColor || '#ffe848';
      ctx.fillText(state.popupText, w / 2, h * 0.30 - lift);
      ctx.restore();
    }
  }

  function drawMiniSprite(canvas, templateKey, dan, subIndex, bossType) {
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const grid = TEMPLATES[templateKey] || TEMPLATES.slime;
    const maxDim = Math.max(grid.length, grid[0].length);
    const px = Math.max(1, Math.floor((Math.min(canvas.width, canvas.height) - 4) / maxDim));
    const palette = getPalette(dan, subIndex || 1, bossType, templateKey);
    drawSprite(ctx, templateKey, palette, canvas.width / 2, canvas.height / 2, px, {
      isAreaBoss: subIndex === 9 && !bossType
    });
  }

  global.KukuSprites = {
    drawDungeon,
    getDungeonCamera,
    drawBattleScene,
    drawMiniSprite,
    getPalette
  };
})(window);
