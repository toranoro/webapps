/* KUKU QUEST - 8-bit Pixel Sprite & Canvas Scene Renderer */
(function (global) {
  'use strict';

  // Character-encoded pixel templates ('.' is transparent)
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
      '..Y..........Y..',
      '...Y..AAAA..Y...',
      '....YAAAAAEY....',
      '...AAAAAAAAAA...',
      '..BBAAWKKWAAABB.',
      '.BBBBAAAAAAABBBB',
      '.BBBAAACCCCABBB.',
      '..BBAAACCCCAABB.',
      '...AAAAAAAAAAAA.',
      '..C.AAACCCCAA.C.',
      '.C..AAACCCCAA..C',
      '.C...AAAAAA...C.',
      '....C......C....',
      '...C........C...',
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
      '.....BBBBBB.....',
      '....BBBBBBBB....',
      '....AAWWWWAA....',
      '....AAWKKWAA....',
      '....AAAAAAAA....',
      '...CCCCCCCCCC...',
      '..YYCCCCCCCCYY..',
      '..Y.CCCCCCCC.Y..',
      '....BBBBBBBB....',
      '....CCC..CCC....',
      '....DDD..DDD....'
    ]
  };

  // Palettes per dan (1..9), shifted slightly by sub-index (1..9)
  const TRIBE_PALETTES = {
    1: ['#2ec4ff', '#1670c8', '#7ce8ff', '#0b3870', '#ffe040'], // Slime
    2: ['#ff9c38', '#c85010', '#ffe090', '#682008', '#fff040'], // Bird
    3: ['#48d848', '#1e8828', '#a0ff80', '#104418', '#ffd838'], // Bug
    4: ['#c07840', '#7c4018', '#e8b078', '#482008', '#ff5840'], // Goblin
    5: ['#ff78d8', '#b83098', '#ffd0f8', '#681058', '#80ffff'], // Fairy
    6: ['#b898ff', '#6848c0', '#e8dcff', '#382070', '#ff4070'], // Ghost
    7: ['#98a8b8', '#586878', '#d8e4f0', '#303848', '#ff7020'], // Golem
    8: ['#e04060', '#881838', '#ff98b0', '#480820', '#ffe848'], // Wizard
    9: ['#ff3838', '#981018', '#ffa848', '#480808', '#ffe838']  // Dragon
  };

  const BOSS_PALETTES = {
    hidden_boss: ['#40d8ff', '#184898', '#c0f4ff', '#0c1c48', '#ff3878'],
    maou:        ['#d82848', '#680828', '#ff8868', '#2c0410', '#ffe030'],
    true_boss:   ['#ff48f0', '#6018b8', '#ffffff', '#280858', '#ffe840']
  };

  function adjustColor(hex, shift) {
    if (!shift) return hex;
    const n = parseInt(hex.slice(1), 16);
    let r = (n >> 16) & 255;
    let g = (n >> 8) & 255;
    let b = n & 255;
    // Rotate hue subtly based on rank 1..9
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

  function getPalette(dan, subIndex, bossType) {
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

  function drawSprite(ctx, templateKey, palette, cx, cy, pixelSize, options = {}) {
    const grid = TEMPLATES[templateKey] || TEMPLATES.slime;
    const rows = grid.length;
    const cols = grid[0].length;
    const width = cols * pixelSize;
    const height = rows * pixelSize;
    const x0 = Math.round(cx - width / 2);
    const y0 = Math.round(cy - height / 2);

    ctx.save();
    if (options.flashWhite) {
      ctx.globalAlpha = 0.95;
    }
    if (options.alpha !== undefined) {
      ctx.globalAlpha = options.alpha;
    }

    for (let r = 0; r < rows; r++) {
      const row = grid[r];
      for (let c = 0; c < cols; c++) {
        const ch = row[c];
        if (ch === '.') continue;
        ctx.fillStyle = options.flashWhite ? '#ffffff' : (palette[ch] || '#ffffff');
        ctx.fillRect(x0 + c * pixelSize, y0 + r * pixelSize, pixelSize, pixelSize);
      }
    }

    // Draw golden boss crown above area boss (subIndex === 9)
    if (options.isAreaBoss) {
      const crown = [
        'Y.YY.Y',
        'YYYYYY',
        'YWWWWY'
      ];
      const cw = crown[0].length * pixelSize;
      const cx0 = Math.round(cx - cw / 2);
      const cy0 = y0 - crown.length * pixelSize - pixelSize;
      for (let r = 0; r < crown.length; r++) {
        for (let c = 0; c < crown[r].length; c++) {
          const ch = crown[r][c];
          if (ch === '.') continue;
          ctx.fillStyle = ch === 'Y' ? '#ffe038' : '#ffffff';
          ctx.fillRect(cx0 + c * pixelSize, cy0 + r * pixelSize, pixelSize, pixelSize);
        }
      }
    }

    ctx.restore();
  }

  // Area background color schemes
  const AREA_THEMES = {
    1: { skyTop: '#081838', skyBot: '#184880', ground: '#186828', accent: '#38a848' },
    2: { skyTop: '#102848', skyBot: '#3878a8', ground: '#886838', accent: '#c09858' },
    3: { skyTop: '#081c18', skyBot: '#144430', ground: '#183820', accent: '#287838' },
    4: { skyTop: '#241418', skyBot: '#583028', ground: '#503828', accent: '#886048' },
    5: { skyTop: '#0c2040', skyBot: '#206898', ground: '#185868', accent: '#48c8d8' },
    6: { skyTop: '#0a0818', skyBot: '#201840', ground: '#242034', accent: '#504470' },
    7: { skyTop: '#1c0808', skyBot: '#581810', ground: '#342424', accent: '#ff5018' },
    8: { skyTop: '#100824', skyBot: '#381868', ground: '#241840', accent: '#9840e8' },
    9: { skyTop: '#18040c', skyBot: '#480818', ground: '#280c14', accent: '#c82038' }
  };

  function drawBattleScene(ctx, w, h, state) {
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, w, h);

    const dan = state.dan || 1;
    const isInfinity = !!state.isInfinityCastle;
    const theme = AREA_THEMES[dan] || AREA_THEMES[1];
    const t = state.time || 0;

    if (isInfinity) {
      // Infinity Castle geometric shifting dimension!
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
      // Diagonal perspective lines
      ctx.strokeStyle = 'rgba(255, 190, 64, 0.22)';
      ctx.lineWidth = 1;
      [[0, 0], [w, 0], [0, h], [w, h]].forEach(([px, py]) => {
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(px, py);
        ctx.stroke();
      });
      // Floating inverted floor tiles
      ctx.fillStyle = 'rgba(40, 14, 68, 0.72)';
      ctx.fillRect(0, Math.round(h * 0.72), w, Math.round(h * 0.28));
      ctx.fillStyle = '#b038e0';
      for (let gx = -((t * 0.04) % 24); gx < w; gx += 24) {
        ctx.fillRect(Math.round(gx), Math.round(h * 0.72), 12, 3);
      }
    } else {
      // Classic 8-bit area backdrop
      ctx.fillStyle = theme.skyTop;
      ctx.fillRect(0, 0, w, Math.round(h * 0.42));
      ctx.fillStyle = theme.skyBot;
      ctx.fillRect(0, Math.round(h * 0.42), w, Math.round(h * 0.30));

      // Twinkling stars / embers / particles
      for (let i = 0; i < 16; i++) {
        const sx = ((i * 73 + dan * 31) % Math.max(1, w - 8)) + 4;
        const sy = ((i * 41 + dan * 17) % Math.max(1, Math.round(h * 0.55))) + 4;
        const blink = Math.floor(t / 350 + i) % 3 !== 0;
        if (blink) {
          ctx.fillStyle = dan === 7 ? '#ff8830' : '#ffffff';
          ctx.fillRect(sx, sy, 2, 2);
        }
      }

      // Ground
      const gy = Math.round(h * 0.70);
      ctx.fillStyle = theme.ground;
      ctx.fillRect(0, gy, w, h - gy);
      ctx.fillStyle = theme.accent;
      ctx.fillRect(0, gy, w, 4);
      // Pixel horizon silhouette (hills / castle / volcano)
      for (let hx = 0; hx < w; hx += 32) {
        const bh = 8 + ((hx * 13 + dan * 7) % 18);
        ctx.fillStyle = theme.accent;
        ctx.fillRect(hx, gy - bh, 24, bh);
      }
    }

    // Draw monster sprite
    if (state.spriteKey) {
      const grid = TEMPLATES[state.spriteKey] || TEMPLATES.slime;
      const maxDim = Math.max(grid.length, grid[0].length);
      const targetPx = Math.min(w * 0.48, h * 0.56);
      const pixelSize = Math.max(3, Math.floor(targetPx / maxDim));
      const bob = state.enemyDefeated ? 0 : Math.round(Math.sin(t * 0.005) * 4);
      const shakeX = state.shakeMs > 0 ? Math.round((Math.random() - 0.5) * 12) : 0;
      const palette = getPalette(dan, state.subIndex || 1, state.bossType);

      if (!state.enemyDefeated || Math.floor(t / 60) % 2 === 0) {
        drawSprite(
          ctx,
          state.spriteKey,
          palette,
          w / 2 + shakeX,
          h * 0.46 + bob,
          pixelSize,
          {
            flashWhite: state.flashMs > 0,
            isAreaBoss: state.isAreaBoss && !state.bossType,
            alpha: state.enemyDefeated ? 0.35 : 1
          }
        );
      }
    }

    // Slash / Crit animation overlay
    if (state.slashMs > 0) {
      const p = 1 - state.slashMs / 260;
      ctx.save();
      ctx.strokeStyle = state.lastWasCrit ? '#ffe848' : '#ffffff';
      ctx.lineWidth = state.lastWasCrit ? 6 : 4;
      const sx0 = w * 0.28;
      const sy0 = h * 0.22;
      const sx1 = sx0 + (w * 0.44) * Math.min(1, p * 1.4);
      const sy1 = sy0 + (h * 0.46) * Math.min(1, p * 1.4);
      ctx.beginPath();
      ctx.moveTo(sx0, sy0);
      ctx.lineTo(sx1, sy1);
      ctx.stroke();

      if (state.lastWasCrit) {
        ctx.beginPath();
        ctx.moveTo(w * 0.72, h * 0.22);
        ctx.lineTo(w * 0.72 - (w * 0.44) * Math.min(1, p * 1.4), sy1);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Floating damage text
    if (state.popupText && state.popupMs > 0) {
      ctx.save();
      const lift = (1 - state.popupMs / 900) * 18;
      ctx.font = `bold ${Math.max(16, Math.round(h * 0.095))}px "DotGothic16", monospace`;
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
    const palette = getPalette(dan, subIndex || 1, bossType);
    drawSprite(ctx, templateKey, palette, canvas.width / 2, canvas.height / 2, px, {
      isAreaBoss: subIndex === 9 && !bossType
    });
  }

  function drawWorldMap(ctx, w, h, areas, progress, selectedDan, time) {
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = '#07142e';
    ctx.fillRect(0, 0, w, h);

    // 8-bit ocean waves
    ctx.fillStyle = '#0e2858';
    const waveShift = Math.floor((time || 0) / 450) % 2;
    for (let y = 12; y < h; y += 20) {
      for (let x = (y % 40 === 12 ? 8 : 0) + waveShift * 8; x < w; x += 28) {
        ctx.fillRect(x, y, 8, 2);
      }
    }

    // Island coordinates (normalized 0..1) arranged as an adventurous 9-island archipelago
    const coords = [
      [0.14, 0.78], // 1
      [0.29, 0.62], // 2
      [0.18, 0.36], // 3
      [0.42, 0.24], // 4
      [0.48, 0.56], // 5
      [0.64, 0.78], // 6
      [0.72, 0.44], // 7
      [0.62, 0.18], // 8
      [0.86, 0.26]  // 9 (Maou Castle)
    ];

    // Dotted sea routes between islands 1 -> 9
    ctx.save();
    ctx.strokeStyle = '#6098d8';
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    coords.forEach(([nx, ny], idx) => {
      const px = nx * w;
      const py = ny * h;
      if (idx === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.stroke();
    ctx.restore();

    const maxUnlocked = progress.unlockAll ? 9 : progress.unlockedDan;

    areas.forEach((area, idx) => {
      const [nx, ny] = coords[idx];
      const px = Math.round(nx * w);
      const py = Math.round(ny * h);
      const unlocked = area.dan <= maxUnlocked;
      const cleared = progress.clearedDans.includes(area.dan);
      const isSelected = area.dan === selectedDan;
      const r = Math.max(14, Math.min(w, h) * 0.065);

      // Island land mass
      ctx.fillStyle = unlocked ? (area.dan === 9 ? '#581428' : '#287838') : '#283040';
      ctx.fillRect(px - r, py - r * 0.65, r * 2, r * 1.3);
      ctx.fillStyle = unlocked ? (area.dan === 9 ? '#a82040' : '#48b848') : '#384458';
      ctx.fillRect(px - r + 3, py - r * 0.65 + 2, r * 2 - 6, r * 1.1 - 4);

      // Selection cursor box
      if (isSelected) {
        const blink = Math.floor((time || 0) / 260) % 2 === 0;
        ctx.strokeStyle = blink ? '#ffe840' : '#ffffff';
        ctx.lineWidth = 3;
        ctx.strokeRect(px - r - 4, py - r * 0.65 - 4, r * 2 + 8, r * 1.3 + 8);
      }

      // Dan number / Cleared star
      ctx.font = `bold ${Math.max(11, Math.round(r * 0.85))}px "DotGothic16", monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#000000';
      ctx.fillText(`${area.dan}`, px + 1, py + 1);
      ctx.fillStyle = unlocked ? '#ffffff' : '#808898';
      ctx.fillText(`${area.dan}`, px, py);

      if (cleared) {
        ctx.fillStyle = '#ffe840';
        ctx.fillText('★', px + r - 2, py - r * 0.7);
      } else if (!unlocked) {
        ctx.fillStyle = '#a0a8b8';
        ctx.font = `${Math.max(10, Math.round(r * 0.6))}px monospace`;
        ctx.fillText('🔒', px + r - 2, py - r * 0.7);
      }
    });
  }

  global.KukuSprites = {
    drawBattleScene,
    drawMiniSprite,
    drawWorldMap,
    getPalette
  };
})(window);
