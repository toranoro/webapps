/* ChessDojo - Web Audio API Sound Synthesizer
 * License: MIT
 */
(function (root) {
  'use strict';

  var NS = root.ChessDojo = root.ChessDojo || {};
  var STORAGE_KEY = 'chessdojo_muted_v1';

  var ctx = null;
  var muted = false;

  try {
    muted = localStorage.getItem(STORAGE_KEY) === '1';
  } catch (e) {
    muted = false;
  }

  function ensureContext() {
    if (muted) return null;
    if (!ctx) {
      var AudioCtx = root.AudioContext || root.webkitAudioContext;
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

  function tone(freqStart, freqEnd, duration, type, gainPeak, delay) {
    var ac = ensureContext();
    if (!ac) return;
    var t0 = ac.currentTime + (delay || 0);
    var osc = ac.createOscillator();
    var gain = ac.createGain();
    osc.type = type || 'triangle';
    osc.frequency.setValueAtTime(freqStart, t0);
    if (freqEnd && freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), t0 + duration);
    }
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(gainPeak || 0.14, t0 + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start(t0);
    osc.stop(t0 + duration + 0.02);
  }

  function noiseBurst(duration, filterFreq, gainPeak, delay) {
    var ac = ensureContext();
    if (!ac) return;
    var t0 = ac.currentTime + (delay || 0);
    var length = Math.max(1, Math.floor(ac.sampleRate * duration));
    var buffer = ac.createBuffer(1, length, ac.sampleRate);
    var data = buffer.getChannelData(0);
    for (var i = 0; i < length; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (length * 0.35));
    }
    var src = ac.createBufferSource();
    src.buffer = buffer;

    var filter = ac.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(filterFreq || 900, t0);
    filter.Q.setValueAtTime(1.2, t0);

    var gain = ac.createGain();
    gain.gain.setValueAtTime(gainPeak || 0.18, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ac.destination);
    src.start(t0);
    src.stop(t0 + duration + 0.02);
  }

  function unlock() {
    ensureContext();
  }

  function isMuted() {
    return muted;
  }

  function setMuted(val) {
    muted = !!val;
    try {
      localStorage.setItem(STORAGE_KEY, muted ? '1' : '0');
    } catch (e) {}
    return muted;
  }

  function toggleMute() {
    return setMuted(!muted);
  }

  function play(kind) {
    if (muted) return;
    switch (kind) {
      case 'select':
        tone(520, 620, 0.045, 'sine', 0.05);
        break;
      case 'move':
        noiseBurst(0.05, 820, 0.14);
        tone(220, 110, 0.075, 'triangle', 0.16);
        break;
      case 'capture':
        noiseBurst(0.08, 1250, 0.24);
        tone(310, 95, 0.11, 'sawtooth', 0.12);
        tone(160, 80, 0.09, 'triangle', 0.14, 0.02);
        break;
      case 'castle':
        noiseBurst(0.05, 760, 0.13);
        tone(210, 110, 0.07, 'triangle', 0.14);
        noiseBurst(0.05, 920, 0.13, 0.11);
        tone(270, 140, 0.07, 'triangle', 0.14, 0.11);
        break;
      case 'promote':
        tone(392, 392, 0.10, 'triangle', 0.12, 0);
        tone(523.25, 523.25, 0.10, 'triangle', 0.13, 0.08);
        tone(659.25, 659.25, 0.18, 'triangle', 0.15, 0.16);
        break;
      case 'check':
        tone(620, 560, 0.12, 'triangle', 0.14, 0);
        tone(840, 780, 0.16, 'sine', 0.12, 0.09);
        break;
      case 'win':
        tone(523.25, 523.25, 0.14, 'triangle', 0.14, 0);
        tone(659.25, 659.25, 0.14, 'triangle', 0.14, 0.11);
        tone(783.99, 783.99, 0.16, 'triangle', 0.15, 0.22);
        tone(1046.5, 1046.5, 0.36, 'triangle', 0.16, 0.34);
        break;
      case 'lose':
        tone(392, 370, 0.18, 'triangle', 0.12, 0);
        tone(349.23, 330, 0.20, 'triangle', 0.12, 0.16);
        tone(293.66, 260, 0.35, 'triangle', 0.13, 0.34);
        break;
      case 'draw':
        tone(440, 440, 0.18, 'sine', 0.11, 0);
        tone(523.25, 523.25, 0.28, 'sine', 0.11, 0.16);
        break;
      default:
        break;
    }
  }

  NS.Audio = {
    unlock: unlock,
    isMuted: isMuted,
    setMuted: setMuted,
    toggleMute: toggleMute,
    play: play
  };
})(window);
