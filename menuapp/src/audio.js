/**
 * Web Audio API による簡易レトロアーケード効果音モジュール
 * 外部音声ファイルゼロ・ミュート切替対応
 */

class ArcadeAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
  }

  ensureContext() {
    if (this.muted) return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      try {
        this.ctx = new AudioCtx();
      } catch {
        return null;
      }
    }
    if (this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  playTone(freq, duration, type = "sine", volume = 0.06, slideTo = null, delay = 0) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    try {
      const t0 = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t0);
      if (slideTo !== null) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(40, slideTo), t0 + duration);
      }
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.linearRampToValueAtTime(volume, t0 + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + duration + 0.02);
    } catch {
      // ignore audio failures
    }
  }

  click() {
    this.playTone(620, 0.055, "triangle", 0.05, 880);
  }

  tab() {
    this.playTone(460, 0.05, "sine", 0.045, 690);
  }

  favorite(added) {
    if (added) {
      this.playTone(587.33, 0.08, "triangle", 0.055, null, 0);
      this.playTone(880, 0.14, "triangle", 0.055, null, 0.065);
    } else {
      this.playTone(440, 0.08, "sine", 0.04, 300);
    }
  }

  tick(pitch = 520) {
    this.playTone(pitch, 0.035, "square", 0.024);
  }

  fanfare() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => {
      this.playTone(n, i === 3 ? 0.28 : 0.1, "triangle", 0.06, null, i * 0.075);
    });
  }

  launch() {
    this.playTone(523.25, 0.07, "triangle", 0.055, 783.99, 0);
    this.playTone(783.99, 0.16, "triangle", 0.06, 1046.5, 0.06);
  }
}

export const arcadeAudio = new ArcadeAudio();
