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
      this.waveTimer = 0.8;
      this.waveCount = 0;
      this.midbossSpawned = false;
      this.midbossActive = false;
      this.bossSpawned = false;
      this.bossWarningTimer = 0;
    }

    reset() {
      this.stageTime = 0;
      this.waveTimer = 0.85;
      this.waveCount = 0;
      this.midbossSpawned = false;
      this.midbossActive = false;
      this.bossSpawned = false;
      this.bossWarningTimer = 0;
    }

    update(dt, stageIndex) {
      const stage = CFG.STAGES[stageIndex];
      const g = this.game;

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

      // Spawn popcorn & mid-size waves
      if (!this.midbossActive) {
        this.waveTimer -= dt;
        if (this.waveTimer <= 0) {
          this.spawnWave(stageIndex, this.waveCount++);
          const pace = Math.max(1.85, 3.1 - stageIndex * 0.14);
          this.waveTimer = stage.isFinal ? 2.1 : pace;
        }
      }
    }

    spawnWave(stageIndex, waveIdx) {
      const hpScale = 1 + stageIndex * 0.24;
      const pattern = (waveIdx + stageIndex) % 8;

      if (pattern === 0) {
        // 1. Straight / Kamikaze squad (直進/特攻機)
        const baseX = 70 + Math.random() * (W - 140);
        for (let i = 0; i < 5; i++) {
          this._addEnemy("straight", baseX + (i - 2) * 34, -24 - Math.abs(i - 2) * 24, {
            hp: Math.round(18 * hpScale),
            score: 150,
            r: 14,
            speed: 145 + stageIndex * 10
          });
        }
      } else if (pattern === 1) {
        // 2. Sine wave / Curve (サイン波/カーブ機)
        const left = waveIdx % 2 === 0;
        for (let i = 0; i < 5; i++) {
          this._addEnemy("sine", left ? 55 : W - 55, -24 - i * 38, {
            hp: Math.round(22 * hpScale),
            score: 200,
            r: 14,
            baseX: left ? 130 : W - 130,
            amp: 95,
            freq: 2.3,
            phase: i * 0.45
          });
        }
      } else if (pattern === 2) {
        // 3. Aimed turrets (狙い撃ち砲台)
        const xs = [90, 240, 390];
        xs.forEach((x, idx) => {
          this._addEnemy("turret", x, -26 - idx * 14, {
            hp: Math.round(40 * hpScale),
            score: 350,
            r: 16,
            targetY: 130 + (idx === 1 ? 40 : 0)
          });
        });
      } else if (pattern === 3) {
        // 4. Spread / Danmaku (拡散/弾幕機)
        [135, 345].forEach((x) => {
          this._addEnemy("spread", x, -32, {
            hp: Math.round(62 * hpScale),
            score: 500,
            r: 19,
            targetY: 165
          });
        });
      } else if (pattern === 4) {
        // Mid-size 1: Telegraph laser shooter (レーザー予告撃ち機)
        this._addEnemy("mid_laser", 110 + Math.random() * (W - 220), -46, {
          hp: Math.round(160 * hpScale),
          score: 1200,
          r: 26,
          targetY: 145,
          isMid: true,
          guaranteedItem: true
        });
        // Accompanied by straight squad
        for (let i = 0; i < 3; i++) {
          this._addEnemy("straight", 70 + i * 170, -24, {
            hp: Math.round(18 * hpScale), score: 150, r: 14, speed: 155
          });
        }
      } else if (pattern === 5) {
        // Mid-size 2: Multi-warhead spreader (多弾頭ばら撒き機)
        this._addEnemy("mid_multi", W * 0.5, -48, {
          hp: Math.round(190 * hpScale),
          score: 1400,
          r: 28,
          targetY: 150,
          isMid: true,
          guaranteedItem: true
        });
        // Plus 5. Bonus / Escaper (ボーナス/逃げ敵)
        this._addEnemy("bonus", Math.random() < 0.5 ? -20 : W + 20, 120 + Math.random() * 80, {
          hp: Math.round(35 * hpScale),
          score: 2500,
          r: 17,
          dir: Math.random() < 0.5 ? 1 : -1,
          guaranteedItem: true,
          isBonus: true
        });
      } else if (pattern === 6) {
        // Mid-size 3: Barrier carrier (バリア持ち機)
        [150, 330].forEach((x) => {
          this._addEnemy("mid_barrier", x, -46, {
            hp: Math.round(135 * hpScale),
            shieldHp: Math.round(65 * hpScale),
            score: 1300,
            r: 25,
            targetY: 155,
            isMid: true,
            guaranteedItem: true
          });
        });
      } else {
        // Mid-size 4: Heavy turret (大型砲台)
        this._addEnemy("mid_heavy", 120 + Math.random() * 240, -52, {
          hp: Math.round(230 * hpScale),
          score: 1600,
          r: 30,
          targetY: 135,
          isMid: true,
          guaranteedItem: true
        });
        this._addEnemy("bonus", -20, 105, {
          hp: Math.round(30 * hpScale),
          score: 2500,
          r: 17,
          dir: 1,
          guaranteedItem: true,
          isBonus: true
        });
      }
    }

    _addEnemy(kind, x, y, extra) {
      const e = Object.assign({
        kind,
        x, y,
        vx: 0, vy: 0,
        hp: 20,
        maxHp: 20,
        shieldHp: 0,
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
      e.maxHp = e.hp;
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
      const hp = Math.round(520 + stageIndex * 165);
      const mb = this._addEnemy("midboss", W / 2, -70, {
        hp,
        score: 5000 + stageIndex * 800,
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
          e.y += e.speed * dt;
          e.fireTimer -= dt;
          if (e.fireTimer <= 0 && e.y > 40 && e.y < H * 0.55) {
            E.fireAimed(g, e.x, e.y + 10, 175 + g.stageIndex * 8, 1, 0, "#ff4d7d", 4.5);
            e.fireTimer = 1.65;
          }
          break;
        case "sine":
          e.y += 108 * dt;
          e.x = e.baseX + Math.sin(e.age * e.freq + e.phase) * e.amp;
          e.fireTimer -= dt;
          if (e.fireTimer <= 0 && e.y > 35 && e.y < H * 0.6) {
            E.fireAimed(g, e.x, e.y + 10, 155 + g.stageIndex * 6, 1, 0, "#ffae3b", 4.5);
            e.fireTimer = 1.45;
          }
          break;
        case "turret":
          if (e.y < e.targetY) e.y += 110 * dt;
          else if (e.age > 7.5) e.y -= 95 * dt;
          e.fireTimer -= dt;
          if (e.fireTimer <= 0 && e.y > 20) {
            E.fireAimed(g, e.x, e.y + 12, 165 + g.stageIndex * 8, 3, 0.24, "#ff55aa", 5, "diamond");
            e.fireTimer = Math.max(0.95, 1.5 - g.stageIndex * 0.06);
          }
          break;
        case "spread":
          if (e.y < e.targetY) e.y += 85 * dt;
          else {
            e.x += Math.sin(e.age * 1.4) * 42 * dt;
            if (e.age > 9.0) e.y += 85 * dt;
          }
          e.fireTimer -= dt;
          if (e.fireTimer <= 0 && e.y > 20) {
            E.fireRing(g, e.x, e.y, 8 + Math.min(4, Math.floor(g.stageIndex / 2)), 135 + g.stageIndex * 6, e.age, "#44f0ff", 5);
            e.fireTimer = 1.35;
          }
          break;
        case "bonus":
          e.x += e.vx * dt;
          e.y += Math.sin(e.age * 4) * 45 * dt;
          if (e.x < -55 || e.x > W + 55) return false;
          break;
        case "mid_laser":
          if (e.y < e.targetY) e.y += 82 * dt;
          else if (e.age > 11) e.y -= 80 * dt;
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
              e.fireTimer = 2.6;
              E.fireFan(g, e.x, e.y + 16, Math.PI / 2, 5, 0.9, 145, "#ff7744", 5);
            }
          }
          break;
        case "mid_multi":
          if (e.y < e.targetY) e.y += 74 * dt;
          else {
            e.x = W / 2 + Math.sin(e.age * 1.1) * 120;
            if (e.age > 12) e.y -= 75 * dt;
          }
          e.fireTimer -= dt;
          if (e.fireTimer <= 0 && e.y > 30) {
            const count = 10 + Math.min(6, g.stageIndex);
            E.fireRing(g, e.x, e.y, count, 128 + g.stageIndex * 5, e.age * 1.2, "#ff66cc", 5.5, "orb");
            E.fireAimed(g, e.x, e.y + 12, 180, 2, 0.16, "#ffe855", 5, "diamond");
            e.fireTimer = 1.2;
          }
          break;
        case "mid_barrier":
          if (e.y < e.targetY) e.y += 78 * dt;
          else {
            e.x += Math.sin(e.age * 1.3) * 35 * dt;
            if (e.age > 12) e.y -= 70 * dt;
          }
          e.fireTimer -= dt;
          if (e.fireTimer <= 0 && e.y > 30) {
            E.fireFan(g, e.x, e.y + 14, Math.atan2(p.y - e.y, p.x - e.x), 5, 0.72, 155, "#66aaff", 5);
            e.fireTimer = 1.45;
          }
          break;
        case "mid_heavy":
          if (e.y < e.targetY) e.y += 66 * dt;
          else if (e.age > 13) e.y -= 65 * dt;
          e.fireTimer -= dt;
          if (e.fireTimer <= 0 && e.y > 30) {
            E.fireAimed(g, e.x - 20, e.y + 16, 175, 3, 0.25, "#ff5040", 5.5, "diamond");
            E.fireAimed(g, e.x + 20, e.y + 16, 175, 3, 0.25, "#ff5040", 5.5, "diamond");
            E.fireRing(g, e.x, e.y, 12, 108, e.age * 0.7, "#ffbe3b", 5);
            e.fireTimer = 1.25;
          }
          break;
      }

      if (e.y > H + 70 || e.y < -140 || e.x < -80 || e.x > W + 80) {
        return false;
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

      // Movement patterns per phase
      const moveSpeed = 0.72 + b.phase * 0.24 + b.stageIndex * 0.04;
      b.x = W / 2 + Math.sin(b.age * moveSpeed) * (b.isFinal ? 130 : 115);
      b.y = b.targetY + Math.sin(b.age * moveSpeed * 1.7) * 26;

      b.patternAngle += dt * (1.2 + b.phase * 0.55);
      b.fireTimer -= dt;
      b.subTimer -= dt;

      const difficulty = 1 + b.stageIndex * 0.08;
      const spd = (120 + b.phase * 22) * (0.9 + b.stageIndex * 0.05);

      if (b.isFinal) {
        // 4 distinct final boss phases!
        if (b.phase === 0) {
          // Geometric cube spirals
          if (b.fireTimer <= 0) {
            E.fireRing(g, b.x, b.y, 16, spd, b.patternAngle, "#ff55dd", 5.5, "diamond");
            E.fireRing(g, b.x, b.y, 16, spd * 0.78, -b.patternAngle, "#55eeff", 5, "orb");
            b.fireTimer = 0.55;
          }
        } else if (b.phase === 1) {
          // Twin prism crossfire
          if (b.fireTimer <= 0) {
            E.fireFan(g, b.x - 42, b.y + 10, Math.atan2(p.y - b.y, p.x - (b.x - 42)), 7, 1.15, spd + 25, "#ffe855", 5, "diamond");
            E.fireFan(g, b.x + 42, b.y + 10, Math.atan2(p.y - b.y, p.x - (b.x + 42)), 7, 1.15, spd + 25, "#55ffff", 5, "diamond");
            b.fireTimer = 0.62;
          }
          if (b.subTimer <= 0) {
            E.fireRing(g, b.x, b.y, 14, 105, b.age * 2, "#ff4499", 5);
            b.subTimer = 0.9;
          }
        } else if (b.phase === 2) {
          // Vortex core counter-rotating curtains
          if (b.fireTimer <= 0) {
            for (let arm = 0; arm < 5; arm++) {
              const a = b.patternAngle * 1.4 + (Math.PI * 2 * arm) / 5;
              E.spawnEnemyBullet(g, b.x, b.y, Math.cos(a) * (spd + 10), Math.sin(a) * (spd + 10), "#ff66ff", 5.5, "orb");
              const a2 = -b.patternAngle * 1.1 + (Math.PI * 2 * arm) / 5;
              E.spawnEnemyBullet(g, b.x, b.y, Math.cos(a2) * (spd * 0.85), Math.sin(a2) * (spd * 0.85), "#66ffdd", 5, "diamond");
            }
            b.fireTimer = 0.14;
          }
        } else {
          // Phase 4: Singularity desperation
          if (b.fireTimer <= 0) {
            E.fireRing(g, b.x, b.y, 20, spd, b.patternAngle * 1.3, "#ff3399", 5.5, "orb");
            b.fireTimer = 0.42;
          }
          if (b.subTimer <= 0) {
            E.fireAimed(g, b.x, b.y + 18, spd + 40, 5, 0.22, "#ffee55", 5.5, "diamond");
            b.subTimer = 0.72;
          }
        }
        return;
      }

      // Stage 1-8 Bosses: Phase 0 (Normal) -> Phase 1 (Desperation high-density!)
      if (b.phase === 0) {
        if (b.fireTimer <= 0) {
          const count = 10 + b.stageIndex;
          if (b.stageIndex % 3 === 0) {
            E.fireRing(g, b.x, b.y + 8, count, spd, b.patternAngle, "#ff4d94", 5.5, "orb");
          } else if (b.stageIndex % 3 === 1) {
            E.fireFan(g, b.x, b.y + 24, Math.PI / 2 + Math.sin(b.age * 2) * 0.35, 9, 1.3, spd + 15, "#ffae3b", 5.5, "diamond");
          } else {
            E.fireRing(g, b.x - 28, b.y + 10, 7, spd * 0.9, b.patternAngle, "#44e8ff", 5);
            E.fireRing(g, b.x + 28, b.y + 10, 7, spd * 0.9, -b.patternAngle, "#ff66cc", 5);
          }
          b.fireTimer = Math.max(0.55, 0.88 - b.stageIndex * 0.03);
        }
        if (b.subTimer <= 0) {
          E.fireAimed(g, b.x, b.y + 22, 165 * difficulty * 0.85, 3, 0.22, "#fff066", 5, "diamond");
          b.subTimer = 1.45;
        }
      } else {
        // Phase 2: Enraged / Desperation bullet hell!
        if (b.fireTimer <= 0) {
          const arms = 4 + Math.min(3, Math.floor(b.stageIndex / 3));
          for (let i = 0; i < arms; i++) {
            const a = b.patternAngle * 1.45 + (Math.PI * 2 * i) / arms;
            E.spawnEnemyBullet(g, b.x, b.y, Math.cos(a) * (spd + 12), Math.sin(a) * (spd + 12), "#ff3377", 5.5, "orb");
          }
          b.fireTimer = Math.max(0.14, 0.22 - b.stageIndex * 0.008);
        }
        if (b.subTimer <= 0) {
          E.fireRing(g, b.x, b.y + 10, 12 + b.stageIndex, spd * 0.78, b.age, "#33f0ff", 5, "diamond");
          E.fireAimed(g, b.x, b.y + 20, spd + 38, 3, 0.18, "#ffe855", 5.5);
          b.subTimer = 1.05;
        }
      }
    }
  }

  window.EXD_StageDirector = StageDirector;
})();
