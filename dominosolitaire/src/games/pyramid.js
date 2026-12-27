/* Domino Solitaire — Game 3: Domino Pyramid (ドミノ・ピラミッド) */
(function (App) {
  'use strict';

  App.Games = App.Games || {};

  function isExposed(state, r, c) {
    var tile = state.rows[r][c];
    if (!tile || tile.removed) return false;
    if (r === 6) return true;
    return state.rows[r + 1][c].removed && state.rows[r + 1][c + 1].removed;
  }

  function isSolo(tile) {
    return tile.sum === 12 || tile.sum === 0;
  }

  function getExposedList(state) {
    var list = [];
    for (var r = 0; r < state.rows.length; r++) {
      for (var c = 0; c < state.rows[r].length; c++) {
        if (isExposed(state, r, c)) {
          list.push(state.rows[r][c]);
        }
      }
    }
    return list;
  }

  function remainingCount(state) {
    var n = 0;
    for (var r = 0; r < state.rows.length; r++) {
      for (var c = 0; c < state.rows[r].length; c++) {
        if (!state.rows[r][c].removed) n++;
      }
    }
    return n;
  }

  function findHint(state) {
    var exposed = getExposedList(state);
    for (var i = 0; i < exposed.length; i++) {
      if (isSolo(exposed[i])) {
        return {
          tileIds: [exposed[i].id],
          message: exposed[i].a + '-' + exposed[i].b + ' は単独で消去できます'
        };
      }
    }
    for (var a = 0; a < exposed.length; a++) {
      for (var b = a + 1; b < exposed.length; b++) {
        if (exposed[a].sum + exposed[b].sum === 12) {
          return {
            tileIds: [exposed[a].id, exposed[b].id],
            message: exposed[a].a + '-' + exposed[a].b + ' と ' + exposed[b].a + '-' + exposed[b].b + '（合計12）'
          };
        }
      }
    }
    return null;
  }

  App.Games.pyramid = {
    id: 'pyramid',

    init: function (seed) {
      var deck = App.Domino.shuffleDeck(seed);
      var rows = [];
      var idx = 0;
      for (var r = 0; r < 7; r++) {
        var row = [];
        for (var c = 0; c <= r; c++) {
          var t = deck[idx++];
          row.push({ id: t.id, a: t.a, b: t.b, sum: t.sum, isDouble: t.isDouble, removed: false });
        }
        rows.push(row);
      }
      return {
        seed: seed,
        rows: rows,
        selectedId: null,
        moves: 0
      };
    },

    cloneState: function (state) {
      return {
        seed: state.seed,
        rows: state.rows.map(function (row) {
          return row.map(function (t) {
            return { id: t.id, a: t.a, b: t.b, sum: t.sum, isDouble: t.isDouble, removed: t.removed };
          });
        }),
        selectedId: null,
        moves: state.moves
      };
    },

    getHud: function (state) {
      var rem = remainingCount(state);
      return {
        primaryLabel: '残り',
        primaryValue: rem + ' / 28',
        secondaryLabel: '露出',
        secondaryValue: getExposedList(state).length + '枚'
      };
    },

    getHint: findHint,

    isFinished: function (state) {
      var rem = remainingCount(state);
      if (rem === 0) {
        return {
          status: 'won',
          summary: 'ピラミッドを頂上まで崩し切りました！',
          score: 500,
          remaining: 0
        };
      }
      if (!findHint(state)) {
        return {
          status: 'lost',
          summary: '露出牌で合計12のペアが作れません（残り ' + rem + ' 枚）',
          score: (28 - rem) * 15,
          remaining: rem
        };
      }
      return { status: 'playing', remaining: rem };
    },

    render: function (container, state, api) {
      container.innerHTML = '';
      var wrap = document.createElement('div');
      wrap.className = 'game-view pyramid-view';

      var subbar = document.createElement('div');
      subbar.className = 'sub-bar';
      subbar.innerHTML = '<span class="sub-hint">下の2枚が消えた露出牌から、合計12のペアで崩す（6-6・0-0は単独可）</span>';
      wrap.appendChild(subbar);

      var exposed = getExposedList(state);
      var exposedById = {};
      for (var e = 0; e < exposed.length; e++) {
        exposedById[exposed[e].id] = exposed[e];
      }

      var selectedTile = state.selectedId ? exposedById[state.selectedId] : null;
      if (!selectedTile) state.selectedId = null;

      var hintSet = api.hintIds || [];
      var board = document.createElement('div');
      board.className = 'pyramid-board';

      function attemptSolo(tile) {
        api.pushUndo();
        tile.removed = true;
        state.selectedId = null;
        state.moves += 1;
        App.Audio.playPop(tile.sum === 12 ? 3 : 2);
        api.toast(tile.a + '-' + tile.b + ' を単独消去！');
        api.onStateChange();
      }

      function attemptPair(t1, t2) {
        if (!t1 || !t2 || t1.id === t2.id) return false;
        if (t1.sum + t2.sum !== 12) {
          App.Audio.playError();
          api.toast('合計が ' + (t1.sum + t2.sum) + ' です（12で消去）');
          return false;
        }
        api.pushUndo();
        t1.removed = true;
        t2.removed = true;
        state.selectedId = null;
        state.moves += 1;
        App.Audio.playPop(2);
        api.onStateChange();
        return true;
      }

      for (var r = 0; r < state.rows.length; r++) {
        var rowEl = document.createElement('div');
        rowEl.className = 'pyramid-row';
        rowEl.style.setProperty('--row-idx', String(r));
        rowEl.style.zIndex = String(r + 1);

        for (var c = 0; c < state.rows[r].length; c++) {
          var tile = state.rows[r][c];
          var slot = document.createElement('div');
          slot.className = 'pyramid-slot';

          if (!tile.removed) {
            var exp = isExposed(state, r, c);
            var cls = 'pyramid-tile ' + (exp ? 'is-exposed' : 'is-covered');
            var isSelected = exp && selectedTile && selectedTile.id === tile.id;
            var isMatch = exp && selectedTile && !isSelected && (selectedTile.sum + tile.sum === 12);
            var solo = exp && isSolo(tile);

            if (isSelected) cls += ' is-selected';
            if (api.settings.highlight && solo && !selectedTile) cls += ' is-solo-ready';
            if (api.settings.highlight && isMatch) cls += ' is-playable';
            if (hintSet.indexOf(tile.id) !== -1) cls += ' is-hint';

            var el = App.Domino.createTileElement(tile, {
              orientation: 'v',
              colorPips: api.settings.colorPips,
              className: cls,
              badge: exp && api.settings.highlight ? tile.sum : null
            });

            if (!exp) {
              el.disabled = true;
              el.setAttribute('aria-disabled', 'true');
            } else {
              el.dataset.dropTarget = 'tile';
              (function (curTile, curEl) {
                curEl.addEventListener('click', function () {
                  if (App.Drag.wasJustDragging()) return;
                  api.clearHint();

                  if (state.selectedId === curTile.id) {
                    if (isSolo(curTile)) {
                      attemptSolo(curTile);
                    } else {
                      state.selectedId = null;
                      App.Audio.playSelect();
                      api.rerender();
                    }
                    return;
                  }
                  if (selectedTile) {
                    if (!attemptPair(selectedTile, curTile)) {
                      if (isSolo(curTile)) {
                        attemptSolo(curTile);
                      } else {
                        state.selectedId = curTile.id;
                        api.rerender();
                      }
                    }
                    return;
                  }
                  if (isSolo(curTile)) {
                    attemptSolo(curTile);
                    return;
                  }
                  state.selectedId = curTile.id;
                  App.Audio.playSelect();
                  api.rerender();
                });

                App.Drag.attach(curEl, {
                  canDrag: function () { return true; },
                  canDrop: function (targetEl) {
                    var t = exposedById[targetEl.dataset.id];
                    return !!t && t.id !== curTile.id && (curTile.sum + t.sum === 12);
                  },
                  onDragStart: function () { api.clearHint(); },
                  onDrop: function (targetEl) {
                    var t = exposedById[targetEl.dataset.id];
                    if (t) attemptPair(curTile, t);
                  }
                });
              })(tile, el);
            }
            slot.appendChild(el);
          }

          rowEl.appendChild(slot);
        }

        board.appendChild(rowEl);
      }

      wrap.appendChild(board);
      container.appendChild(wrap);
    }
  };
})(window.DominoApp = window.DominoApp || {});
