/**
 * 外部画像なしでも即表示できるカスタムSVGアイコン集（フォールバック兼UIパーツ）
 */

const GAME_SVGS = {
  tile: `<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
    <rect x="12" y="8" width="40" height="48" rx="7" fill="currentColor" fill-opacity=".18" stroke="currentColor" stroke-width="3"/>
    <rect x="18" y="14" width="28" height="36" rx="4" fill="currentColor" fill-opacity=".12"/>
    <circle cx="32" cy="26" r="7" fill="currentColor"/>
    <path d="M22 42h20" stroke="currentColor" stroke-width="3.5" stroke-linecap="round"/>
    <circle cx="25" cy="42" r="2.5" fill="#fff"/>
    <circle cx="39" cy="42" r="2.5" fill="#fff"/>
  </svg>`,
  chess: `<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M20 52h24v-6H20v6zm4-6l2-14h12l2 14H24zm0-18l-4-8 6-2 6-8 6 8 6 2-4 8H24z" fill="currentColor" fill-opacity=".22" stroke="currentColor" stroke-width="3" stroke-linejoin="round"/>
    <circle cx="32" cy="14" r="3" fill="currentColor"/>
  </svg>`,
  mahjong: `<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
    <rect x="10" y="10" width="28" height="36" rx="5" fill="currentColor" fill-opacity=".15" stroke="currentColor" stroke-width="2.5"/>
    <rect x="26" y="18" width="28" height="36" rx="5" fill="currentColor" fill-opacity=".25" stroke="currentColor" stroke-width="3"/>
    <circle cx="40" cy="30" r="4" fill="currentColor"/>
    <circle cx="34" cy="42" r="3.5" fill="currentColor"/>
    <circle cx="46" cy="42" r="3.5" fill="currentColor"/>
  </svg>`,
  shogi: `<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M32 8L49 18L53 54H11L15 18L32 8Z" fill="currentColor" fill-opacity=".2" stroke="currentColor" stroke-width="3" stroke-linejoin="round"/>
    <text x="32" y="42" text-anchor="middle" fill="currentColor" font-size="22" font-weight="800" font-family="sans-serif">王</text>
  </svg>`,
  go: `<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
    <rect x="10" y="10" width="44" height="44" rx="6" fill="currentColor" fill-opacity=".12" stroke="currentColor" stroke-width="2.5"/>
    <path d="M22 10v44M32 10v44M42 10v44M10 22h44M10 32h44M10 42h44" stroke="currentColor" stroke-opacity=".5" stroke-width="1.8"/>
    <circle cx="22" cy="22" r="6" fill="#0f172a" stroke="currentColor" stroke-width="2"/>
    <circle cx="32" cy="32" r="6" fill="#f8fafc" stroke="currentColor" stroke-width="2"/>
    <circle cx="42" cy="42" r="6" fill="#0f172a" stroke="currentColor" stroke-width="2"/>
  </svg>`,
  dice: `<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
    <rect x="10" y="10" width="28" height="28" rx="6" fill="currentColor" fill-opacity=".22" stroke="currentColor" stroke-width="2.8"/>
    <circle cx="18" cy="18" r="2.5" fill="currentColor"/>
    <circle cx="30" cy="30" r="2.5" fill="currentColor"/>
    <circle cx="24" cy="24" r="2.5" fill="currentColor"/>
    <rect x="26" y="26" width="28" height="28" rx="6" fill="currentColor" fill-opacity=".16" stroke="currentColor" stroke-width="2.8"/>
    <circle cx="34" cy="34" r="2.5" fill="currentColor"/>
    <circle cx="46" cy="34" r="2.5" fill="currentColor"/>
    <circle cx="34" cy="46" r="2.5" fill="currentColor"/>
    <circle cx="46" cy="46" r="2.5" fill="currentColor"/>
  </svg>`,
  cards: `<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
    <rect x="10" y="12" width="28" height="40" rx="5" transform="rotate(-8 24 32)" fill="currentColor" fill-opacity=".15" stroke="currentColor" stroke-width="2.5"/>
    <rect x="24" y="12" width="28" height="40" rx="5" transform="rotate(6 38 32)" fill="currentColor" fill-opacity=".25" stroke="currentColor" stroke-width="3"/>
    <path d="M39 24c0-2.5 2.2-4 4-4s3.2 1.2 3.5 3c.5-1.8 2.2-3 4-3s3.2 1.8 2.6 4.2c-.8 3.6-6.6 7.5-7.4 8.2-.7-.7-6.2-4.7-6.7-8.4z" fill="currentColor" transform="translate(-7 4)"/>
  </svg>`,
  domino: `<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
    <rect x="18" y="6" width="28" height="52" rx="6" fill="currentColor" fill-opacity=".2" stroke="currentColor" stroke-width="3"/>
    <path d="M22 32h20" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/>
    <circle cx="27" cy="17" r="3" fill="currentColor"/>
    <circle cx="37" cy="24" r="3" fill="currentColor"/>
    <circle cx="27" cy="40" r="3" fill="currentColor"/>
    <circle cx="37" cy="40" r="3" fill="currentColor"/>
    <circle cx="32" cy="48" r="3" fill="currentColor"/>
  </svg>`,
  box: `<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
    <rect x="12" y="12" width="40" height="40" rx="7" fill="currentColor" fill-opacity=".2" stroke="currentColor" stroke-width="3"/>
    <path d="M16 16l32 32M48 16L16 48" stroke="currentColor" stroke-opacity=".55" stroke-width="2.5"/>
    <rect x="20" y="20" width="24" height="24" rx="3" stroke="currentColor" stroke-width="2.5"/>
  </svg>`,
  car: `<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M12 36l6-14h28l6 14v12H12V36z" fill="currentColor" fill-opacity=".22" stroke="currentColor" stroke-width="3" stroke-linejoin="round"/>
    <path d="M20 26h24l4 10H16l4-10z" fill="currentColor" fill-opacity=".3"/>
    <circle cx="20" cy="48" r="5" fill="#0f172a" stroke="currentColor" stroke-width="3"/>
    <circle cx="44" cy="48" r="5" fill="#0f172a" stroke="currentColor" stroke-width="3"/>
  </svg>`,
  blocks: `<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
    <rect x="22" y="10" width="18" height="18" rx="3" fill="currentColor" fill-opacity=".35" stroke="currentColor" stroke-width="2.8"/>
    <rect x="4" y="28" width="18" height="18" rx="3" fill="currentColor" fill-opacity=".2" stroke="currentColor" stroke-width="2.8"/>
    <rect x="22" y="28" width="18" height="18" rx="3" fill="currentColor" fill-opacity=".5" stroke="currentColor" stroke-width="2.8"/>
    <rect x="40" y="28" width="18" height="18" rx="3" fill="currentColor" fill-opacity=".2" stroke="currentColor" stroke-width="2.8"/>
  </svg>`,
  gem: `<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M20 12h24l12 16-24 26L8 28l12-16z" fill="currentColor" fill-opacity=".25" stroke="currentColor" stroke-width="3" stroke-linejoin="round"/>
    <path d="M8 28h48M20 12l4 16 8 26 8-26 4-16" stroke="currentColor" stroke-opacity=".7" stroke-width="2"/>
  </svg>`,
  bubble: `<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
    <circle cx="28" cy="36" r="18" fill="currentColor" fill-opacity=".28" stroke="currentColor" stroke-width="3"/>
    <circle cx="44" cy="20" r="10" fill="currentColor" fill-opacity=".22" stroke="currentColor" stroke-width="2.5"/>
    <circle cx="22" cy="30" r="3" fill="#fff" fill-opacity=".8"/>
    <circle cx="34" cy="30" r="3" fill="#fff" fill-opacity=".8"/>
    <path d="M24 41c2 3 6 3 8 0" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/>
  </svg>`,
  fight: `<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
    <circle cx="32" cy="32" r="24" fill="currentColor" fill-opacity=".14" stroke="currentColor" stroke-width="2.5"/>
    <path d="M36 12L20 35h13l-5 17 16-23H31l5-17z" fill="currentColor" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>
    <path d="M13 20l6 4M51 44l-6-4" stroke="currentColor" stroke-width="3" stroke-linecap="round"/>
  </svg>`,
  kart: `<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
    <rect x="10" y="12" width="44" height="40" rx="8" fill="currentColor" fill-opacity=".14" stroke="currentColor" stroke-width="2.5"/>
    <path d="M18 18h8v8h-8zm16 0h8v8h-8zM26 26h8v8h-8zm-8 8h8v8h-8zm16 0h8v8h-8z" fill="currentColor" fill-opacity=".85"/>
    <path d="M12 46h40" stroke="currentColor" stroke-width="3" stroke-linecap="round"/>
  </svg>`,
  star: `<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M32 8l6.8 14.5L55 24.6 43 35.8 46.2 52 32 44.2 17.8 52 21 35.8 9 24.6l16.2-2.1L32 8z" fill="currentColor" fill-opacity=".28" stroke="currentColor" stroke-width="3" stroke-linejoin="round"/>
  </svg>`,
  terminal: `<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
    <rect x="8" y="12" width="48" height="40" rx="7" fill="currentColor" fill-opacity=".16" stroke="currentColor" stroke-width="3"/>
    <path d="M18 26l9 7-9 7M31 40h15" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>
  </svg>`,
  pulse: `<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
    <rect x="8" y="12" width="48" height="40" rx="7" fill="currentColor" fill-opacity=".16" stroke="currentColor" stroke-width="3"/>
    <path d="M12 34h10l5-14 7 26 5-12h13" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>
  </svg>`,
};

export function getGameSvg(type) {
  return GAME_SVGS[type] || GAME_SVGS.star;
}

export const UI_ICONS = {
  search: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg>`,
  dice: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="4"/><circle cx="8.5" cy="8.5" r="1.2" fill="currentColor"/><circle cx="15.5" cy="8.5" r="1.2" fill="currentColor"/><circle cx="12" cy="12" r="1.2" fill="currentColor"/><circle cx="8.5" cy="15.5" r="1.2" fill="currentColor"/><circle cx="15.5" cy="15.5" r="1.2" fill="currentColor"/></svg>`,
  sun: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41"/></svg>`,
  moon: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.79A9 9 0 1111.21 3a7 7 0 009.79 9.79z"/></svg>`,
  soundOn: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5L6 9H2v6h4l5 4V5z"/><path d="M15.54 8.46a5 5 0 010 7.07M19.07 4.93a10 10 0 010 14.14"/></svg>`,
  soundOff: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5L6 9H2v6h4l5 4V5z"/><path d="M23 9l-6 6M17 9l6 6"/></svg>`,
  fullscreen: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M8 3H5a2 2 0 00-2 2v3m18 0V5a2 2 0 00-2-2h-3m0 18h3a2 2 0 002-2v-3M3 16v3a2 2 0 002 2h3"/></svg>`,
  exitFullscreen: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M8 3v3a2 2 0 01-2 2H3m18 0h-3a2 2 0 01-2-2V3m0 18v-3a2 2 0 012-2h3M3 16h3a2 2 0 012 2v3"/></svg>`,
  settings: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 01-2.83 2.83l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 01-4 0v-.09A1.65 1.65 0 009 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 01-2.83-2.83l.06-.06a1.65 1.65 0 00.33-1.82 1.65 1.65 0 00-1.51-1H3a2 2 0 010-4h.09A1.65 1.65 0 004.6 9a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 012.83-2.83l.06.06a1.65 1.65 0 001.82.33H9a1.65 1.65 0 001-1.51V3a2 2 0 014 0v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 012.83 2.83l-.06.06a1.65 1.65 0 00-.33 1.82V9c.26.604.852.997 1.51 1H21a2 2 0 010 4h-.09a1.65 1.65 0 00-1.51 1z"/></svg>`,
  info: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9.5"/><path d="M12 11v5.5"/><circle cx="12" cy="7.5" r="0.8" fill="currentColor" stroke="none"/></svg>`,
  install: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12m0 0l-4-4m4 4l4-4M4 17v2a2 2 0 002 2h12a2 2 0 002-2v-2"/></svg>`,
  book: `<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19.5A2.5 2.5 0 016.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 014 19.5v-15A2.5 2.5 0 016.5 2z"/></svg>`,
  play: `<svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor"><path d="M7 4.5v15l13-7.5L7 4.5z"/></svg>`,
  close: `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round"><path d="M18 6L6 18M6 6l12 12"/></svg>`,
  refresh: `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M23 4v6h-6M1 20v-6h6"/><path d="M3.51 9a9 9 0 0114.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0020.49 15"/></svg>`,
};
