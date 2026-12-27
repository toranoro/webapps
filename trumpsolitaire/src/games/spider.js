/* src/games/spider.js — Spider Solitaire (104 cards, 10 columns, 1/2/4 suits) */
(function () {
  'use strict';
  const S = (window.Solitaire = window.Solitaire || {});

  function isMovableRun(col, startIdx) {
    if (!col || startIdx < 0 || startIdx >= col.length) return false;
    if (!col[startIdx].faceUp) return false;
    for (let i = startIdx; i < col.length - 1; i++) {
      const a = col[i];
      const b = col[i + 1];
      if (!a.faceUp || !b.faceUp) return false;
      if (a.suit !== b.suit || a.rank !== b.rank + 1) return false;
    }
    return true;
  }

  function canDropOnCol(lead, col) {
    if (!col || col.length === 0) return true;
    const top = col[col.length - 1];
    return top.faceUp && top.rank === lead.rank + 1;
  }

  function collectCompletedRuns(state) {
    let collected = 0;
    for (let c = 0; c < 10; c++) {
      const col = state.tableau[c];
      if (col.length < 13) continue;
      const start = col.length - 13;
      const suit = col[start].suit;
      let ok = col[start].faceUp && col[start].rank === 13;
      for (let i = 1; i < 13 && ok; i++) {
        const card = col[start + i];
        if (!card.faceUp || card.suit !== suit || card.rank !== 13 - i) ok = false;
      }
      if (ok) {
        col.splice(start, 13);
        state.completed.push(suit);
        collected += 1;
        if (col.length > 0 && !col[col.length - 1].faceUp) {
          col[col.length - 1].faceUp = true;
        }
      }
    }
    return collected;
  }

  S.registerGame('spider', {
    name: 'スパイダー',
    shortName: 'スパイダー',
    cols: 10,
    getOptionsSchema() {
      return [
        { key: 'spiderSuits', label: 'スート数（難易度）', type: 'select', choices: [{ value: 1, label: '1スート（初級）' }, { value: 2, label: '2スート（中級）' }, { value: 4, label: '4スート（上級）' }] },
        { key: 'spiderRelaxEmpty', label: '空き列があっても山札を配る', type: 'checkbox' }
      ];
    },
    getBadge(state) {
      return `${state.suitsMode}スート / 完成 ${state.completed.length}/8`;
    },
    init(seed, opts) {
      const suitsMode = (opts && (opts.spiderSuits === 2 || opts.spiderSuits === 4)) ? opts.spiderSuits : 1;
      const deck = S.shuffle(S.createDeck({ spiderMode: suitsMode }), seed);
      const tableau = Array.from({ length: 10 }, () => []);
      let k = 0;
      for (let c = 0; c < 10; c++) {
        const count = c < 4 ? 6 : 5;
        for (let r = 0; r < count; r++) {
          const card = deck[k++];
          card.faceUp = (r === count - 1);
          tableau[c].push(card);
        }
      }
      const stock = deck.slice(k).map((c) => { c.faceUp = false; return c; });
      return {
        tableau,
        stock,
        completed: [],
        suitsMode
      };
    },
    render(boardEl, state, h) {
      const topRow = document.createElement('div');
      topRow.className = 'board-row sp-top';

      // Completed 8 sets on left
      const doneGroup = document.createElement('div');
      doneGroup.className = 'sp-completed-group';
      for (let i = 0; i < 8; i++) {
        const suit = state.completed[i];
        const slot = document.createElement('div');
        slot.className = 'sp-done-slot' + (suit ? ' is-filled' : '');
        if (suit) {
          slot.innerHTML = S.suitSVG(suit, h.metrics.compact ? 14 : 20);
        } else {
          slot.innerHTML = '<span class="sp-done-dot"></span>';
        }
        doneGroup.appendChild(slot);
      }
      topRow.appendChild(doneGroup);

      // Stock deals on right (shows how many 10-card deals remain)
      const dealsLeft = Math.floor(state.stock.length / 10);
      const stockWrap = document.createElement('div');
      stockWrap.className = 'sp-stock-wrap';
      stockWrap.dataset.zone = 'stock';
      if (dealsLeft > 0) {
        for (let d = 0; d < dealsLeft; d++) {
          const back = h.createCardEl({ suit: 'spades', rank: 1, faceUp: false }, { zone: 'stock', index: d, hintSource: d === dealsLeft - 1 && h.isHintSource('stock') });
          back.style.position = 'absolute';
          back.style.right = (d * (h.metrics.compact ? 7 : 12)) + 'px';
          back.style.top = '0';
          back.style.zIndex = String(d + 1);
          if (d === dealsLeft - 1) {
            back.innerHTML += `<span class="pile-count">×${dealsLeft}</span>`;
          }
          stockWrap.appendChild(back);
        }
      } else {
        stockWrap.appendChild(h.createEmptySlot({ zone: 'stock', label: '0' }));
      }
      topRow.appendChild(stockWrap);
      boardEl.appendChild(topRow);

      // 10 Tableau columns
      const tabRow = document.createElement('div');
      tabRow.className = 'tableau-row cols-10';
      const maxHeight = Math.max(h.metrics.cardH + 30, h.metrics.boardH - h.metrics.cardH - 36);

      for (let c = 0; c < 10; c++) {
        const col = state.tableau[c];
        const tZone = 't' + c;
        const colEl = document.createElement('div');
        colEl.className = 'tableau-col';
        colEl.dataset.zone = tZone;

        if (col.length === 0) {
          colEl.appendChild(h.createEmptySlot({ zone: tZone, hintTarget: h.isHintTarget(tZone) }));
        } else {
          let rawH = h.metrics.cardH;
          for (let i = 0; i < col.length - 1; i++) {
            rawH += col[i].faceUp ? h.metrics.stackUp : h.metrics.stackDown;
          }
          const scale = rawH > maxHeight ? Math.max(0.36, (maxHeight - h.metrics.cardH) / Math.max(1, rawH - h.metrics.cardH)) : 1;
          const sDown = Math.max(4, Math.round(h.metrics.stackDown * scale));
          const sUp = Math.max(13, Math.round(h.metrics.stackUp * scale));

          let y = 0;
          for (let i = 0; i < col.length; i++) {
            const card = col[i];
            const movable = isMovableRun(col, i);
            const el = h.createCardEl(card, {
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
            y += card.faceUp ? sUp : sDown;
          }
          colEl.style.minHeight = (y + h.metrics.cardH - (col[col.length - 1].faceUp ? sUp : sDown)) + 'px';
        }
        tabRow.appendChild(colEl);
      }
      boardEl.appendChild(tabRow);
    },
    canDrag(state, source) {
      if (!source.zone.startsWith('t')) return false;
      const c = Number(source.zone.slice(1));
      return isMovableRun(state.tableau[c], source.index);
    },
    getDropTargets(state, source) {
      if (!source.zone.startsWith('t')) return [];
      const sc = Number(source.zone.slice(1));
      const col = state.tableau[sc];
      if (!isMovableRun(col, source.index)) return [];
      const lead = col[source.index];
      const targets = [];
      for (let dc = 0; dc < 10; dc++) {
        if (dc === sc) continue;
        if (canDropOnCol(lead, state.tableau[dc])) {
          targets.push({ toZone: 't' + dc, move: { type: 'move', from: source, toZone: 't' + dc } });
        }
      }
      return targets;
    },
    applyMove(state, move, opts) {
      if (move.type === 'deal') {
        if (state.stock.length < 10) return false;
        const relax = !!(opts && opts.spiderRelaxEmpty);
        if (!relax && state.tableau.some((col) => col.length === 0)) {
          return false;
        }
        for (let c = 0; c < 10; c++) {
          const card = state.stock.pop();
          card.faceUp = true;
          state.tableau[c].push(card);
        }
        const got = collectCompletedRuns(state);
        return got > 0 ? { sound: 'foundation', message: `13枚揃いました！ (${state.completed.length}/8)` } : 'flip';
      }

      if (move.type === 'move') {
        const sc = Number(move.from.zone.slice(1));
        const dc = Number(move.toZone.slice(1));
        if (sc === dc) return false;
        const srcCol = state.tableau[sc];
        const dstCol = state.tableau[dc];
        if (!isMovableRun(srcCol, move.from.index)) return false;
        if (!canDropOnCol(srcCol[move.from.index], dstCol)) return false;

        const moving = srcCol.splice(move.from.index);
        dstCol.push(...moving);
        if (srcCol.length > 0 && !srcCol[srcCol.length - 1].faceUp) {
          srcCol[srcCol.length - 1].faceUp = true;
        }
        const got = collectCompletedRuns(state);
        return got > 0 ? { sound: 'foundation', message: `13枚揃いました！ (${state.completed.length}/8)` } : 'place';
      }
      return false;
    },
    onPileClick(state, zone, index, opts, api) {
      if (zone === 'stock') {
        if (state.stock.length < 10) {
          api.showToast('山札はもうありません', 1500);
          return true;
        }
        const relax = !!(opts && opts.spiderRelaxEmpty);
        if (!relax && state.tableau.some((col) => col.length === 0)) {
          S.audio.playError();
          api.showToast('空き列があるため配れません（設定で緩和できます）', 2400);
          return true;
        }
        api.commitMove({ type: 'deal' });
        return true;
      }
      return false;
    },
    getAutoMove(state, source) {
      if (!source.zone.startsWith('t')) return null;
      const sc = Number(source.zone.slice(1));
      const col = state.tableau[sc];
      if (!isMovableRun(col, source.index)) return null;
      const lead = col[source.index];
      let sameSuit = null;
      let anySuit = null;
      let empty = null;

      for (let dc = 0; dc < 10; dc++) {
        if (dc === sc) continue;
        const dst = state.tableau[dc];
        if (dst.length === 0) {
          if (!empty && source.index > 0) empty = { type: 'move', from: source, toZone: 't' + dc };
        } else {
          const top = dst[dst.length - 1];
          if (top.faceUp && top.rank === lead.rank + 1) {
            if (top.suit === lead.suit && !sameSuit) {
              sameSuit = { type: 'move', from: source, toZone: 't' + dc };
            } else if (!anySuit) {
              anySuit = { type: 'move', from: source, toZone: 't' + dc };
            }
          }
        }
      }
      return sameSuit || anySuit || empty;
    },
    getHint(state, opts) {
      let best = null;
      for (let sc = 0; sc < 10; sc++) {
        const src = state.tableau[sc];
        for (let i = src.length - 1; i >= 0; i--) {
          if (!isMovableRun(src, i)) break;
          const lead = src[i];
          const prev = i > 0 ? src[i - 1] : null;
          // Skip breaking a same-suit run unless moving to another same-suit run
          const breaksSame = prev && prev.faceUp && prev.suit === lead.suit && prev.rank === lead.rank + 1;
          for (let dc = 0; dc < 10; dc++) {
            if (dc === sc) continue;
            const dst = state.tableau[dc];
            if (!dst.length) continue;
            const top = dst[dst.length - 1];
            if (top.rank === lead.rank + 1) {
              const isSame = top.suit === lead.suit;
              if (breaksSame && !isSame) continue;
              const score = (isSame ? 100 : 20) + (prev && !prev.faceUp ? 30 : 0) + (i === 0 ? 15 : 0);
              if (!best || score > best.score) {
                best = {
                  score,
                  from: { zone: 't' + sc, index: i },
                  to: { zone: 't' + dc },
                  message: `${S.suitSymbol(lead.suit)}${S.rankLabel(lead.rank)} を ${S.suitSymbol(top.suit)}${S.rankLabel(top.rank)} の上へ移動できます`
                };
              }
            }
          }
        }
      }
      if (best) return best;
      if (state.stock.length >= 10) {
        const relax = !!(opts && opts.spiderRelaxEmpty);
        const hasEmpty = state.tableau.some((col) => col.length === 0);
        if (hasEmpty && !relax) {
          const donor = state.tableau.findIndex((col) => col.length >= 2 && isMovableRun(col, col.length - 1));
          const emptyIdx = state.tableau.findIndex((col) => col.length === 0);
          if (donor >= 0 && emptyIdx >= 0) {
            return { from: { zone: 't' + donor, index: state.tableau[donor].length - 1 }, to: { zone: 't' + emptyIdx }, message: '空き列を埋めてから山札を配れます' };
          }
        }
        return { from: { zone: 'stock' }, to: null, message: '山札を配りましょう' };
      }
      return null;
    },
    checkWin(state) {
      return state.completed.length === 8;
    },
    rulesHtml: `
      <h3>スパイダー（Spider）</h3>
      <p>2組（計104枚）のトランプで、同スートの <strong>K → Q → ... → A</strong> を8セット完成させればクリアです。</p>
      <ul>
        <li><strong>単体移動：</strong>スートを問わず、1つ大きい数字の上に重ねられます。</li>
        <li><strong>複数枚移動：</strong>同じスートで連続降順の並びのみまとめて動かせます。</li>
        <li><strong>空き列：</strong>任意のカードまたは同スート連続降順の束を置けます。</li>
        <li><strong>山札：</strong>原則すべての列に1枚以上ある状態で配ります（設定で緩和可能）。</li>
        <li><strong>難易度：</strong>設定（⚙）から 1スート（初級）／2スート（中級）／4スート（上級）を切替できます。</li>
      </ul>
    `
  });
})();
