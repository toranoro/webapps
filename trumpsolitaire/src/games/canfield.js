/* src/games/canfield.js — Canfield Solitaire (13-card reserve, variable Base rank, wrap A↔K) */
(function () {
  'use strict';
  const S = (window.Solitaire = window.Solitaire || {});

  function parseZone(zone) {
    if (zone === 'waste' || zone === 'reserve') return { type: zone, idx: 0 };
    if (zone.startsWith('f')) return { type: 'foundation', idx: Number(zone.slice(1)) };
    if (zone.startsWith('t')) return { type: 'tableau', idx: Number(zone.slice(1)) };
    return null;
  }

  function nextFoundationRank(rank) {
    return rank === 13 ? 1 : rank + 1;
  }

  function isDescWrap(upper, lower) {
    return (upper.rank - lower.rank === 1) || (upper.rank === 1 && lower.rank === 13);
  }

  function canPlaceFoundation(state, card, fIdx) {
    const fp = state.foundations[fIdx];
    if (fp.length === 0) return card.rank === state.baseRank;
    const top = fp[fp.length - 1];
    return top.suit === card.suit && card.rank === nextFoundationRank(top.rank);
  }

  function canPlaceTableau(lead, destTop) {
    if (!destTop) return true;
    return destTop.color !== lead.color && isDescWrap(destTop, lead);
  }

  function getCardsFrom(state, source) {
    const p = parseZone(source.zone);
    if (!p) return null;
    if (p.type === 'waste') {
      if (!state.waste.length || source.index !== state.waste.length - 1) return null;
      return [state.waste[state.waste.length - 1]];
    }
    if (p.type === 'reserve') {
      if (!state.reserve.length || source.index !== state.reserve.length - 1) return null;
      return [state.reserve[state.reserve.length - 1]];
    }
    if (p.type === 'tableau') {
      const col = state.tableau[p.idx];
      if (!col || source.index < 0 || source.index >= col.length) return null;
      const slice = col.slice(source.index);
      for (let i = 0; i < slice.length - 1; i++) {
        if (slice[i].color === slice[i + 1].color || !isDescWrap(slice[i], slice[i + 1])) return null;
      }
      return slice;
    }
    return null;
  }

  function refillEmptyTableauFromReserve(state) {
    for (let c = 0; c < 4; c++) {
      if (state.tableau[c].length === 0 && state.reserve.length > 0) {
        const card = state.reserve.pop();
        card.faceUp = true;
        state.tableau[c].push(card);
        if (state.reserve.length > 0) {
          state.reserve[state.reserve.length - 1].faceUp = true;
        }
      }
    }
  }

  S.registerGame('canfield', {
    name: 'キャンフィールド',
    shortName: 'キャンフィールド',
    cols: 6,
    getOptionsSchema() {
      return [
        { key: 'canfieldDraw', label: '山札のめくり枚数', type: 'select', choices: [{ value: 3, label: '3枚めくり（標準）' }, { value: 1, label: '1枚めくり' }] }
      ];
    },
    getBadge(state) {
      return `ベース: ${S.rankLabel(state.baseRank)} / 予備 ${state.reserve.length}`;
    },
    init(seed, opts) {
      const deck = S.shuffle(S.createDeck({ decks: 1 }), seed);
      // 13-card reserve (top face-up)
      const reserve = deck.slice(0, 13).map((c, i) => { c.faceUp = (i === 12); return c; });
      // 4 tableau columns (1 card each face-up)
      const tableau = [];
      let k = 13;
      for (let c = 0; c < 4; c++) {
        const card = deck[k++];
        card.faceUp = true;
        tableau.push([card]);
      }
      // 1 card sets foundation base rank
      const baseCard = deck[k++];
      baseCard.faceUp = true;
      const foundations = [[baseCard], [], [], []];
      const baseRank = baseCard.rank;

      // Remaining 34 cards in stock
      const stock = deck.slice(k).map((c) => { c.faceUp = false; return c; });
      return {
        reserve,
        tableau,
        foundations,
        baseRank,
        stock,
        waste: [],
        drawCount: (opts && opts.canfieldDraw) === 1 ? 1 : 3
      };
    },
    render(boardEl, state, h) {
      // Top row: Stock + Waste | Base Badge + 4 Foundations
      const topRow = document.createElement('div');
      topRow.className = 'board-row cf-top';

      const stockGroup = document.createElement('div');
      stockGroup.className = 'pile-group';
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
      stockGroup.appendChild(stockSlot);

      const wasteSlot = document.createElement('div');
      wasteSlot.className = 'pile waste-pile' + (state.drawCount === 3 ? ' is-fan-3' : '');
      wasteSlot.dataset.zone = 'waste';
      if (state.waste.length === 0) {
        wasteSlot.appendChild(h.createEmptySlot({ zone: 'waste' }));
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
      stockGroup.appendChild(wasteSlot);
      topRow.appendChild(stockGroup);

      // Right: Foundations with prominent Base Rank badge
      const foundWrap = document.createElement('div');
      foundWrap.className = 'cf-found-wrap';
      const baseBadge = document.createElement('div');
      baseBadge.className = 'cf-base-badge';
      baseBadge.innerHTML = `組札ベース <strong>${S.rankLabel(state.baseRank)}</strong>`;
      foundWrap.appendChild(baseBadge);

      const foundGroup = document.createElement('div');
      foundGroup.className = 'pile-group';
      for (let i = 0; i < 4; i++) {
        const fZone = 'f' + i;
        const fp = state.foundations[i];
        const slot = document.createElement('div');
        slot.className = 'pile foundation-pile';
        slot.dataset.zone = fZone;
        if (!fp.length) {
          slot.appendChild(h.createEmptySlot({ zone: fZone, label: S.rankLabel(state.baseRank), hintTarget: h.isHintTarget(fZone) }));
        } else {
          slot.appendChild(h.createCardEl(fp[fp.length - 1], {
            zone: fZone,
            index: fp.length - 1,
            hintTarget: h.isHintTarget(fZone)
          }));
        }
        foundGroup.appendChild(slot);
      }
      foundWrap.appendChild(foundGroup);
      topRow.appendChild(foundWrap);
      boardEl.appendChild(topRow);

      // Bottom: Reserve (left) + 4 Tableau columns (right)
      const botRow = document.createElement('div');
      botRow.className = 'board-row cf-bottom';

      const resWrap = document.createElement('div');
      resWrap.className = 'cf-reserve-wrap';
      const resLabel = document.createElement('div');
      resLabel.className = 'cf-res-label';
      resLabel.textContent = `予備 (${state.reserve.length})`;
      resWrap.appendChild(resLabel);

      const resSlot = document.createElement('div');
      resSlot.className = 'pile reserve-pile';
      resSlot.dataset.zone = 'reserve';
      if (state.reserve.length === 0) {
        resSlot.appendChild(h.createEmptySlot({ zone: 'reserve', label: '0' }));
      } else {
        const topIdx = state.reserve.length - 1;
        const el = h.createCardEl(state.reserve[topIdx], {
          zone: 'reserve',
          index: topIdx,
          draggable: true,
          selected: h.isSelected('reserve', topIdx),
          hintSource: h.isHintSource('reserve', topIdx)
        });
        if (state.reserve.length > 1) {
          el.innerHTML += `<span class="pile-count">${state.reserve.length}</span>`;
        }
        resSlot.appendChild(el);
      }
      resWrap.appendChild(resSlot);
      botRow.appendChild(resWrap);

      // 4 Tableau columns
      const tabRow = document.createElement('div');
      tabRow.className = 'tableau-row cols-4 cf-tableau';
      const maxH = Math.max(h.metrics.cardH + 40, h.metrics.boardH - h.metrics.cardH - 96);

      for (let c = 0; c < 4; c++) {
        const col = state.tableau[c];
        const tZone = 't' + c;
        const colEl = document.createElement('div');
        colEl.className = 'tableau-col';
        colEl.dataset.zone = tZone;
        if (col.length === 0) {
          colEl.appendChild(h.createEmptySlot({ zone: tZone, label: '空', hintTarget: h.isHintTarget(tZone) }));
        } else {
          const stepY = col.length <= 1 ? 0 : Math.min(h.metrics.stackUp, Math.max(15, Math.floor((maxH - h.metrics.cardH) / (col.length - 1))));
          let y = 0;
          for (let i = 0; i < col.length; i++) {
            const movable = !!getCardsFrom(state, { zone: tZone, index: i });
            const el = h.createCardEl(col[i], {
              zone: tZone,
              index: i,
              draggable: movable,
              selected: h.isSelected(tZone, i),
              hintSource: h.isHintSource(tZone, i),
              hintTarget: (i === col.length - 1) && h.isHintTarget(tZone)
            });
            el.style.position = 'absolute';
            el.style.top = y + 'px';
            el.style.left = '0';
            el.style.zIndex = String(i + 1);
            colEl.appendChild(el);
            y += stepY;
          }
          colEl.style.minHeight = (y - stepY + h.metrics.cardH) + 'px';
        }
        tabRow.appendChild(colEl);
      }
      botRow.appendChild(tabRow);
      boardEl.appendChild(botRow);
    },
    canDrag(state, source) {
      return !!getCardsFrom(state, source);
    },
    getDropTargets(state, source) {
      const cards = getCardsFrom(state, source);
      if (!cards) return [];
      const lead = cards[0];
      const targets = [];

      if (cards.length === 1) {
        for (let f = 0; f < 4; f++) {
          if (canPlaceFoundation(state, lead, f)) {
            targets.push({ toZone: 'f' + f, move: { type: 'move', from: source, toZone: 'f' + f } });
          }
        }
      }
      for (let c = 0; c < 4; c++) {
        if (source.zone === 't' + c) continue;
        const col = state.tableau[c];
        if (canPlaceTableau(lead, col.length ? col[col.length - 1] : null)) {
          targets.push({ toZone: 't' + c, move: { type: 'move', from: source, toZone: 't' + c } });
        }
      }
      return targets;
    },
    applyMove(state, move, opts) {
      if (move.type === 'draw') {
        if (state.stock.length > 0) {
          const n = Math.min(state.drawCount || (opts && opts.canfieldDraw) || 3, state.stock.length);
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

      if (move.type === 'move') {
        const src = parseZone(move.from.zone);
        const dst = parseZone(move.toZone);
        if (!src || !dst) return false;
        const cards = getCardsFrom(state, move.from);
        if (!cards) return false;

        if (dst.type === 'foundation') {
          if (cards.length !== 1 || !canPlaceFoundation(state, cards[0], dst.idx)) return false;
        } else if (dst.type === 'tableau') {
          const col = state.tableau[dst.idx];
          if (!canPlaceTableau(cards[0], col.length ? col[col.length - 1] : null)) return false;
        } else {
          return false;
        }

        if (src.type === 'waste') state.waste.pop();
        else if (src.type === 'reserve') {
          state.reserve.pop();
          if (state.reserve.length > 0) state.reserve[state.reserve.length - 1].faceUp = true;
        } else if (src.type === 'tableau') {
          state.tableau[src.idx].splice(move.from.index);
        }

        if (dst.type === 'foundation') {
          state.foundations[dst.idx].push(cards[0]);
          refillEmptyTableauFromReserve(state);
          return 'foundation';
        } else {
          state.tableau[dst.idx].push(...cards);
          refillEmptyTableauFromReserve(state);
          return 'place';
        }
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
      const cards = getCardsFrom(state, source);
      if (!cards) return null;
      const lead = cards[0];
      if (cards.length === 1) {
        for (let f = 0; f < 4; f++) {
          if (canPlaceFoundation(state, lead, f)) {
            return { type: 'move', from: source, toZone: 'f' + f };
          }
        }
      }
      for (let c = 0; c < 4; c++) {
        if (source.zone === 't' + c) continue;
        const col = state.tableau[c];
        if (col.length > 0 && canPlaceTableau(lead, col[col.length - 1])) {
          return { type: 'move', from: source, toZone: 't' + c };
        }
      }
      if (state.reserve.length === 0) {
        const emptyC = state.tableau.findIndex((col) => col.length === 0);
        if (emptyC >= 0 && !(source.zone.startsWith('t') && source.index === 0)) {
          return { type: 'move', from: source, toZone: 't' + emptyC };
        }
      }
      return null;
    },
    getHint(state) {
      // 1. Reserve -> foundation
      if (state.reserve.length) {
        const top = state.reserve[state.reserve.length - 1];
        for (let f = 0; f < 4; f++) {
          if (canPlaceFoundation(state, top, f)) {
            return { from: { zone: 'reserve', index: state.reserve.length - 1 }, to: { zone: 'f' + f }, message: `予備の ${S.suitSymbol(top.suit)}${S.rankLabel(top.rank)} を組札へ` };
          }
        }
      }
      // 2. Tableau -> foundation
      for (let c = 0; c < 4; c++) {
        const col = state.tableau[c];
        if (!col.length) continue;
        const top = col[col.length - 1];
        for (let f = 0; f < 4; f++) {
          if (canPlaceFoundation(state, top, f)) {
            return { from: { zone: 't' + c, index: col.length - 1 }, to: { zone: 'f' + f }, message: `${S.suitSymbol(top.suit)}${S.rankLabel(top.rank)} を組札へ` };
          }
        }
      }
      // 3. Waste -> foundation
      if (state.waste.length) {
        const top = state.waste[state.waste.length - 1];
        for (let f = 0; f < 4; f++) {
          if (canPlaceFoundation(state, top, f)) {
            return { from: { zone: 'waste', index: state.waste.length - 1 }, to: { zone: 'f' + f }, message: `捨て札の ${S.suitSymbol(top.suit)}${S.rankLabel(top.rank)} を組札へ` };
          }
        }
      }
      // 4. Reserve -> tableau
      if (state.reserve.length) {
        const top = state.reserve[state.reserve.length - 1];
        for (let c = 0; c < 4; c++) {
          const col = state.tableau[c];
          if (col.length && canPlaceTableau(top, col[col.length - 1])) {
            return { from: { zone: 'reserve', index: state.reserve.length - 1 }, to: { zone: 't' + c }, message: `予備の ${S.suitSymbol(top.suit)}${S.rankLabel(top.rank)} を場札へ` };
          }
        }
      }
      // 5. Tableau move that empties a column (pulls from reserve)
      for (let sc = 0; sc < 4; sc++) {
        const col = state.tableau[sc];
        if (!col.length) continue;
        const cards = getCardsFrom(state, { zone: 't' + sc, index: 0 });
        if (!cards) continue;
        for (let dc = 0; dc < 4; dc++) {
          if (dc === sc || !state.tableau[dc].length) continue;
          if (canPlaceTableau(cards[0], state.tableau[dc][state.tableau[dc].length - 1])) {
            return { from: { zone: 't' + sc, index: 0 }, to: { zone: 't' + dc }, message: `列を空けると予備束から自動補充されます` };
          }
        }
      }
      // 6. Waste -> tableau
      if (state.waste.length) {
        const top = state.waste[state.waste.length - 1];
        for (let c = 0; c < 4; c++) {
          if (state.tableau[c].length && canPlaceTableau(top, state.tableau[c][state.tableau[c].length - 1])) {
            return { from: { zone: 'waste', index: state.waste.length - 1 }, to: { zone: 't' + c }, message: `捨て札の ${S.suitSymbol(top.suit)}${S.rankLabel(top.rank)} を場札へ` };
          }
        }
      }
      if (state.stock.length > 0 || state.waste.length > 0) {
        return { from: { zone: 'stock' }, to: null, message: '山札をめくりましょう' };
      }
      return null;
    },
    checkWin(state) {
      return state.foundations.every((fp) => fp.length === 13);
    },
    rulesHtml: `
      <h3>キャンフィールド（Canfield）</h3>
      <p>組札の開始数字（ベース）が毎ゲーム変化するスリリングなソリティアです。</p>
      <ul>
        <li><strong>ベース数字：</strong>最初に組札へ置かれた1枚が基準になります（例：<code>7</code> なら <code>7→8→...→K→A→...→6</code>）。</li>
        <li><strong>予備（リザーブ13枚）：</strong>場札が空になると自動的に予備束のトップが補充されます。</li>
        <li><strong>場札（4列）：</strong>赤黒交互・降順（<code>A ↔ K</code> 循環あり）に重ねられます。正しい並びは複数枚まとめて移動できます。</li>
        <li><strong>山札：</strong>標準3枚めくり（設定⚙で1枚めくりに変更可）、周回無制限。</li>
      </ul>
    `
  });
})();
