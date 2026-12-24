(function (global) {
  'use strict';

  var Xmas = global.XmasApp = global.XmasApp || {};
  var C = Xmas.CONFIG;
  var M = Xmas.Mat4;

  // Lightweight deterministic RNG for each town block index so the street looks richly handcrafted
  function seededRng(seed) {
    var s = (seed * 747796405 + 2891336453) >>> 0;
    return function () {
      s = ((s >>> ((s >>> 28) + 4)) ^ s) * 277803737;
      s = (s >>> 22) ^ s;
      return (s >>> 0) / 4294967296;
    };
  }

  function Game(glCanvas, overlayCanvas, callbacks) {
    this.glCanvas = glCanvas;
    this.ovCanvas = overlayCanvas;
    this.ovCtx = overlayCanvas.getContext('2d');
    this.cb = callbacks || {};

    this.renderer = new Xmas.Renderer(glCanvas);
    this.width = 1;
    this.height = 1;
    this.isPortrait = false;

    // Game state
    this.state = 'title'; // 'title' | 'playing' | 'paused' | 'finished'
    this.mode = 'classic'; // 'classic' | 'relax' | 'ambient'
    this.time = 0;
    this.flyZ = 0; // Camera/sleigh progress along -Z (flyZ increases positively)
    this.timeLeft = C.classicDuration;
    this.score = 0;
    this.delivered = 0;
    this.combo = 0;
    this.maxCombo = 0;
    this.comboTimer = 0;
    this.bestScore = this.loadBestScore();

    // Sleigh dynamic motion
    this.sleighX = 0;
    this.sleighY = 6.2;
    this.sleighTargetX = 0;
    this.sleighRoll = 0;
    this.throwAnim = 0; // > 0 when Santa raises arm to toss present
    this.rudolphPos = [0, 6.9, -22.1];

    // Cloud & Rudolph glowing red nose event state
    this.cloudPhase = 'clear'; // 'clear' | 'in' | 'hold' | 'out'
    this.cloudTimer = 0;
    this.cloudLevel = 0; // 0 = bright starry sky, 1 = dark rolling clouds
    this.nextCloudTime = 18;
    this.cloudNotified = false;

    // Ambient mode autonomous delivery timer
    this.ambientThrowTimer = 1.4;

    // Background suspension flag
    this.suspended = false;

    // World entities
    this.segments = [];
    this.nextSegIdx = 0;
    this.children = [];    // Peeking children waiting for presents
    this.presents = [];    // Flying 3D gift boxes
    this.popups = [];      // Screen-space floating score texts
    this.ripples = [];     // Screen-space tap ripples
    this.shootingStar = null;
    this.nextStarTime = 12;

    // Snowfall particles (3D pool)
    this.snowCount = 460;
    this.snowPos = new Float32Array(this.snowCount * 3);
    this.snowVel = new Float32Array(this.snowCount * 3);
    this.snowCol = new Float32Array(this.snowCount * 3);
    this.snowSize = new Float32Array(this.snowCount);
    this.initSnow();

    // Burst / stardust particle pool
    this.fxMax = 380;
    this.fx = [];
    this.fxPos = new Float32Array(this.fxMax * 3);
    this.fxCol = new Float32Array(this.fxMax * 3);
    this.fxSize = new Float32Array(this.fxMax);
    this.trailAccum = 0;

    // Smoke puffs from chimneys
    this.smokeMax = 60;
    this.smoke = [];
    this.smokePos = new Float32Array(this.smokeMax * 3);
    this.smokeCol = new Float32Array(this.smokeMax * 3);
    this.smokeSize = new Float32Array(this.smokeMax);

    // Drifting dark cloud wisps for Rudolph red-nose event
    this.cloudWispMax = 44;
    this.cloudWisps = [];
    this.cloudPos = new Float32Array(this.cloudWispMax * 3);
    this.cloudCol = new Float32Array(this.cloudWispMax * 3);
    this.cloudSize = new Float32Array(this.cloudWispMax);

    // Scratch projection object
    this.projTmp = { x: 0, y: 0, z: 0, w: 1, visible: false };

    // Build initial medieval town corridor
    this.resetWorld();

    // Animation loop handle
    this.rafId = 0;
    this.lastFrameTs = 0;
    this.running = false;
  }

  Game.prototype.loadBestScore = function () {
    try {
      var v = parseInt(global.localStorage.getItem('noel_best_score') || '0', 10);
      return isNaN(v) ? 0 : v;
    } catch (e) {
      return 0;
    }
  };

  Game.prototype.saveBestScore = function (val) {
    try {
      global.localStorage.setItem('noel_best_score', String(val));
    } catch (e) {}
  };

  Game.prototype.initSnow = function () {
    for (var i = 0; i < this.snowCount; i++) {
      this.snowPos[i * 3 + 0] = (Math.random() - 0.5) * 60;
      this.snowPos[i * 3 + 1] = Math.random() * 28;
      this.snowPos[i * 3 + 2] = -Math.random() * 110 + 18;
      this.snowVel[i * 3 + 0] = -0.7 + Math.random() * 1.4;
      this.snowVel[i * 3 + 1] = -(1.8 + Math.random() * 2.4);
      this.snowVel[i * 3 + 2] = -0.4 + Math.random() * 0.8;
      var bright = 0.84 + Math.random() * 0.16;
      this.snowCol[i * 3 + 0] = bright;
      this.snowCol[i * 3 + 1] = bright + 0.02;
      this.snowCol[i * 3 + 2] = 1.0;
      this.snowSize[i] = 32 + Math.random() * 68;
    }
  };

  Game.prototype.resize = function (cssW, cssH) {
    this.width = Math.max(1, cssW);
    this.height = Math.max(1, cssH);
    this.isPortrait = (this.height / this.width) > 1.08;

    this.renderer.resize(this.width, this.height);

    var dpr = Math.min(global.devicePixelRatio || 1, 2);
    this.ovCanvas.width = Math.round(this.width * dpr);
    this.ovCanvas.height = Math.round(this.height * dpr);
    this.ovCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };

  Game.prototype.resetWorld = function () {
    this.flyZ = 0;
    this.segments = [];
    this.nextSegIdx = -C.visibleSegmentsBehind;
    this.children = [];
    this.presents = [];
    this.popups = [];
    this.ripples = [];
    this.fx = [];
    this.smoke = [];
    this.cloudWisps = [];
    this.cloudPhase = 'clear';
    this.cloudTimer = 0;
    this.cloudLevel = 0;
    this.cloudNotified = false;
    this.shootingStar = null;
    this.nextStarTime = this.time + 10;

    for (var i = 0; i < C.visibleSegmentsAhead + C.visibleSegmentsBehind + 2; i++) {
      this.spawnSegment();
    }
  };

  Game.prototype.start = function () {
    if (this.running) return;
    this.running = true;
    this.suspended = false;
    this.lastFrameTs = performance.now();
    var self = this;
    function loop(ts) {
      if (!self.running || self.suspended) {
        self.rafId = 0;
        return;
      }
      var dt = Math.min(Math.max(0, (ts - self.lastFrameTs) / 1000), 0.05);
      self.lastFrameTs = ts;
      self.update(dt);
      self.render();
      self.rafId = requestAnimationFrame(loop);
    }
    this.rafId = requestAnimationFrame(loop);
  };

  // Completely stop animation loop (used when app moves to background)
  Game.prototype.suspendLoop = function () {
    this.suspended = true;
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = 0;
    }
  };

  // Resume animation loop cleanly without huge dt jump
  Game.prototype.resumeLoop = function () {
    if (!this.running) {
      this.start();
      return;
    }
    if (!this.suspended) return;
    this.suspended = false;
    this.lastFrameTs = performance.now();
    var self = this;
    function loop(ts) {
      if (!self.running || self.suspended) {
        self.rafId = 0;
        return;
      }
      var dt = Math.min(Math.max(0, (ts - self.lastFrameTs) / 1000), 0.05);
      self.lastFrameTs = ts;
      self.update(dt);
      self.render();
      self.rafId = requestAnimationFrame(loop);
    }
    this.rafId = requestAnimationFrame(loop);
  };

  Game.prototype.triggerCloudEvent = function () {
    if (this.cloudPhase !== 'clear') return;
    this.cloudPhase = 'in';
    this.cloudTimer = 0;
    this.cloudNotified = false;
  };

  Game.prototype.startGame = function (mode) {
    this.mode = mode || 'classic';
    this.state = 'playing';
    this.score = 0;
    this.delivered = 0;
    this.combo = 0;
    this.maxCombo = 0;
    this.comboTimer = 0;
    this.timeLeft = C.classicDuration;
    this.sleighX = 0;
    this.sleighTargetX = 0;
    this.sleighRoll = 0;
    this.throwAnim = 0;
    this.ambientThrowTimer = 1.2;
    this.resetWorld();

    this.nextCloudTime = this.time + (this.mode === 'ambient' ? C.cloudFirstDelayAmbient : C.cloudFirstDelayClassic);

    // Seed a couple of eager children right away so action begins immediately!
    this.trySpawnChild(true);
    this.trySpawnChild(true);

    Xmas.Audio.unlock();
    Xmas.Audio.stopMusic();
    Xmas.Audio.startMusic();
    if (this.cb.onHudUpdate) this.cb.onHudUpdate(this.getHudSnapshot());
  };

  Game.prototype.returnToTitle = function () {
    this.state = 'title';
    this.mode = 'classic';
    this.children = [];
    this.presents = [];
    this.popups = [];
    this.cloudWisps = [];
    this.cloudPhase = 'clear';
    this.cloudLevel = 0;
    this.shootingStar = null;
    Xmas.Audio.stopMusic();
    if (this.cb.onStateChange) this.cb.onStateChange('title');
  };

  Game.prototype.togglePause = function () {
    if (this.state === 'playing') {
      this.state = 'paused';
      Xmas.Audio.pauseMusic();
      if (this.cb.onStateChange) this.cb.onStateChange('paused');
    } else if (this.state === 'paused') {
      this.state = 'playing';
      Xmas.Audio.resumeMusic();
      if (this.cb.onStateChange) this.cb.onStateChange('playing');
    }
  };

  Game.prototype.getHudSnapshot = function () {
    return {
      mode: this.mode,
      score: this.score,
      delivered: this.delivered,
      combo: this.combo,
      maxCombo: this.maxCombo,
      timeLeft: Math.ceil(Math.max(0, this.timeLeft)),
      bestScore: this.bestScore,
      rank: this.getRank(this.score)
    };
  };

  Game.prototype.getRank = function (score) {
    var best = C.ranks[0];
    for (var i = 0; i < C.ranks.length; i++) {
      if (score >= C.ranks[i].min) best = C.ranks[i];
    }
    return best;
  };

  // Build one medieval town block at z = -idx * segmentLength
  Game.prototype.spawnSegment = function () {
    var idx = this.nextSegIdx++;
    var rng = seededRng(idx + 1000);
    var segZ = -idx * C.segmentLength;
    var hw = C.streetHalfWidth;

    var seg = {
      idx: idx,
      z: segZ,
      buildings: [],
      trees: [],
      lamps: [],
      garland: (idx % 2 === 0),
      special: null // 'tree_square' | 'church' | 'market'
    };

    var mod = ((idx % 9) + 9) % 9;
    if (mod === 4) seg.special = 'tree_square';
    else if (mod === 7) seg.special = 'church';
    else if (mod === 2) seg.special = 'market';

    // Two cozy medieval half-timbered houses per side
    for (var side = -1; side <= 1; side += 2) {
      for (var slot = 0; slot < 2; slot++) {
        // Leave plaza opening for church or Christmas tree square on the side
        if (seg.special === 'tree_square' && side === 1 && slot === 0) continue;
        if (seg.special === 'church' && side === -1) {
          if (slot === 1) continue;
        }

        var w = 5.4 + rng() * 1.4;
        var h = 5.8 + rng() * 3.4;
        var d = 5.8 + rng() * 0.8;
        var bx = side * (hw + d * 0.5 + rng() * 0.5);
        var bz = segZ + (slot === 0 ? 3.4 : -3.4);
        var paletteIdx = Math.floor(rng() * C.facadePalettes.length);

        var b = {
          side: side,
          x: bx,
          y: h * 0.5,
          z: bz,
          w: w,
          h: h,
          d: d,
          roofH: 2.6 + rng() * 1.4,
          paletteIdx: paletteIdx,
          hasChimney: rng() > 0.35,
          chimneyOffset: (rng() - 0.5) * 1.8,
          // Window world anchor where a peeking child can appear (facing street center!)
          winX: side * (hw + 0.05),
          winY: h * (0.58 + rng() * 0.14),
          winZ: bz + (rng() - 0.5) * 1.4
        };
        seg.buildings.push(b);
      }

      // Street lamp near sidewalk edge
      seg.lamps.push({
        x: side * (hw - 0.85),
        z: segZ + (side < 0 ? 0.5 : -0.5)
      });

      // Snow-dusted pine tree accent behind buildings
      seg.trees.push({
        x: side * (hw + 8.6 + rng() * 3.5),
        z: segZ + (rng() - 0.5) * 9.0,
        scale: 1.0 + rng() * 0.7
      });
    }

    // Extra pine trees right by special square
    if (seg.special === 'tree_square') {
      seg.trees.push({ x: hw + 3.2, z: segZ + 6.4, scale: 0.8 });
    }

    this.segments.push(seg);
  };

  Game.prototype.trySpawnChild = function (preferClose) {
    var maxActive = (this.mode === 'classic')
      ? C.childActiveMaxClassic
      : (this.mode === 'ambient' ? C.childActiveMaxAmbient : C.childActiveMaxRelax);
    if (this.children.length >= maxActive) return;

    var minZ = preferClose ? -this.flyZ - 58 : -this.flyZ - 76;
    var maxZ = preferClose ? -this.flyZ - 22 : -this.flyZ - 34;

    // Collect candidate house windows inside visible forward range
    var candidates = [];
    for (var i = 0; i < this.segments.length; i++) {
      var seg = this.segments[i];
      for (var j = 0; j < seg.buildings.length; j++) {
        var b = seg.buildings[j];
        if (b.winZ >= minZ && b.winZ <= maxZ) {
          var occupied = false;
          for (var k = 0; k < this.children.length; k++) {
            var ch = this.children[k];
            if (Math.abs(ch.x - b.winX) < 1.5 && Math.abs(ch.z - b.winZ) < 2.2) {
              occupied = true;
              break;
            }
          }
          if (!occupied) candidates.push(b);
        }
      }
    }

    if (candidates.length === 0) return;
    var pick = candidates[Math.floor(Math.random() * candidates.length)];
    var isGold = Math.random() < C.goldChildChance;
    var dur = (this.mode === 'classic')
      ? C.childDurationClassic
      : (this.mode === 'ambient' ? C.childDurationAmbient : C.childDurationRelax);
    var outfit = C.childOutfits[Math.floor(Math.random() * C.childOutfits.length)];

    this.children.push({
      id: Math.random(),
      side: pick.side,
      x: pick.winX - pick.side * 0.58,
      y: pick.winY,
      z: pick.winZ,
      outfit: isGold ? [1.0, 0.84, 0.24] : outfit,
      isGold: isGold,
      state: 'waiting', // 'waiting' | 'targeted' | 'happy'
      age: 0,
      maxAge: dur,
      happyTimer: 0,
      wavePhase: Math.random() * Math.PI * 2,
      popScale: 0.01,
      screenX: -999,
      screenY: -999,
      screenVisible: false
    });
  };

  Game.prototype.spawnSparkleBurst = function (x, y, z, color, count, speed) {
    for (var i = 0; i < count; i++) {
      if (this.fx.length >= this.fxMax) this.fx.shift();
      var theta = Math.random() * Math.PI * 2;
      var phi = (Math.random() - 0.35) * Math.PI;
      var sp = (0.35 + Math.random() * 0.85) * speed;
      this.fx.push({
        x: x, y: y, z: z,
        vx: Math.cos(theta) * Math.cos(phi) * sp,
        vy: Math.sin(phi) * sp + 1.8,
        vz: Math.sin(theta) * Math.cos(phi) * sp,
        r: color[0], g: color[1], b: color[2],
        size: 36 + Math.random() * 54,
        life: 0.55 + Math.random() * 0.45,
        maxLife: 1.0,
        gravity: 4.5
      });
    }
  };

  Game.prototype.addPopup = function (x, y, text, color, scale) {
    this.popups.push({
      x: x, y: y,
      vy: -48,
      text: text,
      color: color || '#fff4a8',
      scale: scale || 1.0,
      life: 1.05,
      maxLife: 1.05
    });
  };

  // Handle user tap/click at CSS pixel coords (cx, cy) relative to canvas
  Game.prototype.handleTap = function (cx, cy) {
    if (this.state !== 'playing') return false;

    Xmas.Audio.unlock();
    this.ripples.push({ x: cx, y: cy, r: 8, maxR: 52, life: 0.38, maxLife: 0.38, hit: false });

    // 1) Check bonus shooting star first!
    if (this.shootingStar && this.shootingStar.screenVisible) {
      var sdx = cx - this.shootingStar.screenX;
      var sdy = cy - this.shootingStar.screenY;
      if (Math.hypot(sdx, sdy) <= C.starTapRadiusPx * (this.isPortrait ? 1.15 : 1.0)) {
        this.collectShootingStar();
        this.ripples[this.ripples.length - 1].hit = true;
        return true;
      }
    }

    // 2) Find closest waiting peeking child within generous screen hitbox
    var radius = C.baseTapRadiusPx * (this.isPortrait ? 1.12 : 1.0);
    var bestChild = null;
    var bestDist = radius;
    for (var i = 0; i < this.children.length; i++) {
      var ch = this.children[i];
      if (ch.state !== 'waiting' || !ch.screenVisible) continue;
      var d = Math.hypot(cx - ch.screenX, cy - ch.screenY);
      if (d < bestDist) {
        bestDist = d;
        bestChild = ch;
      }
    }

    if (bestChild) {
      this.launchPresentTo(bestChild);
      this.ripples[this.ripples.length - 1].hit = true;
      return true;
    }

    // Soft playful feedback when tapping sky/street
    Xmas.Audio.playMissTap();
    return false;
  };

  Game.prototype.collectShootingStar = function () {
    var st = this.shootingStar;
    if (!st) return;
    var bonus = 350;
    this.score += bonus;
    if (this.mode === 'classic') {
      this.timeLeft = Math.min(C.classicDuration, this.timeLeft + 5);
    }
    this.spawnSparkleBurst(st.x, st.y, st.z, [1.0, 0.94, 0.45], 28, 8.0);
    this.addPopup(
      st.screenX, st.screenY - 12,
      this.mode === 'classic' ? '★ +350  +5秒!' : '★ +350!',
      '#ffe86e', 1.25
    );
    Xmas.Audio.playStarBonus();
    this.shootingStar = null;
    this.nextStarTime = this.time + 18 + Math.random() * 10;
    if (this.cb.onHudUpdate) this.cb.onHudUpdate(this.getHudSnapshot());
  };

  Game.prototype.launchPresentTo = function (child) {
    child.state = 'targeted';
    var sleighWorldZ = -this.flyZ - 14.5;
    var startX = this.sleighX;
    var startY = this.sleighY + 0.4;
    var startZ = sleighWorldZ;

    var pal = C.giftPalettes[Math.floor(Math.random() * C.giftPalettes.length)];
    var dist = Math.hypot(child.x - startX, child.y - startY, child.z - startZ);
    var flightDur = Math.max(C.presentFlightMin, Math.min(C.presentFlightMax, dist / 46));

    // Gently bank Santa toward the throw side!
    this.sleighTargetX = Math.max(-2.1, Math.min(2.1, child.x * 0.30));
    this.throwAnim = 0.36;

    this.presents.push({
      startX: startX, startY: startY, startZ: startZ,
      targetChild: child,
      boxColor: child.isGold ? [1.0, 0.84, 0.22] : pal[0],
      ribbonColor: child.isGold ? [0.92, 0.16, 0.24] : pal[1],
      t: 0,
      dur: flightDur,
      spinX: (Math.random() * 2 + 2.5) * (Math.random() > 0.5 ? 1 : -1),
      spinY: (Math.random() * 3 + 3.0),
      arcHeight: 3.0 + Math.min(3.0, dist * 0.08),
      x: startX, y: startY, z: startZ,
      scale: child.isGold ? 1.15 : 0.92
    });

    this.spawnSparkleBurst(startX, startY, startZ, [1.0, 0.92, 0.55], 8, 3.6);
    Xmas.Audio.playThrow();
  };

  Game.prototype.completeDelivery = function (present) {
    var ch = present.targetChild;
    ch.state = 'happy';
    ch.happyTimer = 1.65;

    this.delivered++;
    this.combo++;
    if (this.combo > this.maxCombo) this.maxCombo = this.combo;
    this.comboTimer = C.comboWindow;

    var basePts = ch.isGold ? 250 : 100;
    var comboBonus = Math.min(this.combo - 1, 10) * 20;
    var earned = basePts + comboBonus;
    this.score += earned;

    // Sparkle celebration fireworks at the window!
    this.spawnSparkleBurst(ch.x, ch.y + 0.5, ch.z, [1.0, 0.88, 0.35], ch.isGold ? 30 : 18, ch.isGold ? 7.0 : 5.2);
    this.spawnSparkleBurst(ch.x, ch.y + 0.4, ch.z, present.boxColor, 12, 4.2);

    var label = '+' + earned;
    if (ch.isGold) label = '★ ' + label + '!';
    if (this.combo >= 3) label += '  ' + this.combo + 'コンボ';

    if (ch.screenVisible && this.mode !== 'ambient') {
      this.addPopup(
        ch.screenX, ch.screenY - 26,
        label,
        ch.isGold ? '#ffe866' : (this.combo >= 3 ? '#ffb9f0' : '#fff5b8'),
        ch.isGold ? 1.24 : (this.combo >= 3 ? 1.12 : 1.0)
      );
    }

    if (this.mode !== 'ambient') {
      Xmas.Audio.playDeliver(this.combo, ch.isGold);
    } else {
      // Gentle crystalline bell chime in Ambient Mode so it stays serene
      Xmas.Audio.playSleighBell(0.06);
    }
    if (this.cb.onHudUpdate) this.cb.onHudUpdate(this.getHudSnapshot());
  };

  Game.prototype.update = function (dt) {
    if (this.state === 'paused') return;

    this.time += dt;

    // Speed selection & progression
    var speed = C.cruiseSpeedRelax;
    if (this.state === 'title') {
      speed = 7.0;
    } else if (this.state === 'playing' && this.mode === 'classic') {
      var progress = 1.0 - (this.timeLeft / C.classicDuration);
      speed = C.cruiseSpeedClassic + (C.cruiseSpeedMax - C.cruiseSpeedClassic) * Math.max(0, Math.min(1, progress));
    } else if (this.state === 'playing' && this.mode === 'ambient') {
      speed = C.cruiseSpeedAmbient;
    } else if (this.state === 'finished') {
      speed = 5.5;
    }

    this.flyZ += speed * dt;

    // Cloud bank & Rudolph glowing red nose event state machine
    if (this.state === 'playing') {
      if (this.cloudPhase === 'clear') {
        this.cloudLevel = Math.max(0, this.cloudLevel - dt * 0.5);
        if (this.time >= this.nextCloudTime) {
          this.triggerCloudEvent();
        }
      } else if (this.cloudPhase === 'in') {
        this.cloudTimer += dt;
        var uIn = Math.min(1, this.cloudTimer / C.cloudFadeInSec);
        this.cloudLevel = uIn * uIn * (3 - 2 * uIn);
        if (!this.cloudNotified && uIn > 0.25) {
          this.cloudNotified = true;
          Xmas.Audio.playRudolphGlow();
          if (this.cb.onCloudEvent) this.cb.onCloudEvent(true);
        }
        if (uIn >= 1) {
          this.cloudPhase = 'hold';
          this.cloudTimer = 0;
        }
      } else if (this.cloudPhase === 'hold') {
        this.cloudTimer += dt;
        this.cloudLevel = 1.0;
        if (this.cloudTimer >= C.cloudHoldSec) {
          this.cloudPhase = 'out';
          this.cloudTimer = 0;
        }
      } else if (this.cloudPhase === 'out') {
        this.cloudTimer += dt;
        var uOut = Math.min(1, this.cloudTimer / C.cloudFadeOutSec);
        this.cloudLevel = 1.0 - (uOut * uOut * (3 - 2 * uOut));
        if (uOut >= 1) {
          this.cloudPhase = 'clear';
          this.cloudLevel = 0;
          this.nextCloudTime = this.time + C.cloudRepeatMin + Math.random() * (C.cloudRepeatMax - C.cloudRepeatMin);
          if (this.cb.onCloudEvent) this.cb.onCloudEvent(false);
        }
      }
    } else {
      this.cloudLevel = Math.max(0, this.cloudLevel - dt * 0.8);
    }

    // Update timer in classic mode & peeking children
    if (this.state === 'playing') {
      if (this.mode === 'classic') {
        this.timeLeft -= dt;
        if (this.timeLeft <= 0) {
          this.timeLeft = 0;
          this.state = 'finished';
          if (this.score > this.bestScore) {
            this.bestScore = this.score;
            this.saveBestScore(this.bestScore);
          }
          Xmas.Audio.stopMusic();
          Xmas.Audio.playFinish();
          if (this.cb.onFinish) this.cb.onFinish(this.getHudSnapshot());
        }
      }

      if (this.comboTimer > 0) {
        this.comboTimer -= dt;
        if (this.comboTimer <= 0) this.combo = 0;
      }

      // Periodically peek new children from upcoming houses
      var spawnRate = (this.mode === 'classic') ? 2.45 : (this.mode === 'ambient' ? 1.45 : 1.25);
      if (Math.random() < dt * spawnRate) {
        this.trySpawnChild(false);
      }

      // Ambient mode: Santa autonomously delivers presents forever!
      if (this.mode === 'ambient') {
        this.ambientThrowTimer -= dt;
        if (this.ambientThrowTimer <= 0) {
          var targetAuto = null;
          var bestZ = -Infinity;
          var curZ = -this.flyZ;
          for (var ai = 0; ai < this.children.length; ai++) {
            var ac = this.children[ai];
            if (ac.state === 'waiting' && ac.z < curZ - 18 && ac.z > curZ - 58 && ac.z > bestZ) {
              bestZ = ac.z;
              targetAuto = ac;
            }
          }
          if (targetAuto) {
            this.launchPresentTo(targetAuto);
            this.ambientThrowTimer = 0.95 + Math.random() * 0.65;
          } else {
            this.ambientThrowTimer = 0.45;
          }
        }
      }

      // Shooting star bonus event
      if (!this.shootingStar && this.time >= this.nextStarTime) {
        var fromLeft = Math.random() > 0.5;
        this.shootingStar = {
          x: fromLeft ? -28 : 28,
          y: 19 + Math.random() * 6,
          z: -this.flyZ - 64,
          vx: fromLeft ? 10.5 : -10.5,
          vy: -1.1,
          screenX: -999,
          screenY: -999,
          screenVisible: false
        };
      }
    }

    // Stream town segments endlessly ahead & cull passed ones
    while (this.segments.length > 0 && this.segments[0].z > -this.flyZ + C.visibleSegmentsBehind * C.segmentLength) {
      this.segments.shift();
      this.spawnSegment();
    }

    // Gentle weaving motion for Santa's sleigh
    var targetBaseX = (this.state === 'playing') ? this.sleighTargetX : Math.sin(this.time * 0.45) * 1.4;
    if (this.state === 'playing') {
      this.sleighTargetX *= Math.pow(0.28, dt);
    }
    var prevX = this.sleighX;
    this.sleighX += (targetBaseX - this.sleighX) * Math.min(1, dt * 3.8);
    var vx = (this.sleighX - prevX) / Math.max(dt, 0.001);
    this.sleighRoll += (-vx * 0.055 - this.sleighRoll) * Math.min(1, dt * 6.0);
    var baseSleighY = (this.state === 'title' && !this.isPortrait) ? 7.3 : 6.2;
    this.sleighY = baseSleighY + Math.sin(this.time * 2.1) * 0.34;
    if (this.throwAnim > 0) this.throwAnim = Math.max(0, this.throwAnim - dt);

    // Emit magical golden stardust trail behind sleigh runners
    var sleighZ = -this.flyZ - 14.5;
    this.trailAccum += dt;
    if (this.trailAccum >= 0.03) {
      this.trailAccum = 0;
      for (var side = -1; side <= 1; side += 2) {
        if (this.fx.length >= this.fxMax) this.fx.shift();
        this.fx.push({
          x: this.sleighX + side * 0.65 + (Math.random() - 0.5) * 0.16,
          y: this.sleighY - 0.35 + (Math.random() - 0.5) * 0.12,
          z: sleighZ + 1.55,
          vx: (Math.random() - 0.5) * 0.4,
          vy: -0.25 + (Math.random() - 0.5) * 0.3,
          vz: 1.5,
          r: 1.0, g: 0.88 + Math.random() * 0.12, b: 0.42 + Math.random() * 0.28,
          size: 26 + Math.random() * 28,
          life: 0.65,
          maxLife: 0.65,
          gravity: 0.4
        });
      }
    }

    // Update peeking children
    for (var i = this.children.length - 1; i >= 0; i--) {
      var ch = this.children[i];
      ch.age += dt;
      ch.popScale = Math.min(1, ch.popScale + dt * 6.0);

      if (ch.state === 'happy') {
        ch.happyTimer -= dt;
        if (ch.happyTimer <= 0 || ch.z > -this.flyZ - 1.5) {
          this.children.splice(i, 1);
        }
      } else if (ch.state === 'waiting') {
        if (ch.age >= ch.maxAge || ch.z > -this.flyZ - 6.0) {
          // Missed child — close window gently
          if (ch.z <= -this.flyZ - 6.0 && this.state === 'playing' && this.mode === 'classic') {
            this.combo = 0;
          }
          this.children.splice(i, 1);
        }
      } else if (ch.z > -this.flyZ + 2.0) {
        this.children.splice(i, 1);
      }
    }

    // Update flying presents
    for (var p = this.presents.length - 1; p >= 0; p--) {
      var pr = this.presents[p];
      pr.t += dt;
      var u = Math.min(1, pr.t / pr.dur);
      var chTarget = pr.targetChild;
      pr.x = pr.startX + (chTarget.x - pr.startX) * u;
      pr.z = pr.startZ + (chTarget.z - pr.startZ) * u;
      var linY = pr.startY + (chTarget.y + 0.35 - pr.startY) * u;
      pr.y = linY + 4 * pr.arcHeight * u * (1 - u);

      // Present ribbon trail sparkle
      if (Math.random() < 0.65) {
        if (this.fx.length >= this.fxMax) this.fx.shift();
        this.fx.push({
          x: pr.x, y: pr.y, z: pr.z,
          vx: (Math.random() - 0.5) * 0.6,
          vy: (Math.random() - 0.5) * 0.6,
          vz: (Math.random() - 0.5) * 0.6,
          r: pr.ribbonColor[0], g: pr.ribbonColor[1], b: pr.ribbonColor[2],
          size: 24 + Math.random() * 20,
          life: 0.35, maxLife: 0.35, gravity: 0.2
        });
      }

      if (u >= 1) {
        this.completeDelivery(pr);
        this.presents.splice(p, 1);
      }
    }

    // Update shooting star
    if (this.shootingStar) {
      var st = this.shootingStar;
      st.x += st.vx * dt;
      st.y += st.vy * dt;
      st.z = -this.flyZ - 64;
      if (Math.random() < 0.85) {
        if (this.fx.length >= this.fxMax) this.fx.shift();
        this.fx.push({
          x: st.x, y: st.y, z: st.z,
          vx: -st.vx * 0.15, vy: 0.4, vz: 0,
          r: 1.0, g: 0.96, b: 0.58,
          size: 40 + Math.random() * 35,
          life: 0.48, maxLife: 0.48, gravity: 0
        });
      }
      if (Math.abs(st.x) > 36) {
        this.shootingStar = null;
        this.nextStarTime = this.time + 15 + Math.random() * 10;
      }
    }

    // Update snowfall wrapped around camera
    var zMin = -this.flyZ - 102;
    var zMax = -this.flyZ + 14;
    for (var s = 0; s < this.snowCount; s++) {
      var si = s * 3;
      this.snowPos[si + 0] += (this.snowVel[si + 0] + Math.sin(this.time * 0.9 + s) * 0.45) * dt;
      this.snowPos[si + 1] += this.snowVel[si + 1] * dt;
      this.snowPos[si + 2] += this.snowVel[si + 2] * dt;

      if (this.snowPos[si + 1] < 0) {
        this.snowPos[si + 1] = 24 + Math.random() * 5;
        this.snowPos[si + 0] = (Math.random() - 0.5) * 60;
      }
      if (this.snowPos[si + 2] > zMax) {
        this.snowPos[si + 2] = zMin + Math.random() * 14;
        this.snowPos[si + 0] = (Math.random() - 0.5) * 60;
      } else if (this.snowPos[si + 2] < zMin) {
        this.snowPos[si + 2] = zMax - 2;
      }
    }

    // Update burst/trail fx particles
    for (var f = this.fx.length - 1; f >= 0; f--) {
      var fp = this.fx[f];
      fp.life -= dt;
      if (fp.life <= 0) {
        this.fx.splice(f, 1);
        continue;
      }
      fp.vy -= fp.gravity * dt;
      fp.x += fp.vx * dt;
      fp.y += fp.vy * dt;
      fp.z += fp.vz * dt;
    }

    // Emit occasional cozy chimney smoke
    if (this.smoke.length < this.smokeMax && Math.random() < dt * 11 && this.segments.length > 2) {
      var segSm = this.segments[Math.floor(Math.random() * Math.min(8, this.segments.length))];
      if (segSm.buildings.length > 0) {
        var bs = segSm.buildings[Math.floor(Math.random() * segSm.buildings.length)];
        if (bs.hasChimney) {
          this.smoke.push({
            x: bs.x,
            y: bs.h + bs.roofH + 0.9,
            z: bs.z + bs.chimneyOffset,
            vx: 0.35 + Math.random() * 0.25,
            vy: 1.45 + Math.random() * 0.5,
            vz: 0.2,
            life: 2.2,
            maxLife: 2.2,
            size: 55
          });
        }
      }
    }
    for (var sm = this.smoke.length - 1; sm >= 0; sm--) {
      var spk = this.smoke[sm];
      spk.life -= dt;
      if (spk.life <= 0) {
        this.smoke.splice(sm, 1);
        continue;
      }
      spk.x += spk.vx * dt;
      spk.y += spk.vy * dt;
      spk.z += spk.vz * dt;
      spk.size += 36 * dt;
    }

    // Spawn & move rolling dark cloud wisps during Rudolph red-nose event
    if (this.cloudLevel > 0.08 && this.cloudWisps.length < this.cloudWispMax && Math.random() < dt * 16 * this.cloudLevel) {
      this.cloudWisps.push({
        x: (Math.random() - 0.5) * 32,
        y: 3.5 + Math.random() * 11,
        z: -this.flyZ - 42 - Math.random() * 24,
        vx: (Math.random() - 0.5) * 1.4,
        vy: (Math.random() - 0.5) * 0.4,
        vz: 1.8 + Math.random() * 2.5,
        life: 3.2 + Math.random() * 1.5,
        maxLife: 4.0,
        size: 150 + Math.random() * 160
      });
    }
    for (var cw = this.cloudWisps.length - 1; cw >= 0; cw--) {
      var w = this.cloudWisps[cw];
      w.life -= dt;
      if (w.life <= 0 || w.z > -this.flyZ + 6) {
        this.cloudWisps.splice(cw, 1);
        continue;
      }
      w.x += w.vx * dt;
      w.y += w.vy * dt;
      w.z += w.vz * dt;
    }

    // Update 2D screen popups & ripples
    for (var po = this.popups.length - 1; po >= 0; po--) {
      var pp = this.popups[po];
      pp.life -= dt;
      pp.y += pp.vy * dt;
      pp.vy *= 0.94;
      if (pp.life <= 0) this.popups.splice(po, 1);
    }
    for (var ri = this.ripples.length - 1; ri >= 0; ri--) {
      var rp = this.ripples[ri];
      rp.life -= dt;
      if (rp.life <= 0) this.ripples.splice(ri, 1);
    }

    if (this.state === 'playing' && this.cb.onHudTick) {
      this.cb.onHudTick(this.getHudSnapshot());
    }
  };

  // --- 3D Drawing Helpers ---

  Game.prototype.drawSantaSleigh = function (r, x, y, z, roll) {
    var m = r.meshes;
    var wtex = r.textures.white;
    var bob = Math.sin(this.time * 4.5) * 0.08;

    // 1) Golden curved runners
    for (var s = -1; s <= 1; s += 2) {
      r.drawMesh(m.box, wtex, x + s * 0.72, y - 0.52, z, 0, 0, roll, 0.09, 0.08, 3.0, [0.95, 0.76, 0.24], [0.22, 0.14, 0.0], 1, 60);
      // Runner curled front tip
      r.drawMesh(m.box, wtex, x + s * 0.72, y - 0.30, z - 1.55, 0.85, 0, roll, 0.09, 0.08, 0.62, [0.95, 0.76, 0.24], [0.22, 0.14, 0.0], 1, 60);
      // Vertical struts
      r.drawMesh(m.box, wtex, x + s * 0.72, y - 0.28, z - 0.7, 0, 0, roll, 0.07, 0.45, 0.10, [0.90, 0.70, 0.20]);
      r.drawMesh(m.box, wtex, x + s * 0.72, y - 0.28, z + 0.7, 0, 0, roll, 0.07, 0.45, 0.10, [0.90, 0.70, 0.20]);
    }

    // 2) Crimson sleigh body
    r.drawMesh(m.box, wtex, x, y + 0.12, z, 0, 0, roll, 1.52, 0.78, 2.35, [0.80, 0.09, 0.15], [0.06, 0.0, 0.0], 1, 44);
    // Gold trim rails
    r.drawMesh(m.box, wtex, x, y + 0.54, z, 0, 0, roll, 1.60, 0.09, 2.42, [0.98, 0.80, 0.26], [0.18, 0.12, 0.0], 1, 70);
    // Curved high backrest
    r.drawMesh(m.box, wtex, x, y + 0.72, z + 1.12, -0.25, 0, roll, 1.56, 0.88, 0.22, [0.76, 0.08, 0.13]);
    // Front curved cowl
    r.drawMesh(m.box, wtex, x, y + 0.45, z - 1.15, 0.35, 0, roll, 1.48, 0.62, 0.26, [0.84, 0.11, 0.16]);

    // Front glowing golden lantern!
    var lanEm = [1.0, 0.82, 0.34];
    r.drawMesh(m.sphere, wtex, x, y + 0.74, z - 1.32, 0, 0, 0, 0.30, 0.34, 0.30, [1.0, 0.94, 0.68], lanEm);

    // 3) Overflowing burlap sack packed with colorful presents
    r.drawMesh(m.sphere, wtex, x + 0.05, y + 0.82, z + 0.62, 0, 0, roll, 1.20, 1.02, 1.02, [0.74, 0.55, 0.36]);
    r.drawMesh(m.box, wtex, x - 0.28, y + 1.18, z + 0.45, 0.2, 0.4, 0.1, 0.42, 0.42, 0.42, [0.14, 0.62, 0.36]);
    r.drawMesh(m.box, wtex, x + 0.32, y + 1.22, z + 0.62, -0.1, 0.7, -0.2, 0.38, 0.38, 0.38, [0.95, 0.78, 0.20]);
    r.drawMesh(m.box, wtex, x + 0.02, y + 1.34, z + 0.80, 0.1, -0.4, 0.15, 0.36, 0.36, 0.36, [0.22, 0.46, 0.90]);

    // 4) Cute Santa Claus!
    var sy = y + 0.86 + bob * 0.6;
    var sz = z - 0.15;
    // Coat torso
    r.drawMesh(m.cylinder, wtex, x, sy + 0.22, sz, 0, 0, roll, 0.72, 0.82, 0.64, [0.88, 0.12, 0.16]);
    // White fur collar
    r.drawMesh(m.sphere, wtex, x, sy + 0.62, sz, 0, 0, roll, 0.74, 0.24, 0.66, [0.97, 0.97, 0.99]);
    // Head
    r.drawMesh(m.sphere, wtex, x, sy + 0.88, sz, 0, 0, roll, 0.52, 0.50, 0.50, [0.98, 0.80, 0.68]);
    // Fluffy white beard
    r.drawMesh(m.sphere, wtex, x, sy + 0.72, sz - 0.14, 0, 0, roll, 0.50, 0.34, 0.36, [0.98, 0.98, 1.0]);
    // Red pointed Santa hat + white rim + bobbing pom-pom
    r.drawMesh(m.sphere, wtex, x, sy + 1.08, sz, 0, 0, roll, 0.58, 0.20, 0.56, [0.98, 0.98, 1.0]);
    r.drawMesh(m.cone, wtex, x, sy + 1.12, sz + 0.04, -0.45, 0, roll - 0.12, 0.52, 0.72, 0.52, [0.90, 0.12, 0.16]);
    r.drawMesh(m.sphere, wtex, x + 0.06, sy + 1.66, sz + 0.32, 0, 0, 0, 0.18, 0.18, 0.18, [0.99, 0.99, 1.0]);

    // Waving / throwing arm!
    var wave = this.throwAnim > 0
      ? -2.2 + (1 - this.throwAnim / 0.36) * 1.4
      : -1.15 + Math.sin(this.time * 5.0) * 0.32;
    r.drawMesh(m.cylinder, wtex, x + 0.44, sy + 0.52, sz - 0.12, wave, 0, -0.45, 0.22, 0.62, 0.22, [0.88, 0.12, 0.16]);
    r.drawMesh(m.sphere, wtex, x + 0.54, sy + 0.74, sz - 0.32, 0, 0, 0, 0.20, 0.20, 0.20, [0.98, 0.98, 1.0]);

    // 5) Reindeer team (4 reindeer in 2 pairs!) + golden reins
    var reindeerOffsets = [
      { ox: -0.78, oz: -3.8, phase: 0.0, lead: false },
      { ox:  0.78, oz: -3.8, phase: 1.5, lead: false },
      { ox: -0.74, oz: -6.5, phase: 2.2, lead: true },  // Rudolph!
      { ox:  0.74, oz: -6.5, phase: 3.7, lead: false }
    ];

    for (var i = 0; i < reindeerOffsets.length; i++) {
      var ro = reindeerOffsets[i];
      var rx = x + ro.ox + Math.sin(this.time * 1.8 + ro.phase) * 0.06;
      var ry = y + 0.18 + Math.sin(this.time * 6.5 + ro.phase) * 0.18;
      var rz = z + ro.oz;
      var stride = Math.sin(this.time * 11.0 + ro.phase) * 0.55;

      // Golden glowing harness line back to sleigh / previous pair
      r.drawMesh(
        m.box, wtex,
        (x + ro.ox * 0.5 + rx) * 0.5,
        ry + 0.24,
        rz + 1.35,
        0, 0, 0, 0.04, 0.04, 2.75,
        [1.0, 0.84, 0.32], [0.42, 0.30, 0.04]
      );

      // Body
      r.drawMesh(m.box, wtex, rx, ry, rz, 0, 0, 0, 0.54, 0.54, 1.28, [0.56, 0.36, 0.22]);
      // White fluffy tail
      r.drawMesh(m.sphere, wtex, rx, ry + 0.14, rz + 0.68, 0, 0, 0, 0.22, 0.22, 0.22, [0.95, 0.92, 0.88]);
      // Neck & head
      r.drawMesh(m.box, wtex, rx, ry + 0.44, rz - 0.54, 0.42, 0, 0, 0.30, 0.58, 0.30, [0.52, 0.33, 0.19]);
      r.drawMesh(m.box, wtex, rx, ry + 0.72, rz - 0.78, 0.1, 0, 0, 0.34, 0.32, 0.56, [0.58, 0.38, 0.24]);
      // Festive red collar with gold bell
      r.drawMesh(m.box, wtex, rx, ry + 0.34, rz - 0.48, 0.42, 0, 0, 0.36, 0.12, 0.36, [0.90, 0.14, 0.18]);
      // Antlers
      for (var as = -1; as <= 1; as += 2) {
        r.drawMesh(m.box, wtex, rx + as * 0.22, ry + 1.05, rz - 0.66, -0.25, 0, as * -0.42, 0.06, 0.52, 0.06, [0.78, 0.68, 0.52]);
        r.drawMesh(m.box, wtex, rx + as * 0.34, ry + 1.18, rz - 0.72, -0.25, 0, as * -0.95, 0.05, 0.26, 0.05, [0.78, 0.68, 0.52]);
      }
      // Lead reindeer glowing RED NOSE! (cute bright cherry with warm storybook sparkle)
      if (ro.lead) {
        var nosePulse = 1.0 + Math.sin(this.time * 6.0) * 0.10;
        var nScale = (0.20 + this.cloudLevel * 0.11) * nosePulse;
        var nEmBoost = 1.0 + this.cloudLevel * 0.55;
        this.rudolphPos[0] = rx;
        this.rudolphPos[1] = ry + 0.72;
        this.rudolphPos[2] = rz - 1.10;
        r.drawMesh(
          m.sphere, wtex, rx, ry + 0.72, rz - 1.10, 0, 0, 0,
          nScale, nScale, nScale,
          [1.0, 0.30, 0.28], [1.0 * nEmBoost, 0.36 * nEmBoost, 0.28 * nEmBoost]
        );
      } else {
        r.drawMesh(m.sphere, wtex, rx, ry + 0.72, rz - 1.08, 0, 0, 0, 0.13, 0.13, 0.13, [0.16, 0.11, 0.09]);
      }

      // Galloping legs
      r.drawMesh(m.box, wtex, rx - 0.18, ry - 0.44, rz - 0.42, stride, 0, 0, 0.12, 0.62, 0.12, [0.46, 0.29, 0.17]);
      r.drawMesh(m.box, wtex, rx + 0.18, ry - 0.44, rz - 0.42, -stride * 0.85, 0, 0, 0.12, 0.62, 0.12, [0.46, 0.29, 0.17]);
      r.drawMesh(m.box, wtex, rx - 0.18, ry - 0.44, rz + 0.42, -stride, 0, 0, 0.12, 0.62, 0.12, [0.46, 0.29, 0.17]);
      r.drawMesh(m.box, wtex, rx + 0.18, ry - 0.44, rz + 0.42, stride * 0.85, 0, 0, 0.12, 0.62, 0.12, [0.46, 0.29, 0.17]);
    }
  };

  Game.prototype.drawPineTree = function (r, x, z, scale) {
    var m = r.meshes;
    var wt = r.textures.white;
    r.drawMesh(m.cylinder, wt, x, 0.8 * scale, z, 0, 0, 0, 0.45 * scale, 1.6 * scale, 0.45 * scale, [0.36, 0.22, 0.14]);
    r.drawMesh(m.cone, wt, x, 1.3 * scale, z, 0, 0, 0, 2.8 * scale, 2.6 * scale, 2.8 * scale, [0.12, 0.34, 0.24]);
    r.drawMesh(m.cone, wt, x, 2.6 * scale, z, 0, 0.4, 0, 2.2 * scale, 2.4 * scale, 2.2 * scale, [0.14, 0.38, 0.26]);
    r.drawMesh(m.cone, wt, x, 3.8 * scale, z, 0, 0.8, 0, 1.6 * scale, 2.1 * scale, 1.6 * scale, [0.85, 0.92, 0.98]);
  };

  Game.prototype.drawDecoratedTree = function (r, x, z) {
    var m = r.meshes;
    var wt = r.textures.white;
    // Giant town-square Christmas tree!
    r.drawMesh(m.cylinder, wt, x, 1.2, z, 0, 0, 0, 0.9, 2.4, 0.9, [0.34, 0.20, 0.12]);
    r.drawMesh(m.coneFine, wt, x, 1.6, z, 0, 0, 0, 5.4, 4.2, 5.4, [0.09, 0.36, 0.22]);
    r.drawMesh(m.coneFine, wt, x, 3.9, z, 0, 0.5, 0, 4.3, 3.8, 4.3, [0.11, 0.42, 0.25]);
    r.drawMesh(m.coneFine, wt, x, 6.0, z, 0, 1.0, 0, 3.1, 3.2, 3.1, [0.13, 0.48, 0.28]);
    r.drawMesh(m.coneFine, wt, x, 7.6, z, 0, 0.2, 0, 1.9, 2.6, 1.9, [0.18, 0.52, 0.32]);

    // Glowing golden star topper
    var pulse = 0.85 + Math.sin(this.time * 5.0) * 0.25;
    r.drawMesh(m.sphere, wt, x, 10.4, z, 0, 0, 0, 0.95 * pulse, 0.95 * pulse, 0.95 * pulse, [1.0, 0.92, 0.36], [1.0, 0.82, 0.18]);

    // Twinkling ornaments spiraling around tree
    var ornCols = [[1.0, 0.2, 0.24], [1.0, 0.85, 0.22], [0.25, 0.72, 1.0], [1.0, 0.42, 0.82]];
    for (var i = 0; i < 12; i++) {
      var frac = i / 12;
      var ang = frac * Math.PI * 5.0 + this.time * 0.4;
      var rad = 2.4 * (1 - frac * 0.72);
      var oy = 2.2 + frac * 6.8;
      var oc = ornCols[i % ornCols.length];
      var tw = 0.5 + 0.5 * Math.sin(this.time * 4.0 + i * 1.4);
      r.drawMesh(
        m.sphere, wt,
        x + Math.cos(ang) * rad, oy, z + Math.sin(ang) * rad,
        0, 0, 0, 0.34, 0.34, 0.34,
        oc, [oc[0] * tw, oc[1] * tw, oc[2] * tw]
      );
    }
  };

  Game.prototype.drawChurch = function (r, x, z) {
    var m = r.meshes;
    var stone = r.textures.stone;
    var wt = r.textures.white;
    // Main nave
    r.drawMesh(m.box, stone, x, 4.8, z, 0, 0, 0, 6.4, 9.6, 8.0, [0.76, 0.78, 0.86]);
    r.drawMesh(m.roof, wt, x, 9.6, z, 0, 0, 0, 7.0, 3.6, 8.4, [0.88, 0.93, 0.99]);
    // Tall Gothic bell tower + snowy spire
    r.drawMesh(m.box, stone, x + 1.2, 8.8, z + 2.2, 0, 0, 0, 3.8, 17.6, 3.8, [0.80, 0.82, 0.90]);
    r.drawMesh(m.cone, wt, x + 1.2, 17.6, z + 2.2, 0, 0.78, 0, 4.3, 8.8, 4.3, [0.24, 0.30, 0.44]);
    // Clock face glowing softly warm amber
    r.drawMesh(m.sphere, wt, x + 3.15, 14.2, z + 2.2, 0, 0, 0, 0.25, 1.5, 1.5, [1.0, 0.94, 0.72], [0.85, 0.68, 0.25]);
    // Glowing stained-glass rose window facing the street
    r.drawMesh(m.sphere, wt, x + 3.25, 6.8, z - 1.2, 0, 0, 0, 0.28, 2.2, 2.2, [1.0, 0.82, 0.45], [0.95, 0.56, 0.18]);
    // Golden cross at spire apex
    r.drawMesh(m.box, wt, x + 1.2, 26.8, z + 2.2, 0, 0, 0, 0.18, 1.5, 0.18, [1.0, 0.86, 0.32], [0.8, 0.62, 0.15]);
    r.drawMesh(m.box, wt, x + 1.2, 27.1, z + 2.2, 0, 0, 0, 0.18, 0.18, 0.95, [1.0, 0.86, 0.32], [0.8, 0.62, 0.15]);
  };

  Game.prototype.drawChild = function (r, ch) {
    var m = r.meshes;
    var wt = r.textures.white;
    var sc = ch.popScale;
    var happyBounce = ch.state === 'happy' ? Math.abs(Math.sin(this.time * 12.0)) * 0.48 : 0;
    var cx = ch.x;
    var cy = ch.y + happyBounce;
    var cz = ch.z;

    // Warm golden lit window alcove directly behind the child!
    var glowPulse = ch.isGold ? (0.85 + 0.25 * Math.sin(this.time * 7.0)) : 0.72;
    var alcoveCol = ch.isGold ? [1.0, 0.90, 0.42] : [1.0, 0.84, 0.44];
    var alcoveEm = ch.isGold ? [1.0 * glowPulse, 0.78 * glowPulse, 0.16] : [0.92 * glowPulse, 0.58 * glowPulse, 0.14];
    r.drawMesh(m.box, wt, cx + ch.side * 0.46, ch.y + 0.35, cz, 0, 0, 0, 0.18, 1.65, 1.38, alcoveCol, alcoveEm);
    // Snowy window sill
    r.drawMesh(m.box, wt, cx, ch.y - 0.50, cz, 0, 0, 0, 0.95, 0.18, 1.56, [0.92, 0.96, 1.0]);

    // Child torso (winter coat / sweater)
    r.drawMesh(m.cylinder, wt, cx, cy - 0.08, cz, 0, 0, 0, 0.56 * sc, 0.72 * sc, 0.56 * sc, ch.outfit);
    // Cozy knit scarf
    r.drawMesh(m.sphere, wt, cx, cy + 0.28, cz, 0, 0, 0, 0.58 * sc, 0.22 * sc, 0.58 * sc, [0.98, 0.96, 0.92]);
    // Cute head
    r.drawMesh(m.sphere, wt, cx, cy + 0.62, cz, 0, 0, 0, 0.54 * sc, 0.52 * sc, 0.52 * sc, [0.99, 0.84, 0.72], [0.18, 0.12, 0.08]);
    // Rosy winter hat + pom-pom
    r.drawMesh(m.cone, wt, cx, cy + 0.84, cz, 0, 0, ch.side * 0.14, 0.56 * sc, 0.52 * sc, 0.56 * sc, ch.outfit, ch.isGold ? [0.55, 0.42, 0.06] : [0.05, 0.05, 0.05]);
    r.drawMesh(m.sphere, wt, cx - ch.side * 0.06, cy + 1.34, cz, 0, 0, 0, 0.18 * sc, 0.18 * sc, 0.18 * sc, [1.0, 1.0, 1.0], ch.isGold ? [0.85, 0.72, 0.18] : [0, 0, 0]);

    // Eager waving arm(s)!
    var waveAng = Math.sin(this.time * 9.5 + ch.wavePhase) * 0.52;
    r.drawMesh(m.box, wt, cx - ch.side * 0.18, cy + 0.44, cz - 0.36, 0.3 + waveAng, 0, 0, 0.18 * sc, 0.56 * sc, 0.18 * sc, ch.outfit);
    r.drawMesh(m.sphere, wt, cx - ch.side * 0.18, cy + 0.74, cz - 0.44, 0, 0, 0, 0.18 * sc, 0.18 * sc, 0.18 * sc, [0.98, 0.98, 1.0]);

    if (ch.state === 'happy') {
      // Raise BOTH hands cheering!
      r.drawMesh(m.box, wt, cx - ch.side * 0.18, cy + 0.46, cz + 0.36, -0.35 - waveAng, 0, 0, 0.18 * sc, 0.56 * sc, 0.18 * sc, ch.outfit);
      r.drawMesh(m.sphere, wt, cx - ch.side * 0.18, cy + 0.76, cz + 0.44, 0, 0, 0, 0.18 * sc, 0.18 * sc, 0.18 * sc, [0.98, 0.98, 1.0]);
    }
  };

  Game.prototype.drawPresent = function (r, pr) {
    var m = r.meshes;
    var wt = r.textures.white;
    var rx = pr.t * pr.spinX;
    var ry = pr.t * pr.spinY;
    var sc = pr.scale;
    // Box body
    r.drawMesh(m.box, wt, pr.x, pr.y, pr.z, rx, ry, 0, 0.85 * sc, 0.85 * sc, 0.85 * sc, pr.boxColor, [0.18, 0.12, 0.04], 1, 50);
    // Crossed glowing ribbon bands
    r.drawMesh(m.box, wt, pr.x, pr.y, pr.z, rx, ry, 0, 0.90 * sc, 0.89 * sc, 0.22 * sc, pr.ribbonColor, [0.35, 0.28, 0.08], 1, 80);
    r.drawMesh(m.box, wt, pr.x, pr.y, pr.z, rx, ry, 0, 0.22 * sc, 0.89 * sc, 0.90 * sc, pr.ribbonColor, [0.35, 0.28, 0.08], 1, 80);
  };

  Game.prototype.render = function () {
    var r = this.renderer;
    var m = r.meshes;
    var tex = r.textures;

    // Adaptive camera for BOTH landscape (PC/iPad) and portrait (iPhone/Android)
    var sleighZ = -this.flyZ - 14.5;
    var fovDeg = this.isPortrait ? 68 : 52;
    var camBack = this.isPortrait ? 13.8 : 11.2;
    var camHeight = this.isPortrait ? 10.6 : 9.4;
    var eye = [this.sleighX * 0.28, camHeight, sleighZ + camBack];
    var target = [this.sleighX * 0.22, 4.2, sleighZ - 26.0];
    var lanternPos = [this.sleighX, this.sleighY + 0.7, sleighZ - 1.5];
    var rudolphLightPos = [
      this.sleighX - 0.74,
      this.sleighY + 0.90,
      sleighZ - 7.6
    ];
    var rudolphPower = 0.25 + this.cloudLevel * (1.75 + Math.sin(this.time * 5.0) * 0.16);

    r.beginFrame(this.time, eye, target, fovDeg, lanternPos, rudolphLightPos, this.cloudLevel, rudolphPower);

    // 1) Draw endless town segments
    for (var i = 0; i < this.segments.length; i++) {
      var seg = this.segments[i];

      // Cobblestone snowy street
      r.drawMesh(m.planeRoad, tex.cobble, 0, 0, seg.z, 0, 0, 0, C.streetHalfWidth * 2 + 1.2, 1, C.segmentLength + 0.08, [0.95, 0.97, 1.0]);

      // Outer snowfields left & right
      r.drawMesh(m.plane, tex.snow, -(C.streetHalfWidth + 18), -0.04, seg.z, 0, 0, 0, 36, 1, C.segmentLength + 0.1, [0.88, 0.93, 1.0]);
      r.drawMesh(m.plane, tex.snow, +(C.streetHalfWidth + 18), -0.04, seg.z, 0, 0, 0, 36, 1, C.segmentLength + 0.1, [0.88, 0.93, 1.0]);

      // Distant snowy alpine hills on far flanks
      r.drawMesh(m.cone, tex.white, -34, -0.5, seg.z, 0, 0.4, 0, 22, 14 + (Math.abs(seg.idx) % 3) * 4, 18, [0.64, 0.74, 0.90]);
      r.drawMesh(m.cone, tex.white, +34, -0.5, seg.z, 0, 0.9, 0, 22, 12 + (Math.abs(seg.idx + 1) % 3) * 5, 18, [0.60, 0.72, 0.88]);

      // Half-timbered medieval houses
      for (var j = 0; j < seg.buildings.length; j++) {
        var b = seg.buildings[j];
        var fTex = tex.facades[b.paletteIdx];
        var rTex = tex.roofs[b.paletteIdx];

        // House body (subtle warm tint so windows feel alive)
        r.drawMesh(m.box, fTex, b.x, b.y, b.z, 0, b.side > 0 ? -Math.PI * 0.5 : Math.PI * 0.5, 0, b.w, b.h, b.d, [1.0, 0.98, 0.94], [0.06, 0.04, 0.02]);

        // Steep gabled snow-laden roof (ridge along street Z axis)
        r.drawMesh(m.roof, rTex, b.x, b.h, b.z, 0, 0, 0, b.d + 0.95, b.roofH, b.w + 0.75, [0.96, 0.98, 1.0]);

        // Chimney
        if (b.hasChimney) {
          r.drawMesh(m.box, tex.stone, b.x, b.h + b.roofH * 0.72, b.z + b.chimneyOffset, 0, 0, 0, 0.85, 2.1, 0.85, [0.75, 0.72, 0.76]);
        }
      }

      // Special medieval landmarks!
      if (seg.special === 'tree_square') {
        this.drawDecoratedTree(r, C.streetHalfWidth + 4.8, seg.z + 2.8);
      } else if (seg.special === 'church') {
        this.drawChurch(r, -(C.streetHalfWidth + 5.8), seg.z);
      } else if (seg.special === 'market') {
        // Cozy striped wooden Christmas market stall on sidewalk
        r.drawMesh(m.box, tex.white, C.streetHalfWidth - 1.35, 0.65, seg.z, 0, 0, 0, 1.6, 1.3, 2.8, [0.48, 0.30, 0.18]);
        r.drawMesh(m.box, tex.white, C.streetHalfWidth - 1.4, 2.15, seg.z, 0, 0, 0.18, 2.0, 0.18, 3.2, [0.88, 0.16, 0.22]);
        r.drawMesh(m.box, tex.white, C.streetHalfWidth - 1.4, 1.45, seg.z, 0, 0, 0, 0.65, 0.6, 2.2, [1.0, 0.86, 0.44], [0.82, 0.56, 0.14]);
      }

      // Festive overhead string light garlands spanning the cobblestone lane
      if (seg.garland) {
        var gCount = 7;
        for (var g = 0; g < gCount; g++) {
          var t = (g + 0.5) / gCount;
          var gx = (t - 0.5) * (C.streetHalfWidth * 1.92);
          var sag = Math.sin(t * Math.PI) * 1.1;
          var gy = 7.4 - sag;
          var gCol = (g % 2 === 0) ? [1.0, 0.88, 0.42] : [1.0, 0.42, 0.42];
          if (g % 3 === 0) gCol = [0.45, 0.92, 0.62];
          var tw = 0.65 + 0.35 * Math.sin(this.time * 3.8 + g + seg.idx);
          r.drawMesh(m.sphere, tex.white, gx, gy, seg.z, 0, 0, 0, 0.26, 0.26, 0.26, gCol, [gCol[0] * tw, gCol[1] * tw, gCol[2] * tw]);
        }
      }

      // Warm wrought-iron streetlamps
      for (var l = 0; l < seg.lamps.length; l++) {
        var lp = seg.lamps[l];
        r.drawMesh(m.cylinder, tex.white, lp.x, 1.65, lp.z, 0, 0, 0, 0.14, 3.3, 0.14, [0.16, 0.18, 0.22]);
        r.drawMesh(m.sphere, tex.white, lp.x, 3.45, lp.z, 0, 0, 0, 0.44, 0.52, 0.44, [1.0, 0.92, 0.66], [0.95, 0.72, 0.26]);
        // Warm glow pool on snowy cobblestone beneath lamp
        r.drawMesh(m.plane, tex.white, lp.x, 0.03, lp.z, 0, 0, 0, 2.8, 1, 2.8, [1.0, 0.80, 0.42], [0.45, 0.28, 0.06], 0.22);
      }

      // Snow-dusted pine trees
      for (var tr = 0; tr < seg.trees.length; tr++) {
        var tree = seg.trees[tr];
        this.drawPineTree(r, tree.x, tree.z, tree.scale);
      }
    }

    // 2) Draw peeking children in glowing windows
    for (var ci = 0; ci < this.children.length; ci++) {
      this.drawChild(r, this.children[ci]);
    }

    // 3) Draw Santa's sleigh + 4 animated reindeer
    this.drawSantaSleigh(r, this.sleighX, this.sleighY, sleighZ, this.sleighRoll);

    // 4) Draw flying wrapped presents
    for (var pi = 0; pi < this.presents.length; pi++) {
      this.drawPresent(r, this.presents[pi]);
    }

    // 5) Draw bonus shooting star in 3D space
    if (this.shootingStar) {
      var st = this.shootingStar;
      r.drawMesh(m.sphere, tex.white, st.x, st.y, st.z, 0, 0, 0, 1.45, 1.45, 1.45, [1.0, 0.96, 0.55], [1.0, 0.90, 0.28]);
    }

    // 6) Draw chimney smoke puffs
    var scnt = this.smoke.length;
    for (var sm = 0; sm < scnt; sm++) {
      var sp = this.smoke[sm];
      this.smokePos[sm * 3 + 0] = sp.x;
      this.smokePos[sm * 3 + 1] = sp.y;
      this.smokePos[sm * 3 + 2] = sp.z;
      this.smokeCol[sm * 3 + 0] = 0.84;
      this.smokeCol[sm * 3 + 1] = 0.88;
      this.smokeCol[sm * 3 + 2] = 0.96;
      this.smokeSize[sm] = sp.size;
    }
    r.drawPoints(this.smokePos, this.smokeCol, this.smokeSize, scnt, 0.22, false);

    // 7) Draw soft misty blue-white snowy cloud wisps (cozy winter cloud bank!)
    var cwcnt = this.cloudWisps.length;
    if (cwcnt > 0 && this.cloudLevel > 0.02) {
      for (var cwi = 0; cwi < cwcnt; cwi++) {
        var cw = this.cloudWisps[cwi];
        this.cloudPos[cwi * 3 + 0] = cw.x;
        this.cloudPos[cwi * 3 + 1] = cw.y;
        this.cloudPos[cwi * 3 + 2] = cw.z;
        this.cloudCol[cwi * 3 + 0] = 0.52;
        this.cloudCol[cwi * 3 + 1] = 0.60;
        this.cloudCol[cwi * 3 + 2] = 0.78;
        this.cloudSize[cwi] = cw.size;
      }
      r.drawPoints(this.cloudPos, this.cloudCol, this.cloudSize, cwcnt, 0.22 * this.cloudLevel, false);
    }

    // 8) Draw falling 3D snow
    r.drawPoints(this.snowPos, this.snowCol, this.snowSize, this.snowCount, 0.88, false);

    // 9) Draw sparkling stardust / gift burst fireworks (additive glow!)
    var fcnt = this.fx.length;
    for (var fi = 0; fi < fcnt; fi++) {
      var f = this.fx[fi];
      var lf = Math.max(0, f.life / f.maxLife);
      this.fxPos[fi * 3 + 0] = f.x;
      this.fxPos[fi * 3 + 1] = f.y;
      this.fxPos[fi * 3 + 2] = f.z;
      this.fxCol[fi * 3 + 0] = f.r * lf;
      this.fxCol[fi * 3 + 1] = f.g * lf;
      this.fxCol[fi * 3 + 2] = f.b * lf;
      this.fxSize[fi] = f.size * (0.45 + 0.55 * lf);
    }
    r.drawPoints(this.fxPos, this.fxCol, this.fxSize, fcnt, 0.95, true);

    // 9) Render crisp 2D screen-space overlay (target beacons, popups, ripples)
    this.renderOverlay(r.vp);
  };

  Game.prototype.renderOverlay = function (vp) {
    var ctx = this.ovCtx;
    ctx.clearRect(0, 0, this.width, this.height);

    // Soft storybook warm peach-gold aura & cute twinkling star glint on Rudolph's red nose!
    if (this.cloudLevel > 0.04) {
      M.project(vp, this.rudolphPos[0], this.rudolphPos[1], this.rudolphPos[2], this.width, this.height, this.projTmp);
      if (this.projTmp.visible) {
        var rx = this.projTmp.x;
        var ry = this.projTmp.y;
        var cAmt = this.cloudLevel;
        var pulse = 1.0 + Math.sin(this.time * 6.0) * 0.07;
        ctx.save();
        // Gentle golden-rose candlelight glow fanning softly into the snowy mist
        var beamLen = Math.min(this.width, this.height) * 0.28 * pulse;
        var coneGrad = ctx.createRadialGradient(rx, ry, 2, rx, ry, beamLen);
        coneGrad.addColorStop(0.0, 'rgba(255, 226, 176, ' + (0.48 * cAmt).toFixed(3) + ')');
        coneGrad.addColorStop(0.26, 'rgba(255, 168, 138, ' + (0.24 * cAmt).toFixed(3) + ')');
        coneGrad.addColorStop(0.60, 'rgba(255, 198, 146, ' + (0.07 * cAmt).toFixed(3) + ')');
        coneGrad.addColorStop(1.0, 'rgba(255, 210, 160, 0)');
        ctx.fillStyle = coneGrad;
        ctx.beginPath();
        ctx.arc(rx, ry, beamLen, 0, Math.PI * 2);
        ctx.fill();

        // Cute cherry-warm nose core
        var coreR = (12 + 11 * cAmt) * pulse;
        var coreGrad = ctx.createRadialGradient(rx, ry, 1, rx, ry, coreR);
        coreGrad.addColorStop(0.0, 'rgba(255, 250, 232, ' + (0.95 * cAmt).toFixed(3) + ')');
        coreGrad.addColorStop(0.36, 'rgba(255, 118, 110, ' + (0.80 * cAmt).toFixed(3) + ')');
        coreGrad.addColorStop(1.0, 'rgba(255, 168, 128, 0)');
        ctx.fillStyle = coreGrad;
        ctx.beginPath();
        ctx.arc(rx, ry, coreR, 0, Math.PI * 2);
        ctx.fill();

        // Cute twinkling 4-point storybook star sparkle right on Rudolph's nose!
        var sr = (9 + 6 * cAmt) * pulse;
        ctx.translate(rx, ry);
        ctx.rotate(Math.sin(this.time * 1.4) * 0.16);
        ctx.fillStyle = 'rgba(255, 250, 224, ' + (0.88 * cAmt).toFixed(3) + ')';
        ctx.beginPath();
        for (var sp = 0; sp < 4; sp++) {
          var a1 = (sp * Math.PI) / 2;
          var a2 = a1 + Math.PI / 4;
          ctx.lineTo(Math.cos(a1) * sr, Math.sin(a1) * sr);
          ctx.lineTo(Math.cos(a2) * sr * 0.22, Math.sin(a2) * sr * 0.22);
        }
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    }

    // Project peeking children & draw crisp glowing tap beacons
    for (var i = 0; i < this.children.length; i++) {
      var ch = this.children[i];
      M.project(vp, ch.x, ch.y + 0.55, ch.z, this.width, this.height, this.projTmp);
      ch.screenVisible = this.projTmp.visible &&
        this.projTmp.x >= -24 && this.projTmp.x <= this.width + 24 &&
        this.projTmp.y >= -24 && this.projTmp.y <= this.height + 24;
      ch.screenX = this.projTmp.x;
      ch.screenY = this.projTmp.y;

      if (!ch.screenVisible || this.state !== 'playing') continue;

      if (ch.state === 'waiting') {
        // In Ambient Mode, skip harsh countdown rings so the snow-globe scene stays serene!
        if (this.mode === 'ambient') continue;
        var frac = Math.max(0, 1 - ch.age / ch.maxAge);
        var pulse = 1 + Math.sin(this.time * 7.5 + ch.wavePhase) * 0.11;
        var baseR = (this.isPortrait ? 30 : 28) * Math.max(0.75, Math.min(1.2, 28 / Math.max(12, this.projTmp.w)));
        var r = baseR * pulse;

        var ringCol = ch.isGold
          ? '#ffe45c'
          : (frac > 0.35 ? '#ffd666' : '#ff6b6b');

        // Soft outer beacon glow
        ctx.save();
        ctx.beginPath();
        ctx.arc(ch.screenX, ch.screenY, r + 5, 0, Math.PI * 2);
        ctx.fillStyle = ch.isGold ? 'rgba(255, 224, 92, 0.24)' : 'rgba(255, 214, 102, 0.18)';
        ctx.fill();

        // Background track ring
        ctx.beginPath();
        ctx.arc(ch.screenX, ch.screenY, r, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(255,255,255,0.28)';
        ctx.lineWidth = 3;
        ctx.stroke();

        // Remaining time arc
        ctx.beginPath();
        ctx.arc(ch.screenX, ch.screenY, r, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * frac);
        ctx.strokeStyle = ringCol;
        ctx.lineWidth = 4;
        ctx.lineCap = 'round';
        ctx.stroke();

        // Cute floating gift badge above ring
        ctx.font = (ch.isGold ? '19px' : '16px') + ' sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(ch.isGold ? '⭐' : '🎁', ch.screenX, ch.screenY - r - 12);
        ctx.restore();
      } else if (ch.state === 'happy') {
        ctx.save();
        ctx.font = '22px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(ch.isGold ? '🌟' : '💖', ch.screenX, ch.screenY - 24 - (1.65 - ch.happyTimer) * 18);
        ctx.restore();
      }
    }

    // Project shooting star target badge
    if (this.shootingStar && this.state === 'playing') {
      var st = this.shootingStar;
      M.project(vp, st.x, st.y, st.z, this.width, this.height, this.projTmp);
      st.screenVisible = this.projTmp.visible;
      st.screenX = this.projTmp.x;
      st.screenY = this.projTmp.y;
      if (st.screenVisible) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(st.screenX, st.screenY, 22 + Math.sin(this.time * 12) * 4, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(255, 244, 130, 0.85)';
        ctx.lineWidth = 3;
        ctx.stroke();
        ctx.font = '14px system-ui, sans-serif';
        ctx.fillStyle = '#fff8b0';
        ctx.textAlign = 'center';
        ctx.fillText('タップ!', st.screenX, st.screenY - 30);
        ctx.restore();
      }
    }

    // Tap ripples
    for (var ri = 0; ri < this.ripples.length; ri++) {
      var rp = this.ripples[ri];
      var t = 1 - rp.life / rp.maxLife;
      ctx.save();
      ctx.beginPath();
      ctx.arc(rp.x, rp.y, rp.r + (rp.maxR - rp.r) * t, 0, Math.PI * 2);
      ctx.strokeStyle = rp.hit
        ? 'rgba(255, 232, 118, ' + (1 - t).toFixed(2) + ')'
        : 'rgba(220, 238, 255, ' + ((1 - t) * 0.65).toFixed(2) + ')';
      ctx.lineWidth = rp.hit ? 3.5 : 2;
      ctx.stroke();
      ctx.restore();
    }

    // Floating score popups
    for (var po = 0; po < this.popups.length; po++) {
      var pp = this.popups[po];
      var alpha = Math.min(1, (pp.life / pp.maxLife) * 1.6);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = 'bold ' + Math.round(18 * pp.scale) + 'px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(12, 20, 44, 0.82)';
      ctx.strokeText(pp.text, pp.x, pp.y);
      ctx.fillStyle = pp.color;
      ctx.fillText(pp.text, pp.x, pp.y);
      ctx.restore();
    }
  };

  Xmas.Game = Game;
})(window);
