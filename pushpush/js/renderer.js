/**
 * Saiki Push! - 高精細 Canvas 2D レンダラー
 * Retina / HiDPI 対応、レスポンシブ自動フィット、名産品イラスト描画、補間アニメーション
 */

import { SPECIALTIES } from './stages.js';

export class BoardRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.tileSize = 48;
    this.offsetX = 0;
    this.offsetY = 0;
    this.dpr = Math.min(window.devicePixelRatio || 1, 3);

    // 補間表示用のビジュアル座標
    this.visualPlayer = { x: 0, y: 0 };
    this.visualBoxes = new Map(); // id -> { x, y }
    this.lastTime = 0;
    this.pulsePhase = 0;
    this.particles = [];
    this.walkHintPath = [];
  }

  syncImmediate(game) {
    this.visualPlayer = { x: game.player.x, y: game.player.y };
    this.visualBoxes.clear();
    for (const b of game.boxes) {
      this.visualBoxes.set(b.id, { x: b.x, y: b.y });
    }
    this.particles = [];
  }

  spawnSparkles(gridX, gridY, color = '#22c55e') {
    for (let i = 0; i < 12; i++) {
      const angle = (Math.PI * 2 * i) / 12 + Math.random() * 0.3;
      const speed = 0.04 + Math.random() * 0.08;
      this.particles.push({
        x: gridX + 0.5,
        y: gridY + 0.5,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 1.0,
        color
      });
    }
  }

  resize(containerWidth, containerHeight, game) {
    if (!game || game.width === 0 || game.height === 0) return;
    this.dpr = Math.min(window.devicePixelRatio || 1, 3);

    const w = Math.max(120, Math.floor(containerWidth));
    const h = Math.max(120, Math.floor(containerHeight));

    this.canvas.width = Math.floor(w * this.dpr);
    this.canvas.height = Math.floor(h * this.dpr);
    this.canvas.style.width = `${w}px`;
    this.canvas.style.height = `${h}px`;

    const pad = 12;
    const availW = Math.max(60, w - pad * 2);
    const availH = Math.max(60, h - pad * 2);

    this.tileSize = Math.floor(Math.min(availW / game.width, availH / game.height));
    this.tileSize = Math.max(24, Math.min(84, this.tileSize));

    const boardW = this.tileSize * game.width;
    const boardH = this.tileSize * game.height;
    this.offsetX = Math.floor((w - boardW) / 2);
    this.offsetY = Math.floor((h - boardH) / 2);
  }

  /**
   * 画面クライアント座標から盤面タイル座標 (gx, gy) を算出
   */
  clientToGrid(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    const x = clientX - rect.left - this.offsetX;
    const y = clientY - rect.top - this.offsetY;
    return {
      gx: Math.floor(x / this.tileSize),
      gy: Math.floor(y / this.tileSize)
    };
  }

  update(dt, game) {
    const speed = Math.min(1, dt * 0.022);
    this.pulsePhase += dt * 0.004;

    this.visualPlayer.x += (game.player.x - this.visualPlayer.x) * speed;
    this.visualPlayer.y += (game.player.y - this.visualPlayer.y) * speed;
    if (Math.abs(game.player.x - this.visualPlayer.x) < 0.005) this.visualPlayer.x = game.player.x;
    if (Math.abs(game.player.y - this.visualPlayer.y) < 0.005) this.visualPlayer.y = game.player.y;

    for (const b of game.boxes) {
      let vb = this.visualBoxes.get(b.id);
      if (!vb) {
        vb = { x: b.x, y: b.y };
        this.visualBoxes.set(b.id, vb);
      }
      vb.x += (b.x - vb.x) * speed;
      vb.y += (b.y - vb.y) * speed;
      if (Math.abs(b.x - vb.x) < 0.005) vb.x = b.x;
      if (Math.abs(b.y - vb.y) < 0.005) vb.y = b.y;
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx * (dt * 0.06);
      p.y += p.vy * (dt * 0.06);
      p.life -= dt * 0.0024;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
      }
    }
  }

  render(now, game) {
    if (!this.lastTime) this.lastTime = now;
    const dt = Math.min(50, now - this.lastTime);
    this.lastTime = now;

    this.update(dt, game);

    const ctx = this.ctx;
    ctx.save();
    ctx.scale(this.dpr, this.dpr);

    const logicalW = this.canvas.width / this.dpr;
    const logicalH = this.canvas.height / this.dpr;
    ctx.clearRect(0, 0, logicalW, logicalH);

    if (!game || !game.stage) {
      ctx.restore();
      return;
    }

    const ts = this.tileSize;
    const specialty = SPECIALTIES[game.stage.specialtyId] || SPECIALTIES.buri;

    // 盤面背景フレーム（木の港デッキ風）
    const boardW = ts * game.width;
    const boardH = ts * game.height;
    this.roundRect(ctx, this.offsetX - 6, this.offsetY - 6, boardW + 12, boardH + 12, 14);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.35)';
    ctx.fill();

    // 1. タイル（床・壁・氷・出荷マット）描画
    for (let y = 0; y < game.height; y++) {
      for (let x = 0; x < game.width; x++) {
        const ch = game.grid[y][x];
        const px = this.offsetX + x * ts;
        const py = this.offsetY + y * ts;

        if (ch === '#') {
          this.drawWall(ctx, px, py, ts, x, y);
        } else if (ch === '~') {
          this.drawIceFloor(ctx, px, py, ts, x, y);
        } else {
          this.drawNormalFloor(ctx, px, py, ts, x, y);
          if (ch === '.') {
            this.drawGoalMat(ctx, px, py, ts);
          }
        }
      }
    }

    // 手鉤モード時に引っ張れる箱のハイライト座標を算出
    const pullableIds = new Set();
    if (game.hookMode && game.hooksLeft > 0) {
      for (const t of game.getPullableTargets()) {
        pullableIds.add(t.box.id);
      }
    }

    // 2. 名産品荷物描画
    for (const b of game.boxes) {
      const vb = this.visualBoxes.get(b.id) || b;
      const px = this.offsetX + vb.x * ts;
      const py = this.offsetY + vb.y * ts;
      const onGoal = game.goals.has(game.key(b.x, b.y));
      const isPullTarget = pullableIds.has(b.id);
      this.drawCrate(ctx, px, py, ts, specialty, onGoal, isPullTarget);
    }

    // 3. プレイヤー描画
    const playerPx = this.offsetX + this.visualPlayer.x * ts;
    const playerPy = this.offsetY + this.visualPlayer.y * ts;
    this.drawPlayer(ctx, playerPx, playerPy, ts, game.player.dir, game.hookMode);

    // 4. パーティクル描画
    for (const p of this.particles) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, p.life);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(this.offsetX + p.x * ts, this.offsetY + p.y * ts, Math.max(2, ts * 0.08), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    ctx.restore();
  }

  roundRect(ctx, x, y, w, h, r) {
    const rad = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.arcTo(x + w, y, x + w, y + h, rad);
    ctx.arcTo(x + w, y + h, x, y + h, rad);
    ctx.arcTo(x, y + h, x, y, rad);
    ctx.arcTo(x, y, x + w, y, rad);
    ctx.closePath();
  }

  drawNormalFloor(ctx, x, y, ts, gx, gy) {
    const alt = (gx + gy) % 2 === 0;
    ctx.fillStyle = alt ? '#f8fafc' : '#f1f5f9';
    ctx.fillRect(x, y, ts, ts);
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.28)';
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, ts - 1, ts - 1);
  }

  drawIceFloor(ctx, x, y, ts, gx, gy) {
    const grad = ctx.createLinearGradient(x, y, x + ts, y + ts);
    grad.addColorStop(0, '#bae6fd');
    grad.addColorStop(1, '#7dd3fc');
    ctx.fillStyle = grad;
    ctx.fillRect(x, y, ts, ts);

    // 氷の反射斜線
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
    ctx.lineWidth = Math.max(1.5, ts * 0.06);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x + ts * 0.2, y + ts * 0.45);
    ctx.lineTo(x + ts * 0.45, y + ts * 0.2);
    ctx.moveTo(x + ts * 0.45, y + ts * 0.78);
    ctx.lineTo(x + ts * 0.78, y + ts * 0.45);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(14, 165, 233, 0.35)';
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, ts - 1, ts - 1);
    ctx.restore();
  }

  drawWall(ctx, x, y, ts) {
    const pad = Math.max(1, ts * 0.04);
    this.roundRect(ctx, x + pad, y + pad, ts - pad * 2, ts - pad * 2, ts * 0.14);
    const grad = ctx.createLinearGradient(x, y, x, y + ts);
    grad.addColorStop(0, '#475569');
    grad.addColorStop(1, '#1e293b');
    ctx.fillStyle = grad;
    ctx.fill();

    // 港石垣風のハイライト＆目地
    ctx.strokeStyle = 'rgba(255,255,255,0.14)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(x + ts * 0.15, y + ts * 0.5);
    ctx.lineTo(x + ts * 0.85, y + ts * 0.5);
    ctx.moveTo(x + ts * 0.5, y + ts * 0.12);
    ctx.lineTo(x + ts * 0.5, y + ts * 0.5);
    ctx.stroke();
  }

  drawGoalMat(ctx, x, y, ts) {
    const pulse = 0.85 + Math.sin(this.pulsePhase) * 0.15;
    const pad = ts * 0.14;
    ctx.save();
    this.roundRect(ctx, x + pad, y + pad, ts - pad * 2, ts - pad * 2, ts * 0.18);
    ctx.fillStyle = `rgba(16, 185, 129, ${0.18 * pulse})`;
    ctx.fill();
    ctx.lineWidth = Math.max(2, ts * 0.055);
    ctx.setLineDash([ts * 0.14, ts * 0.09]);
    ctx.strokeStyle = '#10b981';
    ctx.stroke();

    // 中央の出荷ターゲット菱形
    ctx.setLineDash([]);
    ctx.fillStyle = '#059669';
    const cx = x + ts / 2;
    const cy = y + ts / 2;
    const r = ts * 0.14;
    ctx.beginPath();
    ctx.moveTo(cx, cy - r);
    ctx.lineTo(cx + r, cy);
    ctx.lineTo(cx, cy + r);
    ctx.lineTo(cx - r, cy);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  drawCrate(ctx, x, y, ts, specialty, onGoal, isPullTarget) {
    const pad = ts * 0.09;
    const w = ts - pad * 2;
    const h = ts - pad * 2;
    const bx = x + pad;
    const by = y + pad;

    ctx.save();

    // 影
    this.roundRect(ctx, bx + ts * 0.03, by + ts * 0.05, w, h, ts * 0.16);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.25)';
    ctx.fill();

    // 木箱ベース
    this.roundRect(ctx, bx, by, w, h, ts * 0.16);
    const grad = ctx.createLinearGradient(bx, by, bx, by + h);
    if (onGoal) {
      grad.addColorStop(0, '#34d399');
      grad.addColorStop(1, '#059669');
    } else {
      grad.addColorStop(0, '#fcd34d');
      grad.addColorStop(1, specialty.crateColor || '#d97706');
    }
    ctx.fillStyle = grad;
    ctx.fill();

    ctx.lineWidth = Math.max(1.8, ts * 0.05);
    ctx.strokeStyle = isPullTarget ? '#ef4444' : onGoal ? '#065f46' : '#78350f';
    ctx.stroke();

    // 内枠ラベルプレート
    const innerPad = w * 0.14;
    this.roundRect(ctx, bx + innerPad, by + innerPad, w - innerPad * 2, h - innerPad * 2, ts * 0.1);
    ctx.fillStyle = onGoal ? '#ecfdf5' : '#fffbeb';
    ctx.fill();

    // 名産品アイコンを中央に描画
    this.drawSpecialtyEmblem(ctx, bx + w / 2, by + h / 2, w * 0.29, specialty.id);

    // 手鉤ターゲット強調リング
    if (isPullTarget) {
      const pulse = 0.5 + 0.5 * Math.sin(this.pulsePhase * 2.5);
      ctx.strokeStyle = `rgba(239, 68, 68, ${0.55 + pulse * 0.45})`;
      ctx.lineWidth = Math.max(2.5, ts * 0.07);
      this.roundRect(ctx, bx - 2, by - 2, w + 4, h + 4, ts * 0.18);
      ctx.stroke();
    }

    // 出荷完了チェックバッジ
    if (onGoal) {
      const br = ts * 0.14;
      const cx = bx + w - br * 0.6;
      const cy = by + br * 0.6;
      ctx.fillStyle = '#059669';
      ctx.beginPath();
      ctx.arc(cx, cy, br, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = Math.max(1.5, ts * 0.045);
      ctx.beginPath();
      ctx.moveTo(cx - br * 0.45, cy);
      ctx.lineTo(cx - br * 0.1, cy + br * 0.4);
      ctx.lineTo(cx + br * 0.48, cy - br * 0.35);
      ctx.stroke();
    }

    ctx.restore();
  }

  drawSpecialtyEmblem(ctx, cx, cy, r, id) {
    ctx.save();
    switch (id) {
      case 'buri': {
        // 豊後水道ブリ（青い魚シルエット）
        ctx.fillStyle = '#0284c7';
        ctx.beginPath();
        ctx.ellipse(cx - r * 0.1, cy, r * 0.85, r * 0.46, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(cx + r * 0.6, cy);
        ctx.lineTo(cx + r * 1.05, cy - r * 0.42);
        ctx.lineTo(cx + r * 1.05, cy + r * 0.42);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#facc15';
        ctx.fillRect(cx - r * 0.65, cy - r * 0.06, r * 1.0, r * 0.14);
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(cx - r * 0.55, cy - r * 0.1, r * 0.12, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      case 'gomadashi': {
        // ごまだし瓶
        ctx.fillStyle = '#92400e';
        this.roundRect(ctx, cx - r * 0.48, cy - r * 0.35, r * 0.96, r * 1.1, r * 0.2);
        ctx.fill();
        ctx.fillStyle = '#fbbf24';
        ctx.fillRect(cx - r * 0.42, cy - r * 0.05, r * 0.84, r * 0.48);
        ctx.fillStyle = '#dc2626';
        this.roundRect(ctx, cx - r * 0.36, cy - r * 0.68, r * 0.72, r * 0.35, r * 0.08);
        ctx.fill();
        break;
      }
      case 'sushi': {
        // 佐伯寿司（シャリ＋大トロ/マグロネタ）
        ctx.fillStyle = '#ffffff';
        this.roundRect(ctx, cx - r * 0.75, cy - r * 0.05, r * 1.5, r * 0.65, r * 0.25);
        ctx.fill();
        ctx.strokeStyle = '#cbd5e1';
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.fillStyle = '#ef4444';
        this.roundRect(ctx, cx - r * 0.88, cy - r * 0.52, r * 1.76, r * 0.58, r * 0.28);
        ctx.fill();
        ctx.fillStyle = '#fca5a5';
        ctx.fillRect(cx - r * 0.55, cy - r * 0.38, r * 1.1, r * 0.12);
        break;
      }
      case 'gyorokke': {
        // ぎょろっけ（こんがり揚げ色）
        ctx.fillStyle = '#d97706';
        ctx.beginPath();
        ctx.ellipse(cx, cy + r * 0.05, r * 0.85, r * 0.62, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.arc(cx - r * 0.25, cy - r * 0.12, r * 0.12, 0, Math.PI * 2);
        ctx.arc(cx + r * 0.2, cy + r * 0.15, r * 0.1, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      case 'lemon': {
        // 大入島マリンレモン
        ctx.fillStyle = '#eab308';
        ctx.beginPath();
        ctx.ellipse(cx, cy + r * 0.08, r * 0.82, r * 0.6, -0.25, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#16a34a';
        ctx.beginPath();
        ctx.ellipse(cx + r * 0.25, cy - r * 0.58, r * 0.36, r * 0.18, 0.4, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      case 'shiitake': {
        // 原木しいたけ
        ctx.fillStyle = '#f5f5f4';
        ctx.fillRect(cx - r * 0.2, cy + r * 0.1, r * 0.4, r * 0.62);
        ctx.fillStyle = '#78350f';
        ctx.beginPath();
        ctx.ellipse(cx, cy - r * 0.05, r * 0.88, r * 0.52, 0, Math.PI, 0, false);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#fef3c7';
        ctx.fillRect(cx - r * 0.25, cy - r * 0.38, r * 0.5, r * 0.12);
        break;
      }
      case 'inbicha': {
        // 因尾茶の茶葉＆湯呑み
        ctx.fillStyle = '#16a34a';
        ctx.beginPath();
        ctx.ellipse(cx - r * 0.28, cy - r * 0.15, r * 0.48, r * 0.26, -0.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#22c55e';
        ctx.beginPath();
        ctx.ellipse(cx + r * 0.28, cy + r * 0.1, r * 0.48, r * 0.26, 0.6, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      case 'hiougi': {
        // 蒲江のひおうぎ貝（色鮮やかな扇形）
        ctx.fillStyle = '#f43f5e';
        ctx.beginPath();
        ctx.moveTo(cx, cy + r * 0.72);
        ctx.arc(cx, cy + r * 0.35, r * 0.95, Math.PI * 1.15, Math.PI * 1.85, false);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#fda4af';
        ctx.lineWidth = Math.max(1, r * 0.1);
        for (let a = -0.35; a <= 0.35; a += 0.35) {
          ctx.beginPath();
          ctx.moveTo(cx, cy + r * 0.55);
          ctx.lineTo(cx + Math.sin(a) * r * 0.85, cy - r * 0.45);
          ctx.stroke();
        }
        ctx.fillStyle = '#fef3c7';
        ctx.beginPath();
        ctx.ellipse(cx, cy + r * 0.68, r * 0.32, r * 0.14, 0, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      case 'himono': {
        // 米水津のあじ干物（開き）
        ctx.fillStyle = '#0ea5e9';
        ctx.beginPath();
        ctx.ellipse(cx - r * 0.26, cy, r * 0.42, r * 0.72, 0.15, 0, Math.PI * 2);
        ctx.ellipse(cx + r * 0.26, cy, r * 0.42, r * 0.72, -0.15, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fef9c3';
        ctx.beginPath();
        ctx.ellipse(cx - r * 0.18, cy + r * 0.05, r * 0.22, r * 0.5, 0.15, 0, Math.PI * 2);
        ctx.ellipse(cx + r * 0.18, cy + r * 0.05, r * 0.22, r * 0.5, -0.15, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#0284c7';
        ctx.beginPath();
        ctx.moveTo(cx, cy + r * 0.55);
        ctx.lineTo(cx - r * 0.35, cy + r * 0.92);
        ctx.lineTo(cx + r * 0.35, cy + r * 0.92);
        ctx.closePath();
        ctx.fill();
        break;
      }
      case 'ramen':
      default: {
        // 佐伯ラーメン丼
        ctx.fillStyle = '#dc2626';
        ctx.beginPath();
        ctx.arc(cx, cy - r * 0.05, r * 0.82, 0, Math.PI, false);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#fde68a';
        ctx.fillRect(cx - r * 0.68, cy - r * 0.25, r * 1.36, r * 0.22);
        ctx.fillStyle = '#78350f';
        ctx.beginPath();
        ctx.arc(cx + r * 0.22, cy - r * 0.35, r * 0.22, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
    }
    ctx.restore();
  }

  drawPlayer(ctx, x, y, ts, dir, hookMode) {
    const cx = x + ts / 2;
    const cy = y + ts / 2;
    const r = ts * 0.34;

    ctx.save();

    // 手鉤モードオーラ
    if (hookMode) {
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = Math.max(2, ts * 0.06);
      ctx.beginPath();
      ctx.arc(cx, cy, r * 1.25, 0, Math.PI * 2);
      ctx.stroke();
    }

    // 影
    ctx.fillStyle = 'rgba(15, 23, 42, 0.24)';
    ctx.beginPath();
    ctx.ellipse(cx, cy + r * 0.88, r * 0.78, r * 0.28, 0, 0, Math.PI * 2);
    ctx.fill();

    // はっぴ（胴体）
    ctx.fillStyle = '#0284c7';
    this.roundRect(ctx, cx - r * 0.65, cy - r * 0.1, r * 1.3, r * 0.92, r * 0.35);
    ctx.fill();
    ctx.strokeStyle = '#0369a1';
    ctx.lineWidth = Math.max(1.5, ts * 0.04);
    ctx.stroke();

    // 顔
    ctx.fillStyle = '#fde68a';
    ctx.beginPath();
    ctx.arc(cx, cy - r * 0.28, r * 0.62, 0, Math.PI * 2);
    ctx.fill();

    // 港キャップ / ハチマキ
    ctx.fillStyle = hookMode ? '#ef4444' : '#f97316';
    ctx.beginPath();
    ctx.arc(cx, cy - r * 0.42, r * 0.62, Math.PI, 0, false);
    ctx.closePath();
    ctx.fill();

    // 向きに応じた目の位置
    let ex = 0;
    let ey = 0;
    if (dir === 'left') ex = -r * 0.2;
    if (dir === 'right') ex = r * 0.2;
    if (dir === 'up') ey = -r * 0.14;
    if (dir === 'down') ey = r * 0.08;

    if (dir !== 'up') {
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(cx - r * 0.2 + ex, cy - r * 0.22 + ey, r * 0.09, 0, Math.PI * 2);
      ctx.arc(cx + r * 0.2 + ex, cy - r * 0.22 + ey, r * 0.09, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }
}
