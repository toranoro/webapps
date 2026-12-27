/* src/games/towers.js — Seahaven Towers (all 52 face-up, 10 columns, 4 towers, same-suit descending) */
(function () {
  'use strict';
  const S = (window.Solitaire = window.Solitaire || {});

  function parseZone(zone) {
    if (zone.startsWith('f')) return { type: 'foundation', idx: Number(zone.slice(1)) };
    if (zone.startsWith('c')) return { type: 'cell', idx: Number(zone.slice(1)) };
    if (zone.startsWith('t')) return { type: 'tableau', idx: Number(zone.slice(1)) };
    return null;
  }

  function emptyTowersCount(state) {
    return state.cells.filter((c) => !c).length;
  }

  function isSameSuitDescRun(col, startIdx) {
    if (!col || startIdx < 0 || startIdx >= col.length) return false;
    for (let i = startIdx; i < col.length - 1; i++) {
      if (col[i].suit !== col[i + 1].suit || col[i].rank !== col[i + 1].rank + 1) return false;
    }
    return true;
  }

  function getMovableCards(state, source) {
    const p = parseZone(source.zone);
    if (!p) return null;
    if (p.type === 'cell') {
      const card = state.cells[p.idx];
      return card ? [card] : null;
    }
    if (p.type === 'tableau') {
      const col = state.tableau[p.idx];
      if (!col || source.index < 0 || source.index >= col.length) return null;
      const slice = col.slice(source.index);
      if (slice.length > 1) {
        if (!isSameSuitDescRun(col, source.index)) return null;
        if (slice.length > emptyTowersCount(state) + 1) return null;
      }
      return slice;
    }
    return null;
  }

  function canPlaceFoundation(card, fp) {
    if (fp.length === 0) return card.rank === 1;
    const top = fp[fp.length - 1];
    return top.suit === card.suit && card.rank === top.rank + 1;
  }

  function canPlaceTableau(lead, col) {
    if (col.length === 0) return lead.rank === 13;
    const top = col[col.length - 1];
    return top.suit === lead.suit && top.rank === lead.rank + 1;
  }

  S.registerGame('towers', {
    name: 'タワーズ',
    shortName: 'タワーズ',
    cols: 10,
    getBadge(state) {
      return `空き塔 ${emptyTowersCount(state)}/4`;
    },
    init(seed) {
      const deck = S.shuffle(S.createDeck({ decks: 1, faceUp: true }), seed);
      const tableau = Array.from({ length: 10 }, () => []);
      let k = 0;
      for (let c = 0; c < 10; c++) {
        for (let r = 0; r < 5; r++) {
          const card = deck[k++];
          card.faceUp = true;
          tableau[c].push(card);
        }
      }
      // Middle 2 towers filled with remaining 2 cards
      const cells = [null, deck[k++], deck[k++], null];
      cells[1].faceUp = true;
      cells[2].faceUp = true;
      return {
        tableau,
        cells,
        foundations: [[], [], [], []]
      };
    },
    render(boardEl, state, h) {
      const topRow = document.createElement('div');
      topRow.className = 'board-row tw-top';

      // Left: 4 Towers (free cells)
      const cellGroup = document.createElement('div');
      cellGroup.className = 'pile-group tw-cells';
      for (let i = 0; i < 4; i++) {
        const cZone = 'c' + i;
        const card = state.cells[i];
        const slot = document.createElement('div');
        slot.className = 'pile tower-cell';
        slot.dataset.zone = cZone;
        if (!card) {
          slot.appendChild(h.createEmptySlot({ zone: cZone, label: '塔', hintTarget: h.isHintTarget(cZone) }));
        } else {
          slot.appendChild(h.createCardEl(card, {
            zone: cZone,
            index: 0,
            draggable: true,
            selected: h.isSelected(cZone, 0),
            hintSource: h.isHintSource(cZone, 0)
          }));
        }
        cellGroup.appendChild(slot);
      }
      topRow.appendChild(cellGroup);

      // Right: 4 Foundations
      const foundGroup = document.createElement('div');
      foundGroup.className = 'pile-group tw-foundations';
      for (let i = 0; i < 4; i++) {
        const fZone = 'f' + i;
        const fp = state.foundations[i];
        const slot = document.createElement('div');
        slot.className = 'pile foundation-pile';
        slot.dataset.zone = fZone;
        if (!fp.length) {
          slot.appendChild(h.createEmptySlot({ zone: fZone, label: 'A', hintTarget: h.isHintTarget(fZone) }));
        } else {
          slot.appendChild(h.createCardEl(fp[fp.length - 1], {
            zone: fZone,
            index: fp.length - 1,
            hintTarget: h.isHintTarget(fZone)
          }));
        }
        foundGroup.appendChild(slot);
      }
      topRow.appendChild(foundGroup);
      boardEl.appendChild(topRow);

      // 10 Tableau columns (all face-up)
      const tabRow = document.createElement('div');
      tabRow.className = 'tableau-row cols-10';
      const maxHeight = Math.max(h.metrics.cardH + 30, h.metrics.boardH - h.metrics.cardH - 38);

      for (let c = 0; c < 10; c++) {
        const col = state.tableau[c];
        const tZone = 't' + c;
        const colEl = document.createElement('div');
        colEl.className = 'tableau-col';
        colEl.dataset.zone = tZone;
        if (col.length === 0) {
          colEl.appendChild(h.createEmptySlot({ zone: tZone, label: 'K', hintTarget: h.isHintTarget(tZone) }));
        } else {
          const stepY = col.length <= 1 ? 0 : Math.min(h.metrics.stackUp, Math.max(14, Math.floor((maxHeight - h.metrics.cardH) / (col.length - 1))));
          let y = 0;
          for (let i = 0; i < col.length; i++) {
            const movable = !!getMovableCards(state, { zone: tZone, index: i });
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
      boardEl.appendChild(tabRow);
    },
    canDrag(state, source) {
      return !!getMovableCards(state, source);
    },
    getDropTargets(state, source) {
      const cards = getMovableCards(state, source);
      if (!cards) return [];
      const lead = cards[0];
      const targets = [];

      if (cards.length === 1) {
        for (let f = 0; f < 4; f++) {
          if (canPlaceFoundation(lead, state.foundations[f])) {
            targets.push({ toZone: 'f' + f, move: { type: 'move', from: source, toZone: 'f' + f } });
          }
        }
        for (let ci = 0; ci < 4; ci++) {
          if (source.zone === 'c' + ci) continue;
          if (!state.cells[ci]) {
            targets.push({ toZone: 'c' + ci, move: { type: 'move', from: source, toZone: 'c' + ci } });
          }
        }
      }
      for (let dc = 0; dc < 10; dc++) {
        if (source.zone === 't' + dc) continue;
        if (canPlaceTableau(lead, state.tableau[dc])) {
          targets.push({ toZone: 't' + dc, move: { type: 'move', from: source, toZone: 't' + dc } });
        }
      }
      return targets;
    },
    applyMove(state, move) {
      if (move.type !== 'move') return false;
      const src = parseZone(move.from.zone);
      const dst = parseZone(move.toZone);
      if (!src || !dst) return false;
      const cards = getMovableCards(state, move.from);
      if (!cards) return false;

      if (dst.type === 'foundation') {
        if (cards.length !== 1 || !canPlaceFoundation(cards[0], state.foundations[dst.idx])) return false;
      } else if (dst.type === 'cell') {
        if (cards.length !== 1 || state.cells[dst.idx]) return false;
      } else if (dst.type === 'tableau') {
        if (!canPlaceTableau(cards[0], state.tableau[dst.idx])) return false;
      } else {
        return false;
      }

      if (src.type === 'cell') state.cells[src.idx] = null;
      else if (src.type === 'tableau') state.tableau[src.idx].splice(move.from.index);

      if (dst.type === 'foundation') {
        state.foundations[dst.idx].push(cards[0]);
        return 'foundation';
      } else if (dst.type === 'cell') {
        state.cells[dst.idx] = cards[0];
        return 'place';
      } else {
        state.tableau[dst.idx].push(...cards);
        return 'place';
      }
    },
    getAutoMove(state, source) {
      const cards = getMovableCards(state, source);
      if (!cards) return null;
      const lead = cards[0];
      if (cards.length === 1) {
        for (let f = 0; f < 4; f++) {
          if (canPlaceFoundation(lead, state.foundations[f])) {
            return { type: 'move', from: source, toZone: 'f' + f };
          }
        }
      }
      // Prefer same-suit non-empty tableau column
      for (let dc = 0; dc < 10; dc++) {
        if (source.zone === 't' + dc) continue;
        const col = state.tableau[dc];
        if (col.length > 0 && canPlaceTableau(lead, col)) {
          return { type: 'move', from: source, toZone: 't' + dc };
        }
      }
      // Empty column for K (if not already at bottom)
      if (lead.rank === 13 && !(source.zone.startsWith('t') && source.index === 0)) {
        const emptyCol = state.tableau.findIndex((c) => c.length === 0);
        if (emptyCol >= 0) return { type: 'move', from: source, toZone: 't' + emptyCol };
      }
      // Empty tower for single card from tableau
      if (cards.length === 1 && source.zone.startsWith('t')) {
        const emptyCell = state.cells.findIndex((c) => !c);
        if (emptyCell >= 0) return { type: 'move', from: source, toZone: 'c' + emptyCell };
      }
      return null;
    },
    getHint(state) {
      // 1. Any card -> foundation
      for (let ci = 0; ci < 4; ci++) {
        const card = state.cells[ci];
        if (!card) continue;
        for (let f = 0; f < 4; f++) {
          if (canPlaceFoundation(card, state.foundations[f])) {
            return { from: { zone: 'c' + ci, index: 0 }, to: { zone: 'f' + f }, message: `塔の ${S.suitSymbol(card.suit)}${S.rankLabel(card.rank)} を組札へ` };
          }
        }
      }
      for (let c = 0; c < 10; c++) {
        const col = state.tableau[c];
        if (!col.length) continue;
        const top = col[col.length - 1];
        for (let f = 0; f < 4; f++) {
          if (canPlaceFoundation(top, state.foundations[f])) {
            return { from: { zone: 't' + c, index: col.length - 1 }, to: { zone: 'f' + f }, message: `${S.suitSymbol(top.suit)}${S.rankLabel(top.rank)} を組札へ` };
          }
        }
      }
      // 2. Same-suit build on tableau
      for (let ci = 0; ci < 4; ci++) {
        const card = state.cells[ci];
        if (!card) continue;
        for (let dc = 0; dc < 10; dc++) {
          if (canPlaceTableau(card, state.tableau[dc]) && (state.tableau[dc].length > 0 || card.rank === 13)) {
            return { from: { zone: 'c' + ci, index: 0 }, to: { zone: 't' + dc }, message: `塔の ${S.suitSymbol(card.suit)}${S.rankLabel(card.rank)} を場札へ` };
          }
        }
      }
      for (let sc = 0; sc < 10; sc++) {
        const col = state.tableau[sc];
        if (!col.length) continue;
        for (let i = col.length - 1; i >= 0; i--) {
          const cards = getMovableCards(state, { zone: 't' + sc, index: i });
          if (!cards) break;
          const lead = cards[0];
          const prev = i > 0 ? col[i - 1] : null;
          if (prev && prev.suit === lead.suit && prev.rank === lead.rank + 1) continue;
          for (let dc = 0; dc < 10; dc++) {
            if (dc === sc) continue;
            if (state.tableau[dc].length === 0 && i === 0) continue;
            if (canPlaceTableau(lead, state.tableau[dc])) {
              return { from: { zone: 't' + sc, index: i }, to: { zone: 't' + dc }, message: `${S.suitSymbol(lead.suit)}${S.rankLabel(lead.rank)} を列 ${dc + 1} へ` };
            }
          }
        }
      }
      // 3. Free a card into an empty tower
      const emptyCell = state.cells.findIndex((c) => !c);
      if (emptyCell >= 0) {
        const donor = state.tableau.findIndex((col) => col.length >= 2);
        if (donor >= 0) {
          return { from: { zone: 't' + donor, index: state.tableau[donor].length - 1 }, to: { zone: 'c' + emptyCell }, message: '空き塔へ退避して下の札を出せます' };
        }
      }
      return null;
    },
    checkWin(state) {
      return state.foundations.every((fp) => fp.length === 13);
    },
    canAutoComplete(state) {
      if (state.foundations.every((fp) => fp.length === 13)) return false;
      for (let c = 0; c < 10; c++) {
        const col = state.tableau[c];
        for (let i = 0; i < col.length - 1; i++) {
          if (col[i].rank < col[i + 1].rank) return false;
        }
      }
      return true;
    },
    stepAutoComplete(state) {
      let best = null;
      for (let ci = 0; ci < 4; ci++) {
        const card = state.cells[ci];
        if (!card) continue;
        for (let f = 0; f < 4; f++) {
          if (canPlaceFoundation(card, state.foundations[f])) {
            if (!best || card.rank < best.rank) {
              best = { rank: card.rank, move: { type: 'move', from: { zone: 'c' + ci, index: 0 }, toZone: 'f' + f } };
            }
          }
        }
      }
      for (let c = 0; c < 10; c++) {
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
      <h3>タワーズ（Seahaven Towers）</h3>
      <p>全52枚が最初から表で見えている完全情報ゲームです。スート別の組札4つに <strong>A → K</strong> で揃えればクリアです。</p>
      <ul>
        <li><strong>場札（10列×5枚）：</strong><strong>同スート・降順</strong>に重ねます。</li>
        <li><strong>塔（フリーセル4つ）：</strong>各1枚ずつ一時保管できます（開始時は中央2つに配置）。</li>
        <li><strong>空き列：</strong><code>K</code> のみ置けます。</li>
        <li><strong>まとめて移動：</strong>空き塔の数＋1枚までの同スート連続降順をまとめて動かせます。</li>
      </ul>
    `
  });
})();
