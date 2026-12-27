/* src/games/calculation.js — Calculation Solitaire (+1/+2/+3/+4 foundations with progression guide) */
(function () {
  'use strict';
  const S = (window.Solitaire = window.Solitaire || {});

  const STEPS = [1, 2, 3, 4];
  const SEQUENCES = STEPS.map((step) => {
    const seq = [];
    for (let i = 1; i <= 13; i++) {
      const r = ((i * step - 1) % 13) + 1;
      seq.push(r);
    }
    return seq;
  });

  function nextNeededRank(state, fIdx) {
    const len = state.foundations[fIdx].length;
    if (len >= 13) return null;
    return SEQUENCES[fIdx][len];
  }

  function getCardFrom(state, source) {
    if (source.zone === 'drawn') {
      return state.drawn ? state.drawn : null;
    }
    if (source.zone.startsWith('w')) {
      const wIdx = Number(source.zone.slice(1));
      const pile = state.wastes[wIdx];
      if (!pile || pile.length === 0 || source.index !== pile.length - 1) return null;
      return pile[pile.length - 1];
    }
    return null;
  }

  function refillDrawn(state) {
    if (!state.drawn && state.stock.length > 0) {
      const c = state.stock.pop();
      c.faceUp = true;
      state.drawn = c;
    }
  }

  S.registerGame('calculation', {
    name: 'カルキュー',
    shortName: 'カルキュー',
    cols: 5,
    getBadge(state) {
      const placed = state.foundations.reduce((s, f) => s + f.length, 0);
      return `組札 ${placed}/52 / 残山札 ${state.stock.length}`;
    },
    init(seed) {
      const full = S.createDeck({ decks: 1 });
      const foundations = [[], [], [], []];
      const remaining = [];
      const seedsTaken = [false, false, false, false];

      for (let i = 0; i < full.length; i++) {
        const c = full[i];
        if (c.rank >= 1 && c.rank <= 4 && !seedsTaken[c.rank - 1]) {
          c.faceUp = true;
          foundations[c.rank - 1].push(c);
          seedsTaken[c.rank - 1] = true;
        } else {
          c.faceUp = false;
          remaining.push(c);
        }
      }

      const stock = S.shuffle(remaining, seed);
      const drawn = stock.pop() || null;
      if (drawn) drawn.faceUp = true;

      return {
        foundations,
        wastes: [[], [], [], []],
        stock,
        drawn
      };
    },
    render(boardEl, state, h) {
      // Top row: 4 Foundations with progression guides
      const fRow = document.createElement('div');
      fRow.className = 'calc-foundations';

      for (let i = 0; i < 4; i++) {
        const col = document.createElement('div');
        col.className = 'calc-f-col';
        const fp = state.foundations[i];
        const nextR = nextNeededRank(state, i);
        const fZone = 'f' + i;

        const header = document.createElement('div');
        header.className = 'calc-f-badge';
        header.innerHTML = `<span class="calc-step">+${STEPS[i]}</span>` + (nextR ? `<span class="calc-next">次: <strong>${S.rankLabel(nextR)}</strong></span>` : '<span class="calc-next is-done">完了</span>');
        col.appendChild(header);

        const slot = document.createElement('div');
        slot.className = 'pile foundation-pile';
        slot.dataset.zone = fZone;
        const top = fp[fp.length - 1];
        slot.appendChild(h.createCardEl(top, {
          zone: fZone,
          index: fp.length - 1,
          hintTarget: h.isHintTarget(fZone)
        }));
        col.appendChild(slot);

        // Full 13-rank progression strip
        const strip = document.createElement('div');
        strip.className = 'calc-seq-strip';
        const seq = SEQUENCES[i];
        const curIdx = fp.length;
        for (let k = 0; k < seq.length; k++) {
          const span = document.createElement('span');
          span.className = 'seq-item' + (k < curIdx ? ' is-done' : k === curIdx ? ' is-next' : '');
          span.textContent = S.rankLabel(seq[k]);
          strip.appendChild(span);
        }
        col.appendChild(strip);

        fRow.appendChild(col);
      }
      boardEl.appendChild(fRow);

      // Middle: Stock + Active Drawn Card
      const drawRow = document.createElement('div');
      drawRow.className = 'board-row calc-draw-row';

      const stockSlot = document.createElement('div');
      stockSlot.className = 'pile stock-pile';
      stockSlot.dataset.zone = 'stock';
      if (state.stock.length > 0) {
        const back = h.createCardEl(state.stock[state.stock.length - 1], { zone: 'stock', index: state.stock.length - 1 });
        back.innerHTML += `<span class="pile-count">${state.stock.length}</span>`;
        stockSlot.appendChild(back);
      } else {
        stockSlot.appendChild(h.createEmptySlot({ zone: 'stock', label: '0' }));
      }
      drawRow.appendChild(stockSlot);

      const activeSlot = document.createElement('div');
      activeSlot.className = 'pile calc-active-pile';
      activeSlot.dataset.zone = 'drawn';
      if (state.drawn) {
        activeSlot.appendChild(h.createCardEl(state.drawn, {
          zone: 'drawn',
          index: 0,
          draggable: true,
          selected: h.isSelected('drawn', 0),
          hintSource: h.isHintSource('drawn', 0)
        }));
      } else {
        activeSlot.appendChild(h.createEmptySlot({ zone: 'drawn', label: '完' }));
      }
      drawRow.appendChild(activeSlot);

      const tip = document.createElement('div');
      tip.className = 'inline-guide-badge';
      tip.textContent = '場札同士の移動不可・組札はスート不問';
      drawRow.appendChild(tip);
      boardEl.appendChild(drawRow);

      // Bottom: 4 Waste (Tableau) piles
      const wRow = document.createElement('div');
      wRow.className = 'calc-wastes';
      const maxH = Math.max(h.metrics.cardH + 20, h.metrics.boardH - h.metrics.cardH * 2 - 120);

      for (let i = 0; i < 4; i++) {
        const pile = state.wastes[i];
        const wZone = 'w' + i;
        const colEl = document.createElement('div');
        colEl.className = 'tableau-col calc-waste-col';
        colEl.dataset.zone = wZone;

        if (pile.length === 0) {
          colEl.appendChild(h.createEmptySlot({ zone: wZone, label: `置場${i + 1}`, hintTarget: h.isHintTarget(wZone) }));
        } else {
          const stepY = pile.length <= 1 ? 0 : Math.min(h.metrics.stackUp, Math.max(11, Math.floor(maxH / Math.max(1, pile.length - 1))));
          let y = 0;
          for (let k = 0; k < pile.length; k++) {
            const isTop = k === pile.length - 1;
            const el = h.createCardEl(pile[k], {
              zone: wZone,
              index: k,
              draggable: isTop,
              selected: isTop && h.isSelected(wZone, k),
              hintSource: isTop && h.isHintSource(wZone, k),
              hintTarget: isTop && h.isHintTarget(wZone)
            });
            el.style.position = 'absolute';
            el.style.top = y + 'px';
            el.style.left = '0';
            el.style.zIndex = String(k + 1);
            colEl.appendChild(el);
            y += stepY;
          }
          colEl.style.minHeight = (y - stepY + h.metrics.cardH) + 'px';
        }
        wRow.appendChild(colEl);
      }
      boardEl.appendChild(wRow);
    },
    canDrag(state, source) {
      return !!getCardFrom(state, source);
    },
    getDropTargets(state, source) {
      const card = getCardFrom(state, source);
      if (!card) return [];
      const targets = [];

      for (let i = 0; i < 4; i++) {
        if (nextNeededRank(state, i) === card.rank) {
          targets.push({ toZone: 'f' + i, move: { type: 'toFoundation', from: source, fIdx: i } });
        }
      }
      // Only active drawn card may be placed onto waste piles (waste-to-waste is forbidden)
      if (source.zone === 'drawn') {
        for (let i = 0; i < 4; i++) {
          targets.push({ toZone: 'w' + i, move: { type: 'toWaste', wIdx: i } });
        }
      }
      return targets;
    },
    applyMove(state, move) {
      if (move.type === 'toFoundation') {
        const card = getCardFrom(state, move.from);
        if (!card || nextNeededRank(state, move.fIdx) !== card.rank) return false;
        if (move.from.zone === 'drawn') {
          state.drawn = null;
          refillDrawn(state);
        } else if (move.from.zone.startsWith('w')) {
          state.wastes[Number(move.from.zone.slice(1))].pop();
        } else {
          return false;
        }
        state.foundations[move.fIdx].push(card);
        return 'foundation';
      }
      if (move.type === 'toWaste') {
        if (!state.drawn) return false;
        const card = state.drawn;
        state.drawn = null;
        state.wastes[move.wIdx].push(card);
        refillDrawn(state);
        return 'place';
      }
      return false;
    },
    onPileClick(state, zone, index, opts, api) {
      // Allow clicking empty/non-empty waste column when drawn card is selected
      if (zone === 'stock') {
        if (state.drawn) {
          api.showToast('場に出ている札を先に組札か捨て場へ置いてください', 2000);
        }
        return true;
      }
      // Quick-send: if tapping a waste top or drawn card, auto-send to foundation if valid
      const card = getCardFrom(state, { zone, index });
      if (card) {
        for (let i = 0; i < 4; i++) {
          if (nextNeededRank(state, i) === card.rank) {
            api.commitMove({ type: 'toFoundation', from: { zone, index }, fIdx: i });
            return true;
          }
        }
      }
      return false;
    },
    getAutoMove(state, source) {
      const card = getCardFrom(state, source);
      if (!card) return null;
      for (let i = 0; i < 4; i++) {
        if (nextNeededRank(state, i) === card.rank) {
          return { type: 'toFoundation', from: source, fIdx: i };
        }
      }
      return null;
    },
    getHint(state) {
      // 1. Waste tops to foundation first (frees blocked cards)
      for (let w = 0; w < 4; w++) {
        const pile = state.wastes[w];
        if (!pile.length) continue;
        const top = pile[pile.length - 1];
        for (let f = 0; f < 4; f++) {
          if (nextNeededRank(state, f) === top.rank) {
            return { from: { zone: 'w' + w, index: pile.length - 1 }, to: { zone: 'f' + f }, message: `捨て場${w + 1}の ${S.rankLabel(top.rank)} を +${STEPS[f]} 列へ置けます` };
          }
        }
      }
      // 2. Drawn card to foundation
      if (state.drawn) {
        for (let f = 0; f < 4; f++) {
          if (nextNeededRank(state, f) === state.drawn.rank) {
            return { from: { zone: 'drawn', index: 0 }, to: { zone: 'f' + f }, message: `山札の ${S.rankLabel(state.drawn.rank)} を +${STEPS[f]} 列へ置けます` };
          }
        }
        // 3. Suggest an empty waste pile, or lowest-count pile
        let bestW = 0;
        for (let w = 1; w < 4; w++) {
          if (state.wastes[w].length < state.wastes[bestW].length) bestW = w;
        }
        return { from: { zone: 'drawn', index: 0 }, to: { zone: 'w' + bestW }, message: `捨て場${bestW + 1}へ置いて次の札をめくりましょう` };
      }
      return null;
    },
    checkWin(state) {
      return state.foundations.every((fp) => fp.length === 13);
    },
    rulesHtml: `
      <h3>カルキュー（Calculation）</h3>
      <p>数学的な戦略が楽しめる名作ソリティアです。スートを問わず、4つの組札に決められた加算ルールで <strong>K</strong> まで積み上げればクリアです。</p>
      <ul>
        <li><strong>A列（+1）：</strong>A, 2, 3, 4, 5, 6, 7, 8, 9, 10, J, Q, K</li>
        <li><strong>2列（+2）：</strong>2, 4, 6, 8, 10, Q, A, 3, 5, 7, 9, J, K</li>
        <li><strong>3列（+3）：</strong>3, 6, 9, Q, 2, 5, 8, J, A, 4, 7, 10, K</li>
        <li><strong>4列（+4）：</strong>4, 8, Q, 3, 7, J, 2, 6, 10, A, 5, 9, K</li>
        <li><strong>捨て場（4列）：</strong>山札から出たカードはどの列にも自由に置けますが、<strong>捨て場同士の移動はできません</strong>（組札へ送るのみ）。</li>
        <li><strong>コツ：</strong>「次: ◯」のガイドを見ながら、出番の早いカードと遅いカードを分けて積みましょう。</li>
      </ul>
    `
  });
})();
