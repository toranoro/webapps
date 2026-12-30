// backgrounds.js - 9 distinct multi-layer scrolling parallax stage backgrounds
(function () {
  "use strict";

  const CFG = window.EXD_CONFIG;
  const W = CFG.GAME_W;
  const H = CFG.GAME_H;

  class BackgroundRenderer {
    constructor() {
      this.scroll = 0;
      this.time = 0;
      this.seedItems = [];
      for (let i = 0; i < 65; i++) {
        this.seedItems.push({
          x: Math.random() * W,
          y: Math.random() * H,
          s: 0.4 + Math.random() * 1.8,
          w: 20 + Math.random() * 70,
          h: 16 + Math.random() * 55,
          phase: Math.random() * Math.PI * 2,
          colorIdx: i % 3
        });
      }
      this.lightningAlpha = 0;
      this.lightningTimer = 2.5;
    }

    reset() {
      this.scroll = 0;
      this.lightningAlpha = 0;
      this.lightningTimer = 2.0;
    }

    update(dt, stageIndex, speedMult = 1) {
      this.time += dt;
      this.scroll += dt * (85 + stageIndex * 4) * speedMult;

      if (stageIndex === 2) { // Thunder clouds lightning
        this.lightningTimer -= dt;
        if (this.lightningTimer <= 0) {
          this.lightningAlpha = 0.55;
          this.lightningTimer = 1.6 + Math.random() * 3.2;
        }
        this.lightningAlpha = Math.max(0, this.lightningAlpha - dt * 2.2);
      } else {
        this.lightningAlpha = 0;
      }
    }

    draw(ctx, stageIndex) {
      const stage = CFG.STAGES[stageIndex] || CFG.STAGES[0];
      const p = stage.palette;

      // Base vertical gradient
      const grad = ctx.createLinearGradient(0, 0, 0, H);
      grad.addColorStop(0, p.bgTop);
      grad.addColorStop(1, p.bgBot);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);

      switch (stageIndex) {
        case 0: this._drawOcean(ctx, p); break;
        case 1: this._drawCanyon(ctx, p); break;
        case 2: this._drawThunder(ctx, p); break;
        case 3: this._drawIceLab(ctx, p); break;
        case 4: this._drawVolcano(ctx, p); break;
        case 5: this._drawStratosphere(ctx, p); break;
        case 6: this._drawOrbitalRuins(ctx, p); break;
        case 7: this._drawCyberCore(ctx, p); break;
        case 8: this._drawSingularity(ctx, p); break;
        default: this._drawOcean(ctx, p);
      }
    }

    _drawOcean(ctx, p) {
      // Shimmering ocean wave bands
      ctx.strokeStyle = "rgba(180, 240, 255, 0.22)";
      ctx.lineWidth = 2;
      const bandGap = 36;
      const offset = this.scroll % bandGap;
      for (let y = -bandGap; y < H + bandGap; y += bandGap) {
        ctx.beginPath();
        for (let x = 0; x <= W; x += 24) {
          const wy = y + offset + Math.sin(x * 0.03 + this.time * 2.2 + y * 0.05) * 4;
          if (x === 0) ctx.moveTo(x, wy);
          else ctx.lineTo(x, wy);
        }
        ctx.stroke();
      }
      // Islands with foam
      for (let i = 0; i < 6; i++) {
        const it = this.seedItems[i];
        const y = ((it.y + this.scroll * 0.55) % (H + 180)) - 90;
        const r = it.w * 0.55;
        ctx.fillStyle = p.foam;
        ctx.globalAlpha = 0.35;
        ctx.beginPath();
        ctx.ellipse(it.x, y, r + 9 + Math.sin(this.time * 3 + i) * 3, r * 0.72 + 7, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 0.9;
        ctx.fillStyle = "#d9c89a";
        ctx.beginPath();
        ctx.ellipse(it.x, y, r + 2, r * 0.65, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = p.island;
        ctx.beginPath();
        ctx.ellipse(it.x - 2, y - 2, r * 0.78, r * 0.5, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      // High drifting clouds
      for (let i = 10; i < 19; i++) {
        const it = this.seedItems[i];
        const y = ((it.y + this.scroll * 1.15) % (H + 160)) - 80;
        ctx.fillStyle = "rgba(255,255,255,0.20)";
        ctx.beginPath();
        ctx.ellipse(it.x, y, it.w * 1.1, 22, 0, 0, Math.PI * 2);
        ctx.ellipse(it.x - 22, y + 6, it.w * 0.6, 16, 0, 0, Math.PI * 2);
        ctx.ellipse(it.x + 24, y + 5, it.w * 0.65, 16, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    _drawCanyon(ctx, p) {
      // Canyon rock walls on left/right edges
      const step = 48;
      const off = this.scroll % step;
      for (let y = -step; y < H + step; y += step) {
        const yy = y + off;
        const idx = Math.floor((y - this.scroll + 100000) / step);
        const lw = 48 + Math.sin(idx * 0.8) * 20;
        const rw = 48 + Math.cos(idx * 0.7) * 20;
        ctx.fillStyle = "#3a1b14";
        ctx.fillRect(0, yy, lw, step + 1);
        ctx.fillRect(W - rw, yy, rw, step + 1);
        ctx.fillStyle = "#7a3b22";
        ctx.fillRect(lw - 10, yy, 10, step + 1);
        ctx.fillRect(W - rw, yy, 10, step + 1);
      }
      // Steel truss girders spanning across canyon
      const trussGap = 140;
      const tOff = (this.scroll * 0.85) % trussGap;
      ctx.strokeStyle = "rgba(255, 190, 110, 0.25)";
      ctx.lineWidth = 3;
      for (let y = -trussGap; y < H + trussGap; y += trussGap) {
        const yy = y + tOff;
        ctx.fillStyle = "rgba(45, 22, 18, 0.65)";
        ctx.fillRect(0, yy, W, 18);
        ctx.beginPath();
        for (let x = 0; x < W; x += 28) {
          ctx.moveTo(x, yy);
          ctx.lineTo(x + 14, yy + 18);
          ctx.lineTo(x + 28, yy);
        }
        ctx.stroke();
      }
      // Industrial smokestacks / roof pads
      for (let i = 0; i < 8; i++) {
        const it = this.seedItems[i];
        const y = ((it.y + this.scroll * 0.6) % (H + 140)) - 70;
        const x = 80 + (it.x % (W - 160));
        ctx.fillStyle = "rgba(65, 28, 22, 0.72)";
        ctx.fillRect(x - 22, y - 16, 44, 32);
        ctx.strokeStyle = "rgba(255, 165, 80, 0.35)";
        ctx.lineWidth = 1.5;
        ctx.strokeRect(x - 22, y - 16, 44, 32);
      }
    }

    _drawThunder(ctx, p) {
      // Storm cloud layers
      for (let i = 0; i < 24; i++) {
        const it = this.seedItems[i];
        const spd = i < 12 ? 0.5 : 1.1;
        const y = ((it.y + this.scroll * spd) % (H + 180)) - 90;
        ctx.fillStyle = i < 12 ? "rgba(22, 30, 56, 0.7)" : "rgba(70, 92, 138, 0.32)";
        ctx.beginPath();
        ctx.ellipse(it.x, y, it.w * 1.4, 34, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      // Rain streaks
      ctx.strokeStyle = "rgba(200, 230, 255, 0.25)";
      ctx.lineWidth = 1;
      for (let i = 20; i < 60; i++) {
        const it = this.seedItems[i];
        const y = ((it.y + this.scroll * 3.8) % H);
        ctx.beginPath();
        ctx.moveTo(it.x, y);
        ctx.lineTo(it.x - 4, y + 20);
        ctx.stroke();
      }
      // Lightning flash & bolt
      if (this.lightningAlpha > 0.02) {
        ctx.fillStyle = `rgba(210, 240, 255, ${this.lightningAlpha * 0.45})`;
        ctx.fillRect(0, 0, W, H);
        if (this.lightningAlpha > 0.28) {
          ctx.strokeStyle = `rgba(255, 255, 210, ${this.lightningAlpha})`;
          ctx.lineWidth = 3;
          let bx = W * 0.3 + Math.sin(this.time * 12) * 120;
          ctx.beginPath();
          ctx.moveTo(bx, 0);
          for (let y = 60; y < H * 0.7; y += 60) {
            bx += (Math.sin(y * 0.1 + this.time * 30) * 32);
            ctx.lineTo(bx, y);
          }
          ctx.stroke();
        }
      }
    }

    _drawIceLab(ctx, p) {
      // Crystalline floor grid
      const gap = 48;
      const off = this.scroll % gap;
      ctx.strokeStyle = "rgba(210, 248, 255, 0.2)";
      ctx.lineWidth = 1;
      for (let x = 0; x <= W; x += gap) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, H);
        ctx.stroke();
      }
      for (let y = -gap; y <= H + gap; y += gap) {
        ctx.beginPath();
        ctx.moveTo(0, y + off);
        ctx.lineTo(W, y + off);
        ctx.stroke();
      }
      // Ice crystals & lab domes
      for (let i = 0; i < 12; i++) {
        const it = this.seedItems[i];
        const y = ((it.y + this.scroll * 0.75) % (H + 140)) - 70;
        const r = 14 + (it.w % 24);
        ctx.fillStyle = "rgba(180, 242, 255, 0.24)";
        ctx.strokeStyle = "rgba(255, 255, 255, 0.55)";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        for (let k = 0; k < 6; k++) {
          const a = (Math.PI / 3) * k + it.phase;
          const px = it.x + Math.cos(a) * r;
          const py = y + Math.sin(a) * r;
          if (k === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      // Snow particles
      ctx.fillStyle = "rgba(255,255,255,0.65)";
      for (let i = 20; i < 55; i++) {
        const it = this.seedItems[i];
        const y = (it.y + this.scroll * (1.2 + it.s * 0.5)) % H;
        const x = (it.x + Math.sin(this.time * 1.4 + it.phase) * 20 + W) % W;
        ctx.fillRect(x, y, 2 + (it.s > 1.4 ? 1 : 0), 2 + (it.s > 1.4 ? 1 : 0));
      }
    }

    _drawVolcano(ctx, p) {
      // Glowing magma river in center
      ctx.fillStyle = "rgba(255, 95, 20, 0.35)";
      ctx.beginPath();
      ctx.moveTo(W * 0.28, 0);
      for (let y = 0; y <= H; y += 36) {
        const x = W * 0.28 + Math.sin((y - this.scroll * 0.9) * 0.014) * 34;
        ctx.lineTo(x, y);
      }
      for (let y = H; y >= 0; y -= 36) {
        const x = W * 0.72 + Math.sin((y - this.scroll * 0.9) * 0.014) * 34;
        ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.fill();

      // Basalt islands
      for (let i = 0; i < 10; i++) {
        const it = this.seedItems[i];
        const y = ((it.y + this.scroll * 0.65) % (H + 140)) - 70;
        ctx.fillStyle = "rgba(42, 12, 12, 0.85)";
        ctx.strokeStyle = "rgba(255, 130, 30, 0.5)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(it.x, y, it.w * 0.6, it.h * 0.45, it.phase, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      // Rising embers
      for (let i = 20; i < 60; i++) {
        const it = this.seedItems[i];
        const y = (it.y + this.scroll * (1.8 + it.s * 0.7)) % H;
        const x = (it.x + Math.sin(this.time * 2 + it.phase) * 18 + W) % W;
        ctx.fillStyle = i % 2 === 0 ? "#ffcf4d" : "#ff6b2b";
        ctx.fillRect(x, y, 3, 3);
      }
    }

    _drawStratosphere(ctx, p) {
      // Stars emerging at top
      for (let i = 0; i < 45; i++) {
        const it = this.seedItems[i];
        const y = (it.y + this.scroll * (0.4 + it.s * 0.6)) % H;
        const alpha = Math.max(0.15, Math.min(0.95, 1 - y / H + 0.2));
        ctx.fillStyle = `rgba(230, 245, 255, ${alpha})`;
        ctx.fillRect(it.x, y, it.s > 1.5 ? 2 : 1.5, it.s > 1.5 ? 2 : 1.5);
      }
      // Elevator twin rails vertically along center-sides
      const railGap = 40;
      const off = (this.scroll * 1.4) % railGap;
      [88, W - 88].forEach((rx) => {
        ctx.fillStyle = "rgba(110, 175, 235, 0.26)";
        ctx.fillRect(rx - 8, 0, 16, H);
        ctx.fillStyle = "rgba(180, 240, 255, 0.45)";
        for (let y = -railGap; y < H + railGap; y += railGap) {
          ctx.fillRect(rx - 14, y + off, 28, 6);
        }
      });
      // Atmospheric arc at bottom
      ctx.strokeStyle = "rgba(120, 225, 255, 0.45)";
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.arc(W / 2, H + 420, 560, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
    }

    _drawOrbitalRuins(ctx, p) {
      // Starfield
      for (let i = 0; i < 55; i++) {
        const it = this.seedItems[i];
        const y = (it.y + this.scroll * (0.3 + it.s * 0.45)) % H;
        ctx.fillStyle = i % 5 === 0 ? "rgba(216,168,255,0.8)" : "rgba(255,255,255,0.65)";
        ctx.fillRect(it.x, y, it.s > 1.6 ? 2 : 1, it.s > 1.6 ? 2 : 1);
      }
      // Broken station rings & girders
      for (let i = 0; i < 10; i++) {
        const it = this.seedItems[i];
        const y = ((it.y + this.scroll * 0.72) % (H + 160)) - 80;
        ctx.save();
        ctx.translate(it.x, y);
        ctx.rotate(it.phase + this.time * (i % 2 === 0 ? 0.14 : -0.11));
        ctx.strokeStyle = "rgba(190, 175, 225, 0.35)";
        ctx.fillStyle = "rgba(55, 48, 82, 0.6)";
        ctx.lineWidth = 2;
        ctx.fillRect(-it.w * 0.45, -8, it.w * 0.9, 16);
        ctx.strokeRect(-it.w * 0.45, -8, it.w * 0.9, 16);
        if (i % 3 === 0) {
          ctx.beginPath();
          ctx.arc(0, 0, 26, 0.2, Math.PI * 1.3);
          ctx.stroke();
        }
        ctx.restore();
      }
    }

    _drawCyberCore(ctx, p) {
      // Neon perspective corridor grid
      const gap = 48;
      const off = (this.scroll * 1.5) % gap;
      ctx.strokeStyle = "rgba(0, 255, 180, 0.20)";
      ctx.lineWidth = 1.2;
      for (let x = 0; x <= W; x += gap) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, H);
        ctx.stroke();
      }
      for (let y = -gap; y <= H + gap; y += gap) {
        ctx.beginPath();
        ctx.moveTo(0, y + off);
        ctx.lineTo(W, y + off);
        ctx.stroke();
      }
      // Glowing circuit traces
      for (let i = 0; i < 14; i++) {
        const it = this.seedItems[i];
        const y = ((it.y + this.scroll * 1.1) % (H + 140)) - 70;
        const pulse = 0.4 + Math.sin(this.time * 4 + it.phase) * 0.3;
        ctx.strokeStyle = i % 2 === 0
          ? `rgba(0, 255, 220, ${pulse * 0.6})`
          : `rgba(0, 170, 255, ${pulse * 0.6})`;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(it.x, y);
        ctx.lineTo(it.x, y + 40);
        ctx.lineTo(it.x + (i % 2 === 0 ? 30 : -30), y + 60);
        ctx.stroke();
        ctx.fillStyle = "rgba(0, 255, 220, 0.7)";
        ctx.beginPath();
        ctx.arc(it.x, y, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    _drawSingularity(ctx, p) {
      // Warping geometric concentric rings around center-top
      const cx = W / 2;
      const cy = H * 0.32;
      for (let r = 0; r < 10; r++) {
        const radius = ((r * 65 + this.scroll * 0.9) % 620) + 20;
        const alpha = Math.max(0, 0.48 - radius / 1300);
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(this.time * (r % 2 === 0 ? 0.35 : -0.28) + r);
        ctx.strokeStyle = r % 2 === 0
          ? `rgba(255, 90, 220, ${alpha})`
          : `rgba(90, 240, 255, ${alpha})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        const sides = 6;
        for (let k = 0; k <= sides; k++) {
          const a = (Math.PI * 2 * k) / sides;
          const px = Math.cos(a) * radius;
          const py = Math.sin(a) * radius;
          if (k === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();
        ctx.restore();
      }
      // Hyperspace stars
      for (let i = 0; i < 40; i++) {
        const it = this.seedItems[i];
        const ang = it.phase + this.time * 0.15;
        const dist = ((it.w * 4 + this.scroll * 1.6) % 480);
        const sx = cx + Math.cos(ang) * dist;
        const sy = cy + Math.sin(ang) * dist;
        ctx.fillStyle = "rgba(255,220,255,0.75)";
        ctx.fillRect(sx, sy, 2, 2);
      }
    }
  }

  window.EXD_BackgroundRenderer = BackgroundRenderer;
})();
