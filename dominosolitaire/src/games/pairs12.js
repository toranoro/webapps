/* Domino Solitaire — Game 1: Pairs to 12 (ペアーズ12) */
(function (App) {
  'use strict';

  App.Games = App.Games || {};

  function canPair(t1, t2, mode) {
    if (!t1 || !t2 || t1.id === t2.id) return false;
    if (mode === 'samePip') {
      return App.Domino.sharesPip(t1, t2);
    }
    return t1.sum + t2.sum === 12;
  }

  function isSoloRemovable(tile, mode) {
    if (mode === 'samePip') return false;
    return tile.sum === 12 || tile.sum === 0;
  }

  function findHint(state) {
    var alive = state.tiles.filter(function (t) { return !t.removed; });
    for (var i = 0; i < alive.length; i++) {
      if (isSoloRemovable(alive[i], state.mode)) {
        return {
          tileIds: [alive[i].id],
          message: alive[i].a + '-' + alive[i].b + ' は単独で消去できます'
        };
      }
    }
    for (var a = 0; a < alive.length; a++) {
      for (var b = a + 1; b < alive.length; b++) {
        if (canPair(alive[a], alive[b], state.mode)) {
          return {
            tileIds: [alive[a].id, alive[b].id],
            message: alive[a].a + '-' + alive[a].b + ' と ' + alive[b].a + '-' + alive[b].b +
              (state.mode === 'samePip' ? '（同じ目あり）' : '（合計12）')
          };
        }
      }
    }
    return null;
  }

  function remainingCount(state) {
    var n = 0;
    for (var i = 0; i < state.tiles.length; i++) {
      if (!state.tiles[i].removed) n++;
    }
    return n;
  }

  App.Games.pairs12 = {
    id: 'pairs12',

    init: function (seed, options) {
      options = options || {};
      var deck = App.Domino.shuffleDeck(seed);
      return {
        seed: seed,
        mode: options.pairsMode === 'samePip' ? 'samePip' : 'sum12',
        tiles: deck.map(function (t) {
          return { id: t.id, a: t.a, b: t.b, sum: t.sum, isDouble: t.isDouble, removed: false };
        }),
        selectedId: null,
        moves: 0
      };
    },

    cloneState: function (state) {
      return {
        seed: state.seed,
        mode: state.mode,
        tiles: state.tiles.map(function (t) {
          return { id: t.id, a: t.a, b: t.b, sum: t.sum, isDouble: t.isDouble, removed: t.removed };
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
        secondaryLabel: 'モード',
        secondaryValue: state.mode === 'samePip' ? '同じ目' : '合計12'
      };
    },

    getHint: findHint,

    isFinished: function (state) {
      var rem = remainingCount(state);
      if (rem === 0) {
        return {
          status: 'won',
          summary: '28枚すべてを消去しました！',
          score: 280 + state.moves * 0,
          remaining: 0
        };
      }
      if (!findHint(state)) {
        return {
          status: 'lost',
          summary: '消去できるペアがなくなりました（残り ' + rem + ' 枚）',
          score: (28 - rem) * 10,
          remaining: rem
        };
      }
      return { status: 'playing', remaining: rem };
    },

    render: function (container, state, api) {
      container.innerHTML = '';
      var wrap = document.createElement('div');
      wrap.className = 'game-view pairs-view';

      // Sub-bar mode switcher
      var subbar = document.createElement('div');
      subbar.className = 'sub-bar';
      subbar.innerHTML =
        '<div class="segmented" role="group" aria-label="ペア条件">' +
        '<button type="button" class="seg-btn' + (state.mode === 'sum12' ? ' is-active' : '') + '" data-mode="sum12">合計12</button>' +
        '<button type="button" class="seg-btn' + (state.mode === 'samePip' ? ' is-active' : '') + '" data-mode="samePip">同じ目ペア</button>' +
        '</div>' +
        '<span class="sub-hint">' +
        (state.mode === 'sum12' ? '2枚の合計が12で消去（6-6・0-0は単独可）' : '同じ目を1つ以上含む2枚で消去') +
        '</span>';
      wrap.appendChild(subbar);

      var modeBtns = subbar.querySelectorAll('.seg-btn');
      for (var m = 0; m < modeBtns.length; m++) {
        (function (btn) {
          btn.addEventListener('click', function () {
            var nextMode = btn.dataset.mode;
            if (nextMode === state.mode) return;
            api.saveSetting({ pairsMode: nextMode });
            api.restart({ pairsMode: nextMode });
          });
        })(modeBtns[m]);
      }

      var grid = document.createElement('div');
      grid.className = 'pairs-grid';

      var selectedTile = null;
      if (state.selectedId) {
        for (var s = 0; s < state.tiles.length; s++) {
          if (state.tiles[s].id === state.selectedId && !state.tiles[s].removed) {
            selectedTile = state.tiles[s];
            break;
          }
        }
        if (!selectedTile) state.selectedId = null;
      }

      var hintSet = api.hintIds || [];
      var byId = {};
      for (var k = 0; k < state.tiles.length; k++) {
        byId[state.tiles[k].id] = state.tiles[k];
      }

      function attemptRemoveSolo(tile) {
        api.pushUndo();
        tile.removed = true;
        state.selectedId = null;
        state.moves += 1;
        App.Audio.playPop(tile.sum === 12 ? 3 : 2);
        api.toast(tile.a + '-' + tile.b + ' を単独消去！');
        api.onStateChange();
      }

      function attemptPair(t1, t2) {
        if (!canPair(t1, t2, state.mode)) {
          App.Audio.playError();
          api.toast(state.mode === 'sum12'
            ? '合計が ' + (t1.sum + t2.sum) + ' です（12で消去）'
            : '共通する目がありません');
          var badEl = grid.querySelector('[data-id="' + t2.id + '"]');
          if (badEl) {
            badEl.classList.remove('is-shake');
            void badEl.offsetWidth;
            badEl.classList.add('is-shake');
          }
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

      for (var i = 0; i < state.tiles.length; i++) {
        var tile = state.tiles[i];
        var cell = document.createElement('div');
        cell.className = 'pairs-cell';

        if (!tile.removed) {
          var cls = 'grid-tile';
          var isSelected = selectedTile && selectedTile.id === tile.id;
          var isSolo = isSoloRemovable(tile, state.mode);
          var isMatch = selectedTile && !isSelected && canPair(selectedTile, tile, state.mode);

          if (isSelected) cls += ' is-selected';
          if (api.settings.highlight && isSolo && !selectedTile) cls += ' is-solo-ready';
          if (api.settings.highlight && isMatch) cls += ' is-playable';
          if (hintSet.indexOf(tile.id) !== -1) cls += ' is-hint';

          var el = App.Domino.createTileElement(tile, {
            orientation: 'v',
            colorPips: api.settings.colorPips,
            className: cls,
            badge: state.mode === 'sum12' && api.settings.highlight ? tile.sum : null
          });
          el.dataset.dropTarget = 'tile';

          (function (curTile, curEl) {
            curEl.addEventListener('click', function () {
              if (App.Drag.wasJustDragging()) return;
              api.clearHint();

              if (state.selectedId === curTile.id) {
                if (isSoloRemovable(curTile, state.mode)) {
                  attemptRemoveSolo(curTile);
                } else {
                  state.selectedId = null;
                  App.Audio.playSelect();
                  api.rerender();
                }
                return;
              }

              if (selectedTile) {
                if (!attemptPair(selectedTile, curTile)) {
                  state.selectedId = isSoloRemovable(curTile, state.mode) ? null : curTile.id;
                  if (isSoloRemovable(curTile, state.mode)) {
                    attemptRemoveSolo(curTile);
                  } else {
                    api.rerender();
                  }
                }
                return;
              }

              if (isSoloRemovable(curTile, state.mode)) {
                attemptRemoveSolo(curTile);
                return;
              }

              state.selectedId = curTile.id;
              App.Audio.playSelect();
              api.rerender();
            });

            App.Drag.attach(curEl, {
              canDrag: function () { return !curTile.removed; },
              canDrop: function (targetEl) {
                var targetTile = byId[targetEl.dataset.id];
                return !!targetTile && !targetTile.removed && canPair(curTile, targetTile, state.mode);
              },
              onDragStart: function () { api.clearHint(); },
              onDrop: function (targetEl) {
                var targetTile = byId[targetEl.dataset.id];
                if (targetTile) {
                  attemptPair(curTile, targetTile);
                }
              }
            });
          })(tile, el);

          cell.appendChild(el);
        }

        grid.appendChild(cell);
      }

      wrap.appendChild(grid);
      container.appendChild(wrap);
    }
  };
})(window.DominoApp = window.DominoApp || {});
