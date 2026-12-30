/* New Year Game Pack - Game #5: 凧揚げ (Takoage Sky Flight Endless Runner)
 * Pure HTML5 Canvas 2D + parallax Mt. Fuji winter sky + wind shifts
 * "たこ、たこ、あ、が、れ〜" rhythm feel!
 */
'use strict';

window.NYGP = window.NYGP || {};
NYGP.Games = NYGP.Games || {};

NYGP.Games.takoage = (function () {
  const CW = 480;
  const CH = 320;
  const GROUND_Y = 282;
  const KITE_X = 110;

  const MODES = {
    breeze: {
      id: 'breeze',
      label: 'そよかぜ',
      desc: 'ゆったり / ライフ3 / やさしい',
      baseSpeed: 128,
      maxSpeed: 215,
      lives: 3,
      mult: 1.0,
      spawnMin: 1.85,
      spawnMax: 2.55,
      crowChance: 0.34
    },
    spring: {
      id: 'spring',
      label: 'はるかぜ',
      desc: '標準スピード / ライフ2 / 風変化あり',
      baseSpeed: 158,
      maxSpeed: 265,
      lives: 2,
      mult: 1.25,
      spawnMin: 1.45,
      spawnMax: 2.1,
      crowChance: 0.45
    },
    storm: {
      id: 'storm',
      label: 'お正月嵐',
      desc: '高速チャレンジ / ライフ1 / スコア1.5倍',
      baseSpeed: 192,
      maxSpeed: 315,
      lives: 1,
      mult: 1.5,
      spawnMin: 1.15,
      spawnMax: 1.7,
      crowChance: 0.56
    }
  };

  const WINDS = [
    { id: 'calm', label: 'おだやか', accelY: 0, speedMul: 1.0, scoreMul: 1.0, color: '#0284c7' },
    { id: 'tail', label: '🌸 追い風！（得点1.5倍）', accelY: -22, speedMul: 1.28, scoreMul: 1.5, color: '#db2777' },
    { id: 'updraft', label: '💨 上昇気流！', accelY: -125, speedMul: 1.05, scoreMul: 1.2, color: '#15803d' },
    { id: 'head', label: '🌀 向かい風', accelY: 95, speedMul: 0.88, scoreMul: 1.2, color: '#475569' }
  ];

  const SONG_BEATS = ['たこ', 'たこ', 'あ', 'が', 'れ〜！'];

  const TITLES = [
    { min: 1400, name: '天空の凧神さま', emoji: '👑' },
    { min: 1000, name: '雲上の名人', emoji: '🐉' },
    { min: 600, name: '初空パイロット', emoji: '🗻' },
    { min: 300, name: 'お正月エース', emoji: '🪁' },
    { min: 120, name: '風の友だち', emoji: '🌬️' },
    { min: 0, name: '見習い凧揚げ師', emoji: '😊' }
  ];

  let containerEl = null;
  let callbacksRef = null;
  let canvas = null;
  let ctx = null;
  let rafId = null;
  let keyDownHandler = null;
  let keyUpHandler = null;
  let endTimer = null;

  let phase = 'ready'; // ready | playing | crashing | result
  let selectedModeId = 'spring';
  let selectedSkin = 'normal'; // normal | fuji | dragon

  // Control state
  let holding = false;

  // Player kite state
  let kite = null;
  let obstacles = [];
  let items = [];
  let particles = [];
  let windStreaks = [];
  let clouds = [];
  let songPops = [];
  let floatTexts = [];

  // Counters
  let score = 0;
  let distance = 0;
  let otoshidamaCount = 0;
  let mikanCount = 0;
  let lives = 2;
  let maxLives = 2;
  let invulnTimer = 0;
  let feverTimer = 0;
  let elapsed = 0;
  let spawnTimer = 1.2;
  let itemTimer = 0.8;
  let windIdx = 0;
  let windTimer = 9.0;
  let songBeatIdx = 0;
  let songTimer = 1.1;
  let scrollX = 0;
  let shakeTimer = 0;
  let lastTs = 0;

  let ui = {};

  function getMode() {
    return MODES[selectedModeId] || MODES.spring;
  }

  function hasSkin(skinId) {
    const st = NYGP.Store.getState();
    return Boolean(st.skins && st.skins.unlocked && st.skins.unlocked.includes(skinId));
  }

  function getTitle(val) {
    return TITLES.find((t) => val >= t.min) || TITLES[TITLES.length - 1];
  }

  function initClouds() {
    clouds = [];
    for (let i = 0; i < 6; i++) {
      clouds.push({
        x: Math.random() * (CW + 140),
        y: 26 + Math.random() * 115,
        w: 48 + Math.random() * 52,
        speed: 14 + Math.random() * 18
      });
    }
    windStreaks = [];
    for (let i = 0; i < 10; i++) {
      windStreaks.push({
        x: Math.random() * CW,
        y: 20 + Math.random() * (GROUND_Y - 30),
        len: 22 + Math.random() * 34,
        speed: 160 + Math.random() * 140
      });
    }
  }

  function initRunState() {
    const m = getMode();
    kite = {
      x: KITE_X,
      y: CH * 0.44,
      vy: 0,
      tilt: 0,
      tailPhase: 0,
      r: 15
    };
    obstacles = [];
    items = [];
    particles = [];
    songPops = [];
    floatTexts = [];
    score = 0;
    distance = 0;
    otoshidamaCount = 0;
    mikanCount = 0;
    maxLives = m.lives;
    lives = m.lives;
    invulnTimer = 0;
    feverTimer = 0;
    elapsed = 0;
    spawnTimer = 1.1;
    itemTimer = 0.7;
    windIdx = 0;
    windTimer = 9.0;
    songBeatIdx = 0;
    songTimer = 0.9;
    shakeTimer = 0;
    holding = false;
    initClouds();
  }

  function setupCanvas() {
    canvas = containerEl.querySelector('#tako-canvas');
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = CW * dpr;
    canvas.height = CH * dpr;
    ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function spawnParticles(x, y, color, count, spd) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = (0.3 + Math.random() * 0.9) * (spd || 110);
      particles.push({
        x, y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v,
        r: 2 + Math.random() * 3.5,
        color,
        life: 0.35 + Math.random() * 0.3,
        maxLife: 0.65
      });
    }
  }

  function spawnFloat(x, y, text, color) {
    floatTexts.push({ x, y, text, color, life: 0.8, maxLife: 0.8 });
  }

  function spawnObstacle() {
    const m = getMode();
    if (Math.random() < m.crowChance) {
      // Animated Crow flying horizontally
      const y = 44 + Math.random() * (GROUND_Y - 102);
      obstacles.push({
        type: 'crow',
        x: CW + 36,
        y,
        baseY: y,
        wavePhase: Math.random() * Math.PI * 2,
        flap: 0,
        r: 14,
        speedExtra: 38 + Math.random() * 44,
        hit: false
      });
    } else {
      // Utility pole + power wire segment (either hanging from sky edge or rising from ground)
      const isTopWire = Math.random() < 0.36;
      if (isTopWire) {
        const h = 76 + Math.random() * 54;
        obstacles.push({
          type: 'wire',
          x: CW + 26,
          y: 0,
          w: 22,
          h,
          fromTop: true,
          hit: false
        });
      } else {
        const h = 84 + Math.random() * 78;
        obstacles.push({
          type: 'pole',
          x: CW + 26,
          y: GROUND_Y - h,
          w: 22,
          h,
          fromTop: false,
          hit: false
        });
      }
    }
  }

  function spawnItem() {
    const y = 44 + Math.random() * (GROUND_Y - 96);
    const roll = Math.random();
    let kind = 'mikan';
    if (roll < 0.1) kind = 'hawk';
    else if (roll < 0.56) kind = 'otoshidama';
    items.push({
      kind,
      x: CW + 24,
      y,
      baseY: y,
      phase: Math.random() * Math.PI * 2,
      r: 13
    });
  }

  function getCurrentSpeed() {
    const m = getMode();
    const w = WINDS[windIdx];
    const base = Math.min(m.maxSpeed, m.baseSpeed + elapsed * 2.1);
    return base * w.speedMul;
  }

  function takeDamage() {
    if (invulnTimer > 0 || feverTimer > 0 || phase !== 'playing') return;
    lives -= 1;
    shakeTimer = 0.3;
    invulnTimer = 1.45;
    spawnParticles(kite.x, kite.y, '#fca5a5', 14, 150);

    if (lives <= 0) {
      phase = 'crashing';
      kite.vy = -170;
      NYGP.Audio.takoCrash();
      spawnFloat(kite.x + 12, kite.y - 20, '墜落…！', '#dc2626');
      endTimer = setTimeout(() => finishGame(), 950);
    } else {
      NYGP.Audio.takoHit();
      spawnFloat(kite.x + 12, kite.y - 20, 'イテッ！', '#dc2626');
    }
    updateHud();
  }

  function update(dt) {
    elapsed += dt;
    const m = getMode();
    const wind = WINDS[windIdx];
    const speed = phase === 'playing' ? getCurrentSpeed() : 42;
    scrollX += speed * dt;

    if (shakeTimer > 0) shakeTimer = Math.max(0, shakeTimer - dt);
    if (invulnTimer > 0) invulnTimer = Math.max(0, invulnTimer - dt);
    if (feverTimer > 0) feverTimer = Math.max(0, feverTimer - dt);

    // Clouds & wind streaks
    clouds.forEach((c) => {
      c.x -= (c.speed + speed * 0.14) * dt;
      if (c.x + c.w < -20) {
        c.x = CW + 40;
        c.y = 24 + Math.random() * 112;
      }
    });
    windStreaks.forEach((ws) => {
      ws.x -= (ws.speed * wind.speedMul) * dt;
      if (ws.x + ws.len < 0) {
        ws.x = CW + Math.random() * 60;
        ws.y = 20 + Math.random() * (GROUND_Y - 30);
      }
    });

    if (phase === 'playing') {
      // Score & distance trickle
      distance += speed * dt * 0.14;
      score += speed * dt * 0.052 * m.mult * wind.scoreMul;

      // Wind change timer
      windTimer -= dt;
      if (windTimer <= 0) {
        const prev = windIdx;
        windIdx = (windIdx + 1 + Math.floor(Math.random() * (WINDS.length - 1))) % WINDS.length;
        if (windIdx === prev) windIdx = 0;
        windTimer = 8.5 + Math.random() * 4.5;
        NYGP.Audio.takoWind();
        spawnFloat(CW / 2, 54, WINDS[windIdx].label, WINDS[windIdx].color);
      }

      // "たこ、たこ、あ、が、れ〜！" rhythmic lyric pops
      songTimer -= dt;
      if (songTimer <= 0) {
        const word = SONG_BEATS[songBeatIdx];
        songPops.push({
          word,
          x: kite.x + 28,
          y: Math.max(38, kite.y - 28),
          life: 1.05,
          maxLife: 1.05
        });
        songBeatIdx = (songBeatIdx + 1) % SONG_BEATS.length;
        songTimer = songBeatIdx === 0 ? 2.6 : 0.72;
      }

      // Kite vertical physics (pulling string climbs, releasing glides down)
      const pullAccel = holding ? -560 : 340;
      kite.vy += (pullAccel + wind.accelY) * dt;
      kite.vy = Math.max(-235, Math.min(250, kite.vy));
      kite.y += kite.vy * dt;
      kite.tailPhase += dt * (holding ? 14 : 8);
      const targetTilt = Math.max(-0.42, Math.min(0.42, kite.vy * 0.0018));
      kite.tilt += (targetTilt - kite.tilt) * Math.min(1, dt * 10);

      // Ceiling bounce softly
      if (kite.y < 22) {
        kite.y = 22;
        if (kite.vy < 0) kite.vy = 20;
      }
      // Ground hit
      if (kite.y + kite.r >= GROUND_Y) {
        kite.y = GROUND_Y - kite.r;
        kite.vy = -120;
        takeDamage();
      }

      // Spawn obstacles & items
      spawnTimer -= dt;
      if (spawnTimer <= 0) {
        spawnObstacle();
        const factor = Math.max(0.62, 1 - elapsed * 0.008);
        spawnTimer = (m.spawnMin + Math.random() * (m.spawnMax - m.spawnMin)) * factor;
      }

      itemTimer -= dt;
      if (itemTimer <= 0) {
        spawnItem();
        itemTimer = 1.4 + Math.random() * 1.1;
      }

      // Update obstacles & collision
      for (let i = obstacles.length - 1; i >= 0; i--) {
        const ob = obstacles[i];
        if (ob.type === 'crow') {
          ob.x -= (speed + ob.speedExtra) * dt;
          ob.wavePhase += dt * 3.2;
          ob.flap += dt * 11;
          ob.y = ob.baseY + Math.sin(ob.wavePhase) * 18;
          if (!ob.hit && Math.hypot(kite.x - ob.x, kite.y - ob.y) < kite.r + ob.r - 3) {
            if (feverTimer > 0) {
              ob.hit = true;
              score += 80;
              NYGP.Audio.takoItem(true);
              spawnParticles(ob.x, ob.y, '#fde047', 12, 150);
              spawnFloat(ob.x, ob.y - 10, '鷹パワー +80!', '#b45309');
              obstacles.splice(i, 1);
              continue;
            } else {
              ob.hit = true;
              takeDamage();
            }
          }
        } else {
          ob.x -= speed * dt;
          const hitX = kite.x + kite.r - 3 > ob.x && kite.x - kite.r + 3 < ob.x + ob.w;
          const hitY = kite.y + kite.r - 3 > ob.y && kite.y - kite.r + 3 < ob.y + ob.h;
          if (!ob.hit && hitX && hitY) {
            if (feverTimer > 0) {
              ob.hit = true;
              spawnParticles(ob.x + ob.w / 2, kite.y, '#fde047', 10, 140);
            } else {
              ob.hit = true;
              takeDamage();
            }
          }
        }
        if (ob.x < -70) obstacles.splice(i, 1);
      }

      // Update items & pickup
      for (let i = items.length - 1; i >= 0; i--) {
        const it = items[i];
        it.x -= speed * dt;
        it.phase += dt * 4.5;
        it.y = it.baseY + Math.sin(it.phase) * 8;

        if (Math.hypot(kite.x - it.x, kite.y - it.y) < kite.r + it.r + 4) {
          if (it.kind === 'hawk') {
            feverTimer = 5.0;
            score += Math.round(100 * m.mult);
            NYGP.Audio.takoBoost();
            spawnParticles(it.x, it.y, '#fde047', 18, 170);
            spawnFloat(it.x, it.y - 14, '🦅 黄金の鷹！無敵！', '#b45309');
          } else if (it.kind === 'otoshidama') {
            otoshidamaCount += 1;
            const pts = Math.round(50 * m.mult * wind.scoreMul);
            score += pts;
            NYGP.Audio.takoItem(true);
            spawnParticles(it.x, it.y, '#fca5a5', 10, 120);
            spawnFloat(it.x, it.y - 10, `お年玉 +${pts}`, '#b91c1c');
          } else {
            mikanCount += 1;
            const pts = Math.round(30 * m.mult * wind.scoreMul);
            score += pts;
            NYGP.Audio.takoItem(false);
            spawnParticles(it.x, it.y, '#fdba74', 8, 100);
            spawnFloat(it.x, it.y - 10, `+${pts}`, '#c2410c');
          }
          items.splice(i, 1);
          continue;
        }
        if (it.x < -40) items.splice(i, 1);
      }

      updateHud();
    } else if (phase === 'crashing') {
      kite.vy += 640 * dt;
      kite.y += kite.vy * dt;
      kite.tilt += 4.5 * dt;
      kite.tailPhase += dt * 16;
      if (kite.y > GROUND_Y - 8) {
        kite.y = GROUND_Y - 8;
        kite.vy = -kite.vy * 0.25;
      }
    }

    // Particles / lyric pops / float texts
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.life <= 0) particles.splice(i, 1);
    }
    for (let i = songPops.length - 1; i >= 0; i--) {
      const sp = songPops[i];
      sp.life -= dt;
      sp.x -= 26 * dt;
      sp.y -= 18 * dt;
      if (sp.life <= 0) songPops.splice(i, 1);
    }
    for (let i = floatTexts.length - 1; i >= 0; i--) {
      const ft = floatTexts[i];
      ft.life -= dt;
      ft.y -= 28 * dt;
      if (ft.life <= 0) floatTexts.splice(i, 1);
    }
  }

  function drawSkyAndParallax() {
    // Dynamic winter sky gradient shifting subtly every 60s
    const cycle = (elapsed * 0.025) % 1;
    const g = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
    if (cycle < 0.65) {
      g.addColorStop(0, '#0284c7');
      g.addColorStop(0.55, '#7dd3fc');
      g.addColorStop(1, '#fef3c7');
    } else {
      g.addColorStop(0, '#ea580c');
      g.addColorStop(0.55, '#fdba74');
      g.addColorStop(1, '#fef08a');
    }
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, CW, GROUND_Y);

    // Rising Sun / Winter Sun
    ctx.save();
    ctx.fillStyle = 'rgba(254, 240, 138, 0.9)';
    ctx.beginPath();
    ctx.arc(388, 72, 30, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(254, 240, 138, 0.25)';
    ctx.beginPath();
    ctx.arc(388, 72, 46, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Clouds
    ctx.fillStyle = 'rgba(255, 255, 255, 0.84)';
    clouds.forEach((c) => {
      ctx.beginPath();
      ctx.ellipse(c.x, c.y, c.w * 0.5, 13, 0, 0, Math.PI * 2);
      ctx.ellipse(c.x - c.w * 0.22, c.y - 6, c.w * 0.28, 11, 0, 0, Math.PI * 2);
      ctx.ellipse(c.x + c.w * 0.2, c.y - 5, c.w * 0.26, 10, 0, 0, Math.PI * 2);
      ctx.fill();
    });

    // Iconic Mt. Fuji (slow parallax)
    const fujiX = ((420 - (scrollX * 0.04)) % 620 + 620) % 620 - 80;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(fujiX - 145, GROUND_Y);
    ctx.quadraticCurveTo(fujiX - 42, GROUND_Y - 76, fujiX - 18, GROUND_Y - 122);
    ctx.lineTo(fujiX + 18, GROUND_Y - 122);
    ctx.quadraticCurveTo(fujiX + 42, GROUND_Y - 76, fujiX + 145, GROUND_Y);
    ctx.closePath();
    ctx.fillStyle = '#334155';
    ctx.fill();
    // Snow cap
    ctx.beginPath();
    ctx.moveTo(fujiX - 18, GROUND_Y - 122);
    ctx.lineTo(fujiX + 18, GROUND_Y - 122);
    ctx.lineTo(fujiX + 42, GROUND_Y - 82);
    ctx.lineTo(fujiX + 18, GROUND_Y - 94);
    ctx.lineTo(fujiX, GROUND_Y - 78);
    ctx.lineTo(fujiX - 18, GROUND_Y - 94);
    ctx.lineTo(fujiX - 42, GROUND_Y - 82);
    ctx.closePath();
    ctx.fillStyle = '#fffdf7';
    ctx.fill();
    ctx.restore();

    // Wind streaks
    ctx.strokeStyle = windIdx === 1 ? 'rgba(253, 224, 71, 0.5)' : 'rgba(255, 255, 255, 0.42)';
    ctx.lineWidth = 2;
    windStreaks.forEach((ws) => {
      ctx.beginPath();
      ctx.moveTo(ws.x, ws.y);
      ctx.lineTo(ws.x + ws.len, ws.y);
      ctx.stroke();
    });

    // Rolling pine hills
    ctx.fillStyle = '#15803d';
    ctx.beginPath();
    ctx.moveTo(0, GROUND_Y);
    for (let x = 0; x <= CW; x += 24) {
      const h = Math.sin((x + scrollX * 0.25) * 0.015) * 14 + 20;
      ctx.lineTo(x, GROUND_Y - h);
    }
    ctx.lineTo(CW, GROUND_Y);
    ctx.closePath();
    ctx.fill();

    // Distant passing Torii gate
    const toriiX = ((520 - (scrollX * 0.45)) % 620 + 620) % 620 - 60;
    ctx.fillStyle = '#b91c1c';
    ctx.fillRect(toriiX - 16, GROUND_Y - 36, 5, 36);
    ctx.fillRect(toriiX + 11, GROUND_Y - 36, 5, 36);
    ctx.fillRect(toriiX - 24, GROUND_Y - 38, 48, 6);
    ctx.fillRect(toriiX - 20, GROUND_Y - 26, 40, 4);

    // Ground strip
    ctx.fillStyle = '#78350f';
    ctx.fillRect(0, GROUND_Y, CW, CH - GROUND_Y);
    ctx.fillStyle = '#16a34a';
    ctx.fillRect(0, GROUND_Y, CW, 8);
  }

  function drawKite() {
    // Curved kite string trailing back down to the ground
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 253, 247, 0.85)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(kite.x - 4, kite.y + 4);
    ctx.quadraticCurveTo(kite.x - 52, kite.y + 72, -10, GROUND_Y - 8);
    ctx.stroke();
    ctx.restore();

    // Invulnerability blink
    if (invulnTimer > 0 && feverTimer <= 0 && Math.floor(invulnTimer * 12) % 2 === 0) {
      return;
    }

    ctx.save();
    ctx.translate(kite.x, kite.y);
    ctx.rotate(kite.tilt);

    // Fever golden halo
    if (feverTimer > 0) {
      ctx.fillStyle = 'rgba(253, 224, 71, 0.35)';
      ctx.beginPath();
      ctx.arc(0, 0, 28 + Math.sin(elapsed * 16) * 3, 0, Math.PI * 2);
      ctx.fill();
    }

    // Flowing cloth tails (2 ribbons)
    [-8, 8].forEach((offsetY, idx) => {
      ctx.strokeStyle = selectedSkin === 'dragon' || feverTimer > 0 ? '#fde047' : (idx === 0 ? '#dc2626' : '#fffdf7');
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-14, offsetY);
      const w1 = Math.sin(kite.tailPhase + idx * 1.3) * 6;
      const w2 = Math.sin(kite.tailPhase + 1.2 + idx * 1.3) * 9;
      ctx.quadraticCurveTo(-28, offsetY + w1, -46, offsetY + w2);
      ctx.stroke();
    });

    // Rectangular Japanese Kaku-dako body
    ctx.beginPath();
    ctx.roundRect(-16, -18, 32, 36, 4);
    if (selectedSkin === 'dragon' || feverTimer > 0) {
      ctx.fillStyle = '#f59e0b';
      ctx.strokeStyle = '#fef08a';
    } else if (selectedSkin === 'fuji') {
      ctx.fillStyle = '#0284c7';
      ctx.strokeStyle = '#fffdf7';
    } else {
      ctx.fillStyle = '#fffdf7';
      ctx.strokeStyle = '#b91c1c';
    }
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.stroke();

    // Inner emblem
    if (selectedSkin === 'fuji' && feverTimer <= 0) {
      ctx.fillStyle = '#fffdf7';
      ctx.beginPath();
      ctx.moveTo(-10, 12); ctx.lineTo(0, -8); ctx.lineTo(10, 12); ctx.closePath();
      ctx.fill();
    } else {
      ctx.fillStyle = feverTimer > 0 ? '#b91c1c' : '#dc2626';
      ctx.beginPath();
      ctx.arc(0, 0, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fef08a';
      ctx.font = 'bold 12px "Yu Mincho", serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(selectedSkin === 'dragon' ? '龍' : '寿', 0, 1);
    }

    ctx.restore();
  }

  function drawObstaclesAndItems() {
    obstacles.forEach((ob) => {
      if (ob.type === 'crow') {
        const wingY = Math.sin(ob.flap) * 9;
        ctx.save();
        ctx.translate(ob.x, ob.y);
        // Body
        ctx.fillStyle = '#1e293b';
        ctx.beginPath();
        ctx.ellipse(0, 0, 15, 9, 0, 0, Math.PI * 2);
        ctx.fill();
        // Wings
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 4;
        ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(-2, -2); ctx.quadraticCurveTo(4, -14 + wingY, 13, -6 + wingY); ctx.stroke();
        // Beak
        ctx.fillStyle = '#f59e0b';
        ctx.beginPath(); ctx.moveTo(-14, -1); ctx.lineTo(-22, 2); ctx.lineTo(-14, 5); ctx.closePath(); ctx.fill();
        // Eye
        ctx.fillStyle = '#fef08a';
        ctx.beginPath(); ctx.arc(-9, -3, 2, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      } else {
        // Utility pole / wire tower
        ctx.save();
        ctx.fillStyle = '#475569';
        ctx.fillRect(ob.x, ob.y, ob.w, ob.h);
        ctx.fillStyle = '#334155';
        ctx.fillRect(ob.x + ob.w - 6, ob.y, 6, ob.h);
        // Crossbar
        const barY = ob.fromTop ? ob.y + ob.h - 14 : ob.y + 8;
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(ob.x - 10, barY, ob.w + 20, 6);
        // Caution stripes
        ctx.fillStyle = '#facc15';
        const stripeY = ob.fromTop ? ob.y + ob.h - 32 : ob.y + 22;
        ctx.fillRect(ob.x, stripeY, ob.w, 8);
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(ob.x, stripeY + 8, ob.w, 6);
        // Ceramic insulator dots
        ctx.fillStyle = '#e2e8f0';
        ctx.beginPath(); ctx.arc(ob.x - 6, barY, 3.5, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(ob.x + ob.w + 6, barY, 3.5, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
    });

    items.forEach((it) => {
      ctx.save();
      ctx.translate(it.x, it.y);
      if (it.kind === 'hawk') {
        ctx.fillStyle = 'rgba(253, 224, 71, 0.35)';
        ctx.beginPath(); ctx.arc(0, 0, 18, 0, Math.PI * 2); ctx.fill();
        ctx.font = '24px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('🦅', 0, 1);
      } else if (it.kind === 'otoshidama') {
        ctx.fillStyle = '#dc2626';
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.roundRect(-10, -13, 20, 26, 3); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#fde047';
        ctx.fillRect(-10, -2, 20, 4);
      } else {
        ctx.fillStyle = '#f97316';
        ctx.strokeStyle = '#c2410c';
        ctx.lineWidth = 1.8;
        ctx.beginPath(); ctx.arc(0, 1, 10, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#16a34a';
        ctx.beginPath(); ctx.ellipse(2, -9, 5, 3, -0.4, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    });
  }

  function draw() {
    if (!ctx) return;
    ctx.save();
    if (shakeTimer > 0) {
      ctx.translate((Math.random() - 0.5) * 8, (Math.random() - 0.5) * 8);
    }

    drawSkyAndParallax();

    // Lyric rhythm pops behind/above kite
    songPops.forEach((sp) => {
      ctx.globalAlpha = Math.max(0, sp.life / sp.maxLife) * 0.9;
      ctx.font = '900 18px "Hiragino Mincho ProN", serif';
      ctx.textAlign = 'center';
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
      ctx.lineWidth = 4;
      ctx.strokeText(sp.word, sp.x, sp.y);
      ctx.fillStyle = '#0369a1';
      ctx.fillText(sp.word, sp.x, sp.y);
    });
    ctx.globalAlpha = 1;

    drawObstaclesAndItems();
    if (kite) drawKite();

    particles.forEach((p) => {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
    });
    ctx.globalAlpha = 1;

    floatTexts.forEach((ft) => {
      ctx.globalAlpha = Math.max(0, ft.life / ft.maxLife);
      ctx.font = '900 15px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.strokeStyle = '#fffdf7';
      ctx.lineWidth = 4;
      ctx.strokeText(ft.text, ft.x, ft.y);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
    });
    ctx.globalAlpha = 1;

    ctx.restore();
  }

  function loop(ts) {
    if (!ctx || phase === 'ready' || phase === 'result') return;
    const dt = Math.min(0.05, Math.max(0, (ts - lastTs) / 1000));
    lastTs = ts;
    update(dt);
    draw();
    rafId = requestAnimationFrame(loop);
  }

  function updateHud() {
    if (!ui.score) return;
    ui.score.textContent = String(Math.floor(score));
    ui.dist.textContent = `${Math.floor(distance)}m`;
    ui.wind.textContent = WINDS[windIdx].label;
    ui.lives.textContent = '❤️'.repeat(Math.max(0, lives)) + '🤍'.repeat(Math.max(0, maxLives - lives));
  }

  function renderReady() {
    const state = NYGP.Store.getState();
    const best = state.highScores.takoage || 0;
    const hasFuji = hasSkin('fuji_kite');
    const hasDragon = hasSkin('gold_dragon_kite');
    if (selectedSkin === 'fuji' && !hasFuji) selectedSkin = 'normal';
    if (selectedSkin === 'dragon' && !hasDragon) selectedSkin = 'normal';

    const modeBtns = Object.values(MODES).map((m) => `
      <button type="button" class="mode-pill ${m.id === selectedModeId ? 'active' : ''}" data-mode="${m.id}">
        <span class="mode-name">${m.label}</span>
        <span class="mode-desc">${m.desc}</span>
      </button>
    `).join('');

    containerEl.innerHTML = `
      <div class="tako-view tako-ready-view" data-scroll-area="true">
        <div class="mochi-ready-card tako-card">
          <p class="hero-kicker">エンドレスラン・バランス</p>
          <h1 class="mochi-title">凧揚げ！</h1>
          <p class="mochi-lead">
            <strong>長押し／タップ</strong>（または <code>Space</code> / <code>↑</code>）で糸を引いて上昇！<br>
            「たこ、たこ、あ、が、れ〜」のリズムで電線やカラスを避けよう！
          </p>
          <div class="mochi-best-chip">🏆 ハイスコア：<strong>${best}</strong> 点</div>

          ${(hasFuji || hasDragon) ? `
            <div class="skin-toggle-bar">
              <span>🪁 凧デザイン：</span>
              <button type="button" class="link-btn ${selectedSkin === 'normal' ? 'is-selected' : ''}" data-skin="normal">寿（通常）</button>
              ${hasFuji ? `<button type="button" class="link-btn ${selectedSkin === 'fuji' ? 'is-selected' : ''}" data-skin="fuji">富士の鶴凧</button>` : ''}
              ${hasDragon ? `<button type="button" class="link-btn ${selectedSkin === 'dragon' ? 'is-selected' : ''}" data-skin="dragon">黄金の龍凧</button>` : ''}
            </div>
          ` : ''}

          <div class="mochi-mode-list">${modeBtns}</div>

          <button type="button" class="btn btn-primary mochi-start-btn" id="tako-start-btn">
            🪁 凧揚げスタート！
          </button>
        </div>
      </div>
    `;

    containerEl.querySelectorAll('[data-mode]').forEach((b) => {
      b.addEventListener('click', () => {
        NYGP.Audio.unlock(); NYGP.Audio.tap();
        selectedModeId = b.dataset.mode;
        renderReady();
      });
    });
    containerEl.querySelectorAll('[data-skin]').forEach((b) => {
      b.addEventListener('click', () => {
        NYGP.Audio.unlock(); NYGP.Audio.tap();
        selectedSkin = b.dataset.skin;
        renderReady();
      });
    });
    containerEl.querySelector('#tako-start-btn').addEventListener('click', () => {
      NYGP.Audio.unlock();
      startGame();
    });
  }

  function startGame() {
    if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
    if (endTimer) { clearTimeout(endTimer); endTimer = null; }

    phase = 'playing';
    initRunState();
    NYGP.Audio.playBgm('takoage');

    containerEl.innerHTML = `
      <div class="tako-view tako-play-view">
        <div class="mochi-hud daruma-hud">
          <div class="mochi-hud-stat">
            <span class="hud-lbl">スコア</span>
            <strong class="hud-val" id="tako-score">0</strong>
          </div>
          <div class="mochi-hud-stat">
            <span class="hud-lbl">きょり</span>
            <strong class="hud-val" id="tako-dist">0m</strong>
          </div>
          <div class="mochi-hud-stat">
            <span class="hud-lbl">風向き</span>
            <strong class="hud-val tako-wind-val" id="tako-wind">おだやか</strong>
          </div>
          <div class="mochi-hud-lives" id="tako-lives"></div>
        </div>

        <div class="tako-canvas-wrap" id="tako-canvas-wrap">
          <canvas id="tako-canvas" aria-label="凧揚げゲーム画面"></canvas>
        </div>

        <div class="daruma-btn-wrap">
          <button
            type="button"
            class="btn btn-primary tako-pull-btn"
            id="tako-pull-btn"
            data-allow-rapid-tap="true"
          >
            🧵 長押し／タップで上昇！（Space / ↑）
          </button>
        </div>
      </div>
    `;

    ui = {
      score: containerEl.querySelector('#tako-score'),
      dist: containerEl.querySelector('#tako-dist'),
      wind: containerEl.querySelector('#tako-wind'),
      lives: containerEl.querySelector('#tako-lives'),
      pullBtn: containerEl.querySelector('#tako-pull-btn'),
      canvasWrap: containerEl.querySelector('#tako-canvas-wrap')
    };

    setupCanvas();
    updateHud();

    const press = (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      e.preventDefault();
      NYGP.Audio.unlock();
      if (!holding && phase === 'playing') NYGP.Audio.takoLift();
      holding = true;
      ui.pullBtn.classList.add('is-held');
    };
    const release = () => {
      holding = false;
      if (ui.pullBtn) ui.pullBtn.classList.remove('is-held');
    };

    ui.pullBtn.addEventListener('pointerdown', press);
    ui.canvasWrap.addEventListener('pointerdown', press);
    window.addEventListener('pointerup', release);
    window.addEventListener('pointercancel', release);
    ui._release = release;

    lastTs = performance.now();
    draw();
    rafId = requestAnimationFrame(loop);
  }

  function finishGame() {
    if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
    if (endTimer) { clearTimeout(endTimer); endTimer = null; }
    if (ui._release) {
      window.removeEventListener('pointerup', ui._release);
      window.removeEventListener('pointercancel', ui._release);
      ui._release = null;
    }
    phase = 'result';

    const finalScore = Math.floor(score);
    const finalDist = Math.floor(distance);
    const isNewRecord = NYGP.Store.setHighScore('takoage', finalScore);
    NYGP.Store.incrementPlayCount('takoage');

    const rewardCoins = Math.max(6, Math.min(100, Math.floor(finalScore / 20) + otoshidamaCount * 2 + 4));
    NYGP.Store.addCoins(rewardCoins);

    const newly = [];
    if (finalScore >= 600 && NYGP.Store.unlockSkin('fuji_kite')) newly.push('fuji_kite');
    if (finalScore >= 1000 && NYGP.Store.unlockSkin('gold_dragon_kite')) newly.push('gold_dragon_kite');

    NYGP.Audio.playBgm(finalScore >= 400 ? 'result' : 'gameover', { forceRestart: true });
    if (newly.length > 0) setTimeout(() => NYGP.Audio.skinUnlock(), 550);

    const title = getTitle(finalScore);
    const state = NYGP.Store.getState();

    const unlockHtml = newly.length > 0
      ? `
        <div class="unlock-banner">
          🎁 新しいスキン解放！
          ${newly.map((id) => {
            const s = NYGP.CONFIG.skins.find((x) => x.id === id);
            return s ? `<strong>${s.emoji} ${s.name}</strong>` : id;
          }).join('・')}
        </div>
      `
      : '';

    containerEl.innerHTML = `
      <div class="tako-view tako-ready-view" data-scroll-area="true">
        <div class="mochi-result-card tako-card">
          <div class="result-reason-badge badge-clear">🪁 フライト完了！お疲れさま！</div>
          <div class="result-title-emoji" aria-hidden="true">${title.emoji}</div>
          <div class="result-rank-label">称号：<strong>${title.name}</strong></div>
          <div class="result-score-box">
            <span class="result-score-num">${finalScore}</span>
            <span class="result-score-unit">点</span>
            ${isNewRecord ? '<span class="new-record-pill">NEW RECORD!</span>' : ''}
          </div>
          ${unlockHtml}
          <div class="result-stats-grid">
            <div class="res-stat"><span>モード</span><strong>${getMode().label}</strong></div>
            <div class="res-stat"><span>飛んだ距離</span><strong>${finalDist} m</strong></div>
            <div class="res-stat"><span>お年玉</span><strong>${otoshidamaCount} 枚</strong></div>
            <div class="res-stat"><span>みかん</span><strong>${mikanCount} 個</strong></div>
            <div class="res-stat"><span>ベスト</span><strong>${state.highScores.takoage || finalScore}</strong></div>
            <div class="res-stat"><span>獲得コイン</span><strong class="coin-gain">+${rewardCoins} 🪙</strong></div>
          </div>
          <div class="result-actions">
            <button type="button" class="btn btn-primary" id="tako-retry-btn">🔄 もう一回飛ぶ！</button>
            <button type="button" class="btn btn-secondary" id="tako-mode-btn">⚙️ モード変更</button>
            <button type="button" class="btn btn-outline" id="tako-portal-btn">← ポータルへ戻る</button>
          </div>
        </div>
      </div>
    `;

    containerEl.querySelector('#tako-retry-btn').addEventListener('click', () => {
      NYGP.Audio.unlock();
      startGame();
    });
    containerEl.querySelector('#tako-mode-btn').addEventListener('click', () => {
      NYGP.Audio.unlock(); NYGP.Audio.tap();
      phase = 'ready';
      NYGP.Audio.playBgm('takoage');
      renderReady();
    });
    containerEl.querySelector('#tako-portal-btn').addEventListener('click', () => {
      NYGP.Audio.unlock(); NYGP.Audio.tap();
      if (callbacksRef && callbacksRef.onBack) callbacksRef.onBack();
    });
  }

  function onKeyDown(e) {
    if (['Space', 'ArrowUp', 'KeyW', 'Enter'].includes(e.code)) {
      const modal = document.getElementById('nygp-modal-backdrop');
      if (modal && !modal.classList.contains('hidden')) return;
      e.preventDefault();
      NYGP.Audio.unlock();
      if (phase === 'playing') {
        if (!holding && !e.repeat) NYGP.Audio.takoLift();
        holding = true;
        if (ui.pullBtn) ui.pullBtn.classList.add('is-held');
      } else if ((phase === 'ready' || phase === 'result') && !e.repeat && (e.code === 'Space' || e.code === 'Enter')) {
        startGame();
      }
    }
  }

  function onKeyUp(e) {
    if (['Space', 'ArrowUp', 'KeyW', 'Enter'].includes(e.code)) {
      holding = false;
      if (ui.pullBtn) ui.pullBtn.classList.remove('is-held');
    }
  }

  function mount(container, callbacks) {
    containerEl = container;
    callbacksRef = callbacks || {};
    phase = 'ready';
    keyDownHandler = onKeyDown;
    keyUpHandler = onKeyUp;
    document.addEventListener('keydown', keyDownHandler);
    document.addEventListener('keyup', keyUpHandler);
    renderReady();
  }

  function unmount() {
    if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
    if (endTimer) { clearTimeout(endTimer); endTimer = null; }
    if (ui._release) {
      window.removeEventListener('pointerup', ui._release);
      window.removeEventListener('pointercancel', ui._release);
    }
    if (keyDownHandler) { document.removeEventListener('keydown', keyDownHandler); keyDownHandler = null; }
    if (keyUpHandler) { document.removeEventListener('keyup', keyUpHandler); keyUpHandler = null; }
    phase = 'ready';
    containerEl = null;
    callbacksRef = null;
    canvas = null;
    ctx = null;
    ui = {};
  }

  return { mount, unmount };
})();
