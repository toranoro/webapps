(function (global) {
  'use strict';

  var Xmas = global.XmasApp = global.XmasApp || {};

  // Public-domain traditional Christmas melodies (Jingle Bells chorus + We Wish You a Merry Christmas motif)
  // Represented as [MIDI note, duration in beats] (0 = rest)
  var MELODY_SEQ = [
    // Jingle Bells chorus (music box register)
    [76, 1], [76, 1], [76, 2],
    [76, 1], [76, 1], [76, 2],
    [76, 1], [79, 1], [72, 1.5], [74, 0.5], [76, 4],
    [77, 1], [77, 1], [77, 1.5], [77, 0.5],
    [77, 1], [76, 1], [76, 1], [76, 0.5], [76, 0.5],
    [76, 1], [74, 1], [74, 1], [76, 1], [74, 2], [79, 2],
    [76, 1], [76, 1], [76, 2],
    [76, 1], [76, 1], [76, 2],
    [76, 1], [79, 1], [72, 1.5], [74, 0.5], [76, 4],
    [77, 1], [77, 1], [77, 1.5], [77, 0.5],
    [77, 1], [76, 1], [76, 1], [76, 0.5], [76, 0.5],
    [79, 1], [79, 1], [77, 1], [74, 1], [72, 3], [0, 1]
  ];

  // Gentle bass accompaniment (simple chord roots every 4 beats)
  var BASS_SEQ = [
    [48, 4], [48, 4], [48, 4], [48, 4],
    [53, 4], [48, 4], [50, 4], [55, 4],
    [48, 4], [48, 4], [48, 4], [48, 4],
    [53, 4], [48, 4], [55, 4], [48, 4]
  ];

  function midiToFreq(m) {
    return 440 * Math.pow(2, (m - 69) / 12);
  }

  function AudioEngine() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
    this.musicTimer = null;
    this.melodyIdx = 0;
    this.bassIdx = 0;
    this.musicPlaying = false;
    this.musicPaused = false;
    this.tempoBpm = 128;
    this.beatMs = (60 / this.tempoBpm) * 1000;
    this.bellTimer = null;
  }

  AudioEngine.prototype.unlock = function () {
    try {
      var AC = global.AudioContext || global.webkitAudioContext;
      if (!AC) return false;
      if (!this.ctx) {
        this.ctx = new AC();
        this.master = this.ctx.createGain();
        this.master.gain.value = this.muted ? 0 : 0.42;
        this.master.connect(this.ctx.destination);
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume();
      }
      return true;
    } catch (e) {
      return false;
    }
  };

  AudioEngine.prototype.setMuted = function (m) {
    this.muted = !!m;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(this.muted ? 0 : 0.42, this.ctx.currentTime, 0.03);
    }
  };

  AudioEngine.prototype.toggleMute = function () {
    this.setMuted(!this.muted);
    return this.muted;
  };

  AudioEngine.prototype.playTone = function (freq, startOffset, duration, type, gainPeak) {
    if (!this.ctx || !this.master || this.muted) return;
    var t0 = this.ctx.currentTime + startOffset;
    var osc = this.ctx.createOscillator();
    var gain = this.ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t0);

    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(gainPeak, t0 + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);

    osc.connect(gain);
    gain.connect(this.master);
    osc.start(t0);
    osc.stop(t0 + duration + 0.02);
  };

  // Sparkling music-box note (fundamental + crystalline harmonic)
  AudioEngine.prototype.playMusicBox = function (midi, durSec, vol) {
    if (!this.ctx || !this.master || this.muted || midi <= 0) return;
    var f = midiToFreq(midi);
    this.playTone(f, 0, Math.min(durSec * 1.35, 1.4), 'sine', vol);
    this.playTone(f * 2, 0, Math.min(durSec * 0.65, 0.7), 'triangle', vol * 0.28);
  };

  // Soft sleigh bell jingle (short filtered noise burst)
  AudioEngine.prototype.playSleighBell = function (vol) {
    if (!this.ctx || !this.master || this.muted) return;
    var t0 = this.ctx.currentTime;
    var dur = 0.14;
    var bufLen = Math.floor(this.ctx.sampleRate * dur);
    var buf = this.ctx.createBuffer(1, bufLen, this.ctx.sampleRate);
    var data = buf.getChannelData(0);
    for (var i = 0; i < bufLen; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / bufLen, 2.2);
    }
    var src = this.ctx.createBufferSource();
    src.buffer = buf;

    var hp = this.ctx.createBiquadFilter();
    hp.type = 'bandpass';
    hp.frequency.setValueAtTime(6200 + Math.random() * 1400, t0);
    hp.Q.setValueAtTime(5.0, t0);

    var g = this.ctx.createGain();
    g.gain.setValueAtTime(vol || 0.08, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

    src.connect(hp);
    hp.connect(g);
    g.connect(this.master);
    src.start(t0);
  };

  AudioEngine.prototype.startMusic = function () {
    if (this.musicPlaying && !this.musicPaused) return;
    if (!this.unlock()) return;
    if (this.musicPaused) {
      this.resumeMusic();
      return;
    }
    this.musicPlaying = true;
    this.musicPaused = false;
    this.melodyIdx = 0;
    this.bassIdx = 0;
    this._scheduleLoops();
  };

  AudioEngine.prototype._scheduleLoops = function () {
    var self = this;
    if (this.musicTimer) { clearTimeout(this.musicTimer); this.musicTimer = null; }
    if (this.bellTimer) { clearTimeout(this.bellTimer); this.bellTimer = null; }

    function tickMelody() {
      if (!self.musicPlaying || self.musicPaused) return;
      var note = MELODY_SEQ[self.melodyIdx];
      var durMs = note[1] * self.beatMs;
      if (note[0] > 0) {
        self.playMusicBox(note[0], durMs / 1000, 0.11);
      }
      self.melodyIdx = (self.melodyIdx + 1) % MELODY_SEQ.length;
      self.musicTimer = setTimeout(tickMelody, durMs);
    }

    function tickBass() {
      if (!self.musicPlaying || self.musicPaused) return;
      var b = BASS_SEQ[self.bassIdx];
      var durMs = b[1] * self.beatMs;
      self.playTone(midiToFreq(b[0]), 0, durMs / 1000 * 0.9, 'triangle', 0.055);
      self.playSleighBell(0.04);
      self.bassIdx = (self.bassIdx + 1) % BASS_SEQ.length;
      self.bellTimer = setTimeout(tickBass, durMs);
    }

    tickMelody();
    tickBass();
  };

  // Pause BGM and suspend AudioContext cleanly (used on Pause & Background)
  AudioEngine.prototype.pauseMusic = function () {
    if (this.musicTimer) { clearTimeout(this.musicTimer); this.musicTimer = null; }
    if (this.bellTimer) { clearTimeout(this.bellTimer); this.bellTimer = null; }
    if (this.musicPlaying) this.musicPaused = true;
    if (this.ctx && this.ctx.state === 'running') {
      try { this.ctx.suspend(); } catch (e) {}
    }
  };

  // Resume BGM & AudioContext if music was active before pausing/backgrounding
  AudioEngine.prototype.resumeMusic = function () {
    if (!this.musicPlaying) return;
    if (this.ctx && this.ctx.state === 'suspended') {
      try { this.ctx.resume(); } catch (e) {}
    }
    if (this.musicPaused) {
      this.musicPaused = false;
      this._scheduleLoops();
    }
  };

  // Suspend audio context outright (even when music isn't playing)
  AudioEngine.prototype.suspendAll = function () {
    this.pauseMusic();
  };

  AudioEngine.prototype.stopMusic = function () {
    this.musicPlaying = false;
    this.musicPaused = false;
    if (this.musicTimer) { clearTimeout(this.musicTimer); this.musicTimer = null; }
    if (this.bellTimer) { clearTimeout(this.bellTimer); this.bellTimer = null; }
  };

  // SFX: Present thrown from sleigh
  AudioEngine.prototype.playThrow = function () {
    if (!this.unlock() || this.muted) return;
    var t0 = this.ctx.currentTime;
    var osc = this.ctx.createOscillator();
    var g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, t0);
    osc.frequency.exponentialRampToValueAtTime(280, t0 + 0.16);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(0.14, t0 + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.19);
    osc.connect(g);
    g.connect(this.master);
    osc.start(t0);
    osc.stop(t0 + 0.21);
    this.playSleighBell(0.09);
  };

  // SFX: Gift delivered happily to a child! (pitch climbs with combo)
  AudioEngine.prototype.playDeliver = function (combo, isGold) {
    if (!this.unlock() || this.muted) return;
    var semitone = Math.min(combo, 10);
    var base = midiToFreq(72 + semitone);
    this.playTone(base, 0.00, 0.22, 'triangle', 0.20);
    this.playTone(base * 1.25, 0.05, 0.28, 'sine', 0.18);
    this.playTone(base * 1.5, 0.10, 0.36, 'sine', 0.16);
    if (isGold) {
      this.playTone(base * 2.0, 0.14, 0.55, 'triangle', 0.22);
      this.playTone(base * 2.5, 0.21, 0.60, 'sine', 0.16);
    }
    this.playSleighBell(0.11);
  };

  // SFX: Shooting star bonus
  AudioEngine.prototype.playStarBonus = function () {
    if (!this.unlock() || this.muted) return;
    var notes = [84, 88, 91, 96];
    for (var i = 0; i < notes.length; i++) {
      this.playTone(midiToFreq(notes[i]), i * 0.055, 0.45, 'sine', 0.17);
    }
  };

  // SFX: Gentle tap on night sky / snow
  AudioEngine.prototype.playMissTap = function () {
    if (!this.unlock() || this.muted) return;
    this.playSleighBell(0.05);
  };

  // SFX: Soft warm chime when Rudolph's glowing red nose lights the way through dark clouds
  AudioEngine.prototype.playRudolphGlow = function () {
    if (!this.unlock() || this.muted) return;
    this.playTone(midiToFreq(76), 0.00, 0.55, 'sine', 0.12);
    this.playTone(midiToFreq(83), 0.14, 0.70, 'triangle', 0.11);
    this.playTone(midiToFreq(88), 0.28, 0.85, 'sine', 0.13);
    this.playSleighBell(0.10);
  };

  // SFX: Game finished joyful fanfare
  AudioEngine.prototype.playFinish = function () {
    if (!this.unlock() || this.muted) return;
    var notes = [72, 76, 79, 84, 79, 84];
    var times = [0.0, 0.12, 0.24, 0.38, 0.58, 0.72];
    for (var i = 0; i < notes.length; i++) {
      this.playTone(midiToFreq(notes[i]), times[i], i === notes.length - 1 ? 0.9 : 0.28, 'triangle', 0.20);
    }
    this.playSleighBell(0.16);
  };

  Xmas.Audio = new AudioEngine();
})(window);
