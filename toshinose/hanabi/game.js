/* 年明け花火（カウントダウンなし・いつでも楽しめる静かな和花火）
 * - 夜空タップ／クリック／なぞりで好きな場所に打ち上げ
 * - 5種の和花火（おまかせ / 菊 / 牡丹 / しだれ柳 / 二重芯）
 * - 静かな水面へのリアルタイム反射・遠くの山並み・水辺の鳥居と灯り
 * - 自動打ち上げ（鑑賞モード）ON/OFF
 * - Web Audio API 打ち上げ音・開花音（過度な点滅なし・落ち着いた和の色彩）
 */
(function () {
  'use strict';

  const canvas = document.getElementById('hanabi-canvas');
  const ctx = canvas.getContext('2d');
  const hintEl = document.getElementById('hanabi-hint');
  const shellBtns = Array.from(document.querySelectorAll('.shell-btn'));
  const volleyBtn = document.getElementById('btn-volley');
  const autoBtn = document.getElementById('btn-auto');

  // 落ち着いた和の花火パレット
  const PALETTES = [
    { outer: '#ffcf70', inner: '#fff4cf', name: '琥珀金' },
    { outer: '#f08a6c', inner: '#ffe0a8', name: '朱桜' },
    { outer: '#f4a8b8', inner: '#fff5f7', name: '紅梅' },
    { outer: '#8fc5e8', inner: '#e8f6ff', name: '浅葱' },
    { outer: '#a8d69a', inner: '#f0ffe8', name: '若竹' },
    { outer: '#e2be78', inner: '#f7d894', name: '山吹' },
    { outer: '#c7a4e6', inner: '#f5ebff', name: '藤紫' }
  ];

  let w = 0, h = 0, horizonY = 0;
  let stars = [];
  let rockets = [];
  let sparks = [];
  let glows = []; // 空のほのかな照り返し（過度な閃光を避けて穏やかに）
  let selectedShell = 'mix';
  let autoLaunch = true;
  let autoTimer = 0.8;
  let lastDragLaunch = 0;
  let isPointerDown = false;
  let rafId = 0;
  let lastTime = 0;
  let userLaunched = false;

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = window.innerWidth;
    h = window.innerHeight;
    horizonY = h * 0.72;
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
    canvas.style.width = w + 'px';
    canvas.style.height = h + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    initStars();
  }

  function initStars() {
    stars = [];
    const count = Math.min(90, Math.max(40, Math.floor((w * horizonY) / 11000)));
    for (let i = 0; i < count; i++) {
      stars.push({
        x: Math.random() * w,
        y: Math.random() * horizonY * 0.92,
        r: 0.6 + Math.random() * 1.4,
        a: 0.25 + Math.random() * 0.55,
        phase: Math.random() * Math.PI * 2
      });
    }
  }

  function pickShellType() {
    if (selectedShell !== 'mix') return selectedShell;
    const types = ['kiku', 'botan', 'yanagi', 'nishin'];
    return types[Math.floor(Math.random() * types.length)];
  }

  function pickPalette() {
    return PALETTES[Math.floor(Math.random() * PALETTES.length)];
  }

  function launchRocket(targetX, targetY, forcedType = null) {
    // 上限ガードでスマホでも滑らかに
    if (rockets.length > 8) return;
    const tx = Math.max(w * 0.08, Math.min(w * 0.92, targetX));
    const ty = Math.max(h * 0.1, Math.min(horizonY * 0.82, targetY));
    const startX = tx + (Math.random() - 0.5) * Math.min(120, w * 0.12);
    const startY = horizonY + 8;
    const duration = 0.72 + Math.random() * 0.28;
    const pal = pickPalette();
    const type = forcedType || pickShellType();

    rockets.push({
      x: startX,
      y: startY,
      sx: startX,
      sy: startY,
      tx,
      ty,
      t: 0,
      dur: duration,
      pal,
      type,
      trail: []
    });

    if (window.WaAudio) window.WaAudio.playFireworkLaunch();
  }

  function burst(rocket) {
    const { tx: x, ty: y, pal, type } = rocket;
    const scale = Math.min(1.25, Math.max(0.68, Math.min(w, h) / 680));

    // 空にほんのり温かな余韻
    glows.push({
      x, y,
      r: (type === 'yanagi' ? 190 : 150) * scale,
      color: pal.outer,
      life: 0,
      maxLife: 1.4
    });

    // 多すぎる場合は古い火花を削る
    if (sparks.length > 520) {
      sparks.splice(0, sparks.length - 520);
    }

    if (type === 'kiku') {
      // 菊：尾が長く伸びてゆったり垂れる
      const count = Math.round(58 * scale);
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.06;
        const speed = (145 + Math.random() * 48) * scale;
        sparks.push({
          x, y,
          vx: Math.cos(a) * speed,
          vy: Math.sin(a) * speed,
          color: i % 3 === 0 ? pal.inner : pal.outer,
          drag: 0.968,
          gravity: 54,
          life: 0,
          maxLife: 1.65 + Math.random() * 0.45,
          r: 2.1,
          trail: [],
          trailMax: 9,
          type
        });
      }
    } else if (type === 'botan') {
      // 牡丹：丸くふんわり広がる上品な玉
      const count = Math.round(54 * scale);
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const ring = 0.55 + Math.sqrt(Math.random()) * 0.55;
        const speed = 170 * ring * scale;
        sparks.push({
          x, y,
          vx: Math.cos(a) * speed,
          vy: Math.sin(a) * speed,
          color: ring < 0.78 ? pal.inner : pal.outer,
          drag: 0.958,
          gravity: 34,
          life: 0,
          maxLife: 1.25 + Math.random() * 0.45,
          r: 2.5 + Math.random() * 0.9,
          trail: [],
          trailMax: 4,
          type
        });
      }
    } else if (type === 'yanagi') {
      // しだれ柳：黄金色の長い光の糸が静かに降りる
      const count = Math.round(48 * scale);
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.1;
        const speed = (105 + Math.random() * 55) * scale;
        sparks.push({
          x, y,
          vx: Math.cos(a) * speed,
          vy: Math.sin(a) * speed * 0.85 - 16,
          color: i % 4 === 0 ? '#fff2c2' : '#f2c166',
          drag: 0.962,
          gravity: 78,
          life: 0,
          maxLife: 2.4 + Math.random() * 0.75,
          r: 1.9,
          trail: [],
          trailMax: 13,
          type
        });
      }
    } else {
      // 二重芯：内側と外側の2色リング
      const outerPal = pal;
      const innerPal = PALETTES[(PALETTES.indexOf(pal) + 2) % PALETTES.length];
      const outerN = Math.round(46 * scale);
      const innerN = Math.round(26 * scale);
      for (let i = 0; i < outerN; i++) {
        const a = (i / outerN) * Math.PI * 2;
        const speed = (172 + (Math.random() - 0.5) * 14) * scale;
        sparks.push({
          x, y,
          vx: Math.cos(a) * speed,
          vy: Math.sin(a) * speed,
          color: outerPal.outer,
          drag: 0.962,
          gravity: 44,
          life: 0,
          maxLife: 1.55 + Math.random() * 0.35,
          r: 2.3,
          trail: [],
          trailMax: 7,
          type: 'nishin'
        });
      }
      for (let i = 0; i < innerN; i++) {
        const a = (i / innerN) * Math.PI * 2;
        const speed = (90 + (Math.random() - 0.5) * 10) * scale;
        sparks.push({
          x, y,
          vx: Math.cos(a) * speed,
          vy: Math.sin(a) * speed,
          color: innerPal.inner,
          drag: 0.956,
          gravity: 36,
          life: 0,
          maxLife: 1.3 + Math.random() * 0.25,
          r: 2.2,
          trail: [],
          trailMax: 5,
          type: 'nishin'
        });
      }
    }

    if (window.WaAudio) window.WaAudio.playFireworkBurst(scale);
  }

  function launchVolley() {
    if (window.WaAudio) window.WaAudio.unlock();
    const xs = [w * 0.26, w * 0.5, w * 0.74];
    const ys = [h * 0.34, h * 0.24, h * 0.34];
    xs.forEach((x, idx) => {
      setTimeout(() => launchRocket(x, ys[idx]), idx * 240);
    });
  }

  function drawBackground(now) {
    // 夜空
    const sky = ctx.createLinearGradient(0, 0, 0, horizonY);
    sky.addColorStop(0, '#070b16');
    sky.addColorStop(0.55, '#111930');
    sky.addColorStop(1, '#1c243d');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, horizonY);

    // 星
    for (const s of stars) {
      const tw = 0.72 + 0.28 * Math.sin(now * 0.0011 + s.phase);
      ctx.fillStyle = `rgba(255, 245, 220, ${s.a * tw})`;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // 静かな三日月〜満月風のほのかな月
    const mx = w * 0.84, my = h * 0.16, mr = Math.max(14, Math.min(w, h) * 0.032);
    const mg = ctx.createRadialGradient(mx, my, mr * 0.2, mx, my, mr * 3.5);
    mg.addColorStop(0, 'rgba(255, 238, 194, 0.28)');
    mg.addColorStop(1, 'rgba(255, 238, 194, 0)');
    ctx.fillStyle = mg;
    ctx.beginPath(); ctx.arc(mx, my, mr * 3.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f8ebc6';
    ctx.beginPath(); ctx.arc(mx, my, mr, 0, Math.PI * 2); ctx.fill();

    // 開花時の空の穏やかな照り返し
    for (const g of glows) {
      const a = Math.max(0, 1 - g.life / g.maxLife) * 0.2;
      const rg = ctx.createRadialGradient(g.x, g.y, 4, g.x, g.y, g.r);
      rg.addColorStop(0, hexToRgba(g.color, a));
      rg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.arc(g.x, g.y, g.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // 遠景の山並みシルエット
    ctx.fillStyle = '#0d1324';
    ctx.beginPath();
    ctx.moveTo(0, horizonY);
    ctx.quadraticCurveTo(w * 0.18, horizonY - 46, w * 0.36, horizonY - 14);
    ctx.quadraticCurveTo(w * 0.56, horizonY - 58, w * 0.78, horizonY - 22);
    ctx.quadraticCurveTo(w * 0.92, horizonY - 42, w, horizonY - 10);
    ctx.lineTo(w, horizonY + 2);
    ctx.lineTo(0, horizonY + 2);
    ctx.closePath();
    ctx.fill();

    // 水辺の小さな鳥居シルエットと灯り
    const tx = w * 0.5;
    const tw = Math.min(36, Math.max(22, w * 0.04));
    const th = tw * 1.15;
    ctx.strokeStyle = '#5c211b';
    ctx.lineWidth = Math.max(3, tw * 0.11);
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(tx - tw * 0.5, horizonY + 1); ctx.lineTo(tx - tw * 0.5, horizonY - th); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(tx + tw * 0.5, horizonY + 1); ctx.lineTo(tx + tw * 0.5, horizonY - th); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(tx - tw * 0.82, horizonY - th + 4); ctx.lineTo(tx + tw * 0.82, horizonY - th + 4); ctx.stroke();
    ctx.lineWidth = Math.max(2, tw * 0.08);
    ctx.beginPath(); ctx.moveTo(tx - tw * 0.68, horizonY - th * 0.72); ctx.lineTo(tx + tw * 0.68, horizonY - th * 0.72); ctx.stroke();

    // 静かな水面
    const water = ctx.createLinearGradient(0, horizonY, 0, h);
    water.addColorStop(0, '#10182b');
    water.addColorStop(0.5, '#0b1020');
    water.addColorStop(1, '#060912');
    ctx.fillStyle = water;
    ctx.fillRect(0, horizonY, w, h - horizonY);

    // 岸辺のほのかな灯りの筋
    ctx.fillStyle = 'rgba(217, 177, 92, 0.22)';
    ctx.fillRect(0, horizonY - 1, w, 2);
  }

  function hexToRgba(hex, alpha) {
    const clean = hex.replace('#', '');
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }

  function drawWaterReflection(x, y, r, color, alpha, now) {
    if (y >= horizonY) return;
    const dist = horizonY - y;
    const ry = horizonY + dist * 0.42;
    if (ry > h + 20) return;
    const wave = Math.sin(now * 0.004 + y * 0.1 + x * 0.03) * 3;
    ctx.fillStyle = hexToRgba(color, alpha * 0.28);
    ctx.beginPath();
    ctx.ellipse(x + wave, ry, r * 1.9, Math.max(1.2, r * 0.65), 0, 0, Math.PI * 2);
    ctx.fill();
  }

  function frame(now) {
    const dt = Math.min(0.05, (now - lastTime) * 0.001 || 0.016);
    lastTime = now;

    // 自動打ち上げ
    if (autoLaunch) {
      autoTimer -= dt;
      if (autoTimer <= 0) {
        launchRocket(
          w * (0.18 + Math.random() * 0.64),
          h * (0.16 + Math.random() * 0.28)
        );
        autoTimer = 1.9 + Math.random() * 1.5;
      }
    }

    // 更新：ロケット
    const nextRockets = [];
    for (const r of rockets) {
      r.t += dt;
      const p = Math.min(1, r.t / r.dur);
      const ease = 1 - Math.pow(1 - p, 2.2);
      r.x = r.sx + (r.tx - r.sx) * ease;
      r.y = r.sy + (r.ty - r.sy) * ease;
      r.trail.push({ x: r.x, y: r.y });
      if (r.trail.length > 10) r.trail.shift();

      if (p >= 1) {
        burst(r);
      } else {
        nextRockets.push(r);
      }
    }
    rockets = nextRockets;

    // 更新：火花
    const nextSparks = [];
    for (const s of sparks) {
      s.life += dt;
      if (s.life >= s.maxLife) continue;
      s.trail.push({ x: s.x, y: s.y });
      if (s.trail.length > s.trailMax) s.trail.shift();
      const dragFactor = Math.pow(s.drag, dt * 60);
      s.vx *= dragFactor;
      s.vy = s.vy * dragFactor + s.gravity * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      nextSparks.push(s);
    }
    sparks = nextSparks;

    // 更新：空の照り返し
    glows.forEach((g) => { g.life += dt; });
    glows = glows.filter((g) => g.life < g.maxLife);

    // 描画
    drawBackground(now);

    // ロケット描画
    for (const r of rockets) {
      for (let i = 1; i < r.trail.length; i++) {
        const a = i / r.trail.length;
        ctx.strokeStyle = `rgba(255, 224, 150, ${a * 0.6})`;
        ctx.lineWidth = 1.6 * a;
        ctx.beginPath();
        ctx.moveTo(r.trail[i - 1].x, r.trail[i - 1].y);
        ctx.lineTo(r.trail[i].x, r.trail[i].y);
        ctx.stroke();
      }
      ctx.fillStyle = '#fff5cf';
      ctx.beginPath();
      ctx.arc(r.x, r.y, 2.5, 0, Math.PI * 2);
      ctx.fill();
      drawWaterReflection(r.x, r.y, 2.5, '#ffdf92', 0.6, now);
    }

    // 火花描画＋水面反射
    for (const s of sparks) {
      const progress = s.life / s.maxLife;
      const alpha = Math.max(0, Math.pow(1 - progress, 1.35));
      if (s.trail.length > 1) {
        ctx.beginPath();
        ctx.moveTo(s.trail[0].x, s.trail[0].y);
        for (let i = 1; i < s.trail.length; i++) {
          ctx.lineTo(s.trail[i].x, s.trail[i].y);
        }
        ctx.lineTo(s.x, s.y);
        ctx.strokeStyle = hexToRgba(s.color, alpha * 0.72);
        ctx.lineWidth = Math.max(1, s.r * (1 - progress * 0.5));
        ctx.lineCap = 'round';
        ctx.stroke();
      }
      ctx.fillStyle = hexToRgba(s.color, alpha);
      ctx.beginPath();
      ctx.arc(s.x, s.y, Math.max(0.8, s.r * (1 - progress * 0.35)), 0, Math.PI * 2);
      ctx.fill();

      drawWaterReflection(s.x, s.y, s.r, s.color, alpha, now);
    }

    // 水面の柔らかな横波ライン
    ctx.strokeStyle = 'rgba(200, 218, 255, 0.05)';
    ctx.lineWidth = 1;
    for (let i = 1; i <= 5; i++) {
      const wy = horizonY + i * ((h - horizonY) / 6);
      const shift = Math.sin(now * 0.001 + i) * 18;
      ctx.beginPath();
      ctx.moveTo(shift, wy);
      ctx.lineTo(w + shift, wy);
      ctx.stroke();
    }

    rafId = requestAnimationFrame(frame);
  }

  function handleLaunchEvent(clientX, clientY) {
    if (window.WaAudio) window.WaAudio.unlock();
    if (!userLaunched) {
      userLaunched = true;
      hintEl.classList.add('is-faded');
    }
    launchRocket(clientX, Math.min(clientY, horizonY * 0.8));
  }

  // イベント
  canvas.addEventListener('pointerdown', (e) => {
    if (e.button !== undefined && e.button !== 0) return;
    isPointerDown = true;
    lastDragLaunch = performance.now();
    handleLaunchEvent(e.clientX, e.clientY);
  });

  canvas.addEventListener('pointermove', (e) => {
    if (!isPointerDown) return;
    const now = performance.now();
    if (now - lastDragLaunch > 290) {
      lastDragLaunch = now;
      handleLaunchEvent(e.clientX, e.clientY);
    }
  });

  window.addEventListener('pointerup', () => { isPointerDown = false; });
  window.addEventListener('pointercancel', () => { isPointerDown = false; });

  shellBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      if (window.WaAudio) window.WaAudio.playClick();
      selectedShell = btn.dataset.shell;
      shellBtns.forEach((b) => b.classList.toggle('is-active', b === btn));
    });
  });

  volleyBtn.addEventListener('click', () => {
    if (window.WaAudio) window.WaAudio.playClick();
    launchVolley();
  });

  autoBtn.addEventListener('click', () => {
    if (window.WaAudio) window.WaAudio.playClick();
    autoLaunch = !autoLaunch;
    autoBtn.classList.toggle('is-auto-on', autoLaunch);
    autoBtn.setAttribute('aria-pressed', autoLaunch ? 'true' : 'false');
    autoBtn.textContent = autoLaunch ? '🌙 自動: ON' : '🌙 自動: OFF';
  });

  window.addEventListener('resize', resize);
  window.addEventListener('orientationchange', () => setTimeout(resize, 120));
  window.addEventListener('pagehide', () => cancelAnimationFrame(rafId));

  // 初期化
  window.ToshinoseApp.init({ swPath: '../sw.js', allowScroll: false });
  resize();
  // 最初に穏やかな一発をすぐ咲かせる
  launchRocket(w * 0.5, h * 0.28, 'nishin');
  lastTime = performance.now();
  rafId = requestAnimationFrame(frame);
})();
