/* src/games/golf.js — Golf Solitaire (7×5 face-up, ±1 matching, optional K↔A wrap) */
(function () {
  'use strict';
  const S = (window.Solitaire = window.Solitaire || {});

  function isAdjacentRank(r1, r2, wrap) {
    const diff = Math.abs(r1 - r2);
    if (diff === 1) return true;
    return !!wrap && diff === 12;
  }

  S.registerGame('golf', {
    name: 'ゴルフ',
    shortName: 'ゴルフ',
    cols: 7,
    getOptionsSchema() {
      return [
        { key: 'golfWrap', label: 'K ↔ A の循環（ラップ）を許可', type: 'checkbox' }
      ];
    },
    getBadge(state, opts) {
      const rem = state.tableau.reduce((a, c) => a + c.length, 0);
      return `残り ${rem}枚 / ${(opts && opts.golfWrap !== false) ? 'K↔A可' : '循環なし'}`;
    },
    init(seed) {
      const deck = S.shuffle(S.createDeck({ decks: 1 }), seed);
      const tableau = Array.from({ length: 7 }, () => []);
      let k = 0;
      for (let c = 0; c < 7; c++) {
        for (let r = 0; r < 5; r++) {
          const card = deck[k++];
          card.faceUp = true;
          tableau[c].push(card);
        }
      }
      const waste = [deck[k++]];
      waste[0].faceUp = true;
      const stock = deck.slice(k).map((c) => { c.faceUp = false; return c; });
      return { tableau, stock, waste };
    },
    render(boardEl, state, h) {
      const wrap = h.options.golfWrap !== false;
      const top = state.waste[state.waste.length - 1];

      // 7 tableau columns
      const tabRow = document.createElement('div');
      tabRow.className = 'tableau-row cols-7 gf-tableau';
      const stepY = Math.max(20, Math.round(h.metrics.cardH * 0.28));

      for (let c = 0; c < 7; c++) {
        const col = state.tableau[c];
        const tZone = 't' + c;
        const colEl = document.createElement('div');
        colEl.className = 'tableau-col';
        colEl.dataset.zone = tZone;
        if (col.length === 0) {
          colEl.appendChild(h.createEmptySlot({ zone: tZone }));
        } else {
          for (let i = 0; i < col.length; i++) {
            const isBottom = i === col.length - 1;
            const playable = isBottom && top && isAdjacentRank(col[i].rank, top.rank, wrap);
            const el = h.createCardEl(col[i], {
              zone: tZone,
              index: i,
              draggable: playable,
              hintSource: isBottom && h.isHintSource(tZone, i),
              extraClass: playable ? 'is-playable-glow' : (isBottom ? '' : 'is-covered')
            });
            el.style.position = 'absolute';
            el.style.top = (i * stepY) + 'px';
            el.style.left = '0';
            el.style.zIndex = String(i + 1);
            colEl.appendChild(el);
          }
          colEl.style.minHeight = ((col.length - 1) * stepY + h.metrics.cardH) + 'px';
        }
        tabRow.appendChild(colEl);
      }
      boardEl.appendChild(tabRow);

      // Bottom: Stock & Waste centered
      const botRow = document.createElement('div');
      botRow.className = 'board-row gf-bottom';

      const stockSlot = document.createElement('div');
      stockSlot.className = 'pile stock-pile';
      stockSlot.dataset.zone = 'stock';
      if (state.stock.length > 0) {
        const back = h.createCardEl(state.stock[state.stock.length - 1], { zone: 'stock', index: state.stock.length - 1, hintSource: h.isHintSource('stock') });
        back.innerHTML += `<span class="pile-count">${state.stock.length}</span>`;
        stockSlot.appendChild(back);
      } else {
        stockSlot.appendChild(h.createEmptySlot({ zone: 'stock', label: '空' }));
      }
      botRow.appendChild(stockSlot);

      const wasteWrap = document.createElement('div');
      wasteWrap.className = 'gf-waste-wrap';
      const wasteSlot = document.createElement('div');
      wasteSlot.className = 'pile waste-pile';
      wasteSlot.dataset.zone = 'waste';
      if (top) {
        wasteSlot.appendChild(h.createCardEl(top, { zone: 'waste', index: state.waste.length - 1, hintTarget: h.isHintTarget('waste') }));
      }
      wasteWrap.appendChild(wasteSlot);

      if (top) {
        const prevR = top.rank === 1 ? (wrap ? 'K' : 'なし') : S.rankLabel(top.rank - 1);
        const nextR = top.rank === 13 ? (wrap ? 'A' : 'なし') : S.rankLabel(top.rank + 1);
        const badge = document.createElement('div');
        badge.className = 'inline-guide-badge';
        badge.textContent = `次: ${prevR} / ${nextR}`;
        wasteWrap.appendChild(badge);
      }
      botRow.appendChild(wasteWrap);
      boardEl.appendChild(botRow);
    },
    canDrag(state, source, opts) {
      if (!source.zone.startsWith('t')) return false;
      const c = Number(source.zone.slice(1));
      const col = state.tableau[c];
      if (!col || source.index !== col.length - 1) return false;
      const top = state.waste[state.waste.length - 1];
      return !!(top && isAdjacentRank(col[source.index].rank, top.rank, opts.golfWrap !== false));
    },
    getDropTargets(state, source, opts) {
      if (!this.canDrag(state, source, opts)) return [];
      return [{ toZone: 'waste', move: { type: 'pick', col: Number(source.zone.slice(1)) } }];
    },
    applyMove(state, move, opts) {
      if (move.type === 'draw') {
        if (!state.stock.length) return false;
        const c = state.stock.pop();
        c.faceUp = true;
        state.waste.push(c);
        return 'flip';
      }
      if (move.type === 'pick') {
        const col = state.tableau[move.col];
        if (!col || !col.length) return false;
        const card = col[col.length - 1];
        const top = state.waste[state.waste.length - 1];
        if (!top || !isAdjacentRank(card.rank, top.rank, opts.golfWrap !== false)) return false;
        col.pop();
        state.waste.push(card);
        return 'clear';
      }
      return false;
    },
    onPileClick(state, zone, index, opts, api) {
      if (zone === 'stock') {
        if (!state.stock.length) {
          S.audio.playError();
          api.showToast('山札がなくなりました', 1600);
          return true;
        }
        api.commitMove({ type: 'draw' });
        return true;
      }
      if (zone.startsWith('t')) {
        const c = Number(zone.slice(1));
        const col = state.tableau[c];
        if (!col || index !== col.length - 1) return true;
        const top = state.waste[state.waste.length - 1];
        if (top && isAdjacentRank(col[index].rank, top.rank, opts.golfWrap !== false)) {
          api.commitMove({ type: 'pick', col: c });
        } else {
          S.audio.playError();
        }
        return true;
      }
      return false;
    },
    getAutoMove(state, source, opts) {
      if (!this.canDrag(state, source, opts)) return null;
      return { type: 'pick', col: Number(source.zone.slice(1)) };
    },
    getHint(state, opts) {
      const wrap = opts.golfWrap !== false;
      const top = state.waste[state.waste.length - 1];
      if (!top) return null;
      // Prefer taller column
      let best = null;
      for (let c = 0; c < 7; c++) {
        const col = state.tableau[c];
        if (!col.length) continue;
        const card = col[col.length - 1];
        if (isAdjacentRank(card.rank, top.rank, wrap)) {
          if (!best || col.length > best.len) {
            best = { len: col.length, from: { zone: 't' + c, index: col.length - 1 }, to: { zone: 'waste' }, message: `${S.suitSymbol(card.suit)}${S.rankLabel(card.rank)} を捨て札へ重ねられます` };
          }
        }
      }
      if (best) return best;
      if (state.stock.length) return { from: { zone: 'stock' }, to: null, message: '取れる札がないため山札をめくりましょう' };
      return null;
    },
    checkWin(state) {
      return state.tableau.every((col) => col.length === 0);
    },
    rulesHtml: `
      <h3>ゴルフ（Golf）</h3>
      <p>スピード感あふれるパズル系ソリティアです。場札7列×5枚をすべて捨て札に回収すればクリアです。</p>
      <ul>
        <li>各列の<strong>一番下</strong>のカードのみ選択できます。</li>
        <li>捨て札のトップより <strong>±1 の数字</strong>（スート不問）を拾えます。</li>
        <li>設定（⚙）で <code>K ↔ A</code> を繋ぐ循環（ラップ）の ON / OFF を切り替えられます。</li>
        <li>山札は1周のみ（戻せません）。Undoを活用して最善手を探しましょう。</li>
      </ul>
    `
  });
})();
