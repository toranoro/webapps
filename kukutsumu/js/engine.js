(function (global) {
  'use strict';

  var COLS = 6;
  var ROWS = 6;
  var TOTAL_TIME = 60.0;
  var FEVER_GOAL_TAP = 6;      // Clears needed in tap (ツンツン) mode
  var FEVER_GOAL_TRACE = 5;    // Clears needed in trace (なぞり) mode
  var FEVER_DURATION = 10.0;   // Seconds
  var FEVER_TIME_BONUS = 5.0;  // +5s added when fever starts
  var ANSWER_RATIO = 0.35;     // Target 30–40% answer balls
  var COMBO_WINDOW = 6.5;      // Seconds before combo resets
  var HINT_IDLE_TIME = 6.0;    // Subtle auto hint if idle
  var BEST_STORAGE_KEY = 'kukutsumu_best_score';
  var BEST_TRACE_STORAGE_KEY = 'kukutsumu_best_score_trace';
  var MODE_STORAGE_KEY = 'kukutsumu_play_mode';

  // Valid pairs (2..9) excluding 2x2=4
  var VALID_PAIRS = [];
  var ALL_PRODUCTS = [];
  (function buildTables() {
    var seen = {};
    for (var a = 2; a <= 9; a++) {
      for (var b = a; b <= 9; b++) {
        var p = a * b;
        if (p < 6) continue;
        VALID_PAIRS.push([a, b, p]);
        if (!seen[p]) {
          seen[p] = true;
          ALL_PRODUCTS.push(p);
        }
      }
    }
  })();

  function getDivisors2to9(n) {
    var res = [];
    for (var d = 2; d <= 9; d++) {
      if (n % d === 0) {
        var q = n / d;
        if (q >= 2 && q <= 9) {
          res.push(d);
        }
      }
    }
    return res;
  }

  /**
   * Order-independent multiplication evaluation for 3 numbers.
   * Returns { valid, a, b, product, isHard, text }
   */
  function evaluateTriple(v1, v2, v3) {
    var pairs = [
      [v1, v2, v3],
      [v1, v3, v2],
      [v2, v3, v1]
    ];
    for (var i = 0; i < pairs.length; i++) {
      var x = pairs[i][0];
      var y = pairs[i][1];
      var z = pairs[i][2];
      if (x * y === z) {
        var lo = Math.min(x, y);
        var hi = Math.max(x, y);
        var isHard = (lo >= 6 && hi >= 6);
        return {
          valid: true,
          a: lo,
          b: hi,
          product: z,
          isHard: isHard,
          text: lo + ' × ' + hi + ' = ' + z
        };
      }
    }
    return { valid: false, a: 0, b: 0, product: 0, isHard: false, text: '' };
  }

  function getNeighbors(r, c) {
    var deltas = (r % 2 === 0)
      ? [[-1, -1], [-1, 0], [0, -1], [0, 1], [1, -1], [1, 0]]
      : [[-1, 0], [-1, 1], [0, -1], [0, 1], [1, 0], [1, 1]];
    var out = [];
    for (var i = 0; i < deltas.length; i++) {
      var nr = r + deltas[i][0];
      var nc = c + deltas[i][1];
      if (nr >= 0 && nr < ROWS && nc >= 0 && nc < COLS) {
        out.push({ r: nr, c: nc });
      }
    }
    return out;
  }

  function areNeighbors(a, b) {
    if (!a || !b) return false;
    var list = getNeighbors(a.r, a.c);
    for (var i = 0; i < list.length; i++) {
      if (list[i].r === b.r && list[i].c === b.c) return true;
    }
    return false;
  }

  function randInt(min, max) {
    return min + Math.floor(Math.random() * (max - min + 1));
  }

  function getRank(score, mode) {
    if (mode === 'trace') {
      if (score >= 4500) return 'S';
      if (score >= 2800) return 'A';
      if (score >= 1600) return 'B';
      if (score >= 800) return 'C';
      return 'D';
    }
    if (score >= 6000) return 'S';
    if (score >= 3800) return 'A';
    if (score >= 2200) return 'B';
    if (score >= 1100) return 'C';
    return 'D';
  }

  function KukuEngine(sound, callbacks) {
    this.sound = sound;
    this.cb = callbacks || {};
    this.cols = COLS;
    this.rows = ROWS;
    this.nextBallId = 1;

    this.mode = this.loadMode(); // 'tap' (ツンツン) | 'trace' (なぞり)
    this.grid = [];
    this.selected = []; // array of ball refs
    this.pointerActive = false;
    this.pointerPos = { x: 0, y: 0 };

    this.particles = [];
    this.floaters = [];
    this.shockwaves = [];
    this.clearBeams = [];
    this.tapRipples = [];
    this.invalidFlashTimer = 0;

    this.phase = 'title'; // 'title' | 'playing' | 'result'
    this.timeLeft = TOTAL_TIME;
    this.score = 0;
    this.bestScore = this.loadBestScore(this.mode);
    this.newBest = false;
    this.combo = 0;
    this.maxCombo = 0;
    this.comboTimer = 0;
    this.clears = 0;
    this.hardCount = 0;
    this.feverCount = 0;
    this.feverCharge = 0;
    this.feverTimer = 0;
    this.history = [];

    this.idleTimer = 0;
    this.hintTriple = null;
    this.manualHintTimer = 0;
    this.shuffleCooldown = 0;
    this.shakeTimer = 0;
    this.shakeMag = 0;
    this.lastTickSec = 6;
    this.bonusTimeFlash = 0;
    this.elapsed = 0;

    // Layout metrics set by renderer
    this.layout = {
      width: 400,
      height: 400,
      dx: 56,
      dy: 48,
      radius: 26,
      originX: 40,
      originY: 40
    };

    this.initBoard(true);
  }

  KukuEngine.prototype.loadMode = function () {
    try {
      var m = global.localStorage.getItem(MODE_STORAGE_KEY);
      return m === 'trace' ? 'trace' : 'tap';
    } catch (e) {
      return 'tap';
    }
  };

  KukuEngine.prototype.setMode = function (mode) {
    var next = mode === 'trace' ? 'trace' : 'tap';
    this.mode = next;
    try {
      global.localStorage.setItem(MODE_STORAGE_KEY, next);
    } catch (e) {}
    this.bestScore = this.loadBestScore(next);
    this.selected = [];
    this.hintTriple = null;
    this.invalidFlashTimer = 0;
    this.emitHUD();
    this.emitEquation();
  };

  KukuEngine.prototype.getFeverGoal = function () {
    return this.mode === 'trace' ? FEVER_GOAL_TRACE : FEVER_GOAL_TAP;
  };

  KukuEngine.prototype.loadBestScore = function (mode) {
    var key = (mode === 'trace') ? BEST_TRACE_STORAGE_KEY : BEST_STORAGE_KEY;
    try {
      var val = parseInt(global.localStorage.getItem(key), 10);
      return isNaN(val) ? 0 : Math.max(0, val);
    } catch (e) {
      return 0;
    }
  };

  KukuEngine.prototype.saveBestScore = function (val, mode) {
    var key = (mode === 'trace') ? BEST_TRACE_STORAGE_KEY : BEST_STORAGE_KEY;
    try {
      global.localStorage.setItem(key, String(val));
    } catch (e) {}
  };

  KukuEngine.prototype.slotToXY = function (r, c) {
    var l = this.layout;
    var offset = (r % 2 === 1) ? l.dx * 0.5 : 0;
    return {
      x: l.originX + c * l.dx + offset,
      y: l.originY + r * l.dy
    };
  };

  KukuEngine.prototype.updateLayout = function (layout) {
    this.layout = layout;
    // Snap settled balls smoothly to new layout positions
    for (var r = 0; r < ROWS; r++) {
      for (var c = 0; c < COLS; c++) {
        var b = this.grid[r] && this.grid[r][c];
        if (!b) continue;
        var pos = this.slotToXY(r, c);
        b.targetX = pos.x;
        b.targetY = pos.y;
        b.x = pos.x;
        b.y = pos.y;
        b.vy = 0;
      }
    }
  };

  KukuEngine.prototype.createBall = function (r, c, kind, value, dropOffset) {
    var pos = this.slotToXY(r, c);
    return {
      id: this.nextBallId++,
      r: r,
      c: c,
      kind: kind, // 'factor' | 'answer'
      value: value,
      x: pos.x,
      y: pos.y - (dropOffset || 0),
      targetX: pos.x,
      targetY: pos.y,
      vx: 0,
      vy: 0,
      scaleX: 1,
      scaleY: 1,
      rot: 0,
      vrot: 0,
      phase: Math.random() * Math.PI * 2,
      spawnScale: dropOffset > 0 ? 0.9 : 1,
      errorFlash: 0,
      landed: !(dropOffset > 0)
    };
  };

  KukuEngine.prototype.getBoardStats = function () {
    var total = 0;
    var answers = 0;
    var factors = [];
    var answerValues = [];
    var factorCounts = {};
    for (var d = 2; d <= 9; d++) factorCounts[d] = 0;

    for (var r = 0; r < ROWS; r++) {
      for (var c = 0; c < COLS; c++) {
        var b = this.grid[r] && this.grid[r][c];
        if (!b) continue;
        total++;
        if (b.kind === 'answer') {
          answers++;
          answerValues.push(b.value);
        } else {
          factors.push(b.value);
          factorCounts[b.value] = (factorCounts[b.value] || 0) + 1;
        }
      }
    }
    return {
      total: total,
      answers: answers,
      factors: factors,
      answerValues: answerValues,
      factorCounts: factorCounts
    };
  };

  KukuEngine.prototype.pickBallSpec = function () {
    var stats = this.getBoardStats();
    var targetAnswers = Math.round(COLS * ROWS * ANSWER_RATIO);
    var answerProb = ANSWER_RATIO;
    if (stats.answers < targetAnswers - 2) answerProb = 0.62;
    else if (stats.answers > targetAnswers + 2) answerProb = 0.14;
    else if (stats.total > 0) {
      var curRatio = stats.answers / stats.total;
      if (curRatio < 0.30) answerProb = 0.55;
      else if (curRatio > 0.40) answerProb = 0.18;
    }

    var isAnswer = Math.random() < answerProb;
    if (isAnswer) {
      // Answer assist: 60% chance to form a product from two existing factor balls
      if (stats.factors.length >= 2 && Math.random() < 0.60) {
        var f1 = stats.factors[randInt(0, stats.factors.length - 1)];
        var f2 = stats.factors[randInt(0, stats.factors.length - 1)];
        var prod = f1 * f2;
        if (prod >= 6) {
          return { kind: 'answer', value: prod };
        }
      }
      var pair = VALID_PAIRS[randInt(0, VALID_PAIRS.length - 1)];
      return { kind: 'answer', value: pair[2] };
    } else {
      // Divisor assist: 72% chance to pick a divisor of an active answer ball
      if (stats.answerValues.length > 0 && Math.random() < 0.72) {
        var weights = {};
        var sumW = 0;
        for (var i = 0; i < stats.answerValues.length; i++) {
          var divs = getDivisors2to9(stats.answerValues[i]);
          for (var j = 0; j < divs.length; j++) {
            var dv = divs[j];
            // Dampen over-represented numbers
            var damp = 1 / (1 + Math.max(0, (stats.factorCounts[dv] || 0) - 3) * 0.45);
            weights[dv] = (weights[dv] || 0) + damp;
          }
        }
        var keys = Object.keys(weights);
        for (var k = 0; k < keys.length; k++) sumW += weights[keys[k]];
        if (sumW > 0) {
          var pick = Math.random() * sumW;
          var acc = 0;
          for (var m = 0; m < keys.length; m++) {
            acc += weights[keys[m]];
            if (pick <= acc) {
              return { kind: 'factor', value: parseInt(keys[m], 10) };
            }
          }
        }
      }
      return { kind: 'factor', value: randInt(2, 9) };
    }
  };

  KukuEngine.prototype.initBoard = function (instant) {
    this.grid = [];
    for (var r = 0; r < ROWS; r++) {
      this.grid[r] = new Array(COLS);
    }

    for (var r2 = 0; r2 < ROWS; r2++) {
      for (var c2 = 0; c2 < COLS; c2++) {
        var spec = this.pickBallSpec();
        var drop = instant ? 0 : (this.layout.dy * (ROWS - r2 + 1.5) + c2 * 18);
        this.grid[r2][c2] = this.createBall(r2, c2, spec.kind, spec.value, drop);
      }
    }

    this.ensurePlayable(4);
    if (instant) {
      for (var r3 = 0; r3 < ROWS; r3++) {
        for (var c3 = 0; c3 < COLS; c3++) {
          var b = this.grid[r3][c3];
          var pos = this.slotToXY(r3, c3);
          b.x = b.targetX = pos.x;
          b.y = b.targetY = pos.y;
          b.landed = true;
          b.vy = 0;
        }
      }
    }
    this.selected = [];
    this.hintTriple = null;
  };

  KukuEngine.prototype.findAllValidTriples = function (limit) {
    var results = [];
    var maxItems = limit || 80;

    if (this.mode === 'tap') {
      var flat = [];
      for (var fr = 0; fr < ROWS; fr++) {
        for (var fc = 0; fc < COLS; fc++) {
          if (this.grid[fr][fc]) flat.push(this.grid[fr][fc]);
        }
      }
      var n = flat.length;
      for (var i = 0; i < n - 2; i++) {
        var ba = flat[i];
        for (var j = i + 1; j < n - 1; j++) {
          var bb = flat[j];
          var prodAB = ba.value * bb.value;
          for (var k = j + 1; k < n; k++) {
            var bc = flat[k];
            // Fast pre-check before calling evaluateTriple
            if (prodAB === bc.value || ba.value * bc.value === bb.value || bb.value * bc.value === ba.value) {
              var evTap = evaluateTriple(ba.value, bb.value, bc.value);
              results.push({ balls: [ba, bb, bc], eval: evTap });
              if (results.length >= maxItems) return results;
            }
          }
        }
      }
      return results;
    }

    var seenKeys = {};
    for (var r = 0; r < ROWS; r++) {
      for (var c = 0; c < COLS; c++) {
        var a = this.grid[r][c];
        if (!a) continue;
        var n1 = getNeighbors(r, c);
        for (var i2 = 0; i2 < n1.length; i2++) {
          var b = this.grid[n1[i2].r][n1[i2].c];
          if (!b || b.id === a.id) continue;
          var n2 = getNeighbors(b.r, b.c);
          for (var j2 = 0; j2 < n2.length; j2++) {
            var ch = this.grid[n2[j2].r][n2[j2].c];
            if (!ch || ch.id === a.id || ch.id === b.id) continue;
            var ev = evaluateTriple(a.value, b.value, ch.value);
            if (ev.valid) {
              var ids = [a.id, b.id, ch.id].sort(function (x, y) { return x - y; }).join('-');
              if (!seenKeys[ids]) {
                seenKeys[ids] = true;
                results.push({ balls: [a, b, ch], eval: ev });
                if (results.length >= maxItems) return results;
              }
            }
          }
        }
      }
    }
    return results;
  };

  KukuEngine.prototype.ensurePlayable = function (minCount) {
    var guard = 0;
    while (guard < 8) {
      var list = this.findAllValidTriples(Math.max(minCount, 6));
      if (list.length >= minCount) return list;

      var cells = null;
      if (this.mode === 'tap') {
        var flat = [];
        for (var rr = 0; rr < ROWS; rr++) {
          for (var cc = 0; cc < COLS; cc++) {
            if (this.grid[rr][cc]) flat.push(this.grid[rr][cc]);
          }
        }
        if (flat.length >= 3) {
          var picked = [];
          while (picked.length < 3) {
            var cand = flat[randInt(0, flat.length - 1)];
            if (picked.indexOf(cand) === -1) picked.push(cand);
          }
          cells = picked;
        }
      } else {
        // Pick a random 3-cell adjacent chain and implant a valid multiplication triple
        var sr = randInt(0, ROWS - 1);
        var sc = randInt(0, COLS - 1);
        var n1 = getNeighbors(sr, sc);
        var p1 = n1[randInt(0, n1.length - 1)];
        var n2 = getNeighbors(p1.r, p1.c).filter(function (pt) {
          return !(pt.r === sr && pt.c === sc);
        });
        if (n2.length > 0) {
          var p2 = n2[randInt(0, n2.length - 1)];
          cells = [
            this.grid[sr][sc],
            this.grid[p1.r][p1.c],
            this.grid[p2.r][p2.c]
          ];
        }
      }

      if (!cells) {
        guard++;
        continue;
      }

      var pair = VALID_PAIRS[randInt(0, VALID_PAIRS.length - 1)];
      var order = [
        { kind: 'factor', value: pair[0] },
        { kind: 'factor', value: pair[1] },
        { kind: 'answer', value: pair[2] }
      ];
      for (var k = order.length - 1; k > 0; k--) {
        var idx = randInt(0, k);
        var tmp = order[k];
        order[k] = order[idx];
        order[idx] = tmp;
      }
      for (var t = 0; t < 3; t++) {
        cells[t].kind = order[t].kind;
        cells[t].value = order[t].value;
      }
      guard++;
    }
    return this.findAllValidTriples(12);
  };

  KukuEngine.prototype.startGame = function () {
    this.phase = 'playing';
    this.timeLeft = TOTAL_TIME;
    this.score = 0;
    this.newBest = false;
    this.combo = 0;
    this.maxCombo = 0;
    this.comboTimer = 0;
    this.clears = 0;
    this.hardCount = 0;
    this.feverCount = 0;
    this.feverCharge = 0;
    this.feverTimer = 0;
    this.history = [];
    this.idleTimer = 0;
    this.hintTriple = null;
    this.manualHintTimer = 0;
    this.shuffleCooldown = 0;
    this.lastTickSec = 6;
    this.bonusTimeFlash = 0;
    this.particles = [];
    this.floaters = [];
    this.shockwaves = [];
    this.clearBeams = [];
    this.tapRipples = [];
    this.invalidFlashTimer = 0;
    this.selected = [];
    this.pointerActive = false;
    this.bestScore = this.loadBestScore(this.mode);

    this.initBoard(false);
    this.sound && this.sound.unlock();
    this.emitHUD();
    this.emitEquation();
    if (this.cb.onPhaseChange) this.cb.onPhaseChange('playing');
  };

  KukuEngine.prototype.toTitle = function () {
    this.phase = 'title';
    this.selected = [];
    this.pointerActive = false;
    this.feverTimer = 0;
    this.hintTriple = null;
    this.emitHUD();
    this.emitEquation();
    if (this.cb.onPhaseChange) this.cb.onPhaseChange('title');
  };

  KukuEngine.prototype.endGame = function () {
    this.phase = 'result';
    this.timeLeft = 0;
    this.selected = [];
    this.pointerActive = false;
    this.feverTimer = 0;
    this.hintTriple = null;
    if (this.score > this.bestScore) {
      this.bestScore = this.score;
      this.newBest = true;
      this.saveBestScore(this.bestScore, this.mode);
    }
    this.sound && this.sound.playTimeUp();
    this.emitHUD();
    if (this.cb.onResult) {
      this.cb.onResult({
        score: this.score,
        bestScore: this.bestScore,
        newBest: this.newBest,
        rank: getRank(this.score, this.mode),
        clears: this.clears,
        maxCombo: this.maxCombo,
        hardCount: this.hardCount,
        feverCount: this.feverCount,
        history: this.history.slice(-18),
        mode: this.mode
      });
    }
    if (this.cb.onPhaseChange) this.cb.onPhaseChange('result');
  };

  KukuEngine.prototype.shuffleBoard = function (isAuto) {
    if (this.phase !== 'playing') return;
    if (!isAuto && this.shuffleCooldown > 0) return;

    this.shuffleCooldown = 0.55;
    this.selected = [];
    this.pointerActive = false;
    this.hintTriple = null;
    this.idleTimer = 0;
    this.manualHintTimer = 0;

    // Collect all balls and Fisher-Yates shuffle
    var all = [];
    for (var r = 0; r < ROWS; r++) {
      for (var c = 0; c < COLS; c++) {
        if (this.grid[r][c]) all.push(this.grid[r][c]);
      }
    }
    for (var i = all.length - 1; i > 0; i--) {
      var j = randInt(0, i);
      var tmp = all[i];
      all[i] = all[j];
      all[j] = tmp;
    }

    var idx = 0;
    for (var r2 = 0; r2 < ROWS; r2++) {
      for (var c2 = 0; c2 < COLS; c2++) {
        var b = all[idx++];
        b.r = r2;
        b.c = c2;
        var pos = this.slotToXY(r2, c2);
        b.targetX = pos.x;
        b.targetY = pos.y;
        // Parabolic bounce toss effect
        b.vy = -(this.layout.radius * (6 + Math.random() * 6));
        b.y = Math.min(b.y, pos.y) - (8 + Math.random() * 14);
        b.vrot = (Math.random() - 0.5) * 9;
        b.landed = false;
        this.grid[r2][c2] = b;
      }
    }

    this.ensurePlayable(4);
    this.sound && this.sound.playShuffle();
    this.addFloater(
      this.layout.width * 0.5,
      this.layout.height * 0.5,
      isAuto ? '自動シャッフル!' : 'シャッフル!',
      '#e07b00',
      this.layout.radius * 0.95
    );
    this.emitEquation();
  };

  KukuEngine.prototype.triggerHint = function () {
    if (this.phase !== 'playing') return;
    var list = this.findAllValidTriples();
    if (list.length === 0) {
      this.shuffleBoard(true);
      return;
    }
    var pick = list[randInt(0, list.length - 1)];
    this.hintTriple = pick.balls;
    this.manualHintTimer = 4.0;
    this.sound && this.sound.playSelect(0, false);
  };

  // Hit-testing with generous touch radius
  KukuEngine.prototype.findBallAt = function (x, y, extraFactor) {
    var rHit = this.layout.radius * (extraFactor || 1.18);
    var best = null;
    var bestD2 = rHit * rHit;
    for (var r = 0; r < ROWS; r++) {
      for (var c = 0; c < COLS; c++) {
        var b = this.grid[r][c];
        if (!b) continue;
        var dx = x - b.x;
        var dy = y - b.y;
        var d2 = dx * dx + dy * dy;
        if (d2 <= bestD2) {
          bestD2 = d2;
          best = b;
        }
      }
    }
    return best;
  };

  KukuEngine.prototype.addTapRipple = function (x, y, color) {
    this.tapRipples.push({
      x: x,
      y: y,
      r: this.layout.radius * 0.72,
      maxR: this.layout.radius * 1.65,
      color: color || '#38a3f1',
      life: 0.28,
      maxLife: 0.28
    });
  };

  KukuEngine.prototype.onPointerDown = function (x, y) {
    if (this.phase !== 'playing') return;
    this.sound && this.sound.unlock();

    if (this.mode === 'tap') {
      // Clear any brief invalid preview right away so rapid tapping never stalls
      if (this.invalidFlashTimer > 0) {
        this.invalidFlashTimer = 0;
        this.selected = [];
      }

      var tapped = this.findBallAt(x, y, 1.28);
      if (!tapped) return;

      // Tapping an already selected ball deselects it
      var existingIdx = -1;
      for (var i = 0; i < this.selected.length; i++) {
        if (this.selected[i].id === tapped.id) {
          existingIdx = i;
          break;
        }
      }
      if (existingIdx !== -1) {
        this.selected.splice(existingIdx, 1);
        tapped.scaleX = 0.92;
        tapped.scaleY = 1.08;
        this.sound && this.sound.playTone(360, 0.06, 'sine', 0.08, 0, 290);
        this.emitEquation();
        return;
      }

      this.selected.push(tapped);
      tapped.scaleX = 1.26;
      tapped.scaleY = 0.80;
      this.addTapRipple(tapped.x, tapped.y, tapped.kind === 'answer' ? '#f5a623' : '#38a3f1');

      if (this.selected.length < 3) {
        this.sound && this.sound.playSelect(this.selected.length - 1, false);
        this.emitEquation();
        return;
      }

      // 3rd ball tapped -> evaluate & auto-clear immediately!
      var b0 = this.selected[0];
      var b1 = this.selected[1];
      var b2 = this.selected[2];
      var evTap = evaluateTriple(b0.value, b1.value, b2.value);
      if (evTap.valid) {
        this.resolveMatch([b0, b1, b2], evTap);
        this.emitEquation();
      } else {
        this.sound && this.sound.playInvalid();
        for (var j = 0; j < 3; j++) {
          this.selected[j].errorFlash = 0.34;
          this.selected[j].scaleX = 1.12;
          this.selected[j].scaleY = 0.9;
        }
        this.triggerShake(0.14, 4.0);
        this.invalidFlashTimer = 0.34;
        this.emitEquation();
      }
      return;
    }

    // Trace mode (original adjacent-drag behavior)
    this.pointerActive = true;
    this.pointerPos.x = x;
    this.pointerPos.y = y;
    var b = this.findBallAt(x, y, 1.24);
    if (b) {
      this.selected = [b];
      b.scaleX = 1.22;
      b.scaleY = 0.86;
      this.addTapRipple(b.x, b.y, '#38a3f1');
      this.sound && this.sound.playSelect(0, false);
      this.emitEquation();
    }
  };

  KukuEngine.prototype.onPointerMove = function (x, y) {
    if (this.mode === 'tap') return;
    if (this.phase !== 'playing' || !this.pointerActive) return;
    this.pointerPos.x = x;
    this.pointerPos.y = y;

    if (this.selected.length === 0) {
      var startBall = this.findBallAt(x, y, 1.15);
      if (startBall) {
        this.selected = [startBall];
        startBall.scaleX = 1.2;
        startBall.scaleY = 0.88;
        this.sound && this.sound.playSelect(0, false);
        this.emitEquation();
      }
      return;
    }

    // Backtrack if moving over the previous ball
    if (this.selected.length >= 2) {
      var prev = this.selected[this.selected.length - 2];
      var dp = Math.hypot(x - prev.x, y - prev.y);
      if (dp <= this.layout.radius * 0.98) {
        this.selected.pop();
        this.sound && this.sound.playSelect(this.selected.length - 1, false);
        this.emitEquation();
        return;
      }
    }

    if (this.selected.length >= 3) return;

    // Slightly tighter radius while dragging to prevent accidental skips
    var cand = this.findBallAt(x, y, 1.04);
    if (!cand) return;

    for (var i = 0; i < this.selected.length; i++) {
      if (this.selected[i].id === cand.id) return;
    }

    var last = this.selected[this.selected.length - 1];
    if (!areNeighbors(last, cand)) return;

    this.selected.push(cand);
    cand.scaleX = 1.22;
    cand.scaleY = 0.86;

    var isValidComplete = false;
    if (this.selected.length === 3) {
      var ev = evaluateTriple(this.selected[0].value, this.selected[1].value, this.selected[2].value);
      isValidComplete = ev.valid;
    }
    this.sound && this.sound.playSelect(this.selected.length - 1, isValidComplete);
    this.emitEquation();
  };

  KukuEngine.prototype.onPointerUp = function () {
    if (this.mode === 'tap') return;
    if (!this.pointerActive) return;
    this.pointerActive = false;

    if (this.phase !== 'playing') {
      this.selected = [];
      return;
    }

    if (this.selected.length === 3) {
      var b0 = this.selected[0];
      var b1 = this.selected[1];
      var b2 = this.selected[2];
      var ev = evaluateTriple(b0.value, b1.value, b2.value);
      if (ev.valid) {
        this.resolveMatch([b0, b1, b2], ev);
      } else {
        this.sound && this.sound.playInvalid();
        for (var i = 0; i < 3; i++) {
          this.selected[i].errorFlash = 0.35;
        }
        this.triggerShake(0.16, 4.5);
        this.selected = [];
      }
    } else {
      this.selected = [];
    }
    this.emitEquation();
  };

  KukuEngine.prototype.resolveMatch = function (balls, ev) {
    this.selected = [];
    this.hintTriple = null;
    this.idleTimer = 0;
    this.manualHintTimer = 0;

    this.clears++;
    this.combo++;
    this.comboTimer = COMBO_WINDOW;
    if (this.combo > this.maxCombo) this.maxCombo = this.combo;

    var inFever = this.feverTimer > 0;
    var base = 100 + Math.min(this.combo - 1, 15) * 20;
    var mult = 1;
    if (ev.isHard) {
      mult *= 2;
      this.hardCount++;
    }
    if (inFever) {
      mult *= 3;
    }
    var gained = base * mult;
    this.score += gained;

    // Record history
    this.history.push({ text: ev.a + '×' + ev.b + '=' + ev.product, isHard: ev.isHard });

    // Centroid for floating callouts & shockwaves
    var cx = (balls[0].x + balls[1].x + balls[2].x) / 3;
    var cy = (balls[0].y + balls[1].y + balls[2].y) / 3;

    // Burst particles
    var colors = ['#ff8fb1', '#6ec6f8', '#ffe055', '#5de3a0', '#c7a4ff'];
    for (var i = 0; i < balls.length; i++) {
      var b = balls[i];
      var count = ev.isHard ? 14 : 9;
      for (var p = 0; p < count; p++) {
        var ang = (Math.PI * 2 * p) / count + (Math.random() - 0.5) * 0.4;
        var spd = this.layout.radius * (3.2 + Math.random() * 4.8);
        this.particles.push({
          x: b.x,
          y: b.y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 60,
          size: 3.5 + Math.random() * (ev.isHard ? 5.5 : 3.5),
          color: (ev.isHard || b.kind === 'answer') ? (p % 2 === 0 ? '#ffd83b' : '#ff9820') : colors[p % colors.length],
          life: 0.45 + Math.random() * 0.35,
          maxLife: 0.8,
          star: ev.isHard || b.kind === 'answer' || (p % 3 === 0)
        });
      }
      this.grid[b.r][b.c] = null;
    }

    // Snap beam flash linking the 3 cleared balls (decoupled from grid for zero input lag!)
    this.clearBeams.push({
      pts: [
        { x: balls[0].x, y: balls[0].y, value: balls[0].value },
        { x: balls[1].x, y: balls[1].y, value: balls[1].value },
        { x: balls[2].x, y: balls[2].y, value: balls[2].value }
      ],
      color: ev.isHard ? '#ffb703' : (inFever ? '#ff5d8f' : '#22b573'),
      isHard: ev.isHard,
      life: 0.28,
      maxLife: 0.28
    });

    // Shockwave ring
    this.shockwaves.push({
      x: cx,
      y: cy,
      r: this.layout.radius * 0.8,
      maxR: this.layout.radius * (ev.isHard ? 4.2 : 2.9),
      color: ev.isHard ? '#ffb703' : (inFever ? '#ff5d8f' : '#22b573'),
      life: ev.isHard ? 0.48 : 0.34,
      maxLife: ev.isHard ? 0.48 : 0.34
    });

    // Floating score text
    this.addFloater(cx, cy - 8, ev.text, ev.isHard ? '#b85c00' : '#0f7348', this.layout.radius * 0.64);
    this.addFloater(cx, cy + 16, '+' + gained, inFever ? '#e03e75' : (ev.isHard ? '#e07b00' : '#1b76c2'), this.layout.radius * 0.80);

    // Bonus / fever notifications
    if (ev.isHard) {
      this.triggerShake(0.22, 6);
      if (this.cb.onBonusToast) this.cb.onBonusToast('難問 ×2! ' + ev.text);
    }

    // Fever charge (only charges outside fever)
    var feverTriggered = false;
    var feverGoal = this.getFeverGoal();
    if (!inFever) {
      this.feverCharge += 1;
      if (this.feverCharge >= feverGoal) {
        this.feverCharge = 0;
        this.feverTimer = FEVER_DURATION;
        this.timeLeft = Math.min(99, this.timeLeft + FEVER_TIME_BONUS);
        this.bonusTimeFlash = 1.1;
        this.feverCount++;
        feverTriggered = true;
        this.lastTickSec = 6;
        this.triggerShake(0.32, 8);
        if (this.cb.onFeverToast) this.cb.onFeverToast('FEVER ×3! +5秒!');
      }
    }

    if (feverTriggered) {
      this.sound && this.sound.playFever();
    } else {
      this.sound && this.sound.playMatch(this.combo, ev.isHard, inFever);
    }

    this.refillColumns();

    // Auto-rescue if zero valid triples remain
    if (this.findAllValidTriples(1).length === 0) {
      this.shuffleBoard(true);
    }

    this.emitHUD();
  };

  KukuEngine.prototype.refillColumns = function () {
    for (var c = 0; c < COLS; c++) {
      var survivors = [];
      for (var r = ROWS - 1; r >= 0; r--) {
        if (this.grid[r][c]) {
          survivors.push(this.grid[r][c]);
          this.grid[r][c] = null;
        }
      }
      var writeR = ROWS - 1;
      for (var i = 0; i < survivors.length; i++) {
        var b = survivors[i];
        b.r = writeR;
        b.c = c;
        var pos = this.slotToXY(writeR, c);
        b.targetX = pos.x;
        b.targetY = pos.y;
        if (Math.abs(b.y - b.targetY) > 2) {
          b.landed = false;
        }
        this.grid[writeR][c] = b;
        writeR--;
      }
      var spawnOrder = 1;
      while (writeR >= 0) {
        var spec = this.pickBallSpec();
        var dropOffset = this.layout.dy * (spawnOrder + 1.5) + Math.random() * 14;
        var nb = this.createBall(writeR, c, spec.kind, spec.value, dropOffset);
        // Spawn from above the top of the board
        nb.y = this.layout.originY - this.layout.dy * spawnOrder - this.layout.radius * 0.6;
        this.grid[writeR][c] = nb;
        writeR--;
        spawnOrder++;
      }
    }
  };

  KukuEngine.prototype.addFloater = function (x, y, text, color, size) {
    this.floaters.push({
      x: x,
      y: y,
      vy: -56,
      text: text,
      color: color,
      size: size || 20,
      life: 0.95,
      maxLife: 0.95
    });
  };

  KukuEngine.prototype.triggerShake = function (duration, mag) {
    this.shakeTimer = Math.max(this.shakeTimer, duration);
    this.shakeMag = Math.max(this.shakeMag, mag);
  };

  KukuEngine.prototype.update = function (dt) {
    this.elapsed += dt;

    if (this.shuffleCooldown > 0) this.shuffleCooldown = Math.max(0, this.shuffleCooldown - dt);
    if (this.shakeTimer > 0) this.shakeTimer = Math.max(0, this.shakeTimer - dt);
    if (this.bonusTimeFlash > 0) this.bonusTimeFlash = Math.max(0, this.bonusTimeFlash - dt);

    // Clear invalid tap flash automatically
    if (this.invalidFlashTimer > 0) {
      this.invalidFlashTimer -= dt;
      if (this.invalidFlashTimer <= 0) {
        this.invalidFlashTimer = 0;
        if (this.mode === 'tap') {
          this.selected = [];
          this.emitEquation();
        }
      }
    }

    if (this.phase === 'playing') {
      // Timer
      this.timeLeft -= dt;
      if (this.timeLeft <= 5.0 && this.timeLeft > 0) {
        var secCeil = Math.ceil(this.timeLeft);
        if (secCeil < this.lastTickSec) {
          this.lastTickSec = secCeil;
          this.sound && this.sound.playTick();
        }
      }
      if (this.timeLeft <= 0) {
        this.endGame();
      } else {
        // Fever timer
        if (this.feverTimer > 0) {
          this.feverTimer = Math.max(0, this.feverTimer - dt);
        }
        // Combo timeout
        if (this.combo > 0) {
          this.comboTimer -= dt;
          if (this.comboTimer <= 0) {
            this.combo = 0;
            this.comboTimer = 0;
          }
        }
        // Auto subtle hint if player idles
        this.idleTimer += dt;
        if (this.manualHintTimer > 0) {
          this.manualHintTimer = Math.max(0, this.manualHintTimer - dt);
          if (this.manualHintTimer <= 0 && this.idleTimer < HINT_IDLE_TIME) {
            this.hintTriple = null;
          }
        } else if (this.idleTimer >= HINT_IDLE_TIME && !this.hintTriple) {
          var triples = this.findAllValidTriples();
          if (triples.length > 0) {
            this.hintTriple = triples[randInt(0, triples.length - 1)].balls;
          }
        }
        this.emitHUD();
      }
    }

    // Physics update for balls (gravity + bounce + spring squash/stretch)
    var gravity = Math.max(1500, this.layout.height * 4.2);
    for (var r = 0; r < ROWS; r++) {
      for (var c = 0; c < COLS; c++) {
        var b = this.grid[r][c];
        if (!b) continue;

        // Horizontal smooth settle
        b.x += (b.targetX - b.x) * Math.min(1, dt * 16);

        // Vertical drop with bounce
        if (!b.landed || b.y < b.targetY - 0.5) {
          b.vy += gravity * dt;
          b.y += b.vy * dt;
          if (b.y >= b.targetY) {
            b.y = b.targetY;
            if (b.vy > 180) {
              var impact = Math.min(0.24, b.vy / 2600);
              b.scaleX = 1 + impact;
              b.scaleY = 1 - impact;
              b.vy = -b.vy * 0.28;
            } else {
              b.vy = 0;
              b.landed = true;
            }
          }
        }

        // Rotation settle
        if (Math.abs(b.rot) > 0.002 || Math.abs(b.vrot) > 0.01) {
          b.rot += b.vrot * dt;
          b.vrot *= Math.pow(0.06, dt);
          b.rot *= Math.pow(0.02, dt);
        } else {
          b.rot = 0;
          b.vrot = 0;
        }

        // Elastic scale settle
        b.scaleX += (1 - b.scaleX) * Math.min(1, dt * 14);
        b.scaleY += (1 - b.scaleY) * Math.min(1, dt * 14);
        b.spawnScale += (1 - b.spawnScale) * Math.min(1, dt * 12);

        if (b.errorFlash > 0) b.errorFlash = Math.max(0, b.errorFlash - dt);
      }
    }

    // Particles
    for (var i = this.particles.length - 1; i >= 0; i--) {
      var p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      p.vy += 460 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= Math.pow(0.25, dt);
    }

    // Shockwaves
    for (var j = this.shockwaves.length - 1; j >= 0; j--) {
      var sw = this.shockwaves[j];
      sw.life -= dt;
      if (sw.life <= 0) {
        this.shockwaves.splice(j, 1);
        continue;
      }
      var prog = 1 - sw.life / sw.maxLife;
      sw.r = sw.maxR * (0.2 + 0.8 * (1 - Math.pow(1 - prog, 3)));
    }

    // Clear beams (energy link flash on match)
    for (var bIdx = this.clearBeams.length - 1; bIdx >= 0; bIdx--) {
      var bm = this.clearBeams[bIdx];
      bm.life -= dt;
      if (bm.life <= 0) {
        this.clearBeams.splice(bIdx, 1);
      }
    }

    // Tap ripples
    for (var rIdx = this.tapRipples.length - 1; rIdx >= 0; rIdx--) {
      var rp = this.tapRipples[rIdx];
      rp.life -= dt;
      if (rp.life <= 0) {
        this.tapRipples.splice(rIdx, 1);
        continue;
      }
      var rProg = 1 - rp.life / rp.maxLife;
      rp.r = rp.maxR * (0.35 + 0.65 * (1 - Math.pow(1 - rProg, 2)));
    }

    // Floaters
    for (var k = this.floaters.length - 1; k >= 0; k--) {
      var fl = this.floaters[k];
      fl.life -= dt;
      if (fl.life <= 0) {
        this.floaters.splice(k, 1);
        continue;
      }
      fl.y += fl.vy * dt;
      fl.vy *= Math.pow(0.28, dt);
    }
  };

  KukuEngine.prototype.getSelectionPreview = function () {
    if (this.selected.length === 0) {
      return { state: 'idle', values: [], text: '' };
    }
    var vals = this.selected.map(function (b) { return b.value; });
    if (this.selected.length < 3) {
      return { state: 'selecting', values: vals, text: vals.join(' · ') };
    }
    var ev = evaluateTriple(vals[0], vals[1], vals[2]);
    if (ev.valid) {
      return {
        state: ev.isHard ? 'hard' : 'valid',
        values: vals,
        text: ev.text + (ev.isHard ? ' ★×2' : ' ✓')
      };
    }
    return { state: 'invalid', values: vals, text: vals.join(' · ') + ' ✗' };
  };

  KukuEngine.prototype.emitEquation = function () {
    if (this.cb.onEquation) {
      this.cb.onEquation(this.getSelectionPreview());
    }
  };

  KukuEngine.prototype.emitHUD = function () {
    if (!this.cb.onHUD) return;
    var isFever = this.feverTimer > 0;
    var feverPct = isFever
      ? Math.max(0, Math.min(100, (this.feverTimer / FEVER_DURATION) * 100))
      : Math.max(0, Math.min(100, (this.feverCharge / this.getFeverGoal()) * 100));
    this.cb.onHUD({
      timeLeft: this.timeLeft,
      score: this.score,
      bestScore: this.bestScore,
      combo: this.combo,
      isFever: isFever,
      feverPct: feverPct,
      feverTimer: this.feverTimer,
      bonusTimeFlash: this.bonusTimeFlash > 0,
      mode: this.mode
    });
  };

  global.KukuTsumu = global.KukuTsumu || {};
  global.KukuTsumu.KukuEngine = KukuEngine;
  global.KukuTsumu.evaluateTriple = evaluateTriple;
  global.KukuTsumu.COLS = COLS;
  global.KukuTsumu.ROWS = ROWS;
})(window);
