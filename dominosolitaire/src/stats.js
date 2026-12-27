/* Domino Solitaire — localStorage Settings & Per-Game Statistics */
(function (App) {
  'use strict';

  var SETTINGS_KEY = 'domino_solitaire_v1_settings';
  var STATS_KEY = 'domino_solitaire_v1_stats';

  var DEFAULT_SETTINGS = {
    theme: 'felt',
    highlight: true,
    muted: false,
    colorPips: true,
    pairsMode: 'sum12'
  };

  function emptyStat() {
    return {
      plays: 0,
      wins: 0,
      bestTime: null,
      highScore: 0,
      bestRemaining: null,
      maxCombo: 0
    };
  }

  function safeRead(key, fallback) {
    try {
      var raw = window.localStorage.getItem(key);
      if (!raw) return fallback;
      var parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' ? parsed : fallback;
    } catch (e) {
      return fallback;
    }
  }

  function safeWrite(key, value) {
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
    } catch (e) {}
  }

  function getSettings() {
    var stored = safeRead(SETTINGS_KEY, {});
    var merged = {};
    for (var k in DEFAULT_SETTINGS) {
      merged[k] = stored[k] !== undefined ? stored[k] : DEFAULT_SETTINGS[k];
    }
    return merged;
  }

  function saveSettings(patch) {
    var cur = getSettings();
    for (var k in patch) {
      if (Object.prototype.hasOwnProperty.call(patch, k)) {
        cur[k] = patch[k];
      }
    }
    safeWrite(SETTINGS_KEY, cur);
    return cur;
  }

  function getAllStats() {
    return safeRead(STATS_KEY, {});
  }

  function getStats(gameId) {
    var all = getAllStats();
    var base = emptyStat();
    var cur = all[gameId];
    if (cur && typeof cur === 'object') {
      for (var k in base) {
        if (cur[k] !== undefined) base[k] = cur[k];
      }
    }
    return base;
  }

  function recordStart(gameId) {
    var all = getAllStats();
    var cur = getStats(gameId);
    cur.plays += 1;
    all[gameId] = cur;
    safeWrite(STATS_KEY, all);
    return cur;
  }

  function recordResult(gameId, res) {
    var all = getAllStats();
    var cur = getStats(gameId);
    if (res.won) {
      cur.wins += 1;
      if (typeof res.timeSec === 'number' && (cur.bestTime === null || res.timeSec < cur.bestTime)) {
        cur.bestTime = res.timeSec;
      }
    }
    if (typeof res.score === 'number' && res.score > cur.highScore) {
      cur.highScore = res.score;
    }
    if (typeof res.remaining === 'number' && (cur.bestRemaining === null || res.remaining < cur.bestRemaining)) {
      cur.bestRemaining = res.remaining;
    }
    if (typeof res.maxCombo === 'number' && res.maxCombo > cur.maxCombo) {
      cur.maxCombo = res.maxCombo;
    }
    all[gameId] = cur;
    safeWrite(STATS_KEY, all);
    return cur;
  }

  function resetStats() {
    safeWrite(STATS_KEY, {});
  }

  App.Stats = {
    getSettings: getSettings,
    saveSettings: saveSettings,
    getStats: getStats,
    getAllStats: getAllStats,
    recordStart: recordStart,
    recordResult: recordResult,
    resetStats: resetStats
  };
})(window.DominoApp = window.DominoApp || {});
