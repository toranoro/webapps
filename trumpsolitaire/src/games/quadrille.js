/* src/games/quadrille.js — Quadrille (La Belle Lucie / Classical Court variant: Q×4 & J×4 fixed, 8 suit foundations 6→K & 5→A) */
(function () {
  'use strict';
  const S = (window.Solitaire = window.Solitaire || {});

  // Ascending sequence from 6 to K (6,7,8,9,10,K — skips J/Q since fixed in court)
  const ASC_SEQ = [6, 7, 8, 9, 10, 13];
  // Descending sequence from 5 to A
  const DESC_SEQ = [5, 4, 3, 2, 1];

  function foundationMeta(fIdx) {
    // 0..3: ascending per suit (6->K), 4..7: descending per suit (5->A)
    const isAsc = fIdx < 4;
    const suit = S.SUITS[fIdx % 4];
    const seq = isAsc ? ASC_SEQ : DESC_SEQ;
    return { isAsc, suit, seq };
  }

  function nextExpectedRank(state, fIdx) {
    const meta = foundationMeta(fIdx);
    const pile = state.foundations[fIdx];
    if (pile.length >= meta.seq.length) return null;
    return meta.seq[pile.length];
  }

  function canPlaceOnFoundation(state, card, fIdx) {
    const meta = foundationMeta(fIdx);
    if (card.suit !== meta.suit) return false;
    return nextExpectedRank(state, fIdx) === card.rank;
  }

  function getCardFrom(state, source) {
    if (source.zone === 'waste') {
      if (!state.waste.length || source.index !== state.waste.length - 1) return null;
      return state.waste[state.waste.length - 1];
    }
    if (source.zone.startsWith('r')) {
      const idx = Number(source.zone.slice(1));
      const pile = state.reserves[idx];
      if (!pile || !pile.length || source.index !== pile.length - 1) return null;
      return pile[pile.length - 1];
    }
    return null;
  }

  S.registerGame('quadrille', {
    name: 'カドリール',
    shortName: 'カドリール',
    cols: 6,
    getOptionsSchema() {
      return [
        { key: 'quadrilleDraw', label: '山札のめくり枚数', type: 'select', choices: [{ value: 3, label: '3枚めくり（標準）' }, { value: 1, label: '1枚めくり' }] }
      ];
    },
    getBadge(state) {
      const placed = state.foundations.reduce((s, f) => s + f.length, 0);
      return `組札 ${placed}/44 / めくり${state.drawCount}枚`;
    },
    init(seed, opts) {
      const full = S.createDeck({ decks: 1 });
      const queens = [];
      const jacks = [];
      const rest = [];

      for (let i = 0; i < full.length; i++) {
        const c = full[i];
        if (c.rank === 12) { c.faceUp = true; queens.push(c); }
        else if (c.rank === 11) { c.faceUp = true; jacks.push(c); }
        else { c.faceUp = false; rest.push(c); }
      }

      const shuffled = S.shuffle(rest, seed);
      // 4 reserve slots (1 face-up card each) + remaining 40 cards in stock
      const reserves = [[], [], [], []];
      for (let i = 0; i < 4; i++) {
        const c = shuffled.pop();
        c.faceUp = true;
        reserves[i].push(c);
      }

      return {
        queens,
        jacks,
        foundations: [[], [], [], [], [], [], [], []],
        reserves,
        stock: shuffled,
        waste: [],
        drawCount: (opts && opts.quadrilleDraw) === 1 ? 1 : 3
      };
    },
    render(boardEl, state, h) {
      // Top section: 4 Ascending Foundations (6→K) + Center Court (Q×4 & J×4) + 4 Descending Foundations (5→A)
      const arena = document.createElement('div');
      arena.className = 'qd-arena';

      const ascCol = document.createElement('div');
      ascCol.className = 'qd-found-grid';
      const ascTitle = document.createElement('div');
      ascTitle.className = 'qd-section-label';
      ascTitle.textContent = '昇順 6→10→K';
      ascCol.appendChild(ascTitle);
      const ascSlots = document.createElement('div');
      ascSlots.className = 'qd-slots-4';
      for (let i = 0; i < 4; i++) {
        ascSlots.appendChild(buildFoundationSlot(state, i, h));
      }
      ascCol.appendChild(ascSlots);

      const court = document.createElement('div');
      court.className = 'qd-court';
      const cLabel = document.createElement('div');
      cLabel.className = 'qd-section-label';
      cLabel.textContent = '固定装飾 Q・J';
      court.appendChild(cLabel);
      const courtCards = document.createElement('div');
      courtCards.className = 'qd-court-grid';
      state.queens.concat(state.jacks).forEach((card) => {
        const el = h.createCardEl(card, { extraClass: 'qd-court-card' });
        courtCards.appendChild(el);
      });
      court.appendChild(courtCards);

      const descCol = document.createElement('div');
      descCol.className = 'qd-found-grid';
      const descTitle = document.createElement('div');
      descTitle.className = 'qd-section-label';
      descTitle.textContent = '降順 5→A';
      descCol.appendChild(descTitle);
      const descSlots = document.createElement('div');
      descSlots.className = 'qd-slots-4';
      for (let i = 4; i < 8; i++) {
        descSlots.appendChild(buildFoundationSlot(state, i, h));
      }
      descCol.appendChild(descSlots);

      arena.appendChild(ascCol);
      arena.appendChild(court);
      arena.appendChild(descCol);
      boardEl.appendChild(arena);

      // Bottom section: Stock, Waste, and 4 Open Reserve slots
      const botRow = document.createElement('div');
      botRow.className = 'board-row qd-bottom';

      const stockWaste = document.createElement('div');
      stockWaste.className = 'pile-group';

      const stockSlot = document.createElement('div');
      stockSlot.className = 'pile stock-pile';
      stockSlot.dataset.zone = 'stock';
      if (state.stock.length > 0) {
        const back = h.createCardEl(state.stock[state.stock.length - 1], { zone: 'stock', index: state.stock.length - 1, hintSource: h.isHintSource('stock') });
        back.innerHTML += `<span class="pile-count">${state.stock.length}</span>`;
        stockSlot.appendChild(back);
      } else {
        stockSlot.appendChild(h.createEmptySlot({ zone: 'stock', label: '↻', extraClass: 'is-recycle', hintSource: h.isHintSource('stock') }));
      }
      stockWaste.appendChild(stockSlot);

      const wasteSlot = document.createElement('div');
      wasteSlot.className = 'pile waste-pile' + (state.drawCount === 3 ? ' is-fan-3' : '');
      wasteSlot.dataset.zone = 'waste';
      if (state.waste.length === 0) {
        wasteSlot.appendChild(h.createEmptySlot({ zone: 'waste', label: '捨' }));
      } else {
        const showN = state.drawCount === 3 ? Math.min(3, state.waste.length) : 1;
        const start = state.waste.length - showN;
        for (let i = start; i < state.waste.length; i++) {
          const isTop = i === state.waste.length - 1;
          const cardEl = h.createCardEl(state.waste[i], {
            zone: 'waste',
            index: i,
            draggable: isTop,
            selected: isTop && h.isSelected('waste', i),
            hintSource: isTop && h.isHintSource('waste', i)
          });
          if (showN > 1) {
            cardEl.style.position = 'absolute';
            cardEl.style.left = ((i - start) * Math.round(h.metrics.cardW * 0.24)) + 'px';
            cardEl.style.top = '0';
            cardEl.style.zIndex = String(i - start + 1);
          }
          wasteSlot.appendChild(cardEl);
        }
      }
      stockWaste.appendChild(wasteSlot);
      botRow.appendChild(stockWaste);

      const resGroup = document.createElement('div');
      resGroup.className = 'pile-group qd-reserves';
      for (let i = 0; i < 4; i++) {
        const rZone = 'r' + i;
        const pile = state.reserves[i];
        const slot = document.createElement('div');
        slot.className = 'pile reserve-pile';
        slot.dataset.zone = rZone;
        if (pile.length === 0) {
          slot.appendChild(h.createEmptySlot({ zone: rZone, label: '空', hintTarget: h.isHintTarget(rZone) }));
        } else {
          const topIdx = pile.length - 1;
          const el = h.createCardEl(pile[topIdx], {
            zone: rZone,
            index: topIdx,
            draggable: true,
            selected: h.isSelected(rZone, topIdx),
            hintSource: h.isHintSource(rZone, topIdx),
            hintTarget: h.isHintTarget(rZone)
          });
          slot.appendChild(el);
        }
        resGroup.appendChild(slot);
      }
      botRow.appendChild(resGroup);
      boardEl.appendChild(botRow);
    },
    canDrag(state, source) {
      return !!getCardFrom(state, source);
    },
    getDropTargets(state, source) {
      const card = getCardFrom(state, source);
      if (!card) return [];
      const targets = [];

      for (let i = 0; i < 8; i++) {
        if (canPlaceOnFoundation(state, card, i)) {
          targets.push({ toZone: 'f' + i, move: { type: 'toFoundation', from: source, fIdx: i } });
        }
      }
      if (source.zone === 'waste') {
        for (let r = 0; r < 4; r++) {
          if (state.reserves[r].length === 0) {
            targets.push({ toZone: 'r' + r, move: { type: 'toReserve', rIdx: r } });
          }
        }
      }
      return targets;
    },
    applyMove(state, move, opts) {
      if (move.type === 'draw') {
        if (state.stock.length > 0) {
          const n = Math.min(state.drawCount || (opts && opts.quadrilleDraw) || 3, state.stock.length);
          for (let i = 0; i < n; i++) {
            const c = state.stock.pop();
            c.faceUp = true;
            state.waste.push(c);
          }
          return 'flip';
        }
        if (state.waste.length > 0) {
          while (state.waste.length > 0) {
            const c = state.waste.pop();
            c.faceUp = false;
            state.stock.push(c);
          }
          return 'flip';
        }
        return false;
      }
      if (move.type === 'toFoundation') {
        const card = getCardFrom(state, move.from);
        if (!card || !canPlaceOnFoundation(state, card, move.fIdx)) return false;
        if (move.from.zone === 'waste') state.waste.pop();
        else if (move.from.zone.startsWith('r')) state.reserves[Number(move.from.zone.slice(1))].pop();
        else return false;
        state.foundations[move.fIdx].push(card);
        return 'foundation';
      }
      if (move.type === 'toReserve') {
        if (!state.waste.length || state.reserves[move.rIdx].length > 0) return false;
        state.reserves[move.rIdx].push(state.waste.pop());
        return 'place';
      }
      return false;
    },
    onPileClick(state, zone, index, opts, api) {
      if (zone === 'stock') {
        if (state.stock.length > 0 || state.waste.length > 0) {
          api.commitMove({ type: 'draw' });
        }
        return true;
      }
      return false;
    },
    getAutoMove(state, source) {
      const card = getCardFrom(state, source);
      if (!card) return null;
      for (let i = 0; i < 8; i++) {
        if (canPlaceOnFoundation(state, card, i)) {
          return { type: 'toFoundation', from: source, fIdx: i };
        }
      }
      if (source.zone === 'waste') {
        const emptyR = state.reserves.findIndex((p) => p.length === 0);
        if (emptyR >= 0) return { type: 'toReserve', rIdx: emptyR };
      }
      return null;
    },
    getHint(state) {
      // Reserve -> foundation
      for (let r = 0; r < 4; r++) {
        const pile = state.reserves[r];
        if (!pile.length) continue;
        const card = pile[pile.length - 1];
        for (let f = 0; f < 8; f++) {
          if (canPlaceOnFoundation(state, card, f)) {
            return { from: { zone: 'r' + r, index: pile.length - 1 }, to: { zone: 'f' + f }, message: `場札の ${S.suitSymbol(card.suit)}${S.rankLabel(card.rank)} を組札へ` };
          }
        }
      }
      // Waste -> foundation
      if (state.waste.length) {
        const card = state.waste[state.waste.length - 1];
        for (let f = 0; f < 8; f++) {
          if (canPlaceOnFoundation(state, card, f)) {
            return { from: { zone: 'waste', index: state.waste.length - 1 }, to: { zone: 'f' + f }, message: `捨て札の ${S.suitSymbol(card.suit)}${S.rankLabel(card.rank)} を組札へ` };
          }
        }
        const emptyR = state.reserves.findIndex((p) => p.length === 0);
        if (emptyR >= 0) {
          return { from: { zone: 'waste', index: state.waste.length - 1 }, to: { zone: 'r' + emptyR }, message: `空き置場へ一時保管できます` };
        }
      }
      if (state.stock.length > 0 || state.waste.length > 0) {
        return { from: { zone: 'stock' }, to: null, message: '山札をめくってみましょう' };
      }
      return null;
    },
    checkWin(state) {
      return state.foundations.every((fp, idx) => fp.length === foundationMeta(idx).seq.length);
    },
    rulesHtml: `
      <h3>カドリール（Quadrille）</h3>
      <p>Q×4 と J×4 を中央に固定装飾として並べた古典ソリティアです。残り44枚すべてを8つの組札に収めればクリアです。</p>
      <ul>
        <li><strong>昇順組札（左4つ）：</strong>スート別に <code>6 → 7 → 8 → 9 → 10 → K</code> の順（Q・Jは固定装飾のためスキップ）。</li>
        <li><strong>降順組札（右4つ）：</strong>スート別に <code>5 → 4 → 3 → 2 → A</code> の順。</li>
        <li><strong>空き置場（4つ）：</strong>捨て札トップを一時的に1枚ずつ置けます。</li>
        <li>山札めくり枚数（3枚／1枚）は設定（⚙）で変更可能です。周回は無制限です。</li>
      </ul>
    `
  });

  function buildFoundationSlot(state, fIdx, h) {
    const meta = foundationMeta(fIdx);
    const fp = state.foundations[fIdx];
    const nextR = nextExpectedRank(state, fIdx);
    const fZone = 'f' + fIdx;

    const wrap = document.createElement('div');
    wrap.className = 'qd-f-cell';

    const slot = document.createElement('div');
    slot.className = 'pile foundation-pile';
    slot.dataset.zone = fZone;
    if (fp.length === 0) {
      slot.appendChild(h.createEmptySlot({
        zone: fZone,
        suit: meta.suit,
        label: S.rankLabel(meta.seq[0]),
        hintTarget: h.isHintTarget(fZone)
      }));
    } else {
      slot.appendChild(h.createCardEl(fp[fp.length - 1], {
        zone: fZone,
        index: fp.length - 1,
        hintTarget: h.isHintTarget(fZone)
      }));
    }
    wrap.appendChild(slot);

    const hint = document.createElement('div');
    hint.className = 'qd-next-badge';
    hint.textContent = nextR ? `次:${S.rankLabel(nextR)}` : '✓';
    wrap.appendChild(hint);
    return wrap;
  }
})();
