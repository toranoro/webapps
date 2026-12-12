/* KUKU QUEST - Save Data, Weak-Fact Tracker & Famicom Hiragana Password */
(function (global) {
  'use strict';

  const SAVE_KEY = 'kukuquest_save_v1';

  // 32 hiragana alphabet for 5-bit encoding ("ふっかつのじゅもん")
  const HIRAGANA_CHARS =
    'あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみ';

  function createDefaultSave() {
    return {
      version: 1,
      heroName: 'ゆうしゃ',
      level: 1,
      exp: 0,
      hp: 40,
      herbs: 3,
      unlockedDan: 1,
      clearedDans: [],
      infinityCleared: false,
      unlockAll: false,
      voiceEnabled: false,
      orderMode: 'order', // 'order' | 'shuffle'
      zukan: {}, // id -> { count, bestMs }
      weakStats: {}, // "a*b" -> { misses, slowCount, attempts }
      totalWins: 0,
      totalCrits: 0
    };
  }

  function loadSave() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return createDefaultSave();
      const parsed = JSON.parse(raw);
      return Object.assign(createDefaultSave(), parsed);
    } catch (_) {
      return createDefaultSave();
    }
  }

  function writeSave(state) {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(state));
      return true;
    } catch (_) {
      return false;
    }
  }

  function resetSave() {
    const fresh = createDefaultSave();
    writeSave(fresh);
    return fresh;
  }

  function recordResult(save, key, elapsedMs, isCorrect, isCrit) {
    if (!save.weakStats[key]) {
      save.weakStats[key] = { misses: 0, slowCount: 0, attempts: 0 };
    }
    const ws = save.weakStats[key];
    ws.attempts += 1;
    if (!isCorrect) {
      ws.misses += 1;
    } else {
      if (!isCrit && elapsedMs > 4000) {
        ws.slowCount += 1;
      } else if (isCrit && ws.misses > 0) {
        ws.misses = Math.max(0, ws.misses - 1);
      }
    }
  }

  function recordZukan(save, id, elapsedMs, isCorrect) {
    if (!isCorrect) return;
    if (!save.zukan[id]) {
      save.zukan[id] = { count: 0, bestMs: elapsedMs };
    }
    save.zukan[id].count += 1;
    if (elapsedMs < save.zukan[id].bestMs) {
      save.zukan[id].bestMs = elapsedMs;
    }
  }

  function getWeakProblems(save, limit = 9) {
    const entries = Object.entries(save.weakStats || {})
      .map(([k, v]) => {
        const [a, b] = k.split('x').map(Number);
        const score = (v.misses || 0) * 3 + (v.slowCount || 0);
        return { a, b, score };
      })
      .filter((e) => e.a >= 1 && e.b >= 1 && e.score > 0)
      .sort((x, y) => y.score - x.score);
    return entries.slice(0, limit);
  }

  // Encode core RPG progress into a 12-char Famicom Hiragana Password
  // Bit layout (55 bits -> 11 chars + 1 checksum char = 12 chars):
  // level (6 bits: 1..63), unlockedDan (4 bits: 1..9), clearedMask (9 bits),
  // infinityCleared (1 bit), herbs (4 bits: 0..15), exp (12 bits: 0..4095),
  // totalWins (12 bits: 0..4095), salt (7 bits)
  function encodePassword(save) {
    const lv = Math.max(1, Math.min(63, save.level || 1));
    const ud = Math.max(1, Math.min(9, save.unlockedDan || 1));
    let mask = 0;
    (save.clearedDans || []).forEach((d) => {
      if (d >= 1 && d <= 9) mask |= (1 << (d - 1));
    });
    const inf = save.infinityCleared ? 1 : 0;
    const herbs = Math.max(0, Math.min(15, save.herbs || 0));
    const exp = Math.max(0, Math.min(4095, save.exp || 0));
    const wins = Math.max(0, Math.min(4095, save.totalWins || 0));

    // Pack into 11 5-bit numbers
    const words = [
      lv & 31,
      ((lv >> 5) & 1) | ((ud & 15) << 1),
      mask & 31,
      ((mask >> 5) & 15) | (inf << 4),
      (herbs & 15) | ((exp & 1) << 4),
      (exp >> 1) & 31,
      (exp >> 6) & 31,
      ((exp >> 11) & 1) | ((wins & 15) << 1),
      (wins >> 4) & 31,
      ((wins >> 9) & 7) | ((lv ^ ud ^ mask) & 3) << 3,
      (lv + ud * 3 + mask + inf * 7) & 31
    ];
    let sum = 7;
    words.forEach((w, i) => {
      sum = (sum + w * (i + 3)) & 31;
    });
    words.push(sum);

    const chars = words.map((w) => HIRAGANA_CHARS[w & 31]);
    return `${chars.slice(0, 4).join('')} ${chars.slice(4, 8).join('')} ${chars.slice(8, 12).join('')}`;
  }

  function decodePassword(input) {
    const clean = (input || '').replace(/[\s　\-]+/g, '');
    if (clean.length !== 12) return null;
    const words = [];
    for (let i = 0; i < 12; i++) {
      const idx = HIRAGANA_CHARS.indexOf(clean[i]);
      if (idx === -1) return null;
      words.push(idx);
    }
    let sum = 7;
    for (let i = 0; i < 11; i++) {
      sum = (sum + words[i] * (i + 3)) & 31;
    }
    if (sum !== words[11]) return null;

    const lv = (words[0] & 31) | ((words[1] & 1) << 5);
    const ud = (words[1] >> 1) & 15;
    const mask = (words[2] & 31) | ((words[3] & 15) << 5);
    const inf = (words[3] >> 4) & 1;
    const herbs = words[4] & 15;
    const exp = ((words[4] >> 4) & 1) | (words[5] << 1) | (words[6] << 6) | ((words[7] & 1) << 11);
    const wins = ((words[7] >> 1) & 15) | (words[8] << 4) | ((words[9] & 7) << 9);

    if (lv < 1 || ud < 1 || ud > 9) return null;
    const clearedDans = [];
    for (let d = 1; d <= 9; d++) {
      if (mask & (1 << (d - 1))) clearedDans.push(d);
    }
    return {
      level: lv,
      unlockedDan: ud,
      clearedDans,
      infinityCleared: inf === 1,
      herbs,
      exp,
      totalWins: wins
    };
  }

  global.KukuStorage = {
    createDefaultSave,
    loadSave,
    writeSave,
    resetSave,
    recordResult,
    recordZukan,
    getWeakProblems,
    encodePassword,
    decodePassword,
    HIRAGANA_CHARS
  };
})(window);
