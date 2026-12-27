/**
 * Saiki Push! - Web Audio API 効果音エンジン（外部音声ファイル不要）
 * iOS Safari / Android Chrome / PC Chrome 対応
 */

class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = localStorage.getItem('saiki_push_muted') === '1';
  }

  ensureContext() {
    if (this.muted) return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  isMuted() {
    return this.muted;
  }

  setMuted(muted) {
    this.muted = !!muted;
    try {
      localStorage.setItem('saiki_push_muted', this.muted ? '1' : '0');
    } catch (_) {}
  }

  toggleMute() {
    this.setMuted(!this.muted);
    return this.muted;
  }

  playTone({ freq = 440, endFreq = null, type = 'sine', duration = 0.08, gain = 0.12, delay = 0 }) {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }

    amp.gain.setValueAtTime(0.0001, now);
    amp.gain.exponentialRampToValueAtTime(gain, now + 0.01);
    amp.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(amp);
    amp.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  move() {
    this.playTone({ freq: 260, endFreq: 310, type: 'triangle', duration: 0.055, gain: 0.06 });
  }

  push() {
    this.playTone({ freq: 180, endFreq: 120, type: 'square', duration: 0.075, gain: 0.05 });
    this.playTone({ freq: 320, endFreq: 240, type: 'triangle', duration: 0.07, gain: 0.07 });
  }

  iceSlide() {
    this.playTone({ freq: 620, endFreq: 1180, type: 'sine', duration: 0.14, gain: 0.08 });
    this.playTone({ freq: 920, endFreq: 1480, type: 'triangle', duration: 0.12, gain: 0.04, delay: 0.03 });
  }

  hook() {
    this.playTone({ freq: 480, endFreq: 300, type: 'sawtooth', duration: 0.09, gain: 0.05 });
    this.playTone({ freq: 340, endFreq: 520, type: 'triangle', duration: 0.09, gain: 0.07, delay: 0.04 });
  }

  goalSnap() {
    this.playTone({ freq: 523.25, type: 'sine', duration: 0.11, gain: 0.09 });
    this.playTone({ freq: 659.25, type: 'sine', duration: 0.14, gain: 0.09, delay: 0.06 });
  }

  undo() {
    this.playTone({ freq: 360, endFreq: 220, type: 'triangle', duration: 0.07, gain: 0.07 });
  }

  blocked() {
    this.playTone({ freq: 140, endFreq: 100, type: 'sawtooth', duration: 0.08, gain: 0.04 });
  }

  clear() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      this.playTone({
        freq: n,
        type: 'triangle',
        duration: idx === notes.length - 1 ? 0.38 : 0.14,
        gain: 0.11,
        delay: idx * 0.09
      });
    });
  }

  start() {
    this.playTone({ freq: 440, type: 'triangle', duration: 0.09, gain: 0.09, delay: 0 });
    this.playTone({ freq: 554.37, type: 'triangle', duration: 0.09, gain: 0.09, delay: 0.06 });
    this.playTone({ freq: 659.25, type: 'triangle', duration: 0.16, gain: 0.1, delay: 0.12 });
  }
}

export const sound = new SoundEngine();
