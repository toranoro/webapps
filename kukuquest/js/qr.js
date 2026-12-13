/* KUKU QUEST - Pure Vanilla JS QR Code Encoder (ISO/IEC 18004 Byte Mode, Versions 1..10, EC Level M/L) */
(function (global) {
  'use strict';

  // GF(256) with primitive polynomial x^8 + x^4 + x^3 + x^2 + 1 (0x11d)
  const GF_EXP = new Uint8Array(512);
  const GF_LOG = new Uint8Array(256);
  (() => {
    let x = 1;
    for (let i = 0; i < 255; i++) {
      GF_EXP[i] = x;
      GF_LOG[x] = i;
      x <<= 1;
      if (x & 0x100) x ^= 0x11d;
    }
    for (let i = 255; i < 512; i++) {
      GF_EXP[i] = GF_EXP[i - 255];
    }
  })();

  function gfMul(a, b) {
    if (a === 0 || b === 0) return 0;
    return GF_EXP[GF_LOG[a] + GF_LOG[b]];
  }

  function rsGeneratorPoly(degree) {
    let poly = [1];
    for (let i = 0; i < degree; i++) {
      const next = new Array(poly.length + 1).fill(0);
      const factor = GF_EXP[i];
      for (let j = 0; j < poly.length; j++) {
        next[j] ^= poly[j];
        next[j + 1] ^= gfMul(poly[j], factor);
      }
      poly = next;
    }
    return poly;
  }

  function rsEncode(dataBytes, ecCount) {
    const gen = rsGeneratorPoly(ecCount);
    const buf = new Uint8Array(dataBytes.length + ecCount);
    buf.set(dataBytes, 0);
    for (let i = 0; i < dataBytes.length; i++) {
      const coef = buf[i];
      if (coef !== 0) {
        for (let j = 0; j < gen.length; j++) {
          buf[i + j] ^= gfMul(gen[j], coef);
        }
      }
    }
    return buf.slice(dataBytes.length);
  }

  // Versions 1..10 EC Level M (ecBits = 0b00) and fallback L (ecBits = 0b01)
  // Format: [version, totalDataBytes, ecPerBlock, g1Count, g1Data, g2Count, g2Data, ecBits]
  const RS_TABLE_M = [
    [1,  16, 10, 1, 16, 0, 0, 0],
    [2,  28, 16, 1, 28, 0, 0, 0],
    [3,  44, 26, 1, 44, 0, 0, 0],
    [4,  64, 18, 2, 32, 0, 0, 0],
    [5,  86, 24, 2, 43, 0, 0, 0],
    [6,  108, 16, 4, 27, 0, 0, 0],
    [7,  124, 18, 4, 31, 0, 0, 0],
    [8,  154, 22, 2, 38, 2, 39, 0],
    [9,  182, 22, 3, 36, 2, 37, 0],
    [10, 216, 26, 4, 43, 1, 44, 0]
  ];

  const RS_TABLE_L = [
    [10, 274, 18, 2, 68, 2, 69, 1],
    [12, 370, 24, 2, 92, 2, 93, 1]
  ];

  const ALIGN_POS = {
    1: [],
    2: [6, 18],
    3: [6, 22],
    4: [6, 26],
    5: [6, 30],
    6: [6, 34],
    7: [6, 22, 38],
    8: [6, 24, 42],
    9: [6, 26, 46],
    10: [6, 28, 50],
    12: [6, 32, 58]
  };

  function encodeUtf8Bytes(str) {
    if (typeof TextEncoder !== 'undefined') {
      return Array.from(new TextEncoder().encode(str));
    }
    const utf8 = unescape(encodeURIComponent(str));
    const arr = [];
    for (let i = 0; i < utf8.length; i++) arr.push(utf8.charCodeAt(i));
    return arr;
  }

  function chooseSpec(byteLen) {
    for (const row of RS_TABLE_M) {
      const cciBits = row[0] >= 10 ? 16 : 8;
      const overheadBits = 4 + cciBits;
      const capacityBytes = Math.floor((row[1] * 8 - overheadBits) / 8);
      if (byteLen <= capacityBytes) return row;
    }
    for (const row of RS_TABLE_L) {
      const cciBits = row[0] >= 10 ? 16 : 8;
      const capacityBytes = Math.floor((row[1] * 8 - (4 + cciBits)) / 8);
      if (byteLen <= capacityBytes) return row;
    }
    return RS_TABLE_L[RS_TABLE_L.length - 1];
  }

  function buildCodewords(bytes, spec) {
    const [ver, totalDataBytes, ecPerBlock, g1Count, g1Data, g2Count, g2Data] = spec;
    const cciBits = ver >= 10 ? 16 : 8;
    const maxDataBytes = Math.floor((totalDataBytes * 8 - (4 + cciBits)) / 8);
    const payload = bytes.slice(0, maxDataBytes);

    const bits = [];
    const pushBits = (val, len) => {
      for (let i = len - 1; i >= 0; i--) bits.push((val >> i) & 1);
    };

    // Byte mode indicator (0100) + character count + UTF-8 payload
    pushBits(0b0100, 4);
    pushBits(payload.length, cciBits);
    payload.forEach((b) => pushBits(b, 8));

    const totalDataBits = totalDataBytes * 8;
    const termLen = Math.min(4, totalDataBits - bits.length);
    for (let i = 0; i < termLen; i++) bits.push(0);
    while (bits.length % 8 !== 0) bits.push(0);

    const dataCodewords = [];
    for (let i = 0; i < bits.length; i += 8) {
      let byteVal = 0;
      for (let b = 0; b < 8; b++) byteVal = (byteVal << 1) | bits[i + b];
      dataCodewords.push(byteVal);
    }
    const padBytes = [0xec, 0x11];
    let pIdx = 0;
    while (dataCodewords.length < totalDataBytes) {
      dataCodewords.push(padBytes[pIdx % 2]);
      pIdx++;
    }

    // Split into RS blocks and interleave
    const dataBlocks = [];
    const ecBlocks = [];
    let offset = 0;
    for (let i = 0; i < g1Count; i++) {
      const blk = dataCodewords.slice(offset, offset + g1Data);
      offset += g1Data;
      dataBlocks.push(blk);
      ecBlocks.push(rsEncode(blk, ecPerBlock));
    }
    for (let i = 0; i < g2Count; i++) {
      const blk = dataCodewords.slice(offset, offset + g2Data);
      offset += g2Data;
      dataBlocks.push(blk);
      ecBlocks.push(rsEncode(blk, ecPerBlock));
    }

    const out = [];
    const maxD = Math.max(g1Data, g2Data);
    for (let i = 0; i < maxD; i++) {
      for (const blk of dataBlocks) {
        if (i < blk.length) out.push(blk[i]);
      }
    }
    for (let i = 0; i < ecPerBlock; i++) {
      for (const blk of ecBlocks) {
        if (i < blk.length) out.push(blk[i]);
      }
    }
    return out;
  }

  function bchFormatInfo(ecBits, maskId) {
    const data = ((ecBits & 3) << 3) | (maskId & 7);
    let rem = data << 10;
    const poly = 0x537;
    for (let i = 4; i >= 0; i--) {
      if (rem & (1 << (i + 10))) rem ^= poly << i;
    }
    return ((data << 10) | rem) ^ 0x5412;
  }

  function bchVersionInfo(ver) {
    let rem = ver << 12;
    const poly = 0x1f25;
    for (let i = 5; i >= 0; i--) {
      if (rem & (1 << (i + 12))) rem ^= poly << i;
    }
    return (ver << 12) | rem;
  }

  function createMatrix(ver) {
    const size = 17 + 4 * ver;
    const mod = Array.from({ length: size }, () => new Int8Array(size)); // 0=white, 1=black
    const isFunc = Array.from({ length: size }, () => new Uint8Array(size));

    const setFunc = (r, c, val) => {
      if (r >= 0 && r < size && c >= 0 && c < size) {
        mod[r][c] = val ? 1 : 0;
        isFunc[r][c] = 1;
      }
    };

    const drawFinder = (r0, c0) => {
      for (let dr = -1; dr <= 7; dr++) {
        for (let dc = -1; dc <= 7; dc++) {
          const r = r0 + dr;
          const c = c0 + dc;
          if (r < 0 || r >= size || c < 0 || c >= size) continue;
          const inOuter = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
          const onRing = dr === 0 || dr === 6 || dc === 0 || dc === 6;
          const inCore = dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4;
          setFunc(r, c, inOuter && (onRing || inCore) ? 1 : 0);
        }
      }
    };

    drawFinder(0, 0);
    drawFinder(0, size - 7);
    drawFinder(size - 7, 0);

    // Alignment patterns
    const aligns = ALIGN_POS[ver] || [];
    for (const ar of aligns) {
      for (const ac of aligns) {
        if ((ar === 6 && ac === 6) || (ar === 6 && ac === size - 7) || (ar === size - 7 && ac === 6)) continue;
        for (let dr = -2; dr <= 2; dr++) {
          for (let dc = -2; dc <= 2; dc++) {
            const onEdge = Math.abs(dr) === 2 || Math.abs(dc) === 2 || (dr === 0 && dc === 0);
            setFunc(ar + dr, ac + dc, onEdge ? 1 : 0);
          }
        }
      }
    }

    // Timing patterns
    for (let i = 8; i < size - 8; i++) {
      setFunc(6, i, i % 2 === 0 ? 1 : 0);
      setFunc(i, 6, i % 2 === 0 ? 1 : 0);
    }

    // Dark module + reserve Format Info areas
    setFunc(size - 8, 8, 1);
    for (let i = 0; i <= 8; i++) {
      if (i !== 6) {
        isFunc[8][i] = 1;
        isFunc[i][8] = 1;
      }
    }
    for (let i = size - 8; i < size; i++) {
      isFunc[8][i] = 1;
      if (i < size - 7) isFunc[i][8] = 1;
    }

    // Version info areas (version >= 7)
    if (ver >= 7) {
      const vBits = bchVersionInfo(ver);
      for (let i = 0; i < 18; i++) {
        const bit = (vBits >> i) & 1;
        const a = Math.floor(i / 3);
        const b = size - 11 + (i % 3);
        setFunc(a, b, bit);
        setFunc(b, a, bit);
      }
    }

    return { size, mod, isFunc };
  }

  function applyMaskAndFormat(base, codewords, ecBits, maskId) {
    const { size, mod: baseMod, isFunc } = base;
    const mod = baseMod.map((row) => new Int8Array(row));

    const maskPred = (r, c) => {
      switch (maskId) {
        case 0: return (r + c) % 2 === 0;
        case 1: return r % 2 === 0;
        case 2: return c % 3 === 0;
        case 3: return (r + c) % 3 === 0;
        case 4: return (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0;
        case 5: return ((r * c) % 2) + ((r * c) % 3) === 0;
        case 6: return (((r * c) % 2) + ((r * c) % 3)) % 2 === 0;
        default: return (((r + c) % 2) + ((r * c) % 3)) % 2 === 0;
      }
    };

    let bitIdx = 0;
    const totalBits = codewords.length * 8;
    let dirUp = true;
    for (let right = size - 1; right >= 1; right -= 2) {
      if (right === 6) right = 5;
      for (let step = 0; step < size; step++) {
        const r = dirUp ? (size - 1 - step) : step;
        for (let lr = 0; lr < 2; lr++) {
          const c = right - lr;
          if (isFunc[r][c]) continue;
          let bit = 0;
          if (bitIdx < totalBits) {
            bit = (codewords[bitIdx >> 3] >> (7 - (bitIdx & 7))) & 1;
            bitIdx++;
          }
          mod[r][c] = bit ^ (maskPred(r, c) ? 1 : 0);
        }
      }
      dirUp = !dirUp;
    }

    // Write 15-bit format info around finders
    const fmt = bchFormatInfo(ecBits, maskId);
    for (let i = 0; i < 15; i++) {
      const b = (fmt >> i) & 1;
      if (i < 6) mod[i][8] = b;
      else if (i < 8) mod[i + 1][8] = b;
      else mod[size - 15 + i][8] = b;

      if (i < 8) mod[8][size - 1 - i] = b;
      else if (i < 9) mod[8][7] = b;
      else mod[8][14 - i] = b;
    }
    return mod;
  }

  function penaltyScore(mod) {
    const n = mod.length;
    let score = 0;
    // Rule 1: 5+ consecutive same-color modules
    for (let r = 0; r < n; r++) {
      let runC = 1, runR = 1;
      for (let c = 1; c < n; c++) {
        if (mod[r][c] === mod[r][c - 1]) runC++; else { if (runC >= 5) score += 3 + (runC - 5); runC = 1; }
        if (mod[c][r] === mod[c - 1][r]) runR++; else { if (runR >= 5) score += 3 + (runR - 5); runR = 1; }
      }
      if (runC >= 5) score += 3 + (runC - 5);
      if (runR >= 5) score += 3 + (runR - 5);
    }
    // Rule 2: 2x2 blocks
    for (let r = 0; r < n - 1; r++) {
      for (let c = 0; c < n - 1; c++) {
        const v = mod[r][c];
        if (v === mod[r][c + 1] && v === mod[r + 1][c] && v === mod[r + 1][c + 1]) score += 3;
      }
    }
    // Rule 4: dark ratio
    let dark = 0;
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (mod[r][c]) dark++;
    const pct = (dark * 100) / (n * n);
    score += Math.floor(Math.abs(pct - 50) / 5) * 10;
    return score;
  }

  function encode(text) {
    const bytes = encodeUtf8Bytes(String(text || ''));
    const spec = chooseSpec(bytes.length);
    const codewords = buildCodewords(bytes, spec);
    const base = createMatrix(spec[0]);
    const ecBits = spec[7];

    let bestMod = null;
    let bestScore = Infinity;
    for (let m = 0; m < 8; m++) {
      const cand = applyMaskAndFormat(base, codewords, ecBits, m);
      const sc = penaltyScore(cand);
      if (sc < bestScore) {
        bestScore = sc;
        bestMod = cand;
      }
    }
    return bestMod;
  }

  function drawToCanvas(canvas, text, options = {}) {
    if (!canvas) return null;
    const mod = encode(text);
    const n = mod.length;
    const quiet = options.quietModules !== undefined ? options.quietModules : 3;
    const totalMods = n + quiet * 2;
    const targetPx = options.sizePx || canvas.width || 120;
    const cell = Math.max(2, Math.floor(targetPx / totalMods));
    const pxSize = totalMods * cell;

    canvas.width = pxSize;
    canvas.height = pxSize;
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = options.lightColor || '#ffffff';
    ctx.fillRect(0, 0, pxSize, pxSize);
    ctx.fillStyle = options.darkColor || '#000000';

    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        if (mod[r][c]) {
          ctx.fillRect((c + quiet) * cell, (r + quiet) * cell, cell, cell);
        }
      }
    }
    return mod;
  }

  global.KukuQR = {
    encode,
    drawToCanvas
  };
})(window);
