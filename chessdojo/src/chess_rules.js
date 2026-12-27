/* ChessDojo - Complete Chess Rules Engine
 * Supports: all piece moves, check/checkmate/stalemate, castling, en passant,
 * pawn promotion, illegal self-check filtering (incl. horizontal EP pins),
 * insufficient material, 50-move rule, threefold repetition, SAN notation,
 * and friendly Japanese beginner coach messages.
 * License: MIT
 */
(function (root) {
  'use strict';

  var NS = root.ChessDojo = root.ChessDojo || {};

  var FILES = 'abcdefgh';
  var PIECE_VALUE = { P: 1, N: 3, B: 3, R: 5, Q: 9, K: 0 };
  var PIECE_JA = { P: 'ポーン', N: 'ナイト', B: 'ビショップ', R: 'ルーク', Q: 'クイーン', K: 'キング' };

  var KNIGHT_DIRS = [
    [-2, -1], [-2, 1], [-1, -2], [-1, 2],
    [1, -2], [1, 2], [2, -1], [2, 1]
  ];
  var BISHOP_DIRS = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
  var ROOK_DIRS = [[-1, 0], [1, 0], [0, -1], [0, 1]];
  var QUEEN_DIRS = BISHOP_DIRS.concat(ROOK_DIRS);
  var KING_DIRS = QUEEN_DIRS;

  function inBounds(r, c) {
    return r >= 0 && r < 8 && c >= 0 && c < 8;
  }

  function opponent(color) {
    return color === 'w' ? 'b' : 'w';
  }

  function pieceColor(code) {
    return code ? code.charAt(0) : null;
  }

  function pieceType(code) {
    return code ? code.charAt(1) : null;
  }

  function squareToAlg(r, c) {
    return FILES.charAt(c) + String(8 - r);
  }

  function algToSquare(alg) {
    if (!alg || alg.length < 2) return null;
    var c = FILES.indexOf(alg.charAt(0));
    var r = 8 - parseInt(alg.charAt(1), 10);
    if (!inBounds(r, c)) return null;
    return { r: r, c: c };
  }

  function cloneBoard(board) {
    var nb = new Array(8);
    for (var r = 0; r < 8; r++) {
      nb[r] = board[r].slice();
    }
    return nb;
  }

  function getPositionKey(state) {
    var parts = [];
    for (var r = 0; r < 8; r++) {
      var empty = 0;
      var rowStr = '';
      for (var c = 0; c < 8; c++) {
        var p = state.board[r][c];
        if (!p) {
          empty++;
        } else {
          if (empty) {
            rowStr += empty;
            empty = 0;
          }
          rowStr += p;
        }
      }
      if (empty) rowStr += empty;
      parts.push(rowStr);
    }
    var cr = (state.castling.wK ? 'K' : '') +
      (state.castling.wQ ? 'Q' : '') +
      (state.castling.bK ? 'k' : '') +
      (state.castling.bQ ? 'q' : '');
    var ep = state.enPassant ? squareToAlg(state.enPassant.r, state.enPassant.c) : '-';
    return parts.join('/') + ' ' + state.turn + ' ' + (cr || '-') + ' ' + ep;
  }

  function createInitialState() {
    var board = [
      ['bR', 'bN', 'bB', 'bQ', 'bK', 'bB', 'bN', 'bR'],
      ['bP', 'bP', 'bP', 'bP', 'bP', 'bP', 'bP', 'bP'],
      [null, null, null, null, null, null, null, null],
      [null, null, null, null, null, null, null, null],
      [null, null, null, null, null, null, null, null],
      [null, null, null, null, null, null, null, null],
      ['wP', 'wP', 'wP', 'wP', 'wP', 'wP', 'wP', 'wP'],
      ['wR', 'wN', 'wB', 'wQ', 'wK', 'wB', 'wN', 'wR']
    ];
    var state = {
      board: board,
      turn: 'w',
      castling: { wK: true, wQ: true, bK: true, bQ: true },
      enPassant: null,
      halfmoveClock: 0,
      fullmoveNumber: 1,
      lastMove: null,
      captured: { w: [], b: [] }, // captured[color] = enemy pieces captured BY color
      positionCounts: {},
      moveHistory: [],
      status: 'playing'
    };
    var key = getPositionKey(state);
    state.positionCounts[key] = 1;
    return state;
  }

  function cloneState(state, light) {
    var copy = {
      board: cloneBoard(state.board),
      turn: state.turn,
      castling: {
        wK: state.castling.wK,
        wQ: state.castling.wQ,
        bK: state.castling.bK,
        bQ: state.castling.bQ
      },
      enPassant: state.enPassant ? { r: state.enPassant.r, c: state.enPassant.c } : null,
      halfmoveClock: state.halfmoveClock,
      fullmoveNumber: state.fullmoveNumber,
      lastMove: state.lastMove ? {
        from: { r: state.lastMove.from.r, c: state.lastMove.from.c },
        to: { r: state.lastMove.to.r, c: state.lastMove.to.c },
        piece: state.lastMove.piece,
        captured: state.lastMove.captured,
        promotion: state.lastMove.promotion,
        isCastle: state.lastMove.isCastle,
        isEnPassant: state.lastMove.isEnPassant,
        san: state.lastMove.san
      } : null,
      status: state.status
    };
    if (!light) {
      copy.captured = {
        w: state.captured.w.slice(),
        b: state.captured.b.slice()
      };
      copy.positionCounts = Object.assign({}, state.positionCounts);
      copy.moveHistory = state.moveHistory.slice();
    } else {
      copy.captured = { w: [], b: [] };
      copy.positionCounts = {};
      copy.moveHistory = [];
    }
    return copy;
  }

  function findKing(board, color) {
    var target = color + 'K';
    for (var r = 0; r < 8; r++) {
      for (var c = 0; c < 8; c++) {
        if (board[r][c] === target) return { r: r, c: c };
      }
    }
    return null;
  }

  function isSquareAttacked(board, r, c, byColor) {
    var i, dr, dc, nr, nc, p;

    // Pawns: a pawn of byColor attacks toward its forward direction.
    var pawnSrcRow = byColor === 'w' ? r + 1 : r - 1;
    if (pawnSrcRow >= 0 && pawnSrcRow < 8) {
      var ep = byColor + 'P';
      if (c > 0 && board[pawnSrcRow][c - 1] === ep) return true;
      if (c < 7 && board[pawnSrcRow][c + 1] === ep) return true;
    }

    // Knights
    var en = byColor + 'N';
    for (i = 0; i < KNIGHT_DIRS.length; i++) {
      nr = r + KNIGHT_DIRS[i][0];
      nc = c + KNIGHT_DIRS[i][1];
      if (inBounds(nr, nc) && board[nr][nc] === en) return true;
    }

    // King
    var ek = byColor + 'K';
    for (i = 0; i < KING_DIRS.length; i++) {
      nr = r + KING_DIRS[i][0];
      nc = c + KING_DIRS[i][1];
      if (inBounds(nr, nc) && board[nr][nc] === ek) return true;
    }

    // Diagonals (Bishop / Queen)
    var eb = byColor + 'B';
    var eq = byColor + 'Q';
    for (i = 0; i < BISHOP_DIRS.length; i++) {
      dr = BISHOP_DIRS[i][0];
      dc = BISHOP_DIRS[i][1];
      nr = r + dr;
      nc = c + dc;
      while (inBounds(nr, nc)) {
        p = board[nr][nc];
        if (p) {
          if (p === eb || p === eq) return true;
          break;
        }
        nr += dr;
        nc += dc;
      }
    }

    // Orthogonals (Rook / Queen)
    var er = byColor + 'R';
    for (i = 0; i < ROOK_DIRS.length; i++) {
      dr = ROOK_DIRS[i][0];
      dc = ROOK_DIRS[i][1];
      nr = r + dr;
      nc = c + dc;
      while (inBounds(nr, nc)) {
        p = board[nr][nc];
        if (p) {
          if (p === er || p === eq) return true;
          break;
        }
        nr += dr;
        nc += dc;
      }
    }

    return false;
  }

  function isInCheck(board, color) {
    var k = findKing(board, color);
    if (!k) return false;
    return isSquareAttacked(board, k.r, k.c, opponent(color));
  }

  function generatePseudoLegalMoves(state, color) {
    var turn = color || state.turn;
    var opp = opponent(turn);
    var board = state.board;
    var moves = [];

    for (var r = 0; r < 8; r++) {
      for (var c = 0; c < 8; c++) {
        var piece = board[r][c];
        if (!piece || pieceColor(piece) !== turn) continue;
        var type = pieceType(piece);

        if (type === 'P') {
          var dir = turn === 'w' ? -1 : 1;
          var startRow = turn === 'w' ? 6 : 1;
          var promoRow = turn === 'w' ? 0 : 7;
          var r1 = r + dir;

          if (inBounds(r1, c) && !board[r1][c]) {
            if (r1 === promoRow) {
              var promos = ['Q', 'R', 'B', 'N'];
              for (var pi = 0; pi < promos.length; pi++) {
                moves.push({
                  from: { r: r, c: c },
                  to: { r: r1, c: c },
                  piece: piece,
                  captured: null,
                  promotion: promos[pi]
                });
              }
            } else {
              moves.push({
                from: { r: r, c: c },
                to: { r: r1, c: c },
                piece: piece,
                captured: null
              });
              var r2 = r + dir * 2;
              if (r === startRow && !board[r2][c]) {
                moves.push({
                  from: { r: r, c: c },
                  to: { r: r2, c: c },
                  piece: piece,
                  captured: null,
                  isDoublePawn: true
                });
              }
            }
          }

          // Captures + En Passant
          var capCols = [c - 1, c + 1];
          for (var ci = 0; ci < 2; ci++) {
            var nc = capCols[ci];
            if (!inBounds(r1, nc)) continue;
            var target = board[r1][nc];
            if (target && pieceColor(target) === opp) {
              if (r1 === promoRow) {
                var cPromos = ['Q', 'R', 'B', 'N'];
                for (var cpi = 0; cpi < cPromos.length; cpi++) {
                  moves.push({
                    from: { r: r, c: c },
                    to: { r: r1, c: nc },
                    piece: piece,
                    captured: target,
                    promotion: cPromos[cpi]
                  });
                }
              } else {
                moves.push({
                  from: { r: r, c: c },
                  to: { r: r1, c: nc },
                  piece: piece,
                  captured: target
                });
              }
            } else if (state.enPassant && state.enPassant.r === r1 && state.enPassant.c === nc) {
              var epPawn = board[r][nc];
              if (epPawn === opp + 'P') {
                moves.push({
                  from: { r: r, c: c },
                  to: { r: r1, c: nc },
                  piece: piece,
                  captured: epPawn,
                  isEnPassant: true
                });
              }
            }
          }
        } else if (type === 'N') {
          for (var ni = 0; ni < KNIGHT_DIRS.length; ni++) {
            var nr = r + KNIGHT_DIRS[ni][0];
            var ncn = c + KNIGHT_DIRS[ni][1];
            if (!inBounds(nr, ncn)) continue;
            var nt = board[nr][ncn];
            if (!nt || pieceColor(nt) === opp) {
              moves.push({
                from: { r: r, c: c },
                to: { r: nr, c: ncn },
                piece: piece,
                captured: nt || null
              });
            }
          }
        } else if (type === 'B' || type === 'R' || type === 'Q') {
          var dirs = type === 'B' ? BISHOP_DIRS : (type === 'R' ? ROOK_DIRS : QUEEN_DIRS);
          for (var di = 0; di < dirs.length; di++) {
            var dr = dirs[di][0];
            var dc = dirs[di][1];
            var sr = r + dr;
            var sc = c + dc;
            while (inBounds(sr, sc)) {
              var st = board[sr][sc];
              if (!st) {
                moves.push({
                  from: { r: r, c: c },
                  to: { r: sr, c: sc },
                  piece: piece,
                  captured: null
                });
              } else {
                if (pieceColor(st) === opp) {
                  moves.push({
                    from: { r: r, c: c },
                    to: { r: sr, c: sc },
                    piece: piece,
                    captured: st
                  });
                }
                break;
              }
              sr += dr;
              sc += dc;
            }
          }
        } else if (type === 'K') {
          for (var ki = 0; ki < KING_DIRS.length; ki++) {
            var kr = r + KING_DIRS[ki][0];
            var kc = c + KING_DIRS[ki][1];
            if (!inBounds(kr, kc)) continue;
            var kt = board[kr][kc];
            if (!kt || pieceColor(kt) === opp) {
              moves.push({
                from: { r: r, c: c },
                to: { r: kr, c: kc },
                piece: piece,
                captured: kt || null
              });
            }
          }

          // Castling
          var homeRow = turn === 'w' ? 7 : 0;
          if (r === homeRow && c === 4 && !isSquareAttacked(board, homeRow, 4, opp)) {
            var kRight = turn === 'w' ? state.castling.wK : state.castling.bK;
            var qRight = turn === 'w' ? state.castling.wQ : state.castling.bQ;
            var myRook = turn + 'R';

            if (kRight && board[homeRow][7] === myRook &&
              !board[homeRow][5] && !board[homeRow][6] &&
              !isSquareAttacked(board, homeRow, 5, opp) &&
              !isSquareAttacked(board, homeRow, 6, opp)) {
              moves.push({
                from: { r: homeRow, c: 4 },
                to: { r: homeRow, c: 6 },
                piece: piece,
                captured: null,
                isCastle: 'K'
              });
            }

            if (qRight && board[homeRow][0] === myRook &&
              !board[homeRow][1] && !board[homeRow][2] && !board[homeRow][3] &&
              !isSquareAttacked(board, homeRow, 3, opp) &&
              !isSquareAttacked(board, homeRow, 2, opp)) {
              moves.push({
                from: { r: homeRow, c: 4 },
                to: { r: homeRow, c: 2 },
                piece: piece,
                captured: null,
                isCastle: 'Q'
              });
            }
          }
        }
      }
    }

    return moves;
  }

  function applyMoveToBoardInPlace(board, move) {
    var fr = move.from.r, fc = move.from.c;
    var tr = move.to.r, tc = move.to.c;
    var p = board[fr][fc];
    var color = pieceColor(p);
    var placed = move.promotion ? (color + move.promotion) : p;
    board[fr][fc] = null;
    board[tr][tc] = placed;
    if (move.isEnPassant) {
      board[fr][tc] = null;
    }
    if (move.isCastle === 'K') {
      board[fr][5] = board[fr][7];
      board[fr][7] = null;
    } else if (move.isCastle === 'Q') {
      board[fr][3] = board[fr][0];
      board[fr][0] = null;
    }
  }

  function isMoveLegal(state, move, color) {
    var b = cloneBoard(state.board);
    applyMoveToBoardInPlace(b, move);
    return !isInCheck(b, color);
  }

  function getLegalMoves(state, color) {
    var turn = color || state.turn;
    var pseudo = generatePseudoLegalMoves(state, turn);
    var legal = [];
    for (var i = 0; i < pseudo.length; i++) {
      if (isMoveLegal(state, pseudo[i], turn)) {
        legal.push(pseudo[i]);
      }
    }
    return legal;
  }

  function getLegalMovesFrom(state, r, c) {
    var piece = state.board[r][c];
    if (!piece || pieceColor(piece) !== state.turn) return [];
    var all = getLegalMoves(state, state.turn);
    var res = [];
    for (var i = 0; i < all.length; i++) {
      if (all[i].from.r === r && all[i].from.c === c) {
        res.push(all[i]);
      }
    }
    return res;
  }

  function isInsufficientMaterial(board) {
    var minors = [];
    var bishopsColors = [];
    for (var r = 0; r < 8; r++) {
      for (var c = 0; c < 8; c++) {
        var p = board[r][c];
        if (!p) continue;
        var t = pieceType(p);
        if (t === 'P' || t === 'R' || t === 'Q') return false;
        if (t === 'N' || t === 'B') {
          minors.push(p);
          if (t === 'B') bishopsColors.push((r + c) % 2);
        }
      }
    }
    if (minors.length <= 1) return true;
    if (minors.length === 2 && minors[0].charAt(1) === 'B' && minors[1].charAt(1) === 'B') {
      return bishopsColors[0] === bishopsColors[1];
    }
    return false;
  }

  function computeSan(prevState, nextState, move, preLegalMoves, statusAfter) {
    if (move.isCastle === 'K') {
      return 'O-O' + (statusAfter === 'checkmate' ? '#' : (statusAfter === 'check' ? '+' : ''));
    }
    if (move.isCastle === 'Q') {
      return 'O-O-O' + (statusAfter === 'checkmate' ? '#' : (statusAfter === 'check' ? '+' : ''));
    }
    var type = pieceType(move.piece);
    var isCapture = !!move.captured || !!move.isEnPassant;
    var dest = squareToAlg(move.to.r, move.to.c);
    var san = '';

    if (type === 'P') {
      if (isCapture) {
        san += FILES.charAt(move.from.c) + 'x';
      }
      san += dest;
      if (move.promotion) {
        san += '=' + move.promotion;
      }
    } else {
      san += type;
      // Disambiguation
      var ambiguous = [];
      if (preLegalMoves) {
        for (var i = 0; i < preLegalMoves.length; i++) {
          var om = preLegalMoves[i];
          if (om.piece === move.piece &&
            om.to.r === move.to.r && om.to.c === move.to.c &&
            (om.from.r !== move.from.r || om.from.c !== move.from.c)) {
            ambiguous.push(om);
          }
        }
      }
      if (ambiguous.length > 0) {
        var sameFile = false;
        var sameRank = false;
        for (var j = 0; j < ambiguous.length; j++) {
          if (ambiguous[j].from.c === move.from.c) sameFile = true;
          if (ambiguous[j].from.r === move.from.r) sameRank = true;
        }
        if (!sameFile) {
          san += FILES.charAt(move.from.c);
        } else if (!sameRank) {
          san += String(8 - move.from.r);
        } else {
          san += squareToAlg(move.from.r, move.from.c);
        }
      }
      if (isCapture) san += 'x';
      san += dest;
    }

    if (statusAfter === 'checkmate') san += '#';
    else if (statusAfter === 'check') san += '+';
    return san;
  }

  function applyMove(state, move, options) {
    var light = options && options.light;
    var preLegal = (!light && options && options.preLegalMoves) ? options.preLegalMoves : null;
    if (!light && !preLegal) {
      preLegal = getLegalMoves(state, state.turn);
    }

    var next = cloneState(state, light);
    var fr = move.from.r, fc = move.from.c;
    var tr = move.to.r, tc = move.to.c;
    var movingPiece = next.board[fr][fc];
    var color = pieceColor(movingPiece);
    var opp = opponent(color);
    var type = pieceType(movingPiece);
    var capturedPiece = move.isEnPassant ? next.board[fr][tc] : next.board[tr][tc];

    applyMoveToBoardInPlace(next.board, move);

    // Update castling rights on King move, Rook move, OR Rook capture on corner square
    if (movingPiece === 'wK') {
      next.castling.wK = false;
      next.castling.wQ = false;
    } else if (movingPiece === 'bK') {
      next.castling.bK = false;
      next.castling.bQ = false;
    }
    if (fr === 7 && fc === 0) next.castling.wQ = false;
    if (fr === 7 && fc === 7) next.castling.wK = false;
    if (fr === 0 && fc === 0) next.castling.bQ = false;
    if (fr === 0 && fc === 7) next.castling.bK = false;

    if (tr === 7 && tc === 0) next.castling.wQ = false;
    if (tr === 7 && tc === 7) next.castling.wK = false;
    if (tr === 0 && tc === 0) next.castling.bQ = false;
    if (tr === 0 && tc === 7) next.castling.bK = false;

    // En passant target square
    if (type === 'P' && Math.abs(tr - fr) === 2) {
      next.enPassant = { r: (fr + tr) / 2, c: fc };
    } else {
      next.enPassant = null;
    }

    // Halfmove / fullmove counters
    if (type === 'P' || capturedPiece) {
      next.halfmoveClock = 0;
    } else {
      next.halfmoveClock += 1;
    }
    if (color === 'b') {
      next.fullmoveNumber += 1;
    }

    next.turn = opp;

    if (!light) {
      if (capturedPiece) {
        next.captured[color].push(capturedPiece);
      }

      var posKey = getPositionKey(next);
      next.positionCounts[posKey] = (next.positionCounts[posKey] || 0) + 1;

      var oppLegal = getLegalMoves(next, opp);
      var oppCheck = isInCheck(next.board, opp);
      var status = 'playing';

      if (oppLegal.length === 0) {
        status = oppCheck ? 'checkmate' : 'stalemate';
      } else if (oppCheck) {
        status = 'check';
      } else if (isInsufficientMaterial(next.board)) {
        status = 'draw_insufficient';
      } else if (next.halfmoveClock >= 100) {
        status = 'draw_50';
      } else if (next.positionCounts[posKey] >= 3) {
        status = 'draw_repetition';
      }

      next.status = status;

      var san = computeSan(state, next, {
        from: move.from,
        to: move.to,
        piece: movingPiece,
        captured: capturedPiece,
        promotion: move.promotion,
        isCastle: move.isCastle,
        isEnPassant: move.isEnPassant
      }, preLegal, status);

      next.lastMove = {
        from: { r: fr, c: fc },
        to: { r: tr, c: tc },
        piece: movingPiece,
        captured: capturedPiece || null,
        promotion: move.promotion || null,
        isCastle: move.isCastle || null,
        isEnPassant: !!move.isEnPassant,
        san: san
      };

      next.moveHistory.push({
        color: color,
        san: san,
        from: squareToAlg(fr, fc),
        to: squareToAlg(tr, tc),
        piece: movingPiece,
        captured: capturedPiece || null,
        promotion: move.promotion || null,
        isCastle: move.isCastle || null,
        isEnPassant: !!move.isEnPassant,
        fullmoveNumber: state.fullmoveNumber
      });
    } else {
      next.lastMove = {
        from: { r: fr, c: fc },
        to: { r: tr, c: tc },
        piece: movingPiece,
        captured: capturedPiece || null,
        promotion: move.promotion || null,
        isCastle: move.isCastle || null,
        isEnPassant: !!move.isEnPassant
      };
    }

    return next;
  }

  function isGameOver(status) {
    return status === 'checkmate' ||
      status === 'stalemate' ||
      status === 'draw_insufficient' ||
      status === 'draw_50' ||
      status === 'draw_repetition';
  }

  function getStatusLabelJa(state) {
    var turnJa = state.turn === 'w' ? '白' : '黒';
    switch (state.status) {
      case 'checkmate':
        return (state.turn === 'w' ? '黒' : '白') + 'のチェックメイト！';
      case 'stalemate':
        return 'ステイルメイト（引き分け）';
      case 'draw_insufficient':
        return '駒不足による引き分け';
      case 'draw_50':
        return '50手ルールによる引き分け';
      case 'draw_repetition':
        return '千日手（同形3回）による引き分け';
      case 'check':
        return turnJa + 'の番（チェック中！）';
      default:
        return turnJa + 'の番';
    }
  }

  function getCoachAdvice(state, playerColor) {
    var turn = state.turn;
    var opp = opponent(turn);
    var status = state.status;

    if (status === 'checkmate') {
      var winner = opp;
      if (!playerColor || playerColor === 'both') {
        return 'チェックメイト！' + (winner === 'w' ? '白' : '黒') + 'の勝利です。お疲れさまでした！';
      }
      return winner === playerColor
        ? 'チェックメイト！お見事、あなたの勝利です！'
        : 'チェックメイトされました。「待った」で振り返ることもできます。';
    }
    if (status === 'stalemate') {
      return 'ステイルメイトです！動ける手がなくなり引き分けになりました。';
    }
    if (status === 'draw_insufficient') {
      return 'お互いの駒が足りず、チェックメイトできないため引き分けです。';
    }
    if (status === 'draw_50') {
      return '50手ルールにより引き分けになりました。';
    }
    if (status === 'draw_repetition') {
      return '同じ盤面が3回現れたため、引き分け（千日手）です。';
    }

    if (playerColor && playerColor !== 'both' && turn !== playerColor) {
      return 'CPUが次の一手を考えています… 少しお待ちください。';
    }

    var legal = getLegalMoves(state, turn);
    if (status === 'check') {
      return 'チェックされています！キングを逃がす・間に駒を入れる・攻撃駒を取る、のどれかで守りましょう。';
    }

    var hasCastle = false;
    var hasEp = false;
    var hasPromo = false;
    var bestCapture = null;
    for (var i = 0; i < legal.length; i++) {
      var m = legal[i];
      if (m.isCastle) hasCastle = true;
      if (m.isEnPassant) hasEp = true;
      if (m.promotion) hasPromo = true;
      if (m.captured) {
        var cv = PIECE_VALUE[pieceType(m.captured)] || 0;
        var mv = PIECE_VALUE[pieceType(m.piece)] || 0;
        var isDefended = isSquareAttacked(state.board, m.to.r, m.to.c, opp);
        var gain = isDefended ? (cv - mv) : cv;
        if (!bestCapture || gain > bestCapture.gain) {
          bestCapture = { move: m, gain: gain, defended: isDefended, capType: pieceType(m.captured) };
        }
      }
    }

    if (hasPromo) {
      return '昇格（プロモーション）のチャンス！ポーンが奥の段に届けばクイーンなどに変身できます。';
    }
    if (bestCapture && bestCapture.gain >= 1) {
      var capName = PIECE_JA[bestCapture.capType];
      if (!bestCapture.defended) {
        return squareToAlg(bestCapture.move.to.r, bestCapture.move.to.c) + ' の' + capName + 'は守られていません。タダで取れそうです！';
      }
      return '得な駒交換ができそうです（' + capName + 'を狙えます）。';
    }
    if (hasEp) {
      return '特殊ルール「アンパッサン」のチャンス！相手の2マス進んだポーンを斜めに取れます。';
    }
    if (hasCastle) {
      return 'キャスリングのチャンスです！キングを安全な端に隠しつつルークを活用できます。';
    }

    // Warn about hanging valuable pieces
    var hanging = null;
    for (var r = 0; r < 8; r++) {
      for (var c = 0; c < 8; c++) {
        var p = state.board[r][c];
        if (!p || pieceColor(p) !== turn) continue;
        var pt = pieceType(p);
        if (pt === 'P' || pt === 'K') continue;
        if (isSquareAttacked(state.board, r, c, opp)) {
          var defended = isSquareAttacked(state.board, r, c, turn);
          var val = PIECE_VALUE[pt];
          if (!defended && (!hanging || val > hanging.val)) {
            hanging = { r: r, c: c, type: pt, val: val };
          }
        }
      }
    }
    if (hanging) {
      return '注意！' + squareToAlg(hanging.r, hanging.c) + ' の' + PIECE_JA[hanging.type] + 'が狙われていて無防備です。逃がすか守りましょう。';
    }

    if (state.fullmoveNumber <= 3) {
      return '序盤の基本は「中央のポーンを前に」「ナイト・ビショップを早めに展開」です。';
    }
    if (state.fullmoveNumber <= 8) {
      return '中央（d4/e4/d5/e5）を意識しつつ、キャスリングでキングを守りましょう。';
    }
    if (state.fullmoveNumber <= 15) {
      return '迷ったときは「ヒント」ボタンでおすすめの1手を見てみましょう。';
    }
    return '相手のキングや守られていない駒を探してみましょう。落ち着いて一手ずつ！';
  }

  NS.Rules = {
    FILES: FILES,
    PIECE_VALUE: PIECE_VALUE,
    PIECE_JA: PIECE_JA,
    inBounds: inBounds,
    opponent: opponent,
    pieceColor: pieceColor,
    pieceType: pieceType,
    squareToAlg: squareToAlg,
    algToSquare: algToSquare,
    createInitialState: createInitialState,
    cloneState: cloneState,
    getPositionKey: getPositionKey,
    findKing: findKing,
    isSquareAttacked: isSquareAttacked,
    isInCheck: isInCheck,
    generatePseudoLegalMoves: generatePseudoLegalMoves,
    getLegalMoves: getLegalMoves,
    getLegalMovesFrom: getLegalMovesFrom,
    applyMove: applyMove,
    isInsufficientMaterial: isInsufficientMaterial,
    isGameOver: isGameOver,
    getStatusLabelJa: getStatusLabelJa,
    getCoachAdvice: getCoachAdvice
  };
})(window);
