/* src/games/klondike.js — Klondike Solitaire (7 columns, 4 foundations, 1/3 draw) */
(function () {
  'use strict';
  const S = (window.Solitaire = window.Solitaire || {});

  function parseZone(zone) {
    if (zone === 'stock' || zone === 'waste') return { type: zone, idx: 0 };
    if (zone.startsWith('f')) return { type: 'foundation', idx: Number(zone.slice(1)) };
    if (zone.startsWith('t')) return { type: 'tableau', idx: Number(zone.slice(1)) };
    return null;
  }

  function canStackTableau(card, destTop) {
    if (!destTop) return card.rank === 13;
    return destTop.faceUp && destTop.color !== card.color && destTop.rank === card.rank + 1;
  }

  function canPlaceFoundation(card, fPile) {
    if (fPile.length === 0) return card.rank === 1;
    const top = fPile[fPile.length - 1];
    return top.suit === card.suit && card.rank === top.rank + 1;
  }

  function getCardsFrom(state, source) {
    const p = parseZone(source.zone);
    if (!p) return null;
    if (p.type === 'waste') {
      if (state.waste.length === 0 || source.index !== state.waste.length - 1) return null;
      return [state.waste[state.waste.length - 1]];
    }
    if (p.type === 'foundation') {
      const pile = state.foundations[p.idx];
      if (!pile || pile.length === 0 || source.index !== pile.length - 1) return null;
      return [pile[pile.length - 1]];
    }
    if (p.type === 'tableau') {
      const col = state.tableau[p.idx];
      if (!col || source.index < 0 || source.index >= col.length) return null;
      const slice = col.slice(source.index);
      if (!slice[0].faceUp) return null;
      for (let i = 0; i < slice.length - 1; i++) {
        if (!slice[i].faceUp || slice[i].color === slice[i + 1].color || slice[i].rank !== slice[i + 1].rank + 1) {
          return null;
        }
      }
      return slice;
    }
    return null;
  }

  function isSafeFoundationMove(state, card) {
    if (card.rank <= 2) return true;
    const oppColor = card.color === 'red' ? 'black' : 'red';
    let minOpp = 14;
    for (let i = 0; i < 4; i++) {
      const fp = state.foundations[i];
      const fSuit = fp.length ? fp[0].suit : null;
      if (fSuit && S.suitColor(fSuit) === oppColor) {
        minOpp = Math.min(minOpp, fp[fp.length - 1].rank);
      } else if (!fSuit) {
        minOpp = 0;
      }
    }
    // Check both opposite suits exist; if fewer than 2 opposite suits started, minOpp is 0
    let oppFoundations = 0;
    for (let i = 0; i < 4; i++) {
      if (state.foundations[i].length && S.suitColor(state.foundations[i][0].suit) === oppColor) {
        oppFoundations++;
      }
    }
    if (oppFoundations < 2) return false;
    return minOpp >= card.rank - 1;
  }

  S.registerGame('klondike', {
    name: 'クロンダイク',
    shortName: 'クロンダイク',
    cols: 7,
    getOptionsSchema() {
      return [
        { key: 'klondikeDraw', label: '山札のめくり枚数', type: 'select', choices: [{ value: 1, label: '1枚めくり' }, { value: 3, label: '3枚めくり' }] }
      ];
    },
    getBadge(state, opts) {
      return `めくり: ${(opts && opts.klondikeDraw) === 3 ? 3 : 1}枚`;
    },
    init(seed, opts) {
      const deck = S.shuffle(S.createDeck({ decks: 1 }), seed);
      const tableau = Array.from({ length: 7 }, () => []);
      let k = 0;
      for (let c = 0; c < 7; c++) {
        for (let r = 0; r <= c; r++) {
          const card = deck[k++];
          card.faceUp = (r === c);
          tableau[c].push(card);
        }
      }
      const stock = deck.slice(k).map((c) => { c.faceUp = false; return c; });
      return {
        tableau,
        foundations: [[], [], [], []],
        stock,
        waste: [],
        drawCount: (opts && opts.klondikeDraw) === 3 ? 3 : 1
      };
    },
    render(boardEl, state, h) {
      const topRow = document.createElement('div');
      topRow.className = 'board-row kl-top';

      // Left: Stock + Waste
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
        const showCount = state.drawCount === 3 ? Math.min(3, state.waste.length) : 1;
        const start = state.waste.length - showCount;
        for (let i = start; i < state.waste.length; i++) {
          const isTop = i === state.waste.length - 1;
          const cardEl = h.createCardEl(state.waste[i], {
            zone: 'waste',
            index: i,
            draggable: isTop,
            selected: isTop && h.isSelected('waste', i),
            hintSource: isTop && h.isHintSource('waste', i)
          });
          if (showCount > 1) {
            cardEl.style.left = ((i - start) * Math.round(h.metrics.cardW * 0.28)) + 'px';
            cardEl.style.position = 'absolute';
            cardEl.style.top = '0';
            cardEl.style.zIndex = String(i - start + 1);
          }
          wasteSlot.appendChild(cardEl);
        }
      }
      stockGroup.appendChild(wasteSlot);
      topRow.appendChild(stockGroup);

      // Spacer
      const spacer = document.createElement('div');
      spacer.className = 'kl-spacer';
      topRow.appendChild(spacer);

      // Right: 4 Foundations
      const foundGroup = document.createElement('div');
      foundGroup.className = 'pile-group';
      for (let i = 0; i < 4; i++) {
        const fp = state.foundations[i];
        const fZone = 'f' + i;
        const slot = document.createElement('div');
        slot.className = 'pile foundation-pile';
        slot.dataset.zone = fZone;
        if (fp.length === 0) {
          slot.appendChild(h.createEmptySlot({ zone: fZone, label: 'A', hintTarget: h.isHintTarget(fZone) }));
        } else {
          const topIdx = fp.length - 1;
          slot.appendChild(h.createCardEl(fp[topIdx], {
            zone: fZone,
            index: topIdx,
            draggable: true,
            selected: h.isSelected(fZone, topIdx),
            hintTarget: h.isHintTarget(fZone)
          }));
        }
        foundGroup.appendChild(slot);
      }
      topRow.appendChild(foundGroup);
      boardEl.appendChild(topRow);

      // Bottom: 7 Tableau columns
      const tabRow = document.createElement('div');
      tabRow.className = 'tableau-row cols-7';
      const maxHeight = Math.max(h.metrics.cardH + 20, h.metrics.boardH - h.metrics.cardH - 46);

      for (let c = 0; c < 7; c++) {
        const col = state.tableau[c];
        const tZone = 't' + c;
        const colEl = document.createElement('div');
        colEl.className = 'tableau-col';
        colEl.dataset.zone = tZone;

        if (col.length === 0) {
          colEl.appendChild(h.createEmptySlot({ zone: tZone, label: 'K', hintTarget: h.isHintTarget(tZone) }));
        } else {
          // Adaptive vertical compression if column grows tall
          let rawH = h.metrics.cardH;
          for (let i = 0; i < col.length - 1; i++) {
            rawH += col[i].faceUp ? h.metrics.stackUp : h.metrics.stackDown;
          }
          const scale = rawH > maxHeight ? Math.max(0.42, (maxHeight - h.metrics.cardH) / Math.max(1, rawH - h.metrics.cardH)) : 1;
          const sDown = Math.max(5, Math.round(h.metrics.stackDown * scale));
          const sUp = Math.max(14, Math.round(h.metrics.stackUp * scale));

          let y = 0;
          for (let i = 0; i < col.length; i++) {
            const card = col[i];
            const el = h.createCardEl(card, {
              zone: tZone,
              index: i,
              draggable: card.faceUp,
              selected: h.isSelected(tZone, i),
              hintSource: h.isHintSource(tZone, i),
              hintTarget: (i === col.length - 1) && h.isHintTarget(tZone)
            });
            el.style.position = 'absolute';
            el.style.top = y + 'px';
            el.style.left = '0';
            el.style.zIndex = String(i + 1);
            colEl.appendChild(el);
            y += card.faceUp ? sUp : sDown;
          }
          colEl.style.minHeight = (y + h.metrics.cardH - (col[col.length - 1].faceUp ? sUp : sDown)) + 'px';
        }
        tabRow.appendChild(colEl);
      }
      boardEl.appendChild(tabRow);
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
        for (let i = 0; i < 4; i++) {
          if (source.zone === 'f' + i) continue;
          if (canPlaceFoundation(lead, state.foundations[i])) {
            targets.push({ toZone: 'f' + i, move: { type: 'move', from: source, toZone: 'f' + i } });
          }
        }
      }
      for (let c = 0; c < 7; c++) {
        if (source.zone === 't' + c) continue;
        const col = state.tableau[c];
        const destTop = col.length ? col[col.length - 1] : null;
        if (canStackTableau(lead, destTop)) {
          targets.push({ toZone: 't' + c, move: { type: 'move', from: source, toZone: 't' + c } });
        }
      }
      return targets;
    },
    applyMove(state, move, opts) {
      if (move.type === 'draw') {
        if (state.stock.length > 0) {
          const n = Math.min(state.drawCount || (opts && opts.klondikeDraw) || 1, state.stock.length);
          for (let i = 0; i < n; i++) {
            const c = state.stock.pop();
            c.faceUp = true;
            state.waste.push(c);
          }
          return 'flip';
        } else if (state.waste.length > 0) {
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
          if (cards.length !== 1 || !canPlaceFoundation(cards[0], state.foundations[dst.idx])) return false;
        } else if (dst.type === 'tableau') {
          const col = state.tableau[dst.idx];
          if (!canStackTableau(cards[0], col.length ? col[col.length - 1] : null)) return false;
        } else {
          return false;
        }

        // Remove from source
        if (src.type === 'waste') state.waste.pop();
        else if (src.type === 'foundation') state.foundations[src.idx].pop();
        else if (src.type === 'tableau') {
          state.tableau[src.idx].splice(move.from.index);
          const rem = state.tableau[src.idx];
          if (rem.length > 0 && !rem[rem.length - 1].faceUp) {
            rem[rem.length - 1].faceUp = true;
          }
        }

        // Add to destination
        if (dst.type === 'foundation') {
          state.foundations[dst.idx].push(cards[0]);
          return 'foundation';
        } else {
          state.tableau[dst.idx].push(...cards);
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
      // Prefer foundation for single card
      if (cards.length === 1 && !source.zone.startsWith('f')) {
        for (let i = 0; i < 4; i++) {
          if (canPlaceFoundation(lead, state.foundations[i])) {
            return { type: 'move', from: source, toZone: 'f' + i };
          }
        }
      }
      // Prefer non-empty tableau columns, then empty column (for K)
      let emptyFallback = null;
      for (let c = 0; c < 7; c++) {
        if (source.zone === 't' + c) continue;
        const col = state.tableau[c];
        if (col.length === 0) {
          // Avoid pointless K moving from an empty base
          if (source.zone.startsWith('t') && source.index === 0) continue;
          if (!emptyFallback && canStackTableau(lead, null)) {
            emptyFallback = { type: 'move', from: source, toZone: 't' + c };
          }
        } else if (canStackTableau(lead, col[col.length - 1])) {
          return { type: 'move', from: source, toZone: 't' + c };
        }
      }
      return emptyFallback;
    },
    getHint(state) {
      // 1. Any card -> foundation
      for (let c = 0; c < 7; c++) {
        const col = state.tableau[c];
        if (!col.length) continue;
        const top = col[col.length - 1];
        for (let f = 0; f < 4; f++) {
          if (canPlaceFoundation(top, state.foundations[f])) {
            return { from: { zone: 't' + c, index: col.length - 1 }, to: { zone: 'f' + f }, message: `${S.suitSymbol(top.suit)}${S.rankLabel(top.rank)} を組札へ移動できます` };
          }
        }
      }
      if (state.waste.length) {
        const top = state.waste[state.waste.length - 1];
        for (let f = 0; f < 4; f++) {
          if (canPlaceFoundation(top, state.foundations[f])) {
            return { from: { zone: 'waste', index: state.waste.length - 1 }, to: { zone: 'f' + f }, message: `捨て札の ${S.suitSymbol(top.suit)}${S.rankLabel(top.rank)} を組札へ` };
          }
        }
      }
      // 2. Tableau move that reveals a face-down card or frees a column
      for (let c = 0; c < 7; c++) {
        const col = state.tableau[c];
        const firstUp = col.findIndex((x) => x.faceUp);
        if (firstUp < 0) continue;
        const lead = col[firstUp];
        for (let d = 0; d < 7; d++) {
          if (c === d) continue;
          const dest = state.tableau[d];
          if (dest.length === 0 && (firstUp === 0 || lead.rank !== 13)) continue;
          if (canStackTableau(lead, dest.length ? dest[dest.length - 1] : null)) {
            return { from: { zone: 't' + c, index: firstUp }, to: { zone: 't' + d }, message: `${S.suitSymbol(lead.suit)}${S.rankLabel(lead.rank)} を別の列へ移動できます` };
          }
        }
      }
      // 3. Waste -> tableau
      if (state.waste.length) {
        const top = state.waste[state.waste.length - 1];
        for (let d = 0; d < 7; d++) {
          const dest = state.tableau[d];
          if (canStackTableau(top, dest.length ? dest[dest.length - 1] : null)) {
            return { from: { zone: 'waste', index: state.waste.length - 1 }, to: { zone: 't' + d }, message: `捨て札の ${S.suitSymbol(top.suit)}${S.rankLabel(top.rank)} を場札へ` };
          }
        }
      }
      // 4. Stock
      if (state.stock.length > 0 || state.waste.length > 0) {
        return { from: { zone: 'stock' }, to: null, message: '山札をめくってみましょう' };
      }
      return null;
    },
    checkWin(state) {
      return state.foundations.every((fp) => fp.length === 13);
    },
    canAutoComplete(state) {
      if (state.stock.length > 0 || state.waste.length > 0) return false;
      for (let c = 0; c < 7; c++) {
        if (state.tableau[c].some((card) => !card.faceUp)) return false;
      }
      return !state.foundations.every((fp) => fp.length === 13);
    },
    stepAutoComplete(state) {
      for (let c = 0; c < 7; c++) {
        const col = state.tableau[c];
        if (!col.length) continue;
        const top = col[col.length - 1];
        for (let f = 0; f < 4; f++) {
          if (canPlaceFoundation(top, state.foundations[f]) && isSafeFoundationMove(state, top)) {
            return { type: 'move', from: { zone: 't' + c, index: col.length - 1 }, toZone: 'f' + f };
          }
        }
      }
      // Fallback: pick lowest rank playable card
      let best = null;
      for (let c = 0; c < 7; c++) {
        const col = state.tableau[c];
        if (!col.length) continue;
        const top = col[col.length - 1];
        for (let f = 0; f < 4; f++) {
          if (canPlaceFoundation(top, state.foundations[f])) {
            if (!best || top.rank < best.rank) {
              best = { rank: top.rank, move: { type: 'move', from: { zone: 't' + c, index: col.length - 1 }, toZone: 'f' + f } };
            }
          }
        }
      }
      return best ? best.move : null;
    },
    rulesHtml: `
      <h3>クロンダイク（Klondike）</h3>
      <p>もっとも定番のトランプソリティアです。すべてのカードをスート別の組札に <strong>A → K</strong> の順で揃えればクリアです。</p>
      <ul>
        <li><strong>場札（7列）：</strong>赤と黒を交互に、数字を降順（K → Q → ... → A）に重ねます。</li>
        <li><strong>空き列：</strong><code>K</code>（または K を先頭にした並び）のみ置けます。</li>
        <li><strong>山札：</strong>設定（⚙）で「1枚めくり／3枚めくり」を切り替えられます。周回は無制限です。</li>
        <li><strong>自動回収：</strong>全カードが表になり山札がなくなると、自動完了ボタンが使えます。</li>
      </ul>
    `
  });
})();
