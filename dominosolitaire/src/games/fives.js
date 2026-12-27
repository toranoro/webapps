/* Domino Solitaire — Game 5: All Fives Solo (ファイブス・ソリティア) */
(function (App) {
  'use strict';

  App.Games = App.Games || {};

  function getOpenEnds(board) {
    var ends = {};
    ends.left = board.branches.left.length > 0
      ? board.branches.left[board.branches.left.length - 1].outerPip
      : board.root.a;
    ends.right = board.branches.right.length > 0
      ? board.branches.right[board.branches.right.length - 1].outerPip
      : board.root.b;

    if (board.spinnerOpen) {
      var spPip = board.spinnerBranch === 'root'
        ? board.root.a
        : board.branches[board.spinnerBranch][board.spinnerIndex].outerPip;
      ends.top = board.branches.top.length > 0
        ? board.branches.top[board.branches.top.length - 1].outerPip
        : spPip;
      ends.bottom = board.branches.bottom.length > 0
        ? board.branches.bottom[board.branches.bottom.length - 1].outerPip
        : spPip;
    }
    return ends;
  }

  /* Authentic All Fives open-end pip sum */
  function calculateEndSum(board) {
    var rLen = board.branches.right.length;
    var lLen = board.branches.left.length;
    var tLen = board.branches.top.length;
    var bLen = board.branches.bottom.length;

    if (rLen === 0 && lLen === 0 && tLen === 0 && bLen === 0) {
      return board.root.sum;
    }

    var sum = 0;
    var rootDoubleCounted = false;

    if (rLen > 0) {
      var rTip = board.branches.right[rLen - 1];
      sum += rTip.isDouble ? rTip.outerPip * 2 : rTip.outerPip;
    } else if (board.root.isDouble) {
      sum += board.root.a * 2;
      rootDoubleCounted = true;
    } else {
      sum += board.root.b;
    }

    if (lLen > 0) {
      var lTip = board.branches.left[lLen - 1];
      sum += lTip.isDouble ? lTip.outerPip * 2 : lTip.outerPip;
    } else if (board.root.isDouble) {
      if (!rootDoubleCounted) sum += board.root.a * 2;
    } else {
      sum += board.root.a;
    }

    if (tLen > 0) {
      var tTip = board.branches.top[tLen - 1];
      sum += tTip.isDouble ? tTip.outerPip * 2 : tTip.outerPip;
    }
    if (bLen > 0) {
      var bTip = board.branches.bottom[bLen - 1];
      sum += bTip.isDouble ? bTip.outerPip * 2 : bTip.outerPip;
    }

    return sum;
  }

  function matchingBranches(tile, openEnds) {
    var out = [];
    var order = ['left', 'right', 'top', 'bottom'];
    for (var i = 0; i < order.length; i++) {
      var b = order[i];
      if (openEnds[b] !== undefined && App.Domino.pipMatchesTile(openEnds[b], tile)) {
        out.push(b);
      }
    }
    return out;
  }

  function previewScore(board, tile, branch, openEnds) {
    var sim = cloneBoard(board);
    var targetPip = openEnds[branch];
    var outerPip = tile.a === targetPip ? tile.b : tile.a;
    sim.branches[branch].push({
      tile: tile,
      innerPip: targetPip,
      outerPip: outerPip,
      isDouble: tile.isDouble
    });
    var s = calculateEndSum(sim);
    return s > 0 && s % 5 === 0 ? s : 0;
  }

  function copyEntry(e) {
    return {
      tile: { id: e.tile.id, a: e.tile.a, b: e.tile.b, sum: e.tile.sum, isDouble: e.tile.isDouble },
      innerPip: e.innerPip,
      outerPip: e.outerPip,
      isDouble: e.isDouble
    };
  }

  function cloneBoard(board) {
    return {
      root: { id: board.root.id, a: board.root.a, b: board.root.b, sum: board.root.sum, isDouble: board.root.isDouble },
      branches: {
        left: board.branches.left.map(copyEntry),
        right: board.branches.right.map(copyEntry),
        top: board.branches.top.map(copyEntry),
        bottom: board.branches.bottom.map(copyEntry)
      },
      spinnerBranch: board.spinnerBranch,
      spinnerIndex: board.spinnerIndex,
      spinnerOpen: board.spinnerOpen,
      lastPlacedId: board.lastPlacedId
    };
  }

  function findHint(state) {
    var openEnds = getOpenEnds(state.board);
    var best = null;
    for (var i = 0; i < state.hand.length; i++) {
      var t = state.hand[i];
      var mb = matchingBranches(t, openEnds);
      for (var j = 0; j < mb.length; j++) {
        var pts = previewScore(state.board, t, mb[j], openEnds);
        if (!best || pts > best.pts) {
          best = {
            pts: pts,
            tile: t,
            branch: mb[j]
          };
        }
      }
    }
    if (!best) return null;
    var msg = best.pts > 0
      ? best.tile.a + '-' + best.tile.b + ' を' + App.BoardLayout.branchLabel(best.branch) + 'に置くと +' + best.pts + '点！'
      : best.tile.a + '-' + best.tile.b + ' を' + App.BoardLayout.branchLabel(best.branch) + 'の端に置けます';
    return { tileIds: [best.tile.id], branch: best.branch, message: msg };
  }

  var activeRefit = null;

  App.Games.fives = {
    id: 'fives',

    init: function (seed) {
      var deck = App.Domino.shuffleDeck(seed);
      var root = deck[0];
      var hand = deck.slice(1).map(function (t) {
        return { id: t.id, a: t.a, b: t.b, sum: t.sum, isDouble: t.isDouble };
      });
      var board = {
        root: { id: root.id, a: root.a, b: root.b, sum: root.sum, isDouble: root.isDouble },
        branches: { left: [], right: [], top: [], bottom: [] },
        spinnerBranch: root.isDouble ? 'root' : null,
        spinnerIndex: root.isDouble ? 0 : -1,
        spinnerOpen: false,
        lastPlacedId: root.id
      };
      var initialEndSum = calculateEndSum(board);
      return {
        seed: seed,
        board: board,
        hand: hand,
        score: initialEndSum > 0 && initialEndSum % 5 === 0 ? initialEndSum : 0,
        lastEndSum: initialEndSum,
        lastGain: initialEndSum > 0 && initialEndSum % 5 === 0 ? initialEndSum : 0,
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
        score: state.score,
        lastEndSum: state.lastEndSum,
        lastGain: state.lastGain,
        selectedId: null
      };
    },

    onResize: function () {
      if (activeRefit) activeRefit();
    },

    getHud: function (state) {
      var isMult5 = state.lastEndSum > 0 && state.lastEndSum % 5 === 0;
      return {
        primaryLabel: 'スコア',
        primaryValue: state.score + '点',
        secondaryLabel: '端合計',
        secondaryValue: state.lastEndSum + (isMult5 ? ' ★' : ''),
        secondaryAccent: isMult5
      };
    },

    getHint: findHint,

    isFinished: function (state) {
      var rem = state.hand.length;
      if (rem === 0) {
        return {
          status: 'won',
          summary: '28枚完走！完了ボーナス +25点 獲得！',
          score: state.score + 25,
          remaining: 0
        };
      }
      if (!findHint(state)) {
        return {
          status: 'lost',
          summary: '置ける牌がなくなりました（残り ' + rem + ' 枚 / 最終スコア ' + state.score + ' 点）',
          score: state.score,
          remaining: rem
        };
      }
      return { status: 'playing', remaining: rem, score: state.score };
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
        if (targetPip === undefined || !App.Domino.pipMatchesTile(targetPip, tile)) {
          App.Audio.playError();
          return false;
        }
        api.pushUndo();
        var outerPip = tile.a === targetPip ? tile.b : tile.a;
        var arr = state.board.branches[branch];
        arr.push({
          tile: tile,
          innerPip: targetPip,
          outerPip: outerPip,
          isDouble: tile.isDouble
        });
        state.board.lastPlacedId = tile.id;

        // Designate first double within inline leg (index <= 2) as spinner
        if (!state.board.spinnerBranch && tile.isDouble && (branch === 'left' || branch === 'right') && arr.length - 1 <= 2) {
          state.board.spinnerBranch = branch;
          state.board.spinnerIndex = arr.length - 1;
        }
        // Unlock spinner top/bottom once both inline sides of the spinner are attached
        if (state.board.spinnerBranch && !state.board.spinnerOpen) {
          if (state.board.spinnerBranch === 'root') {
            if (state.board.branches.left.length > 0 && state.board.branches.right.length > 0) {
              state.board.spinnerOpen = true;
              api.toast('スピナー解放！上下にも繋げます');
            }
          } else {
            var spArr = state.board.branches[state.board.spinnerBranch];
            if (spArr.length > state.board.spinnerIndex + 1) {
              state.board.spinnerOpen = true;
              api.toast('スピナー解放！上下にも繋げます');
            }
          }
        }

        state.hand = state.hand.filter(function (h) { return h.id !== tile.id; });
        state.selectedId = null;

        var endSum = calculateEndSum(state.board);
        state.lastEndSum = endSum;
        if (endSum > 0 && endSum % 5 === 0) {
          state.score += endSum;
          state.lastGain = endSum;
          App.Audio.playScore();
          api.floatText('+' + endSum + '!', 'score');
        } else {
          state.lastGain = 0;
          App.Audio.playClack();
        }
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

      var trayWrap = document.createElement('div');
      trayWrap.className = 'hand-tray-wrap';

      var endParts = [];
      ['left', 'right', 'top', 'bottom'].forEach(function (b) {
        if (openEnds[b] !== undefined) {
          endParts.push(App.BoardLayout.branchLabel(b) + ':<strong>' + openEnds[b] + '</strong>');
        }
      });

      var trayHeader = document.createElement('div');
      trayHeader.className = 'hand-tray-header';
      trayHeader.innerHTML =
        '<span>手札（残 ' + state.hand.length + ' 枚）' + (state.board.spinnerOpen ? ' ／ <span class="gold-tag">4方向</span>' : '') + '</span>' +
        '<span class="hand-ends">' + endParts.join(' ') + '</span>';
      trayWrap.appendChild(trayHeader);

      var tray = document.createElement('div');
      tray.className = 'hand-tray scrollable';

      var hintSet = api.hintIds || [];
      for (var i = 0; i < state.hand.length; i++) {
        var tile = state.hand[i];
        var mb = matchingBranches(tile, openEnds);
        var maxGain = 0;
        for (var j = 0; j < mb.length; j++) {
          var g = previewScore(state.board, tile, mb[j], openEnds);
          if (g > maxGain) maxGain = g;
        }
        var cls = 'hand-tile';
        if (mb.length > 0 && api.settings.highlight) cls += ' is-playable';
        if (maxGain > 0 && api.settings.highlight) cls += ' is-score-ready';
        if (mb.length === 0) cls += ' is-dim';
        if (selectedTile && selectedTile.id === tile.id) cls += ' is-selected';
        if (hintSet.indexOf(tile.id) !== -1) cls += ' is-hint';

        var el = App.Domino.createTileElement(tile, {
          orientation: 'h',
          colorPips: api.settings.colorPips,
          className: cls,
          badge: maxGain > 0 && api.settings.highlight ? '+' + maxGain : null
        });

        (function (curTile, curBranches, curEl) {
          curEl.addEventListener('click', function () {
            if (App.Drag.wasJustDragging()) return;
            api.clearHint();

            if (curBranches.length === 0) {
              App.Audio.playError();
              api.toast('現在の開いた端に置ける牌ではありません');
              return;
            }
            if (curBranches.length === 1) {
              placeTile(curTile, curBranches[0]);
              return;
            }
            if (state.selectedId === curTile.id) {
              placeTile(curTile, curBranches[0]);
            } else {
              state.selectedId = curTile.id;
              App.Audio.playSelect();
              api.toast('置く端スロットを選ぶかドラッグしてください');
              api.rerender();
            }
          });

          App.Drag.attach(curEl, {
            canDrag: function () { return curBranches.length > 0; },
            canDrop: function (targetEl) {
              if (targetEl.dataset.dropTarget !== 'end') return false;
              var b = targetEl.dataset.branch;
              return openEnds[b] !== undefined && App.Domino.pipMatchesTile(openEnds[b], curTile);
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
