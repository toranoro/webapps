// stages.js - Stage wave directors, 5 popcorn + 4 mid enemies, Midboss, 8 Stage Bosses, 4-phase Final Boss
(function () {
  "use strict";

  const CFG = window.EXD_CONFIG;
  const E = window.EXD_Entities;
  const W = CFG.GAME_W;
  const H = CFG.GAME_H;

  class StageDirector {
    constructor(game) {
      this.game = game;
      this.stageTime = 0;
      this.waveTimer = 0.5;
      this.escortTimer = 1.9;
      this.waveCount = 0;
      this.escortCount = 0;
      this.midbossSpawned = false;
      this.midbossActive = false;
      this.midStageAnnounced = false;
      this.ambushTimer = 2.6;
      this.ambushCount = 0;
      this.bossSpawned = false;
      this.bossWarningTimer = 0;
    }

    reset() {
      this.stageTime = 0;
      this.waveTimer = 0.55;
      this.escortTimer = 1.8;
      this.waveCount = 0;
      this.escortCount = 0;
      this.midbossSpawned = false;
      this.midbossActive = false;
      this.midStageAnnounced = false;
      this.ambushTimer = 2.4;
      this.ambushCount = 0;
      this.bossSpawned = false;
      this.bossWarningTimer = 0;
    }

    isMidStage(stageIndex) {
      const stage = CFG.STAGES[stageIndex] || CFG.STAGES[0];
      return this.stageTime >= stage.duration * 0.40;
    }

    update(dt, stageIndex) {
      const stage = CFG.STAGES[stageIndex];
      const g = this.game;

      // Update pending side/bottom ambush telegraphs (fair 0.9s warning before entry!)
      if (!g.telegraphs) g.telegraphs = [];
      for (let i = g.telegraphs.length - 1; i >= 0; i--) {
        const tg = g.telegraphs[i];
        tg.timer -= dt;
        if (tg.timer <= 0) {
          g.telegraphs.splice(i, 1);
          if (typeof tg.onSpawn === "function") tg.onSpawn();
        }
      }

      if (this.bossSpawned) return;

      if (this.bossWarningTimer > 0) {
        this.bossWarningTimer -= dt;
        if (this.bossWarningTimer <= 0) {
          this.spawnBoss(stageIndex);
        }
        return;
      }

      if (!this.midbossActive) {
        this.stageTime += dt;
        if (!this.midStageAnnounced && !stage.isFinal && this.isMidStage(stageIndex)) {
          this.midStageAnnounced = true;
          E.spawnPopup(g, W / 2, H * 0.30, "SHIELD WAVE!!", "#78e0ff");
          window.EXD_SOUND && window.EXD_SOUND.playCharge(false);
        }
      }

      // Midboss trigger
      if (!this.midbossSpawned && stage.midbossAt > 0 && this.stageTime >= stage.midbossAt) {
        this.midbossSpawned = true;
        this.midbossActive = true;
        this.spawnMidboss(stageIndex);
        return;
      }

      // Boss warning trigger
      if (this.stageTime >= stage.duration && !this.midbossActive) {
        this.bossWarningTimer = 2.4;
        g.bossWarningText = stage.isFinal ? "FINAL SINGULARITY" : "WARNING! BOSS APPROACHING";
        g.bossWarningSub = stage.bossJp;
        window.EXD_SOUND && window.EXD_SOUND.playBossWarning();
        // Switch BGM for boss
        if (stage.bossBgmKey && window.EXD_SOUND) {
          window.EXD_SOUND.playBgm(stage.bossBgmKey);
        }
        return;
      }

      // Dense formation spawning (~5-6x enemy volume)
      if (!this.midbossActive) {
        this.waveTimer -= dt;
        if (this.waveTimer <= 0) {
          this.spawnWave(stageIndex, this.waveCount++);
          const pace = Math.max(1.25, 1.85 - stageIndex * 0.06);
          this.waveTimer = stage.isFinal ? 1.4 : pace;
        }
        this.escortTimer -= dt;
        if (this.escortTimer <= 0) {
          this.spawnEscortFormation(stageIndex, this.escortCount++);
          this.escortTimer = Math.max(1.55, 2.25 - stageIndex * 0.06);
        }
      } else {
        // Keep midboss skirmish lively with flanking fighter formations
        this.escortTimer -= dt;
        if (this.escortTimer <= 0) {
          this.spawnEscortFormation(stageIndex, this.escortCount++);
          this.escortTimer = 4.2;
        }
      }

      // Side & Bottom Ambush Formations (unlocked from mid-stage 40% onward!)
      if (this.isMidStage(stageIndex)) {
        this.ambushTimer -= dt;
        if (this.ambushTimer <= 0) {
          this.scheduleAmbush(stageIndex, this.ambushCount++);
          const baseCd = this.midbossActive ? 5.6 : Math.max(2.9, 4.4 - stageIndex * 0.16);
          this.ambushTimer = stage.isFinal ? 2.8 : baseCd;
        }
      }
    }

    scheduleAmbush(stageIndex, idx) {
      const g = this.game;
      const stage = CFG.STAGES[stageIndex];
      const hpScale = 1 + stageIndex * 0.24;
      const allowBottom = stageIndex >= 1 || stage.isFinal || this.stageTime >= stage.duration * 0.68;

      const pick = allowBottom ? (idx % 4) : (idx % 2);
      const warnDur = 0.92;

      if (pick === 0) {
        // SIDE CROSS: Fighters sweep horizontally across mid-screen from BOTH sides
        const yLeft = 175 + Math.random() * 140;
        const yRight = 240 + Math.random() * 140;
        g.telegraphs.push({
          side: "left", x: 18, y: yLeft, timer: warnDur, maxTimer: warnDur,
          onSpawn: () => {
            for (let i = 0; i < 5; i++) {
              this._addEnemy("side_cross", -28 - i * 38, yLeft + Math.sin(i * 0.8) * 18, {
                hp: Math.round(22 * hpScale), score: 220, r: 14,
                vx: 158 + stageIndex * 8, vy: 28,
                baseY: yLeft, waveAmp: 24, waveFreq: 3.0, wavePhase: i * 0.5,
                fireTimer: 0.75 + i * 0.22
              });
            }
          }
        });
        g.telegraphs.push({
          side: "right", x: W - 18, y: yRight, timer: warnDur, maxTimer: warnDur,
          onSpawn: () => {
            for (let i = 0; i < 5; i++) {
              this._addEnemy("side_cross", W + 28 + i * 38, yRight + Math.sin(i * 0.8) * 18, {
                hp: Math.round(22 * hpScale), score: 220, r: 14,
                vx: -(158 + stageIndex * 8), vy: 28,
                baseY: yRight, waveAmp: 24, waveFreq: 3.0, wavePhase: Math.PI + i * 0.5,
                fireTimer: 0.75 + i * 0.22
              });
            }
          }
        });
      } else if (pick === 1) {
        // SIDE SNIPERS: Heavy flanking turrets enter from left/right edges, pause & fire diagonal fans
        const sy = 190 + Math.random() * 150;
        ["left", "right"].forEach((side) => {
          const isL = side === "left";
          g.telegraphs.push({
            side, x: isL ? 18 : W - 18, y: sy, timer: warnDur, maxTimer: warnDur,
            onSpawn: () => {
              this._addEnemy("side_sniper", isL ? -32 : W + 32, sy, {
                hp: Math.round(85 * hpScale), score: 650, r: 19,
                targetX: isL ? 72 : W - 72,
                fromLeft: isL,
                fireTimer: 0.9
              });
            }
          });
        });
      } else if (pick === 2) {
        // BOTTOM CHASE: Sleek rear interceptors surge UP from bottom edge, offset safely from player X, then turn & fire!
        const safeOffset = g.player.x < W / 2 ? 125 : -125;
        const bx = Math.max(70, Math.min(W - 70, g.player.x + safeOffset));
        g.telegraphs.push({
          side: "bottom", x: bx, y: H - 24, timer: warnDur + 0.1, maxTimer: warnDur + 0.1,
          onSpawn: () => {
            for (let i = 0; i < 5; i++) {
              this._addEnemy("bottom_chase", bx + (i - 2) * 26, H + 30 + Math.abs(i - 2) * 24, {
                hp: Math.round(24 * hpScale), score: 260, r: 14,
                riseSpeed: 265 + stageIndex * 10,
                turnY: 165 + (i % 2) * 55,
                turned: false,
                fireTimer: 0.55
              });
            }
          }
        });
      } else {
        // BOTTOM PINCER: Twin flank columns rush UP from bottom-left & bottom-right corners and curve inward!
        [62, W - 62].forEach((bx, idx) => {
          g.telegraphs.push({
            side: "bottom", x: bx, y: H - 24, timer: warnDur + 0.1, maxTimer: warnDur + 0.1,
            onSpawn: () => {
              for (let i = 0; i < 4; i++) {
                this._addEnemy("bottom_chase", bx, H + 32 + i * 34, {
                  hp: Math.round(22 * hpScale), score: 250, r: 13,
                  riseSpeed: 245 + stageIndex * 8,
                  turnY: 190 + i * 28,
                  curveDir: idx === 0 ? 1 : -1,
                  turned: false,
                  fireTimer: 0.65
                });
              }
            }
          });
        });
      }
    }

    spawnEscortFormation(stageIndex, idx) {
      const hpScale = 1 + stageIndex * 0.24;
      const mode = idx % 3;
      if (mode === 0) {
        // Diagonal echelon sweep from top-left or top-right (8 ships)
        const fromLeft = idx % 2 === 0;
        for (let i = 0; i < 8; i++) {
          this._addEnemy("straight", fromLeft ? (20 + i * 20) : (W - 20 - i * 20), -28 - i * 32, {
            hp: Math.round(16 * hpScale),
            score: 120,
            r: 13,
            vx: fromLeft ? 48 : -48,
            speed: 170 + stageIndex * 8,
            fireTimer: 0.9 + i * 0.22
          });
        }
      } else if (mode === 1) {
        // Twin vertical wingman columns along sides (10 ships)
        for (let i = 0; i < 5; i++) {
          this._addEnemy("straight", 52, -26 - i * 36, {
            hp: Math.round(16 * hpScale), score: 120, r: 13, speed: 158 + stageIndex * 8,
            fireTimer: 1.1 + i * 0.25
          });
          this._addEnemy("straight", W - 52, -26 - i * 36, {
            hp: Math.round(16 * hpScale), score: 120, r: 13, speed: 158 + stageIndex * 8,
            fireTimer: 1.1 + i * 0.25
          });
        }
      } else {
        // Fast center arrow / chevron (7 ships)
        const cx = 120 + Math.random() * (W - 240);
        for (let i = 0; i < 7; i++) {
          const offset = i - 3;
          this._addEnemy("straight", cx + offset * 28, -24 - Math.abs(offset) * 26, {
            hp: Math.round(17 * hpScale), score: 140, r: 13, speed: 185 + stageIndex * 9,
            fireTimer: 1.0 + Math.abs(offset) * 0.2
          });
        }
      }
    }

    spawnWave(stageIndex, waveIdx) {
      const hpScale = 1 + stageIndex * 0.24;
      const pattern = (waveIdx + stageIndex) % 8;

      if (pattern === 0) {
        // 1. Double V-Formation (二重V字編隊 / 14 ships)
        [140, 340].forEach((cx, gIdx) => {
          for (let i = 0; i < 7; i++) {
            const off = i - 3;
            this._addEnemy("straight", cx + off * 24, -28 - Math.abs(off) * 22 - gIdx * 64, {
              hp: Math.round(18 * hpScale),
              score: 150,
              r: 14,
              speed: 150 + stageIndex * 10,
              fireTimer: 1.0 + (i % 3) * 0.35
            });
          }
        });
      } else if (pattern === 1) {
        // 2. Twin Interlocking Sine Ribbons (交差サイン波編隊 / 18 ships)
        for (let i = 0; i < 9; i++) {
          this._addEnemy("sine", 65, -24 - i * 32, {
            hp: Math.round(20 * hpScale),
            score: 180,
            r: 14,
            baseX: 145,
            amp: 98,
            freq: 2.35,
            phase: i * 0.42,
            fireTimer: 1.0 + i * 0.18
          });
          this._addEnemy("sine", W - 65, -24 - i * 32, {
            hp: Math.round(20 * hpScale),
            score: 180,
            r: 14,
            baseX: W - 145,
            amp: 98,
            freq: 2.35,
            phase: Math.PI + i * 0.42,
            fireTimer: 1.15 + i * 0.18
          });
        }
      } else if (pattern === 2) {
        // 3. Turret Line + Diagonal Echelon Escort (砲台ライン＋斜め梯隊 / 13 ships)
        const xs = [68, 154, 240, 326, 412];
        xs.forEach((x, idx) => {
          this._addEnemy("turret", x, -26 - Math.abs(idx - 2) * 18, {
            hp: Math.round(42 * hpScale),
            score: 350,
            r: 16,
            targetY: 118 + (idx % 2) * 34,
            fireTimer: 0.9 + idx * 0.18
          });
        });
        for (let i = 0; i < 8; i++) {
          const fromLeft = waveIdx % 2 === 0;
          this._addEnemy("straight", fromLeft ? (30 + i * 32) : (W - 30 - i * 32), -90 - i * 28, {
            hp: Math.round(16 * hpScale), score: 130, r: 13,
            vx: fromLeft ? 30 : -30,
            speed: 175 + stageIndex * 8,
            fireTimer: 1.4 + i * 0.2
          });
        }
      } else if (pattern === 3) {
        // 4. Spread Quartet + Diamond Escort Ring (拡散機×4＋菱形護衛編隊 / 16 ships)
        [95, 192, 288, 385].forEach((x, idx) => {
          this._addEnemy("spread", x, -32 - (idx % 2) * 32, {
            hp: Math.round(64 * hpScale),
            score: 500,
            r: 19,
            targetY: 148 + (idx % 2) * 30,
            fireTimer: 1.0 + idx * 0.22
          });
        });
        for (let i = 0; i < 12; i++) {
          const a = (Math.PI * 2 * i) / 12;
          this._addEnemy("straight", W / 2 + Math.cos(a) * 115, -135 + Math.sin(a) * 75, {
            hp: Math.round(18 * hpScale), score: 140, r: 13, speed: 148 + stageIndex * 8,
            fireTimer: 1.5 + (i % 4) * 0.3
          });
        }
      } else if (pattern === 4) {
        // Mid-size 1 (4x HP!): Telegraph laser shooter + Twin Wingman Columns (13 ships)
        const mx = 130 + Math.random() * (W - 260);
        this._addEnemy("mid_laser", mx, -46, {
          hp: Math.round(640 * hpScale),
          score: 2600,
          r: 26,
          targetY: 142,
          isMid: true,
          guaranteedItem: true
        });
        for (let i = 0; i < 6; i++) {
          this._addEnemy("straight", 54 + (i % 2) * 18, -24 - i * 36, {
            hp: Math.round(17 * hpScale), score: 130, r: 13, speed: 155,
            fireTimer: 1.2 + i * 0.24
          });
          this._addEnemy("straight", W - 54 - (i % 2) * 18, -24 - i * 36, {
            hp: Math.round(17 * hpScale), score: 130, r: 13, speed: 155,
            fireTimer: 1.2 + i * 0.24
          });
        }
      } else if (pattern === 5) {
        // Mid-size 2 (4x HP!): Multi-warhead spreader + Sine Pincer + Bonus x2 (13 ships)
        this._addEnemy("mid_multi", W * 0.5, -48, {
          hp: Math.round(760 * hpScale),
          score: 3000,
          r: 28,
          targetY: 148,
          isMid: true,
          guaranteedItem: true
        });
        for (let i = 0; i < 5; i++) {
          this._addEnemy("sine", 70, -40 - i * 36, {
            hp: Math.round(18 * hpScale), score: 160, r: 13,
            baseX: 120, amp: 65, freq: 2.2, phase: i * 0.5, fireTimer: 1.3 + i * 0.25
          });
          this._addEnemy("sine", W - 70, -40 - i * 36, {
            hp: Math.round(18 * hpScale), score: 160, r: 13,
            baseX: W - 120, amp: 65, freq: 2.2, phase: Math.PI + i * 0.5, fireTimer: 1.3 + i * 0.25
          });
        }
        this._addEnemy("bonus", -20, 108, {
          hp: Math.round(35 * hpScale), score: 2500, r: 17, dir: 1, guaranteedItem: true, isBonus: true
        });
        this._addEnemy("bonus", W + 20, 152, {
          hp: Math.round(35 * hpScale), score: 2500, r: 17, dir: -1, guaranteedItem: true, isBonus: true
        });
      } else if (pattern === 6) {
        // Mid-size 3 (4x HP!): Dual Barrier Carriers + Horizontal Wall Sweep (11 ships)
        [140, 340].forEach((x) => {
          this._addEnemy("mid_barrier", x, -46, {
            hp: Math.round(540 * hpScale),
            shieldHp: Math.round(260 * hpScale),
            score: 2800,
            r: 25,
            targetY: 152,
            isMid: true,
            guaranteedItem: true
          });
        });
        for (let i = 0; i < 9; i++) {
          this._addEnemy("straight", 40 + i * 50, -90 - (i % 2) * 20, {
            hp: Math.round(18 * hpScale), score: 140, r: 13, speed: 140 + stageIndex * 8,
            fireTimer: 1.3 + (i % 3) * 0.35
          });
        }
      } else {
        // Mid-size 4 (4x HP!): Heavy Turret + Chevron Escorts + Bonus Train (14 ships)
        this._addEnemy("mid_heavy", 140 + Math.random() * 200, -52, {
          hp: Math.round(920 * hpScale),
          score: 3600,
          r: 30,
          targetY: 132,
          isMid: true,
          guaranteedItem: true
        });
        for (let i = 0; i < 10; i++) {
          const off = i - 4.5;
          this._addEnemy("straight", W / 2 + off * 40, -68 - Math.abs(off) * 18, {
            hp: Math.round(18 * hpScale), score: 140, r: 13, speed: 162 + stageIndex * 8,
            fireTimer: 1.15 + (i % 4) * 0.3
          });
        }
        for (let b = 0; b < 3; b++) {
          this._addEnemy("bonus", -24 - b * 55, 102 + (b % 2) * 32, {
            hp: Math.round(30 * hpScale), score: 2500, r: 17, dir: 1, guaranteedItem: true, isBonus: true
          });
        }
      }
    }

    _addEnemy(kind, x, y, extra) {
      const midPhase = this.isMidStage(this.game.stageIndex);
      const hpScale = 1 + this.game.stageIndex * 0.24;
      const e = Object.assign({
        kind,
        x, y,
        vx: 0, vy: 0,
        hp: 20,
        maxHp: 20,
        shieldHp: 0,
        maxShieldHp: 0,
        r: 16,
        score: 200,
        age: 0,
        fireTimer: 0.7 + Math.random() * 0.6,
        laserCharge: 0,
        laserFire: 0,
        laserAngle: Math.PI / 2,
        hitFlash: 0,
        isMid: false,
        isMidboss: false,
        isBoss: false,
        isBonus: false
      }, extra);

      // Grant mid-stage shields to flanking snipers too
      if (midPhase && !e.isBonus && !e.isBoss) {
        if (e.isMid) {
          const baseShield = e.shieldHp > 0 ? Math.round(e.shieldHp * 2.1) : Math.round(420 * hpScale);
          e.shieldHp = baseShield;
        } else if (kind === "spread" || kind === "turret" || kind === "side_sniper") {
          e.shieldHp = Math.round(135 * hpScale);
        } else if ((kind === "straight" || kind === "sine" || kind === "side_cross" || kind === "bottom_chase") && Math.random() < 0.35) {
          e.shieldHp = Math.round(52 * hpScale);
        }
      }

      e.maxHp = e.hp;
      e.maxShieldHp = e.shieldHp;
      if (e.kind === "bonus") {
        e.dir = x < W / 2 ? 1 : -1;
        e.vx = e.dir * 105;
        e.vy = 22;
      }
      this.game.enemies.push(e);
      this.game.stageStats.totalEnemies += 1;
      return e;
    }

    spawnMidboss(stageIndex) {
      const stage = CFG.STAGES[stageIndex];
      const hp = Math.round(1300 + stageIndex * 420);
      const mb = this._addEnemy("midboss", W / 2, -70, {
        hp,
        score: 8000 + stageIndex * 1200,
        r: 38,
        targetY: 145,
        isMidboss: true,
        guaranteedItem: true,
        dropCount: 2,
        stageIndex,
        color: stage.palette.uiAccent
      });
      E.spawnPopup(this.game, W / 2, 110, "MID-BOSS!", "#ffe866");
      return mb;
    }

    spawnBoss(stageIndex) {
      const stage = CFG.STAGES[stageIndex];
      const phases = stage.bossHp;
      this.bossSpawned = true;
      const boss = {
        kind: "boss",
        bossKind: stage.bossKind,
        stageIndex,
        name: stage.bossName,
        jpName: stage.bossJp,
        isFinal: Boolean(stage.isFinal),
        x: W / 2,
        y: -110,
        targetY: 142,
        r: stage.isFinal ? 58 : 54,
        phase: 0,
        maxPhases: phases.length,
        phaseHps: phases.slice(),
        hp: phases[0],
        maxHp: phases[0],
        age: 0,
        fireTimer: 0.9,
        subTimer: 0.4,
        patternAngle: 0,
        roamAngle: 0,
        roamSpeed: 1,
        roamMode: false,
        afterimages: [],
        afterimageTimer: 0,
        hitFlash: 0,
        entering: true,
        isBoss: true,
        score: stage.isFinal ? 80000 : (20000 + stageIndex * 5000)
      };
      this.game.enemies.push(boss);
      this.game.activeBoss = boss;
      this.game.stageStats.totalEnemies += 1;
    }

    updateEnemy(e, dt) {
      const g = this.game;
      const p = g.player;
      e.age += dt;
      if (e.hitFlash > 0) e.hitFlash -= dt;

      if (e.isBoss) {
        this._updateBoss(e, dt);
        return true;
      }

      if (e.isMidboss) {
        this._updateMidboss(e, dt);
        return true;
      }

      switch (e.kind) {
        case "straight":
          e.x += (e.vx || 0) * dt;
          e.y += e.speed * dt;
          e.fireTimer -= dt;
          if (e.fireTimer <= 0 && e.y > 40 && e.y < H * 0.55) {
            E.fireAimed(g, e.x, e.y + 10, 175 + g.stageIndex * 8, 1, 0, "#ff4d7d", 4.5);
            e.fireTimer = 2.45;
          }
          break;
        case "sine":
          e.y += 108 * dt;
          e.x = e.baseX + Math.sin(e.age * e.freq + e.phase) * e.amp;
          e.fireTimer -= dt;
          if (e.fireTimer <= 0 && e.y > 35 && e.y < H * 0.6) {
            E.fireAimed(g, e.x, e.y + 10, 155 + g.stageIndex * 6, 1, 0, "#ffae3b", 4.5);
            e.fireTimer = 2.25;
          }
          break;
        case "turret":
          if (e.y < e.targetY) e.y += 110 * dt;
          else if (e.age > 8.5) e.y -= 95 * dt;
          e.fireTimer -= dt;
          if (e.fireTimer <= 0 && e.y > 20) {
            E.fireAimed(g, e.x, e.y + 12, 165 + g.stageIndex * 8, 3, 0.24, "#ff55aa", 5, "diamond");
            e.fireTimer = Math.max(1.25, 1.95 - g.stageIndex * 0.06);
          }
          break;
        case "spread":
          if (e.y < e.targetY) e.y += 85 * dt;
          else {
            e.x += Math.sin(e.age * 1.4) * 42 * dt;
            if (e.age > 10.0) e.y += 85 * dt;
          }
          e.fireTimer -= dt;
          if (e.fireTimer <= 0 && e.y > 20) {
            E.fireRing(g, e.x, e.y, 7 + Math.min(4, Math.floor(g.stageIndex / 2)), 135 + g.stageIndex * 6, e.age, "#44f0ff", 5);
            e.fireTimer = 1.85;
          }
          break;
        case "bonus":
          e.x += e.vx * dt;
          e.y += Math.sin(e.age * 4) * 45 * dt;
          if (e.age > 1.8 && (e.x < -80 || e.x > W + 80)) return false;
          break;
        case "side_cross":
          e.x += e.vx * dt;
          e.y = e.baseY + Math.sin(e.age * e.waveFreq + e.wavePhase) * e.waveAmp + e.age * e.vy;
          e.fireTimer -= dt;
          if (e.fireTimer <= 0 && e.x > 24 && e.x < W - 24 && e.y < H * 0.78) {
            E.fireAimed(g, e.x, e.y, 175 + g.stageIndex * 8, 1, 0, "#ff9933", 4.5, "diamond");
            e.fireTimer = 1.65;
          }
          break;
        case "side_sniper":
          if (e.age < 5.5) {
            e.x += (e.targetX - e.x) * Math.min(1, dt * 3.6);
          } else {
            e.x += (e.fromLeft ? -130 : 130) * dt;
          }
          e.fireTimer -= dt;
          if (e.fireTimer <= 0 && e.x > 28 && e.x < W - 28) {
            const ang = Math.atan2(p.y - e.y, p.x - e.x);
            E.fireFan(g, e.x, e.y, ang, 3, 0.42, 185 + g.stageIndex * 8, "#ff6644", 5, "diamond");
            e.fireTimer = 1.35;
          }
          break;
        case "bottom_chase":
          if (!e.turned) {
            e.y -= e.riseSpeed * dt;
            if (e.curveDir) {
              e.x += e.curveDir * 42 * dt;
            }
            if (e.y <= e.turnY) {
              e.turned = true;
              e.vy = 118 + g.stageIndex * 6;
              e.vx = (e.curveDir || (e.x < p.x ? 1 : -1)) * 55;
              // Burst fire upon turning to face the arena!
              if (e.y > 40 && e.y < H - 80) {
                E.fireAimed(g, e.x, e.y + 8, 185 + g.stageIndex * 8, 2, 0.2, "#44ffdd", 5, "diamond");
              }
            }
          } else {
            e.x += e.vx * dt;
            e.y += e.vy * dt;
            e.fireTimer -= dt;
            if (e.fireTimer <= 0 && e.y < H * 0.72) {
              E.fireAimed(g, e.x, e.y + 8, 165 + g.stageIndex * 8, 1, 0, "#44ffdd", 4.5);
              e.fireTimer = 1.6;
            }
          }
          break;
        case "mid_laser":
          if (e.y < e.targetY) e.y += 82 * dt;
          else if (e.age > 17) e.y -= 80 * dt;
          if (e.laserFire > 0) {
            e.laserFire -= dt;
            // Check player laser collision
            const dx = p.x - e.x;
            const dy = p.y - e.y;
            if (dy > 0 && Math.abs(dx) < 12) {
              g.damagePlayer();
            }
          } else if (e.laserCharge > 0) {
            e.laserCharge -= dt;
            if (e.laserCharge <= 0) {
              e.laserFire = 0.72;
              window.EXD_SOUND && window.EXD_SOUND.playEnemyLaser();
            }
          } else {
            e.fireTimer -= dt;
            if (e.fireTimer <= 0 && e.y >= e.targetY - 5) {
              e.laserCharge = 1.05;
              e.fireTimer = 2.8;
              E.fireFan(g, e.x, e.y + 16, Math.PI / 2, 5, 0.9, 145, "#ff7744", 5);
            }
          }
          break;
        case "mid_multi":
          if (e.y < e.targetY) e.y += 74 * dt;
          else {
            e.x = W / 2 + Math.sin(e.age * 1.1) * 120;
            if (e.age > 18) e.y -= 75 * dt;
          }
          e.fireTimer -= dt;
          if (e.fireTimer <= 0 && e.y > 30) {
            const count = 10 + Math.min(6, g.stageIndex);
            E.fireRing(g, e.x, e.y, count, 128 + g.stageIndex * 5, e.age * 1.2, "#ff66cc", 5.5, "orb");
            E.fireAimed(g, e.x, e.y + 12, 180, 2, 0.16, "#ffe855", 5, "diamond");
            e.fireTimer = 1.35;
          }
          break;
        case "mid_barrier":
          if (e.y < e.targetY) e.y += 78 * dt;
          else {
            e.x += Math.sin(e.age * 1.3) * 35 * dt;
            if (e.age > 18) e.y -= 70 * dt;
          }
          e.fireTimer -= dt;
          if (e.fireTimer <= 0 && e.y > 30) {
            E.fireFan(g, e.x, e.y + 14, Math.atan2(p.y - e.y, p.x - e.x), 5, 0.72, 155, "#66aaff", 5);
            e.fireTimer = 1.55;
          }
          break;
        case "mid_heavy":
          if (e.y < e.targetY) e.y += 66 * dt;
          else if (e.age > 19) e.y -= 65 * dt;
          e.fireTimer -= dt;
          if (e.fireTimer <= 0 && e.y > 30) {
            E.fireAimed(g, e.x - 20, e.y + 16, 175, 3, 0.25, "#ff5040", 5.5, "diamond");
            E.fireAimed(g, e.x + 20, e.y + 16, 175, 3, 0.25, "#ff5040", 5.5, "diamond");
            E.fireRing(g, e.x, e.y, 12, 108, e.age * 0.7, "#ffbe3b", 5);
            e.fireTimer = 1.35;
          }
          break;
      }

      // Preserve long staggered formations arriving from top, sides, and bottom!
      if (e.age > 2.4 && (e.x < -140 || e.x > W + 140)) return false;
      if (e.kind === "bottom_chase") {
        if (e.y < -80 || (e.turned && e.y > H + 80)) return false;
      } else {
        if (e.y > H + 70 || e.y < -480 || (e.age > 4 && e.y < -120)) return false;
      }
      return true;
    }

    _updateMidboss(e, dt) {
      const g = this.game;
      if (e.y < e.targetY) {
        e.y += 95 * dt;
      } else {
        e.x = W / 2 + Math.sin(e.age * 0.9) * 125;
        e.y = e.targetY + Math.sin(e.age * 1.8) * 18;
      }
      e.fireTimer -= dt;
      if (e.fireTimer <= 0 && e.y > 60) {
        const s = e.stageIndex;
        E.fireRing(g, e.x, e.y, 12 + Math.min(8, s), 130 + s * 6, e.age * 1.4, "#ff55aa", 5.5);
        E.fireAimed(g, e.x - 28, e.y + 12, 185, 2, 0.2, "#44f0ff", 5, "diamond");
        E.fireAimed(g, e.x + 28, e.y + 12, 185, 2, 0.2, "#44f0ff", 5, "diamond");
        e.fireTimer = Math.max(0.68, 1.05 - s * 0.04);
      }
    }

    _updateBoss(b, dt) {
      const g = this.game;
      const p = g.player;

      if (b.entering) {
        b.y += 105 * dt;
        if (b.y >= b.targetY) {
          b.y = b.targetY;
          b.entering = false;
        }
        return;
      }

      // --- Movement patterns: escalates to FREE-ROAMING across the ENTIRE screen! ---
      const hpRatio = Math.max(0, b.hp / b.maxHp);
      const freeRoam = b.isFinal ? (b.phase >= 2 || (b.phase === 1 && hpRatio < 0.5)) : (b.phase >= 1);
      const midRoam = !freeRoam && (b.isFinal ? (b.phase === 1) : (hpRatio < 0.45));
      b.roamMode = freeRoam;

      let targetX = W / 2;
      let targetY = b.targetY;
      let lerpRate = 4.0;

      if (freeRoam) {
        // Roam freely across the entire screen in sweeping figure-8 / Lissajous dance trajectories!
        const speedMult = b.isFinal ? (b.phase >= 3 ? 1.48 : 1.15) : (1.05 + b.stageIndex * 0.04);
        b.roamAngle = (b.roamAngle || 0) + dt * speedMult;
        const a = b.roamAngle;
        const rx = W * 0.37; // spans ~62..418
        const ry = H * 0.34; // spans ~96..586
        targetX = W / 2 + Math.sin(a * 1.13) * rx;
        targetY = H * 0.47 + Math.sin(a * 1.71) * ry;
        // Soft curve away if swooping right over the player nose (keeps dance thrilling & fair)
        const distToP = Math.hypot(targetX - p.x, targetY - p.y);
        if (distToP < 110) {
          const pushAng = Math.atan2(targetY - p.y, targetX - p.x);
          targetX = p.x + Math.cos(pushAng) * 110;
          targetY = p.y + Math.sin(pushAng) * 110;
        }
        targetX = Math.max(58, Math.min(W - 58, targetX));
        targetY = Math.max(92, Math.min(H - 125, targetY));
        lerpRate = b.isFinal && b.phase >= 3 ? 3.4 : 2.6;
      } else if (midRoam) {
        // Wide mid-arena weaving before full limit break
        const moveSpeed = 0.85 + b.phase * 0.25 + b.stageIndex * 0.04;
        targetX = W / 2 + Math.sin(b.age * moveSpeed) * 155;
        targetY = 215 + Math.sin(b.age * moveSpeed * 1.4) * 105;
        lerpRate = 2.8;
      } else {
        // Phase 1 regal upper-arena sweep
        const moveSpeed = 0.72 + b.phase * 0.24 + b.stageIndex * 0.04;
        targetX = W / 2 + Math.sin(b.age * moveSpeed) * (b.isFinal ? 138 : 118);
        targetY = b.targetY + Math.sin(b.age * moveSpeed * 1.7) * 28;
        lerpRate = 4.2;
      }

      b.x += (targetX - b.x) * Math.min(1, dt * lerpRate);
      b.y += (targetY - b.y) * Math.min(1, dt * lerpRate);

      // Update motion afterimages during roaming dance
      if (!b.afterimages) b.afterimages = [];
      b.afterimageTimer = (b.afterimageTimer || 0) - dt;
      if ((freeRoam || midRoam) && b.afterimageTimer <= 0) {
        b.afterimages.push({ x: b.x, y: b.y, life: 0.28, maxLife: 0.28 });
        if (b.afterimages.length > 7) b.afterimages.shift();
        b.afterimageTimer = 0.055;
      }
      for (let i = b.afterimages.length - 1; i >= 0; i--) {
        b.afterimages[i].life -= dt;
        if (b.afterimages[i].life <= 0) b.afterimages.splice(i, 1);
      }

      // Alternate dance sub-pattern every ~6s inside long boss fights
      const danceBeat = Math.floor(b.age / 6.0) % 2;

      b.patternAngle += dt * (1.2 + b.phase * 0.55);
      b.fireTimer -= dt;
      b.subTimer -= dt;

      const difficulty = 1 + b.stageIndex * 0.08;
      const spd = (118 + b.phase * 20) * (0.9 + b.stageIndex * 0.05);

      if (b.isFinal) {
        // 4 distinct final boss phases (~2 minute grand showdown!)
        if (b.phase === 0) {
          if (b.fireTimer <= 0) {
            if (danceBeat === 0) {
              E.fireRing(g, b.x, b.y, 16, spd, b.patternAngle, "#ff55dd", 5.5, "diamond");
              E.fireRing(g, b.x, b.y, 16, spd * 0.78, -b.patternAngle, "#55eeff", 5, "orb");
              b.fireTimer = 0.62;
            } else {
              E.fireFan(g, b.x, b.y + 12, Math.atan2(p.y - b.y, p.x - b.x), 9, 1.35, spd + 18, "#ff99ee", 5.5, "diamond");
              E.fireRing(g, b.x, b.y, 12, spd * 0.72, b.age * 1.4, "#55ffff", 5, "orb");
              b.fireTimer = 0.68;
            }
          }
        } else if (b.phase === 1) {
          if (b.fireTimer <= 0) {
            E.fireFan(g, b.x - 42, b.y + 10, Math.atan2(p.y - b.y, p.x - (b.x - 42)), 7, 1.15, spd + 22, "#ffe855", 5, "diamond");
            E.fireFan(g, b.x + 42, b.y + 10, Math.atan2(p.y - b.y, p.x - (b.x + 42)), 7, 1.15, spd + 22, "#55ffff", 5, "diamond");
            b.fireTimer = 0.72;
          }
          if (b.subTimer <= 0) {
            E.fireRing(g, b.x, b.y, 14, 105, b.age * 2, "#ff4499", 5);
            b.subTimer = 1.05;
          }
        } else if (b.phase === 2) {
          // Full-screen vortex roaming curtain
          if (b.fireTimer <= 0) {
            if (danceBeat === 0) {
              for (let arm = 0; arm < 5; arm++) {
                const a = b.patternAngle * 1.4 + (Math.PI * 2 * arm) / 5;
                E.spawnEnemyBullet(g, b.x, b.y, Math.cos(a) * (spd + 6), Math.sin(a) * (spd + 6), "#ff66ff", 5.5, "orb");
                const a2 = -b.patternAngle * 1.1 + (Math.PI * 2 * arm) / 5;
                E.spawnEnemyBullet(g, b.x, b.y, Math.cos(a2) * (spd * 0.82), Math.sin(a2) * (spd * 0.82), "#66ffdd", 5, "diamond");
              }
              b.fireTimer = 0.17;
            } else {
              E.fireRing(g, b.x, b.y, 18, spd * 0.9, b.patternAngle, "#ff66ff", 5.5, "orb");
              b.fireTimer = 0.48;
            }
          }
          if (b.subTimer <= 0) {
            E.fireAimed(g, b.x, b.y, spd + 28, 3, 0.25, "#ffe866", 5, "diamond");
            b.subTimer = 1.25;
          }
        } else {
          // Phase 4: Singularity hyper-roaming desperation
          if (b.fireTimer <= 0) {
            E.fireRing(g, b.x, b.y, 20, spd * 0.92, b.patternAngle * 1.3, "#ff3399", 5.5, "orb");
            b.fireTimer = 0.48;
          }
          if (b.subTimer <= 0) {
            E.fireAimed(g, b.x, b.y, spd + 34, 5, 0.22, "#ffee55", 5.5, "diamond");
            b.subTimer = 0.88;
          }
        }
        return;
      }

      // Stage 1-8 Bosses: Phase 0 (Normal dance) -> Phase 1 (Free-roaming desperation bullet hell!)
      if (b.phase === 0) {
        if (b.fireTimer <= 0) {
          const count = 10 + b.stageIndex;
          if (danceBeat === 1) {
            E.fireRing(g, b.x, b.y + 8, count, spd * 0.95, b.patternAngle, "#44e8ff", 5.5, "orb");
          } else if (b.stageIndex % 3 === 0) {
            E.fireRing(g, b.x, b.y + 8, count, spd, b.patternAngle, "#ff4d94", 5.5, "orb");
          } else if (b.stageIndex % 3 === 1) {
            E.fireFan(g, b.x, b.y + 24, Math.PI / 2 + Math.sin(b.age * 2) * 0.35, 9, 1.3, spd + 15, "#ffae3b", 5.5, "diamond");
          } else {
            E.fireRing(g, b.x - 28, b.y + 10, 7, spd * 0.9, b.patternAngle, "#44e8ff", 5);
            E.fireRing(g, b.x + 28, b.y + 10, 7, spd * 0.9, -b.patternAngle, "#ff66cc", 5);
          }
          b.fireTimer = Math.max(0.58, 0.90 - b.stageIndex * 0.03);
        }
        if (b.subTimer <= 0) {
          E.fireAimed(g, b.x, b.y + 22, 165 * difficulty * 0.85, 3, 0.22, "#fff066", 5, "diamond");
          b.subTimer = 1.5;
        }
      } else {
        // Phase 2: Free-roaming across whole screen with swirling bullet dance!
        if (b.fireTimer <= 0) {
          const arms = 4 + Math.min(3, Math.floor(b.stageIndex / 3));
          for (let i = 0; i < arms; i++) {
            const a = b.patternAngle * 1.45 + (Math.PI * 2 * i) / arms;
            E.spawnEnemyBullet(g, b.x, b.y, Math.cos(a) * (spd + 10), Math.sin(a) * (spd + 10), "#ff3377", 5.5, "orb");
          }
          b.fireTimer = Math.max(0.16, 0.25 - b.stageIndex * 0.008);
        }
        if (b.subTimer <= 0) {
          if (danceBeat === 0) {
            E.fireRing(g, b.x, b.y + 10, 12 + b.stageIndex, spd * 0.78, b.age, "#33f0ff", 5, "diamond");
          } else {
            E.fireAimed(g, b.x, b.y + 10, spd + 32, 5, 0.22, "#ffe855", 5.5);
          }
          b.subTimer = 1.18;
        }
      }
    }
  }

  window.EXD_StageDirector = StageDirector;
})();
