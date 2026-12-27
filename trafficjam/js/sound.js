(function () {
  'use strict';

  window.TrafficJam = window.TrafficJam || {};

  const Config = window.TrafficJam.Config;

  let ctx = null;
  let muted = false;

  try {
    muted = window.localStorage.getItem(Config.STORAGE_KEYS.muted) === '1';
  } catch (_err) {
    muted = false;
  }

  function ensureContext() {
    if (muted) return null;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      if (!ctx) {
        ctx = new AudioCtx();
      }
      if (ctx.state === 'suspended') {
        const res = ctx.resume();
        if (res && typeof res.catch === 'function') {
          res.catch(() => {});
        }
      }
      return ctx;
    } catch (_err) {
      return null;
    }
  }

  function unlock() {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      if (!ctx) {
        ctx = new AudioCtx();
      }
      if (ctx.state === 'suspended') {
        const res = ctx.resume();
        if (res && typeof res.catch === 'function') {
          res.catch(() => {});
        }
      }
    } catch (_err) {
      // Ignore
    }
  }

  function playTone(opts) {
    if (muted) return;
    const c = ensureContext();
    if (!c) return;
    try {
      const now = c.currentTime + (opts.delay || 0);
      const osc = c.createOscillator();
      const gain = c.createGain();
      osc.type = opts.type || 'sine';
      osc.frequency.setValueAtTime(opts.freq || 440, now);
      if (opts.endFreq) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, opts.endFreq), now + (opts.duration || 0.15));
      }
      const vol = opts.volume != null ? opts.volume : 0.1;
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(vol, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + (opts.duration || 0.15));
      osc.connect(gain);
      gain.connect(c.destination);
      osc.start(now);
      osc.stop(now + (opts.duration || 0.15) + 0.02);
    } catch (_err) {
      // Ignore audio errors
    }
  }

  const Sound = {
    isMuted() {
      return muted;
    },

    setMuted(next) {
      muted = Boolean(next);
      try {
        window.localStorage.setItem(Config.STORAGE_KEYS.muted, muted ? '1' : '0');
      } catch (_err) {
        // Ignore
      }
      if (!muted) {
        unlock();
        Sound.click();
      }
    },

    toggleMute() {
      Sound.setMuted(!muted);
      return muted;
    },

    unlock,

    click() {
      playTone({ type: 'triangle', freq: 520, endFreq: 420, duration: 0.06, volume: 0.06 });
    },

    dispatch() {
      playTone({ type: 'triangle', freq: 240, endFreq: 520, duration: 0.14, volume: 0.08 });
      playTone({ type: 'sine', freq: 380, endFreq: 680, duration: 0.12, delay: 0.06, volume: 0.05 });
    },

    blocked() {
      playTone({ type: 'sawtooth', freq: 185, endFreq: 140, duration: 0.11, volume: 0.07 });
      playTone({ type: 'square', freq: 140, endFreq: 110, duration: 0.13, delay: 0.09, volume: 0.05 });
    },

    board() {
      playTone({ type: 'sine', freq: 587, duration: 0.09, volume: 0.07 });
      playTone({ type: 'sine', freq: 784, duration: 0.11, delay: 0.055, volume: 0.07 });
    },

    boardStep(stepIndex) {
      const freqs = [523.25, 659.25, 783.99, 1046.5];
      const f = freqs[Math.max(0, Math.min(3, Number(stepIndex) || 0))];
      playTone({ type: 'sine', freq: f, endFreq: f * 1.12, duration: 0.085, volume: 0.065 });
    },

    depart() {
      playTone({ type: 'triangle', freq: 523, endFreq: 659, duration: 0.1, volume: 0.08 });
      playTone({ type: 'triangle', freq: 659, endFreq: 784, duration: 0.1, delay: 0.06, volume: 0.08 });
      playTone({ type: 'sine', freq: 1047, duration: 0.18, delay: 0.12, volume: 0.07 });
    },

    win() {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((f, i) => {
        playTone({ type: 'triangle', freq: f, duration: i === 3 ? 0.38 : 0.15, delay: i * 0.09, volume: 0.1 });
      });
    },

    lose() {
      const notes = [392.0, 349.23, 311.13, 261.63];
      notes.forEach((f, i) => {
        playTone({ type: 'sawtooth', freq: f, endFreq: f * 0.94, duration: i === 3 ? 0.35 : 0.16, delay: i * 0.11, volume: 0.06 });
      });
    },

    reveal() {
      playTone({ type: 'sine', freq: 660, duration: 0.075, volume: 0.06 });
      playTone({ type: 'sine', freq: 990, duration: 0.11, delay: 0.065, volume: 0.065 });
    },

    iceBreak() {
      playTone({ type: 'triangle', freq: 1200, duration: 0.07, volume: 0.065 });
      playTone({ type: 'triangle', freq: 1600, duration: 0.08, delay: 0.045, volume: 0.055 });
      playTone({ type: 'triangle', freq: 880, duration: 0.12, delay: 0.085, volume: 0.06 });
    },

    unlockKey() {
      playTone({ type: 'triangle', freq: 440, duration: 0.07, volume: 0.07 });
      playTone({ type: 'sine', freq: 880, duration: 0.09, delay: 0.06, volume: 0.07 });
      playTone({ type: 'sine', freq: 1175, duration: 0.15, delay: 0.12, volume: 0.075 });
    },

    tunnelSpawn() {
      playTone({ type: 'triangle', freq: 160, endFreq: 290, duration: 0.14, volume: 0.065 });
    },

    bayUnlock() {
      const notes = [523.25, 659.25, 1046.5];
      notes.forEach((f, i) => {
        playTone({ type: 'triangle', freq: f, duration: i === 2 ? 0.24 : 0.1, delay: i * 0.08, volume: 0.085 });
      });
    },

    bombWarn() {
      playTone({ type: 'square', freq: 880, duration: 0.06, volume: 0.04 });
      playTone({ type: 'square', freq: 880, duration: 0.06, delay: 0.1, volume: 0.04 });
    },

    bombExplode() {
      playTone({ type: 'sawtooth', freq: 180, endFreq: 42, duration: 0.42, volume: 0.11 });
      playTone({ type: 'square', freq: 125, endFreq: 38, duration: 0.36, delay: 0.03, volume: 0.06 });
    },

    startGame() {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((f, i) => {
        playTone({
          type: i === 3 ? 'sine' : 'triangle',
          freq: f,
          duration: i === 3 ? 0.24 : 0.09,
          delay: i * 0.065,
          volume: 0.085
        });
      });
    }
  };

  window.TrafficJam.Sound = Sound;
})();
