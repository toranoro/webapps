/* src/games/pyramid.js — Pyramid Solitaire (28-card pyramid, sum to 13, King solo) */
(function () {
  'use strict';
  const S = (window.Solitaire = window.Solitaire || {});

  function pZone(r, c) {
    return `p_${r}_${c}`;
  }

  function parsePZone(zone) {
    if (!zone.startsWith('p_')) return null;
    const parts = zone.split('_');
    return { r: Number(parts[1]), c: Number(parts[2]) };
  }

  function isExposed(state, r, c) {
    if (!state.pyramid[r] || !state.pyramid[r][c]) return false;
    if (r === 6) return true;
    return !state.pyramid[r + 1][c] && !state.pyramid[r + 1][c + 1];
  }

  function getCardAt(state, zone) {
    if (zone === 'waste') {
      return state.waste.length ? state.waste[state.waste.length - 1] : null;
    }
    const p = parsePZone(zone);
    if (p && isExposed(state, p.r, p.c)) {
      return state.pyramid[p.r][p.c];
    }
    return null;
  }

  function canPair(a, b) {
    return !!(a && b && a.id !== b.id && a.rank + b.rank === 13);
  }

  function removeAt(state, zone) {
    if (zone === 'waste') {
      state.waste.pop();
      return;
    }
    const p = parsePZone(zone);
    if (p) state.pyramid[p.r][p.c] = null;
  }

  function getMaxPasses(opts) {
    const val = opts && opts.pyramidRedeals;
    if (val === 0) return 0; // unlimited
    if (val === 1) return 1;
    return 3; // default 3 passes
  }

  S.registerGame('pyramid', {
    name: 'ピラミッド',
    shortName: 'ピラミッド',
    cols: 7,
    getOptionsSchema() {
      return [
        { key: 'pyramidRedeals', label: '山札の周回数制限', type: 'select', choices: [{ value: 1, label: '1周のみ' }, { value: 3, label: '3周まで（標準）' }, { value: 0, label: '無制限' }] }
      ];
    },
    getBadge(state, opts) {
      const rem = state.pyramid.flat().filter(Boolean).length;
      const maxP = getMaxPasses(opts);
      const passLabel = maxP === 0 ? '無制限' : `${state.pass}/${maxP}周`;
      return `残り ${rem}枚 / ${passLabel}`;
    },
    init(seed) {
      const deck = S.shuffle(S.createDeck({ decks: 1 }), seed);
      const pyramid = [];
      let k = 0;
      for (let r = 0; r < 7; r++) {
        const row = [];
        for (let c = 0; c <= r; c++) {
          const card = deck[k++];
          card.faceUp = true;
          row.push(card);
        }
        pyramid.push(row);
      }
      const stock = deck.slice(k).map((c) => { c.faceUp = false; return c; });
      return { pyramid, stock, waste: [], pass: 1 };
    },
    render(boardEl, state, h) {
      const maxPasses = getMaxPasses(h.options);
      const pyWrap = document.createElement('div');
      pyWrap.className = 'py-grid';

      const w = h.metrics.cardW;
      const ch = h.metrics.cardH;
      const gx = h.metrics.gap;
      const rowStep = Math.max(22, Math.round(ch * (h.metrics.compact ? 0.34 : 0.38)));
      const totalW = 7 * w + 6 * gx;
      pyWrap.style.width = totalW + 'px';
      pyWrap.style.height = (6 * rowStep + ch) + 'px';

      for (let r = 0; r < 7; r++) {
        const rowCount = r + 1;
        const rowW = rowCount * w + (rowCount - 1) * gx;
        const startX = (totalW - rowW) / 2;
        for (let c = 0; c <= r; c++) {
          const card = state.pyramid[r][c];
          if (!card) continue;
          const zone = pZone(r, c);
          const exposed = isExposed(state, r, c);
          const el = h.createCardEl(card, {
            zone,
            index: 0,
            draggable: exposed,
            disabled: !exposed,
            selected: h.isSelected(zone, 0),
            hintSource: h.isHintSource(zone, 0),
            hintTarget: h.isHintTarget(zone)
          });
          el.style.position = 'absolute';
          el.style.left = (startX + c * (w + gx)) + 'px';
          el.style.top = (r * rowStep) + 'px';
          el.style.zIndex = String(r * 10 + c + 1);
          pyWrap.appendChild(el);
        }
      }
      boardEl.appendChild(pyWrap);

      // Bottom: Stock + Waste + helper note
      const botRow = document.createElement('div');
      botRow.className = 'board-row py-bottom';

      const stockSlot = document.createElement('div');
      stockSlot.className = 'pile stock-pile';
      stockSlot.dataset.zone = 'stock';
      if (state.stock.length > 0) {
        const back = h.createCardEl(state.stock[state.stock.length - 1], { zone: 'stock', index: state.stock.length - 1, hintSource: h.isHintSource('stock') });
        back.innerHTML += `<span class="pile-count">${state.stock.length}</span>`;
        stockSlot.appendChild(back);
      } else {
        const canRecycle = state.waste.length > 0 && (maxPasses === 0 || state.pass < maxPasses);
        stockSlot.appendChild(h.createEmptySlot({
          zone: 'stock',
          label: canRecycle ? '↻' : '×',
          extraClass: canRecycle ? 'is-recycle' : 'is-exhausted',
          hintSource: h.isHintSource('stock')
        }));
      }
      botRow.appendChild(stockSlot);

      const wasteSlot = document.createElement('div');
      wasteSlot.className = 'pile waste-pile';
      wasteSlot.dataset.zone = 'waste';
      if (state.waste.length === 0) {
        wasteSlot.appendChild(h.createEmptySlot({ zone: 'waste', label: '捨' }));
      } else {
        const topIdx = state.waste.length - 1;
        wasteSlot.appendChild(h.createCardEl(state.waste[topIdx], {
          zone: 'waste',
          index: topIdx,
          draggable: true,
          selected: h.isSelected('waste', topIdx),
          hintSource: h.isHintSource('waste', topIdx),
          hintTarget: h.isHintTarget('waste')
        }));
      }
      botRow.appendChild(wasteSlot);

      const info = document.createElement('div');
      info.className = 'inline-guide-badge';
      info.textContent = '合計13で消去 / Kは単独';
      botRow.appendChild(info);

      boardEl.appendChild(botRow);
    },
    canDrag(state, source) {
      return !!getCardAt(state, source.zone);
    },
    getDropTargets(state, source) {
      const a = getCardAt(state, source.zone);
      if (!a) return [];
      const targets = [];
      for (let r = 0; r < 7; r++) {
        for (let c = 0; c <= r; c++) {
          const z = pZone(r, c);
          if (z === source.zone) continue;
          const b = getCardAt(state, z);
          if (canPair(a, b)) {
            targets.push({ toZone: z, move: { type: 'pair', a: source.zone, b: z } });
          }
        }
      }
      if (source.zone !== 'waste') {
        const b = getCardAt(state, 'waste');
        if (canPair(a, b)) {
          targets.push({ toZone: 'waste', move: { type: 'pair', a: source.zone, b: 'waste' } });
        }
      }
      return targets;
    },
    applyMove(state, move, opts) {
      if (move.type === 'draw') {
        if (state.stock.length > 0) {
          const c = state.stock.pop();
          c.faceUp = true;
          state.waste.push(c);
          return 'flip';
        }
        const maxP = getMaxPasses(opts);
        if (state.waste.length > 0 && (maxP === 0 || state.pass < maxP)) {
          while (state.waste.length > 0) {
            const c = state.waste.pop();
            c.faceUp = false;
            state.stock.push(c);
          }
          state.pass += 1;
          return 'flip';
        }
        return false;
      }
      if (move.type === 'king') {
        const card = getCardAt(state, move.zone);
        if (!card || card.rank !== 13) return false;
        removeAt(state, move.zone);
        return 'clear';
      }
      if (move.type === 'pair') {
        const a = getCardAt(state, move.a);
        const b = getCardAt(state, move.b);
        if (!canPair(a, b)) return false;
        removeAt(state, move.a);
        removeAt(state, move.b);
        return 'clear';
      }
      return false;
    },
    onPileClick(state, zone, index, opts, api) {
      if (zone === 'stock') {
        const maxP = getMaxPasses(opts);
        if (state.stock.length === 0 && (state.waste.length === 0 || (maxP > 0 && state.pass >= maxP))) {
          S.audio.playError();
          api.showToast('山札の周回上限に達しました', 1800);
          return true;
        }
        api.commitMove({ type: 'draw' });
        return true;
      }

      const card = getCardAt(state, zone);
      if (!card) return true; // ignore blocked pyramid card taps

      // King solo clear immediately
      if (card.rank === 13) {
        api.commitMove({ type: 'king', zone });
        return true;
      }

      const sel = api.getSelected();
      if (sel) {
        if (sel.zone === zone) {
          api.select(null);
          return true;
        }
        const selCard = getCardAt(state, sel.zone);
        if (canPair(selCard, card)) {
          api.commitMove({ type: 'pair', a: sel.zone, b: zone });
          return true;
        }
      }
      api.select(zone, zone === 'waste' ? state.waste.length - 1 : 0);
      return true;
    },
    getAutoMove(state, source) {
      const a = getCardAt(state, source.zone);
      if (!a) return null;
      if (a.rank === 13) return { type: 'king', zone: source.zone };
      return null;
    },
    getHint(state, opts) {
      const exposed = [];
      for (let r = 0; r < 7; r++) {
        for (let c = 0; c <= r; c++) {
          if (isExposed(state, r, c)) {
            exposed.push({ zone: pZone(r, c), card: state.pyramid[r][c] });
          }
        }
      }
      const wTop = state.waste.length ? { zone: 'waste', card: state.waste[state.waste.length - 1] } : null;
      const all = wTop ? exposed.concat([wTop]) : exposed;

      // King solo
      const k = all.find((x) => x.card.rank === 13);
      if (k) return { from: { zone: k.zone, index: k.zone === 'waste' ? state.waste.length - 1 : 0 }, to: null, message: 'K は単独で消去できます' };

      // Pair
      for (let i = 0; i < all.length; i++) {
        for (let j = i + 1; j < all.length; j++) {
          if (all[i].card.rank + all[j].card.rank === 13) {
            return {
              from: { zone: all[i].zone, index: all[i].zone === 'waste' ? state.waste.length - 1 : 0 },
              to: { zone: all[j].zone },
              message: `${S.rankLabel(all[i].card.rank)} と ${S.rankLabel(all[j].card.rank)} のペアで13になります`
            };
          }
        }
      }

      const maxP = getMaxPasses(opts);
      if (state.stock.length > 0 || (state.waste.length > 0 && (maxP === 0 || state.pass < maxP))) {
        return { from: { zone: 'stock' }, to: null, message: 'ペアが見つかりません。山札をめくりましょう' };
      }
      return null;
    },
    checkWin(state) {
      return state.pyramid.every((row) => row.every((c) => !c));
    },
    rulesHtml: `
      <h3>ピラミッド（Pyramid）</h3>
      <p>ピラミッド状に並んだ28枚のカードをすべて取り除けばクリアです。</p>
      <ul>
        <li><strong>露出カード：</strong>左右の子カードが取り除かれたカードと、捨て札の一番上のカードが使えます。</li>
        <li><strong>消去条件：</strong>合計が <strong>13</strong> になる2枚をタップ（またはドラッグで重ねる）して消去します。<code>K（13）</code> は単独タップで消せます。</li>
        <li>数値：<code>A=1, J=11, Q=12, K=13</code></li>
        <li>山札の周回制限は設定（⚙）で「1周／3周（標準）／無制限」から選べます。</li>
      </ul>
    `
  });
})();
