(function (global) {
  'use strict';

  var Xmas = global.XmasApp = global.XmasApp || {};

  Xmas.CONFIG = {
    appName: '走れ！あかはなのサンタびん',
    appSubTitle: 'Noel Delivery',
    version: '1.3.0',
    buildDate: '2026-12-24',
    license: 'MIT',
    copyright: 'Copyright (c) 2026 Noel Delivery Contributors',
    manualUrl: './manual/index.html',

    // Street & town layout (world units; camera flies toward -Z)
    streetHalfWidth: 6.4,       // Half width from center to building facade
    segmentLength: 14.0,        // Z length of each town block
    visibleSegmentsAhead: 12,   // Number of blocks ahead
    visibleSegmentsBehind: 2,   // Number of blocks behind
    cruiseSpeedClassic: 11.8,   // Units / sec in 30s classic mode
    cruiseSpeedMax: 16.4,       // Exciting speed ramp in final seconds
    cruiseSpeedRelax: 8.6,      // Cozy pace in relax mode
    cruiseSpeedAmbient: 7.4,    // Serene snow-globe pace in ambient mode

    // Cloud & Rudolph glowing red nose event tuning
    cloudFirstDelayClassic: 11, // Seconds until first dark cloud bank
    cloudFirstDelayAmbient: 14,
    cloudRepeatMin: 28,
    cloudRepeatMax: 40,
    cloudFadeInSec: 2.2,
    cloudHoldSec: 6.8,
    cloudFadeOutSec: 2.5,

    // Classic game timing
    classicDuration: 30,        // Seconds (snappy & fun 30-second dash!)
    comboWindow: 4.2,           // Seconds between deliveries to keep combo

    // Peeking children tuning
    childActiveMaxClassic: 6,
    childActiveMaxRelax: 5,
    childActiveMaxAmbient: 5,
    childDurationClassic: 7.4,  // Seconds before child closes window
    childDurationRelax: 12.5,
    childDurationAmbient: 11.0,
    goldChildChance: 0.17,      // Special golden star child!

    // Present physics
    presentFlightMin: 0.42,
    presentFlightMax: 0.68,

    // Target hitboxes (CSS pixels, scaled slightly for touch devices)
    baseTapRadiusPx: 54,
    starTapRadiusPx: 44,

    // Gift box palette [boxHex, ribbonHex]
    giftPalettes: [
      [[0.88, 0.16, 0.22], [1.00, 0.85, 0.28]], // Crimson & Gold
      [[0.13, 0.56, 0.34], [0.98, 0.82, 0.28]], // Pine Green & Gold
      [[0.18, 0.42, 0.86], [0.95, 0.96, 1.00]], // Royal Blue & Silver
      [[0.78, 0.25, 0.68], [1.00, 0.90, 0.42]], // Berry & Champagne
      [[0.96, 0.52, 0.14], [1.00, 0.95, 0.78]], // Amber & Cream
      [[0.95, 0.80, 0.20], [0.85, 0.16, 0.22]]  // Gold & Red
    ],

    // Child hat & scarf palette
    childOutfits: [
      [0.92, 0.20, 0.25], // Red
      [0.20, 0.68, 0.42], // Emerald
      [0.28, 0.56, 0.94], // Sky Blue
      [0.95, 0.62, 0.18], // Warm Orange
      [0.86, 0.36, 0.68], // Rose Pink
      [0.58, 0.42, 0.88]  // Lavender
    ],

    // House facade tint palette (half-timbered European charm)
    facadePalettes: [
      { wall: '#f0e2c8', beam: '#4a3022', shutter: '#2d5a45', roof: '#46322f' }, // Cream + Pine
      { wall: '#e8c9a8', beam: '#472d1f', shutter: '#7a2f2a', roof: '#5a3832' }, // Warm Ochre + Crimson
      { wall: '#e2c5c5', beam: '#3f2928', shutter: '#354d63', roof: '#343b4a' }, // Dusty Rose + Slate
      { wall: '#cdd9c5', beam: '#3e3022', shutter: '#6e3a28', roof: '#3e3a3f' }, // Sage + Chestnut
      { wall: '#d8e0ea', beam: '#343138', shutter: '#7c3230', roof: '#2f3848' }, // Frost Blue + Burgundy
      { wall: '#edd5aa', beam: '#452f1e', shutter: '#2b4f60', roof: '#56342e' }  // Honey Gold + Teal
    ],

    ranks: [
      { min: 0,    title: '見習いサンタ',        badge: '🎄' },
      { min: 600,  title: '街のやさしいサンタ',  badge: '🎁' },
      { min: 1200, title: '星降る夜のサンタ',    badge: '⭐' },
      { min: 2000, title: '伝説のサンタクロース', badge: '🛷' },
      { min: 3000, title: '聖夜の奇跡マスター',  badge: '👑' }
    ]
  };
})(window);
