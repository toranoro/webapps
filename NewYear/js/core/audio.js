/* New Year Game Pack - Web Audio API Synthesizer (Zero External Files) */
'use strict';

window.NYGP = window.NYGP || {};

NYGP.Audio = (function () {
  let ctx = null;

  function ensureContext() {
    if (NYGP.Store && NYGP.Store.getState().muted) return null;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    if (!ctx) {
      try {
        ctx = new AudioCtx();
      } catch (_err) {
        return null;
      }
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function unlock() {
    ensureContext();
  }

  function playTone(freq, duration, options) {
    const ac = ensureContext();
    if (!ac) return;
    const opts = options || {};
    const now = ac.currentTime + (opts.delay || 0);
    const osc = ac.createOscillator();
    const gain = ac.createGain();

    osc.type = opts.type || 'sine';
    osc.frequency.setValueAtTime(freq, now);
    if (opts.endFreq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, opts.endFreq), now + duration);
    }

    const peak = opts.volume !== undefined ? opts.volume : 0.14;
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(peak, now + (opts.attack || 0.01));
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  function playNoiseBurst(duration, delay, filterFreq, volume) {
    const ac = ensureContext();
    if (!ac) return;
    const now = ac.currentTime + (delay || 0);
    const sampleCount = Math.max(1, Math.floor(ac.sampleRate * duration));
    const buffer = ac.createBuffer(1, sampleCount, ac.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < sampleCount; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / sampleCount);
    }
    const src = ac.createBufferSource();
    src.buffer = buffer;

    const filter = ac.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(filterFreq || 1400, now);
    filter.Q.setValueAtTime(1.8, now);

    const gain = ac.createGain();
    gain.gain.setValueAtTime(volume || 0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ac.destination);
    src.start(now);
  }

  return {
    unlock,

    tap() {
      playTone(680, 0.06, { type: 'triangle', endFreq: 420, volume: 0.09 });
    },

    coin() {
      playTone(987.77, 0.12, { type: 'sine', volume: 0.12 }); // B5
      playTone(1318.51, 0.24, { type: 'sine', delay: 0.08, volume: 0.13 }); // E6
    },

    shakeRattle() {
      // Simulate wooden omikuji box sticks rattling
      const hits = [0.0, 0.09, 0.18, 0.27, 0.36, 0.45, 0.56, 0.67, 0.78];
      hits.forEach((t, idx) => {
        const pitch = 950 + (idx % 3) * 260 + Math.random() * 140;
        playNoiseBurst(0.055, t, pitch, 0.11);
        playTone(420 + Math.random() * 180, 0.04, { type: 'square', delay: t, volume: 0.025 });
      });
    },

    reveal(rankId) {
      if (rankId === 'daikichi') {
        // Festive pentatonic Yo-scale celebration (D - E - G - A - B - D)
        const notes = [587.33, 659.25, 783.99, 880.0, 987.77, 1174.66];
        notes.forEach((f, i) => {
          playTone(f, 0.45, { type: 'triangle', delay: i * 0.075, volume: 0.14 });
        });
        playTone(1174.66, 0.75, { type: 'sine', delay: 0.45, volume: 0.12 });
      } else if (rankId === 'chukichi' || rankId === 'shokichi') {
        [523.25, 659.25, 783.99].forEach((f, i) => {
          playTone(f, 0.35, { type: 'triangle', delay: i * 0.09, volume: 0.12 });
        });
      } else if (rankId === 'kichi' || rankId === 'suekichi') {
        playTone(523.25, 0.28, { type: 'sine', volume: 0.11 });
        playTone(659.25, 0.35, { type: 'sine', delay: 0.11, volume: 0.11 });
      } else if (rankId === 'kyo') {
        playTone(392.0, 0.32, { type: 'triangle', volume: 0.11 });
        playTone(329.63, 0.48, { type: 'triangle', delay: 0.15, volume: 0.11 });
      } else if (rankId === 'daikyo') {
        // Dramatic shrine drum + descending chime
        playTone(110, 0.45, { type: 'sine', endFreq: 55, volume: 0.2 });
        playTone(349.23, 0.25, { type: 'sawtooth', delay: 0.12, volume: 0.04 });
        playTone(261.63, 0.55, { type: 'triangle', delay: 0.28, volume: 0.1 });
      }
    },

    bell() {
      // Calming Suzu / temple bell for tying omikuji
      playTone(880, 0.9, { type: 'sine', volume: 0.11 });
      playTone(1760, 0.55, { type: 'sine', volume: 0.05 });
      playTone(2637, 0.35, { type: 'sine', volume: 0.03 });
    },

    skinUnlock() {
      const notes = [659.25, 783.99, 1046.5, 1318.51];
      notes.forEach((f, i) => {
        playTone(f, 0.4, { type: 'sine', delay: i * 0.07, volume: 0.12 });
      });
    },

    error() {
      playTone(220, 0.14, { type: 'square', endFreq: 165, volume: 0.06 });
    }
  };
})();
