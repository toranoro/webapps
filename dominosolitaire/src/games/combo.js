/* Domino Solitaire — Game 6: Combo Chain (コンボ・チェーン) */
(function (App) {
  'use strict';

  App.Games = App.Games || {};

  function remainingTiles(state) {
    return state.tiles.filter(function (t) { return !t.removed; });
  }

  function matchingTiles(state) {
    var rem = remainingTiles(state);
    if (!state.chainHead) return rem;
    return rem.filter(function (t) {
      return App.Domino.sharesPip(state.chainHead, t);
    });
  }

  function findHint(state) {
    var matches = matchingTiles(state);
    if (matches.length === 0) return null;
    if (!state.chainHead) {
      return {
        tileIds: [matches[0].id],
        message: '好きな牌から連鎖スタート！（例：' + matches[0].a + '-' + matches[0].b + '）'
      };
    }
    return {
      tileIds: [matches[0].id],
      message: state.chainHead.a + '-' + state.chainHead.b + ' と同じ目を含む ' + matches[0].a + '-' + matches[0].b
    };
  }

  App.Games.combo = {
    id: 'combo',

    init: function (seed) {
      var deck = App.Domino.shuffleDeck(seed);
      return {
        seed: seed,
        tiles: deck.map(function (t) {
          return { id: t.id, a: t.a, b: t.b, sum: t.sum, isDouble: t.isDouble, removed: false };
        }),
        chainHead: null,
        combo: 0,
        maxCombo: 0,
        chains: 0,
        score: 0,
        endedByUser: false
      };
    },

    cloneState: function (state) {
      return {
        seed: state.seed,
        tiles: state.tiles.map(function (t) {
          return { id: t.id, a: t.a, b: t.b, sum: t.sum, isDouble: t.isDouble, removed: t.removed };
        }),
        chainHead: state.chainHead
          ? { id: state.chainHead.id, a: state.chainHead.a, b: state.chainHead.b, sum: state.chainHead.sum, isDouble: state.chainHead.isDouble }
          : null,
        combo: state.combo,
        maxCombo: state.maxCombo,
        chains: state.chains,
        score: state.score,
        endedByUser: state.endedByUser
      };
    },

    getHud: function (state) {
      var rem = remainingTiles(state).length;
      return {
        primaryLabel: 'スコア',
        primaryValue: state.score + '点',
        secondaryLabel: '連鎖',
        secondaryValue: '×' + state.combo + '（残' + rem + '）'
      };
    },

    getHint: findHint,

    isFinished: function (state) {
      var rem = remainingTiles(state).length;
      if (rem === 0) {
        if (state.chains === 1) {
          return {
            status: 'won',
            summary: '一筆書きパーフェクト！1連鎖で28枚全消去（ボーナス +500点）',
            score: state.score + 500,
            remaining: 0,
            maxCombo: state.maxCombo
          };
        }
        return {
          status: 'won',
          summary: state.chains + '連鎖で28枚すべてを消去しました！（最大 ' + state.maxCombo + '連鎖）',
          score: state.score,
          remaining: 0,
          maxCombo: state.maxCombo
        };
      }
      if (state.endedByUser) {
        return {
          status: 'lost',
          summary: 'ゲーム終了（最大 ' + state.maxCombo + '連鎖 / 残り ' + rem + '枚）',
          score: state.score,
          remaining: rem,
          maxCombo: state.maxCombo
        };
      }
      return { status: 'playing', remaining: rem, score: state.score, maxCombo: state.maxCombo };
    },

    render: function (container, state, api) {
      container.innerHTML = '';
      var wrap = document.createElement('div');
      wrap.className = 'game-view combo-view';

      var matches = matchingTiles(state);
      var matchIds = {};
      for (var m = 0; m < matches.length; m++) matchIds[matches[m].id] = true;
      var remCount = remainingTiles(state).length;
      var chainStalled = !!state.chainHead && matches.length === 0 && remCount > 0;

      // Sub-bar showing current chain head
      var subbar = document.createElement('div');
      subbar.className = 'sub-bar combo-subbar';

      if (state.chainHead) {
        var headBadge = document.createElement('div');
        headBadge.className = 'chain-head-indicator';
        var miniTile = App.Domino.createTileElement(state.chainHead, {
          orientation: 'h',
          asDiv: true,
          colorPips: api.settings.colorPips,
          className: 'mini-head-tile'
        });
        var label = document.createElement('span');
        label.innerHTML = '直前: <strong>' + state.chainHead.a + ' - ' + state.chainHead.b + '</strong> ／ 現在 <strong class="combo-badge">×' + state.combo + '</strong>（最大×' + state.maxCombo + '）';
        headBadge.appendChild(miniTile);
        headBadge.appendChild(label);
        subbar.appendChild(headBadge);
      } else {
        subbar.innerHTML = '<span class="sub-hint">好きな牌を1枚選んで連鎖スタート！同じ目を含む牌を連続で消しましょう</span>';
      }
      wrap.appendChild(subbar);

      var gridWrap = document.createElement('div');
      gridWrap.className = 'combo-grid-wrap';

      var grid = document.createElement('div');
      grid.className = 'pairs-grid';

      var hintSet = api.hintIds || [];

      for (var i = 0; i < state.tiles.length; i++) {
        var tile = state.tiles[i];
        var cell = document.createElement('div');
        cell.className = 'pairs-cell';

        if (!tile.removed) {
          var isValid = !!matchIds[tile.id];
          var cls = 'grid-tile';
          if (state.chainHead) {
            if (isValid && api.settings.highlight) cls += ' is-playable';
            if (!isValid) cls += ' is-dim';
          }
          if (hintSet.indexOf(tile.id) !== -1) cls += ' is-hint';

          var el = App.Domino.createTileElement(tile, {
            orientation: 'v',
            colorPips: api.settings.colorPips,
            className: cls
          });

          (function (curTile, validNow, curEl) {
            curEl.addEventListener('click', function () {
              if (chainStalled) return;
              api.clearHint();

              if (!validNow) {
                App.Audio.playError();
                api.toast('直前の牌（' + state.chainHead.a + '-' + state.chainHead.b + '）と同じ目がありません');
                curEl.classList.remove('is-shake');
                void curEl.offsetWidth;
                curEl.classList.add('is-shake');
                return;
              }

              api.pushUndo();
              if (!state.chainHead) {
                state.chains += 1;
                state.combo = 1;
              } else {
                state.combo += 1;
              }
              if (state.combo > state.maxCombo) {
                state.maxCombo = state.combo;
              }
              var gain = 10 * state.combo + curTile.sum;
              state.score += gain;
              curTile.removed = true;
              state.chainHead = {
                id: curTile.id,
                a: curTile.a,
                b: curTile.b,
                sum: curTile.sum,
                isDouble: curTile.isDouble
              };

              App.Audio.playPop(state.combo);
              if (state.combo >= 3) {
                api.floatText('×' + state.combo + ' +' + gain, 'combo');
              }
              api.onStateChange();
            });
          })(tile, isValid, el);

          cell.appendChild(el);
        }

        grid.appendChild(cell);
      }

      gridWrap.appendChild(grid);

      // Inline stalled banner when chain ends with tiles remaining
      if (chainStalled) {
        var banner = document.createElement('div');
        banner.className = 'chain-stall-banner';
        banner.innerHTML =
          '<div class="stall-title">連鎖終了（' + state.combo + '連鎖）</div>' +
          '<div class="stall-sub">「' + state.chainHead.a + '-' + state.chainHead.b + '」と繋がる牌がありません（残り ' + remCount + ' 枚）</div>' +
          '<div class="stall-actions">' +
          '<button type="button" class="btn-primary" id="comboNextBtn">次の連鎖を開始</button>' +
          '<button type="button" class="btn-secondary" id="comboEndBtn">ここで終了</button>' +
          '</div>';
        gridWrap.appendChild(banner);

        banner.querySelector('#comboNextBtn').addEventListener('click', function () {
          api.pushUndo();
          state.chainHead = null;
          state.combo = 0;
          App.Audio.playShuffle();
          api.onStateChange();
        });
        banner.querySelector('#comboEndBtn').addEventListener('click', function () {
          api.pushUndo();
          state.endedByUser = true;
          api.onStateChange();
        });
      }

      wrap.appendChild(gridWrap);
      container.appendChild(wrap);
    }
  };
})(window.DominoApp = window.DominoApp || {});
