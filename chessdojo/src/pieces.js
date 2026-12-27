/* ChessDojo - Inline SVG Staunton-style Chess Pieces
 * License: MIT (Original SVG definitions for ChessDojo)
 */
(function (root) {
  'use strict';

  var NS = root.ChessDojo = root.ChessDojo || {};

  var W_FILL = '#fffdf5';
  var W_STROKE = '#1c2026';
  var W_SHADE = '#e9e1cf';

  var B_FILL = '#202630';
  var B_STROKE = '#101419';
  var B_LINE = '#dbe3ee';

  var SVGS = {
    wP: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 45 45" class="piece-svg">' +
      '<path d="M22.5 9c-2.21 0-4 1.79-4 4 0 .89.29 1.71.78 2.38C17.33 16.5 16 18.59 16 21c0 2.03.94 3.84 2.41 5.03-3 1.06-7.41 5.55-7.41 13.47h23c0-7.92-4.41-12.41-7.41-13.47 1.47-1.19 2.41-3 2.41-5.03 0-2.41-1.33-4.5-3.28-5.62.49-.67.78-1.49.78-2.38 0-2.21-1.79-4-4-4z" fill="' + W_FILL + '" stroke="' + W_STROKE + '" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>' +
      '<path d="M12.5 37.5h20" fill="none" stroke="' + W_SHADE + '" stroke-width="2" stroke-linecap="round"/>' +
      '<path d="M11 39.5h23" fill="none" stroke="' + W_STROKE + '" stroke-width="1.6" stroke-linecap="round"/>' +
      '</svg>',

    wR: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 45 45" class="piece-svg">' +
      '<g fill="' + W_FILL + '" stroke="' + W_STROKE + '" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">' +
      '<path d="M9 39h27v-3H9v3zM12 36v-4h21v4H12zM11 14V9h4v2h5V9h5v2h5V9h4v5"/>' +
      '<path d="M34 14l-3 3H14l-3-3"/>' +
      '<path d="M31 17v12.5H14V17"/>' +
      '<path d="M31 29.5l1.5 2.5h-20l1.5-2.5"/>' +
      '<path d="M11 14h23" fill="none"/>' +
      '</g>' +
      '<path d="M14.5 19.5v8.5" fill="none" stroke="' + W_SHADE + '" stroke-width="2" stroke-linecap="round"/>' +
      '</svg>',

    wN: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 45 45" class="piece-svg">' +
      '<g fill="' + W_FILL + '" stroke="' + W_STROKE + '" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">' +
      '<path d="M22 10c10.5 1 16.5 8 16 29H15c0-9 10-6.5 8-21"/>' +
      '<path d="M24 18c.38 2.91-5.55 7.37-8 9-3 2-2.82 4.34-5 4-1.04-.94 1.41-3.04 0-3-1 0 .19 1.23-1 2-1 0-4 1-4-4 0-2 6-12 6-12s1.89-1.9 2-3.5c-.73-.99-.5-2-.5-3 1-1 3 2.5 3 2.5h2s.78-1.99 2.5-3c1 0 1 3 1 3"/>' +
      '<path d="M9.5 25.5a.5.5 0 1 1-1 0 .5.5 0 1 1 1 0z" fill="' + W_STROKE + '"/>' +
      '<path d="M14.93 15.77a.5 1.5 30 1 1-.87-.5.5 1.5 30 1 1 .87.5z" fill="' + W_STROKE + '"/>' +
      '<path d="M24.5 11.4c4.5 1.3 8.8 5.4 10.1 13.5" fill="none" stroke="' + W_SHADE + '" stroke-width="2"/>' +
      '<path d="M11 39h27" fill="none"/>' +
      '</g>' +
      '</svg>',

    wB: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 45 45" class="piece-svg">' +
      '<g fill="' + W_FILL + '" stroke="' + W_STROKE + '" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">' +
      '<path d="M9 36c3.39-.97 10.11.43 13.5-2 3.39 2.43 10.11 1.03 13.5 2 0 0 1.65.54 3 2-.68.97-1.65.99-3 .5-3.39-.97-10.11.46-13.5-1-3.39 1.46-10.11.03-13.5 1-1.35.49-2.32.47-3-.5 1.35-1.94 3-2 3-2z"/>' +
      '<path d="M15 32c2.5 2.5 12.5 2.5 15 0 .5-1.5 0-2 0-2 0-2.5-2.5-4-2.5-4 5.5-1.5 6-11.5-5-15.5-11 4-10.5 14-5 15.5 0 0-2.5 1.5-2.5 4 0 0-.5.5 0 2z"/>' +
      '<circle cx="22.5" cy="8" r="2.5"/>' +
      '<path d="M17.5 26h10M15 30h15M22.5 15.5v5M20 18h5" fill="none"/>' +
      '</g>' +
      '</svg>',

    wQ: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 45 45" class="piece-svg">' +
      '<g fill="' + W_FILL + '" stroke="' + W_STROKE + '" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">' +
      '<circle cx="6" cy="12" r="2"/><circle cx="14" cy="9" r="2"/><circle cx="22.5" cy="8" r="2"/><circle cx="31" cy="9" r="2"/><circle cx="39" cy="12" r="2"/>' +
      '<path d="M9 26c8.5-1.5 21-1.5 27 0l2.5-12.5L31 25l-.3-14.1-5.2 13.6-3-14.5-3 14.5-5.2-13.6L14 25 6.5 13.5 9 26z"/>' +
      '<path d="M9 26c0 2 1.5 2 2.5 4 1 1.5 1 1 .5 3.5-1.5 1-1.5 2.5-1.5 2.5-1.5 1.5.5 2.5.5 2.5 6.5 1 16.5 1 23 0 0 0 1.5-1 0-2.5 0 0 .5-1.5-1-2.5-.5-2.5-.5-2 .5-3.5 1-2 2.5-2 2.5-4-8.5-1.5-18.5-1.5-27 0z"/>' +
      '<path d="M11.5 30c3.5-1 18.5-1 22 0M12 33.5c6-1 15-1 21 0" fill="none"/>' +
      '</g>' +
      '</svg>',

    wK: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 45 45" class="piece-svg">' +
      '<g fill="' + W_FILL + '" stroke="' + W_STROKE + '" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">' +
      '<path d="M22.5 11.63V6M20 8h5" fill="none"/>' +
      '<path d="M22.5 25s4.5-7.5 3-10.5c0 0-1-2.5-3-2.5s-3 2.5-3 2.5c-1.5 3 3 10.5 3 10.5"/>' +
      '<path d="M11.5 37c5.5 3.5 15.5 3.5 21 0v-7s9-4.5 6-10.5c-4-6.5-13.5-3.5-16 4V27v-3.5c-3.5-7.5-13-10.5-16-4-3 6 5 10 5 10V37z"/>' +
      '<path d="M11.5 30c5.5-3 15.5-3 21 0m-21 3.5c5.5-3 15.5-3 21 0m-21 3.5c5.5-3 15.5-3 21 0" fill="none"/>' +
      '</g>' +
      '</svg>',

    bP: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 45 45" class="piece-svg">' +
      '<path d="M22.5 9c-2.21 0-4 1.79-4 4 0 .89.29 1.71.78 2.38C17.33 16.5 16 18.59 16 21c0 2.03.94 3.84 2.41 5.03-3 1.06-7.41 5.55-7.41 13.47h23c0-7.92-4.41-12.41-7.41-13.47 1.47-1.19 2.41-3 2.41-5.03 0-2.41-1.33-4.5-3.28-5.62.49-.67.78-1.49.78-2.38 0-2.21-1.79-4-4-4z" fill="' + B_FILL + '" stroke="' + B_STROKE + '" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>' +
      '<path d="M12.5 37.5h20" fill="none" stroke="' + B_LINE + '" stroke-width="1.3" stroke-linecap="round" opacity="0.65"/>' +
      '<path d="M11 39.5h23" fill="none" stroke="' + B_STROKE + '" stroke-width="1.6" stroke-linecap="round"/>' +
      '</svg>',

    bR: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 45 45" class="piece-svg">' +
      '<g fill="' + B_FILL + '" stroke="' + B_STROKE + '" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">' +
      '<path d="M9 39h27v-3H9v3zM12.5 32l1.5-2.5h17l1.5 2.5h-20zM12 36v-4h21v4H12z"/>' +
      '<path d="M14 29.5v-13h17v13H14z"/>' +
      '<path d="M14 16.5L11 14h23l-3 2.5H14zM11 14V9h4v2h5V9h5v2h5V9h4v5H11z"/>' +
      '</g>' +
      '<path d="M12 35.5h21M13 31.5h19M14 29.5h17M14 16.5h17M11 14h23" fill="none" stroke="' + B_LINE + '" stroke-width="1.2" stroke-linecap="round"/>' +
      '</svg>',

    bN: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 45 45" class="piece-svg">' +
      '<g fill="' + B_FILL + '" stroke="' + B_STROKE + '" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">' +
      '<path d="M22 10c10.5 1 16.5 8 16 29H15c0-9 10-6.5 8-21"/>' +
      '<path d="M24 18c.38 2.91-5.55 7.37-8 9-3 2-2.82 4.34-5 4-1.04-.94 1.41-3.04 0-3-1 0 .19 1.23-1 2-1 0-4 1-4-4 0-2 6-12 6-12s1.89-1.9 2-3.5c-.73-.99-.5-2-.5-3 1-1 3 2.5 3 2.5h2s.78-1.99 2.5-3c1 0 1 3 1 3"/>' +
      '</g>' +
      '<path d="M9.5 25.5a.6.6 0 1 1-1.2 0 .6.6 0 1 1 1.2 0z" fill="' + B_LINE + '"/>' +
      '<path d="M15.1 15.8a.65 1.6 30 1 1-1.1-.6.65 1.6 30 1 1 1.1.6z" fill="' + B_LINE + '"/>' +
      '<path d="M24.55 10.4l-.45 1.45.5.15c3.15 1 5.65 2.49 7.9 6.75S35.75 29.06 35.25 39" fill="none" stroke="' + B_LINE + '" stroke-width="1.35" stroke-linecap="round"/>' +
      '<path d="M11 39h27" fill="none" stroke="' + B_STROKE + '" stroke-width="1.6" stroke-linecap="round"/>' +
      '</svg>',

    bB: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 45 45" class="piece-svg">' +
      '<g fill="' + B_FILL + '" stroke="' + B_STROKE + '" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">' +
      '<path d="M9 36c3.39-.97 10.11.43 13.5-2 3.39 2.43 10.11 1.03 13.5 2 0 0 1.65.54 3 2-.68.97-1.65.99-3 .5-3.39-.97-10.11.46-13.5-1-3.39 1.46-10.11.03-13.5 1-1.35.49-2.32.47-3-.5 1.35-1.94 3-2 3-2z"/>' +
      '<path d="M15 32c2.5 2.5 12.5 2.5 15 0 .5-1.5 0-2 0-2 0-2.5-2.5-4-2.5-4 5.5-1.5 6-11.5-5-15.5-11 4-10.5 14-5 15.5 0 0-2.5 1.5-2.5 4 0 0-.5.5 0 2z"/>' +
      '<circle cx="22.5" cy="8" r="2.5"/>' +
      '</g>' +
      '<path d="M17.5 26h10M15 30h15M22.5 15.5v5M20 18h5" fill="none" stroke="' + B_LINE + '" stroke-width="1.4" stroke-linecap="round"/>' +
      '</svg>',

    bQ: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 45 45" class="piece-svg">' +
      '<g fill="' + B_FILL + '" stroke="' + B_STROKE + '" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">' +
      '<circle cx="6" cy="12" r="2"/><circle cx="14" cy="9" r="2"/><circle cx="22.5" cy="8" r="2"/><circle cx="31" cy="9" r="2"/><circle cx="39" cy="12" r="2"/>' +
      '<path d="M9 26c8.5-1.5 21-1.5 27 0l2.5-12.5L31 25l-.3-14.1-5.2 13.6-3-14.5-3 14.5-5.2-13.6L14 25 6.5 13.5 9 26z"/>' +
      '<path d="M9 26c0 2 1.5 2 2.5 4 1 1.5 1 1 .5 3.5-1.5 1-1.5 2.5-1.5 2.5-1.5 1.5.5 2.5.5 2.5 6.5 1 16.5 1 23 0 0 0 1.5-1 0-2.5 0 0 .5-1.5-1-2.5-.5-2.5-.5-2 .5-3.5 1-2 2.5-2 2.5-4-8.5-1.5-18.5-1.5-27 0z"/>' +
      '</g>' +
      '<path d="M11 38.5a35 35 1 0 0 23 0" fill="none" stroke="' + B_LINE + '" stroke-width="1.2" stroke-linecap="round"/>' +
      '<path d="M11 29a35 35 1 0 1 23 0M12.5 31.5h20M11.5 34.5a35 35 1 0 0 22 0M10.5 37.5a35 35 1 0 0 24 0" fill="none" stroke="' + B_LINE + '" stroke-width="1.15" stroke-linecap="round" opacity="0.85"/>' +
      '</svg>',

    bK: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 45 45" class="piece-svg">' +
      '<g fill="' + B_FILL + '" stroke="' + B_STROKE + '" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">' +
      '<path d="M22.5 11.63V6M20 8h5" fill="none"/>' +
      '<path d="M22.5 25s4.5-7.5 3-10.5c0 0-1-2.5-3-2.5s-3 2.5-3 2.5c-1.5 3 3 10.5 3 10.5"/>' +
      '<path d="M11.5 37c5.5 3.5 15.5 3.5 21 0v-7s9-4.5 6-10.5c-4-6.5-13.5-3.5-16 4V27v-3.5c-3.5-7.5-13-10.5-16-4-3 6 5 10 5 10V37z"/>' +
      '</g>' +
      '<path d="M11.5 30c5.5-3 15.5-3 21 0m-21 3.5c5.5-3 15.5-3 21 0m-21 3.5c5.5-3 15.5-3 21 0" fill="none" stroke="' + B_LINE + '" stroke-width="1.25" stroke-linecap="round"/>' +
      '<path d="M20 8h5M22.5 6v5.63" fill="none" stroke="' + B_STROKE + '" stroke-width="1.7" stroke-linecap="round"/>' +
      '</svg>'
  };

  var NAMES_JA = {
    P: 'ポーン',
    N: 'ナイト',
    B: 'ビショップ',
    R: 'ルーク',
    Q: 'クイーン',
    K: 'キング'
  };

  var VALUES = {
    P: 1,
    N: 3,
    B: 3,
    R: 5,
    Q: 9,
    K: 0
  };

  function getSvg(code) {
    return SVGS[code] || '';
  }

  NS.Pieces = {
    SVGS: SVGS,
    NAMES_JA: NAMES_JA,
    VALUES: VALUES,
    getSvg: getSvg
  };
})(window);
