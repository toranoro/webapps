(function (global) {
  'use strict';

  var STORAGE_KEY = 'kukutsumu_sound_muted';

  function SoundManager() {
    this.ctx = null;
    this.muted = false;
    try {
      this.muted = global.localStorage.getItem(STORAGE_KEY) === '1';
    } catch (e) {
      this.muted = false;
    }
  }

  SoundManager.prototype.unlock = function () {
    if (this.muted) return;
    var AudioCtx = global.AudioContext || global.webkitAudioContext;
    if (!AudioCtx) return;
    if (!this.ctx) {
      try {
        this.ctx = new AudioCtx();
      } catch (e) {
        return;
      }
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(function () {});
    }
    // Tiny silent buffer for reliable iOS Safari unlock
    if (!this._iosUnlocked && this.ctx.state === 'running') {
      try {
        var buf = this.ctx.createBuffer(1, 1, 22050);
        var src = this.ctx.createBufferSource();
        src.buffer = buf;
        src.connect(this.ctx.destination);
        src.start(0);
        this._iosUnlocked = true;
      } catch (e) {}
    }
  };

  SoundManager.prototype.isMuted = function () {
    return this.muted;
  };

  SoundManager.prototype.setMuted = function (mute) {
    this.muted = !!mute;
    try {
      global.localStorage.setItem(STORAGE_KEY, this.muted ? '1' : '0');
    } catch (e) {}
    if (!this.muted) {
      this.unlock();
      this.playTone(660, 0.08, 'sine', 0.12, 0);
    }
  };

  SoundManager.prototype.toggleMute = function () {
    this.setMuted(!this.muted);
    return this.muted;
  };

  SoundManager.prototype.playTone = function (freq, duration, type, gainPeak, delay, slideTo) {
    if (this.muted || !this.ctx) return;
    try {
      var now = this.ctx.currentTime + (delay || 0);
      var osc = this.ctx.createOscillator();
      var gain = this.ctx.createGain();
      osc.type = type || 'sine';
      osc.frequency.setValueAtTime(freq, now);
      if (slideTo) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(40, slideTo), now + duration);
      }
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(gainPeak || 0.14, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    } catch (e) {}
  };

  SoundManager.prototype.playSelect = function (stepIndex, isValidComplete) {
    this.unlock();
    var notes = [440, 554.37, 659.25];
    var f = notes[Math.min(stepIndex, 2)] || 440;
    if (isValidComplete) {
      this.playTone(783.99, 0.11, 'triangle', 0.16, 0);
      this.playTone(1046.5, 0.16, 'sine', 0.14, 0.045);
    } else {
      this.playTone(f, 0.085, 'sine', 0.13, 0, f * 1.12);
    }
  };

  SoundManager.prototype.playMatch = function (combo, isHard, isFever) {
    this.unlock();
    var boost = Math.min(combo, 10) * 18;
    var base = 523.25 + boost;
    this.playTone(base, 0.16, 'triangle', 0.16, 0);
    this.playTone(base * 1.25, 0.18, 'triangle', 0.15, 0.045);
    this.playTone(base * 1.5, 0.24, 'sine', 0.14, 0.09);
    if (isHard || isFever) {
      this.playTone(base * 2.0, 0.28, 'sine', 0.13, 0.13);
      this.playTone(base * 2.5, 0.25, 'triangle', 0.08, 0.17);
    }
  };

  SoundManager.prototype.playInvalid = function () {
    this.unlock();
    this.playTone(210, 0.13, 'sawtooth', 0.06, 0, 140);
  };

  SoundManager.prototype.playShuffle = function () {
    this.unlock();
    var freqs = [330, 415, 523, 622, 740];
    for (var i = 0; i < freqs.length; i++) {
      this.playTone(freqs[i], 0.08, 'triangle', 0.07, i * 0.035, freqs[i] * 1.15);
    }
  };

  SoundManager.prototype.playFever = function () {
    this.unlock();
    var arp = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    for (var i = 0; i < arp.length; i++) {
      this.playTone(arp[i], 0.24, 'triangle', 0.14, i * 0.055);
    }
  };

  SoundManager.prototype.playTick = function () {
    this.unlock();
    this.playTone(880, 0.055, 'sine', 0.08, 0);
  };

  SoundManager.prototype.playTimeUp = function () {
    this.unlock();
    this.playTone(783.99, 0.18, 'triangle', 0.16, 0);
    this.playTone(659.25, 0.18, 'triangle', 0.15, 0.16);
    this.playTone(523.25, 0.42, 'sine', 0.18, 0.32);
  };

  global.KukuTsumu = global.KukuTsumu || {};
  global.KukuTsumu.SoundManager = SoundManager;
})(window);
