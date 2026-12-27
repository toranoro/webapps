/* src/stats.js — Persistent per-game statistics and settings in localStorage */
(function () {
  'use strict';
  const S = (window.Solitaire = window.Solitaire || {});

  const STATS_KEY = 'trumpsolitaire_stats_v1';
  const SETTINGS_KEY = 'trumpsolitaire_settings_v1';

  const DEFAULT_SETTINGS = {
    theme: 'green', // 'green' | 'navy' | 'wine'
    muted: false,
    autoMove: true,
    lastGame: 'klondike',
    options: {
      klondikeDraw: 1,       // 1 | 3
      spiderSuits: 1,        // 1 | 2 | 4
      spiderRelaxEmpty: false,
      golfWrap: true,        // true | false
      pyramidRedeals: 3,     // 1 | 3 | 0 (0 = unlimited)
      quadrilleDraw: 3,      // 1 | 3
      canfieldDraw: 3        // 1 | 3
    }
  };

  function safeRead(key) {
    try {
      const raw = window.localStorage.getItem(key);
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      return null;
    }
  }

  function safeWrite(key, value) {
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
    } catch (e) {
      // Ignore quota / private browsing errors
    }
  }

  let statsCache = safeRead(STATS_KEY) || {};
  let settingsCache = mergeSettings(safeRead(SETTINGS_KEY));

  function mergeSettings(saved) {
    const out = Object.assign({}, DEFAULT_SETTINGS, saved || {});
    out.options = Object.assign({}, DEFAULT_SETTINGS.options, (saved && saved.options) || {});
    return out;
  }

  function emptyStat() {
    return { played: 0, wins: 0, bestTime: null, bestMoves: null, streak: 0, bestStreak: 0 };
  }

  const stats = {
    getSettings() {
      return settingsCache;
    },
    saveSettings(patch) {
      settingsCache = mergeSettings(Object.assign({}, settingsCache, patch || {}));
      if (patch && patch.options) {
        settingsCache.options = Object.assign({}, settingsCache.options, patch.options);
      }
      safeWrite(SETTINGS_KEY, settingsCache);
      return settingsCache;
    },
    getOption(key, fallback) {
      return settingsCache.options && key in settingsCache.options
        ? settingsCache.options[key]
        : fallback;
    },
    setOption(key, value) {
      settingsCache.options[key] = value;
      safeWrite(SETTINGS_KEY, settingsCache);
    },
    getGameStats(gameId) {
      if (!statsCache[gameId]) statsCache[gameId] = emptyStat();
      return Object.assign(emptyStat(), statsCache[gameId]);
    },
    getAllStats() {
      return statsCache;
    },
    recordPlay(gameId) {
      const cur = stats.getGameStats(gameId);
      cur.played += 1;
      statsCache[gameId] = cur;
      safeWrite(STATS_KEY, statsCache);
    },
    recordWin(gameId, seconds, moves) {
      const cur = stats.getGameStats(gameId);
      cur.wins += 1;
      cur.streak += 1;
      if (cur.bestStreak < cur.streak) cur.bestStreak = cur.streak;
      if (cur.bestTime === null || seconds < cur.bestTime) cur.bestTime = seconds;
      if (cur.bestMoves === null || moves < cur.bestMoves) cur.bestMoves = moves;
      statsCache[gameId] = cur;
      safeWrite(STATS_KEY, statsCache);
    },
    recordAbandon(gameId) {
      const cur = stats.getGameStats(gameId);
      if (cur.streak > 0) {
        cur.streak = 0;
        statsCache[gameId] = cur;
        safeWrite(STATS_KEY, statsCache);
      }
    },
    resetAll() {
      statsCache = {};
      safeWrite(STATS_KEY, statsCache);
    }
  };

  S.stats = stats;
})();
