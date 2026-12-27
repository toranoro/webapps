(function () {
  'use strict';

  window.TrafficJam = window.TrafficJam || {};

  window.TrafficJam.Config = {
    APP_NAME: 'Traffic Jam',
    APP_SUBTITLE: '渋滞脱出マッチパズル',
    APP_VERSION: '1.1.0',
    BUILD_ID: '20261227-222449',
    MAX_WAITING_SLOTS: 5,
    GROUP_SIZE: 4,

    VEHICLE_TYPES: {
      taxi: {
        id: 'taxi',
        label: '普通タクシー',
        shortLabel: 'タクシー',
        capacity: 4,
        groups: 1,
        length: 2
      },
      wagon: {
        id: 'wagon',
        label: '中型ワゴン車',
        shortLabel: 'ワゴン',
        capacity: 8,
        groups: 2,
        length: 3
      },
      bus: {
        id: 'bus',
        label: '大型バス',
        shortLabel: 'バス',
        capacity: 16,
        groups: 4,
        length: 4
      }
    },

    COLORS: {
      red: {
        id: 'red',
        label: '赤',
        fill: '#dc2626',
        dark: '#991b1b',
        light: '#f87171',
        accent: '#7f1d1d',
        text: '#ffffff',
        symbol: '●'
      },
      yellow: {
        id: 'yellow',
        label: '黄',
        fill: '#facc15',
        dark: '#b45309',
        light: '#fef08a',
        accent: '#713f12',
        text: '#1e293b',
        symbol: '▲'
      },
      blue: {
        id: 'blue',
        label: '青',
        fill: '#3b82f6',
        dark: '#1d4ed8',
        light: '#93c5fd',
        accent: '#1e3a8a',
        text: '#ffffff',
        symbol: '■'
      },
      purple: {
        id: 'purple',
        label: '紫',
        fill: '#a855f7',
        dark: '#7e22ce',
        light: '#d8b4fe',
        accent: '#581c87',
        text: '#ffffff',
        symbol: '◆'
      },
      pink: {
        id: 'pink',
        label: 'ピンク',
        fill: '#ff6ec7',
        dark: '#be185d',
        light: '#fbcfe8',
        accent: '#831843',
        text: '#1e293b',
        symbol: '★'
      },
      lime: {
        id: 'lime',
        label: '黄緑',
        fill: '#84cc16',
        dark: '#4d7c0f',
        light: '#d9f99d',
        accent: '#365314',
        text: '#142407',
        symbol: '✚'
      },
      orange: {
        id: 'orange',
        label: 'オレンジ',
        fill: '#f97316',
        dark: '#c2410c',
        light: '#fdba74',
        accent: '#7c2d12',
        text: '#ffffff',
        symbol: '▼'
      },
      cyan: {
        id: 'cyan',
        label: '水色',
        fill: '#22d3ee',
        dark: '#0e7490',
        light: '#a5f3fc',
        accent: '#164e63',
        text: '#083344',
        symbol: '◎'
      }
    },

    COLOR_ORDER: ['red', 'yellow', 'blue', 'purple', 'pink', 'lime', 'orange', 'cyan'],

    KEY_STYLES: [
      { id: 1, label: '1', fill: '#facc15', dark: '#a16207', text: '#1e293b' },
      { id: 2, label: '2', fill: '#e2e8f0', dark: '#475569', text: '#0f172a' },
      { id: 3, label: '3', fill: '#34d399', dark: '#047857', text: '#052e16' }
    ],

    CHAPTERS: [
      { id: 1, name: '第1章 基本編', range: [1, 10], desc: '渋滞脱出の基本をマスター' },
      { id: 2, name: '第2章 柱＆壁', range: [11, 20], desc: '固定柱・封鎖壁・深層チェーン' },
      { id: 3, name: '第3章 ミステリー車', range: [21, 35], desc: '前が空くと色が判明する謎車両' },
      { id: 4, name: '第4章 4枠＆謎乗客', range: [36, 50], desc: '工事中P枠＆うねり列シルエット' },
      { id: 5, name: '第5章 氷結＆車庫', range: [51, 65], desc: 'カウント氷結車＆トンネル湧き車庫' },
      { id: 6, name: '第6章 鍵＆8色', range: [66, 80], desc: '鍵＆ロック車・オレンジ/水色参戦' },
      { id: 7, name: '第7章 時限爆弾', range: [81, 95], desc: 'カウントダウン爆弾車＆複合試練' },
      { id: 8, name: '最終章 伝説の100面', range: [96, 100], desc: '全ギミック総動員の超渋滞ボス連戦' }
    ],

    GIMMICK_META: {
      pillars: { icon: '🧱', short: '固定柱', tip: '柱は通り抜けできません' },
      walls: { icon: '🚧', short: '封鎖壁', tip: '黄黒の壁側には出庫できません' },
      mysteryVehicles: { icon: '❓', short: '謎車', tip: '前の車が空くと色が判明します' },
      lockedBays: { icon: '🅿', short: '枠制限', tip: '工事中の駐車枠は条件達成で解放' },
      mysteryPassengers: { icon: '👤', short: '謎乗客', tip: 'うねり列の乗客はロータリー入りで判明' },
      ice: { icon: '❄', short: '氷結車', tip: '他の車を出庫すると氷の数字が減少' },
      tunnels: { icon: '🚇', short: '車庫', tip: '前の車が出ると次の車が湧き出ます' },
      keyLocks: { icon: '🔑', short: '鍵ロック', tip: '同じ番号の鍵車を出庫して解除' },
      bombs: { icon: '💣', short: '爆弾車', tip: 'カウントが0になる前に出庫しよう！' },
      colors8: { icon: '🌈', short: '7〜8色', tip: 'オレンジ・水色が参戦！' }
    },

    DIRECTIONS: {
      up:    { dr: -1, dc:  0, angle: 0,   arrow: '↑' },
      right: { dr:  0, dc:  1, angle: 90,  arrow: '→' },
      down:  { dr:  1, dc:  0, angle: 180, arrow: '↓' },
      left:  { dr:  0, dc: -1, angle: 270, arrow: '←' }
    },

    STORAGE_KEYS: {
      muted: 'tj_muted_v1',
      colorblind: 'tj_colorblind_v1',
      clearedLevels: 'tj_cleared_levels_v1',
      lastLevel: 'tj_last_level_v1',
      reloadedBuild: 'tj_reloaded_build_v1'
    }
  };
})();
