/* KUKU QUEST - CSV-Driven OGG Stage Music Player + Rich 8-bit Web Audio SE & Split Volume Buses */
(function (global) {
  'use strict';

  const STORAGE_MUTE_KEY = 'kukuquest_muted';
  const STORAGE_BGM_VOL_KEY = 'kukuquest_bgm_vol_v2';
  const STORAGE_SE_VOL_KEY = 'kukuquest_se_vol';

  function clamp01(v) {
    return Math.max(0, Math.min(1, Number.isFinite(v) ? v : 0.5));
  }

  function buildDefaultCatalog() {
    const cat = {
      opening: ['00_opening_01', '00_opening_02', '00_opening_03', '00_opening_04', '00_opening_05'],
      shop:    ['00_shop_01', '00_shop_02', '00_shop_03', '00_shop_04', '00_shop_05'],
      ending:  ['00_ending_01', '00_ending_02', '00_ending_03', '00_ending_04', '00_ending_05'],
      throne:  ['11_throne_01', '11_throne_02', '11_throne_03', '11_throne_04', '11_throne_05']
    };
    for (let d = 1; d <= 10; d++) {
      const p = String(d).padStart(2, '0');
      cat[`world_${d}`] = [1, 2, 3, 4, 5].map((i) => `${p}_world_0${i}`);
      cat[`battle_${d}`] = [1, 2, 3, 4, 5].map((i) => `${p}_battle_0${i}`);
    }
    return cat;
  }

  function parseCsvRows(text) {
    const rows = [];
    let row = [];
    let field = '';
    let inQuotes = false;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (inQuotes) {
        if (ch === '"' && text[i + 1] === '"') {
          field += '"';
          i++;
        } else if (ch === '"') {
          inQuotes = false;
        } else {
          field += ch;
        }
      } else if (ch === '"') {
        inQuotes = true;
      } else if (ch === ',') {
        row.push(field);
        field = '';
      } else if (ch === '\r') {
        continue;
      } else if (ch === '\n') {
        row.push(field);
        rows.push(row);
        row = [];
        field = '';
      } else {
        field += ch;
      }
    }
    if (field.length > 0 || row.length > 0) {
      row.push(field);
      rows.push(row);
    }
    return rows;
  }

  function stageKeyFromFilename(fn) {
    if (!fn) return null;
    if (fn.startsWith('00_opening_')) return 'opening';
    if (fn.startsWith('00_shop_')) return 'shop';
    if (fn.startsWith('00_ending_')) return 'ending';
    if (fn.startsWith('11_throne_')) return 'throne';
    const m = fn.match(/^(\d{2})_(world|battle)_/);
    if (m) return `${m[2]}_${parseInt(m[1], 10)}`;
    return null;
  }

  function shuffleArray(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  class KukuAudioEngine {
    constructor() {
      this.ctx = null;
      this.bgmGain = null;
      this.seGain = null;
      this.noiseBuffer = null;
      this.muted = false;
      this.bgmVolume = 0.05; // Very gentle background level (5%) by default
      this.seVolume = 0.65;  // Clear, pleasant SE level by default
      this.unlocked = false;

      // PSG fallback state
      this.currentTrack = null;
      this.bgmTimer = null;
      this.bgmStep = 0;

      // OGG CSV playlist state
      this.catalog = buildDefaultCatalog();
      this.catalogLoaded = false;
      this.currentStageKey = null;
      this.stageQueue = [];
      this.stageQueueIndex = 0;
      this.stageAttemptCount = 0;
      this.usingOgg = false;
      this.missingStages = new Set();
      this.bgmAudio = null;
      this.inBackground = typeof document !== 'undefined' ? !!document.hidden : false;

      try {
        this.muted = localStorage.getItem(STORAGE_MUTE_KEY) === '1';
        const bv = localStorage.getItem(STORAGE_BGM_VOL_KEY);
        const sv = localStorage.getItem(STORAGE_SE_VOL_KEY);
        if (bv !== null) this.bgmVolume = clamp01(parseFloat(bv));
        if (sv !== null) this.seVolume = clamp01(parseFloat(sv));
      } catch (_) {}

      this._initAudioTag();
      this._bindLifecycleEvents();
      this.loadMusicCatalog();
    }

    _bindLifecycleEvents() {
      if (typeof document !== 'undefined') {
        document.addEventListener('visibilitychange', () => {
          if (document.hidden) this.pauseForBackground();
          else this.resumeFromBackground();
        });
        document.addEventListener('freeze', () => this.pauseForBackground());
        document.addEventListener('resume', () => {
          if (!document.hidden) this.resumeFromBackground();
        });
      }
      if (typeof global.addEventListener === 'function') {
        global.addEventListener('pagehide', () => this.pauseForBackground());
        global.addEventListener('pageshow', () => {
          if (typeof document === 'undefined' || !document.hidden) {
            this.resumeFromBackground();
          }
        });
      }
    }

    pauseForBackground() {
      this.inBackground = true;
      this._pauseTimerOnly();
      if (this.bgmAudio && !this.bgmAudio.paused) {
        this.bgmAudio.pause();
      }
      if (this.ctx && this.ctx.state === 'running') {
        this.ctx.suspend().catch(() => {});
      }
    }

    resumeFromBackground() {
      if (typeof document !== 'undefined' && document.hidden) return;
      this.inBackground = false;
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      if (this.muted || this.bgmVolume <= 0 || !this.currentStageKey) return;
      if (!this.missingStages.has(this.currentStageKey) && this.bgmAudio && this.stageQueue.length > 0) {
        if (this.bgmAudio.src) {
          this.bgmAudio.play().catch(() => {});
        } else {
          this._playCurrentQueueItem();
        }
      } else if (this.currentTrack && !this.usingOgg) {
        this._startBgmLoop();
      }
    }

    _initAudioTag() {
      if (typeof Audio === 'undefined') return;
      const el = new Audio();
      el.preload = 'auto';
      el.loop = false;
      el.volume = clamp01(this.bgmVolume * 0.75);
      el.muted = this.muted;

      el.addEventListener('playing', () => {
        this.usingOgg = true;
        this._pauseTimerOnly();
      });

      el.addEventListener('ended', () => {
        if (!this.stageQueue.length || !this.currentStageKey) return;
        this.stageQueueIndex = (this.stageQueueIndex + 1) % this.stageQueue.length;
        this.stageAttemptCount = 0;
        this._playCurrentQueueItem();
      });

      el.addEventListener('error', () => {
        this.usingOgg = false;
        this.stageAttemptCount += 1;
        if (this.stageAttemptCount < this.stageQueue.length) {
          this.stageQueueIndex = (this.stageQueueIndex + 1) % this.stageQueue.length;
          this._playCurrentQueueItem();
        } else {
          if (this.currentStageKey) this.missingStages.add(this.currentStageKey);
          if (!this.muted && this.currentTrack) {
            this._startBgmLoop();
          }
        }
      });

      this.bgmAudio = el;
    }

    loadMusicCatalog() {
      if (typeof fetch !== 'function' || location.protocol === 'file:') return;
      fetch('./assets/music/kukuquest_music.csv', { cache: 'no-store' })
        .then((res) => (res.ok ? res.text() : null))
        .then((text) => {
          if (!text) return;
          const rows = parseCsvRows(text);
          if (rows.length < 2) return;
          const header = rows[0].map((h) => h.trim());
          const fnIdx = header.indexOf('filename');
          if (fnIdx === -1) return;

          const parsedCat = {};
          for (let i = 1; i < rows.length; i++) {
            const fn = (rows[i][fnIdx] || '').trim();
            const key = stageKeyFromFilename(fn);
            if (!key) continue;
            if (!parsedCat[key]) parsedCat[key] = [];
            parsedCat[key].push(fn);
          }
          if (Object.keys(parsedCat).length > 0) {
            this.catalog = Object.assign(buildDefaultCatalog(), parsedCat);
            this.catalogLoaded = true;
          }
        })
        .catch(() => {});
    }

    _playCurrentQueueItem() {
      if (!this.bgmAudio || !this.stageQueue.length || this.muted || this.inBackground) return;
      if (this.missingStages.has(this.currentStageKey)) {
        if (this.currentTrack) this._startBgmLoop();
        return;
      }
      const fn = this.stageQueue[this.stageQueueIndex];
      const url = `./assets/music/${encodeURIComponent(fn)}.ogg`;
      this.bgmAudio.src = url;
      this.bgmAudio.play().catch(() => {
        if (!this.muted && !this.usingOgg && this.currentTrack) {
          this._startBgmLoop();
        }
      });
    }

    ensureContext() {
      if (this.ctx) return true;
      const AudioCtx = global.AudioContext || global.webkitAudioContext;
      if (!AudioCtx) return false;
      try {
        this.ctx = new AudioCtx();
        this.bgmGain = this.ctx.createGain();
        this.seGain = this.ctx.createGain();
        this._syncGains();
        this.bgmGain.connect(this.ctx.destination);
        this.seGain.connect(this.ctx.destination);
        this.noiseBuffer = this._createNoiseBuffer();
        return true;
      } catch (_) {
        return false;
      }
    }

    _syncGains() {
      if (this.bgmAudio) {
        this.bgmAudio.volume = clamp01(this.bgmVolume * 0.75);
        this.bgmAudio.muted = this.muted || this.bgmVolume <= 0;
      }
      if (this.ctx && this.bgmGain && this.seGain) {
        const t = this.ctx.currentTime;
        this.bgmGain.gain.setValueAtTime(this.muted ? 0 : this.bgmVolume * 0.55, t);
        this.seGain.gain.setValueAtTime(this.muted ? 0 : this.seVolume * 0.6, t);
      }
    }

    getBgmVolume() {
      return this.bgmVolume;
    }

    setBgmVolume(val) {
      this.bgmVolume = clamp01(val);
      try { localStorage.setItem(STORAGE_BGM_VOL_KEY, String(this.bgmVolume)); } catch (_) {}
      this._syncGains();
      return this.bgmVolume;
    }

    getSeVolume() {
      return this.seVolume;
    }

    setSeVolume(val) {
      this.seVolume = clamp01(val);
      try { localStorage.setItem(STORAGE_SE_VOL_KEY, String(this.seVolume)); } catch (_) {}
      this._syncGains();
      return this.seVolume;
    }

    unlock() {
      if (!this.ensureContext()) return;
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      if (!this.unlocked) {
        try {
          const buf = this.ctx.createBuffer(1, 1, 22050);
          const src = this.ctx.createBufferSource();
          src.buffer = buf;
          src.connect(this.ctx.destination);
          src.start(0);
          this.unlocked = true;
        } catch (_) {}
      }
      if (!this.muted && !this.inBackground && this.bgmVolume > 0 && this.currentStageKey && this.bgmAudio && this.bgmAudio.paused && !this.missingStages.has(this.currentStageKey)) {
        if (this.bgmAudio.src) {
          this.bgmAudio.play().catch(() => {});
        } else if (this.stageQueue.length > 0) {
          this._playCurrentQueueItem();
        }
      }
    }

    _createNoiseBuffer() {
      const length = this.ctx.sampleRate * 0.5;
      const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      return buffer;
    }

    isMuted() {
      return this.muted;
    }

    setMuted(muted) {
      this.muted = !!muted;
      try {
        localStorage.setItem(STORAGE_MUTE_KEY, this.muted ? '1' : '0');
      } catch (_) {}
      this._syncGains();
      if (this.bgmAudio) {
        if (this.muted) {
          this.bgmAudio.pause();
        } else if (this.currentStageKey && !this.missingStages.has(this.currentStageKey)) {
          this._playCurrentQueueItem();
        }
      }
      if (this.muted) {
        this._pauseTimerOnly();
      } else if (this.currentTrack && !this.usingOgg) {
        this._startBgmLoop();
      }
      return this.muted;
    }

    toggleMute() {
      this.unlock();
      return this.setMuted(!this.muted);
    }

    _tone(freq, startOffset, duration, type = 'square', vol = 0.22, slideTo = null, bus = 'se') {
      if (this.muted || this.inBackground || !this.ensureContext()) return;
      if (bus === 'se' && this.seVolume <= 0) return;
      if (bus === 'bgm' && this.bgmVolume <= 0) return;
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      const now = this.ctx.currentTime + startOffset;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(Math.max(30, freq), now);
      if (slideTo) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), now + duration);
      }
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(vol, now + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      osc.connect(gain);
      gain.connect(bus === 'bgm' ? this.bgmGain : this.seGain);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    }

    _noise(startOffset, duration, vol = 0.22, filterFreq = 1200) {
      if (this.muted || this.inBackground || this.seVolume <= 0 || !this.ensureContext() || !this.noiseBuffer) return;
      const now = this.ctx.currentTime + startOffset;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(filterFreq, now);
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(vol, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.seGain);
      src.start(now);
      src.stop(now + duration + 0.02);
    }

    playSE(name) {
      this.unlock();
      if (this.muted || this.seVolume <= 0) return;
      switch (name) {
        case 'blip':
          // Soft gentle text blip so reading doesn't distract
          this._tone(680, 0, 0.025, 'triangle', 0.075);
          break;
        case 'step':
          // Light quiet footstep
          this._tone(165, 0, 0.024, 'triangle', 0.08);
          break;
        case 'cursor':
          this._tone(920, 0, 0.036, 'square', 0.14);
          break;
        case 'decide':
          this._tone(659.25, 0, 0.055, 'square', 0.17);
          this._tone(987.77, 0.05, 0.11, 'square', 0.18);
          break;
        case 'cancel':
          this._tone(420, 0, 0.06, 'square', 0.14, 230);
          break;
        case 'attack':
          this._noise(0, 0.08, 0.24, 1800);
          this._tone(540, 0, 0.085, 'square', 0.22, 170);
          this._tone(820, 0.045, 0.09, 'square', 0.2, 340);
          break;
        case 'crit':
          this._noise(0, 0.12, 0.34, 2400);
          [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, idx) => {
            this._tone(f, idx * 0.038, 0.09, 'square', 0.25);
          });
          this._tone(1567.98, 0.19, 0.24, 'square', 0.25);
          break;
        case 'damage':
          this._noise(0, 0.15, 0.3, 440);
          this._tone(215, 0, 0.17, 'sawtooth', 0.22, 78);
          break;
        case 'miss':
          this._tone(340, 0, 0.08, 'triangle', 0.2, 220);
          this._tone(220, 0.09, 0.14, 'triangle', 0.2, 140);
          break;
        case 'heal':
          [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
            this._tone(f, i * 0.055, 0.14, 'triangle', 0.24);
          });
          break;
        case 'chest':
          this._tone(587.33, 0, 0.07, 'square', 0.18);
          this._tone(783.99, 0.07, 0.07, 'square', 0.19);
          this._tone(1174.66, 0.14, 0.22, 'triangle', 0.24);
          break;
        case 'spring':
          [659.25, 783.99, 987.77, 1174.66, 1318.5, 1567.98].forEach((f, i) => {
            this._tone(f, i * 0.05, 0.18, 'triangle', 0.2);
          });
          break;
        case 'shop_open':
          this._tone(783.99, 0, 0.07, 'triangle', 0.2);
          this._tone(987.77, 0.08, 0.07, 'triangle', 0.2);
          this._tone(1318.51, 0.16, 0.2, 'triangle', 0.22);
          break;
        case 'gate_open':
          this._noise(0, 0.14, 0.22, 600);
          [392, 493.88, 587.33, 783.99].forEach((f, i) => {
            this._tone(f, 0.06 + i * 0.07, 0.2, 'square', 0.2);
          });
          break;
        case 'boss_roar':
          this._noise(0, 0.28, 0.26, 360);
          this._tone(150, 0, 0.3, 'sawtooth', 0.22, 65);
          this._tone(195, 0.08, 0.26, 'square', 0.18, 92);
          break;
        case 'faint':
          [392, 349.23, 293.66, 220].forEach((f, i) => {
            this._tone(f, i * 0.11, 0.18, 'triangle', 0.2);
          });
          break;
        case 'levelup': {
          // Original KukuQuest RPG Level-Up chime (Bb major add9 bell-pop: dip -> 6th leap -> sparkle chord)
          const notes = [
            [698.46, 0.00, 0.075, 'triangle', 0.22], // F5
            [587.33, 0.08, 0.075, 'triangle', 0.22], // D5 (dip down)
            [783.99, 0.16, 0.115, 'triangle', 0.24], // G5 (major 6th lift)
            [698.46, 0.29, 0.075, 'sine',     0.20], // F5 (breath)
            [932.33, 0.38, 0.100, 'triangle', 0.23], // Bb5
            [587.33, 0.38, 0.100, 'sine',     0.12], // D5 harmony
            [1046.50, 0.50, 0.095, 'sine',    0.20], // C6 (add9 lift)
            [932.33, 0.62, 0.360, 'triangle', 0.24], // Bb5 resolve
            [698.46, 0.62, 0.340, 'sine',     0.14], // F5
            [587.33, 0.62, 0.320, 'sine',     0.11], // D5
            [1174.66, 0.68, 0.280, 'sine',    0.09]  // D6 soft bell overtone
          ];
          notes.forEach(([f, t, d, type, vol]) => this._tone(f, t, d, type, vol));
          break;
        }
        case 'warp':
          this._noise(0, 0.45, 0.26, 320);
          this._tone(120, 0, 0.42, 'sawtooth', 0.2, 660);
          this._tone(180, 0.12, 0.42, 'square', 0.18, 880);
          this._tone(110, 0.52, 0.32, 'triangle', 0.24, 55);
          break;
        case 'clear': {
          // Original heroic A-major world-clear fanfare (5th leap -> VI lift -> warm bell cadence)
          const fanfare = [
            [440.00, 0.00, 0.085, 'triangle', 0.22], // A4
            [659.25, 0.10, 0.115, 'triangle', 0.23], // E5 (heroic 5th)
            [554.37, 0.23, 0.085, 'triangle', 0.21], // C#5
            [739.99, 0.33, 0.125, 'triangle', 0.24], // F#5 (VI lift)
            [659.25, 0.47, 0.090, 'triangle', 0.22], // E5
            [493.88, 0.58, 0.090, 'triangle', 0.21], // B4
            [830.61, 0.69, 0.100, 'triangle', 0.23], // G#5
            [659.25, 0.69, 0.100, 'sine',     0.12], // E5
            [880.00, 0.81, 0.430, 'triangle', 0.24], // A5 resolve
            [659.25, 0.81, 0.400, 'sine',     0.14], // E5
            [554.37, 0.81, 0.380, 'sine',     0.12], // C#5
            [1318.51, 0.88, 0.320, 'sine',    0.08]  // E6 shimmer
          ];
          fanfare.forEach(([f, t, d, type, vol]) => this._tone(f, t, d, type, vol));
          break;
        }
        case 'victory': {
          // Original grand finale RPG anthem in Eb major (regal horn-bell dance)
          const win = [
            [466.16, 0.00, 0.110, 'triangle', 0.23], // Bb4
            [311.13, 0.00, 0.110, 'sine',     0.12], // Eb4
            [622.25, 0.13, 0.110, 'triangle', 0.23], // Eb5
            [783.99, 0.26, 0.145, 'triangle', 0.24], // G5
            [466.16, 0.26, 0.145, 'sine',     0.13], // Bb4
            [698.46, 0.44, 0.095, 'triangle', 0.22], // F5
            [587.33, 0.55, 0.095, 'triangle', 0.21], // D5
            [783.99, 0.66, 0.105, 'triangle', 0.23], // G5
            [830.61, 0.78, 0.120, 'triangle', 0.24], // Ab5 (IV lift)
            [523.25, 0.78, 0.120, 'sine',     0.12], // C5
            [783.99, 0.92, 0.095, 'triangle', 0.22], // G5
            [698.46, 1.04, 0.095, 'triangle', 0.22], // F5
            [932.33, 1.16, 0.120, 'triangle', 0.24], // Bb5
            [587.33, 1.16, 0.120, 'sine',     0.12], // D5
            [1244.51, 1.32, 0.560, 'triangle', 0.25], // Eb6 finale
            [932.33, 1.32, 0.540, 'sine',     0.15], // Bb5
            [783.99, 1.32, 0.520, 'sine',     0.13], // G5
            [622.25, 1.32, 0.500, 'triangle', 0.11]  // Eb5
          ];
          win.forEach(([f, t, d, type, vol]) => this._tone(f, t, d, type, vol));
          break;
        }
        case 'card':
          // Original crisp card-throw whoosh + F-major sparkle chime (G5 -> C6 -> A5 -> F6)
          this._noise(0, 0.055, 0.14, 3100);
          this._tone(783.99, 0.00, 0.055, 'triangle', 0.21); // G5
          this._tone(1046.50, 0.055, 0.055, 'sine',   0.21); // C6
          this._tone(880.00, 0.11, 0.055, 'triangle', 0.20); // A5
          this._tone(1396.91, 0.17, 0.22, 'sine',     0.22); // F6 sparkle
          this._tone(1046.50, 0.17, 0.18, 'triangle', 0.11); // C6
          break;
        case 'spell':
        case 'spell_heal':
          [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => {
            this._tone(f, i * 0.045, 0.16, 'triangle', 0.22);
          });
          break;
        case 'spell_time':
          [1174.66, 880, 1174.66, 1567.98].forEach((f, i) => {
            this._tone(f, i * 0.055, 0.12, 'square', 0.16);
          });
          break;
        case 'spell_flare':
          this._noise(0, 0.22, 0.32, 1500);
          [440, 587.33, 880, 1174.66].forEach((f, i) => {
            this._tone(f, i * 0.04, 0.14, 'sawtooth', 0.2);
          });
          break;
        case 'goddess':
          [523.25, 659.25, 783.99, 1046.5, 1318.5, 1046.5].forEach((f, i) => {
            this._tone(f, i * 0.11, 0.22, 'triangle', 0.23);
          });
          break;
        case 'pw_ok':
          [587.33, 739.99, 880, 1174.66].forEach((f, i) => {
            this._tone(f, i * 0.06, 0.16, 'triangle', 0.22);
          });
          break;
        case 'coin':
          // Original 3-note G-major bell cha-ching (distinct from Mario coin)
          this._tone(783.99, 0.000, 0.048, 'triangle', 0.19); // G5
          this._tone(987.77, 0.048, 0.048, 'triangle', 0.19); // B5
          this._tone(1174.66, 0.096, 0.140, 'sine',    0.21); // D6
          this._tone(1567.98, 0.096, 0.110, 'sine',    0.08); // G6 shimmer
          break;
      }
    }

    _pauseTimerOnly() {
      if (this.bgmTimer) {
        clearInterval(this.bgmTimer);
        this.bgmTimer = null;
      }
    }

    stopBGM() {
      this.currentTrack = null;
      this.currentStageKey = null;
      this.usingOgg = false;
      this._pauseTimerOnly();
      if (this.bgmAudio) {
        this.bgmAudio.pause();
      }
    }

    playBGM(stageKey, fallbackSynthTrack = null) {
      const resolvedFallback = fallbackSynthTrack || (
        stageKey === 'opening' ? 'title' :
        stageKey === 'ending' ? 'ending' :
        stageKey === 'throne' ? 'infinity' :
        stageKey.startsWith('battle_') ? 'battle' : 'map'
      );

      if (this.currentStageKey === stageKey) {
        if (this.usingOgg || this.bgmTimer) return;
      }

      this.currentStageKey = stageKey;
      this.currentTrack = resolvedFallback;
      this.bgmStep = 0;
      this.usingOgg = false;
      this._pauseTimerOnly();
      if (this.bgmAudio) this.bgmAudio.pause();

      const tracks = this.catalog[stageKey] || [];
      if (tracks.length > 0 && !this.missingStages.has(stageKey)) {
        this.stageQueue = shuffleArray(tracks);
        this.stageQueueIndex = 0;
        this.stageAttemptCount = 0;
        if (!this.muted && !this.inBackground) {
          this._playCurrentQueueItem();
        }
      } else if (!this.muted && !this.inBackground) {
        this._startBgmLoop();
      }
    }

    _startBgmLoop() {
      this._pauseTimerOnly();
      if (!this.currentTrack || this.muted || this.inBackground || this.usingOgg || this.bgmVolume <= 0) return;

      const TRACKS = {
        title: {
          tempoMs: 185,
          lead: [392, 0, 523.25, 659.25, 783.99, 0, 659.25, 523.25, 587.33, 659.25, 698.46, 0, 659.25, 587.33, 523.25, 0],
          bass: [130.81, 196, 130.81, 196, 130.81, 196, 130.81, 196, 146.83, 220, 146.83, 220, 196, 146.83, 130.81, 196]
        },
        map: {
          tempoMs: 210,
          lead: [523.25, 587.33, 659.25, 0, 783.99, 659.25, 587.33, 523.25, 440, 523.25, 587.33, 0, 659.25, 587.33, 523.25, 392],
          bass: [130.81, 0, 196, 0, 130.81, 0, 196, 0, 110, 0, 164.81, 0, 146.83, 196, 130.81, 0]
        },
        battle: {
          tempoMs: 145,
          lead: [659.25, 659.25, 0, 659.25, 0, 523.25, 659.25, 0, 783.99, 0, 0, 0, 392, 0, 0, 0, 523.25, 0, 392, 0, 329.63, 0, 440, 493.88, 466.16, 440, 392, 659.25, 783.99, 880, 698.46, 783.99],
          bass: [164.81, 164.81, 196, 164.81, 130.81, 130.81, 164.81, 130.81, 196, 196, 246.94, 196, 146.83, 146.83, 196, 146.83]
        },
        boss: {
          tempoMs: 130,
          lead: [440, 466.16, 523.25, 440, 587.33, 523.25, 493.88, 440, 659.25, 698.46, 659.25, 587.33, 523.25, 587.33, 659.25, 880],
          bass: [110, 110, 220, 110, 116.54, 116.54, 233.08, 116.54, 130.81, 130.81, 261.63, 130.81, 164.81, 164.81, 196, 164.81]
        },
        infinity: {
          tempoMs: 118,
          lead: [659.25, 0, 622.25, 659.25, 783.99, 0, 740, 659.25, 880, 0, 830.61, 880, 987.77, 880, 783.99, 659.25, 587.33, 659.25, 698.46, 659.25, 587.33, 523.25, 493.88, 440],
          bass: [110, 220, 110, 220, 103.83, 207.65, 103.83, 207.65, 98, 196, 98, 196, 92.5, 185, 82.41, 164.81]
        },
        ending: {
          tempoMs: 220,
          lead: [523.25, 659.25, 783.99, 1046.5, 987.77, 880, 783.99, 659.25, 587.33, 659.25, 783.99, 659.25, 523.25, 587.33, 523.25, 0],
          bass: [130.81, 196, 261.63, 196, 146.83, 220, 293.66, 220, 174.61, 220, 196, 246.94, 130.81, 196, 130.81, 0]
        }
      };

      const data = TRACKS[this.currentTrack] || TRACKS.battle;
      const tick = () => {
        if (this.muted || this.inBackground || !this.currentTrack || this.usingOgg || this.bgmVolume <= 0) return;
        if (!this.ctx || this.ctx.state !== 'running') return;
        const lFreq = data.lead[this.bgmStep % data.lead.length];
        const bFreq = data.bass[this.bgmStep % data.bass.length];
        if (lFreq > 0) this._tone(lFreq, 0, (data.tempoMs * 0.85) / 1000, 'square', 0.08, null, 'bgm');
        if (bFreq > 0) this._tone(bFreq, 0, (data.tempoMs * 0.9) / 1000, 'triangle', 0.1, null, 'bgm');
        this.bgmStep++;
      };

      this.bgmTimer = setInterval(tick, data.tempoMs);
    }
  }

  global.KukuAudio = new KukuAudioEngine();
})(window);
