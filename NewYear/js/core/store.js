/* New Year Game Pack - LocalStorage State Store */
'use strict';

window.NYGP = window.NYGP || {};

NYGP.Store = (function () {
  const KEY = NYGP.CONFIG.storageKey;
  const listeners = new Set();

  function getTodayString() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function createDefaultState() {
    return {
      schemaVersion: 1,
      coins: NYGP.CONFIG.initialCoins,
      muted: false,
      bgmEnabled: true,
      bgmVolume: 0.45,
      seVolume: 0.85,
      lastLoginDate: '',
      highScores: {},
      playCounts: {},
      skins: {
        unlocked: [],
        equipped: {}
      },
      omikuji: {
        totalDraws: 0,
        lastFreeDrawDate: '',
        counts: {},
        tiedCount: 0,
        history: [],
        lastResult: null
      }
    };
  }

  function mergeWithDefaults(parsed) {
    const def = createDefaultState();
    if (!parsed || typeof parsed !== 'object') return def;

    const merged = {
      schemaVersion: 1,
      coins: Number.isFinite(parsed.coins) ? Math.max(0, Math.floor(parsed.coins)) : def.coins,
      muted: Boolean(parsed.muted),
      bgmEnabled: parsed.bgmEnabled !== undefined ? Boolean(parsed.bgmEnabled) : def.bgmEnabled,
      bgmVolume: Number.isFinite(parsed.bgmVolume) ? Math.min(1, Math.max(0, parsed.bgmVolume)) : def.bgmVolume,
      seVolume: Number.isFinite(parsed.seVolume) ? Math.min(1, Math.max(0, parsed.seVolume)) : def.seVolume,
      lastLoginDate: typeof parsed.lastLoginDate === 'string' ? parsed.lastLoginDate : '',
      highScores: parsed.highScores && typeof parsed.highScores === 'object' ? { ...parsed.highScores } : {},
      playCounts: parsed.playCounts && typeof parsed.playCounts === 'object' ? { ...parsed.playCounts } : {},
      skins: {
        unlocked: Array.isArray(parsed.skins && parsed.skins.unlocked)
          ? [...new Set(parsed.skins.unlocked)]
          : [],
        equipped: parsed.skins && parsed.skins.equipped && typeof parsed.skins.equipped === 'object'
          ? { ...parsed.skins.equipped }
          : {}
      },
      omikuji: {
        totalDraws: Number.isFinite(parsed.omikuji && parsed.omikuji.totalDraws)
          ? Math.max(0, Math.floor(parsed.omikuji.totalDraws))
          : 0,
        lastFreeDrawDate: typeof (parsed.omikuji && parsed.omikuji.lastFreeDrawDate) === 'string'
          ? parsed.omikuji.lastFreeDrawDate
          : '',
        counts: parsed.omikuji && parsed.omikuji.counts && typeof parsed.omikuji.counts === 'object'
          ? { ...parsed.omikuji.counts }
          : {},
        tiedCount: Number.isFinite(parsed.omikuji && parsed.omikuji.tiedCount)
          ? Math.max(0, Math.floor(parsed.omikuji.tiedCount))
          : 0,
        history: Array.isArray(parsed.omikuji && parsed.omikuji.history)
          ? parsed.omikuji.history.slice(0, NYGP.CONFIG.maxHistory)
          : [],
        lastResult: parsed.omikuji && parsed.omikuji.lastResult ? parsed.omikuji.lastResult : null
      }
    };
    return merged;
  }

  let memoryState = load();

  function load() {
    try {
      const raw = window.localStorage.getItem(KEY);
      if (!raw) return createDefaultState();
      return mergeWithDefaults(JSON.parse(raw));
    } catch (_err) {
      return createDefaultState();
    }
  }

  function persist() {
    try {
      window.localStorage.setItem(KEY, JSON.stringify(memoryState));
    } catch (_err) {
      // Storage unavailable (e.g. strict private mode); keep working in memory.
    }
    notify();
  }

  function notify() {
    listeners.forEach((fn) => {
      try {
        fn(getState());
      } catch (_err) {
        // Ignore subscriber error
      }
    });
  }

  function getState() {
    return memoryState;
  }

  function subscribe(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  }

  function addCoins(delta) {
    const amount = Math.floor(delta);
    if (!Number.isFinite(amount) || amount === 0) return memoryState.coins;
    memoryState.coins = Math.max(0, memoryState.coins + amount);
    persist();
    return memoryState.coins;
  }

  function spendCoins(cost) {
    const amount = Math.max(0, Math.floor(cost));
    if (memoryState.coins < amount) return false;
    memoryState.coins -= amount;
    persist();
    return true;
  }

  function setMuted(muted) {
    memoryState.muted = Boolean(muted);
    persist();
    return memoryState.muted;
  }

  function toggleMuted() {
    return setMuted(!memoryState.muted);
  }

  function setBgmEnabled(enabled) {
    memoryState.bgmEnabled = Boolean(enabled);
    persist();
    return memoryState.bgmEnabled;
  }

  function setBgmVolume(vol) {
    const v = Number(vol);
    if (!Number.isFinite(v)) return memoryState.bgmVolume;
    memoryState.bgmVolume = Math.min(1, Math.max(0, Math.round(v * 100) / 100));
    persist();
    return memoryState.bgmVolume;
  }

  function setSeVolume(vol) {
    const v = Number(vol);
    if (!Number.isFinite(v)) return memoryState.seVolume;
    memoryState.seVolume = Math.min(1, Math.max(0, Math.round(v * 100) / 100));
    persist();
    return memoryState.seVolume;
  }

  function claimDailyLoginBonus() {
    const today = getTodayString();
    if (memoryState.lastLoginDate === today) {
      return { claimed: false, bonus: 0 };
    }
    const isFirstEver = memoryState.lastLoginDate === '';
    memoryState.lastLoginDate = today;
    if (!isFirstEver) {
      memoryState.coins += NYGP.CONFIG.dailyBonusCoins;
      persist();
      return { claimed: true, bonus: NYGP.CONFIG.dailyBonusCoins };
    }
    persist();
    return { claimed: false, bonus: 0 };
  }

  function hasFreeOmikujiToday() {
    return memoryState.omikuji.lastFreeDrawDate !== getTodayString();
  }

  function unlockSkin(skinId) {
    if (!skinId || memoryState.skins.unlocked.includes(skinId)) return false;
    memoryState.skins.unlocked.push(skinId);
    persist();
    return true;
  }

  function recordOmikujiDraw(entry, usedFreeDraw) {
    const today = getTodayString();
    const o = memoryState.omikuji;

    if (usedFreeDraw) {
      o.lastFreeDrawDate = today;
    }
    o.totalDraws += 1;
    o.counts[entry.rankId] = (o.counts[entry.rankId] || 0) + 1;

    const record = {
      id: entry.id,
      stickNo: entry.stickNo,
      rankId: entry.rankId,
      rankLabel: entry.rankLabel,
      motto: entry.motto,
      rewardCoins: entry.rewardCoins,
      tied: false,
      drawnAt: new Date().toISOString()
    };

    o.lastResult = entry;
    o.history.unshift(record);
    if (o.history.length > NYGP.CONFIG.maxHistory) {
      o.history.length = NYGP.CONFIG.maxHistory;
    }

    memoryState.coins += entry.rewardCoins;

    const newlyUnlocked = [];
    const checkUnlock = (condition, skinId) => {
      if (condition && !memoryState.skins.unlocked.includes(skinId)) {
        memoryState.skins.unlocked.push(skinId);
        newlyUnlocked.push(skinId);
      }
    };

    checkUnlock(entry.rankId === 'daikichi', 'gold_hagoita');
    checkUnlock(o.totalDraws >= 3, 'red_white_daruma');
    checkUnlock(entry.rankId === 'daikyo', 'black_maneki_neko');
    checkUnlock(o.totalDraws >= 10, 'golden_ema');

    persist();
    return { record, newlyUnlocked };
  }

  function markLatestOmikujiTied(bonusCoins) {
    const o = memoryState.omikuji;
    if (o.history.length > 0 && !o.history[0].tied) {
      o.history[0].tied = true;
      o.tiedCount += 1;
      memoryState.coins += Math.max(0, Math.floor(bonusCoins || 0));
      persist();
      return true;
    }
    return false;
  }

  function setHighScore(gameId, score) {
    const prev = memoryState.highScores[gameId] || 0;
    if (score > prev) {
      memoryState.highScores[gameId] = score;
      persist();
      return true;
    }
    return false;
  }

  function incrementPlayCount(gameId) {
    memoryState.playCounts[gameId] = (memoryState.playCounts[gameId] || 0) + 1;
    persist();
    return memoryState.playCounts[gameId];
  }

  function resetAllData() {
    memoryState = createDefaultState();
    try {
      window.localStorage.removeItem(KEY);
    } catch (_err) {
      // Ignore
    }
    persist();
  }

  return {
    getTodayString,
    getState,
    subscribe,
    addCoins,
    spendCoins,
    setMuted,
    toggleMuted,
    setBgmEnabled,
    setBgmVolume,
    setSeVolume,
    claimDailyLoginBonus,
    hasFreeOmikujiToday,
    unlockSkin,
    recordOmikujiDraw,
    markLatestOmikujiTied,
    setHighScore,
    incrementPlayCount,
    resetAllData
  };
})();
