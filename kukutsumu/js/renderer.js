(function (global) {
  'use strict';

  var FACTOR_PALETTES = {
    2: { top: '#FFD3DC', bot: '#FF9BB2', stroke: '#C85A77', text: '#3F1B27' },
    3: { top: '#C4ECFF', bot: '#73C7F8', stroke: '#2D82BB', text: '#163047' },
    4: { top: '#C8F5DC', bot: '#7ADDA8', stroke: '#2C8C5A', text: '#153A27' },
    5: { top: '#FFE3BF', bot: '#FFBB70', stroke: '#C4731E', text: '#422609' },
    6: { top: '#E4D4FF', bot: '#BFA0FF', stroke: '#6E4BB8', text: '#291A4A' },
    7: { top: '#C2F2F0', bot: '#6FD6D2', stroke: '#248785', text: '#103838' },
    8: { top: '#FFD0E6', bot: '#FA96C4', stroke: '#B9477D', text: '#3F162B' },
    9: { top: '#CED9FF', bot: '#95AEFF', stroke: '#455FB8', text: '#1A244A' }
  };

  function drawScallop(ctx, cx, cy, outerR, innerR, points) {
    var total = points * 2;
    var pts = [];
    for (var i = 0; i < total; i++) {
      var angle = (i * Math.PI) / points - Math.PI / 2;
      var r = (i % 2 === 0) ? outerR : innerR;
      pts.push({
        x: cx + Math.cos(angle) * r,
        y: cy + Math.sin(angle) * r
      });
    }
    ctx.beginPath();
    for (var j = 0; j < total; j++) {
      var prev = pts[(j - 1 + total) % total];
      var cur = pts[j];
      var next = pts[(j + 1) % total];
      var mx1 = (prev.x + cur.x) * 0.5;
      var my1 = (prev.y + cur.y) * 0.5;
      var mx2 = (cur.x + next.x) * 0.5;
      var my2 = (cur.y + next.y) * 0.5;
      if (j === 0) ctx.moveTo(mx1, my1);
      ctx.quadraticCurveTo(cur.x, cur.y, mx2, my2);
    }
    ctx.closePath();
  }

  function drawStar(ctx, cx, cy, rOuter, rInner, points) {
    var total = points * 2;
    ctx.beginPath();
    for (var i = 0; i < total; i++) {
      var ang = (i * Math.PI) / points - Math.PI / 2;
      var r = (i % 2 === 0) ? rOuter : rInner;
      var x = cx + Math.cos(ang) * r;
      var y = cy + Math.sin(ang) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
  }

  function KukuRenderer(canvas, engine) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.engine = engine;
    this.cssWidth = 400;
    this.cssHeight = 400;
    this.dpr = 1;
    this.resize();
  }

  KukuRenderer.prototype.resize = function () {
    var parent = this.canvas.parentElement;
    if (!parent) return;
    var rect = parent.getBoundingClientRect();
    var w = Math.max(200, Math.floor(rect.width));
    var h = Math.max(200, Math.floor(rect.height));
    var dpr = Math.min(2.5, global.devicePixelRatio || 1);

    this.cssWidth = w;
    this.cssHeight = h;
    this.dpr = dpr;

    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);
    this.canvas.style.width = w + 'px';
    this.canvas.style.height = h + 'px';

    // Compute optimal staggered hex grid metrics so all 6x6 balls fill the board gracefully
    var cols = this.engine.cols;
    var rows = this.engine.rows;
    var padX = Math.max(10, Math.min(24, w * 0.032));
    var padY = Math.max(10, Math.min(24, h * 0.032));
    var availW = w - padX * 2;
    var availH = h - padY * 2;

    // Width = (cols - 0.5)*dx + 2*R; with R = dx * 0.455 => width = (cols - 0.5 + 0.91)*dx = (cols + 0.41)*dx
    // Height = (rows - 1)*0.866*dx + 2*R => height = ((rows - 1)*0.866 + 0.91)*dx
    var sqrt3_2 = 0.8660254;
    var ratioR = 0.46;
    var dxByW = availW / (cols - 0.5 + ratioR * 2);
    var dxByH = availH / ((rows - 1) * sqrt3_2 + ratioR * 2);
    var dx = Math.min(dxByW, dxByH);
    var dy = dx * sqrt3_2;
    var radius = dx * ratioR;

    var gridW = (cols - 0.5) * dx + radius * 2;
    var gridH = (rows - 1) * dy + radius * 2;
    var originX = (w - gridW) * 0.5 + radius;
    var originY = (h - gridH) * 0.5 + radius;

    this.engine.updateLayout({
      width: w,
      height: h,
      dx: dx,
      dy: dy,
      radius: radius,
      originX: originX,
      originY: originY
    });
  };

  KukuRenderer.prototype.render = function () {
    var ctx = this.ctx;
    var eng = this.engine;
    var w = this.cssWidth;
    var h = this.cssHeight;
    var rBase = eng.layout.radius;

    ctx.save();
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    // Fever subtle shimmering backdrop
    if (eng.feverTimer > 0) {
      var pulse = 0.08 + 0.06 * Math.sin(eng.elapsed * 8);
      var fGrad = ctx.createRadialGradient(w * 0.5, h * 0.5, rBase, w * 0.5, h * 0.5, Math.max(w, h) * 0.65);
      fGrad.addColorStop(0, 'rgba(255, 224, 102, ' + (pulse + 0.08) + ')');
      fGrad.addColorStop(1, 'rgba(255, 130, 175, ' + pulse + ')');
      ctx.fillStyle = fGrad;
      ctx.fillRect(0, 0, w, h);
    }

    // Screen shake
    if (eng.shakeTimer > 0) {
      var mag = eng.shakeMag * Math.min(1, eng.shakeTimer * 4);
      ctx.translate((Math.random() - 0.5) * mag * 2, (Math.random() - 0.5) * mag * 2);
    }

    // Subtle slot dimples behind balls
    ctx.fillStyle = 'rgba(130, 175, 212, 0.13)';
    for (var sr = 0; sr < eng.rows; sr++) {
      for (var sc = 0; sc < eng.cols; sc++) {
        var sp = eng.slotToXY(sr, sc);
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, rBase * 0.72, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Selection lookup sets
    var selectedIds = {};
    var selectedOrder = {};
    for (var s = 0; s < eng.selected.length; s++) {
      selectedIds[eng.selected[s].id] = true;
      selectedOrder[eng.selected[s].id] = s + 1;
    }

    var hintIds = {};
    if (eng.hintTriple && eng.phase === 'playing') {
      for (var hi = 0; hi < eng.hintTriple.length; hi++) {
        hintIds[eng.hintTriple[hi].id] = true;
      }
    }

    var preview = eng.getSelectionPreview();
    var lineColor = '#38a3f1';
    if (preview.state === 'valid') lineColor = '#22b573';
    else if (preview.state === 'hard') lineColor = '#f5a623';
    else if (preview.state === 'invalid') lineColor = '#e85568';

    // Draw hint connecting line subtly behind balls
    if (eng.hintTriple && eng.selected.length === 0 && eng.phase === 'playing') {
      var hPulse = 0.38 + 0.28 * Math.sin(eng.elapsed * 6);
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 184, 24, ' + hPulse + ')';
      ctx.lineWidth = rBase * 0.24;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.setLineDash([rBase * 0.28, rBase * 0.22]);
      ctx.beginPath();
      for (var hj = 0; hj < eng.hintTriple.length; hj++) {
        var hb = eng.hintTriple[hj];
        if (hj === 0) ctx.moveTo(hb.x, hb.y);
        else ctx.lineTo(hb.x, hb.y);
      }
      if (eng.mode === 'tap') {
        ctx.closePath();
      }
      ctx.stroke();
      ctx.restore();
    }

    // Draw active link / trace line behind balls
    if (eng.selected.length > 0) {
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      if (eng.mode === 'tap' && eng.selected.length >= 2) {
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.82)';
        ctx.lineWidth = rBase * 0.34;
        ctx.beginPath();
        for (var ti = 0; ti < eng.selected.length; ti++) {
          var tb = eng.selected[ti];
          if (ti === 0) ctx.moveTo(tb.x, tb.y);
          else ctx.lineTo(tb.x, tb.y);
        }
        if (eng.selected.length === 3) ctx.closePath();
        ctx.stroke();

        ctx.strokeStyle = lineColor;
        ctx.lineWidth = rBase * 0.18;
        ctx.setLineDash([rBase * 0.34, rBase * 0.18]);
        ctx.lineDashOffset = -eng.elapsed * rBase * 1.4;
        ctx.stroke();
      } else if (eng.mode === 'trace') {
        // Outer white halo
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
        ctx.lineWidth = rBase * 0.56;
        ctx.beginPath();
        for (var i = 0; i < eng.selected.length; i++) {
          var sb = eng.selected[i];
          if (i === 0) ctx.moveTo(sb.x, sb.y);
          else ctx.lineTo(sb.x, sb.y);
        }
        if (eng.pointerActive && eng.selected.length < 3) {
          ctx.lineTo(eng.pointerPos.x, eng.pointerPos.y);
        }
        ctx.stroke();

        // Inner colored line
        ctx.strokeStyle = lineColor;
        ctx.lineWidth = rBase * 0.34;
        ctx.stroke();
      }
      ctx.restore();
    }

    // Draw non-selected balls first, selected balls on top
    var drawList = [];
    for (var r = 0; r < eng.rows; r++) {
      for (var c = 0; c < eng.cols; c++) {
        var b = eng.grid[r][c];
        if (b && !selectedIds[b.id]) drawList.push(b);
      }
    }
    for (var s2 = 0; s2 < eng.selected.length; s2++) {
      drawList.push(eng.selected[s2]);
    }

    for (var idx = 0; idx < drawList.length; idx++) {
      var ball = drawList[idx];
      var isSel = !!selectedIds[ball.id];
      var isHint = !!hintIds[ball.id] && !isSel;
      this.drawBall(ctx, ball, rBase, isSel, selectedOrder[ball.id] || 0, isHint, preview.state, lineColor, eng.elapsed);
    }

    // Tap ripples
    for (var rpIdx = 0; rpIdx < eng.tapRipples.length; rpIdx++) {
      var rp = eng.tapRipples[rpIdx];
      var rpA = Math.max(0, rp.life / rp.maxLife);
      ctx.save();
      ctx.globalAlpha = rpA * 0.72;
      ctx.strokeStyle = rp.color;
      ctx.lineWidth = Math.max(2, rBase * 0.14 * rpA);
      ctx.beginPath();
      ctx.arc(rp.x, rp.y, rp.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Clear beams (energy snap flash linking cleared balls)
    for (var bmIdx = 0; bmIdx < eng.clearBeams.length; bmIdx++) {
      var bm = eng.clearBeams[bmIdx];
      var bmA = Math.max(0, bm.life / bm.maxLife);
      ctx.save();
      ctx.globalAlpha = bmA;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(bm.pts[0].x, bm.pts[0].y);
      ctx.lineTo(bm.pts[1].x, bm.pts[1].y);
      ctx.lineTo(bm.pts[2].x, bm.pts[2].y);
      ctx.closePath();
      ctx.fillStyle = bm.isHard ? 'rgba(255, 224, 90, 0.22)' : 'rgba(56, 214, 145, 0.16)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
      ctx.lineWidth = Math.max(4, rBase * 0.36 * bmA);
      ctx.stroke();
      ctx.strokeStyle = bm.color;
      ctx.lineWidth = Math.max(2.5, rBase * 0.20 * bmA);
      ctx.stroke();
      for (var bp = 0; bp < bm.pts.length; bp++) {
        ctx.fillStyle = '#fff';
        ctx.strokeStyle = bm.color;
        ctx.lineWidth = Math.max(2, rBase * 0.1);
        ctx.beginPath();
        ctx.arc(bm.pts[bp].x, bm.pts[bp].y, rBase * (0.45 + 0.45 * bmA), 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }

    // Shockwaves
    for (var j = 0; j < eng.shockwaves.length; j++) {
      var sw = eng.shockwaves[j];
      var alpha = Math.max(0, sw.life / sw.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha * 0.85;
      ctx.strokeStyle = sw.color;
      ctx.lineWidth = Math.max(2, rBase * 0.22 * alpha);
      ctx.beginPath();
      ctx.arc(sw.x, sw.y, sw.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Particles
    for (var p = 0; p < eng.particles.length; p++) {
      var pt = eng.particles[p];
      var pa = Math.max(0, pt.life / pt.maxLife);
      ctx.save();
      ctx.globalAlpha = pa;
      ctx.fillStyle = pt.color;
      if (pt.star) {
        drawStar(ctx, pt.x, pt.y, pt.size * 1.35, pt.size * 0.58, 5);
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.size * pa + 1, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Floating score / formula callouts
    for (var k = 0; k < eng.floaters.length; k++) {
      var fl = eng.floaters[k];
      var fa = Math.max(0, Math.min(1, fl.life / (fl.maxLife * 0.6)));
      ctx.save();
      ctx.globalAlpha = fa;
      ctx.font = '900 ' + Math.round(fl.size) + 'px "Hiragino Maru Gothic ProN", "Yu Gothic UI", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineJoin = 'round';
      ctx.lineWidth = Math.max(4, fl.size * 0.26);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.96)';
      ctx.strokeText(fl.text, fl.x, fl.y);
      ctx.fillStyle = fl.color;
      ctx.fillText(fl.text, fl.x, fl.y);
      ctx.restore();
    }

    ctx.restore();
  };

  KukuRenderer.prototype.drawBall = function (ctx, ball, rBase, isSel, selOrder, isHint, previewState, lineColor, elapsed) {
    var isAnswer = ball.kind === 'answer';
    var r = isAnswer ? rBase * 1.07 : rBase * 0.95;

    // Gentle idle breathe
    var idleBob = Math.sin(elapsed * 2.4 + ball.phase) * rBase * 0.025;
    var sx = ball.scaleX * ball.spawnScale * (isSel ? 1.09 : 1);
    var sy = ball.scaleY * ball.spawnScale * (isSel ? 1.09 : 1);

    if (isHint) {
      var hp = 1 + 0.06 * Math.sin(elapsed * 7.5);
      sx *= hp;
      sy *= hp;
    }

    ctx.save();
    ctx.translate(ball.x, ball.y + idleBob);
    ctx.rotate(ball.rot);
    ctx.scale(sx, sy);

    // Selection glow ring
    if (isSel) {
      ctx.save();
      ctx.globalAlpha = 0.42;
      ctx.fillStyle = lineColor;
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.18, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else if (isHint) {
      ctx.save();
      ctx.globalAlpha = 0.4 + 0.25 * Math.sin(elapsed * 8);
      ctx.strokeStyle = '#ffbe0b';
      ctx.lineWidth = Math.max(3, r * 0.14);
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.08, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Drop shadow
    ctx.save();
    ctx.fillStyle = isAnswer ? 'rgba(130, 80, 10, 0.22)' : 'rgba(40, 75, 110, 0.18)';
    if (isAnswer) {
      drawScallop(ctx, 0, r * 0.1, r, r * 0.85, 10);
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.arc(0, r * 0.1, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Body
    if (isAnswer) {
      drawScallop(ctx, 0, 0, r, r * 0.85, 10);
      var ag = ctx.createLinearGradient(0, -r, 0, r);
      if (ball.errorFlash > 0) {
        ag.addColorStop(0, '#FFD0D6');
        ag.addColorStop(1, '#FF8090');
      } else {
        ag.addColorStop(0, '#FFF5A0');
        ag.addColorStop(0.55, '#FFD042');
        ag.addColorStop(1, '#F29A1F');
      }
      ctx.fillStyle = ag;
      ctx.fill();

      // Glossy top crescent
      ctx.save();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.52)';
      ctx.beginPath();
      ctx.ellipse(0, -r * 0.36, r * 0.48, r * 0.22, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Stroke
      drawScallop(ctx, 0, 0, r, r * 0.85, 10);
      ctx.lineWidth = isSel ? Math.max(3, r * 0.11) : Math.max(2, r * 0.085);
      ctx.strokeStyle = isSel ? lineColor : '#B56708';
      ctx.stroke();

      // Little crown/star spark at top
      ctx.save();
      ctx.fillStyle = '#FFF9C4';
      drawStar(ctx, 0, -r * 0.68, r * 0.16, r * 0.075, 4);
      ctx.fill();
      ctx.restore();
    } else {
      var pal = FACTOR_PALETTES[ball.value] || FACTOR_PALETTES[2];
      var fg = ctx.createRadialGradient(-r * 0.28, -r * 0.32, r * 0.12, 0, 0, r);
      if (ball.errorFlash > 0) {
        fg.addColorStop(0, '#FFD6DC');
        fg.addColorStop(1, '#FF7D91');
      } else {
        fg.addColorStop(0, pal.top);
        fg.addColorStop(1, pal.bot);
      }
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();

      // Specular gloss pill
      ctx.fillStyle = 'rgba(255, 255, 255, 0.58)';
      ctx.beginPath();
      ctx.ellipse(-r * 0.26, -r * 0.44, r * 0.34, r * 0.18, -0.35, 0, Math.PI * 2);
      ctx.fill();

      // Crisp border
      ctx.lineWidth = isSel ? Math.max(3, r * 0.11) : Math.max(2, r * 0.08);
      ctx.strokeStyle = isSel ? lineColor : pal.stroke;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Number label
    var label = String(ball.value);
    var fontSize = isAnswer
      ? (label.length >= 2 ? r * 0.84 : r * 0.96)
      : r * 1.06;
    ctx.font = '900 ' + Math.round(fontSize) + 'px "Hiragino Maru Gothic ProN", "Yu Gothic UI", "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    if (isAnswer) {
      ctx.lineWidth = Math.max(2.5, fontSize * 0.16);
      ctx.strokeStyle = 'rgba(255, 248, 210, 0.72)';
      ctx.strokeText(label, 0, fontSize * 0.06);
      ctx.fillStyle = '#5C2D00';
      ctx.fillText(label, 0, fontSize * 0.06);
    } else {
      var palText = FACTOR_PALETTES[ball.value] ? FACTOR_PALETTES[ball.value].text : '#243447';
      ctx.lineWidth = Math.max(2, fontSize * 0.14);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.52)';
      ctx.strokeText(label, 0, fontSize * 0.05);
      ctx.fillStyle = palText;
      ctx.fillText(label, 0, fontSize * 0.05);
    }

    // Small step badge (1, 2, 3) when selected
    if (isSel && selOrder > 0) {
      var bx = r * 0.62;
      var by = -r * 0.62;
      var br = Math.max(8, r * 0.28);
      ctx.fillStyle = lineColor;
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(bx, by, br, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.font = '900 ' + Math.round(br * 1.25) + 'px system-ui, sans-serif';
      ctx.fillStyle = '#fff';
      ctx.fillText(String(selOrder), bx, by + br * 0.08);
    }

    ctx.restore();
  };

  global.KukuTsumu = global.KukuTsumu || {};
  global.KukuTsumu.KukuRenderer = KukuRenderer;
})(window);
