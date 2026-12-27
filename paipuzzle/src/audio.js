/* Web Audio API 擬似効果音シンセサイザー */
(function (global) {
  'use strict';

  var PaiPuzzle = global.PaiPuzzle = global.PaiPuzzle || {};
  var STORAGE_KEY = 'paipuzzle_muted';

  var ctx = null;
  var muted = false;

  try {
    muted = global.localStorage.getItem(STORAGE_KEY) === '1';
  } catch (e) {
    muted = false;
  }

  function ensureContext() {
    if (ctx) {
      if (ctx.state === 'suspended') {
        try { ctx.resume(); } catch (e) {}
      }
      return ctx;
    }
    var AudioCtx = global.AudioContext || global.webkitAudioContext;
    if (!AudioCtx) return null;
    try {
      ctx = new AudioCtx();
    } catch (e) {
      ctx = null;
    }
    return ctx;
  }

  function unlock() {
    var c = ensureContext();
    if (!c) return;
    if (c.state === 'suspended') {
      try { c.resume(); } catch (e) {}
    }
  }

  function tone(freqStart, freqEnd, duration, type, volume, delay) {
    if (muted) return;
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
    gain.gain.linearRampToValueAtTime(volume || 0.14, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  function isMuted() { return muted; }

  function setMuted(val) {
    muted = !!val;
    try {
      global.localStorage.setItem(STORAGE_KEY, muted ? '1' : '0');
    } catch (e) {}
    return muted;
  }

  function toggleMute() {
    return setMuted(!muted);
  }

  /* 牌の選択（乾いた木のクリック感） */
  function playSelect() {
    tone(520, 310, 0.065, 'triangle', 0.13, 0);
    tone(1180, 900, 0.03, 'sine', 0.05, 0);
  }

  /* ペア消去（コンボで音階が上昇） */
  function playMatch(combo) {
    var step = Math.min(combo || 1, 8) - 1;
    var semitone = Math.pow(2, step / 12);
    tone(523.25 * semitone, 523.25 * semitone, 0.11, 'triangle', 0.14, 0);
    tone(659.25 * semitone, 659.25 * semitone, 0.13, 'triangle', 0.13, 0.055);
    tone(783.99 * semitone, 880 * semitone, 0.18, 'sine', 0.11, 0.11);
  }

  /* ミス・選択不可 */
  function playError() {
    tone(210, 150, 0.12, 'sawtooth', 0.07, 0);
    tone(160, 120, 0.14, 'triangle', 0.06, 0.06);
  }

  /* ヒント表示 */
  function playHint() {
    tone(880, 1174.66, 0.16, 'sine', 0.09, 0);
    tone(1174.66, 1318.51, 0.18, 'sine', 0.08, 0.1);
  }

  /* シャッフル */
  function playShuffle() {
    for (var i = 0; i < 4; i++) {
      tone(340 + i * 70, 260 + i * 40, 0.06, 'triangle', 0.08, i * 0.045);
    }
  }

  /* 1手戻す */
  function playUndo() {
    tone(480, 320, 0.09, 'sine', 0.1, 0);
  }

  /* クリアファンファーレ */
  function playClear() {
    var notes = [523.25, 659.25, 783.99, 1046.5];
    for (var i = 0; i < notes.length; i++) {
      tone(notes[i], notes[i], i === notes.length - 1 ? 0.55 : 0.16, 'triangle', 0.14, i * 0.095);
    }
    tone(1318.51, 1567.98, 0.45, 'sine', 0.08, 0.34);
  }

  PaiPuzzle.Audio = {
    unlock: unlock,
    isMuted: isMuted,
    setMuted: setMuted,
    toggleMute: toggleMute,
    playSelect: playSelect,
    playMatch: playMatch,
    playError: playError,
    playHint: playHint,
    playShuffle: playShuffle,
    playUndo: playUndo,
    playClear: playClear
  };
})(window);
