// sound.js - Web Audio API synthesized SE/jingles + .ogg BGM loader with automatic synth fallback
(function () {
  "use strict";

  const CFG = window.EXD_CONFIG;

  class SoundManager {
    constructor() {
      this.ctx = null;
      this.masterGain = null;
      this.seGain = null;
      this.bgmGain = null;
      this.muted = false;
      this.unlocked = false;

      this.currentBgmKey = null;
      this.currentAudioEl = null;
      this.bgmMode = "none"; // "ogg" | "synth" | "none"
      this.synthTimer = null;
      this.synthStep = 0;
      this.noiseBuffer = null;
      this._bgSuspended = false;

      this._lastShotTime = 0;
      this._lastHitEnemyTime = 0;
      this._oggSupport = null; // null | true | false
      this._candidateCache = {}; // key -> working url or false

      try {
        this.muted = localStorage.getItem("exd_muted") === "1";
      } catch (_) {}
    }

    _ensureCtx() {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        this.ctx = new AC();
        this.masterGain = this.ctx.createGain();
        this.seGain = this.ctx.createGain();
        this.bgmGain = this.ctx.createGain();
        this.masterGain.gain.value = this.muted ? 0 : 1;
        this.seGain.gain.value = 0.55;
        this.bgmGain.gain.value = 0.36;
        this.seGain.connect(this.masterGain);
        this.bgmGain.connect(this.masterGain);
        this.masterGain.connect(this.ctx.destination);

        // Pre-build 1s white noise buffer for explosions
        const sampleRate = this.ctx.sampleRate;
        this.noiseBuffer = this.ctx.createBuffer(1, sampleRate, sampleRate);
        const data = this.noiseBuffer.getChannelData(0);
        for (let i = 0; i < sampleRate; i++) {
          data[i] = Math.random() * 2 - 1;
        }
      }
      return this.ctx;
    }

    unlock() {
      const ctx = this._ensureCtx();
      if (!ctx) return;
      if (ctx.state === "suspended") {
        ctx.resume().catch(() => {});
      }
      if (!this.unlocked) {
        this.unlocked = true;
        // Play silent tick to wake iOS Safari audio hardware
        try {
          const buf = ctx.createBuffer(1, 1, 22050);
          const src = ctx.createBufferSource();
          src.buffer = buf;
          src.connect(ctx.destination);
          src.start(0);
        } catch (_) {}
        if (this.currentBgmKey && this.bgmMode === "none") {
          this.playBgm(this.currentBgmKey, true);
        }
      }
    }

    setMuted(muted) {
      this.muted = Boolean(muted);
      try {
        localStorage.setItem("exd_muted", this.muted ? "1" : "0");
      } catch (_) {}
      if (this.masterGain && this.ctx) {
        this.masterGain.gain.setTargetAtTime(this.muted ? 0 : 1, this.ctx.currentTime, 0.02);
      }
      if (this.currentAudioEl) {
        this.currentAudioEl.muted = this.muted;
      }
    }

    toggleMute() {
      this.setMuted(!this.muted);
      return this.muted;
    }

    _canPlayOgg() {
      if (this._oggSupport !== null) return this._oggSupport;
      const a = document.createElement("audio");
      const can = a.canPlayType && (
        a.canPlayType('audio/ogg; codecs="vorbis"') !== "" ||
        a.canPlayType('audio/ogg; codecs="opus"') !== ""
      );
      this._oggSupport = Boolean(can);
      return this._oggSupport;
    }

    _versionedUrl(path) {
      const v = window.EXD_BUILD || Date.now();
      return `${path}?v=${encodeURIComponent(v)}`;
    }

    async _resolveBgmUrl(key) {
      if (key in this._candidateCache) return this._candidateCache[key];
      const candidates = CFG.BGM_CANDIDATES[key] || [];
      if (!this._canPlayOgg()) {
        this._candidateCache[key] = false;
        return false;
      }
      for (const rel of candidates) {
        const url = this._versionedUrl(rel);
        try {
          const resp = await fetch(url, { method: "HEAD", cache: "no-store" });
          if (resp.ok) {
            this._candidateCache[key] = url;
            return url;
          }
        } catch (_) {
          // If HEAD fails on some local servers, try directly via Audio element
        }
      }
      this._candidateCache[key] = false;
      return false;
    }

    stopBgm() {
      if (this.currentAudioEl) {
        try {
          this.currentAudioEl.pause();
          this.currentAudioEl.currentTime = 0;
          this.currentAudioEl.src = "";
        } catch (_) {}
        this.currentAudioEl = null;
      }
      if (this.synthTimer) {
        clearInterval(this.synthTimer);
        this.synthTimer = null;
      }
      this.bgmMode = "none";
    }

    pauseBgm() {
      if (this.currentAudioEl) {
        try { this.currentAudioEl.pause(); } catch (_) {}
      }
      if (this.synthTimer) {
        clearInterval(this.synthTimer);
        this.synthTimer = null;
      }
    }

    resumeBgm() {
      if (this._bgSuspended) return;
      if (this.ctx && this.ctx.state === "suspended") {
        this.ctx.resume().catch(() => {});
      }
      if (this.currentAudioEl && this.bgmMode === "ogg") {
        this.currentAudioEl.play().catch(() => {});
      } else if (this.bgmMode === "synth" && this.currentBgmKey) {
        this._startSynthBgm(this.currentBgmKey);
      }
    }

    suspendForBackground() {
      this._bgSuspended = true;
      this.pauseBgm();
      if (this.ctx && this.ctx.state === "running") {
        this.ctx.suspend().catch(() => {});
      }
    }

    resumeFromBackground(shouldResumeBgm = true) {
      if (!this._bgSuspended) return;
      this._bgSuspended = false;
      if (this.unlocked && this.ctx && this.ctx.state === "suspended") {
        this.ctx.resume().catch(() => {});
      }
      if (shouldResumeBgm && this.unlocked && this.currentBgmKey) {
        if (this.bgmMode !== "none") {
          this.resumeBgm();
        } else {
          this.playBgm(this.currentBgmKey, true);
        }
      }
    }

    async playBgm(key, force = false) {
      if (!force && this.currentBgmKey === key && this.bgmMode !== "none") return;
      this.currentBgmKey = key;
      this.stopBgm();

      if (!this.unlocked || this._bgSuspended || document.hidden) return;

      const token = key + ":" + Date.now();
      this._activeBgmToken = token;

      const url = await this._resolveBgmUrl(key);
      if (this._activeBgmToken !== token || this._bgSuspended || document.hidden) return; // superseded or backgrounded

      if (url) {
        const audio = new Audio();
        audio.src = url;
        audio.loop = true;
        audio.volume = 0.52;
        audio.muted = this.muted;
        audio.preload = "auto";
        this.currentAudioEl = audio;
        this.bgmMode = "ogg";

        try {
          await audio.play();
          if (this._bgSuspended || document.hidden) {
            audio.pause();
          }
          return;
        } catch (_) {
          // Fallback to synth BGM if decoding/playback fails (e.g., iOS Safari Vorbis issue)
          if (this._activeBgmToken !== token) return;
          this.stopBgm();
        }
      }

      if (this._activeBgmToken !== token) return;
      this.bgmMode = "synth";
      this._startSynthBgm(key);
    }

    // Retro FM/Chiptune fallback BGM when .ogg is missing or unsupported (e.g., iOS Safari)
    _startSynthBgm(key) {
      if (this.synthTimer) {
        clearInterval(this.synthTimer);
        this.synthTimer = null;
      }
      const ctx = this._ensureCtx();
      if (!ctx) return;

      const presets = {
        opening:   { tempo: 145, root: 57, scale: [0, 3, 5, 7, 10, 12], pattern: [0, 2, 4, 3, 5, 4, 2, 1] },
        result:    { tempo: 162, root: 60, scale: [0, 2, 4, 7, 9, 12],  pattern: [0, 2, 3, 4, 5, 4, 3, 2] },
        ending:    { tempo: 112, root: 62, scale: [0, 2, 4, 7, 9, 12],  pattern: [0, 1, 2, 4, 3, 2, 1, 0] },
        gameover:  { tempo: 96,  root: 52, scale: [0, 2, 3, 5, 7, 8],   pattern: [4, 3, 2, 0, -1, 2, 1, 0] },
        stage1:    { tempo: 152, root: 55, scale: [0, 2, 4, 7, 9, 12],  pattern: [0, 2, 4, 5, 4, 2, 3, 1] },
        stage2:    { tempo: 148, root: 50, scale: [0, 3, 5, 7, 10, 12], pattern: [0, 0, 3, 2, 4, 3, 2, 1] },
        stage3:    { tempo: 168, root: 59, scale: [0, 2, 3, 7, 10, 12], pattern: [0, 3, 5, 4, 3, 2, 4, 1] },
        stage4:    { tempo: 142, root: 64, scale: [0, 2, 3, 7, 9, 12],  pattern: [5, 3, 2, 0, 4, 2, 3, 1] },
        stage5:    { tempo: 158, root: 48, scale: [0, 1, 3, 5, 7, 10],  pattern: [0, 0, 2, 4, 3, 2, 1, 0] },
        stage6:    { tempo: 150, root: 57, scale: [0, 2, 5, 7, 9, 12],  pattern: [0, 2, 3, 5, 4, 3, 2, 4] },
        stage7:    { tempo: 138, root: 54, scale: [0, 3, 5, 6, 10, 12], pattern: [0, 4, 2, 5, 3, 1, 2, 0] },
        stage8:    { tempo: 174, root: 52, scale: [0, 1, 3, 7, 8, 12],  pattern: [0, 5, 3, 4, 2, 5, 1, 3] },
        boss:      { tempo: 166, root: 45, scale: [0, 1, 3, 6, 7, 10],  pattern: [0, 0, 4, 3, 5, 4, 2, 1] },
        finalboss: { tempo: 182, root: 47, scale: [0, 1, 4, 6, 7, 11],  pattern: [0, 5, 2, 4, 1, 5, 3, 2] }
      };
      const p = presets[key] || presets.stage1;
      const stepMs = (60 / p.tempo / 2) * 1000;
      const midiToHz = (m) => 440 * Math.pow(2, (m - 69) / 12);

      this.synthStep = 0;
      this.synthTimer = setInterval(() => {
        if (!this.ctx || this.ctx.state !== "running" || this.muted) return;
        const now = this.ctx.currentTime;
        const s = this.synthStep++;
        const idx = p.pattern[s % p.pattern.length];
        if (idx >= 0) {
          const note = p.root + 12 + p.scale[idx % p.scale.length] + ((s % 16 >= 8) ? 2 : 0);
          const osc = this.ctx.createOscillator();
          const g = this.ctx.createGain();
          osc.type = (s % 4 === 0) ? "square" : "triangle";
          osc.frequency.setValueAtTime(midiToHz(note), now);
          g.gain.setValueAtTime(0.11, now);
          g.gain.exponentialRampToValueAtTime(0.001, now + stepMs / 1000 * 0.9);
          osc.connect(g);
          g.connect(this.bgmGain);
          osc.start(now);
          osc.stop(now + stepMs / 1000);
        }
        // Bass pulse
        if (s % 2 === 0) {
          const bassNote = p.root - 12 + ((s % 16 >= 8) ? 5 : 0);
          const bOsc = this.ctx.createOscillator();
          const bg = this.ctx.createGain();
          bOsc.type = "sawtooth";
          bOsc.frequency.setValueAtTime(midiToHz(bassNote), now);
          bg.gain.setValueAtTime(0.14, now);
          bg.gain.exponentialRampToValueAtTime(0.001, now + stepMs / 1000 * 1.4);
          bOsc.connect(bg);
          bg.connect(this.bgmGain);
          bOsc.start(now);
          bOsc.stop(now + stepMs / 1000 * 1.5);
        }
      }, stepMs);
    }

    // ---- Web Audio API SE / Jingles ----
    _tone(type, freqStart, freqEnd, dur, vol = 0.25, delay = 0) {
      if (this.muted) return;
      const ctx = this._ensureCtx();
      if (!ctx || ctx.state !== "running") return;
      const now = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freqStart, now);
      if (freqEnd !== freqStart) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + dur);
      }
      g.gain.setValueAtTime(vol, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + dur);
      osc.connect(g);
      g.connect(this.seGain);
      osc.start(now);
      osc.stop(now + dur + 0.01);
    }

    _noise(dur, vol = 0.3, filterFreq = 900, delay = 0) {
      if (this.muted) return;
      const ctx = this._ensureCtx();
      if (!ctx || ctx.state !== "running" || !this.noiseBuffer) return;
      const now = ctx.currentTime + delay;
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.setValueAtTime(filterFreq, now);
      filter.frequency.exponentialRampToValueAtTime(120, now + dur);
      const g = ctx.createGain();
      g.gain.setValueAtTime(vol, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + dur);
      src.connect(filter);
      filter.connect(g);
      g.connect(this.seGain);
      src.start(now);
      src.stop(now + dur + 0.02);
    }

    playShot() {
      const now = performance.now();
      if (now - this._lastShotTime < 68) return;
      this._lastShotTime = now;
      this._tone("square", 980, 320, 0.055, 0.08);
    }

    playEnemyHit() {
      const now = performance.now();
      if (now - this._lastHitEnemyTime < 55) return;
      this._lastHitEnemyTime = now;
      this._tone("triangle", 260, 140, 0.04, 0.09);
    }

    playCharge(full = false) {
      if (full) {
        this._tone("square", 523.25, 1046.5, 0.14, 0.18, 0);
        this._tone("square", 783.99, 1567.98, 0.22, 0.20, 0.08);
      } else {
        this._tone("sine", 420, 620, 0.08, 0.08);
      }
    }

    playBeam() {
      this._tone("sawtooth", 190, 960, 0.35, 0.32, 0);
      this._tone("square", 880, 220, 1.1, 0.22, 0.05);
      this._noise(1.0, 0.28, 2200, 0.02);
    }

    playBomb() {
      this._noise(0.85, 0.45, 1600, 0);
      this._tone("sawtooth", 300, 48, 0.65, 0.36, 0);
      this._tone("triangle", 600, 90, 0.5, 0.22, 0.06);
    }

    playExplosion(size = "small") {
      if (size === "boss") {
        this._noise(1.3, 0.55, 1400, 0);
        this._tone("sawtooth", 220, 36, 0.9, 0.4, 0);
        this._noise(0.8, 0.35, 900, 0.25);
        this._tone("triangle", 150, 32, 0.7, 0.35, 0.32);
      } else if (size === "mid") {
        this._noise(0.36, 0.34, 1100, 0);
        this._tone("square", 180, 55, 0.26, 0.22, 0);
      } else {
        this._noise(0.16, 0.22, 950, 0);
        this._tone("square", 240, 75, 0.11, 0.14, 0);
      }
    }

    playHit(isBarrier = false) {
      if (isBarrier) {
        this._tone("sine", 920, 260, 0.25, 0.3);
        this._tone("triangle", 1400, 440, 0.22, 0.24, 0.04);
      } else {
        this._noise(0.42, 0.45, 1200, 0);
        this._tone("sawtooth", 320, 55, 0.38, 0.36, 0);
      }
    }

    playItem(isPower = false) {
      if (isPower) {
        this._tone("square", 523.25, 523.25, 0.07, 0.18, 0);
        this._tone("square", 659.25, 659.25, 0.07, 0.18, 0.06);
        this._tone("square", 1046.5, 1046.5, 0.16, 0.22, 0.12);
      } else {
        this._tone("square", 659.25, 987.77, 0.12, 0.18, 0);
      }
    }

    playPause() {
      this._tone("square", 880, 880, 0.07, 0.18, 0);
      this._tone("square", 1174.66, 1174.66, 0.09, 0.18, 0.09);
    }

    playBossWarning() {
      for (let i = 0; i < 3; i++) {
        this._tone("sawtooth", 220, 380, 0.24, 0.22, i * 0.34);
      }
    }

    playPhaseBreak() {
      this._noise(0.55, 0.38, 1800, 0);
      this._tone("triangle", 680, 120, 0.45, 0.28, 0);
    }

    playEnemyLaser() {
      this._tone("sawtooth", 640, 260, 0.26, 0.18, 0);
    }

    // 1.3s fanfare before transitioning to 00_result_01.ogg
    playStageClear(onDone) {
      const notes = [
        [523.25, 0.00, 0.12],
        [659.25, 0.11, 0.12],
        [783.99, 0.22, 0.12],
        [1046.5, 0.34, 0.28],
        [783.99, 0.56, 0.12],
        [1046.5, 0.68, 0.55]
      ];
      for (const [f, d, len] of notes) {
        this._tone("square", f, f, len, 0.22, d);
        this._tone("triangle", f * 0.5, f * 0.5, len, 0.18, d);
      }
      if (onDone) {
        setTimeout(onDone, 1300);
      }
    }
  }

  window.EXD_SOUND = new SoundManager();
})();
