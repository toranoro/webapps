/* New Year Game Pack - Web Audio API Synthesizer + BGM Manager */
'use strict';

window.NYGP = window.NYGP || {};

NYGP.Audio = (function () {
  let ctx = null;

  // BGM Player State
  let bgmEl = null;
  let desiredTrackId = 'portal';
  let activeTrackId = null;
  let fadeTimer = null;
  let duckFactor = 1.0;
  let duckTimer = null;
  let unlocked = false;
  let isBackgrounded = false;
  let pausedForBackground = false;
  let bgmStatus = 'idle'; // idle | playing | blocked | unsupported | error

  function checkHidden() {
    return Boolean(isBackgrounded || document.hidden || document.visibilityState === 'hidden');
  }

  function getState() {
    return NYGP.Store ? NYGP.Store.getState() : { muted: false, bgmEnabled: true, bgmVolume: 0.45, seVolume: 0.85 };
  }

  function getSeScale() {
    const s = getState();
    return s.muted ? 0 : (Number.isFinite(s.seVolume) ? s.seVolume : 0.85);
  }

  function getTargetBgmVolume() {
    const s = getState();
    if (s.muted || !s.bgmEnabled) return 0;
    const base = Number.isFinite(s.bgmVolume) ? s.bgmVolume : 0.45;
    return Math.min(1, Math.max(0, base * duckFactor));
  }

  function ensureBgmElement() {
    if (bgmEl) return bgmEl;
    bgmEl = document.createElement('audio');
    bgmEl.loop = true;
    bgmEl.preload = 'none';
    bgmEl.playsInline = true;
    bgmEl.setAttribute('playsinline', '');
    bgmEl.setAttribute('webkit-playsinline', '');
    bgmEl.volume = 0;

    bgmEl.addEventListener('playing', () => {
      bgmStatus = 'playing';
    });
    bgmEl.addEventListener('error', () => {
      bgmStatus = isOggSupported() ? 'error' : 'unsupported';
    });
    return bgmEl;
  }

  function isOggSupported() {
    const el = ensureBgmElement();
    if (!el.canPlayType) return false;
    const vorbis = el.canPlayType('audio/ogg; codecs="vorbis"');
    const generic = el.canPlayType('audio/ogg');
    return vorbis !== '' || generic !== '';
  }

  function getTrackMeta(trackId) {
    const tracks = NYGP.CONFIG && NYGP.CONFIG.bgmTracks;
    if (!tracks) return null;
    return tracks[trackId] || null;
  }

  function buildTrackUrl(trackMeta, ext) {
    const buildId = NYGP.CONFIG && NYGP.CONFIG.buildId;
    const query = buildId && !buildId.startsWith('__')
      ? `?v=${encodeURIComponent(buildId)}`
      : '';
    return `./audio/${trackMeta.file}.${ext}${query}`;
  }

  function pickSupportedExt(el) {
    // Prefer Ogg Vorbis (bundled format). Also future-proof for m4a/mp3 on iOS Safari.
    if (isOggSupported()) return 'ogg';
    if (el.canPlayType && el.canPlayType('audio/mp4; codecs="mp4a.40.2"') !== '') return 'm4a';
    if (el.canPlayType && el.canPlayType('audio/mpeg') !== '') return 'mp3';
    return null;
  }

  function stopFade() {
    if (fadeTimer) {
      clearInterval(fadeTimer);
      fadeTimer = null;
    }
  }

  function fadeVolumeTo(target, durationMs, onDone) {
    const el = ensureBgmElement();
    stopFade();
    if (checkHidden() && target > 0) {
      el.volume = 0;
      el.pause();
      return;
    }
    const clampedTarget = Math.min(1, Math.max(0, target));
    const start = el.volume;
    const diff = clampedTarget - start;
    if (Math.abs(diff) < 0.01 || durationMs <= 0) {
      el.volume = clampedTarget;
      if (onDone) onDone();
      return;
    }
    const steps = Math.max(4, Math.floor(durationMs / 40));
    let step = 0;
    fadeTimer = setInterval(() => {
      if (checkHidden() && target > 0) {
        stopFade();
        el.volume = 0;
        el.pause();
        return;
      }
      step += 1;
      const ratio = step / steps;
      el.volume = Math.min(1, Math.max(0, start + diff * ratio));
      if (step >= steps) {
        stopFade();
        el.volume = clampedTarget;
        if (onDone) onDone();
      }
    }, 40);
  }

  function startBgmPlayback(trackId, options) {
    const opts = options || {};
    const meta = getTrackMeta(trackId);
    if (!meta) return;

    desiredTrackId = trackId;

    const el = ensureBgmElement();
    const s = getState();

    // Pause cleanly if muted or BGM disabled
    if (s.muted || !s.bgmEnabled) {
      pausedForBackground = false;
      fadeVolumeTo(0, 180, () => {
        el.pause();
        bgmStatus = 'idle';
      });
      return;
    }

    // Never start or resume audio while in the background
    if (checkHidden()) {
      pausedForBackground = true;
      stopFade();
      el.volume = 0;
      el.pause();
      bgmStatus = 'idle';
      return;
    }

    if (!isOggSupported()) {
      bgmStatus = 'unsupported';
      // Still allow future m4a/mp3 fallback if present on server; avoid noisy retries on pure ogg.
      const altExt = pickSupportedExt(el);
      if (!altExt || altExt === 'ogg') return;
    }

    const ext = isOggSupported() ? 'ogg' : pickSupportedExt(el);
    if (!ext) {
      bgmStatus = 'unsupported';
      return;
    }

    const nextSrc = buildTrackUrl(meta, ext);
    const sameTrack = activeTrackId === trackId && el.dataset.src === nextSrc;

    if (sameTrack && !opts.forceRestart) {
      if (el.paused) {
        el.volume = 0;
        const p = el.play();
        if (p && typeof p.then === 'function') {
          p.then(() => {
            if (checkHidden()) {
              pausedForBackground = true;
              el.volume = 0;
              el.pause();
              bgmStatus = 'idle';
              return;
            }
            bgmStatus = 'playing';
            fadeVolumeTo(getTargetBgmVolume(), 320);
          }).catch(() => {
            bgmStatus = 'blocked';
          });
        }
      } else {
        fadeVolumeTo(getTargetBgmVolume(), 240);
      }
      return;
    }

    const switchNow = () => {
      if (checkHidden()) {
        pausedForBackground = true;
        el.volume = 0;
        el.pause();
        bgmStatus = 'idle';
        return;
      }
      activeTrackId = trackId;
      el.dataset.src = nextSrc;
      el.src = nextSrc;
      el.loop = opts.loop !== undefined ? Boolean(opts.loop) : true;
      el.currentTime = 0;
      el.volume = 0;
      el.load();

      const p = el.play();
      if (p && typeof p.then === 'function') {
        p.then(() => {
          if (checkHidden()) {
            pausedForBackground = true;
            el.volume = 0;
            el.pause();
            bgmStatus = 'idle';
            return;
          }
          bgmStatus = 'playing';
          fadeVolumeTo(getTargetBgmVolume(), 420);
        }).catch(() => {
          bgmStatus = 'blocked';
        });
      }
    };

    if (!el.paused && el.volume > 0.02) {
      fadeVolumeTo(0, 220, switchNow);
    } else {
      switchNow();
    }
  }

  function playBgm(trackId, options) {
    desiredTrackId = trackId;
    if (!unlocked) {
      // Remember requested track; start automatically on first user gesture.
      return;
    }
    startBgmPlayback(trackId, options);
  }

  function stopBgm() {
    pausedForBackground = false;
    if (!bgmEl) return;
    fadeVolumeTo(0, 200, () => {
      bgmEl.pause();
      activeTrackId = null;
      bgmStatus = 'idle';
    });
  }

  function syncBgmSettings() {
    const s = getState();
    if (!bgmEl && !unlocked) return;
    if (s.muted || !s.bgmEnabled) {
      if (bgmEl && !bgmEl.paused) {
        fadeVolumeTo(0, 160, () => {
          bgmEl.pause();
          bgmStatus = 'idle';
        });
      }
    } else if (unlocked && desiredTrackId) {
      startBgmPlayback(desiredTrackId);
    }
  }

  function duckBgm(factor, durationMs) {
    if (duckTimer) {
      clearTimeout(duckTimer);
      duckTimer = null;
    }
    duckFactor = Math.min(1, Math.max(0.15, factor));
    if (bgmEl && !bgmEl.paused) {
      fadeVolumeTo(getTargetBgmVolume(), 140);
    }
    if (durationMs && durationMs > 0) {
      duckTimer = setTimeout(() => {
        duckFactor = 1.0;
        if (bgmEl && !bgmEl.paused) {
          fadeVolumeTo(getTargetBgmVolume(), 380);
        }
        duckTimer = null;
      }, durationMs);
    }
  }

  function getBgmInfo() {
    const meta = getTrackMeta(activeTrackId || desiredTrackId);
    return {
      trackId: activeTrackId || desiredTrackId,
      title: meta ? meta.title : '—',
      file: meta ? `${meta.file}.ogg` : '',
      status: bgmStatus,
      oggSupported: isOggSupported()
    };
  }

  // ---------- Web Audio API SE Synthesizer ----------
  function ensureContext() {
    if (getState().muted) return null;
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
    if (!document.hidden && document.visibilityState !== 'hidden') {
      isBackgrounded = false;
    }
    const wasUnlocked = unlocked;
    unlocked = true;
    ensureContext();
    if (!checkHidden() && (!wasUnlocked || (bgmEl && bgmEl.paused && bgmStatus === 'blocked'))) {
      if (desiredTrackId && !getState().muted && getState().bgmEnabled) {
        startBgmPlayback(desiredTrackId);
      }
    }
  }

  function playTone(freq, duration, options) {
    const scale = getSeScale();
    if (scale <= 0) return;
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

    const peak = (opts.volume !== undefined ? opts.volume : 0.14) * scale;
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(Math.max(0.0001, peak), now + (opts.attack || 0.01));
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  function playNoiseBurst(duration, delay, filterFreq, volume) {
    const scale = getSeScale();
    if (scale <= 0) return;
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
    gain.gain.setValueAtTime(Math.max(0.0001, (volume || 0.12) * scale), now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ac.destination);
    src.start(now);
  }

  function pauseForBackground() {
    isBackgrounded = true;
    stopFade();
    if (duckTimer) {
      clearTimeout(duckTimer);
      duckTimer = null;
    }
    duckFactor = 1.0;

    if (bgmEl) {
      if (!bgmEl.paused) {
        pausedForBackground = true;
      }
      bgmEl.volume = 0;
      bgmEl.pause();
      bgmStatus = 'idle';
    }

    if (ctx && ctx.state === 'running') {
      ctx.suspend().catch(() => {});
    }
  }

  function resumeFromBackground() {
    if (document.hidden || document.visibilityState === 'hidden') {
      return;
    }
    isBackgrounded = false;

    const s = getState();
    if (ctx && ctx.state === 'suspended' && !s.muted) {
      ctx.resume().catch(() => {});
    }

    if (pausedForBackground && unlocked && !s.muted && s.bgmEnabled && desiredTrackId) {
      pausedForBackground = false;
      startBgmPlayback(desiredTrackId);
    }
  }

  function handleVisibilityChange() {
    if (document.hidden || document.visibilityState === 'hidden') {
      pauseForBackground();
    } else {
      resumeFromBackground();
    }
  }

  // Stop BGM & suspend Web Audio on tab switch, app switch, minimize, window blur, or navigation away
  document.addEventListener('visibilitychange', handleVisibilityChange);
  document.addEventListener('webkitvisibilitychange', handleVisibilityChange);
  document.addEventListener('freeze', pauseForBackground);
  document.addEventListener('resume', resumeFromBackground);
  window.addEventListener('pagehide', pauseForBackground);
  window.addEventListener('pageshow', resumeFromBackground);
  window.addEventListener('beforeunload', pauseForBackground);
  window.addEventListener('blur', pauseForBackground);
  window.addEventListener('focus', resumeFromBackground);

  return {
    unlock,
    playBgm,
    stopBgm,
    syncBgmSettings,
    duckBgm,
    getBgmInfo,
    isOggSupported,

    tap() {
      playTone(680, 0.06, { type: 'triangle', endFreq: 420, volume: 0.09 });
    },

    coin() {
      playTone(987.77, 0.12, { type: 'sine', volume: 0.12 });
      playTone(1318.51, 0.24, { type: 'sine', delay: 0.08, volume: 0.13 });
    },

    shakeRattle() {
      duckBgm(0.45, 1100);
      const hits = [0.0, 0.09, 0.18, 0.27, 0.36, 0.45, 0.56, 0.67, 0.78];
      hits.forEach((t, idx) => {
        const pitch = 950 + (idx % 3) * 260 + Math.random() * 140;
        playNoiseBurst(0.055, t, pitch, 0.11);
        playTone(420 + Math.random() * 180, 0.04, { type: 'square', delay: t, volume: 0.025 });
      });
    },

    reveal(rankId) {
      duckBgm(0.32, 1300);
      if (rankId === 'daikichi') {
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
        playTone(110, 0.45, { type: 'sine', endFreq: 55, volume: 0.2 });
        playTone(349.23, 0.25, { type: 'sawtooth', delay: 0.12, volume: 0.04 });
        playTone(261.63, 0.55, { type: 'triangle', delay: 0.28, volume: 0.1 });
      }
    },

    bell() {
      duckBgm(0.4, 900);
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
    },

    // ---------- Mochitsuki SE ----------
    mochiPound(combo) {
      const boost = Math.min(1.35, 1 + (combo || 0) * 0.008);
      // Warm deep wooden mortar + heavy mochi thud
      playTone(138 * boost, 0.13, { type: 'sine', endFreq: 52, volume: 0.24 });
      playTone(220 * boost, 0.07, { type: 'triangle', endFreq: 95, volume: 0.11 });
      playNoiseBurst(0.055, 0, 520, 0.09);
    },

    mochiFlip(combo) {
      const boost = Math.min(1.32, 1 + (combo || 0) * 0.008);
      // Crisp wet slap + cheerful "hai!" high accent
      playNoiseBurst(0.045, 0, 1750, 0.095);
      playTone(620 * boost, 0.075, { type: 'triangle', endFreq: 780 * boost, volume: 0.11 });
    },

    mochiPerfect() {
      playTone(1046.5, 0.09, { type: 'sine', volume: 0.08 });
      playTone(1318.51, 0.14, { type: 'sine', delay: 0.04, volume: 0.07 });
    },

    mochiBonk() {
      duckBgm(0.45, 450);
      // Comic collision "GOTSUN!"
      playTone(260, 0.16, { type: 'sawtooth', endFreq: 85, volume: 0.16 });
      playTone(190, 0.22, { type: 'square', delay: 0.04, endFreq: 68, volume: 0.09 });
      playNoiseBurst(0.11, 0, 900, 0.14);
    },

    mochiCountdown() {
      playTone(587.33, 0.12, { type: 'triangle', volume: 0.13 });
    },

    mochiGo() {
      playTone(880, 0.18, { type: 'triangle', volume: 0.16 });
      playTone(1174.66, 0.34, { type: 'triangle', delay: 0.06, volume: 0.16 });
    },

    mochiFever() {
      [587.33, 783.99, 987.77, 1174.66].forEach((f, i) => {
        playTone(f, 0.22, { type: 'triangle', delay: i * 0.045, volume: 0.1 });
      });
    },

    mochiFinish() {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
        playTone(f, 0.34, { type: 'triangle', delay: i * 0.08, volume: 0.13 });
      });
    },

    // ---------- Fukuwarai SE ----------
    fukuPickup() {
      playTone(540, 0.065, { type: 'sine', endFreq: 760, volume: 0.11 });
    },

    fukuDrop() {
      playTone(280, 0.085, { type: 'triangle', endFreq: 165, volume: 0.13 });
      playNoiseBurst(0.035, 0, 880, 0.06);
    },

    fukuRotate() {
      playTone(820, 0.045, { type: 'square', endFreq: 600, volume: 0.05 });
    },

    fukuReveal(score) {
      duckBgm(0.32, 1300);
      // Drum roll ta-da!
      playNoiseBurst(0.07, 0.0, 420, 0.12);
      playNoiseBurst(0.07, 0.1, 520, 0.13);
      playNoiseBurst(0.09, 0.2, 680, 0.14);
      if (score >= 80) {
        [587.33, 739.99, 880.0, 1174.66].forEach((f, i) => {
          playTone(f, 0.42, { type: 'triangle', delay: 0.28 + i * 0.08, volume: 0.14 });
        });
      } else {
        // Playful comedic reveal chime
        playTone(523.25, 0.22, { type: 'triangle', delay: 0.28, volume: 0.13 });
        playTone(622.25, 0.22, { type: 'triangle', delay: 0.42, volume: 0.13 });
        playTone(466.16, 0.38, { type: 'triangle', delay: 0.56, volume: 0.13 });
      }
    },

    // ---------- Daruma Otoshi SE ----------
    darumaSwing() {
      playNoiseBurst(0.06, 0, 720, 0.08);
    },

    darumaSkoon(isPerfect) {
      // Crisp wooden "SKOON!" whack + hollow clack
      playTone(isPerfect ? 640 : 480, 0.085, { type: 'triangle', endFreq: isPerfect ? 1040 : 720, volume: 0.19 });
      playTone(210, 0.09, { type: 'sine', endFreq: 85, volume: 0.22 });
      playNoiseBurst(0.065, 0.01, isPerfect ? 1850 : 1400, 0.13);
      if (isPerfect) {
        playTone(1174.66, 0.18, { type: 'sine', delay: 0.05, volume: 0.11 });
        playTone(1567.98, 0.24, { type: 'sine', delay: 0.1, volume: 0.09 });
      }
    },

    darumaLand() {
      // Soft wooden block landing thud
      playTone(165, 0.07, { type: 'sine', endFreq: 75, volume: 0.14 });
    },

    darumaWobble() {
      playTone(300, 0.12, { type: 'sawtooth', endFreq: 210, volume: 0.08 });
      playTone(240, 0.16, { type: 'triangle', delay: 0.08, endFreq: 170, volume: 0.09 });
    },

    darumaCrash() {
      duckBgm(0.3, 1200);
      // Tumble crash "GASHAAN!"
      playNoiseBurst(0.18, 0.0, 620, 0.2);
      playTone(180, 0.14, { type: 'square', endFreq: 60, volume: 0.14 });
      playTone(140, 0.2, { type: 'triangle', delay: 0.09, endFreq: 52, volume: 0.18 });
      playNoiseBurst(0.14, 0.15, 1100, 0.13);
      playTone(110, 0.28, { type: 'sine', delay: 0.22, endFreq: 48, volume: 0.16 });
    },

    darumaClear() {
      duckBgm(0.3, 1600);
      [587.33, 659.25, 783.99, 987.77, 1174.66].forEach((f, i) => {
        playTone(f, 0.42, { type: 'triangle', delay: i * 0.08, volume: 0.14 });
      });
    },

    // ---------- Takoage SE ----------
    takoLift() {
      playNoiseBurst(0.055, 0, 1250, 0.05);
      playTone(420, 0.075, { type: 'sine', endFreq: 560, volume: 0.06 });
    },

    takoItem(isOtoshidama) {
      if (isOtoshidama) {
        playTone(987.77, 0.11, { type: 'triangle', volume: 0.13 });
        playTone(1318.51, 0.22, { type: 'triangle', delay: 0.06, volume: 0.14 });
      } else {
        playTone(783.99, 0.1, { type: 'sine', endFreq: 1046.5, volume: 0.11 });
      }
    },

    takoBoost() {
      // Shimmering "ta-ko ta-ko a-ga-re~" chime
      [523.25, 659.25, 783.99, 987.77, 1174.66].forEach((f, i) => {
        playTone(f, 0.28, { type: 'triangle', delay: i * 0.065, volume: 0.12 });
      });
    },

    takoWind() {
      playNoiseBurst(0.32, 0, 680, 0.085);
    },

    takoHit() {
      // Crow caw / wire buzz bonk
      playTone(340, 0.14, { type: 'sawtooth', endFreq: 150, volume: 0.13 });
      playNoiseBurst(0.1, 0, 760, 0.12);
    },

    takoCrash() {
      duckBgm(0.3, 1200);
      playTone(360, 0.38, { type: 'triangle', endFreq: 95, volume: 0.16 });
      playNoiseBurst(0.16, 0.06, 520, 0.14);
    },

    // ---------- Hanetsuki SE ----------
    haneHit(rally) {
      const pitch = Math.min(1.4, 1 + (rally || 0) * 0.025);
      // Iconic wooden "KAN!" clack of hagoita hitting mukuroji seed
      playTone(720 * pitch, 0.065, { type: 'triangle', endFreq: 520 * pitch, volume: 0.18 });
      playTone(1480 * pitch, 0.035, { type: 'square', endFreq: 920 * pitch, volume: 0.04 });
      playNoiseBurst(0.035, 0, 2200, 0.11);
    },

    haneSmash() {
      // Punchy fiery "PAAN!!" smash
      playTone(220, 0.1, { type: 'sine', endFreq: 72, volume: 0.24 });
      playTone(1046.5, 0.12, { type: 'triangle', endFreq: 660, volume: 0.18 });
      playNoiseBurst(0.075, 0, 2600, 0.16);
      playTone(1567.98, 0.16, { type: 'sine', delay: 0.04, volume: 0.09 });
    },

    haneServe() {
      playTone(587.33, 0.09, { type: 'triangle', endFreq: 880, volume: 0.12 });
    },

    haneJump() {
      playTone(280, 0.14, { type: 'sine', endFreq: 760, volume: 0.11 });
    },

    haneWhiff() {
      playNoiseBurst(0.08, 0, 980, 0.08);
      playTone(260, 0.09, { type: 'triangle', endFreq: 140, volume: 0.05 });
    },

    haneInk() {
      duckBgm(0.35, 1100);
      // Comedic "PETA!" sumi brush slap
      playNoiseBurst(0.09, 0, 620, 0.14);
      playTone(340, 0.13, { type: 'sawtooth', endFreq: 130, volume: 0.1 });
      playTone(240, 0.18, { type: 'triangle', delay: 0.09, endFreq: 180, volume: 0.11 });
    },

    haneWin() {
      duckBgm(0.3, 1800);
      [587.33, 739.99, 880.0, 1174.66].forEach((f, i) => {
        playTone(f, 0.42, { type: 'triangle', delay: i * 0.085, volume: 0.15 });
      });
    },

    // ---------- Hyakunin Isshu & Bozu Mekuri SE ----------
    karutaSnap() {
      // Crisp "PASHI!" card slap on tatami
      playNoiseBurst(0.055, 0, 1950, 0.16);
      playTone(380, 0.06, { type: 'triangle', endFreq: 160, volume: 0.15 });
      playTone(987.77, 0.12, { type: 'sine', delay: 0.03, volume: 0.09 });
    },

    karutaMiss() {
      playTone(230, 0.14, { type: 'sawtooth', endFreq: 130, volume: 0.11 });
    },

    karutaFlip() {
      playNoiseBurst(0.045, 0, 1450, 0.09);
      playTone(540, 0.06, { type: 'sine', endFreq: 680, volume: 0.07 });
    },

    bozuDobon() {
      duckBgm(0.35, 1100);
      // Dramatic temple bell "GOOOON...!"
      playTone(130.81, 0.9, { type: 'sine', endFreq: 124, volume: 0.22 });
      playTone(261.63, 0.6, { type: 'triangle', volume: 0.09 });
      playNoiseBurst(0.12, 0.0, 520, 0.1);
    },

    himeJackpot() {
      duckBgm(0.35, 1200);
      // Sparkling koto glissando!
      [587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1567.98].forEach((f, i) => {
        playTone(f, 0.34, { type: 'triangle', delay: i * 0.05, volume: 0.11 });
      });
    },

    semimaruChime() {
      duckBgm(0.35, 1100);
      // Mysterious biwa chord
      playTone(220, 0.42, { type: 'sawtooth', endFreq: 215, volume: 0.07 });
      playTone(329.63, 0.48, { type: 'triangle', delay: 0.06, volume: 0.11 });
      playTone(440, 0.52, { type: 'triangle', delay: 0.12, volume: 0.11 });
    },

    // ---------- Sugoroku SE ----------
    diceRoll() {
      // Wooden dice tumbling rattle
      [0, 0.09, 0.18, 0.28, 0.39, 0.52, 0.68].forEach((t, i) => {
        playNoiseBurst(0.045, t, 1150 + (i % 3) * 280, 0.11 - i * 0.008);
        playTone(340 + (i % 2) * 110, 0.035, { type: 'triangle', delay: t, volume: 0.05 });
      });
    },

    sugoStep() {
      playTone(520, 0.05, { type: 'triangle', endFreq: 660, volume: 0.09 });
    },

    sugoGood() {
      [587.33, 783.99, 1046.5].forEach((f, i) => {
        playTone(f, 0.22, { type: 'triangle', delay: i * 0.06, volume: 0.12 });
      });
    },

    sugoBad() {
      playTone(320, 0.16, { type: 'sawtooth', endFreq: 180, volume: 0.09 });
      playTone(220, 0.28, { type: 'triangle', delay: 0.12, endFreq: 130, volume: 0.12 });
    },

    sugoBonus() {
      [659.25, 880, 1174.66, 1318.51].forEach((f, i) => {
        playTone(f, 0.26, { type: 'triangle', delay: i * 0.055, volume: 0.13 });
      });
    },

    sugoGoal() {
      duckBgm(0.3, 1800);
      [523.25, 659.25, 783.99, 1046.5, 1318.51].forEach((f, i) => {
        playTone(f, 0.44, { type: 'triangle', delay: i * 0.08, volume: 0.15 });
      });
    },

    // ---------- Komamawashi SE ----------
    komaPull(isMax) {
      playNoiseBurst(0.28, 0, isMax ? 2200 : 1400, 0.14);
      playTone(isMax ? 380 : 280, 0.34, { type: 'triangle', endFreq: isMax ? 1180 : 760, volume: 0.15 });
    },

    komaClang(power) {
      const p = Math.min(1.5, Math.max(0.5, power || 1));
      // Metallic beigoma clash "KAKIIN!!"
      playTone(1240 * p, 0.11, { type: 'square', endFreq: 760, volume: 0.09 });
      playTone(1860 * p, 0.16, { type: 'sine', endFreq: 1120, volume: 0.11 });
      playNoiseBurst(0.06, 0, 2600, 0.14 * Math.min(1.2, p));
    },

    komaDash() {
      playNoiseBurst(0.11, 0, 1500, 0.1);
      playTone(460, 0.12, { type: 'triangle', endFreq: 860, volume: 0.1 });
    },

    komaRingOut() {
      duckBgm(0.3, 1300);
      playTone(540, 0.18, { type: 'sawtooth', endFreq: 140, volume: 0.13 });
      playNoiseBurst(0.16, 0.04, 820, 0.16);
    },

    komaWobble() {
      playTone(190, 0.25, { type: 'triangle', endFreq: 120, volume: 0.12 });
    },

    // ---------- Kendama SE ----------
    kendamaToss() {
      playNoiseBurst(0.06, 0, 980, 0.08);
      playTone(260, 0.12, { type: 'sine', endFreq: 520, volume: 0.09 });
    },

    kendamaCup(combo) {
      // Crisp wooden "KATSU!" on cup landing
      const boost = Math.min(1.5, 1 + (combo || 0) * 0.035);
      playTone(620 * boost, 0.08, { type: 'triangle', endFreq: 420 * boost, volume: 0.16 });
      playTone(980 * boost, 0.11, { type: 'sine', delay: 0.015, volume: 0.09 });
      playNoiseBurst(0.045, 0, 1750, 0.12);
    },

    kendamaSpike() {
      // Glorious "KATCHIN!!" spike lock-in!
      duckBgm(0.32, 900);
      playTone(760, 0.09, { type: 'square', endFreq: 420, volume: 0.1 });
      playNoiseBurst(0.055, 0, 2300, 0.16);
      [783.99, 1046.5, 1318.51, 1567.98].forEach((f, i) => {
        playTone(f, 0.28, { type: 'triangle', delay: 0.04 + i * 0.045, volume: 0.13 });
      });
    },

    kendamaMiss() {
      // Loose wooden clack "kotun..."
      playTone(240, 0.1, { type: 'triangle', endFreq: 140, volume: 0.11 });
      playNoiseBurst(0.06, 0.05, 680, 0.08);
    },

    kendamaCombo(combo) {
      const notes = [523.25, 587.33, 659.25, 783.99, 880, 1046.5];
      const base = notes[(combo || 0) % notes.length];
      playTone(base, 0.2, { type: 'triangle', volume: 0.12 });
      playTone(base * 1.5, 0.22, { type: 'sine', delay: 0.05, volume: 0.09 });
    },

    // ---------- Ohajiki (Glass Marble) SE ----------
    ohajikiDraw() {
      playNoiseBurst(0.05, 0, 1600, 0.05);
    },

    ohajikiFlick() {
      playNoiseBurst(0.04, 0, 2200, 0.09);
      playTone(520, 0.08, { type: 'triangle', endFreq: 860, volume: 0.09 });
    },

    ohajikiClack(power) {
      // Sparkling translucent glass "KACHIN!"
      const p = Math.min(1.5, Math.max(0.55, power || 1));
      playTone(2150 * p, 0.09, { type: 'sine', endFreq: 1850 * p, volume: 0.14 });
      playTone(3420 * p, 0.12, { type: 'sine', delay: 0.006, endFreq: 2980 * p, volume: 0.08 });
      playNoiseBurst(0.025, 0, 3800, 0.08);
    },

    ohajikiGet() {
      [1046.5, 1318.51, 1567.98].forEach((f, i) => {
        playTone(f, 0.24, { type: 'sine', delay: i * 0.055, volume: 0.12 });
      });
    },

    ohajikiGate() {
      duckBgm(0.35, 900);
      [880, 1174.66, 1567.98, 2093.0].forEach((f, i) => {
        playTone(f, 0.3, { type: 'sine', delay: i * 0.05, volume: 0.12 });
      });
    },

    ohajikiFoul() {
      playTone(240, 0.14, { type: 'sawtooth', endFreq: 140, volume: 0.09 });
      playTone(170, 0.2, { type: 'triangle', delay: 0.08, endFreq: 110, volume: 0.11 });
    }
  };
})();
