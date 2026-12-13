/* KUKU QUEST - Save Data, Weak-Fact Tracker & Famicom Hiragana Password */
(function (global) {
  'use strict';

  const SAVE_KEY = 'kukuquest_save_v2';

  const HIRAGANA_CHARS =
    'あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみ';

  const ROMAJI_SYLLABLES = [
    'a', 'i', 'u', 'e', 'o',
    'ka', 'ki', 'ku', 'ke', 'ko',
    'sa', 'shi', 'su', 'se', 'so',
    'ta', 'chi', 'tsu', 'te', 'to',
    'na', 'ni', 'nu', 'ne', 'no',
    'ha', 'hi', 'fu', 'he', 'ho',
    'ma', 'mi'
  ];

  // Alias map (Kunrei/Hepburn) -> index 0..31, sorted longest-first for greedy parsing
  const ROMAJI_TOKENS = (() => {
    const pairs = ROMAJI_SYLLABLES.map((syl, idx) => [syl, idx]);
    pairs.push(['si', 11], ['ti', 16], ['tu', 17], ['hu', 27]);
    return pairs.sort((a, b) => b[0].length - a[0].length);
  })();

  function createDefaultSave() {
    return {
      version: 2,
      heroClass: 'hero',
      heroChosen: false,
      level: 1,
      exp: 0,
      hp: 42,
      mp: 14,
      herbs: 3,
      mpPotions: 2,
      gold: 30,
      shopUpgrades: { sword: 0, charm: 0, mpring: 0, crown: 0 },
      goddessBlessed: false,
      currentDan: 1,
      unlockedDan: 1,
      clearedDans: [],
      infinityCleared: false,
      unlockAll: false,
      orderMode: 'order',
      zukan: {},
      weakStats: {},
      totalWins: 0,
      totalCrits: 0,
      playMinutesToday: 0,
      lastPlayDate: ''
    };
  }

  function loadSave() {
    try {
      const raw = localStorage.getItem(SAVE_KEY) || localStorage.getItem('kukuquest_save_v1');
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

  const CLASS_ORDER = ['hero', 'knight', 'mage', 'thief'];

  function encodePassword(save, lang = 'ja') {
    const lv = Math.max(1, Math.min(63, save.level || 1));
    const ud = Math.max(1, Math.min(10, save.unlockedDan || 1));
    let mask = 0;
    (save.clearedDans || []).forEach((d) => {
      if (d >= 1 && d <= 9) mask |= (1 << (d - 1));
    });
    const inf = save.infinityCleared ? 1 : 0;
    const herbs = Math.max(0, Math.min(15, save.herbs || 0));
    const exp = Math.max(0, Math.min(4095, save.exp || 0));
    const wins = Math.max(0, Math.min(4095, save.totalWins || 0));
    const clsIdx = Math.max(0, CLASS_ORDER.indexOf(save.heroClass || 'hero'));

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
      ((wins >> 9) & 7) | ((clsIdx & 3) << 3),
      (lv + ud * 3 + mask + inf * 7 + clsIdx * 5) & 31
    ];
    let sum = 7;
    words.forEach((w, i) => {
      sum = (sum + w * (i + 3)) & 31;
    });
    words.push(sum);

    if (lang === 'en') {
      const syls = words.map((w) => ROMAJI_SYLLABLES[w & 31]);
      return `${syls.slice(0, 4).join('-')}  ${syls.slice(4, 8).join('-')}  ${syls.slice(8, 12).join('-')}`;
    }

    const chars = words.map((w) => HIRAGANA_CHARS[w & 31]);
    return `${chars.slice(0, 4).join('')} ${chars.slice(4, 8).join('')} ${chars.slice(8, 12).join('')}`;
  }

  function parsePasswordWords(input) {
    const raw = (input || '').trim();
    const stripSep = /[\s\u3000\-‐‑‒–—―−ー_・.,'`]+/g;
    const hiraClean = raw.replace(stripSep, '');
    if (hiraClean.length === 12) {
      const words = [];
      let allHira = true;
      for (let i = 0; i < 12; i++) {
        const idx = HIRAGANA_CHARS.indexOf(hiraClean[i]);
        if (idx === -1) { allHira = false; break; }
        words.push(idx);
      }
      if (allHira) return words;
    }

    // Try Romaji syllable parsing (case-insensitive, spaces/hyphens completely optional!)
    const roma = raw.toLowerCase().replace(stripSep, '');
    if (!roma || !/^[a-z]+$/.test(roma)) return null;
    const words = [];
    let pos = 0;
    while (pos < roma.length && words.length < 13) {
      let matched = false;
      for (let t = 0; t < ROMAJI_TOKENS.length; t++) {
        const [tok, idx] = ROMAJI_TOKENS[t];
        if (roma.startsWith(tok, pos)) {
          words.push(idx);
          pos += tok.length;
          matched = true;
          break;
        }
      }
      if (!matched) return null;
    }
    return words.length === 12 && pos === roma.length ? words : null;
  }

  function decodePassword(input) {
    const words = parsePasswordWords(input);
    if (!words || words.length !== 12) return null;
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
    const clsIdx = (words[9] >> 3) & 3;

    if (lv < 1 || ud < 1 || ud > 10) return null;
    const clearedDans = [];
    for (let d = 1; d <= 9; d++) {
      if (mask & (1 << (d - 1))) clearedDans.push(d);
    }
    return {
      heroClass: CLASS_ORDER[clsIdx] || 'hero',
      heroChosen: true,
      level: lv,
      currentDan: ud,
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
    HIRAGANA_CHARS,
    ROMAJI_SYLLABLES
  };
})(window);
