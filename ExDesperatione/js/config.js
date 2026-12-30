// config.js - Game constants, palettes, stage definitions, item specs
(function () {
  "use strict";

  const GAME_W = 480;
  const GAME_H = 720;

  const PLAYER_INIT_LIVES = 5;
  const PLAYER_MAX_LIVES = 7;
  const PLAYER_HITBOX_R = 3.6;       // Bullet-hell tiny core
  const PLAYER_ITEM_MAGNET_R = 78;
  const PLAYER_INVINCIBLE_SEC = 2.1;
  const PLAYER_RESPAWN_CLEAR_R = 230;
  const PLAYER_BASE_SPEED = 248;     // px/sec
  const PLAYER_FOCUS_MULT = 0.48;
  const PLAYER_SPEED_BONUS = 42;     // per speed level (keyboard/gamepad)
  const PLAYER_TOUCH_OFFSET_Y = -44; // finger offset upward so ship stays visible

  const CHARGE_MAX = 100;
  const BEAM_DURATION = 2.35;
  const BEAM_WIDTH = 104;
  const BOMB_DURATION = 1.4;
  const RESULT_COOLDOWN_SEC = 0.8;

  const ITEM_TYPES = {
    WIDE:    { id: "wide",    label: "W", name: "WIDE",    color: "#38e8ff", bg: "#083a52" },
    LASER:   { id: "laser",   label: "L", name: "LASER",   color: "#ff66aa", bg: "#4e0b2e" },
    MISSILE: { id: "missile", label: "M", name: "MISSILE", color: "#ffbe3b", bg: "#4f2c00" },
    OPTION:  { id: "option",  label: "O", name: "OPTION",  color: "#7eff8c", bg: "#0a421a" },
    BOMB:    { id: "bomb",    label: "B", name: "BOMB",    color: "#ff5c4a", bg: "#52100a" },
    BARRIER: { id: "barrier", label: "S", name: "SHIELD",  color: "#8ab4ff", bg: "#102858" },
    SPEED:   { id: "speed",   label: "P", name: "SPEED",   color: "#ffe866", bg: "#4a3f00" }
  };

  // All 8 Stages + Final (Stage 9 = Final Singularity)
  const STAGES = [
    {
      index: 0,
      code: "1",
      shortTitle: "OCEAN PATROL",
      title: "碧海の哨戒線",
      subtitle: "OCEAN PATROL LINE",
      bgmKey: "stage1",
      bossBgmKey: "boss",
      bossName: "BATTLESHIP LEVIATHAN",
      bossJp: "海上巨大戦艦",
      bossKind: "battleship",
      palette: {
        bgTop: "#0e4f8a", bgBot: "#1c89c9",
        mid: "#2ba3db", accent: "#a8f0ff",
        island: "#2f7d4f", foam: "#d8f8ff",
        grid: "rgba(255,255,255,0.08)",
        uiAccent: "#4de2ff"
      },
      duration: 46,
      midbossAt: 22,
      bossHp: [9500, 12000]
    },
    {
      index: 1,
      code: "2",
      shortTitle: "CANYON FORTRESS",
      title: "鉄骨の渓谷基地",
      subtitle: "STEEL CANYON BASE",
      bgmKey: "stage2",
      bossBgmKey: "boss",
      bossName: "FORTRESS ARACHNE",
      bossJp: "多脚型陸上要塞",
      bossKind: "walker",
      palette: {
        bgTop: "#421e1a", bgBot: "#b85028",
        mid: "#823824", accent: "#ffbe6b",
        island: "#4d2c20", foam: "#ff9b54",
        grid: "rgba(255,190,110,0.10)",
        uiAccent: "#ffaa44"
      },
      duration: 48,
      midbossAt: 23,
      bossHp: [11500, 14500]
    },
    {
      index: 2,
      code: "3",
      shortTitle: "THUNDER CLOUDS",
      title: "雷鳴の雲海",
      subtitle: "STORM CLOUD SEA",
      bgmKey: "stage3",
      bossBgmKey: "boss",
      bossName: "STEALTH TEMPEST",
      bossJp: "高速ステルス大型爆撃機",
      bossKind: "bomber",
      palette: {
        bgTop: "#141d38", bgBot: "#3a4c7a",
        mid: "#28375e", accent: "#c7f2ff",
        island: "#485882", foam: "#fff6a8",
        grid: "rgba(180,220,255,0.09)",
        uiAccent: "#7cd8ff"
      },
      duration: 50,
      midbossAt: 24,
      bossHp: [13500, 17000]
    },
    {
      index: 3,
      code: "4",
      shortTitle: "FROZEN LAB",
      title: "氷結の研究施設",
      subtitle: "CRYO RESEARCH LAB",
      bgmKey: "stage4",
      bossBgmKey: "boss",
      bossName: "GLACIER HALO",
      bossJp: "凍結コア搭載・回転リング型兵器",
      bossKind: "ring",
      palette: {
        bgTop: "#163b5c", bgBot: "#64b2d8",
        mid: "#3e82ad", accent: "#e8fbff",
        island: "#8dd8f0", foam: "#ffffff",
        grid: "rgba(220,250,255,0.14)",
        uiAccent: "#9ef0ff"
      },
      duration: 50,
      midbossAt: 24,
      bossHp: [15500, 19500]
    },
    {
      index: 4,
      code: "5",
      shortTitle: "MOLTEN VOLCANO",
      title: "紅蓮の火山帯",
      subtitle: "CRIMSON VOLCANO ZONE",
      bgmKey: "stage5",
      bossBgmKey: "boss",
      bossName: "MAGMA BREAKER",
      bossJp: "溶岩ドリル搭載・重装甲戦車",
      bossKind: "tank",
      palette: {
        bgTop: "#2b080a", bgBot: "#8a1c12",
        mid: "#59100e", accent: "#ff7e29",
        island: "#361212", foam: "#ffd24c",
        grid: "rgba(255,100,40,0.10)",
        uiAccent: "#ff6633"
      },
      duration: 52,
      midbossAt: 25,
      bossHp: [17500, 22000]
    },
    {
      index: 5,
      code: "6",
      shortTitle: "STRATOSPHERE",
      title: "成層圏エレベーター",
      subtitle: "STRATOSPHERE ELEVATOR",
      bgmKey: "stage6",
      bossBgmKey: "boss",
      bossName: "ORBIT AEGIS",
      bossJp: "軌道防衛サテライト",
      bossKind: "satellite",
      palette: {
        bgTop: "#050718", bgBot: "#1e4b8f",
        mid: "#132c5e", accent: "#7ae6ff",
        island: "#263b5e", foam: "#c8f4ff",
        grid: "rgba(120,210,255,0.12)",
        uiAccent: "#64d8ff"
      },
      duration: 52,
      midbossAt: 25,
      bossHp: [19500, 24500]
    },
    {
      index: 6,
      code: "7",
      shortTitle: "ORBITAL RUINS",
      title: "廃墟の軌道ステーション",
      subtitle: "DERELICT ORBITAL RUINS",
      bgmKey: "stage7",
      bossBgmKey: "boss",
      bossName: "GEMINI ROGUE",
      bossJp: "AI暴走・双子型迎撃ユニット",
      bossKind: "twin",
      palette: {
        bgTop: "#070812", bgBot: "#1b1d36",
        mid: "#2b2848", accent: "#d8a8ff",
        island: "#3c3b52", foam: "#ff9de2",
        grid: "rgba(200,150,255,0.08)",
        uiAccent: "#d498ff"
      },
      duration: 54,
      midbossAt: 26,
      bossHp: [22000, 27500]
    },
    {
      index: 7,
      code: "8",
      shortTitle: "CYBER CORE",
      title: "機械都市コア内部",
      subtitle: "CYBER CITY CORE",
      bgmKey: "stage8",
      bossBgmKey: "boss",
      bossName: "OVERMIND MAINFRAME",
      bossJp: "超巨大メインフレーム",
      bossKind: "mainframe",
      palette: {
        bgTop: "#050d14", bgBot: "#0b2e3a",
        mid: "#081f29", accent: "#00ffaa",
        island: "#113d47", foam: "#00ffff",
        grid: "rgba(0,255,180,0.14)",
        uiAccent: "#00ffaa"
      },
      duration: 56,
      midbossAt: 27,
      bossHp: [25000, 31000]
    },
    {
      index: 8,
      code: "F",
      shortTitle: "SINGULARITY",
      title: "事象の特異点",
      subtitle: "EVENT SINGULARITY",
      bgmKey: "finalboss",
      bossBgmKey: "finalboss",
      bossName: "DIMENSIONAL AI: OMEGA",
      bossJp: "最終決戦：次元統括AI",
      bossKind: "final",
      isFinal: true,
      palette: {
        bgTop: "#090214", bgBot: "#26083b",
        mid: "#1b0630", accent: "#ff55dd",
        island: "#380d54", foam: "#ffffff",
        grid: "rgba(255,85,220,0.14)",
        uiAccent: "#ff66e0"
      },
      duration: 18, // short intense approach before Final Boss
      midbossAt: -1,
      bossHp: [24000, 28000, 32000, 36000] // ~120,000 total HP for ~2-minute epic final dance!
    }
  ];

  // BGM track candidates (supports both exact HANDOVER names and numeric-suffix YuE2 exports)
  const BGM_CANDIDATES = {
    opening:   ["audio/00_opening_01_3.ogg", "audio/00_opening_01.ogg"],
    result:    ["audio/00_result_01.ogg"],
    ending:    ["audio/00_ending_01_1.ogg",  "audio/00_ending_01.ogg"],
    gameover:  ["audio/00_gameover_01.ogg"],
    stage1:    ["audio/01_stage_01.ogg"],
    stage2:    ["audio/02_stage_01.ogg"],
    stage3:    ["audio/03_stage_01.ogg"],
    stage4:    ["audio/04_stage_01.ogg"],
    stage5:    ["audio/05_stage_01.ogg"],
    stage6:    ["audio/06_stage_01.ogg"],
    stage7:    ["audio/07_stage_01.ogg"],
    stage8:    ["audio/08_stage_01.ogg"],
    boss:      ["audio/09_midboss_01.ogg"],
    finalboss: ["audio/10_finalboss_01.ogg"]
  };

  window.EXD_CONFIG = {
    GAME_W,
    GAME_H,
    PLAYER_INIT_LIVES,
    PLAYER_MAX_LIVES,
    PLAYER_HITBOX_R,
    PLAYER_ITEM_MAGNET_R,
    PLAYER_INVINCIBLE_SEC,
    PLAYER_RESPAWN_CLEAR_R,
    PLAYER_BASE_SPEED,
    PLAYER_FOCUS_MULT,
    PLAYER_SPEED_BONUS,
    PLAYER_TOUCH_OFFSET_Y,
    CHARGE_MAX,
    BEAM_DURATION,
    BEAM_WIDTH,
    BOMB_DURATION,
    RESULT_COOLDOWN_SEC,
    ITEM_TYPES,
    STAGES,
    BGM_CANDIDATES
  };
})();
