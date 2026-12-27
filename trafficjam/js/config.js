(function () {
  'use strict';

  window.TrafficJam = window.TrafficJam || {};

  window.TrafficJam.Config = {
    APP_NAME: 'Traffic Jam',
    APP_SUBTITLE: '渋滞脱出マッチパズル',
    APP_VERSION: '0.7.1',
    BUILD_ID: '20261227-165218',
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
      }
    },

    COLOR_ORDER: ['red', 'yellow', 'blue', 'purple', 'pink', 'lime'],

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
