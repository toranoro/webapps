/* Domino Solitaire — Game 2: Good Neighbors (グッド・ネイバーズ) */
(function (App) {
  'use strict';

  App.Games = App.Games || {};

  function getExposedTiles(state) {
    var exposed = [];
    for (var c = 0; c < state.columns.length; c++) {
      var col = state.columns[c];
      if (col.length > 0) {
        exposed.push({ colIndex: c, tile: col[col.length - 1] });
      }
    }
    return exposed;
  }

  function remainingCount(state) {
    var total = 0;
    for (var c = 0; c < state.columns.length; c++) {
      total += state.columns[c].length;
    }
    return total;
  }

  function findHint(state) {
    var exposed = getExposedTiles(state);
    for (var i = 0; i < exposed.length; i++) {
      for (var j = i + 1; j < exposed.length; j++) {
        if (App.Domino.sharesPip(exposed[i].tile, exposed[j].tile)) {
          return {
            tileIds: [exposed[i].tile.id, exposed[j].tile.id],
            message: exposed[i].tile.a + '-' + exposed[i].tile.b + ' と ' + exposed[j].tile.a + '-' + exposed[j].tile.b + '（同じ目あり）'
          };
        }
      }
    }
    if (state.shufflesLeft > 0 && remainingCount(state) > 0) {
      return {
        tileIds: [],
        message: 'ペアがありません。「シャッフル」が使えます'
      };
    }
    return null;
  }

  App.Games.neighbors = {
    id: 'neighbors',

    init: function (seed) {
      var deck = App.Domino.shuffleDeck(seed);
      var columns = [[], [], [], []];
      for (var i = 0; i < deck.length; i++) {
        columns[i % 4].push({
          id: deck[i].id,
          a: deck[i].a,
          b: deck[i].b,
          sum: deck[i].sum,
          isDouble: deck[i].isDouble
        });
      }
      return {
        seed: seed,
        columns: columns,
        selectedId: null,
        shufflesLeft: 1,
        moves: 0
      };
    },

    cloneState: function (state) {
      return {
        seed: state.seed,
        columns: state.columns.map(function (col) {
          return col.map(function (t) {
            return { id: t.id, a: t.a, b: t.b, sum: t.sum, isDouble: t.isDouble };
          });
        }),
        selectedId: null,
        shufflesLeft: state.shufflesLeft,
        moves: state.moves
      };
    },

    getHud: function (state) {
      var rem = remainingCount(state);
      return {
        primaryLabel: '残り',
        primaryValue: rem + ' / 28',
        secondaryLabel: 'シャッフル',
        secondaryValue: '残' + state.shufflesLeft + '回'
      };
    },

    getHint: findHint,

    isFinished: function (state) {
      var rem = remainingCount(state);
      if (rem === 0) {
        return {
          status: 'won',
          summary: '4列すべてを消去しました！',
          score: 280 + state.shufflesLeft * 50,
          remaining: 0
        };
      }
      var exposed = getExposedTiles(state);
      var hasMove = false;
      for (var i = 0; i < exposed.length; i++) {
        for (var j = i + 1; j < exposed.length; j++) {
          if (App.Domino.sharesPip(exposed[i].tile, exposed[j].tile)) {
            hasMove = true;
            break;
          }
        }
        if (hasMove) break;
      }
      if (!hasMove && state.shufflesLeft === 0) {
        return {
          status: 'lost',
          summary: '取れるペアがなくなり、シャッフルも使い切りました（残り ' + rem + ' 枚）',
          score: (28 - rem) * 10,
          remaining: rem
        };
      }
      return { status: 'playing', remaining: rem };
    },

    render: function (container, state, api) {
      container.innerHTML = '';
      var wrap = document.createElement('div');
      wrap.className = 'game-view neighbors-view';

      var subbar = document.createElement('div');
      subbar.className = 'sub-bar';
      var shuffleBtn = document.createElement('button');
      shuffleBtn.type = 'button';
      shuffleBtn.className = 'action-pill';
      shuffleBtn.textContent = 'シャッフル (残' + state.shufflesLeft + '回)';
      shuffleBtn.disabled = state.shufflesLeft <= 0 || remainingCount(state) <= 1;
      shuffleBtn.addEventListener('click', function () {
        if (state.shufflesLeft <= 0) return;
        api.pushUndo();
        var pool = [];
        for (var c = 0; c < state.columns.length; c++) {
          for (var r = 0; r < state.columns[c].length; r++) {
            pool.push(state.columns[c][r]);
          }
        }
        pool = App.Domino.shuffleArray(pool, App.Domino.randomSeed());
        state.columns = [[], [], [], []];
        for (var i = 0; i < pool.length; i++) {
          state.columns[i % 4].push(pool[i]);
        }
        state.shufflesLeft -= 1;
        state.selectedId = null;
        App.Audio.playShuffle();
        api.toast('残りの牌をシャッフルしました');
        api.onStateChange();
      });

      var info = document.createElement('span');
      info.className = 'sub-hint';
      info.textContent = '各列の一番手前（下端）の牌同士で、同じ目があれば消去';

      subbar.appendChild(shuffleBtn);
      subbar.appendChild(info);
      wrap.appendChild(subbar);

      var exposed = getExposedTiles(state);
      var exposedById = {};
      for (var e = 0; e < exposed.length; e++) {
        exposedById[exposed[e].tile.id] = exposed[e];
      }

      var hasPair = false;
      for (var x = 0; x < exposed.length; x++) {
        for (var y = x + 1; y < exposed.length; y++) {
          if (App.Domino.sharesPip(exposed[x].tile, exposed[y].tile)) {
            hasPair = true;
            break;
          }
        }
        if (hasPair) break;
      }
      if (!hasPair && state.shufflesLeft > 0 && remainingCount(state) > 0) {
        shuffleBtn.classList.add('is-pulse');
      }

      var selectedEntry = state.selectedId ? exposedById[state.selectedId] : null;
      if (!selectedEntry) state.selectedId = null;

      var hintSet = api.hintIds || [];
      var board = document.createElement('div');
      board.className = 'neighbors-board';

      function attemptPair(entry1, entry2) {
        if (!entry1 || !entry2 || entry1.tile.id === entry2.tile.id) return false;
        if (!App.Domino.sharesPip(entry1.tile, entry2.tile)) {
          App.Audio.playError();
          api.toast('同じ数字の面がありません');
          return false;
        }
        api.pushUndo();
        state.columns[entry1.colIndex].pop();
        state.columns[entry2.colIndex].pop();
        state.selectedId = null;
        state.moves += 1;
        App.Audio.playPop(2);
        api.onStateChange();
        return true;
      }

      for (var c = 0; c < state.columns.length; c++) {
        var col = state.columns[c];
        var colEl = document.createElement('div');
        colEl.className = 'neighbor-col';

        var countLbl = document.createElement('div');
        countLbl.className = 'col-count';
        countLbl.textContent = col.length + '枚';
        colEl.appendChild(countLbl);

        var stack = document.createElement('div');
        stack.className = 'neighbor-stack';

        for (var r = 0; r < col.length; r++) {
          var tile = col[r];
          var isTop = r === col.length - 1;
          var cls = 'neighbor-tile ' + (isTop ? 'is-exposed' : 'is-covered');
          var isSelected = isTop && selectedEntry && selectedEntry.tile.id === tile.id;
          var isMatch = isTop && selectedEntry && !isSelected && App.Domino.sharesPip(selectedEntry.tile, tile);

          if (isSelected) cls += ' is-selected';
          if (api.settings.highlight && isMatch) cls += ' is-playable';
          if (hintSet.indexOf(tile.id) !== -1) cls += ' is-hint';

          var el = App.Domino.createTileElement(tile, {
            orientation: 'h',
            colorPips: api.settings.colorPips,
            className: cls
          });
          el.style.setProperty('--row', String(r));
          el.style.zIndex = String(r + 1);

          if (!isTop) {
            el.disabled = true;
            el.setAttribute('aria-disabled', 'true');
          } else {
            el.dataset.dropTarget = 'tile';
            (function (curEntry, curEl) {
              curEl.addEventListener('click', function () {
                if (App.Drag.wasJustDragging()) return;
                api.clearHint();

                if (state.selectedId === curEntry.tile.id) {
                  state.selectedId = null;
                  App.Audio.playSelect();
                  api.rerender();
                  return;
                }
                if (selectedEntry) {
                  if (!attemptPair(selectedEntry, curEntry)) {
                    state.selectedId = curEntry.tile.id;
                    api.rerender();
                  }
                  return;
                }
                state.selectedId = curEntry.tile.id;
                App.Audio.playSelect();
                api.rerender();
              });

              App.Drag.attach(curEl, {
                canDrag: function () { return true; },
                canDrop: function (targetEl) {
                  var targetEntry = exposedById[targetEl.dataset.id];
                  return !!targetEntry && targetEntry.tile.id !== curEntry.tile.id && App.Domino.sharesPip(curEntry.tile, targetEntry.tile);
                },
                onDragStart: function () { api.clearHint(); },
                onDrop: function (targetEl) {
                  var targetEntry = exposedById[targetEl.dataset.id];
                  if (targetEntry) {
                    attemptPair(curEntry, targetEntry);
                  }
                }
              });
            })({ colIndex: c, tile: tile }, el);
          }

          stack.appendChild(el);
        }

        if (col.length === 0) {
          var empty = document.createElement('div');
          empty.className = 'col-empty';
          empty.textContent = '空';
          stack.appendChild(empty);
        }

        colEl.appendChild(stack);
        board.appendChild(colEl);
      }

      wrap.appendChild(board);
      container.appendChild(wrap);
    }
  };
})(window.DominoApp = window.DominoApp || {});
