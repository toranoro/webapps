/* ChessDojo - Chess AI Engine (Lv.1 / Lv.2 / Lv.3) & Hint Generator
 * Pure Vanilla JS with Piece-Square Tables, MVV-LVA move ordering,
 * Alpha-Beta pruning, and time guard for smooth mobile performance.
 * License: MIT
 */
(function (root) {
  'use strict';

  var NS = root.ChessDojo = root.ChessDojo || {};

  var PIECE_SCORES = {
    P: 100,
    N: 320,
    B: 330,
    R: 500,
    Q: 900,
    K: 20000
  };

  // Piece-square tables from White's perspective (row 0 = rank 8, row 7 = rank 1)
  var PST = {
    P: [
      [0,  0,  0,  0,  0,  0,  0,  0],
      [50, 50, 50, 50, 50, 50, 50, 50],
      [10, 10, 20, 30, 30, 20, 10, 10],
      [5,  5, 10, 28, 28, 10,  5,  5],
      [0,  0,  0, 24, 24,  0,  0,  0],
      [5, -5,-10,  0,  0,-10, -5,  5],
      [5, 10, 10,-20,-20, 10, 10,  5],
      [0,  0,  0,  0,  0,  0,  0,  0]
    ],
    N: [
      [-50,-40,-30,-30,-30,-30,-40,-50],
      [-40,-20,  0,  0,  0,  0,-20,-40],
      [-30,  0, 10, 15, 15, 10,  0,-30],
      [-30,  5, 15, 20, 20, 15,  5,-30],
      [-30,  0, 15, 20, 20, 15,  0,-30],
      [-30,  5, 10, 15, 15, 10,  5,-30],
      [-40,-20,  0,  5,  5,  0,-20,-40],
      [-50,-40,-30,-30,-30,-30,-40,-50]
    ],
    B: [
      [-20,-10,-10,-10,-10,-10,-10,-20],
      [-10,  0,  0,  0,  0,  0,  0,-10],
      [-10,  0,  5, 10, 10,  5,  0,-10],
      [-10,  5,  5, 10, 10,  5,  5,-10],
      [-10,  0, 10, 10, 10, 10,  0,-10],
      [-10, 10, 10, 10, 10, 10, 10,-10],
      [-10,  5,  0,  0,  0,  0,  5,-10],
      [-20,-10,-10,-10,-10,-10,-10,-20]
    ],
    R: [
      [0,  0,  0,  0,  0,  0,  0,  0],
      [5, 10, 10, 10, 10, 10, 10,  5],
      [-5, 0,  0,  0,  0,  0,  0, -5],
      [-5, 0,  0,  0,  0,  0,  0, -5],
      [-5, 0,  0,  0,  0,  0,  0, -5],
      [-5, 0,  0,  0,  0,  0,  0, -5],
      [-5, 0,  0,  0,  0,  0,  0, -5],
      [0,  0,  0,  5,  5,  0,  0,  0]
    ],
    Q: [
      [-20,-10,-10, -5, -5,-10,-10,-20],
      [-10,  0,  0,  0,  0,  0,  0,-10],
      [-10,  0,  5,  5,  5,  5,  0,-10],
      [-5,   0,  5,  5,  5,  5,  0, -5],
      [0,    0,  5,  5,  5,  5,  0, -5],
      [-10,  5,  5,  5,  5,  5,  0,-10],
      [-10,  0,  5,  0,  0,  0,  0,-10],
      [-20,-10,-10, -5, -5,-10,-10,-20]
    ],
    K: [
      [-30,-40,-40,-50,-50,-40,-40,-30],
      [-30,-40,-40,-50,-50,-40,-40,-30],
      [-30,-40,-40,-50,-50,-40,-40,-30],
      [-30,-40,-40,-50,-50,-40,-40,-30],
      [-20,-30,-30,-40,-40,-30,-30,-20],
      [-10,-20,-20,-20,-20,-20,-20,-10],
      [20,  20,  0,  0,  0,  0, 20, 20],
      [20,  30, 10,  0,  0, 10, 30, 20]
    ],
    K_END: [
      [-50,-40,-30,-20,-20,-30,-40,-50],
      [-30,-20,-10,  0,  0,-10,-20,-30],
      [-30,-10, 20, 30, 30, 20,-10,-30],
      [-30,-10, 30, 40, 40, 30,-10,-30],
      [-30,-10, 30, 40, 40, 30,-10,-30],
      [-30,-10, 20, 30, 30, 20,-10,-30],
      [-30,-30,  0,  0,  0,  0,-30,-30],
      [-50,-30,-30,-30,-30,-30,-30,-50]
    ]
  };

  function evaluate(state) {
    var board = state.board;
    var nonPawnMaterial = 0;
    var r, c, p, t;

    for (r = 0; r < 8; r++) {
      for (c = 0; c < 8; c++) {
        p = board[r][c];
        if (!p) continue;
        t = p.charAt(1);
        if (t !== 'P' && t !== 'K') {
          nonPawnMaterial += PIECE_SCORES[t];
        }
      }
    }
    var isEndgame = nonPawnMaterial <= 2600;
    var score = 0;

    for (r = 0; r < 8; r++) {
      for (c = 0; c < 8; c++) {
        p = board[r][c];
        if (!p) continue;
        var color = p.charAt(0);
        t = p.charAt(1);
        var val = PIECE_SCORES[t] || 0;
        var table = (t === 'K' && isEndgame) ? PST.K_END : PST[t];
        var pstRow = color === 'w' ? r : (7 - r);
        var posBonus = table ? table[pstRow][c] : 0;
        if (color === 'w') {
          score += val + posBonus;
        } else {
          score -= val + posBonus;
        }
      }
    }
    return score;
  }

  function orderMoves(moves) {
    return moves.slice().sort(function (a, b) {
      var sa = 0;
      var sb = 0;
      if (a.captured) {
        sa += 10 * PIECE_SCORES[a.captured.charAt(1)] - PIECE_SCORES[a.piece.charAt(1)];
      }
      if (b.captured) {
        sb += 10 * PIECE_SCORES[b.captured.charAt(1)] - PIECE_SCORES[b.piece.charAt(1)];
      }
      if (a.promotion) sa += PIECE_SCORES[a.promotion] * 2;
      if (b.promotion) sb += PIECE_SCORES[b.promotion] * 2;
      if (a.isCastle) sa += 60;
      if (b.isCastle) sb += 60;
      // Encourage center play on quiet moves
      var ac = Math.abs(a.to.c - 3.5) + Math.abs(a.to.r - 3.5);
      var bc = Math.abs(b.to.c - 3.5) + Math.abs(b.to.r - 3.5);
      sa -= ac * 3;
      sb -= bc * 3;
      return sb - sa;
    });
  }

  function chooseMove(state, level) {
    var Rules = NS.Rules;
    var legal = Rules.getLegalMoves(state, state.turn);
    if (legal.length === 0) return null;
    if (legal.length === 1) return legal[0];

    var lv = Number(level) || 1;
    var maximizing = state.turn === 'w';
    var ordered = orderMoves(legal);

    if (lv === 1) {
      // Lv.1 (はじめて): Shallow eval + generous randomness so beginners enjoy wins
      var scored1 = ordered.map(function (m) {
        var next = Rules.applyMove(state, m, { light: true });
        var oppLegal = Rules.getLegalMoves(next, next.turn);
        var val;
        if (oppLegal.length === 0) {
          val = Rules.isInCheck(next.board, next.turn) ? (maximizing ? 99999 : -99999) : 0;
        } else {
          val = evaluate(next);
        }
        var noise = (Math.random() * 2 - 1) * 170;
        return { move: m, score: (maximizing ? val : -val) + noise };
      });
      scored1.sort(function (a, b) { return b.score - a.score; });
      var poolSize = Math.min(3, scored1.length);
      var pick = Math.floor(Math.random() * poolSize);
      return scored1[pick].move;
    }

    var depth = lv >= 3 ? 3 : 2;
    var jitter = lv >= 3 ? 6 : 20;
    var deadline = Date.now() + (lv >= 3 ? 820 : 500);
    var aborted = false;

    function alphabeta(st, d, alpha, beta, isMax) {
      if (d > 0 && Date.now() > deadline) {
        aborted = true;
        return evaluate(st);
      }
      var moves = Rules.getLegalMoves(st, st.turn);
      if (moves.length === 0) {
        if (Rules.isInCheck(st.board, st.turn)) {
          return isMax ? (-90000 - d * 100) : (90000 + d * 100);
        }
        return 0;
      }
      if (d === 0) {
        return evaluate(st);
      }
      var sorted = orderMoves(moves);
      var i, child, val;
      if (isMax) {
        var best = -Infinity;
        for (i = 0; i < sorted.length; i++) {
          child = Rules.applyMove(st, sorted[i], { light: true });
          val = alphabeta(child, d - 1, alpha, beta, false);
          if (val > best) best = val;
          if (best > alpha) alpha = best;
          if (beta <= alpha || aborted) break;
        }
        return best;
      } else {
        var minBest = Infinity;
        for (i = 0; i < sorted.length; i++) {
          child = Rules.applyMove(st, sorted[i], { light: true });
          val = alphabeta(child, d - 1, alpha, beta, true);
          if (val < minBest) minBest = val;
          if (minBest < beta) beta = minBest;
          if (beta <= alpha || aborted) break;
        }
        return minBest;
      }
    }

    // Always complete a safe depth-2 pass first as fallback if depth-3 times out
    var bestMove = ordered[0];
    var bestScore = -Infinity;
    var alphaRoot = -Infinity;
    var betaRoot = Infinity;

    for (var i = 0; i < ordered.length; i++) {
      var m = ordered[i];
      var next = Rules.applyMove(state, m, { light: true });
      var raw;
      if (depth > 1) {
        raw = alphabeta(next, depth - 1, alphaRoot, betaRoot, !maximizing);
      } else {
        raw = evaluate(next);
      }
      var adjusted = (maximizing ? raw : -raw) + (Math.random() * 2 - 1) * jitter;
      if (adjusted > bestScore) {
        bestScore = adjusted;
        bestMove = m;
      }
      if (aborted) break;
    }

    return bestMove;
  }

  function chooseMoveAsync(state, level, delayMs, onDone) {
    var cancelled = false;
    var timer = setTimeout(function () {
      if (cancelled) return;
      var move = null;
      try {
        move = chooseMove(state, level);
      } catch (e) {
        var fallback = NS.Rules.getLegalMoves(state, state.turn);
        move = fallback.length ? fallback[0] : null;
      }
      if (!cancelled && typeof onDone === 'function') {
        onDone(move);
      }
    }, Math.max(20, delayMs || 280));

    return {
      cancel: function () {
        cancelled = true;
        clearTimeout(timer);
      }
    };
  }

  function describeHintReason(state, move) {
    var Rules = NS.Rules;
    if (!move) return '';
    var next = Rules.applyMove(state, move, { light: true });
    var oppLegal = Rules.getLegalMoves(next, next.turn);
    var oppCheck = Rules.isInCheck(next.board, next.turn);
    var destAlg = Rules.squareToAlg(move.to.r, move.to.c);
    var pName = Rules.PIECE_JA[move.piece.charAt(1)];

    if (oppLegal.length === 0 && oppCheck) {
      return pName + 'を ' + destAlg + ' へ動かすとチェックメイトです！';
    }
    if (move.promotion) {
      return 'ポーンを ' + destAlg + ' で' + Rules.PIECE_JA[move.promotion] + 'に昇格させましょう！';
    }
    if (move.isCastle === 'K') {
      return 'キングサイドへキャスリングしてキングを守りましょう。';
    }
    if (move.isCastle === 'Q') {
      return 'クイーンサイドへキャスリングして安全を確保しましょう。';
    }
    if (move.isEnPassant) {
      return 'アンパッサンで相手のポーンを取りましょう！';
    }
    if (oppCheck) {
      return pName + 'を ' + destAlg + ' へ動かすとチェックになります！';
    }
    if (move.captured) {
      var capName = Rules.PIECE_JA[move.captured.charAt(1)];
      return pName + 'で ' + destAlg + ' の' + capName + 'を取るのが有利です。';
    }
    if (move.to.r >= 2 && move.to.r <= 5 && move.to.c >= 2 && move.to.c <= 5) {
      return pName + 'を ' + destAlg + ' に出して中央を制圧しましょう。';
    }
    return pName + 'を ' + destAlg + ' へ動かす手がおすすめです。';
  }

  function getHint(state) {
    var Rules = NS.Rules;
    var legal = Rules.getLegalMoves(state, state.turn);
    if (!legal.length) return null;
    var ordered = orderMoves(legal);
    var maximizing = state.turn === 'w';
    var deadline = Date.now() + 450;

    function ab(st, d, alpha, beta, isMax) {
      if (d > 0 && Date.now() > deadline) return evaluate(st);
      var moves = Rules.getLegalMoves(st, st.turn);
      if (moves.length === 0) {
        if (Rules.isInCheck(st.board, st.turn)) {
          return isMax ? (-90000 - d * 100) : (90000 + d * 100);
        }
        return 0;
      }
      if (d === 0) return evaluate(st);
      var sorted = orderMoves(moves);
      var i, val;
      if (isMax) {
        var b = -Infinity;
        for (i = 0; i < sorted.length; i++) {
          val = ab(Rules.applyMove(st, sorted[i], { light: true }), d - 1, alpha, beta, false);
          if (val > b) b = val;
          if (b > alpha) alpha = b;
          if (beta <= alpha) break;
        }
        return b;
      } else {
        var mb = Infinity;
        for (i = 0; i < sorted.length; i++) {
          val = ab(Rules.applyMove(st, sorted[i], { light: true }), d - 1, alpha, beta, true);
          if (val < mb) mb = val;
          if (mb < beta) beta = mb;
          if (beta <= alpha) break;
        }
        return mb;
      }
    }

    var bestMove = ordered[0];
    var bestScore = -Infinity;
    for (var i = 0; i < ordered.length; i++) {
      var m = ordered[i];
      var next = Rules.applyMove(state, m, { light: true });
      var score = ab(next, 1, -Infinity, Infinity, !maximizing);
      var adj = maximizing ? score : -score;
      if (adj > bestScore) {
        bestScore = adj;
        bestMove = m;
      }
    }

    return {
      move: bestMove,
      reasonJa: describeHintReason(state, bestMove)
    };
  }

  NS.AI = {
    PIECE_SCORES: PIECE_SCORES,
    evaluate: evaluate,
    chooseMove: chooseMove,
    chooseMoveAsync: chooseMoveAsync,
    getHint: getHint
  };
})(window);
