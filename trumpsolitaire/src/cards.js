/* src/cards.js — Playing card data model, seeded PRNG, and high-DPI inline SVG renderer */
(function () {
  'use strict';
  const S = (window.Solitaire = window.Solitaire || {});

  const SUITS = ['spades', 'hearts', 'diamonds', 'clubs'];
  const SUIT_META = {
    spades:   { name: 'スペード', color: 'black', fill: '#1a2330', symbol: '♠' },
    hearts:   { name: 'ハート',   color: 'red',   fill: '#c82032', symbol: '♥' },
    diamonds: { name: 'ダイヤ',   color: 'red',   fill: '#d12c2c', symbol: '♦' },
    clubs:    { name: 'クラブ',   color: 'black', fill: '#1a2330', symbol: '♣' }
  };

  const RANK_LABELS = ['', 'A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];

  // Crisp vector suit paths inside 0 0 100 100 viewBox (avoids OS-dependent emoji rendering)
  const SUIT_PATHS = {
    spades:   'M50,6 C62,28 89,44 85,68 C82,84 65,86 54,74 C55,83 60,90 68,94 L32,94 C40,90 45,83 46,74 C35,86 18,84 15,68 C11,44 38,28 50,6 Z',
    hearts:   'M50,90 C16,64 6,44 10,27 C14,12 31,8 43,19 C47,23 49,28 50,31 C51,28 53,23 57,19 C69,8 86,12 90,27 C94,44 84,64 50,90 Z',
    diamonds: 'M50,5 L86,50 L50,95 L14,50 Z',
    clubs:    'M50,10 C63,10 70,21 67,33 C78,31 90,40 89,53 C88,66 75,74 63,68 C60,67 57,65 55,62 C56,74 60,86 68,93 L32,93 C40,86 44,74 45,62 C43,65 40,67 37,68 C25,74 12,66 11,53 C10,40 22,31 33,33 C30,21 37,10 50,10 Z'
  };

  // Standard symmetric pip layouts in viewBox (x in 0..100, y in 0..140)
  const PIP_LAYOUTS = {
    2:  [[50, 34, 0], [50, 106, 1]],
    3:  [[50, 30, 0], [50, 70, 0], [50, 110, 1]],
    4:  [[32, 34, 0], [68, 34, 0], [32, 106, 1], [68, 106, 1]],
    5:  [[32, 34, 0], [68, 34, 0], [50, 70, 0], [32, 106, 1], [68, 106, 1]],
    6:  [[32, 32, 0], [68, 32, 0], [32, 70, 0], [68, 70, 0], [32, 108, 1], [68, 108, 1]],
    7:  [[32, 32, 0], [68, 32, 0], [50, 51, 0], [32, 70, 0], [68, 70, 0], [32, 108, 1], [68, 108, 1]],
    8:  [[32, 30, 0], [68, 30, 0], [50, 49, 0], [32, 70, 0], [68, 70, 0], [50, 91, 1], [32, 110, 1], [68, 110, 1]],
    9:  [[32, 28, 0], [68, 28, 0], [32, 56, 0], [68, 56, 0], [50, 70, 0], [32, 84, 1], [68, 84, 1], [32, 112, 1], [68, 112, 1]],
    10: [[32, 26, 0], [68, 26, 0], [50, 41, 0], [32, 56, 0], [68, 56, 0], [32, 84, 1], [68, 84, 1], [50, 99, 1], [32, 114, 1], [68, 114, 1]]
  };

  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function randomSeed() {
    if (window.crypto && window.crypto.getRandomValues) {
      const arr = new Uint32Array(1);
      window.crypto.getRandomValues(arr);
      return arr[0] >>> 0;
    }
    return (Date.now() ^ (Math.random() * 0xFFFFFFFF)) >>> 0;
  }

  function shuffle(arr, seed) {
    const out = arr.slice();
    const rng = mulberry32(seed != null ? seed : randomSeed());
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      const tmp = out[i];
      out[i] = out[j];
      out[j] = tmp;
    }
    return out;
  }

  /**
   * Create 52-card standard deck or multi-deck (e.g. Spider 104 cards).
   * opts: { decks?: 1|2, suitsList?: ['spades', ...], faceUp?: false }
   */
  function createDeck(opts) {
    const cfg = opts || {};
    const decks = cfg.decks || 1;
    const suitsList = cfg.suitsList || SUITS;
    const faceUp = !!cfg.faceUp;
    const cards = [];
    let uid = 0;

    if (cfg.spiderMode) {
      // Spider always yields 104 cards (8 complete K..A sets)
      const mode = cfg.spiderMode; // 1 | 2 | 4
      let sets;
      if (mode === 1) {
        sets = ['spades','spades','spades','spades','spades','spades','spades','spades'];
      } else if (mode === 2) {
        sets = ['spades','spades','spades','spades','hearts','hearts','hearts','hearts'];
      } else {
        sets = ['spades','spades','hearts','hearts','diamonds','diamonds','clubs','clubs'];
      }
      for (let d = 0; d < sets.length; d++) {
        const suit = sets[d];
        for (let r = 1; r <= 13; r++) {
          cards.push({
            id: 'c' + (++uid),
            suit,
            rank: r,
            color: SUIT_META[suit].color,
            faceUp
          });
        }
      }
      return cards;
    }

    for (let d = 0; d < decks; d++) {
      for (let s = 0; s < suitsList.length; s++) {
        const suit = suitsList[s];
        for (let r = 1; r <= 13; r++) {
          cards.push({
            id: 'c' + (++uid),
            suit,
            rank: r,
            color: SUIT_META[suit].color,
            faceUp
          });
        }
      }
    }
    return cards;
  }

  function rankLabel(rank) {
    return RANK_LABELS[rank] || String(rank);
  }

  function suitSymbol(suit) {
    return SUIT_META[suit] ? SUIT_META[suit].symbol : '';
  }

  function suitColor(suit) {
    return SUIT_META[suit] ? SUIT_META[suit].color : 'black';
  }

  function suitSVG(suit, size) {
    const meta = SUIT_META[suit];
    if (!meta) return '';
    const sz = size || 16;
    return `<svg class="suit-inline" width="${sz}" height="${sz}" viewBox="0 0 100 100" aria-hidden="true"><path d="${SUIT_PATHS[suit]}" fill="${meta.fill}"/></svg>`;
  }

  function cloneCard(c) {
    return { id: c.id, suit: c.suit, rank: c.rank, color: c.color, faceUp: c.faceUp };
  }

  function cloneCards(list) {
    return list.map(cloneCard);
  }

  // SVG string cache for fast rendering on mobile devices
  const svgCache = new Map();

  function drawPip(suit, fill, x, y, size, flip) {
    const scale = size / 100;
    const tx = x - 50 * scale;
    const ty = y - 50 * scale;
    const path = SUIT_PATHS[suit];
    if (flip) {
      return `<g transform="translate(${x.toFixed(1)},${y.toFixed(1)}) rotate(180) scale(${scale.toFixed(3)}) translate(-50,-50)"><path d="${path}" fill="${fill}"/></g>`;
    }
    return `<g transform="translate(${tx.toFixed(1)},${ty.toFixed(1)}) scale(${scale.toFixed(3)})"><path d="${path}" fill="${fill}"/></g>`;
  }

  function buildCourtArtwork(suit, rank, fill) {
    const label = rankLabel(rank);
    const accent = fill === '#1a2330' ? '#d4af37' : '#d4a017';
    const bgTint = fill === '#1a2330' ? '#eef2f6' : '#fdf1f2';
    const crownPath = rank === 13
      ? '<path d="M32,54 L36,41 L43,48 L50,37 L57,48 L64,41 L68,54 Z" fill="' + accent + '" stroke="' + fill + '" stroke-width="1.4" stroke-linejoin="round"/>'
      : rank === 12
        ? '<path d="M35,54 L39,43 L45,49 L50,40 L55,49 L61,43 L65,54 Z" fill="' + accent + '" stroke="' + fill + '" stroke-width="1.2" stroke-linejoin="round"/>'
        : '<path d="M37,52 C37,43 63,43 63,52 Z" fill="' + accent + '" stroke="' + fill + '" stroke-width="1.2"/><rect x="35" y="51" width="30" height="4" rx="1.5" fill="' + fill + '"/>';

    return `
      <rect x="21" y="21" width="58" height="98" rx="6" fill="${bgTint}" stroke="${accent}" stroke-width="1.6"/>
      <rect x="24" y="24" width="52" height="92" rx="4" fill="none" stroke="${fill}" stroke-opacity="0.22" stroke-width="1"/>
      ${crownPath}
      <text x="50" y="83" text-anchor="middle" font-family="Georgia,'Times New Roman',serif" font-size="33" font-weight="bold" fill="${fill}">${label}</text>
      ${drawPip(suit, fill, 50, 102, 22, false)}
      ${drawPip(suit, fill, 31, 33, 12, false)}
      ${drawPip(suit, fill, 69, 107, 12, true)}
    `;
  }

  /**
   * Renders a playing card face as crisp inline SVG (0 0 100 140).
   * When compact=true (narrow mobile 10-column layouts), uses large high-contrast rank + suit.
   */
  function renderCardSVG(card, opts) {
    const compact = !!(opts && opts.compact);
    const key = card.suit + ':' + card.rank + ':' + (compact ? 'C' : 'F');
    if (svgCache.has(key)) return svgCache.get(key);

    const meta = SUIT_META[card.suit];
    const fill = meta.fill;
    const label = rankLabel(card.rank);
    const isTen = card.rank === 10;
    let svg;

    if (compact) {
      // High-legibility compact design for narrow portrait screens (cardW < 54px)
      const rankSize = isTen ? 34 : 38;
      svg = `<svg class="card-svg" viewBox="0 0 100 140" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <rect x="1.5" y="1.5" width="97" height="137" rx="10" fill="#ffffff" stroke="#c8d0d8" stroke-width="2"/>
        <text x="${isTen ? 28 : 26}" y="42" text-anchor="middle" font-family="-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif" font-size="${rankSize}" font-weight="800" letter-spacing="${isTen ? '-2' : '0'}" fill="${fill}">${label}</text>
        ${drawPip(card.suit, fill, 73, 28, 34, false)}
        ${drawPip(card.suit, fill, 50, 92, 62, false)}
      </svg>`;
    } else {
      let body = '';
      if (card.rank === 1) {
        body = drawPip(card.suit, fill, 50, 72, 54, false);
        if (card.suit === 'spades') {
          body += `<circle cx="50" cy="70" r="32" fill="none" stroke="#d4af37" stroke-opacity="0.35" stroke-width="1.5"/>`;
        }
      } else if (card.rank >= 11) {
        body = buildCourtArtwork(card.suit, card.rank, fill);
      } else {
        const layout = PIP_LAYOUTS[card.rank];
        const pipSz = card.rank <= 4 ? 24 : card.rank <= 8 ? 22 : 20;
        for (let i = 0; i < layout.length; i++) {
          body += drawPip(card.suit, fill, layout[i][0], layout[i][1], pipSz, layout[i][2] === 1);
        }
      }

      const cornerFont = isTen ? 19 : 22;
      svg = `<svg class="card-svg" viewBox="0 0 100 140" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <rect x="1" y="1" width="98" height="138" rx="9" fill="#fdfdfb" stroke="#cbd2d9" stroke-width="1.5"/>
        <text x="${isTen ? 15 : 14}" y="22" text-anchor="middle" font-family="Georgia,'Times New Roman',serif" font-size="${cornerFont}" font-weight="700" letter-spacing="${isTen ? '-1.5' : '0'}" fill="${fill}">${label}</text>
        ${drawPip(card.suit, fill, 14, 36, 15, false)}
        ${drawPip(card.suit, fill, 86, 19, 14, false)}
        ${body}
        <g transform="rotate(180 50 70)">
          <text x="${isTen ? 15 : 14}" y="22" text-anchor="middle" font-family="Georgia,'Times New Roman',serif" font-size="${cornerFont}" font-weight="700" letter-spacing="${isTen ? '-1.5' : '0'}" fill="${fill}">${label}</text>
          ${drawPip(card.suit, fill, 14, 36, 15, false)}
        </g>
      </svg>`;
    }

    svgCache.set(key, svg);
    return svg;
  }

  function renderBackSVG(theme) {
    const t = theme || 'green';
    const key = 'BACK:' + t;
    if (svgCache.has(key)) return svgCache.get(key);

    const palette = t === 'navy'
      ? { base: '#1e3a5f', light: '#356091', border: '#c9a94b' }
      : t === 'wine'
        ? { base: '#6e1d2c', light: '#993246', border: '#d4af37' }
        : { base: '#1b4965', light: '#2c6e91', border: '#d4af37' };

    const svg = `<svg class="card-svg" viewBox="0 0 100 140" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <defs>
        <pattern id="bp_${t}" width="10" height="10" patternUnits="userSpaceOnUse">
          <rect width="10" height="10" fill="${palette.base}"/>
          <path d="M5,0 L10,5 L5,10 L0,5 Z" fill="${palette.light}" fill-opacity="0.48"/>
          <circle cx="5" cy="5" r="1.1" fill="${palette.border}" fill-opacity="0.55"/>
        </pattern>
      </defs>
      <rect x="1" y="1" width="98" height="138" rx="9" fill="#fdfdfb" stroke="#bfc8d0" stroke-width="1.5"/>
      <rect x="7" y="7" width="86" height="126" rx="5" fill="url(#bp_${t})" stroke="${palette.border}" stroke-width="1.6"/>
      <rect x="12" y="12" width="76" height="116" rx="3" fill="none" stroke="#ffffff" stroke-opacity="0.4" stroke-width="1"/>
      <circle cx="50" cy="70" r="18" fill="${palette.base}" stroke="${palette.border}" stroke-width="1.8"/>
      <path d="M50,56 L58,70 L50,84 L42,70 Z" fill="${palette.border}"/>
    </svg>`;
    svgCache.set(key, svg);
    return svg;
  }

  S.SUITS = SUITS;
  S.SUIT_META = SUIT_META;
  S.SUIT_PATHS = SUIT_PATHS;
  S.RANK_LABELS = RANK_LABELS;
  S.mulberry32 = mulberry32;
  S.randomSeed = randomSeed;
  S.shuffle = shuffle;
  S.createDeck = createDeck;
  S.rankLabel = rankLabel;
  S.suitSymbol = suitSymbol;
  S.suitColor = suitColor;
  S.suitSVG = suitSVG;
  S.cloneCard = cloneCard;
  S.cloneCards = cloneCards;
  S.renderCardSVG = renderCardSVG;
  S.renderBackSVG = renderBackSVG;
})();
