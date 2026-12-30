// main.js - Game state machine, loop, collisions, Stage Clear Result, PWA/Fullscreen, MIT modal
(function () {
  "use strict";

  const CFG = window.EXD_CONFIG;
  const E = window.EXD_Entities;
  const W = CFG.GAME_W;
  const H = CFG.GAME_H;

  class ExDesperationeGame {
    constructor() {
      this.canvas = document.getElementById("gameCanvas");
      this.renderer = new window.EXD_GameRenderer(this.canvas);
      this.bg = new window.EXD_BackgroundRenderer();
      this.input = new window.EXD_InputManager(this.canvas);
      this.director = new window.EXD_StageDirector(this);

      this.state = "title"; // title | playing | paused | stageclear_anim | result | ending | gameover
      this.stageIndex = 0;
      this.score = 0;
      this.highScore = 0;
      try {
        this.highScore = parseInt(localStorage.getItem("exd_highscore") || "0", 10) || 0;
      } catch (_) {}

      this.player = E.createPlayer();
      this.playerBullets = [];
      this.enemies = [];
      this.enemyBullets = [];
      this.items = [];
      this.particles = [];
      this.rings = [];
      this.popups = [];
      this.telegraphs = [];

      this.activeBoss = null;
      this.bossWarningText = "";
      this.bossWarningSub = "";
      this.stageBannerTimer = 0;

      this.stageStats = this._newStageStats();
      this.resultData = null;
      this.resultTimer = 0;
      this.resultCooldown = 0;
      this.clearAnimTimer = 0;
      this.bossBoomTimer = 0;

      this.time = 0;
      this.shake = 0;
      this.flash = 0;
      this.lastFrame = 0;
      this.deferredInstallPrompt = null;

      this._cacheDom();
      this._bindUI();
      this._buildStageSelect();
      this._registerSW();
      this._setState("title");

      // Play initial attract animation loop
      this.lastFrame = performance.now();
      requestAnimationFrame((ts) => this._loop(ts));
    }

    _cacheDom() {
      this.dom = {
        titleOverlay: document.getElementById("titleOverlay"),
        pauseOverlay: document.getElementById("pauseOverlay"),
        resultOverlay: document.getElementById("resultOverlay"),
        endingOverlay: document.getElementById("endingOverlay"),
        gameoverOverlay: document.getElementById("gameoverOverlay"),
        stageSelect: document.getElementById("stageSelect"),
        btnStart: document.getElementById("btnStart"),
        btnResume: document.getElementById("btnResume"),
        btnRestartStage: document.getElementById("btnRestartStage"),
        btnQuitTitle: document.getElementById("btnQuitTitle"),
        btnContinue: document.getElementById("btnContinue"),
        btnRetryTitle: document.getElementById("btnRetryTitle"),
        btnEndingTitle: document.getElementById("btnEndingTitle"),
        btnPauseHud: document.getElementById("btnPauseHud"),
        btnBombHud: document.getElementById("btnBombHud"),
        btnBombLabel: document.getElementById("btnBombLabel"),
        btnFocusHud: document.getElementById("btnFocusHud"),
        btnMute: document.getElementById("btnMute"),
        btnFullscreen: document.getElementById("btnFullscreen"),
        btnInstall: document.getElementById("btnInstall"),
        btnInfo: document.getElementById("btnInfo"),
        infoModal: document.getElementById("infoModal"),
        btnCloseInfo: document.getElementById("btnCloseInfo"),
        // Result fields
        resTitle: document.getElementById("resTitle"),
        resStageScore: document.getElementById("resStageScore"),
        resDestroyRate: document.getElementById("resDestroyRate"),
        resNoMiss: document.getElementById("resNoMiss"),
        resLifeBonus: document.getElementById("resLifeBonus"),
        resTotalScore: document.getElementById("resTotalScore"),
        resPrompt: document.getElementById("resPrompt"),
        // Ending & GameOver fields
        endScore: document.getElementById("endScore"),
        goScore: document.getElementById("goScore"),
        goStage: document.getElementById("goStage"),
        // Side panel live telemetry (visible on PC/tablet landscape)
        sideHighScore: document.getElementById("sideHighScore"),
        sideScore: document.getElementById("sideScore"),
        sideStage: document.getElementById("sideStage"),
        sideStageName: document.getElementById("sideStageName"),
        sideWeapons: document.getElementById("sideWeapons"),
        sidePadStatus: document.getElementById("sidePadStatus"),
        sideBgmStatus: document.getElementById("sideBgmStatus"),
        // Version in modal
        modalVersion: document.getElementById("modalVersion")
      };
      if (this.dom.modalVersion) {
        this.dom.modalVersion.textContent = `v${window.EXD_VERSION || "0.1.0"} (build ${window.EXD_BUILD || "-"})`;
      }
      this._updateMuteIcon();
    }

    _buildStageSelect() {
      if (!this.dom.stageSelect) return;
      this.dom.stageSelect.innerHTML = "";
      CFG.STAGES.forEach((s) => {
        const opt = document.createElement("option");
        opt.value = String(s.index);
        opt.textContent = s.isFinal ? `FINAL - ${s.title}` : `STAGE ${s.code} - ${s.title}`;
        this.dom.stageSelect.appendChild(opt);
      });
    }

    _bindUI() {
      const unlockAnd = (fn) => () => {
        window.EXD_SOUND && window.EXD_SOUND.unlock();
        this.input.enableGamepad();
        fn();
      };

      this.dom.btnStart.addEventListener("click", unlockAnd(() => {
        const chosen = parseInt(this.dom.stageSelect.value || "0", 10) || 0;
        this.startNewGame(chosen);
      }));

      this.dom.btnResume.addEventListener("click", unlockAnd(() => this.togglePause()));
      this.dom.btnRestartStage.addEventListener("click", unlockAnd(() => this.startStage(this.stageIndex, false)));
      this.dom.btnQuitTitle.addEventListener("click", unlockAnd(() => this._setState("title")));

      this.dom.btnContinue.addEventListener("click", unlockAnd(() => {
        this.player.lives = CFG.PLAYER_INIT_LIVES;
        this.player.bombs = 2;
        this.player.barrier = false;
        this.score = Math.floor(this.score * 0.5); // classic continue penalty
        this.startStage(this.stageIndex, false);
      }));
      this.dom.btnRetryTitle.addEventListener("click", unlockAnd(() => this._setState("title")));
      this.dom.btnEndingTitle.addEventListener("click", unlockAnd(() => this._setState("title")));

      // Direct tap / click handler on Stage Clear Result overlay
      // (previously swallowed by .overlay-interactive skipping canvas touch listeners!)
      const advanceFromResult = (e) => {
        if (this.state !== "result") return;
        if (this.resultCooldown > 0) return;
        if (e && e.target && e.target.closest(".modal-card")) return;
        if (e) e.preventDefault();
        window.EXD_SOUND && window.EXD_SOUND.unlock();
        this.input.enableGamepad();
        this.input.consumeConfirm();
        this.startStage(this.stageIndex + 1, true);
      };
      this.dom.resultOverlay.addEventListener("click", advanceFromResult);
      this.dom.resultOverlay.addEventListener("pointerdown", (e) => {
        if (this.state === "result" && this.resultCooldown <= 0) {
          advanceFromResult(e);
        }
      });

      this.dom.btnPauseHud.addEventListener("click", (e) => {
        e.stopPropagation();
        this.input.triggerPauseButton();
      });

      this.dom.btnBombHud.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        e.stopPropagation();
        this.input.triggerBombButton();
      });

      if (this.dom.btnFocusHud) {
        this.dom.btnFocusHud.addEventListener("pointerdown", (e) => {
          e.preventDefault();
          e.stopPropagation();
          this.input.setFocusButton(true);
        });
        ["pointerup", "pointercancel", "pointerleave"].forEach((evt) => {
          this.dom.btnFocusHud.addEventListener(evt, () => this.input.setFocusButton(false));
        });
      }

      this.dom.btnMute.addEventListener("click", (e) => {
        e.stopPropagation();
        window.EXD_SOUND.unlock();
        window.EXD_SOUND.toggleMute();
        this._updateMuteIcon();
      });

      this.dom.btnFullscreen.addEventListener("click", (e) => {
        e.stopPropagation();
        this._toggleFullscreen();
      });

      // PWA install prompt for Chrome / Android
      window.addEventListener("beforeinstallprompt", (e) => {
        e.preventDefault();
        this.deferredInstallPrompt = e;
        if (this.dom.btnInstall) this.dom.btnInstall.classList.remove("hidden");
      });
      if (this.dom.btnInstall) {
        this.dom.btnInstall.addEventListener("click", async (e) => {
          e.stopPropagation();
          if (!this.deferredInstallPrompt) return;
          this.deferredInstallPrompt.prompt();
          try { await this.deferredInstallPrompt.userChoice; } catch (_) {}
          this.deferredInstallPrompt = null;
          this.dom.btnInstall.classList.add("hidden");
        });
      }

      // Copyright / License modal (ⓘ button)
      const openInfo = (e) => {
        if (e) e.stopPropagation();
        this.dom.infoModal.classList.remove("hidden");
        document.body.classList.add("modal-open");
      };
      const closeInfo = () => {
        this.dom.infoModal.classList.add("hidden");
        document.body.classList.remove("modal-open");
      };
      window.EXD_CLOSE_MODAL = closeInfo;

      this.dom.btnInfo.addEventListener("click", openInfo);
      this.dom.btnCloseInfo.addEventListener("click", closeInfo);
      this.dom.infoModal.addEventListener("click", (e) => {
        if (e.target === this.dom.infoModal) closeInfo();
      });

      // Also unlock audio + gamepad on any first title tap
      document.addEventListener("pointerdown", () => {
        window.EXD_SOUND && window.EXD_SOUND.unlock();
        this.input.enableGamepad();
      }, { once: true });

      // Handle orientation / resize cleanly
      window.addEventListener("resize", () => this.input.updateCanvasMetrics());
      window.addEventListener("orientationchange", () => {
        setTimeout(() => this.input.updateCanvasMetrics(), 120);
      });

      // Stop BGM (and safely pause active gameplay) when app/tab goes to background
      const onBackground = () => {
        if (this.state === "playing") {
          this._setState("paused");
        }
        window.EXD_SOUND && window.EXD_SOUND.suspendForBackground();
      };
      const onForeground = () => {
        if (document.hidden) return;
        const shouldResumeBgm = (this.state !== "paused");
        window.EXD_SOUND && window.EXD_SOUND.resumeFromBackground(shouldResumeBgm);
      };
      document.addEventListener("visibilitychange", () => {
        if (document.hidden) onBackground();
        else onForeground();
      });
      window.addEventListener("pagehide", onBackground);
      window.addEventListener("pageshow", onForeground);
    }

    _updateMuteIcon() {
      if (!this.dom.btnMute) return;
      const muted = window.EXD_SOUND && window.EXD_SOUND.muted;
      this.dom.btnMute.textContent = muted ? "🔇" : "🔊";
      this.dom.btnMute.title = muted ? "サウンドON" : "サウンドOFF";
    }

    _toggleFullscreen() {
      const doc = document;
      const el = doc.documentElement;
      const isFs = doc.fullscreenElement || doc.webkitFullscreenElement;
      if (!isFs) {
        if (el.requestFullscreen) el.requestFullscreen().catch(() => {});
        else if (el.webkitRequestFullscreen) el.webkitRequestFullscreen();
      } else {
        if (doc.exitFullscreen) doc.exitFullscreen().catch(() => {});
        else if (doc.webkitExitFullscreen) doc.webkitExitFullscreen();
      }
    }

    _registerSW() {
      if ("serviceWorker" in navigator) {
        const swUrl = `sw.js?v=${encodeURIComponent(window.EXD_BUILD || "1")}`;
        navigator.serviceWorker.register(swUrl, { updateViaCache: "none" })
          .then((reg) => {
            reg.update().catch(() => {});
          })
          .catch(() => {});
      }
    }

    _newStageStats() {
      return {
        stageStartScore: this.score,
        totalEnemies: 0,
        destroyedEnemies: 0
      };
    }

    _setState(next) {
      this.state = next;
      document.body.dataset.gameState = next;

      this.dom.titleOverlay.classList.toggle("hidden", next !== "title");
      this.dom.pauseOverlay.classList.toggle("hidden", next !== "paused");
      this.dom.resultOverlay.classList.toggle("hidden", next !== "result");
      this.dom.endingOverlay.classList.toggle("hidden", next !== "ending");
      this.dom.gameoverOverlay.classList.toggle("hidden", next !== "gameover");

      const inPlay = (next === "playing");
      this.dom.btnPauseHud.classList.toggle("hidden", !inPlay);
      this.dom.btnBombHud.classList.toggle("hidden", !inPlay);
      if (this.dom.btnFocusHud) this.dom.btnFocusHud.classList.toggle("hidden", !inPlay);

      if (next === "title") {
        this.activeBoss = null;
        this.enemyBullets = [];
        this.enemies = [];
        window.EXD_SOUND && window.EXD_SOUND.playBgm("opening");
      } else if (next === "gameover") {
        this.dom.goScore.textContent = String(Math.floor(this.score)).padStart(8, "0");
        const st = CFG.STAGES[this.stageIndex];
        this.dom.goStage.textContent = st.isFinal ? "FINAL STAGE" : `STAGE ${st.code} - ${st.title}`;
        window.EXD_SOUND && window.EXD_SOUND.playBgm("gameover");
      } else if (next === "ending") {
        this.dom.endScore.textContent = String(Math.floor(this.score)).padStart(8, "0");
        window.EXD_SOUND && window.EXD_SOUND.playBgm("ending");
      }
    }

    startNewGame(startStageIndex = 0) {
      this.score = 0;
      this.player = E.createPlayer();
      this.startStage(startStageIndex, true);
    }

    startStage(idx, keepPlayerPower = true) {
      this.stageIndex = Math.max(0, Math.min(CFG.STAGES.length - 1, idx));
      if (!keepPlayerPower) {
        const lives = Math.max(1, this.player.lives);
        const bombs = Math.max(2, this.player.bombs);
        this.player = E.createPlayer();
        this.player.lives = lives;
        this.player.bombs = bombs;
      } else {
        this.player.x = W / 2;
        this.player.y = H * 0.80;
        this.player.exiting = false;
        this.player.noMissThisStage = true;
        this.player.invincible = 1.2;
        this.player.beamTimer = 0;
        this.player.bombTimer = 0;
      }
      this.playerBullets = [];
      this.enemies = [];
      this.enemyBullets = [];
      this.items = [];
      this.particles = [];
      this.rings = [];
      this.popups = [];
      this.telegraphs = [];
      this.activeBoss = null;
      this.bossWarningText = "";
      this.bossWarningSub = "";
      this.stageBannerTimer = 3.0;
      this.stageStats = this._newStageStats();
      this.director.reset();
      this.bg.reset();

      const stage = CFG.STAGES[this.stageIndex];
      window.EXD_SOUND && window.EXD_SOUND.playBgm(stage.bgmKey, true);
      this._setState("playing");
    }

    togglePause() {
      if (this.state === "playing") {
        window.EXD_SOUND && window.EXD_SOUND.playPause();
        window.EXD_SOUND && window.EXD_SOUND.pauseBgm();
        this._setState("paused");
      } else if (this.state === "paused") {
        window.EXD_SOUND && window.EXD_SOUND.playPause();
        window.EXD_SOUND && window.EXD_SOUND.resumeBgm();
        this._setState("playing");
      }
    }

    addScore(points) {
      const mult = this.input.touchMode ? (1 + this.player.speedLv * 0.1) : 1;
      this.score += Math.round(points * mult);
      if (this.score > this.highScore) {
        this.highScore = this.score;
        try { localStorage.setItem("exd_highscore", String(this.highScore)); } catch (_) {}
      }
    }

    addCharge(amount) {
      const p = this.player;
      if (p.beamTimer > 0) return;
      const wasFull = p.charge >= CFG.CHARGE_MAX;
      p.charge = Math.min(CFG.CHARGE_MAX, p.charge + amount);
      if (!wasFull && p.charge >= CFG.CHARGE_MAX) {
        window.EXD_SOUND && window.EXD_SOUND.playCharge(true);
        E.spawnPopup(this, p.x, p.y - 34, "BEAM READY!", "#fff466");
      }
    }

    tryTriggerSpecial() {
      const p = this.player;
      if (p.beamTimer > 0 || p.bombTimer > 0) return;

      // Priority 1: Charge Beam when gauge is full (no bomb consumed!)
      if (p.charge >= CFG.CHARGE_MAX) {
        p.charge = 0;
        p.beamTimer = CFG.BEAM_DURATION;
        p.invincible = Math.max(p.invincible, 0.55); // tighter invuln window for real tension
        this.shake = Math.max(this.shake, 10);
        this.flash = 0.25;
        window.EXD_SOUND && window.EXD_SOUND.playBeam();
        E.spawnPopup(this, p.x, p.y - 38, "HYPER BEAM!!", "#66ffff");
        return;
      }

      // Priority 2: Flash Bomb if stock available
      if (p.bombs > 0) {
        p.bombs -= 1;
        p.bombTimer = CFG.BOMB_DURATION;
        p.invincible = Math.max(p.invincible, 1.8);
        this.shake = Math.max(this.shake, 14);
        this.flash = 0.52;
        window.EXD_SOUND && window.EXD_SOUND.playBomb();
        // Convert all bullets to score spark particles (capped for mobile FPS)
        for (const b of this.enemyBullets) {
          if (this.particles.length < 260) {
            this.particles.push({
              x: b.x, y: b.y,
              vx: (Math.random() - 0.5) * 60,
              vy: -40 - Math.random() * 60,
              life: 0.28, maxLife: 0.28,
              r: 4, color: "#ffe888"
            });
          }
          this.addScore(25);
        }
        this.enemyBullets = [];
        // Deal heavy damage to all enemies
        for (let i = this.enemies.length - 1; i >= 0; i--) {
          const e = this.enemies[i];
          if (e) this.damageEnemy(e, e.isBoss ? 220 : 400);
        }
        E.spawnPopup(this, W / 2, H * 0.45, "FLASH BOMB!", "#ffdf55");
      }
    }

    damagePlayer() {
      const p = this.player;
      if (p.invincible > 0 || p.exiting || this.state !== "playing") return;

      if (p.barrier) {
        p.barrier = false;
        p.invincible = 1.6;
        this.shake = 9;
        this.flash = 0.25;
        window.EXD_SOUND && window.EXD_SOUND.playHit(true);
        this._clearNearbyBullets(p.x, p.y, 190);
        E.spawnPopup(this, p.x, p.y - 32, "SHIELD BREAK!", "#88ccff");
        return;
      }

      p.lives -= 1;
      p.noMissThisStage = false;
      p.invincible = CFG.PLAYER_INVINCIBLE_SEC;
      this.shake = 16;
      this.flash = 0.45;
      window.EXD_SOUND && window.EXD_SOUND.playHit(false);
      E.spawnExplosion(this, p.x, p.y, 26, "#ff5566", 4.5);
      this._clearNearbyBullets(p.x, p.y, CFG.PLAYER_RESPAWN_CLEAR_R);

      if (p.lives <= 0) {
        this._setState("gameover");
      }
    }

    _clearNearbyBullets(cx, cy, radius) {
      this.enemyBullets = this.enemyBullets.filter((b) => Math.hypot(b.x - cx, b.y - cy) > radius);
    }

    _cancelBulletsWithSparks(cx, cy, radius) {
      const kept = [];
      for (const b of this.enemyBullets) {
        if (Math.hypot(b.x - cx, b.y - cy) <= radius) {
          if (this.particles.length < 260) {
            this.particles.push({
              x: b.x, y: b.y,
              vx: (Math.random() - 0.5) * 65,
              vy: -35 - Math.random() * 55,
              life: 0.26, maxLife: 0.26,
              r: 3.5, color: "#ffe888"
            });
          }
          this.addScore(15);
        } else {
          kept.push(b);
        }
      }
      this.enemyBullets = kept;
    }

    damageEnemy(e, dmg) {
      if (e._dead) return;
      if (e.shieldHp > 0) {
        e.shieldHp -= dmg;
        e.hitFlash = 0.06;
        this.addCharge(Math.min(0.85, dmg * 0.028));
        if (e.shieldHp <= 0) {
          e.shieldHp = 0;
          // Satisfying Shield Break: cancel nearby bullets + sparks + charge bonus!
          this._cancelBulletsWithSparks(e.x, e.y, e.isMid ? 160 : 120);
          this.addCharge(e.isMid ? 7 : 3.5);
          this.addScore(e.isMid ? 800 : 300);
          this.shake = Math.max(this.shake, e.isMid ? 5 : 2.5);
          window.EXD_SOUND && window.EXD_SOUND.playHit(true);
          E.spawnExplosion(this, e.x, e.y, e.isMid ? 18 : 10, "#78d8ff", 3.5);
          E.spawnPopup(this, e.x, e.y - 22, "SHIELD BREAK!", "#88eeff");
        }
        return;
      }
      e.hp -= dmg;
      e.hitFlash = 0.06;
      this.addCharge(e.isBoss ? Math.min(1.2, dmg * 0.030) : Math.min(1.1, dmg * 0.036));
      window.EXD_SOUND && window.EXD_SOUND.playEnemyHit();

      if (e.hp <= 0) {
        if (e.isBoss && e.phase < e.maxPhases - 1) {
          // Boss phase break! Cancel bullets, drop bonus items, unleash roaming mode!
          e.phase += 1;
          e.hp = e.phaseHps[e.phase];
          e.maxHp = e.hp;
          e.fireTimer = 1.0;
          e.subTimer = 0.6;
          e.roamAngle = Math.random() * Math.PI * 2;
          this.shake = 16;
          this.flash = 0.45;
          this._cancelBulletsWithSparks(e.x, e.y, 999);
          E.spawnExplosion(this, e.x, e.y, 38, "#ff88cc", 5.2);
          const roamMsg = (!e.isFinal && e.phase >= 1) || (e.isFinal && e.phase >= 2)
            ? `PHASE ${e.phase + 1}! LIMIT BREAK!`
            : `PHASE ${e.phase + 1}!`;
          E.spawnPopup(this, e.x, e.y - 46, roamMsg, "#ffee66");
          window.EXD_SOUND && window.EXD_SOUND.playPhaseBreak();
          this.addScore(5000 + this.stageIndex * 1000);
          // Drop survival & power-up rewards for the long dance!
          E.spawnItem(this, e.x - 28, e.y, e.phase % 2 === 1 ? CFG.ITEM_TYPES.BARRIER : CFG.ITEM_TYPES.BOMB);
          E.spawnItem(this, e.x + 28, e.y, E.pickRandomItemType(true));
          return;
        }

        e._dead = true;
        this.stageStats.destroyedEnemies += 1;
        this.addScore(e.score);
        this.addCharge(e.isMid ? 12 : (e.isMidboss ? 30 : 2.8));

        if (e.isBoss) {
          this.activeBoss = null;
          this._cancelBulletsWithSparks(e.x, e.y, 999);
          this.shake = 24;
          this.flash = 0.72;
          E.spawnExplosion(this, e.x, e.y, 64, "#ffaa44", 6.8);
          window.EXD_SOUND && window.EXD_SOUND.playExplosion("boss");
          this._startStageClearSequence();
          return;
        }

        if (e.isMidboss) {
          this.director.midbossActive = false;
          this._cancelBulletsWithSparks(e.x, e.y, 999);
          this.shake = 12;
          E.spawnExplosion(this, e.x, e.y, 34, "#ffe066", 5);
          window.EXD_SOUND && window.EXD_SOUND.playExplosion("mid");
          E.spawnItem(this, e.x - 28, e.y, CFG.ITEM_TYPES.OPTION);
          E.spawnItem(this, e.x + 28, e.y, CFG.ITEM_TYPES.BARRIER);
          E.spawnItem(this, e.x, e.y - 12, E.pickRandomItemType(true));
          return;
        }

        if (e.isMid) {
          this.shake = 6;
          this._cancelBulletsWithSparks(e.x, e.y, 110);
          E.spawnExplosion(this, e.x, e.y, 20, "#ff9944", 4.2);
          window.EXD_SOUND && window.EXD_SOUND.playExplosion("mid");
          E.spawnItem(this, e.x, e.y, E.pickRandomItemType(true));
        } else {
          E.spawnExplosion(this, e.x, e.y, 10, e.isBonus ? "#ffee55" : "#ff8844", 3.2);
          window.EXD_SOUND && window.EXD_SOUND.playExplosion("small");
          // Early stage drops slightly more items so player powers up before shield wave!
          const dropChance = this.director.isMidStage(this.stageIndex) ? 0.19 : 0.30;
          if (e.guaranteedItem || Math.random() < dropChance) {
            E.spawnItem(this, e.x, e.y);
          }
        }
        if (e.isBonus) {
          E.spawnPopup(this, e.x, e.y - 16, `+${e.score}!`, "#ffee55");
        }
      }
    }

    _startStageClearSequence() {
      this.state = "stageclear_anim";
      document.body.dataset.gameState = "stageclear_anim";
      this.clearAnimTimer = 2.6;
      this.bossBoomTimer = 0.2;
      this.player.exiting = true;
      this.player.invincible = 5;
      this.player.beamTimer = 0;

      // Compute stage clear result
      const stageScore = this.score - this.stageStats.stageStartScore;
      const destroyRate = this.stageStats.totalEnemies > 0
        ? Math.min(100, Math.round((this.stageStats.destroyedEnemies / this.stageStats.totalEnemies) * 100))
        : 100;
      const noMissBonus = this.player.noMissThisStage ? (5000 + this.stageIndex * 1000) : 0;
      const lifeBonus = this.player.lives * 2000;
      this.score += noMissBonus + lifeBonus;
      if (this.score > this.highScore) {
        this.highScore = this.score;
        try { localStorage.setItem("exd_highscore", String(this.highScore)); } catch (_) {}
      }

      this.resultData = {
        stage: CFG.STAGES[this.stageIndex],
        stageScore,
        destroyRate,
        noMissBonus,
        lifeBonus,
        totalScore: this.score
      };

      window.EXD_SOUND && window.EXD_SOUND.stopBgm();
      window.EXD_SOUND && window.EXD_SOUND.playStageClear(() => {
        if (this.state === "stageclear_anim" || this.state === "result") {
          window.EXD_SOUND.playBgm("result", true);
        }
      });
    }

    _enterResultScreen() {
      if (this.stageIndex >= CFG.STAGES.length - 1) {
        // Final stage cleared -> Ending!
        this._setState("ending");
        return;
      }
      this.resultTimer = 0;
      this.resultCooldown = CFG.RESULT_COOLDOWN_SEC;
      this.dom.resTitle.textContent = `STAGE ${this.resultData.stage.code} CLEAR!`;
      this.dom.resPrompt.classList.add("cooldown");
      this._setState("result");
      this.input.consumeConfirm();
    }

    _applyItem(spec) {
      const p = this.player;
      let msg = spec.name;
      let isPower = false;
      switch (spec.id) {
        case "wide":
          if (p.wideLv < 5) { p.wideLv += 1; msg = `WIDE LV.${p.wideLv}`; isPower = true; }
          else { this.addScore(1500); msg = "WIDE MAX +1500"; }
          break;
        case "laser":
          if (p.laserLv < 5) { p.laserLv += 1; msg = `LASER LV.${p.laserLv}`; isPower = true; }
          else { this.addScore(1500); msg = "LASER MAX +1500"; }
          break;
        case "missile":
          if (p.missileLv < 3) { p.missileLv += 1; msg = `MISSILE LV.${p.missileLv}`; isPower = true; }
          else { this.addScore(1500); msg = "MSL MAX +1500"; }
          break;
        case "option":
          if (p.options < 2) { p.options += 1; msg = `OPTION x${p.options}`; isPower = true; }
          else { this.addScore(2000); msg = "OPTION MAX +2000"; }
          break;
        case "bomb":
          if (p.bombs < 5) { p.bombs += 1; msg = "BOMB +1"; isPower = true; }
          else { this.addScore(2000); msg = "BOMB MAX +2000"; }
          break;
        case "barrier":
          if (!p.barrier) { p.barrier = true; msg = "SHIELD ON!"; isPower = true; }
          else { this.addScore(2000); msg = "SHIELD +2000"; }
          break;
        case "speed":
          if (p.speedLv < 3) {
            p.speedLv += 1;
            msg = this.input.touchMode ? `RATE UP LV.${p.speedLv}` : `SPEED LV.${p.speedLv}`;
            isPower = true;
          } else {
            this.addScore(1500);
            msg = "SPEED MAX +1500";
          }
          break;
      }
      this.addScore(300);
      E.spawnPopup(this, p.x, p.y - 26, msg, spec.color);
      window.EXD_SOUND && window.EXD_SOUND.playItem(isPower);
    }

    _firePlayerWeapons(dt) {
      const p = this.player;
      p.fireCooldown -= dt;
      p.missileCooldown -= dt;

      if (p.fireCooldown <= 0) {
        const speedMult = this.input.touchMode ? (1 + p.speedLv * 0.12) : 1;
        const bSpd = 680 * speedMult;

        // Wide Shot (Lv1..Lv5)
        const wideCount = p.wideLv <= 1 ? 1 : (p.wideLv === 2 ? 3 : (p.wideLv === 3 ? 5 : (p.wideLv === 4 ? 7 : 9)));
        const arc = p.focus ? 0.22 : Math.min(0.95, 0.22 + (p.wideLv - 1) * 0.16);
        for (let i = 0; i < wideCount; i++) {
          const t = wideCount === 1 ? 0.5 : i / (wideCount - 1);
          const ang = -Math.PI / 2 - arc / 2 + arc * t;
          this.playerBullets.push({
            kind: "wide",
            x: p.x,
            y: p.y - 16,
            vx: Math.cos(ang) * bSpd,
            vy: Math.sin(ang) * bSpd,
            r: 4.5,
            dmg: 8.5 + p.wideLv * 0.9
          });
        }

        // Laser (Lv1..Lv5)
        if (p.laserLv > 0) {
          const lCount = Math.min(3, Math.ceil(p.laserLv / 2));
          for (let i = 0; i < lCount; i++) {
            const ox = lCount === 1 ? 0 : (i - (lCount - 1) / 2) * 14;
            this.playerBullets.push({
              kind: "laser",
              x: p.x + ox,
              y: p.y - 18,
              vx: 0,
              vy: -900 * speedMult,
              r: 5,
              dmg: 14 + p.laserLv * 4.5
            });
          }
        }

        // Sub-unit Options
        for (const op of p.getOptionPositions()) {
          this.playerBullets.push({
            kind: "wide",
            x: op.x,
            y: op.y - 10,
            vx: 0,
            vy: -bSpd * 1.05,
            r: 4,
            dmg: 7.5
          });
        }

        p.fireCooldown = 0.088;
        window.EXD_SOUND && window.EXD_SOUND.playShot();
      }

      // Homing Missiles (Lv1..Lv3)
      if (p.missileLv > 0 && p.missileCooldown <= 0) {
        const count = p.missileLv;
        for (let i = 0; i < count; i++) {
          const side = i % 2 === 0 ? -1 : 1;
          this.playerBullets.push({
            kind: "missile",
            x: p.x + side * (16 + i * 6),
            y: p.y,
            vx: side * 80,
            vy: -280,
            r: 6,
            dmg: 22 + p.missileLv * 6,
            homing: true,
            life: 2.5
          });
        }
        p.missileCooldown = Math.max(0.32, 0.56 - p.missileLv * 0.07);
      }
    }

    _update(dt) {
      this.time += dt;
      if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 36);
      if (this.flash > 0) this.flash = Math.max(0, this.flash - dt * 2.2);

      const inp = this.input.update();

      // Title screen attract background
      if (this.state === "title") {
        this.bg.update(dt, parseInt(this.dom.stageSelect.value || "0", 10) || 0, 0.85);
        return;
      }

      if (this.state === "paused") {
        if (inp.pauseJustPressed) this.togglePause();
        return;
      }

      if (this.state === "result") {
        this.bg.update(dt, this.stageIndex, 0.4);
        this.resultTimer += dt;
        this.resultCooldown = Math.max(0, this.resultCooldown - dt);
        const ready = this.resultCooldown <= 0;
        this.dom.resPrompt.classList.toggle("cooldown", !ready);
        this.dom.resultOverlay.classList.toggle("ready", ready);

        // Smooth count-up animation
        const prog = Math.min(1, this.resultTimer / 0.85);
        const rd = this.resultData;
        if (rd) {
          this.dom.resStageScore.textContent = String(Math.floor(rd.stageScore * prog));
          this.dom.resDestroyRate.textContent = `${Math.floor(rd.destroyRate * prog)}%`;
          this.dom.resNoMiss.textContent = `+${Math.floor(rd.noMissBonus * prog)}`;
          this.dom.resLifeBonus.textContent = `+${Math.floor(rd.lifeBonus * prog)}`;
          this.dom.resTotalScore.textContent = String(Math.floor(rd.totalScore * prog)).padStart(8, "0");
        }

        if (this.resultCooldown <= 0 && inp.confirmJustPressed) {
          this.input.consumeConfirm();
          this.startStage(this.stageIndex + 1, true);
        }
        return;
      }

      if (this.state === "ending" || this.state === "gameover") {
        this.bg.update(dt, this.stageIndex, 0.35);
        return;
      }

      if (this.state === "stageclear_anim") {
        this.bg.update(dt, this.stageIndex, 1.5);
        this.clearAnimTimer -= dt;
        this.bossBoomTimer -= dt;
        if (this.bossBoomTimer <= 0 && this.clearAnimTimer > 1.2) {
          E.spawnExplosion(
            this,
            W * 0.25 + Math.random() * W * 0.5,
            H * 0.14 + Math.random() * 140,
            16,
            Math.random() < 0.5 ? "#ffdd55" : "#ff66aa",
            4.5
          );
          this.bossBoomTimer = 0.18;
        }
        // Ship flies off top after explosions settle
        if (this.clearAnimTimer < 1.2) {
          this.player.y -= 390 * dt;
        }
        this._updateParticlesAndPopups(dt);
        if (this.clearAnimTimer <= 0) {
          this._enterResultScreen();
        }
        return;
      }

      // --- PLAYING STATE ---
      if (inp.pauseJustPressed) {
        this.togglePause();
        return;
      }

      this.bg.update(dt, this.stageIndex, 1);
      if (this.stageBannerTimer > 0) this.stageBannerTimer -= dt;

      const p = this.player;
      p.focus = inp.focus;
      if (p.invincible > 0) p.invincible -= dt;
      if (p.bombTimer > 0) p.bombTimer -= dt;

      // Movement (Keyboard/Gamepad + Touch relative drag)
      const spd = (CFG.PLAYER_BASE_SPEED + p.speedLv * CFG.PLAYER_SPEED_BONUS) * (p.focus ? CFG.PLAYER_FOCUS_MULT : 1);
      let vx = inp.dx * spd;
      let vy = inp.dy * spd;
      p.x += vx * dt + inp.touchDx;
      p.y += vy * dt + inp.touchDy;
      p.x = Math.max(18, Math.min(W - 18, p.x));
      p.y = Math.max(46, Math.min(H - 36, p.y));

      const tiltTarget = Math.max(-1, Math.min(1, inp.dx + inp.touchDx * 0.12));
      p.tilt += (tiltTarget - p.tilt) * Math.min(1, dt * 12);

      // Special: Charge Beam or Flash Bomb
      if (inp.bombJustPressed) {
        this.tryTriggerSpecial();
      }

      // Charge Beam active damage & bullet erase
      if (p.beamTimer > 0) {
        p.beamTimer -= dt;
        const bw = CFG.BEAM_WIDTH * 0.56;
        // Erase enemy bullets inside beam corridor
        this.enemyBullets = this.enemyBullets.filter((b) => {
          if (b.y < p.y && Math.abs(b.x - p.x) < bw) {
            this.addScore(10);
            return false;
          }
          return true;
        });
        // Heavy continuous damage to enemies in beam
        for (const e of this.enemies) {
          if (e.y < p.y + 10 && Math.abs(e.x - p.x) < bw + e.r) {
            this.damageEnemy(e, 460 * dt);
          }
        }
      }

      // Player shooting
      if (inp.shot) {
        this._firePlayerWeapons(dt);
      }

      // Stage Director (waves, midboss, boss)
      this.director.update(dt, this.stageIndex);

      // Update player bullets
      for (let i = this.playerBullets.length - 1; i >= 0; i--) {
        const b = this.playerBullets[i];
        if (b.homing) {
          b.life -= dt;
          let target = null;
          let bestD = 99999;
          for (const e of this.enemies) {
            const d = Math.hypot(e.x - b.x, e.y - b.y);
            if (d < bestD) { bestD = d; target = e; }
          }
          if (target) {
            const desired = Math.atan2(target.y - b.y, target.x - b.x);
            b.vx += (Math.cos(desired) * 480 - b.vx) * Math.min(1, dt * 7);
            b.vy += (Math.sin(desired) * 480 - b.vy) * Math.min(1, dt * 7);
          }
          if (b.life <= 0) {
            this.playerBullets.splice(i, 1);
            continue;
          }
        }
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        if (b.y < -30 || b.y > H + 30 || b.x < -30 || b.x > W + 30) {
          this.playerBullets.splice(i, 1);
          continue;
        }
        // Check hit against enemies
        let hit = false;
        for (const e of this.enemies) {
          if (e._dead) continue;
          if (Math.hypot(e.x - b.x, e.y - b.y) < e.r + b.r) {
            this.damageEnemy(e, b.dmg);
            this.particles.push({
              x: b.x, y: b.y,
              vx: (Math.random() - 0.5) * 90,
              vy: 40 + Math.random() * 60,
              life: 0.14, maxLife: 0.14,
              r: 2.6, color: "#bff8ff"
            });
            hit = true;
            break;
          }
        }
        if (hit) this.playerBullets.splice(i, 1);
      }

      // Update enemies
      for (let i = this.enemies.length - 1; i >= 0; i--) {
        const e = this.enemies[i];
        if (e._dead) {
          this.enemies.splice(i, 1);
          continue;
        }
        const alive = this.director.updateEnemy(e, dt);
        if (!alive) {
          this.enemies.splice(i, 1);
          continue;
        }
        // Player body collision (tiny core vs enemy radius; generous when dancing past roaming boss)
        const bodyScale = e.isBoss ? 0.56 : 0.72;
        if (!e.isBonus && Math.hypot(e.x - p.x, e.y - p.y) < e.r * bodyScale + CFG.PLAYER_HITBOX_R) {
          this.damagePlayer();
        }
      }

      // Update enemy bullets
      for (let i = this.enemyBullets.length - 1; i >= 0; i--) {
        const b = this.enemyBullets[i];
        if (!b) continue;
        b.age += dt;
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        if (b.x < -25 || b.x > W + 25 || b.y < -25 || b.y > H + 25) {
          this.enemyBullets.splice(i, 1);
          continue;
        }
        const dist = Math.hypot(b.x - p.x, b.y - p.y);
        if (dist < CFG.PLAYER_HITBOX_R + b.r * 0.62) {
          this.enemyBullets.splice(i, 1);
          this.damagePlayer();
          // CRITICAL: damagePlayer() replaces this.enemyBullets via _clearNearbyBullets();
          // break immediately so stale loop index i never reads undefined and crashes rAF!
          break;
        }
      }

      // Update items (gentle fall + magnet pull)
      for (let i = this.items.length - 1; i >= 0; i--) {
        const it = this.items[i];
        it.age += dt;
        it.vy = Math.min(132, it.vy + 180 * dt);
        const d = Math.hypot(p.x - it.x, p.y - it.y);
        if (d < CFG.PLAYER_ITEM_MAGNET_R) {
          const ang = Math.atan2(p.y - it.y, p.x - it.x);
          it.x += Math.cos(ang) * 320 * dt;
          it.y += Math.sin(ang) * 320 * dt;
        } else {
          it.x += it.vx * dt;
          it.y += it.vy * dt;
          if (it.x < 18 || it.x > W - 18) it.vx *= -1;
        }
        if (d < 26) {
          this._applyItem(it.spec);
          this.items.splice(i, 1);
          continue;
        }
        if (it.y > H + 30) this.items.splice(i, 1);
      }

      this._updateParticlesAndPopups(dt);
      this._syncHUDButtonsAndTelemetry();
    }

    _updateParticlesAndPopups(dt) {
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const pt = this.particles[i];
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.life -= dt;
        if (pt.life <= 0) this.particles.splice(i, 1);
      }
      for (let i = this.rings.length - 1; i >= 0; i--) {
        const r = this.rings[i];
        r.life -= dt;
        r.r = r.maxR * (1 - r.life / r.maxLife);
        if (r.life <= 0) this.rings.splice(i, 1);
      }
      for (let i = this.popups.length - 1; i >= 0; i--) {
        const pp = this.popups[i];
        pp.y -= 36 * dt;
        pp.life -= dt;
        if (pp.life <= 0) this.popups.splice(i, 1);
      }
    }

    _syncHUDButtonsAndTelemetry() {
      const p = this.player;
      const isBeamReady = p.charge >= CFG.CHARGE_MAX;
      if (this.dom.btnBombHud && this.dom.btnBombLabel) {
        this.dom.btnBombHud.classList.toggle("beam-ready", isBeamReady);
        this.dom.btnBombHud.classList.toggle("disabled", !isBeamReady && p.bombs <= 0);
        this.dom.btnBombLabel.textContent = isBeamReady ? "BEAM!" : `BOMB ${p.bombs}`;
      }

      const stage = CFG.STAGES[this.stageIndex];
      if (this.dom.sideHighScore) this.dom.sideHighScore.textContent = String(Math.floor(this.highScore)).padStart(8, "0");
      if (this.dom.sideScore) this.dom.sideScore.textContent = String(Math.floor(this.score)).padStart(8, "0");
      if (this.dom.sideStage) this.dom.sideStage.textContent = stage.isFinal ? "FINAL STAGE" : `STAGE ${stage.code}`;
      if (this.dom.sideStageName) this.dom.sideStageName.textContent = stage.title;
      if (this.dom.sideWeapons) {
        this.dom.sideWeapons.textContent = `W:${p.wideLv}  L:${p.laserLv}  M:${p.missileLv}  OPT:${p.options}  SPD:${p.speedLv}`;
      }
      if (this.dom.sidePadStatus) {
        this.dom.sidePadStatus.textContent = this.input.gamepadConnectedName ? "PAD: CONNECTED" : "PAD: STANDBY";
      }
      if (this.dom.sideBgmStatus) {
        const mode = window.EXD_SOUND ? window.EXD_SOUND.bgmMode : "none";
        this.dom.sideBgmStatus.textContent = mode === "ogg" ? "BGM: OGG (YuE2)" : (mode === "synth" ? "BGM: SYNTH FALLBACK" : "BGM: READY");
      }
    }

    _loop(ts) {
      // Schedule next frame first / in finally so a transient error never permanently freezes the game
      try {
        const dt = Math.min(0.05, Math.max(0.001, (ts - this.lastFrame) / 1000));
        this.lastFrame = ts;

        this._update(dt);
        this.renderer.render(this, this.bg);
      } catch (err) {
        if (!this._loggedLoopErr) {
          this._loggedLoopErr = true;
          console.error("[EXD loop error]", err);
        }
      } finally {
        requestAnimationFrame((nextTs) => this._loop(nextTs));
      }
    }
  }

  window.addEventListener("DOMContentLoaded", () => {
    window.EXD_GAME = new ExDesperationeGame();
  });
})();
