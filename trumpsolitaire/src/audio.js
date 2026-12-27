/* src/audio.js — Web Audio API procedural sound effects (zero external assets) */
(function () {
  'use strict';
  const S = (window.Solitaire = window.Solitaire || {});

  let ctx = null;
  let muted = false;

  function ensureContext() {
    if (muted) return null;
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      try {
        ctx = new AudioCtx();
      } catch (e) {
        return null;
      }
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function unlock() {
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      try {
        ctx = new AudioCtx();
      } catch (e) {
        return;
      }
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
  }

  function playNoiseBurst(duration, gainVal, filterFreq) {
    const c = ensureContext();
    if (!c) return;
    const sampleRate = c.sampleRate;
    const len = Math.max(1, Math.floor(sampleRate * duration));
    const buffer = c.createBuffer(1, len, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    }
    const src = c.createBufferSource();
    src.buffer = buffer;
    const filter = c.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;
    filter.Q.value = 1.4;
    const gain = c.createGain();
    const now = c.currentTime;
    gain.gain.setValueAtTime(gainVal, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(c.destination);
    src.start(now);
    src.stop(now + duration);
  }

  function playTone(freq, duration, type, gainVal, slideTo, delay) {
    const c = ensureContext();
    if (!c) return;
    const osc = c.createOscillator();
    const gain = c.createGain();
    const start = c.currentTime + (delay || 0);
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, start);
    if (slideTo) {
      osc.frequency.exponentialRampToValueAtTime(slideTo, start + duration);
    }
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(gainVal || 0.12, start + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(start);
    osc.stop(start + duration + 0.02);
  }

  const audio = {
    unlock,
    isMuted() { return muted; },
    setMuted(val) { muted = !!val; },
    playFlip() {
      playNoiseBurst(0.055, 0.09, 2200);
      playTone(460, 0.055, 'triangle', 0.04, 620);
    },
    playPlace() {
      playNoiseBurst(0.045, 0.075, 1100);
      playTone(230, 0.06, 'sine', 0.08, 150);
    },
    playFoundation() {
      playTone(523.25, 0.11, 'triangle', 0.09, 659.25, 0);
      playTone(783.99, 0.14, 'sine', 0.08, null, 0.05);
    },
    playClear() {
      playTone(587.33, 0.1, 'triangle', 0.09, null, 0);
      playTone(880, 0.16, 'sine', 0.09, null, 0.06);
    },
    playError() {
      playTone(185, 0.12, 'sawtooth', 0.045, 140, 0);
    },
    playWin() {
      const notes = [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5];
      const delays = [0, 0.1, 0.2, 0.32, 0.48, 0.6];
      const durs = [0.16, 0.16, 0.18, 0.24, 0.14, 0.45];
      for (let i = 0; i < notes.length; i++) {
        playTone(notes[i], durs[i], i === notes.length - 1 ? 'triangle' : 'sine', 0.11, null, delays[i]);
      }
    }
  };

  S.audio = audio;
})();
