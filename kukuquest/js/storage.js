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
      shopUpgrades: { sword: 0, charm: 0, mpring: 0, crown: 0, mirrorCrown: 0 },
      goddessBlessed: false,
      currentDan: 1,
      unlockedDan: 1,
      clearedDans: [],
      infinityCleared: false,
      uraSeals: 0,
      uraFallLockDan: 0,
      uraFallDefeatedSubs: [],
      uraCleared: false,
      mirrorCrown: false,
      uraClearedDate: '',
      playerName: '',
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
      const merged = Object.assign(createDefaultSave(), parsed);
      merged.shopUpgrades = Object.assign(
        { sword: 0, charm: 0, mpring: 0, crown: 0, mirrorCrown: 0 },
        parsed.shopUpgrades || {}
      );
      if (merged.mirrorCrown) merged.shopUpgrades.mirrorCrown = 1;
      if (!Array.isArray(merged.uraFallDefeatedSubs)) merged.uraFallDefeatedSubs = [];
      return merged;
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
  const DEVICE_KEY = 'kukuquest_device_id_v1';

  function getDeviceId() {
    try {
      let id = localStorage.getItem(DEVICE_KEY);
      if (!id || !/^[0-9A-F]{8}$/.test(id)) {
        if (global.crypto && typeof global.crypto.getRandomValues === 'function') {
          const buf = new Uint32Array(1);
          global.crypto.getRandomValues(buf);
          id = buf[0].toString(16).toUpperCase().padStart(8, '0');
        } else {
          id = Math.floor(Math.random() * 0xFFFFFFFF).toString(16).toUpperCase().padStart(8, '0');
        }
        localStorage.setItem(DEVICE_KEY, id);
      }
      return id;
    } catch (_) {
      return 'LOCAL001';
    }
  }

  function getDeviceTag() {
    return getDeviceId().slice(0, 4);
  }

  function deviceHash5(seed = 0) {
    const id = getDeviceId();
    let h = (2166136261 ^ seed) >>> 0;
    for (let i = 0; i < id.length; i++) {
      h ^= id.charCodeAt(i);
      h = Math.imul(h, 16777619) >>> 0;
    }
    return h & 31;
  }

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
      (lv + ud * 3 + mask + inf * 7 + clsIdx * 5 + deviceHash5(2)) & 31
    ];
    let sum = (7 + deviceHash5(1)) & 31;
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

  function parsePasswordWords(input, expectedLen = 12) {
    const raw = (input || '').trim();
    const stripSep = /[\s\u3000\-‐‑‒–—―−ー_・.,'`]+/g;
    const hiraClean = raw.replace(stripSep, '');
    if (hiraClean.length === expectedLen) {
      const words = [];
      let allHira = true;
      for (let i = 0; i < expectedLen; i++) {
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
    while (pos < roma.length && words.length < expectedLen + 1) {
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
    return words.length === expectedLen && pos === roma.length ? words : null;
  }

  function decodePassword(input) {
    const words = parsePasswordWords(input, 12);
    if (!words || words.length !== 12) return null;
    let sum = (7 + deviceHash5(1)) & 31;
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
    const expectedGuard = (lv + ud * 3 + mask + inf * 7 + clsIdx * 5 + deviceHash5(2)) & 31;
    if (words[10] !== expectedGuard) return null;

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

  // Dedicated 16-char (4-4-4-4) Ura World Password — completely separate from main-story 12-char spell!
  const URA_MAGIC = 21; // 0b10101 header marker
  function encodeUraPassword(save, lang = 'ja') {
    const lv = Math.max(1, Math.min(63, save.level || 1));
    const clsIdx = Math.max(0, CLASS_ORDER.indexOf(save.heroClass || 'hero'));
    const uraSeals = Math.max(0, Math.min(6, save.uraSeals || 0));
    const lockDan = (save.uraFallLockDan >= 6 && save.uraFallLockDan <= 9) ? save.uraFallLockDan : 0;
    const uraClr = save.uraCleared ? 1 : 0;
    const mCrown = save.mirrorCrown ? 1 : 0;
    let fallMask = 0;
    (save.uraFallDefeatedSubs || []).forEach((s) => {
      if (s >= 1 && s <= 8) fallMask |= (1 << (s - 1));
    });
    const herbs = Math.max(0, Math.min(15, save.herbs || 0));
    const up = save.shopUpgrades || {};
    const crown = up.crown ? 1 : 0;
    const sword = Math.max(0, Math.min(5, up.sword || 0));
    const charm = Math.max(0, Math.min(3, up.charm || 0));
    const mpring = Math.max(0, Math.min(3, up.mpring || 0));
    const goldB = Math.max(0, Math.min(63, Math.floor((save.gold || 0) / 50)));

    const words = [
      URA_MAGIC,
      lv & 31,
      ((lv >> 5) & 1) | ((clsIdx & 3) << 1) | ((uraSeals & 3) << 3),
      ((uraSeals >> 2) & 1) | ((lockDan & 15) << 1),
      (uraClr & 1) | ((mCrown & 1) << 1) | ((fallMask & 7) << 2),
      (fallMask >> 3) & 31,
      (herbs & 15) | ((crown & 1) << 4),
      (sword & 7) | ((charm & 3) << 3),
      (mpring & 3) | ((goldB & 7) << 2),
      (goldB >> 3) & 7,
      ((lv + uraSeals * 5 + lockDan * 7 + fallMask + clsIdx * 3) & 31),
      ((sword * 3 + charm * 5 + mpring * 7 + crown * 11 + uraClr * 13 + goldB) & 31),
      (herbs + uraSeals * 2 + lockDan * 3 + 9) & 31,
      (URA_MAGIC ^ lv ^ fallMask ^ uraSeals) & 31
    ];
    let sum1 = (19 + deviceHash5(3)) & 31;
    let sum2 = (11 ^ deviceHash5(4)) & 31;
    words.forEach((w, i) => {
      sum1 = (sum1 + w * (i + 5)) & 31;
      sum2 = (sum2 ^ ((w + i * 3) & 31)) & 31;
    });
    words.push(sum1, sum2);

    if (lang === 'en') {
      const syls = words.map((w) => ROMAJI_SYLLABLES[w & 31]);
      return `${syls.slice(0, 4).join('-')}  ${syls.slice(4, 8).join('-')}  ${syls.slice(8, 12).join('-')}  ${syls.slice(12, 16).join('-')}`;
    }
    const chars = words.map((w) => HIRAGANA_CHARS[w & 31]);
    return `${chars.slice(0, 4).join('')} ${chars.slice(4, 8).join('')} ${chars.slice(8, 12).join('')} ${chars.slice(12, 16).join('')}`;
  }

  function decodeUraPassword(input) {
    const words = parsePasswordWords(input, 16);
    if (!words || words.length !== 16) return null;
    if (words[0] !== URA_MAGIC) return null;
    let sum1 = (19 + deviceHash5(3)) & 31;
    let sum2 = (11 ^ deviceHash5(4)) & 31;
    for (let i = 0; i < 14; i++) {
      sum1 = (sum1 + words[i] * (i + 5)) & 31;
      sum2 = (sum2 ^ ((words[i] + i * 3) & 31)) & 31;
    }
    if (sum1 !== words[14] || sum2 !== words[15]) return null;

    const lv = (words[1] & 31) | ((words[2] & 1) << 5);
    const clsIdx = (words[2] >> 1) & 3;
    const uraSeals = ((words[2] >> 3) & 3) | ((words[3] & 1) << 2);
    const lockDan = (words[3] >> 1) & 15;
    const uraClr = words[4] & 1;
    const mCrown = (words[4] >> 1) & 1;
    const fallMask = ((words[4] >> 2) & 7) | ((words[5] & 31) << 3);
    const herbs = words[6] & 15;
    const crown = (words[6] >> 4) & 1;
    const sword = words[7] & 7;
    const charm = (words[7] >> 3) & 3;
    const mpring = words[8] & 3;
    const goldB = ((words[8] >> 2) & 7) | ((words[9] & 7) << 3);

    if (lv < 1 || uraSeals > 6 || (lockDan !== 0 && (lockDan < 6 || lockDan > 9))) return null;
    const uraFallDefeatedSubs = [];
    for (let s = 1; s <= 8; s++) {
      if (fallMask & (1 << (s - 1))) uraFallDefeatedSubs.push(s);
    }
    return {
      heroClass: CLASS_ORDER[clsIdx] || 'hero',
      heroChosen: true,
      level: lv,
      infinityCleared: true,
      unlockedDan: 10,
      clearedDans: [1, 2, 3, 4, 5, 6, 7, 8, 9],
      uraSeals,
      uraFallLockDan: lockDan,
      uraFallDefeatedSubs,
      uraCleared: uraClr === 1,
      mirrorCrown: mCrown === 1,
      currentDan: lockDan ? lockDan : 11,
      herbs,
      gold: goldB * 50,
      shopUpgrades: { sword, charm, mpring, crown, mirrorCrown: mCrown ? 1 : 0 }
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
    encodeUraPassword,
    decodeUraPassword,
    getDeviceTag,
    HIRAGANA_CHARS,
    ROMAJI_SYLLABLES
  };
})(window);
