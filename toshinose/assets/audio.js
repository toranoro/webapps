/* Web Audio API 和風SE合成エンジン（外部音声ファイル不使用）
 * 木の音・ふすま/紙の音・提灯の灯火音・鈴・除夜の鐘の余韻を生成する。
 */
(function (global) {
  'use strict';

  const MUTE_KEY = 'toshinose_sound_muted';

  class WaAudioEngine {
    constructor() {
      this.ctx = null;
      this.noiseBuffer = null;
      this.muted = false;
      try {
        this.muted = global.localStorage && global.localStorage.getItem(MUTE_KEY) === '1';
      } catch (e) {
        this.muted = false;
      }
      this._listeners = new Set();
    }

    ensureContext() {
      if (this.muted) return null;
      const AudioCtx = global.AudioContext || global.webkitAudioContext;
      if (!AudioCtx) return null;
      if (!this.ctx) {
        try {
          this.ctx = new AudioCtx();
        } catch (e) {
          return null;
        }
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      if (!this.noiseBuffer && this.ctx) {
        const len = Math.floor(this.ctx.sampleRate * 0.4);
        const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < len; i++) {
          data[i] = Math.random() * 2 - 1;
        }
        this.noiseBuffer = buf;
      }
      return this.ctx;
    }

    unlock() {
      this.ensureContext();
    }

    isMuted() {
      return this.muted;
    }

    setMuted(val) {
      this.muted = !!val;
      try {
        if (global.localStorage) {
          global.localStorage.setItem(MUTE_KEY, this.muted ? '1' : '0');
        }
      } catch (e) {
        // ignore storage errors
      }
      this._listeners.forEach((fn) => fn(this.muted));
    }

    toggleMute() {
      this.setMuted(!this.muted);
      if (!this.muted) {
        this.playClick();
      }
      return this.muted;
    }

    onChange(fn) {
      this._listeners.add(fn);
      return () => this._listeners.delete(fn);
    }

    // 軽い木のタップ音（UIボタン・選択）
    playClick() {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(220, now + 0.055);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.14, now + 0.006);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.075);
    }

    // 押入れの駒が滑る音（木と和紙の擦れ）
    playWoodSlide(distance = 1) {
      const ctx = this.ensureContext();
      if (!ctx || !this.noiseBuffer) return;
      const now = ctx.currentTime;
      const dur = Math.min(0.24, 0.09 + Math.abs(distance) * 0.035);

      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(340, now);
      filter.frequency.linearRampToValueAtTime(520, now + dur * 0.5);
      filter.frequency.linearRampToValueAtTime(260, now + dur);
      filter.Q.value = 1.8;

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.11, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      src.start(now);
      src.stop(now + dur + 0.02);

      // 収まる時の小さな木音（ゴトッ）
      const thud = ctx.createOscillator();
      const thudGain = ctx.createGain();
      thud.type = 'sine';
      thud.frequency.setValueAtTime(160, now + dur * 0.65);
      thud.frequency.exponentialRampToValueAtTime(75, now + dur + 0.05);
      thudGain.gain.setValueAtTime(0.001, now + dur * 0.65);
      thudGain.gain.linearRampToValueAtTime(0.12, now + dur * 0.65 + 0.008);
      thudGain.gain.exponentialRampToValueAtTime(0.001, now + dur + 0.06);
      thud.connect(thudGain);
      thudGain.connect(ctx.destination);
      thud.start(now + dur * 0.65);
      thud.stop(now + dur + 0.07);
    }

    // 提灯が灯る音（柔らかい紙の灯り＋高い鈴の倍音）
    playLanternToggle(litCount = 1, isOn = true) {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;

      const baseFreq = isOn ? 587.33 + Math.min(litCount, 8) * 28 : 310;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(baseFreq, now);
      osc.frequency.exponentialRampToValueAtTime(isOn ? baseFreq * 1.12 : baseFreq * 0.78, now + 0.16);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(isOn ? 0.095 : 0.06, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.26);

      if (isOn) {
        const chime = ctx.createOscillator();
        const chimeGain = ctx.createGain();
        chime.type = 'triangle';
        chime.frequency.setValueAtTime(baseFreq * 2, now + 0.01);
        chimeGain.gain.setValueAtTime(0.001, now + 0.01);
        chimeGain.gain.linearRampToValueAtTime(0.04, now + 0.025);
        chimeGain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
        chime.connect(chimeGain);
        chimeGain.connect(ctx.destination);
        chime.start(now + 0.01);
        chime.stop(now + 0.35);
      }

      // かすかな紙のフッという音
      if (this.noiseBuffer) {
        const src = ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const filt = ctx.createBiquadFilter();
        filt.type = 'highpass';
        filt.frequency.value = 1400;
        const nGain = ctx.createGain();
        nGain.gain.setValueAtTime(0.001, now);
        nGain.gain.linearRampToValueAtTime(0.035, now + 0.01);
        nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
        src.connect(filt);
        filt.connect(nGain);
        nGain.connect(ctx.destination);
        src.start(now);
        src.stop(now + 0.09);
      }
    }

    //  Undo / リセット時の軽い紙の音
    playUndo() {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(420, now);
      osc.frequency.exponentialRampToValueAtTime(280, now + 0.09);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.08, now + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.12);
    }

    // 除夜の鐘（深い余韻）
    playTempleBell() {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      const partials = [
        { freq: 110, amp: 0.18, decay: 2.6 },
        { freq: 221, amp: 0.10, decay: 2.0 },
        { freq: 304, amp: 0.06, decay: 1.5 },
        { freq: 446, amp: 0.04, decay: 1.1 },
        { freq: 622, amp: 0.025, decay: 0.7 }
      ];
      partials.forEach((p) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(p.freq, now);
        osc.frequency.exponentialRampToValueAtTime(p.freq * 0.992, now + p.decay);
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(p.amp, now + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0008, now + p.decay);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + p.decay + 0.05);
      });
    }

    // ステージクリア祝い音（鈴＋鐘）
    playClear() {
      const ctx = this.ensureContext();
      if (!ctx) return;
      this.playTempleBell();
      const now = ctx.currentTime;
      // 陰旋法・律旋法風の明るい和風音階
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((freq, idx) => {
        const t = now + idx * 0.11;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(0.001, t);
        gain.gain.linearRampToValueAtTime(0.09, t + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.0008, t + 0.85);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.9);
      });
    }

    // おせち具材を漆の重箱に置く音（トンッ）
    playPlace() {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(240, now);
      osc.frequency.exponentialRampToValueAtTime(105, now + 0.085);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.16, now + 0.007);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.12);
    }

    // 具材を回転させる軽い音（クルッ）
    playRotate() {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(420, now);
      osc.frequency.exponentialRampToValueAtTime(640, now + 0.06);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.08, now + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.085);
    }

    // キャラクターのもぐもぐ音（パクッ・もぐ）
    playMunch(pitchMul = 1) {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      [0, 0.09].forEach((offset, i) => {
        const t = now + offset;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        const f = (i === 0 ? 320 : 250) * pitchMul;
        osc.frequency.setValueAtTime(f * 1.25, t);
        osc.frequency.exponentialRampToValueAtTime(f * 0.65, t + 0.065);
        gain.gain.setValueAtTime(0.001, t);
        gain.gain.linearRampToValueAtTime(0.11, t + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.075);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.085);
      });
    }

    // 美味しい！の嬉しい鈴音
    playHappyChime() {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      [659.25, 880].forEach((freq, idx) => {
        const t = now + idx * 0.07;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(0.001, t);
        gain.gain.linearRampToValueAtTime(0.065, t + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.3);
      });
    }

    // 花火打ち上げ音（静かなヒュ〜）
    playFireworkLaunch() {
      const ctx = this.ensureContext();
      if (!ctx || !this.noiseBuffer) return;
      const now = ctx.currentTime;
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(750, now);
      filter.frequency.exponentialRampToValueAtTime(2200, now + 0.32);
      filter.Q.value = 3.2;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.045, now + 0.06);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      src.start(now);
      src.stop(now + 0.38);
    }

    // 花火開花音（低く柔らかいドン＋静かな余韻）
    playFireworkBurst(size = 1) {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      const s = Math.max(0.7, Math.min(1.4, size));

      // 低音の柔らかい衝撃
      const osc = ctx.createOscillator();
      const oscGain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(135 / s, now);
      osc.frequency.exponentialRampToValueAtTime(38, now + 0.48 * s);
      oscGain.gain.setValueAtTime(0.001, now);
      oscGain.gain.linearRampToValueAtTime(0.18, now + 0.018);
      oscGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.62 * s);
      osc.connect(oscGain);
      oscGain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.68 * s);

      // パッと広がる残響ノイズ
      if (this.noiseBuffer) {
        const src = ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(1400, now);
        filter.frequency.exponentialRampToValueAtTime(320, now + 0.38);
        const nGain = ctx.createGain();
        nGain.gain.setValueAtTime(0.001, now);
        nGain.gain.linearRampToValueAtTime(0.1, now + 0.015);
        nGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.39);
        src.connect(filter);
        filter.connect(nGain);
        nGain.connect(ctx.destination);
        src.start(now);
        src.stop(now + 0.4);
      }
    }
  }

  global.WaAudio = new WaAudioEngine();
})(window);
