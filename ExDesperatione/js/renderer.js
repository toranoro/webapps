// renderer.js - Crisp retro-modern Canvas renderer (sprites, glow bullets, HUD, charge beam, boss visuals)
(function () {
  "use strict";

  const CFG = window.EXD_CONFIG;
  const W = CFG.GAME_W;
  const H = CFG.GAME_H;

  class GameRenderer {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d");
      this.canvas.width = W;
      this.canvas.height = H;
    }

    render(game, bg) {
      const ctx = this.ctx;
      const stage = CFG.STAGES[game.stageIndex] || CFG.STAGES[0];
      ctx.save();

      // Screen shake
      if (game.shake > 0.2) {
        const sx = (Math.random() - 0.5) * game.shake * 2;
        const sy = (Math.random() - 0.5) * game.shake * 2;
        ctx.translate(sx, sy);
      }

      // 1. Parallax Stage Background
      bg.draw(ctx, game.stageIndex);

      // Subtle scanline/vignette arcade framing
      const vig = ctx.createRadialGradient(W / 2, H / 2, H * 0.26, W / 2, H / 2, H * 0.72);
      vig.addColorStop(0, "rgba(0,0,0,0)");
      vig.addColorStop(1, "rgba(0,0,0,0.42)");
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, W, H);

      // 2. Player Charge Beam (behind ship, above background)
      if (game.player.beamTimer > 0) {
        this._drawChargeBeam(ctx, game.player);
      }

      // 3. Flash Bomb Screen Wave
      if (game.player.bombTimer > 0) {
        const t = game.player.bombTimer / CFG.BOMB_DURATION;
        const rad = (1 - t) * 640 + 60;
        const bGrad = ctx.createRadialGradient(game.player.x, game.player.y, rad * 0.2, game.player.x, game.player.y, rad);
        bGrad.addColorStop(0, `rgba(255,255,255,${t * 0.55})`);
        bGrad.addColorStop(0.7, `rgba(255,220,110,${t * 0.45})`);
        bGrad.addColorStop(1, `rgba(255,80,50,0)`);
        ctx.fillStyle = bGrad;
        ctx.fillRect(0, 0, W, H);
      }

      // 4. Items
      for (const it of game.items) {
        this._drawItem(ctx, it, game.time);
      }

      // 5. Player Shots & Missiles
      this._drawPlayerBullets(ctx, game.playerBullets);

      // 6. Enemies & Telegraph Lasers
      for (const e of game.enemies) {
        if (e.isBoss) this._drawBoss(ctx, e, game.time);
        else if (e.isMidboss) this._drawMidboss(ctx, e, game.time);
        else this._drawEnemy(ctx, e, game.time);
      }

      // 7. Player Ship & Options
      if (game.state !== "gameover") {
        this._drawPlayer(ctx, game.player, game.time);
      }

      // 8. Enemy Bullets (topmost visibility with white cores!)
      this._drawEnemyBullets(ctx, game.enemyBullets, game.time);

      // 9. Rings & Particles
      for (const ring of game.rings) {
        const a = Math.max(0, ring.life / ring.maxLife);
        ctx.strokeStyle = ring.color;
        ctx.globalAlpha = a;
        ctx.lineWidth = 3 * a + 1;
        ctx.beginPath();
        ctx.arc(ring.x, ring.y, ring.r, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;

      for (const pt of game.particles) {
        const a = Math.max(0, pt.life / pt.maxLife);
        ctx.fillStyle = pt.color;
        ctx.globalAlpha = a;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.r * a + 0.8, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // 10. Floating Score / Status Popups
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      for (const pp of game.popups) {
        const a = Math.max(0, pp.life / pp.maxLife);
        ctx.globalAlpha = a;
        ctx.font = "bold 13px 'Consolas', monospace";
        ctx.fillStyle = "#000000";
        ctx.fillText(pp.text, pp.x + 1, pp.y + 1);
        ctx.fillStyle = pp.color;
        ctx.fillText(pp.text, pp.x, pp.y);
      }
      ctx.globalAlpha = 1;

      // 10b. Side & Bottom Ambush Telegraph Markers ('!' warning arrows)
      if (game.telegraphs && game.telegraphs.length > 0) {
        this._drawTelegraphs(ctx, game.telegraphs, game.time);
      }

      // 11. Boss Warning Banner
      if (game.director.bossWarningTimer > 0) {
        this._drawWarning(ctx, game.bossWarningText, game.bossWarningSub, game.time);
      }

      // 12. Stage Intro Banner
      if (game.stageBannerTimer > 0 && game.state === "playing") {
        this._drawStageBanner(ctx, stage, game.stageBannerTimer);
      }

      // 13. In-Canvas Arcade HUD (lives, score, stage, boss bar, charge gauge)
      if (game.state === "playing" || game.state === "paused" || game.state === "stageclear_anim") {
        this._drawHUD(ctx, game, stage);
      }

      // Screen flash overlay (e.g. phase break / bomb)
      if (game.flash > 0.02) {
        ctx.fillStyle = `rgba(255,255,255,${game.flash})`;
        ctx.fillRect(0, 0, W, H);
      }

      ctx.restore();
    }

    _drawChargeBeam(ctx, player) {
      const t = player.beamTimer / CFG.BEAM_DURATION;
      const bw = CFG.BEAM_WIDTH * (0.75 + Math.sin(t * 28) * 0.18) * Math.min(1, t * 4);
      const x = player.x;
      const y = player.y - 16;

      // Outer cyan energy
      const grad = ctx.createLinearGradient(x - bw / 2, 0, x + bw / 2, 0);
      grad.addColorStop(0, "rgba(0, 180, 255, 0)");
      grad.addColorStop(0.2, "rgba(0, 220, 255, 0.72)");
      grad.addColorStop(0.5, "rgba(255, 255, 255, 0.96)");
      grad.addColorStop(0.8, "rgba(0, 220, 255, 0.72)");
      grad.addColorStop(1, "rgba(0, 180, 255, 0)");
      ctx.fillStyle = grad;
      ctx.fillRect(x - bw / 2, 0, bw, y);

      // Muzzle flare
      ctx.fillStyle = "rgba(180, 250, 255, 0.85)";
      ctx.beginPath();
      ctx.ellipse(x, y, bw * 0.75, 24, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    _drawPlayer(ctx, p, time) {
      // Blinking when invincible
      const blinking = p.invincible > 0 && Math.floor(time * 22) % 2 === 0;

      // Options / Sub-units
      const opts = p.getOptionPositions();
      for (const op of opts) {
        ctx.save();
        ctx.translate(op.x, op.y);
        ctx.rotate(time * 3);
        ctx.fillStyle = "#48ff94";
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(0, -8);
        ctx.lineTo(7, 0);
        ctx.lineTo(0, 8);
        ctx.lineTo(-7, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      if (blinking) return;

      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.tilt * 0.14);

      // Barrier ring
      if (p.barrier) {
        ctx.strokeStyle = "rgba(130, 200, 255, 0.85)";
        ctx.fillStyle = "rgba(90, 170, 255, 0.14)";
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(0, 0, 26 + Math.sin(time * 8) * 2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      // Thruster flame
      const flameH = 14 + Math.sin(time * 48) * 5;
      ctx.fillStyle = "#ffaa22";
      ctx.beginPath();
      ctx.moveTo(-6, 15);
      ctx.lineTo(6, 15);
      ctx.lineTo(0, 15 + flameH);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#ffffaa";
      ctx.beginPath();
      ctx.moveTo(-3, 15);
      ctx.lineTo(3, 15);
      ctx.lineTo(0, 15 + flameH * 0.65);
      ctx.closePath();
      ctx.fill();

      // Wings
      ctx.fillStyle = "#2b8cff";
      ctx.strokeStyle = "#d8f4ff";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, -18);
      ctx.lineTo(18, 12);
      ctx.lineTo(7, 9);
      ctx.lineTo(5, 16);
      ctx.lineTo(-5, 16);
      ctx.lineTo(-7, 9);
      ctx.lineTo(-18, 12);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Red accent stripes
      ctx.fillStyle = "#ff4468";
      ctx.beginPath();
      ctx.moveTo(-10, 0); ctx.lineTo(-16, 11); ctx.lineTo(-11, 10); ctx.closePath(); ctx.fill();
      ctx.beginPath();
      ctx.moveTo(10, 0);  ctx.lineTo(16, 11);  ctx.lineTo(11, 10);  ctx.closePath(); ctx.fill();

      // Fuselage
      ctx.fillStyle = "#ecf7ff";
      ctx.beginPath();
      ctx.moveTo(0, -21);
      ctx.lineTo(6, 6);
      ctx.lineTo(0, 15);
      ctx.lineTo(-6, 6);
      ctx.closePath();
      ctx.fill();

      // Cockpit
      ctx.fillStyle = "#00ecff";
      ctx.beginPath();
      ctx.ellipse(0, -3, 3.2, 6.5, 0, 0, Math.PI * 2);
      ctx.fill();

      // Hitbox core (always subtle, bright rotating marker when Focus/Shift held!)
      if (p.focus) {
        ctx.save();
        ctx.rotate(time * 4);
        ctx.strokeStyle = "rgba(255, 120, 180, 0.9)";
        ctx.lineWidth = 1.5;
        ctx.strokeRect(-8, -8, 16, 16);
        ctx.restore();
        ctx.fillStyle = "#ffffff";
        ctx.strokeStyle = "#ff1f6b";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, CFG.PLAYER_HITBOX_R + 0.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else {
        ctx.fillStyle = "rgba(255, 255, 255, 0.8)";
        ctx.beginPath();
        ctx.arc(0, 0, 2.3, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    }

    _drawPlayerBullets(ctx, bullets) {
      for (const b of bullets) {
        ctx.save();
        if (b.kind === "laser") {
          ctx.fillStyle = "#ff77bb";
          ctx.fillRect(b.x - 3.5, b.y - 16, 7, 30);
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(b.x - 1.5, b.y - 16, 3, 28);
        } else if (b.kind === "missile") {
          ctx.translate(b.x, b.y);
          ctx.rotate(Math.atan2(b.vy, b.vx) + Math.PI / 2);
          ctx.fillStyle = "#ffbe3b";
          ctx.fillRect(-3, -7, 6, 13);
          ctx.fillStyle = "#ffffff";
          ctx.beginPath();
          ctx.moveTo(0, -10);
          ctx.lineTo(3, -5);
          ctx.lineTo(-3, -5);
          ctx.closePath();
          ctx.fill();
        } else {
          ctx.fillStyle = "#48ecff";
          ctx.beginPath();
          ctx.ellipse(b.x, b.y, b.r * 0.9, b.r * 1.9, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = "#ffffff";
          ctx.beginPath();
          ctx.ellipse(b.x, b.y, b.r * 0.45, b.r * 1.1, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
    }

    _drawEnemyBullets(ctx, bullets, time) {
      for (const b of bullets) {
        ctx.save();
        ctx.translate(b.x, b.y);
        if (b.shape === "diamond") {
          ctx.rotate(b.angle + Math.PI / 2);
          ctx.fillStyle = b.color;
          ctx.beginPath();
          ctx.moveTo(0, -b.r * 1.55);
          ctx.lineTo(b.r * 1.1, 0);
          ctx.lineTo(0, b.r * 1.55);
          ctx.lineTo(-b.r * 1.1, 0);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = "#ffffff";
          ctx.beginPath();
          ctx.moveTo(0, -b.r * 0.8);
          ctx.lineTo(b.r * 0.52, 0);
          ctx.lineTo(0, b.r * 0.8);
          ctx.lineTo(-b.r * 0.52, 0);
          ctx.closePath();
          ctx.fill();
        } else {
          // Classic high-contrast bullet-hell orb (saturated rim + glowing white core)
          ctx.fillStyle = b.color;
          ctx.beginPath();
          ctx.arc(0, 0, b.r + 1.4, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = "#ffffff";
          ctx.beginPath();
          ctx.arc(0, 0, Math.max(2, b.r * 0.55), 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
    }

    _drawEnemy(ctx, e, time) {
      ctx.save();
      ctx.translate(e.x, e.y);

      // Telegraph laser beam before/during firing
      if (e.kind === "mid_laser") {
        if (e.laserCharge > 0) {
          ctx.strokeStyle = `rgba(255, 90, 90, ${0.45 + Math.sin(time * 32) * 0.35})`;
          ctx.lineWidth = 2;
          ctx.setLineDash([8, 6]);
          ctx.beginPath();
          ctx.moveTo(0, 18);
          ctx.lineTo(0, H);
          ctx.stroke();
          ctx.setLineDash([]);
        } else if (e.laserFire > 0) {
          ctx.fillStyle = "rgba(255, 60, 80, 0.72)";
          ctx.fillRect(-13, 18, 26, H);
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(-6, 18, 12, H);
        }
      }

      const flash = e.hitFlash > 0;
      const cMain = flash ? "#ffffff" : (
        e.kind === "bonus" ? "#ffe44d" :
        e.kind === "straight" ? "#e84a5f" :
        e.kind === "sine" ? "#ff9b3d" :
        e.kind === "turret" ? "#b86bff" :
        e.kind === "spread" ? "#38b6ff" :
        e.kind === "side_cross" ? "#ff7722" :
        e.kind === "side_sniper" ? "#ff4466" :
        e.kind === "bottom_chase" ? "#26f0c4" :
        e.kind === "mid_laser" ? "#ff5c42" :
        e.kind === "mid_multi" ? "#d946a8" :
        e.kind === "mid_barrier" ? "#4e8dff" :
        "#99a8bd"
      );

      // Rotate side/bottom ambush ships cleanly in their direction of travel
      if (e.kind === "side_cross") {
        ctx.rotate(e.vx >= 0 ? -Math.PI / 2 : Math.PI / 2);
      } else if (e.kind === "bottom_chase" && !e.turned) {
        ctx.rotate(Math.PI);
      }

      ctx.fillStyle = cMain;
      ctx.strokeStyle = "#111622";
      ctx.lineWidth = 1.8;

      if (e.isMid) {
        // Chunky armored mid-size ship
        ctx.beginPath();
        ctx.moveTo(0, e.r);
        ctx.lineTo(e.r, 4);
        ctx.lineTo(e.r * 0.75, -e.r * 0.75);
        ctx.lineTo(-e.r * 0.75, -e.r * 0.75);
        ctx.lineTo(-e.r, 4);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = flash ? "#ffffff" : "#202b40";
        ctx.fillRect(-10, -8, 20, 14);
        ctx.fillStyle = "#ffee66";
        ctx.beginPath();
        ctx.arc(0, 0, 5, 0, Math.PI * 2);
        ctx.fill();
      } else if (e.kind === "bonus") {
        // Spinning golden saucer
        ctx.rotate(time * 5);
        ctx.beginPath();
        for (let k = 0; k < 8; k++) {
          const a = (Math.PI / 4) * k;
          const rad = k % 2 === 0 ? e.r : e.r * 0.55;
          if (k === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
          else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else {
        // Distinct popcorn silhouettes
        ctx.beginPath();
        ctx.moveTo(0, e.r);
        ctx.lineTo(e.r * 0.9, -e.r * 0.45);
        ctx.lineTo(0, -e.r * 0.85);
        ctx.lineTo(-e.r * 0.9, -e.r * 0.45);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = flash ? "#ffffff" : "#fffae0";
        ctx.beginPath();
        ctx.arc(0, 2, 3.6, 0, Math.PI * 2);
        ctx.fill();
      }

      // Dynamic color-shifting + crack feedback on enemy energy shields
      if (e.shieldHp > 0) {
        const sRatio = e.maxShieldHp > 0 ? Math.max(0, Math.min(1, e.shieldHp / e.maxShieldHp)) : 1;
        const flicker = sRatio < 0.35 && Math.floor(time * 24) % 2 === 0;
        const sColor = sRatio > 0.6 ? "#78d4ff" : (sRatio > 0.3 ? "#ffcf55" : "#ff4e77");
        const sFill = sRatio > 0.6
          ? "rgba(100,195,255,0.22)"
          : (sRatio > 0.3 ? "rgba(255,205,85,0.22)" : "rgba(255,78,120,0.26)");
        if (!flicker) {
          ctx.strokeStyle = sColor;
          ctx.fillStyle = sFill;
          ctx.lineWidth = e.isMid ? 2.8 : 2.1;
          ctx.beginPath();
          for (let k = 0; k < 6; k++) {
            const a = (Math.PI / 3) * k + time * 1.25;
            const px = Math.cos(a) * (e.r + 9);
            const py = Math.sin(a) * (e.r + 9);
            if (k === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          // Draw fracture cracks when shield is damaged
          if (sRatio < 0.65) {
            ctx.strokeStyle = "#ffffff";
            ctx.lineWidth = 1.2;
            const cracks = sRatio < 0.3 ? 4 : 2;
            for (let c = 0; c < cracks; c++) {
              const ca = c * 1.57 + 0.4 + time * 0.6;
              ctx.beginPath();
              ctx.moveTo(Math.cos(ca) * (e.r + 9), Math.sin(ca) * (e.r + 9));
              ctx.lineTo(Math.cos(ca + 0.2) * (e.r * 0.7), Math.sin(ca + 0.2) * (e.r * 0.7));
              ctx.stroke();
            }
          }
        }
      }

      // Clear HP bar on tough 4x-HP mid enemies
      if (e.isMid) {
        const bw = 54;
        ctx.fillStyle = "rgba(0,0,0,0.72)";
        ctx.fillRect(-bw / 2, -e.r - 12, bw, 5);
        ctx.fillStyle = e.shieldHp > 0 ? "#66bbff" : "#ff5c7a";
        ctx.fillRect(-bw / 2, -e.r - 12, bw * Math.max(0, e.hp / e.maxHp), 5);
      }

      ctx.restore();
    }

    _drawMidboss(ctx, e, time) {
      ctx.save();
      ctx.translate(e.x, e.y);
      const flash = e.hitFlash > 0;
      ctx.fillStyle = flash ? "#ffffff" : "#3a4668";
      ctx.strokeStyle = e.color || "#44e8ff";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(0, 38);
      ctx.lineTo(48, 12);
      ctx.lineTo(42, -26);
      ctx.lineTo(18, -36);
      ctx.lineTo(-18, -36);
      ctx.lineTo(-42, -26);
      ctx.lineTo(-48, 12);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Rotating core
      ctx.save();
      ctx.rotate(time * 2.5);
      ctx.fillStyle = "#ff4488";
      ctx.fillRect(-12, -12, 24, 24);
      ctx.restore();
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(0, 0, 7, 0, Math.PI * 2);
      ctx.fill();

      // HP Bar above midboss
      const bw = 80;
      ctx.fillStyle = "rgba(0,0,0,0.7)";
      ctx.fillRect(-bw / 2, -48, bw, 6);
      ctx.fillStyle = "#ffe855";
      ctx.fillRect(-bw / 2, -48, bw * Math.max(0, e.hp / e.maxHp), 6);
      ctx.restore();
    }

    _drawBoss(ctx, b, time) {
      const stage = CFG.STAGES[b.stageIndex] || CFG.STAGES[0];
      const accent = stage.palette.uiAccent;
      const flash = b.hitFlash > 0;

      // Glowing afterimage trail when roaming freely across the screen!
      if (b.afterimages && b.afterimages.length > 0) {
        for (const img of b.afterimages) {
          const alpha = Math.max(0, (img.life / img.maxLife) * 0.32);
          ctx.save();
          ctx.translate(img.x, img.y);
          ctx.globalAlpha = alpha;
          ctx.strokeStyle = b.isFinal ? "#ff66e0" : "#ff4477";
          ctx.fillStyle = b.isFinal ? "rgba(255,90,220,0.35)" : "rgba(255,60,120,0.28)";
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(0, 0, b.r * 0.88, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }
      }

      ctx.save();
      ctx.translate(b.x, b.y);

      // Phase aura when enraged / final boss
      if (b.phase > 0 || b.isFinal) {
        const pulse = 1 + Math.sin(time * 8) * 0.08;
        ctx.strokeStyle = b.isFinal ? "#ff55dd" : "#ff4466";
        ctx.globalAlpha = 0.55;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, (b.r + 18) * pulse, 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }

      ctx.fillStyle = flash ? "#ffffff" : "#2b3248";
      ctx.strokeStyle = flash ? "#ffffff" : accent;
      ctx.lineWidth = 3;

      // Distinct silhouette per bossKind
      switch (b.bossKind) {
        case "battleship":
          ctx.fillRect(-76, -24, 152, 48);
          ctx.strokeRect(-76, -24, 152, 48);
          ctx.fillStyle = flash ? "#ffffff" : "#4a6180";
          ctx.fillRect(-38, -42, 76, 84);
          ctx.strokeRect(-38, -42, 76, 84);
          break;
        case "walker":
          for (let i = -1; i <= 1; i += 2) {
            ctx.beginPath();
            ctx.moveTo(i * 30, 0); ctx.lineTo(i * 78, -28 + Math.sin(time * 4) * 6);
            ctx.moveTo(i * 30, 12); ctx.lineTo(i * 80, 34 - Math.sin(time * 4) * 6);
            ctx.stroke();
          }
          ctx.beginPath();
          ctx.arc(0, 0, 44, 0, Math.PI * 2);
          ctx.fill(); ctx.stroke();
          break;
        case "bomber":
          ctx.beginPath();
          ctx.moveTo(0, 44); ctx.lineTo(90, 0); ctx.lineTo(72, -32); ctx.lineTo(0, -16);
          ctx.lineTo(-72, -32); ctx.lineTo(-90, 0); ctx.closePath();
          ctx.fill(); ctx.stroke();
          break;
        case "ring":
          ctx.save();
          ctx.rotate(time * (1.2 + b.phase));
          for (let k = 0; k < 8; k++) {
            const a = (Math.PI / 4) * k;
            ctx.fillRect(Math.cos(a) * 48 - 10, Math.sin(a) * 48 - 10, 20, 20);
          }
          ctx.beginPath();
          ctx.arc(0, 0, 50, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
          break;
        case "tank":
          ctx.fillRect(-66, -34, 132, 68);
          ctx.strokeRect(-66, -34, 132, 68);
          // Drills
          ctx.fillStyle = "#ff9933";
          ctx.beginPath();
          ctx.moveTo(-42, 34); ctx.lineTo(-22, 62); ctx.lineTo(-2, 34); ctx.closePath(); ctx.fill();
          ctx.beginPath();
          ctx.moveTo(2, 34); ctx.lineTo(22, 62); ctx.lineTo(42, 34); ctx.closePath(); ctx.fill();
          break;
        case "satellite":
          ctx.fillStyle = flash ? "#ffffff" : "#1d3d68";
          ctx.fillRect(-94, -18, 48, 36); ctx.strokeRect(-94, -18, 48, 36);
          ctx.fillRect(46, -18, 48, 36);  ctx.strokeRect(46, -18, 48, 36);
          ctx.fillStyle = flash ? "#ffffff" : "#3a4c6b";
          ctx.beginPath(); ctx.arc(0, 0, 40, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          break;
        case "twin":
          ctx.fillRect(-74, -30, 48, 60); ctx.strokeRect(-74, -30, 48, 60);
          ctx.fillRect(26, -30, 48, 60);  ctx.strokeRect(26, -30, 48, 60);
          ctx.beginPath(); ctx.moveTo(-26, 0); ctx.lineTo(26, 0); ctx.stroke();
          break;
        case "mainframe":
          ctx.fillRect(-80, -38, 160, 76);
          ctx.strokeRect(-80, -38, 160, 76);
          ctx.fillStyle = "#00ffaa";
          for (let i = -2; i <= 2; i++) {
            ctx.fillRect(i * 28 - 6, -24 + Math.sin(time * 6 + i) * 6, 12, 48);
          }
          break;
        case "final":
          // Multi-layered sacred geometry AI
          ctx.save();
          ctx.rotate(time * (0.9 + b.phase * 0.4));
          ctx.strokeStyle = "#ff66e0";
          ctx.lineWidth = 3;
          ctx.strokeRect(-48, -48, 96, 96);
          ctx.rotate(Math.PI / 4);
          ctx.strokeStyle = "#55f0ff";
          ctx.strokeRect(-48, -48, 96, 96);
          ctx.restore();
          ctx.fillStyle = flash ? "#ffffff" : "#2e0844";
          ctx.beginPath(); ctx.arc(0, 0, 34, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          break;
      }

      // Glowing Boss Core
      ctx.fillStyle = b.phase > 0 ? "#ff2266" : accent;
      ctx.beginPath();
      ctx.arc(0, 0, 14 + Math.sin(time * 10) * 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(0, 0, 6.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }

    _drawItem(ctx, it, time) {
      ctx.save();
      ctx.translate(it.x, it.y);
      const bob = 1 + Math.sin(time * 10 + it.age * 4) * 0.1;
      ctx.scale(bob, bob);

      // Glow ring
      ctx.fillStyle = it.spec.bg;
      ctx.strokeStyle = it.spec.color;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.roundRect(-12, -12, 24, 24, 6);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = it.spec.color;
      ctx.font = "bold 14px 'Consolas', monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(it.spec.label, 0, 1);
      ctx.restore();
    }

    _drawTelegraphs(ctx, telegraphs, time) {
      for (const tg of telegraphs) {
        const pulse = 0.5 + Math.sin(time * 26) * 0.5;
        ctx.save();
        ctx.translate(tg.x, tg.y);

        // Soft warning guide line pointing inward
        ctx.strokeStyle = `rgba(255, 70, 90, ${0.32 + pulse * 0.4})`;
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 5]);
        ctx.beginPath();
        if (tg.side === "left") { ctx.moveTo(10, 0); ctx.lineTo(120, 0); }
        else if (tg.side === "right") { ctx.moveTo(-10, 0); ctx.lineTo(-120, 0); }
        else { ctx.moveTo(0, -10); ctx.lineTo(0, -150); }
        ctx.stroke();
        ctx.setLineDash([]);

        // Warning diamond/badge
        ctx.fillStyle = `rgba(255, 45, 75, ${0.72 + pulse * 0.28})`;
        ctx.strokeStyle = "#ffe866";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, 14, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Exclamation mark
        ctx.fillStyle = "#ffffff";
        ctx.font = "bold 17px 'Consolas', monospace";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("!", 0, 1);

        // Tiny directional triangle pointing into arena
        ctx.fillStyle = "#ffe866";
        ctx.beginPath();
        if (tg.side === "left") {
          ctx.moveTo(22, 0); ctx.lineTo(15, -6); ctx.lineTo(15, 6);
        } else if (tg.side === "right") {
          ctx.moveTo(-22, 0); ctx.lineTo(-15, -6); ctx.lineTo(-15, 6);
        } else {
          ctx.moveTo(0, -22); ctx.lineTo(-6, -15); ctx.lineTo(6, -15);
        }
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    }

    _drawWarning(ctx, title, sub, time) {
      const alpha = 0.65 + Math.sin(time * 14) * 0.35;
      ctx.save();
      ctx.fillStyle = `rgba(180, 12, 32, ${0.42 * alpha})`;
      ctx.fillRect(0, H * 0.34, W, 94);
      ctx.strokeStyle = `rgba(255, 220, 90, ${alpha})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, H * 0.34); ctx.lineTo(W, H * 0.34);
      ctx.moveTo(0, H * 0.34 + 94); ctx.lineTo(W, H * 0.34 + 94);
      ctx.stroke();
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = `rgba(255, 255, 210, ${alpha})`;
      ctx.font = "bold 24px 'Consolas', monospace";
      ctx.fillText(title, W / 2, H * 0.34 + 34);
      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 16px sans-serif";
      ctx.fillText(sub, W / 2, H * 0.34 + 68);
      ctx.restore();
    }

    _drawStageBanner(ctx, stage, timer) {
      const a = Math.min(1, timer, 3.0 - timer > 0 ? (3.0 - timer) * 2.5 : 1);
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, a));
      ctx.fillStyle = "rgba(0, 8, 22, 0.58)";
      ctx.fillRect(0, H * 0.38, W, 74);
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = stage.palette.uiAccent;
      ctx.font = "bold 16px 'Consolas', monospace";
      ctx.fillText(stage.isFinal ? "FINAL STAGE" : `STAGE ${stage.code}  //  ${stage.subtitle}`, W / 2, H * 0.38 + 24);
      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 22px sans-serif";
      ctx.fillText(stage.title, W / 2, H * 0.38 + 52);
      ctx.restore();
    }

    _drawHUD(ctx, game, stage) {
      const p = game.player;

      // Top bar backdrop (compact, leaves top-right clear for HTML utility/pause buttons)
      ctx.fillStyle = "rgba(4, 10, 24, 0.62)";
      ctx.fillRect(0, 0, W, 56);

      // Score & Stage (top-left)
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillStyle = "#9edaff";
      ctx.font = "bold 11px 'Consolas', monospace";
      ctx.fillText(stage.isFinal ? "FINAL" : `STG ${stage.code}`, 12, 13);
      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 18px 'Consolas', monospace";
      ctx.fillText(String(Math.floor(game.score)).padStart(8, "0"), 12, 30);

      // Weapon levels (cleanly along bottom row of top bar, left side)
      ctx.fillStyle = "#bceeff";
      ctx.font = "bold 10px 'Consolas', monospace";
      ctx.fillText(`W${p.wideLv}  L${p.laserLv}  M${p.missileLv}  O${p.options}  P${p.speedLv}`, 12, 47);

      // Lives & Bombs (center-left so top-right HTML utility buttons never overlap)
      ctx.fillStyle = "#ff6688";
      ctx.font = "bold 12px 'Consolas', monospace";
      ctx.textAlign = "center";
      let lifeStr = "";
      for (let i = 0; i < Math.min(p.lives, 7); i++) lifeStr += "▲";
      ctx.fillText("LIFE " + lifeStr, W * 0.44, 14);

      ctx.fillStyle = "#ffe066";
      ctx.font = "bold 11px 'Consolas', monospace";
      const shieldTxt = p.barrier ? " [SHD]" : "";
      ctx.fillText(`BOMB ${"●".repeat(p.bombs)}${shieldTxt}`, W * 0.44, 31);

      // Boss HP Bar
      if (game.activeBoss) {
        const b = game.activeBoss;
        const bx = 24;
        const by = 64;
        const bw = W - 48;
        ctx.fillStyle = "rgba(0,0,0,0.68)";
        ctx.fillRect(bx, by, bw, 11);
        const ratio = Math.max(0, b.hp / b.maxHp);
        const barCol = b.phase === 0 ? "#4de2ff" : (b.phase === 1 ? "#ff4e88" : (b.phase === 2 ? "#c766ff" : "#ffea44"));
        ctx.fillStyle = barCol;
        ctx.fillRect(bx + 1, by + 1, (bw - 2) * ratio, 9);
        ctx.strokeStyle = "rgba(255,255,255,0.7)";
        ctx.lineWidth = 1;
        ctx.strokeRect(bx, by, bw, 11);

        // Phase pips
        ctx.textAlign = "left";
        ctx.fillStyle = "#ffffff";
        ctx.font = "bold 10px 'Consolas', monospace";
        ctx.fillText(`${b.name}  P${b.phase + 1}/${b.maxPhases}`, bx + 2, by + 20);
      }

      // Bottom Charge Beam Gauge
      const gx = 16;
      const gy = H - 22;
      const gw = W - 130;
      const gh = 11;
      const ratio = Math.min(1, p.charge / CFG.CHARGE_MAX);
      const isFull = ratio >= 1;

      ctx.fillStyle = "rgba(0, 8, 22, 0.72)";
      ctx.fillRect(gx, gy, gw, gh);
      const gColor = isFull
        ? (Math.floor(game.time * 12) % 2 === 0 ? "#fff666" : "#33ffff")
        : "#00c8ff";
      ctx.fillStyle = gColor;
      ctx.fillRect(gx + 1, gy + 1, (gw - 2) * ratio, gh - 2);
      ctx.strokeStyle = isFull ? "#ffffff" : "rgba(120,220,255,0.75)";
      ctx.lineWidth = 1.5;
      ctx.strokeRect(gx, gy, gw, gh);

      ctx.textAlign = "left";
      ctx.textBaseline = "bottom";
      ctx.fillStyle = isFull ? "#fff666" : "#a8e6ff";
      ctx.font = "bold 10px 'Consolas', monospace";
      const label = isFull ? "CHARGE MAX! [BEAM READY]" : `CHARGE BEAM ${Math.floor(ratio * 100)}%`;
      ctx.fillText(label, gx + 2, gy - 2);
    }
  }

  window.EXD_GameRenderer = GameRenderer;
})();
