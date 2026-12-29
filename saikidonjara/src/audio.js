(function (global) {
  'use strict';

  var NS = (global.SaikiDonjara = global.SaikiDonjara || {});
  var MUTE_KEY = 'saiki_donjara_muted';

  var ctx = null;
  var muted = false;

  try {
    muted = localStorage.getItem(MUTE_KEY) === '1';
  } catch (e) {
    muted = false;
  }

  function ensureContext() {
    if (muted) return null;
    if (!ctx) {
      var AudioCtx = global.AudioContext || global.webkitAudioContext;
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
    if (muted) return;
    var c = ensureContext();
    if (c && c.state === 'suspended') {
      c.resume().catch(function () {});
    }
  }

  function playTone(freq, duration, type, volume, delay, slideTo) {
    var c = ensureContext();
    if (!c) return;
    var now = c.currentTime + (delay || 0);
    var osc = c.createOscillator();
    var gain = c.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) {
      osc.frequency.exponentialRampToValueAtTime(slideTo, now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume || 0.12, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  function playNoiseClick(duration, freq, volume) {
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
    filter.frequency.value = freq;
    filter.Q.value = 1.6;

    var gain = c.createGain();
    gain.gain.value = volume || 0.22;

    src.connect(filter);
    filter.connect(gain);
    gain.connect(c.destination);
    src.start();
  }

  function playDraw() {
    // 牌を取る「パチッ」
    playNoiseClick(0.055, 2200, 0.22);
    playTone(980, 0.045, 'triangle', 0.06, 0, 620);
  }

  function playDiscard() {
    // 牌を捨てる「コツッ」
    playNoiseClick(0.07, 1300, 0.26);
    playTone(420, 0.06, 'triangle', 0.11, 0, 190);
  }

  function playSelect() {
    playTone(660, 0.04, 'sine', 0.06, 0, 760);
  }

  function playPon() {
    playTone(523.25, 0.11, 'triangle', 0.14, 0, 659.25);
    playTone(783.99, 0.18, 'triangle', 0.15, 0.08);
  }

  function playRiichi() {
    var notes = [440, 554.37, 659.25, 880];
    notes.forEach(function (n, idx) {
      playTone(n, 0.18, 'triangle', 0.14, idx * 0.075);
    });
  }

  function playWin() {
    // いいじゃん ファンファーレ
    var seq = [
      { f: 523.25, d: 0.14, t: 0.00 },
      { f: 659.25, d: 0.14, t: 0.11 },
      { f: 783.99, d: 0.14, t: 0.22 },
      { f: 1046.50, d: 0.36, t: 0.34 },
      { f: 783.99, d: 0.12, t: 0.62 },
      { f: 1046.50, d: 0.55, t: 0.74 }
    ];
    seq.forEach(function (n) {
      playTone(n.f, n.d, 'triangle', 0.16, n.t);
    });
  }

  function playDrawGame() {
    playTone(392, 0.22, 'sine', 0.11, 0);
    playTone(329.63, 0.26, 'sine', 0.11, 0.18);
    playTone(261.63, 0.42, 'sine', 0.10, 0.38);
  }

  function playTick() {
    playTone(1240, 0.025, 'square', 0.035, 0, 880);
  }

  function setMuted(flag) {
    muted = !!flag;
    try {
      localStorage.setItem(MUTE_KEY, muted ? '1' : '0');
    } catch (e) {}
  }

  function isMuted() {
    return muted;
  }

  NS.Audio = {
    unlock: unlock,
    playDraw: playDraw,
    playDiscard: playDiscard,
    playSelect: playSelect,
    playPon: playPon,
    playRiichi: playRiichi,
    playWin: playWin,
    playDrawGame: playDrawGame,
    playTick: playTick,
    setMuted: setMuted,
    isMuted: isMuted
  };
})(window);
