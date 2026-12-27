/* ChessDojo - Main UI Controller
 * Pure Vanilla JS (No external dependencies)
 * License: MIT
 */
(function (root) {
  'use strict';

  var APP_VERSION = '1.1.0-20261227';
  var NS = root.ChessDojo;
  var Pieces = NS.Pieces;
  var Rules = NS.Rules;
  var AI = NS.AI;
  var AudioFX = NS.Audio;

  var STORAGE_STATS = 'chessdojo_stats_v1';
  var STORAGE_PREFS = 'chessdojo_prefs_v1';
  var STORAGE_VER = 'chessdojo_version_v1';

  // App state
  var state = Rules.createInitialState();
  var stateHistory = []; // Stack of prior states for unlimited undo
  var mode = 'cpu-w'; // 'cpu-w' | 'cpu-b' | 'pvp'
  var cpuLevel = 1;   // 1 | 2 | 3
  var theme = 'wood'; // 'wood' | 'green' | 'slate'
  var flipped = false;
  var selectedSq = null; // {r, c}
  var legalForSelected = [];
  var hint = null; // { move, reasonJa }
  var pendingPromotion = null; // { from, to, moves }
  var cpuTask = null; // { cancel() }
  var gameOverDismissed = false;
  var recordedGameOver = false;
  var stats = { wins: 0, losses: 0, draws: 0, streak: 0, bestStreak: 0 };
  var isOnTitle = true;
  var hasActiveGame = false;
  var activeGameMode = null;
  var deferredInstallPrompt = null;
  var dragState = null; // { from, piece, pointerId, startX, startY, active, ghost }
  var toastTimer = null;

  // DOM Cache
  var dom = {};

  function qs(id) {
    return document.getElementById(id);
  }

  function loadStorage() {
    try {
      var rawStats = localStorage.getItem(STORAGE_STATS);
      if (rawStats) {
        var ps = JSON.parse(rawStats);
        if (ps && typeof ps === 'object') {
          stats.wins = Number(ps.wins) || 0;
          stats.losses = Number(ps.losses) || 0;
          stats.draws = Number(ps.draws) || 0;
          stats.streak = Number(ps.streak) || 0;
          stats.bestStreak = Number(ps.bestStreak) || 0;
        }
      }
    } catch (e) {}

    try {
      var rawPrefs = localStorage.getItem(STORAGE_PREFS);
      if (rawPrefs) {
        var pp = JSON.parse(rawPrefs);
        if (pp && typeof pp === 'object') {
          if (pp.mode === 'cpu-w' || pp.mode === 'cpu-b' || pp.mode === 'pvp') mode = pp.mode;
          if (pp.cpuLevel === 1 || pp.cpuLevel === 2 || pp.cpuLevel === 3) cpuLevel = pp.cpuLevel;
          if (pp.theme === 'wood' || pp.theme === 'green' || pp.theme === 'slate') theme = pp.theme;
        }
      }
    } catch (e) {}

    flipped = (mode === 'cpu-b');
  }

  function saveStats() {
    try {
      localStorage.setItem(STORAGE_STATS, JSON.stringify(stats));
    } catch (e) {}
  }

  function savePrefs() {
    try {
      localStorage.setItem(STORAGE_PREFS, JSON.stringify({
        mode: mode,
        cpuLevel: cpuLevel,
        theme: theme
      }));
    } catch (e) {}
  }

  function getPlayerColor() {
    if (mode === 'cpu-w') return 'w';
    if (mode === 'cpu-b') return 'b';
    return 'both';
  }

  function isHumanTurn() {
    if (Rules.isGameOver(state.status)) return false;
    var pc = getPlayerColor();
    return pc === 'both' || state.turn === pc;
  }

  function cancelCpuTask() {
    if (cpuTask) {
      cpuTask.cancel();
      cpuTask = null;
    }
    dom.thinkingIndicator.classList.add('hidden');
  }

  function showToast(msg, ms) {
    dom.toast.textContent = msg;
    dom.toast.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      dom.toast.classList.add('hidden');
    }, ms || 2200);
  }

  // ========== Coordinate Helpers ==========
  function viewToBoard(vr, vc) {
    return flipped ? { r: 7 - vr, c: 7 - vc } : { r: vr, c: vc };
  }

  function boardToView(r, c) {
    return flipped ? { vr: 7 - r, vc: 7 - c } : { vr: r, vc: c };
  }

  // ========== Board Sizing (Strict Square, Integer Multiple of 8px) ==========
  function updateBoardSize() {
    var wrap = dom.boardFrameWrap;
    if (!wrap) return;
    var rect = wrap.getBoundingClientRect();
    // Reserve small room for border (8px)
    var availW = Math.max(200, Math.floor(rect.width) - 8);
    var availH = Math.max(200, Math.floor(rect.height) - 8);
    var raw = Math.min(availW, availH, 680);
    var snapped = Math.max(240, Math.floor(raw / 8) * 8);
    document.documentElement.style.setProperty('--board-size', snapped + 'px');
    document.documentElement.style.setProperty('--drag-size', Math.floor((snapped / 8) * 1.05) + 'px');
  }

  // ========== Rendering ==========
  function syncTitleControls() {
    document.querySelectorAll('[data-title-mode]').forEach(function (btn) {
      btn.classList.toggle('is-active', btn.getAttribute('data-title-mode') === mode);
    });
    document.querySelectorAll('[data-title-level]').forEach(function (btn) {
      btn.classList.toggle('is-active', Number(btn.getAttribute('data-title-level')) === cpuLevel);
    });
    document.querySelectorAll('[data-title-theme]').forEach(function (btn) {
      btn.classList.toggle('is-active', btn.getAttribute('data-title-theme') === theme);
    });
    dom.titleLevelGroup.classList.toggle('hidden', mode === 'pvp');

    var canResume = hasActiveGame && state.moveHistory.length > 0 && mode === activeGameMode;
    dom.btnTitleResume.classList.toggle('hidden', !canResume);
    dom.btnTitleResumeM.classList.toggle('hidden', !canResume);
    var startText = canResume ? '新しく対局をはじめる' : '対局をはじめる';
    dom.btnTitleStart.textContent = startText;
    dom.btnTitleStartM.textContent = startText;

    var total = stats.wins + stats.losses + stats.draws;
    if (total > 0) {
      dom.titleStatsPill.textContent =
        '通算 ' + stats.wins + '勝 ' + stats.losses + '敗 ' + stats.draws + '分・最高 ' + stats.bestStreak + '連勝';
      dom.titleStatsPill.classList.remove('hidden');
    } else {
      dom.titleStatsPill.classList.add('hidden');
    }
  }

  function showTitleScreen() {
    cancelCpuTask();
    closePromotionModal(false);
    isOnTitle = true;
    syncTitleControls();
    renderSoundIcon();
    dom.titleScreen.classList.remove('is-hidden');
  }

  function hideTitleScreen() {
    isOnTitle = false;
    dom.titleScreen.classList.add('is-hidden');
    requestAnimationFrame(function () {
      updateBoardSize();
    });
  }

  function applyTheme(nextTheme) {
    theme = nextTheme;
    document.documentElement.setAttribute('data-theme', theme);
    dom.selectTheme.value = theme;
    dom.mSelectTheme.value = theme;
    syncTitleControls();
    savePrefs();
  }

  function syncSettingControls() {
    dom.selectMode.value = mode;
    dom.mSelectMode.value = mode;
    dom.selectLevel.value = String(cpuLevel);
    dom.mSelectLevel.value = String(cpuLevel);
    dom.selectTheme.value = theme;
    dom.mSelectTheme.value = theme;
    var isCpu = mode !== 'pvp';
    dom.rowLevel.classList.toggle('hidden', !isCpu);
    dom.mRowLevel.classList.toggle('hidden', !isCpu);
    syncTitleControls();
  }

  function renderSoundIcon() {
    var muted = AudioFX.isMuted();
    dom.iconSoundOn.classList.toggle('hidden', muted);
    dom.iconSoundOff.classList.toggle('hidden', !muted);
    dom.titleIconSoundOn.classList.toggle('hidden', muted);
    dom.titleIconSoundOff.classList.toggle('hidden', !muted);
  }

  function renderStats() {
    var els = [
      [dom.statWins, dom.mStatWins, stats.wins],
      [dom.statLosses, dom.mStatLosses, stats.losses],
      [dom.statDraws, dom.mStatDraws, stats.draws],
      [dom.statStreak, dom.mStatStreak, stats.streak],
      [dom.statBest, dom.mStatBest, stats.bestStreak]
    ];
    for (var i = 0; i < els.length; i++) {
      els[i][0].textContent = String(els[i][2]);
      els[i][1].textContent = String(els[i][2]);
    }
  }

  function sortCaptured(arr) {
    var order = { Q: 0, R: 1, B: 2, N: 3, P: 4 };
    return arr.slice().sort(function (a, b) {
      return (order[a.charAt(1)] || 9) - (order[b.charAt(1)] || 9);
    });
  }

  function materialSum(arr) {
    var sum = 0;
    for (var i = 0; i < arr.length; i++) {
      sum += Pieces.VALUES[arr[i].charAt(1)] || 0;
    }
    return sum;
  }

  function renderPlayerBars() {
    var bottomColor = flipped ? 'b' : 'w';
    var topColor = Rules.opponent(bottomColor);
    var pc = getPlayerColor();

    function labelFor(c) {
      var cJa = c === 'w' ? '白' : '黒';
      if (pc === 'both') return (c === 'w' ? 'プレイヤー1' : 'プレイヤー2') + '（' + cJa + '）';
      return (c === pc ? 'あなた' : 'CPU Lv.' + cpuLevel) + '（' + cJa + '）';
    }

    dom.topPlayerName.textContent = labelFor(topColor);
    dom.bottomPlayerName.textContent = labelFor(bottomColor);
    dom.topColorDot.className = 'color-dot ' + (topColor === 'w' ? 'white' : 'black');
    dom.bottomColorDot.className = 'color-dot ' + (bottomColor === 'w' ? 'white' : 'black');

    dom.topPlayerBar.classList.toggle('is-turn', state.turn === topColor && !Rules.isGameOver(state.status));
    dom.bottomPlayerBar.classList.toggle('is-turn', state.turn === bottomColor && !Rules.isGameOver(state.status));

    var topCaps = sortCaptured(state.captured[topColor]);
    var botCaps = sortCaptured(state.captured[bottomColor]);
    dom.topCaptured.innerHTML = topCaps.map(function (p) {
      return '<span class="cap-piece">' + Pieces.getSvg(p) + '</span>';
    }).join('');
    dom.bottomCaptured.innerHTML = botCaps.map(function (p) {
      return '<span class="cap-piece">' + Pieces.getSvg(p) + '</span>';
    }).join('');

    var diff = materialSum(state.captured[bottomColor]) - materialSum(state.captured[topColor]);
    dom.bottomAdv.textContent = diff > 0 ? '+' + diff : '';
    dom.topAdv.textContent = diff < 0 ? '+' + Math.abs(diff) : '';
  }

  function renderBoard() {
    var boardEl = dom.board;
    var frag = document.createDocumentFragment();
    var checkKing = (state.status === 'check' || state.status === 'checkmate')
      ? Rules.findKing(state.board, state.turn)
      : null;

    var legalTargets = {};
    for (var i = 0; i < legalForSelected.length; i++) {
      var lm = legalForSelected[i];
      var key = lm.to.r + ',' + lm.to.c;
      legalTargets[key] = lm;
    }

    for (var vr = 0; vr < 8; vr++) {
      for (var vc = 0; vc < 8; vc++) {
        var pos = viewToBoard(vr, vc);
        var r = pos.r, c = pos.c;
        var sq = document.createElement('div');
        var isLight = (r + c) % 2 === 0;
        var cls = 'square ' + (isLight ? 'light' : 'dark');

        if (state.lastMove) {
          if (state.lastMove.from.r === r && state.lastMove.from.c === c) cls += ' last-from';
          if (state.lastMove.to.r === r && state.lastMove.to.c === c) cls += ' last-to';
        }
        if (selectedSq && selectedSq.r === r && selectedSq.c === c) {
          cls += ' selected';
        }
        if (hint && hint.move) {
          if (hint.move.from.r === r && hint.move.from.c === c) cls += ' hint-from';
          if (hint.move.to.r === r && hint.move.to.c === c) cls += ' hint-to';
        }
        if (checkKing && checkKing.r === r && checkKing.c === c) {
          cls += ' in-check';
        }

        sq.className = cls;
        sq.dataset.r = String(r);
        sq.dataset.c = String(c);
        sq.setAttribute('role', 'gridcell');

        // Coordinates on left/bottom edges
        if (vc === 0) {
          var rankSpan = document.createElement('span');
          rankSpan.className = 'coord coord-rank';
          rankSpan.textContent = String(8 - r);
          sq.appendChild(rankSpan);
        }
        if (vr === 7) {
          var fileSpan = document.createElement('span');
          fileSpan.className = 'coord coord-file';
          fileSpan.textContent = Rules.FILES.charAt(c);
          sq.appendChild(fileSpan);
        }

        var piece = state.board[r][c];
        if (piece) {
          var pw = document.createElement('div');
          pw.className = 'piece-wrap';
          if (dragState && dragState.active && dragState.from.r === r && dragState.from.c === c) {
            pw.className += ' is-drag-source';
          }
          pw.innerHTML = Pieces.getSvg(piece);
          sq.appendChild(pw);
        }

        var targetMove = legalTargets[r + ',' + c];
        if (targetMove) {
          var indicator = document.createElement('div');
          indicator.className = (piece || targetMove.isEnPassant) ? 'legal-ring' : 'legal-dot';
          sq.appendChild(indicator);
        }

        frag.appendChild(sq);
      }
    }

    boardEl.innerHTML = '';
    boardEl.appendChild(frag);
    renderHintArrow();
  }

  function renderHintArrow() {
    var group = dom.hintArrowGroup;
    group.innerHTML = '';
    if (!hint || !hint.move) return;

    var fromV = boardToView(hint.move.from.r, hint.move.from.c);
    var toV = boardToView(hint.move.to.r, hint.move.to.c);
    var x1 = fromV.vc * 100 + 50;
    var y1 = fromV.vr * 100 + 50;
    var x2 = toV.vc * 100 + 50;
    var y2 = toV.vr * 100 + 50;

    // Shorten end slightly so arrowhead sits nicely on destination square
    var dx = x2 - x1;
    var dy = y2 - y1;
    var len = Math.sqrt(dx * dx + dy * dy) || 1;
    var trim = 18;
    var ex = x2 - (dx / len) * trim;
    var ey = y2 - (dy / len) * trim;

    var outline = document.createElementNS('http://www.w3.org/2000/svg', 'line');
    outline.setAttribute('x1', x1);
    outline.setAttribute('y1', y1);
    outline.setAttribute('x2', ex);
    outline.setAttribute('y2', ey);
    outline.setAttribute('stroke', 'rgba(20,24,30,0.55)');
    outline.setAttribute('stroke-width', '26');
    outline.setAttribute('stroke-linecap', 'round');
    group.appendChild(outline);

    var line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
    line.setAttribute('x1', x1);
    line.setAttribute('y1', y1);
    line.setAttribute('x2', ex);
    line.setAttribute('y2', ey);
    line.setAttribute('stroke', '#f5b82e');
    line.setAttribute('stroke-width', '16');
    line.setAttribute('stroke-linecap', 'round');
    line.setAttribute('marker-end', 'url(#hint-arrow-head)');
    group.appendChild(line);
  }

  function renderStatusAndCoach() {
    var statusText = Rules.getStatusLabelJa(state);
    dom.statusPill.textContent = statusText;
    dom.statusPill.classList.toggle('is-check', state.status === 'check');
    dom.statusPill.classList.toggle('is-gameover', Rules.isGameOver(state.status));

    var coachMsg;
    if (hint && hint.reasonJa && isHumanTurn()) {
      coachMsg = '💡 ヒント：' + hint.reasonJa;
    } else {
      coachMsg = Rules.getCoachAdvice(state, getPlayerColor());
    }
    dom.coachText.textContent = coachMsg;
    dom.coachTextCompact.textContent = coachMsg;

    // Enable/disable action buttons
    var canUndo = stateHistory.length > 0;
    dom.btnUndo.disabled = !canUndo;
    dom.dockUndo.disabled = !canUndo;
    var canHint = isHumanTurn() && !Rules.isGameOver(state.status);
    dom.btnHint.disabled = !canHint;
    dom.dockHint.disabled = !canHint;
  }

  function renderMoveList() {
    var hist = state.moveHistory;
    var countText = hist.length + '手';
    dom.moveCount.textContent = countText;
    dom.mMoveCount.textContent = countText;

    var html = '';
    if (hist.length === 0) {
      html = '<div class="move-empty">まだ手は指されていません。</div>';
    } else {
      for (var i = 0; i < hist.length; i += 2) {
        var num = Math.floor(i / 2) + 1;
        var wSan = hist[i] ? hist[i].san : '';
        var bSan = hist[i + 1] ? hist[i + 1].san : '';
        html += '<div class="move-row"><span class="move-num">' + num + '.</span>' +
          '<span class="move-san">' + wSan + '</span>' +
          '<span class="move-san">' + bSan + '</span></div>';
      }
    }
    dom.moveList.innerHTML = html;
    dom.mMoveList.innerHTML = html;
    dom.moveList.scrollTop = dom.moveList.scrollHeight;
  }

  function renderGameOverOverlay() {
    if (!Rules.isGameOver(state.status) || gameOverDismissed) {
      dom.gameoverOverlay.classList.add('hidden');
      return;
    }
    var pc = getPlayerColor();
    var emoji = '🤝';
    var title = Rules.getStatusLabelJa(state);
    var desc = '';

    if (state.status === 'checkmate') {
      var winner = Rules.opponent(state.turn);
      if (pc === 'both') {
        emoji = '👑';
        desc = (winner === 'w' ? '白' : '黒') + 'の勝利です！お疲れさまでした。';
      } else if (winner === pc) {
        emoji = '🏆';
        desc = 'お見事！あなたの勝利です！';
      } else {
        emoji = '💡';
        desc = '惜しい！「待った」や再挑戦で勝てる道を探してみましょう。';
      }
    } else {
      emoji = '🤝';
      desc = '引き分けで対局終了です。';
    }

    dom.gameoverEmoji.textContent = emoji;
    dom.gameoverTitle.textContent = title;
    dom.gameoverDesc.textContent = desc;
    dom.btnGoUndo.classList.toggle('hidden', stateHistory.length === 0);
    dom.gameoverOverlay.classList.remove('hidden');
  }

  function renderAll() {
    renderPlayerBars();
    renderBoard();
    renderStatusAndCoach();
    renderMoveList();
    renderStats();
    renderGameOverOverlay();
  }

  // ========== Move Execution & Flow ==========
  function playSoundForMove(nextState, move) {
    if (nextState.status === 'checkmate') {
      var pc = getPlayerColor();
      var winner = Rules.opponent(nextState.turn);
      if (pc === 'both' || winner === pc) AudioFX.play('win');
      else AudioFX.play('lose');
    } else if (Rules.isGameOver(nextState.status)) {
      AudioFX.play('draw');
    } else if (nextState.status === 'check') {
      AudioFX.play('check');
    } else if (move.promotion) {
      AudioFX.play('promote');
    } else if (move.isCastle) {
      AudioFX.play('castle');
    } else if (move.captured || move.isEnPassant) {
      AudioFX.play('capture');
    } else {
      AudioFX.play('move');
    }
  }

  function maybeRecordStats(nextState) {
    if (recordedGameOver || !Rules.isGameOver(nextState.status)) return;
    var pc = getPlayerColor();
    if (pc === 'both') {
      recordedGameOver = true;
      return;
    }
    recordedGameOver = true;
    if (nextState.status === 'checkmate') {
      var winner = Rules.opponent(nextState.turn);
      if (winner === pc) {
        stats.wins += 1;
        stats.streak += 1;
        if (stats.streak > stats.bestStreak) stats.bestStreak = stats.streak;
      } else {
        stats.losses += 1;
        stats.streak = 0;
      }
    } else {
      stats.draws += 1;
      stats.streak = 0;
    }
    saveStats();
    syncTitleControls();
  }

  function commitMove(move) {
    stateHistory.push(Rules.cloneState(state, false));
    state = Rules.applyMove(state, move);
    selectedSq = null;
    legalForSelected = [];
    hint = null;
    gameOverDismissed = false;

    playSoundForMove(state, move);
    maybeRecordStats(state);
    renderAll();

    if (!Rules.isGameOver(state.status)) {
      maybeTriggerCpuMove();
    }
  }

  function maybeTriggerCpuMove() {
    if (isOnTitle) return;
    var pc = getPlayerColor();
    if (pc === 'both' || state.turn === pc || Rules.isGameOver(state.status)) return;

    cancelCpuTask();
    dom.thinkingIndicator.classList.remove('hidden');
    var delay = cpuLevel === 1 ? 300 : (cpuLevel === 2 ? 320 : 260);
    cpuTask = AI.chooseMoveAsync(state, cpuLevel, delay, function (move) {
      cpuTask = null;
      dom.thinkingIndicator.classList.add('hidden');
      if (move && !Rules.isGameOver(state.status)) {
        commitMove(move);
      }
    });
  }

  function tryMoveTo(from, to) {
    var matches = [];
    var allLegal = Rules.getLegalMovesFrom(state, from.r, from.c);
    for (var i = 0; i < allLegal.length; i++) {
      if (allLegal[i].to.r === to.r && allLegal[i].to.c === to.c) {
        matches.push(allLegal[i]);
      }
    }
    if (matches.length === 0) return false;

    if (matches.length > 1 && matches[0].promotion) {
      openPromotionModal(matches);
      return true;
    }
    commitMove(matches[0]);
    return true;
  }

  // ========== Promotion Modal ==========
  function openPromotionModal(moves) {
    pendingPromotion = moves;
    var color = state.turn;
    var order = ['Q', 'R', 'B', 'N'];
    dom.promoChoices.innerHTML = '';
    for (var i = 0; i < order.length; i++) {
      (function (pt) {
        var found = null;
        for (var j = 0; j < moves.length; j++) {
          if (moves[j].promotion === pt) {
            found = moves[j];
            break;
          }
        }
        if (!found) return;
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'promo-btn';
        btn.innerHTML = Pieces.getSvg(color + pt) + '<span>' + Pieces.NAMES_JA[pt] + '</span>';
        btn.addEventListener('click', function () {
          closePromotionModal(false);
          commitMove(found);
        });
        dom.promoChoices.appendChild(btn);
      })(order[i]);
    }
    dom.modalPromotion.classList.remove('hidden');
  }

  function closePromotionModal(clearSel) {
    dom.modalPromotion.classList.add('hidden');
    pendingPromotion = null;
    if (clearSel) {
      selectedSq = null;
      legalForSelected = [];
      renderBoard();
    }
  }

  // ========== Game Actions ==========
  function startNewGame() {
    cancelCpuTask();
    closePromotionModal(false);
    hasActiveGame = true;
    activeGameMode = mode;
    state = Rules.createInitialState();
    stateHistory = [];
    selectedSq = null;
    legalForSelected = [];
    hint = null;
    gameOverDismissed = false;
    recordedGameOver = false;
    renderAll();
    maybeTriggerCpuMove();
  }

  function undoMove() {
    if (stateHistory.length === 0) return;
    cancelCpuTask();
    closePromotionModal(false);

    var pc = getPlayerColor();
    if (pc !== 'both') {
      // Undo back to player's turn (usually 2 plies; 1 if player just moved or CPU won)
      var pops = 0;
      while (stateHistory.length > 0 && pops < 2) {
        state = stateHistory.pop();
        pops++;
        if (state.turn === pc) break;
      }
    } else {
      state = stateHistory.pop();
    }

    selectedSq = null;
    legalForSelected = [];
    hint = null;
    gameOverDismissed = false;
    recordedGameOver = false;
    renderAll();
    showToast('1手戻しました');
  }

  function requestHint() {
    if (!isHumanTurn() || Rules.isGameOver(state.status)) return;
    AudioFX.unlock();
    hint = null;
    renderStatusAndCoach();
    dom.thinkingIndicator.classList.remove('hidden');
    setTimeout(function () {
      var result = AI.getHint(state);
      dom.thinkingIndicator.classList.add('hidden');
      if (result && result.move) {
        hint = result;
        selectedSq = { r: result.move.from.r, c: result.move.from.c };
        legalForSelected = Rules.getLegalMovesFrom(state, selectedSq.r, selectedSq.c);
        renderAll();
      }
    }, 20);
  }

  function flipBoard() {
    flipped = !flipped;
    renderPlayerBars();
    renderBoard();
    showToast(flipped ? '黒側を下に表示しました' : '白側を下に表示しました', 1600);
  }

  function changeMode(nextMode, fromTitle) {
    if (nextMode === mode) return;
    mode = nextMode;
    flipped = (mode === 'cpu-b');
    savePrefs();
    syncSettingControls();
    if (!fromTitle) {
      startNewGame();
    }
  }

  function changeLevel(nextLevel) {
    cpuLevel = Number(nextLevel) || 1;
    savePrefs();
    syncSettingControls();
    renderPlayerBars();
    showToast('CPU強さを Lv.' + cpuLevel + ' に変更しました', 1800);
  }

  function resetStats() {
    stats = { wins: 0, losses: 0, draws: 0, streak: 0, bestStreak: 0 };
    saveStats();
    renderStats();
    syncTitleControls();
    showToast('戦績をリセットしました', 1600);
  }

  // ========== Pointer Interaction (Click/Tap & Drag-and-Drop) ==========
  function squareFromPoint(x, y) {
    var el = document.elementFromPoint(x, y);
    if (!el) return null;
    var sq = el.closest ? el.closest('.square') : null;
    if (!sq || !dom.board.contains(sq)) return null;
    return { r: Number(sq.dataset.r), c: Number(sq.dataset.c) };
  }

  function onBoardPointerDown(e) {
    if (e.button !== undefined && e.button !== 0 && e.pointerType === 'mouse') return;
    AudioFX.unlock();
    if (!isHumanTurn() || pendingPromotion) return;

    var pos = squareFromPoint(e.clientX, e.clientY);
    if (!pos) return;
    var piece = state.board[pos.r][pos.c];
    var isOwn = piece && Rules.pieceColor(piece) === state.turn;

    // If a piece is already selected and user taps a legal destination square
    if (selectedSq && (selectedSq.r !== pos.r || selectedSq.c !== pos.c)) {
      var moved = tryMoveTo(selectedSq, pos);
      if (moved) return;
    }

    if (isOwn) {
      if (selectedSq && selectedSq.r === pos.r && selectedSq.c === pos.c) {
        // Prepare drag or allow deselect on pointerup without move
        dragState = {
          from: pos,
          piece: piece,
          pointerId: e.pointerId,
          startX: e.clientX,
          startY: e.clientY,
          active: false,
          wasSelected: true
        };
      } else {
        selectedSq = pos;
        legalForSelected = Rules.getLegalMovesFrom(state, pos.r, pos.c);
        AudioFX.play('select');
        renderBoard();
        dragState = {
          from: pos,
          piece: piece,
          pointerId: e.pointerId,
          startX: e.clientX,
          startY: e.clientY,
          active: false,
          wasSelected: false
        };
      }
      if (dom.board.setPointerCapture) {
        try { dom.board.setPointerCapture(e.pointerId); } catch (err) {}
      }
    } else {
      selectedSq = null;
      legalForSelected = [];
      renderBoard();
    }
  }

  function onBoardPointerMove(e) {
    if (!dragState || dragState.pointerId !== e.pointerId) return;
    var dx = e.clientX - dragState.startX;
    var dy = e.clientY - dragState.startY;
    if (!dragState.active && Math.hypot(dx, dy) > 6) {
      dragState.active = true;
      dom.dragGhost.innerHTML = Pieces.getSvg(dragState.piece);
      dom.dragGhost.classList.remove('hidden');
      renderBoard();
    }
    if (dragState.active) {
      var size = dom.dragGhost.offsetWidth || 56;
      dom.dragGhost.style.transform = 'translate3d(' + (e.clientX - size / 2) + 'px,' + (e.clientY - size / 2) + 'px,0)';
    }
  }

  function finishDrag(e, cancelled) {
    if (!dragState || dragState.pointerId !== e.pointerId) return;
    var ds = dragState;
    dragState = null;

    if (dom.board.releasePointerCapture) {
      try { dom.board.releasePointerCapture(e.pointerId); } catch (err) {}
    }
    dom.dragGhost.classList.add('hidden');
    dom.dragGhost.style.transform = 'translate3d(-999px,-999px,0)';

    if (ds.active && !cancelled) {
      var dropPos = squareFromPoint(e.clientX, e.clientY);
      if (dropPos && (dropPos.r !== ds.from.r || dropPos.c !== ds.from.c)) {
        var didMove = tryMoveTo(ds.from, dropPos);
        if (didMove) return;
      }
      renderBoard();
    } else if (!ds.active && !cancelled && ds.wasSelected) {
      // Tapping already-selected piece toggles selection off
      selectedSq = null;
      legalForSelected = [];
      renderBoard();
    }
  }

  // ========== Modals ==========
  function openModal(id) {
    var el = qs(id);
    if (el) el.classList.remove('hidden');
  }

  function closeModal(id) {
    var el = qs(id);
    if (el) el.classList.add('hidden');
  }

  function populateHelpPieces() {
    var items = [
      ['wK', 'キング', '上下左右斜めに1マス。詰まされたら負け。'],
      ['wQ', 'クイーン', '縦・横・斜めに何マスでも進める最強の駒。'],
      ['wR', 'ルーク', '縦・横に何マスでも進めます。'],
      ['wB', 'ビショップ', '斜めに何マスでも進めます。'],
      ['wN', 'ナイト', 'L字に飛び越えて進めます。'],
      ['wP', 'ポーン', '前に1マス（最初のみ2マス）、取る時は斜め前。']
    ];
    dom.helpPiecesGrid.innerHTML = items.map(function (it) {
      return '<div class="help-piece-item">' + Pieces.getSvg(it[0]) +
        '<div><strong>' + it[1] + '</strong><span>' + it[2] + '</span></div></div>';
    }).join('');
  }

  // ========== Fullscreen & PWA Install ==========
  function setupFullscreen() {
    var canFs = !!(document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen);
    if (!canFs) {
      dom.btnFullscreen.classList.add('hidden');
      dom.titleBtnFullscreen.classList.add('hidden');
      return;
    }
    function handleFullscreen() {
      var fsEl = document.fullscreenElement || document.webkitFullscreenElement;
      if (fsEl) {
        var exit = document.exitFullscreen || document.webkitExitFullscreen;
        if (exit) exit.call(document).catch(function () {});
      } else {
        var req = document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen;
        if (req) req.call(document.documentElement).catch(function () {
          showToast('このブラウザでは全画面表示が制限されています');
        });
      }
    }
    dom.btnFullscreen.addEventListener('click', handleFullscreen);
    dom.titleBtnFullscreen.addEventListener('click', handleFullscreen);
  }

  function setupPwaAndCache() {
    // Version mismatch cache purge
    try {
      var prevVer = localStorage.getItem(STORAGE_VER);
      if (prevVer !== APP_VERSION) {
        if ('caches' in root) {
          caches.keys().then(function (keys) {
            return Promise.all(keys.map(function (k) { return caches.delete(k); }));
          }).catch(function () {});
        }
        localStorage.setItem(STORAGE_VER, APP_VERSION);
      }
    } catch (e) {}

    // Register strict no-cache Service Worker on HTTP(S)
    if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.protocol === 'http:')) {
      navigator.serviceWorker.register('sw.js?v=' + APP_VERSION, { updateViaCache: 'none' })
        .then(function (reg) {
          if (reg && reg.update) reg.update().catch(function () {});
        })
        .catch(function () {});
    }

    // Install prompt for Chrome
    root.addEventListener('beforeinstallprompt', function (e) {
      e.preventDefault();
      deferredInstallPrompt = e;
      dom.btnInstall.classList.remove('hidden');
      dom.btnTitleInstall.classList.remove('hidden');
    });

    root.addEventListener('appinstalled', function () {
      deferredInstallPrompt = null;
      dom.btnInstall.classList.add('hidden');
      dom.btnTitleInstall.classList.add('hidden');
      showToast('ChessDojoをインストールしました！');
    });

    function handleInstall() {
      if (!deferredInstallPrompt) return;
      deferredInstallPrompt.prompt();
      deferredInstallPrompt.userChoice.then(function () {
        deferredInstallPrompt = null;
        dom.btnInstall.classList.add('hidden');
        dom.btnTitleInstall.classList.add('hidden');
      }).catch(function () {});
    }
    dom.btnInstall.addEventListener('click', handleInstall);
    dom.btnTitleInstall.addEventListener('click', handleInstall);

    dom.btnPurgeCache.addEventListener('click', function () {
      showToast('キャッシュを削除して再読み込みします…', 1500);
      var tasks = [];
      if ('caches' in root) {
        tasks.push(caches.keys().then(function (keys) {
          return Promise.all(keys.map(function (k) { return caches.delete(k); }));
        }).catch(function () {}));
      }
      if ('serviceWorker' in navigator) {
        tasks.push(navigator.serviceWorker.getRegistrations().then(function (regs) {
          return Promise.all(regs.map(function (r) { return r.unregister(); }));
        }).catch(function () {}));
      }
      Promise.all(tasks).finally(function () {
        var sep = location.search ? '&' : '?';
        location.replace(location.pathname + location.search.replace(/([?&])_r=\d+/g, '') + sep + '_r=' + Date.now());
      });
    });
  }

  // ========== Strict Anti-Zoom / Anti-Scroll Touch Guards ==========
  function setupViewportGuards() {
    // Prevent iOS Safari pinch gestures
    ['gesturestart', 'gesturechange', 'gestureend'].forEach(function (evName) {
      document.addEventListener(evName, function (e) {
        e.preventDefault();
      }, { passive: false });
    });

    // Block multi-touch zoom & background scrolling outside .scrollable
    document.addEventListener('touchmove', function (e) {
      if (e.touches && e.touches.length > 1) {
        e.preventDefault();
        return;
      }
      var target = e.target;
      if (target && target.closest && target.closest('.scrollable')) {
        return;
      }
      e.preventDefault();
    }, { passive: false });

    // Guard rapid double-tap zoom on touch devices
    var lastTouchEnd = 0;
    document.addEventListener('touchend', function (e) {
      var now = Date.now();
      if (now - lastTouchEnd <= 320) {
        var target = e.target;
        if (!target || !target.closest || !target.closest('select, input, textarea, a')) {
          e.preventDefault();
        }
      }
      lastTouchEnd = now;
    }, { passive: false });

    // Disable Ctrl+Wheel zoom on desktop Chrome
    document.addEventListener('wheel', function (e) {
      if (e.ctrlKey) e.preventDefault();
    }, { passive: false });

    // Disable context menu & native drag on board
    dom.board.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    dom.board.addEventListener('dragstart', function (e) { e.preventDefault(); });
  }

  // ========== Init ==========
  function cacheDom() {
    dom.titleScreen = qs('title-screen');
    dom.titleBtnFullscreen = qs('title-btn-fullscreen');
    dom.titleBtnSound = qs('title-btn-sound');
    dom.titleIconSoundOn = qs('title-icon-sound-on');
    dom.titleIconSoundOff = qs('title-icon-sound-off');
    dom.titleBtnHelp = qs('title-btn-help');
    dom.titleBtnInfo = qs('title-btn-info');
    dom.titleLevelGroup = qs('title-level-group');
    dom.titleStatsPill = qs('title-stats-pill');
    dom.btnTitleStart = qs('btn-title-start');
    dom.btnTitleResume = qs('btn-title-resume');
    dom.btnTitleStartM = qs('btn-title-start-m');
    dom.btnTitleResumeM = qs('btn-title-resume-m');
    dom.btnTitleHelpLink = qs('btn-title-help-link');
    dom.btnTitleInstall = qs('btn-title-install');
    dom.btnHome = qs('btn-home');

    dom.statusPill = qs('status-pill');
    dom.btnInstall = qs('btn-install');
    dom.btnFullscreen = qs('btn-fullscreen');
    dom.btnSound = qs('btn-sound');
    dom.iconSoundOn = qs('icon-sound-on');
    dom.iconSoundOff = qs('icon-sound-off');
    dom.btnHelp = qs('btn-help');
    dom.btnInfo = qs('btn-info');

    dom.coachTextCompact = qs('coach-text-compact');
    dom.coachText = qs('coach-text');
    dom.thinkingIndicator = qs('thinking-indicator');

    dom.topPlayerBar = qs('top-player-bar');
    dom.topColorDot = qs('top-color-dot');
    dom.topPlayerName = qs('top-player-name');
    dom.topAdv = qs('top-adv');
    dom.topCaptured = qs('top-captured');

    dom.bottomPlayerBar = qs('bottom-player-bar');
    dom.bottomColorDot = qs('bottom-color-dot');
    dom.bottomPlayerName = qs('bottom-player-name');
    dom.bottomAdv = qs('bottom-adv');
    dom.bottomCaptured = qs('bottom-captured');

    dom.boardFrameWrap = qs('board-frame-wrap');
    dom.board = qs('board');
    dom.hintArrowGroup = qs('hint-arrow-group');
    dom.dragGhost = qs('drag-ghost');

    dom.gameoverOverlay = qs('gameover-overlay');
    dom.gameoverEmoji = qs('gameover-emoji');
    dom.gameoverTitle = qs('gameover-title');
    dom.gameoverDesc = qs('gameover-desc');
    dom.btnGoNew = qs('btn-go-new');
    dom.btnGoUndo = qs('btn-go-undo');
    dom.btnGoClose = qs('btn-go-close');

    dom.btnUndo = qs('btn-undo');
    dom.btnHint = qs('btn-hint');
    dom.btnFlip = qs('btn-flip');
    dom.btnNew = qs('btn-new');

    dom.dockUndo = qs('dock-undo');
    dom.dockHint = qs('dock-hint');
    dom.dockFlip = qs('dock-flip');
    dom.dockSettings = qs('dock-settings');
    dom.dockNew = qs('dock-new');

    dom.selectMode = qs('select-mode');
    dom.selectLevel = qs('select-level');
    dom.selectTheme = qs('select-theme');
    dom.rowLevel = qs('row-level');

    dom.mSelectMode = qs('m-select-mode');
    dom.mSelectLevel = qs('m-select-level');
    dom.mSelectTheme = qs('m-select-theme');
    dom.mRowLevel = qs('m-row-level');

    dom.statWins = qs('stat-wins');
    dom.statLosses = qs('stat-losses');
    dom.statDraws = qs('stat-draws');
    dom.statStreak = qs('stat-streak');
    dom.statBest = qs('stat-best');
    dom.mStatWins = qs('m-stat-wins');
    dom.mStatLosses = qs('m-stat-losses');
    dom.mStatDraws = qs('m-stat-draws');
    dom.mStatStreak = qs('m-stat-streak');
    dom.mStatBest = qs('m-stat-best');
    dom.btnResetStats = qs('btn-reset-stats');
    dom.mBtnResetStats = qs('m-btn-reset-stats');

    dom.moveCount = qs('move-count');
    dom.moveList = qs('move-list');
    dom.mMoveCount = qs('m-move-count');
    dom.mMoveList = qs('m-move-list');

    dom.modalPromotion = qs('modal-promotion');
    dom.promoChoices = qs('promo-choices');
    dom.btnPromoCancel = qs('btn-promo-cancel');
    dom.helpPiecesGrid = qs('help-pieces-grid');
    dom.btnPurgeCache = qs('btn-purge-cache');
    dom.appVersionText = qs('app-version-text');
    dom.toast = qs('toast');
  }

  function bindEvents() {
    dom.board.addEventListener('pointerdown', onBoardPointerDown);
    dom.board.addEventListener('pointermove', onBoardPointerMove);
    dom.board.addEventListener('pointerup', function (e) { finishDrag(e, false); });
    dom.board.addEventListener('pointercancel', function (e) { finishDrag(e, true); });

    dom.btnUndo.addEventListener('click', undoMove);
    dom.dockUndo.addEventListener('click', undoMove);
    dom.btnGoUndo.addEventListener('click', undoMove);

    dom.btnHint.addEventListener('click', requestHint);
    dom.dockHint.addEventListener('click', requestHint);

    dom.btnFlip.addEventListener('click', flipBoard);
    dom.dockFlip.addEventListener('click', flipBoard);

    dom.btnNew.addEventListener('click', startNewGame);
    dom.dockNew.addEventListener('click', startNewGame);
    dom.btnGoNew.addEventListener('click', startNewGame);

    dom.btnGoClose.addEventListener('click', function () {
      gameOverDismissed = true;
      dom.gameoverOverlay.classList.add('hidden');
    });

    dom.btnSound.addEventListener('click', function () {
      var muted = AudioFX.toggleMute();
      renderSoundIcon();
      if (!muted) AudioFX.play('select');
      showToast(muted ? '効果音をOFFにしました' : '効果音をONにしました', 1500);
    });
    dom.titleBtnSound.addEventListener('click', function () {
      var muted = AudioFX.toggleMute();
      renderSoundIcon();
      if (!muted) AudioFX.play('select');
      showToast(muted ? '効果音をOFFにしました' : '効果音をONにしました', 1500);
    });

    dom.btnHome.addEventListener('click', showTitleScreen);
    dom.btnHelp.addEventListener('click', function () { openModal('modal-help'); });
    dom.titleBtnHelp.addEventListener('click', function () { openModal('modal-help'); });
    dom.btnTitleHelpLink.addEventListener('click', function () { openModal('modal-help'); });
    dom.btnInfo.addEventListener('click', function () { openModal('modal-info'); });
    dom.titleBtnInfo.addEventListener('click', function () { openModal('modal-info'); });
    dom.dockSettings.addEventListener('click', function () { openModal('modal-settings'); });

    // Title screen quick options & CTAs
    document.querySelectorAll('[data-title-mode]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        AudioFX.unlock();
        AudioFX.play('select');
        changeMode(btn.getAttribute('data-title-mode'), true);
      });
    });
    document.querySelectorAll('[data-title-level]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        AudioFX.unlock();
        AudioFX.play('select');
        cpuLevel = Number(btn.getAttribute('data-title-level')) || 1;
        savePrefs();
        syncSettingControls();
        renderPlayerBars();
      });
    });
    document.querySelectorAll('[data-title-theme]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        AudioFX.unlock();
        AudioFX.play('select');
        applyTheme(btn.getAttribute('data-title-theme'));
      });
    });

    function onTitleStart() {
      AudioFX.unlock();
      AudioFX.play('select');
      flipped = (mode === 'cpu-b');
      hideTitleScreen();
      startNewGame();
    }
    function onTitleResume() {
      AudioFX.unlock();
      AudioFX.play('select');
      hideTitleScreen();
      renderAll();
      maybeTriggerCpuMove();
    }
    dom.btnTitleStart.addEventListener('click', onTitleStart);
    dom.btnTitleStartM.addEventListener('click', onTitleStart);
    dom.btnTitleResume.addEventListener('click', onTitleResume);
    dom.btnTitleResumeM.addEventListener('click', onTitleResume);

    dom.btnPromoCancel.addEventListener('click', function () { closePromotionModal(true); });

    // Modal close buttons & backdrop click
    document.querySelectorAll('[data-close]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        closeModal(btn.getAttribute('data-close'));
      });
    });
    document.querySelectorAll('.modal-backdrop').forEach(function (bd) {
      if (bd.id === 'modal-promotion') return;
      bd.addEventListener('click', function (e) {
        if (e.target === bd) bd.classList.add('hidden');
      });
    });

    // Settings sync
    dom.selectMode.addEventListener('change', function () { changeMode(this.value); });
    dom.mSelectMode.addEventListener('change', function () { changeMode(this.value); });
    dom.selectLevel.addEventListener('change', function () { changeLevel(this.value); });
    dom.mSelectLevel.addEventListener('change', function () { changeLevel(this.value); });
    dom.selectTheme.addEventListener('change', function () { applyTheme(this.value); });
    dom.mSelectTheme.addEventListener('change', function () { applyTheme(this.value); });

    dom.btnResetStats.addEventListener('click', resetStats);
    dom.mBtnResetStats.addEventListener('click', resetStats);

    // ResizeObserver for crisp dynamic square sizing
    if (typeof ResizeObserver !== 'undefined') {
      var ro = new ResizeObserver(function () { updateBoardSize(); });
      ro.observe(dom.boardFrameWrap);
    }
    root.addEventListener('resize', updateBoardSize);
    root.addEventListener('orientationchange', function () {
      setTimeout(updateBoardSize, 80);
      setTimeout(updateBoardSize, 260);
    });

    // Keyboard shortcuts (Escape closes modals)
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        ['modal-help', 'modal-info', 'modal-settings'].forEach(closeModal);
        if (pendingPromotion) closePromotionModal(true);
      }
    });
  }

  function init() {
    cacheDom();
    loadStorage();
    dom.appVersionText.textContent = APP_VERSION;
    applyTheme(theme);
    syncSettingControls();
    renderSoundIcon();
    populateHelpPieces();
    bindEvents();
    setupViewportGuards();
    setupFullscreen();
    setupPwaAndCache();
    updateBoardSize();
    renderAll();
    syncTitleControls();

    // Expose tiny safe read/debug handle for verification
    NS.App = {
      version: APP_VERSION,
      getState: function () { return state; },
      startNewGame: startNewGame,
      showTitleScreen: showTitleScreen
    };
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})(window);
