/* Domino Solitaire — Web Audio API Sound Effects Synthesizer */
(function (App) {
  'use strict';

  var ctx = null;
  var muted = false;

  function ensureContext() {
    if (muted) return null;
    if (!ctx) {
      var AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      try {
        ctx = new AudioCtx();
      } catch (e) {
        return null;
      }
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(function () {});
    }
    return ctx;
  }

  function unlock() {
    if (!ctx) {
      var AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      try {
        ctx = new AudioCtx();
      } catch (e) {
        return;
      }
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(function () {});
    }
  }

  function playTone(freqStart, freqEnd, duration, type, volume, delay) {
    var c = ensureContext();
    if (!c) return;
    var now = c.currentTime + (delay || 0);
    var osc = c.createOscillator();
    var gain = c.createGain();
    osc.type = type || 'triangle';
    osc.frequency.setValueAtTime(freqStart, now);
    if (freqEnd && freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume || 0.14, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  function playNoiseBurst(duration, freq, volume) {
    var c = ensureContext();
    if (!c) return;
    var sampleCount = Math.max(1, Math.floor(c.sampleRate * duration));
    var buffer = c.createBuffer(1, sampleCount, c.sampleRate);
    var data = buffer.getChannelData(0);
    for (var i = 0; i < sampleCount; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (sampleCount * 0.25));
    }
    var src = c.createBufferSource();
    src.buffer = buffer;

    var filter = c.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = freq || 1900;
    filter.Q.value = 3.2;

    var gain = c.createGain();
    gain.gain.value = volume || 0.18;

    src.connect(filter);
    filter.connect(gain);
    gain.connect(c.destination);
    src.start();
  }

  App.Audio = {
    unlock: unlock,
    setMuted: function (m) { muted = !!m; },
    isMuted: function () { return muted; },
    playSelect: function () {
      playTone(520, 620, 0.055, 'sine', 0.07);
    },
    playClack: function () {
      // Crisp ivory domino tile click
      playNoiseBurst(0.045, 2200, 0.2);
      playTone(880, 320, 0.05, 'triangle', 0.08);
    },
    playPop: function (comboStep) {
      var step = Math.min(12, Math.max(1, comboStep || 1));
      var base = 392 * Math.pow(1.06, step - 1);
      playTone(base, base * 1.45, 0.11, 'sine', 0.11);
      playTone(base * 2, base * 2.1, 0.08, 'triangle', 0.045, 0.02);
    },
    playScore: function () {
      playTone(587.3, 587.3, 0.12, 'triangle', 0.11, 0);
      playTone(880, 880, 0.18, 'sine', 0.12, 0.07);
      playTone(1174.7, 1174.7, 0.24, 'sine', 0.09, 0.14);
    },
    playError: function () {
      playTone(190, 140, 0.12, 'sawtooth', 0.06);
    },
    playShuffle: function () {
      for (var i = 0; i < 4; i++) {
        (function (idx) {
          setTimeout(function () {
            playNoiseBurst(0.035, 1600 + idx * 250, 0.12);
          }, idx * 45);
        })(i);
      }
    },
    playWin: function () {
      var notes = [523.25, 659.25, 783.99, 1046.5];
      for (var i = 0; i < notes.length; i++) {
        playTone(notes[i], notes[i], 0.28, 'triangle', 0.11, i * 0.095);
        playTone(notes[i] * 0.5, notes[i] * 0.5, 0.34, 'sine', 0.05, i * 0.095);
      }
    }
  };
})(window.DominoApp = window.DominoApp || {});
