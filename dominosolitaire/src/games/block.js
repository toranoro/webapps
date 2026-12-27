/* Domino Solitaire — Game 4: Solitaire Block (ソリティア・ブロック / 一人詰め) */
(function (App) {
  'use strict';

  App.Games = App.Games || {};

  function getOpenEnds(board) {
    var leftPip = board.branches.left.length > 0
      ? board.branches.left[board.branches.left.length - 1].outerPip
      : board.root.a;
    var rightPip = board.branches.right.length > 0
      ? board.branches.right[board.branches.right.length - 1].outerPip
      : board.root.b;
    return { left: leftPip, right: rightPip };
  }

  function matchingBranches(tile, openEnds) {
    var out = [];
    if (App.Domino.pipMatchesTile(openEnds.left, tile)) out.push('left');
    if (App.Domino.pipMatchesTile(openEnds.right, tile)) out.push('right');
    return out;
  }

  function findHint(state) {
    var openEnds = getOpenEnds(state.board);
    for (var i = 0; i < state.hand.length; i++) {
      var t = state.hand[i];
      var mb = matchingBranches(t, openEnds);
      if (mb.length > 0) {
        return {
          tileIds: [t.id],
          branch: mb[0],
          message: t.a + '-' + t.b + ' を' + App.BoardLayout.branchLabel(mb[0]) + 'の端（' + openEnds[mb[0]] + '）に置けます'
        };
      }
    }
    return null;
  }

  function cloneBoard(board) {
    return {
      root: { id: board.root.id, a: board.root.a, b: board.root.b, sum: board.root.sum, isDouble: board.root.isDouble },
      branches: {
        left: board.branches.left.map(copyEntry),
        right: board.branches.right.map(copyEntry),
        top: [],
        bottom: []
      },
      spinnerBranch: null,
      spinnerIndex: -1,
      spinnerOpen: false,
      lastPlacedId: board.lastPlacedId
    };
  }

  function copyEntry(e) {
    return {
      tile: { id: e.tile.id, a: e.tile.a, b: e.tile.b, sum: e.tile.sum, isDouble: e.tile.isDouble },
      innerPip: e.innerPip,
      outerPip: e.outerPip,
      isDouble: e.isDouble
    };
  }

  var activeRefit = null;

  App.Games.block = {
    id: 'block',

    init: function (seed) {
      var deck = App.Domino.shuffleDeck(seed);
      var root = deck[0];
      var hand = deck.slice(1).map(function (t) {
        return { id: t.id, a: t.a, b: t.b, sum: t.sum, isDouble: t.isDouble };
      });
      return {
        seed: seed,
        board: {
          root: { id: root.id, a: root.a, b: root.b, sum: root.sum, isDouble: root.isDouble },
          branches: { left: [], right: [], top: [], bottom: [] },
          spinnerBranch: null,
          spinnerIndex: -1,
          spinnerOpen: false,
          lastPlacedId: root.id
        },
        hand: hand,
        selectedId: null
      };
    },

    cloneState: function (state) {
      return {
        seed: state.seed,
        board: cloneBoard(state.board),
        hand: state.hand.map(function (t) {
          return { id: t.id, a: t.a, b: t.b, sum: t.sum, isDouble: t.isDouble };
        }),
        selectedId: null
      };
    },

    onResize: function () {
      if (activeRefit) activeRefit();
    },

    getHud: function (state) {
      var placed = 28 - state.hand.length;
      var ends = getOpenEnds(state.board);
      return {
        primaryLabel: '配置',
        primaryValue: placed + ' / 28',
        secondaryLabel: '両端',
        secondaryValue: ends.left + ' | ' + ends.right
      };
    },

    getHint: findHint,

    isFinished: function (state) {
      var rem = state.hand.length;
      var placed = 28 - rem;
      if (rem === 0) {
        return {
          status: 'won',
          summary: '28枚すべてを1本のラインに繋ぎ切りました！',
          score: 280,
          remaining: 0
        };
      }
      if (!findHint(state)) {
        return {
          status: 'lost',
          summary: '置ける牌がなくなりました（' + placed + '枚配置 / 残り' + rem + '枚）',
          score: placed * 10,
          remaining: rem
        };
      }
      return { status: 'playing', remaining: rem };
    },

    render: function (container, state, api) {
      container.innerHTML = '';
      var wrap = document.createElement('div');
      wrap.className = 'game-view chain-view';

      var openEnds = getOpenEnds(state.board);
      var selectedTile = null;
      if (state.selectedId) {
        for (var s = 0; s < state.hand.length; s++) {
          if (state.hand[s].id === state.selectedId) {
            selectedTile = state.hand[s];
            break;
          }
        }
        if (!selectedTile) state.selectedId = null;
      }

      function placeTile(tile, branch) {
        var targetPip = openEnds[branch];
        if (!App.Domino.pipMatchesTile(targetPip, tile)) {
          App.Audio.playError();
          return false;
        }
        api.pushUndo();
        var outerPip = tile.a === targetPip ? tile.b : tile.a;
        state.board.branches[branch].push({
          tile: tile,
          innerPip: targetPip,
          outerPip: outerPip,
          isDouble: tile.isDouble
        });
        state.board.lastPlacedId = tile.id;
        state.hand = state.hand.filter(function (h) { return h.id !== tile.id; });
        state.selectedId = null;
        App.Audio.playClack();
        api.onStateChange();
        return true;
      }

      var viewport = document.createElement('div');
      viewport.className = 'chain-viewport';
      wrap.appendChild(viewport);

      var boardApi = App.BoardLayout.renderBoard(viewport, state.board, {
        openEnds: openEnds,
        colorPips: api.settings.colorPips,
        selectedTile: selectedTile,
        hintBranch: api.hintMeta && api.hintMeta.branch,
        onSlotClick: function (branchName) {
          if (selectedTile) {
            placeTile(selectedTile, branchName);
          }
        }
      });
      activeRefit = boardApi.refit;

      // Hand tray
      var trayWrap = document.createElement('div');
      trayWrap.className = 'hand-tray-wrap';

      var trayHeader = document.createElement('div');
      trayHeader.className = 'hand-tray-header';
      trayHeader.innerHTML =
        '<span>手札（残 ' + state.hand.length + ' 枚）</span>' +
        '<span class="hand-ends">左: <strong>' + openEnds.left + '</strong> ／ 右: <strong>' + openEnds.right + '</strong></span>';
      trayWrap.appendChild(trayHeader);

      var tray = document.createElement('div');
      tray.className = 'hand-tray scrollable';

      var hintSet = api.hintIds || [];
      for (var i = 0; i < state.hand.length; i++) {
        var tile = state.hand[i];
        var mb = matchingBranches(tile, openEnds);
        var cls = 'hand-tile';
        if (mb.length > 0 && api.settings.highlight) cls += ' is-playable';
        if (mb.length === 0) cls += ' is-dim';
        if (selectedTile && selectedTile.id === tile.id) cls += ' is-selected';
        if (hintSet.indexOf(tile.id) !== -1) cls += ' is-hint';

        var el = App.Domino.createTileElement(tile, {
          orientation: 'h',
          colorPips: api.settings.colorPips,
          className: cls
        });

        (function (curTile, curBranches, curEl) {
          curEl.addEventListener('click', function () {
            if (App.Drag.wasJustDragging()) return;
            api.clearHint();

            if (curBranches.length === 0) {
              App.Audio.playError();
              api.toast('現在の両端（' + openEnds.left + ' / ' + openEnds.right + '）に置けません');
              return;
            }
            if (curBranches.length === 1) {
              placeTile(curTile, curBranches[0]);
              return;
            }
            // Matches both ends
            if (state.selectedId === curTile.id) {
              placeTile(curTile, curBranches[0]);
            } else {
              state.selectedId = curTile.id;
              App.Audio.playSelect();
              api.toast('置く端（左・右）をタップするかドラッグしてください');
              api.rerender();
            }
          });

          App.Drag.attach(curEl, {
            canDrag: function () { return curBranches.length > 0; },
            canDrop: function (targetEl) {
              if (targetEl.dataset.dropTarget !== 'end') return false;
              var b = targetEl.dataset.branch;
              return App.Domino.pipMatchesTile(openEnds[b], curTile);
            },
            onDragStart: function () { api.clearHint(); },
            onDrop: function (targetEl) {
              placeTile(curTile, targetEl.dataset.branch);
            }
          });
        })(tile, mb, el);

        tray.appendChild(el);
      }

      trayWrap.appendChild(tray);
      wrap.appendChild(trayWrap);
      container.appendChild(wrap);
    }
  };
})(window.DominoApp = window.DominoApp || {});
