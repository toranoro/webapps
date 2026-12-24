(function (global) {
  'use strict';

  var Xmas = global.XmasApp = global.XmasApp || {};

  function makeCanvas(w, h) {
    var c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  }

  function createGLTexture(gl, canvas, repeat) {
    var tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
    var wrap = repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.generateMipmap(gl.TEXTURE_2D);
    return tex;
  }

  function createWhiteTexture(gl) {
    var tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(
      gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA,
      gl.UNSIGNED_BYTE, new Uint8Array([255, 255, 255, 255])
    );
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    return tex;
  }

  // Deterministic pseudo-random helper for clean consistent textures
  function makeRng(seed) {
    var s = seed | 0;
    return function () {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }

  // Cobblestone snowy medieval street texture
  function buildCobbleCanvas() {
    var size = 256;
    var c = makeCanvas(size, size);
    var ctx = c.getContext('2d');
    var rng = makeRng(42);

    // Dark blue-gray mortar base
    ctx.fillStyle = '#364256';
    ctx.fillRect(0, 0, size, size);

    var rows = 10;
    var rowH = size / rows;
    for (var r = 0; r < rows; r++) {
      var cols = 8;
      var colW = size / cols;
      var offset = (r % 2) * (colW * 0.5);
      for (var col = -1; col <= cols; col++) {
        var x = col * colW + offset;
        var y = r * rowH;
        var shade = 92 + Math.floor(rng() * 34);
        var cool = Math.floor(rng() * 14);
        ctx.fillStyle = 'rgb(' + shade + ',' + (shade + 8) + ',' + (shade + 22 + cool) + ')';
        ctx.beginPath();
        ctx.roundRect ? ctx.roundRect(x + 2, y + 2, colW - 4, rowH - 4, 5) : ctx.rect(x + 2, y + 2, colW - 4, rowH - 4);
        ctx.fill();

        // Frosted snow dust in mortar/edges
        if (rng() > 0.35) {
          ctx.fillStyle = 'rgba(220, 236, 255, ' + (0.16 + rng() * 0.25).toFixed(2) + ')';
          ctx.fillRect(x + 2, y + 2, colW - 4, 4);
        }
      }
    }

    // Soft snowy side drifts (snow piled along street edges X=0 and X=1)
    var leftSnow = ctx.createLinearGradient(0, 0, size * 0.28, 0);
    leftSnow.addColorStop(0, 'rgba(235, 245, 255, 0.92)');
    leftSnow.addColorStop(0.55, 'rgba(220, 235, 252, 0.42)');
    leftSnow.addColorStop(1, 'rgba(220, 235, 252, 0.0)');
    ctx.fillStyle = leftSnow;
    ctx.fillRect(0, 0, size * 0.28, size);

    var rightSnow = ctx.createLinearGradient(size, 0, size * 0.72, 0);
    rightSnow.addColorStop(0, 'rgba(235, 245, 255, 0.92)');
    rightSnow.addColorStop(0.55, 'rgba(220, 235, 252, 0.42)');
    rightSnow.addColorStop(1, 'rgba(220, 235, 252, 0.0)');
    ctx.fillStyle = rightSnow;
    ctx.fillRect(size * 0.72, 0, size * 0.28, size);

    return c;
  }

  // Soft snowy ground texture with sparkle grain
  function buildSnowCanvas() {
    var size = 128;
    var c = makeCanvas(size, size);
    var ctx = c.getContext('2d');
    var rng = makeRng(108);
    ctx.fillStyle = '#d9e7f7';
    ctx.fillRect(0, 0, size, size);
    for (var i = 0; i < 180; i++) {
      var x = rng() * size;
      var y = rng() * size;
      var r = 1 + rng() * 4;
      ctx.fillStyle = rng() > 0.5 ? 'rgba(255,255,255,0.45)' : 'rgba(176,198,228,0.28)';
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    return c;
  }

  // Medieval half-timbered European facade texture (with stone base, timber beams, windows & door)
  function buildFacadeCanvas(palette, variant) {
    var w = 256;
    var h = 256;
    var c = makeCanvas(w, h);
    var ctx = c.getContext('2d');
    var rng = makeRng(700 + variant * 53);

    // Base plaster wall
    ctx.fillStyle = palette.wall;
    ctx.fillRect(0, 0, w, h);

    // Subtle plaster texture mottling
    for (var i = 0; i < 220; i++) {
      ctx.fillStyle = rng() > 0.5 ? 'rgba(255,250,240,0.08)' : 'rgba(70,50,35,0.06)';
      ctx.fillRect(rng() * w, rng() * h, 8 + rng() * 18, 8 + rng() * 14);
    }

    // Ground floor stone foundation (bottom 30%)
    var stoneY = h * 0.68;
    ctx.fillStyle = '#7e7d82';
    ctx.fillRect(0, stoneY, w, h - stoneY);
    for (var sy = stoneY; sy < h; sy += 16) {
      var off = ((sy / 16) | 0) % 2 * 14;
      for (var sx = -14; sx < w; sx += 28) {
        var v = 112 + Math.floor(rng() * 34);
        ctx.fillStyle = 'rgb(' + v + ',' + (v + 2) + ',' + (v + 6) + ')';
        ctx.fillRect(sx + off + 1, sy + 1, 26, 14);
      }
    }

    // Dark oak timber beams (Tudor / Alsace style!)
    ctx.fillStyle = palette.beam;
    var bt = 11;
    // Horizontal floor dividers
    ctx.fillRect(0, 0, w, bt);
    ctx.fillRect(0, h * 0.34 - bt * 0.5, w, bt);
    ctx.fillRect(0, stoneY - bt * 0.5, w, bt + 2);
    // Vertical posts
    ctx.fillRect(0, 0, bt, stoneY);
    ctx.fillRect(w - bt, 0, bt, stoneY);
    ctx.fillRect(w * 0.5 - bt * 0.5, 0, bt, stoneY);
    // Diagonal bracing
    ctx.strokeStyle = palette.beam;
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(bt, h * 0.34); ctx.lineTo(w * 0.28, bt);
    ctx.moveTo(w - bt, h * 0.34); ctx.lineTo(w * 0.72, bt);
    ctx.moveTo(bt, stoneY); ctx.lineTo(w * 0.24, h * 0.34);
    ctx.moveTo(w - bt, stoneY); ctx.lineTo(w * 0.76, h * 0.34);
    ctx.stroke();

    // Helper for cozy lit medieval window with wooden shutters
    function drawWindow(wx, wy, ww, wh, lit) {
      // Shutters
      ctx.fillStyle = palette.shutter;
      ctx.fillRect(wx - 12, wy, 10, wh);
      ctx.fillRect(wx + ww + 2, wy, 10, wh);
      // Frame
      ctx.fillStyle = '#3a2419';
      ctx.fillRect(wx - 3, wy - 3, ww + 6, wh + 6);
      // Glass
      if (lit) {
        var wg = ctx.createRadialGradient(wx + ww * 0.5, wy + wh * 0.45, 2, wx + ww * 0.5, wy + wh * 0.5, ww * 0.85);
        wg.addColorStop(0, '#fff7cc');
        wg.addColorStop(0.55, '#ffbe52');
        wg.addColorStop(1, '#d97b28');
        ctx.fillStyle = wg;
      } else {
        ctx.fillStyle = '#25324a';
      }
      ctx.fillRect(wx, wy, ww, wh);
      // Mullion cross
      ctx.fillStyle = '#3a2419';
      ctx.fillRect(wx + ww * 0.5 - 2, wy, 4, wh);
      ctx.fillRect(wx, wy + wh * 0.48 - 2, ww, 4);
      // Snowy sill
      ctx.fillStyle = '#eef5ff';
      ctx.fillRect(wx - 6, wy + wh + 2, ww + 12, 6);
    }

    // Upper floor windows
    drawWindow(w * 0.16, h * 0.09, 44, 48, variant % 2 === 0);
    drawWindow(w * 0.67, h * 0.09, 44, 48, true);

    // Middle floor windows
    drawWindow(w * 0.16, h * 0.42, 46, 50, true);
    drawWindow(w * 0.67, h * 0.42, 46, 50, variant % 3 !== 0);

    // Ground floor arched oak door & small warm shop window
    var doorX = w * 0.20;
    var doorY = h * 0.74;
    var doorW = 42;
    var doorH = h - doorY;
    ctx.fillStyle = '#4e3120';
    ctx.beginPath();
    ctx.moveTo(doorX, h);
    ctx.lineTo(doorX, doorY + 18);
    ctx.arc(doorX + doorW * 0.5, doorY + 18, doorW * 0.5, Math.PI, 0, false);
    ctx.lineTo(doorX + doorW, h);
    ctx.closePath();
    ctx.fill();
    // Door wreath!
    ctx.strokeStyle = '#2d7a42';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(doorX + doorW * 0.5, doorY + 26, 9, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#e0343e';
    ctx.beginPath();
    ctx.arc(doorX + doorW * 0.5, doorY + 18, 3, 0, Math.PI * 2);
    ctx.fill();

    // Ground floor glowing shop window
    drawWindow(w * 0.62, h * 0.74, 58, 38, true);

    return c;
  }

  // Snow-dusted roof tile texture
  function buildRoofCanvas(tileHex, seed) {
    var w = 128;
    var h = 128;
    var c = makeCanvas(w, h);
    var ctx = c.getContext('2d');
    var rng = makeRng(seed);

    ctx.fillStyle = tileHex;
    ctx.fillRect(0, 0, w, h);

    // Scalloped roof shingles
    var rows = 8;
    var rh = h / rows;
    for (var r = 0; r < rows; r++) {
      var off = (r % 2) * 8;
      for (var x = -16; x < w + 16; x += 16) {
        ctx.fillStyle = rng() > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.16)';
        ctx.beginPath();
        ctx.arc(x + off + 8, r * rh + rh * 0.5, 8, 0, Math.PI, false);
        ctx.fill();
      }
      // Snow frosting on rows
      ctx.fillStyle = 'rgba(232, 242, 255, ' + (0.35 + (r / rows) * 0.35).toFixed(2) + ')';
      ctx.fillRect(0, r * rh, w, rh * 0.55);
    }

    // Thick snowy blanket near lower eaves (top/bottom depending on UV)
    var snowGrad = ctx.createLinearGradient(0, 0, 0, h * 0.45);
    snowGrad.addColorStop(0, 'rgba(244, 249, 255, 0.92)');
    snowGrad.addColorStop(1, 'rgba(232, 242, 255, 0.10)');
    ctx.fillStyle = snowGrad;
    ctx.fillRect(0, 0, w, h * 0.45);

    return c;
  }

  // Stone Gothic church wall texture
  function buildStoneCanvas() {
    var size = 128;
    var c = makeCanvas(size, size);
    var ctx = c.getContext('2d');
    var rng = makeRng(321);
    ctx.fillStyle = '#5c5e6e';
    ctx.fillRect(0, 0, size, size);
    for (var r = 0; r < 8; r++) {
      var y = r * 16;
      var off = (r % 2) * 16;
      for (var x = -16; x < size; x += 32) {
        var v = 104 + Math.floor(rng() * 34);
        ctx.fillStyle = 'rgb(' + v + ',' + (v + 2) + ',' + (v + 12) + ')';
        ctx.fillRect(x + off + 1, y + 1, 30, 14);
      }
    }
    return c;
  }

  Xmas.buildTextures = function (gl) {
    var palettes = Xmas.CONFIG.facadePalettes;
    var facades = [];
    var roofs = [];
    for (var i = 0; i < palettes.length; i++) {
      facades.push(createGLTexture(gl, buildFacadeCanvas(palettes[i], i), false));
      roofs.push(createGLTexture(gl, buildRoofCanvas(palettes[i].roof, 900 + i * 17), true));
    }

    return {
      white: createWhiteTexture(gl),
      cobble: createGLTexture(gl, buildCobbleCanvas(), true),
      snow: createGLTexture(gl, buildSnowCanvas(), true),
      stone: createGLTexture(gl, buildStoneCanvas(), true),
      facades: facades,
      roofs: roofs
    };
  };
})(window);
