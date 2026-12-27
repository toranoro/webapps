/* Domino Solitaire — Deck, Seeded PRNG, Inline SVG Renderer & Pointer Drag Helper */
(function (App) {
  'use strict';

  var PIP_LAYOUTS = {
    0: [],
    1: [[30, 29]],
    2: [[16, 15], [44, 43]],
    3: [[16, 15], [30, 29], [44, 43]],
    4: [[16, 15], [44, 15], [16, 43], [44, 43]],
    5: [[16, 15], [44, 15], [30, 29], [16, 43], [44, 43]],
    6: [[16, 13], [44, 13], [16, 29], [44, 29], [16, 45], [44, 45]]
  };

  var PIP_COLORS = {
    0: '#1b1f23',
    1: '#c62828',
    2: '#2e7d32',
    3: '#1565c0',
    4: '#ef6c00',
    5: '#6a1b9a',
    6: '#00695c'
  };

  var svgIdCounter = 0;

  function randomSeed() {
    return (Date.now() ^ Math.floor(Math.random() * 0xffffffff)) >>> 0;
  }

  /* Mulberry32 deterministic PRNG */
  function createRng(seed) {
    var a = (seed >>> 0) || 1;
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function createDeck() {
    var deck = [];
    for (var a = 0; a <= 6; a++) {
      for (var b = a; b <= 6; b++) {
        deck.push({
          id: a + '-' + b,
          a: a,
          b: b,
          sum: a + b,
          isDouble: a === b
        });
      }
    }
    return deck;
  }

  function shuffleArray(arr, seed) {
    var copy = arr.slice();
    var rng = createRng(seed);
    for (var i = copy.length - 1; i > 0; i--) {
      var j = Math.floor(rng() * (i + 1));
      var tmp = copy[i];
      copy[i] = copy[j];
      copy[j] = tmp;
    }
    return copy;
  }

  function shuffleDeck(seed) {
    return shuffleArray(createDeck(), seed);
  }

  function sharesPip(t1, t2) {
    if (!t1 || !t2) return false;
    return (
      t1.a === t2.a ||
      t1.a === t2.b ||
      t1.b === t2.a ||
      t1.b === t2.b
    );
  }

  function pipMatchesTile(pip, tile) {
    if (pip === null || pip === undefined || !tile) return false;
    return tile.a === pip || tile.b === pip;
  }

  function renderPipsSvg(val, colorPips, offsetX, offsetY, rotated) {
    var pts = PIP_LAYOUTS[val] || [];
    var color = colorPips ? (PIP_COLORS[val] || '#1b1f23') : '#1b1f23';
    var out = '';
    for (var i = 0; i < pts.length; i++) {
      var lx = pts[i][0];
      var ly = pts[i][1];
      var cx, cy;
      if (rotated) {
        cx = offsetX + ly;
        cy = offsetY + lx;
      } else {
        cx = offsetX + lx;
        cy = offsetY + ly;
      }
      out +=
        '<circle cx="' + (cx + 0.35).toFixed(1) + '" cy="' + (cy + 0.55).toFixed(1) + '" r="4.8" fill="rgba(255,255,255,0.65)"/>' +
        '<circle cx="' + cx.toFixed(1) + '" cy="' + cy.toFixed(1) + '" r="4.7" fill="' + color + '"/>' +
        '<circle cx="' + (cx - 1.1).toFixed(1) + '" cy="' + (cy - 1.1).toFixed(1) + '" r="1.25" fill="rgba(255,255,255,0.22)"/>';
    }
    return out;
  }

  function renderTileSVG(a, b, opts) {
    opts = opts || {};
    var orientation = opts.orientation === 'h' ? 'h' : 'v';
    var faceDown = !!opts.faceDown;
    var colorPips = opts.colorPips !== undefined ? !!opts.colorPips : true;
    var gid = 'dg' + (++svgIdCounter);

    var w = orientation === 'h' ? 116 : 60;
    var h = orientation === 'h' ? 60 : 116;

    if (faceDown) {
      return (
        '<svg class="domino-svg" viewBox="0 0 ' + w + ' ' + h + '" aria-hidden="true">' +
        '<defs><linearGradient id="' + gid + '" x1="0" y1="0" x2="1" y2="1">' +
        '<stop offset="0%" stop-color="#2c5f4e"/><stop offset="100%" stop-color="#17382d"/></linearGradient></defs>' +
        '<rect x="1" y="3" width="' + (w - 2) + '" height="' + (h - 4) + '" rx="8" fill="#0d221b"/>' +
        '<rect x="1" y="1" width="' + (w - 2) + '" height="' + (h - 4) + '" rx="8" fill="url(#' + gid + ')" stroke="#d4af37" stroke-width="1.4" stroke-opacity="0.7"/>' +
        '<rect x="6" y="6" width="' + (w - 12) + '" height="' + (h - 14) + '" rx="4.5" fill="none" stroke="#d4af37" stroke-width="0.9" stroke-opacity="0.45" stroke-dasharray="3 2"/>' +
        '<circle cx="' + (w / 2) + '" cy="' + ((h - 2) / 2) + '" r="4" fill="#d4af37" fill-opacity="0.55"/>' +
        '</svg>'
      );
    }

    var body =
      '<svg class="domino-svg" viewBox="0 0 ' + w + ' ' + h + '" aria-hidden="true">' +
      '<defs>' +
      '<linearGradient id="' + gid + 'f" x1="0" y1="0" x2="0.6" y2="1">' +
      '<stop offset="0%" stop-color="#fffdf5"/>' +
      '<stop offset="55%" stop-color="#f7f1e1"/>' +
      '<stop offset="100%" stop-color="#e8dec6"/>' +
      '</linearGradient>' +
      '<linearGradient id="' + gid + 'b" x1="0" y1="0" x2="0" y2="1">' +
      '<stop offset="0%" stop-color="#d2c6a9"/>' +
      '<stop offset="100%" stop-color="#afa182"/>' +
      '</linearGradient>' +
      '</defs>' +
      '<rect x="1" y="3.2" width="' + (w - 2) + '" height="' + (h - 4.2) + '" rx="8.5" fill="url(#' + gid + 'b)"/>' +
      '<rect x="1" y="1" width="' + (w - 2) + '" height="' + (h - 4.2) + '" rx="8.5" fill="url(#' + gid + 'f)" stroke="#b8a98a" stroke-width="1.2"/>' +
      '<rect x="2.6" y="2.4" width="' + (w - 5.2) + '" height="' + (h - 7.0) + '" rx="7" fill="none" stroke="rgba(255,255,255,0.8)" stroke-width="0.9"/>';

    if (orientation === 'v') {
      body +=
        '<line x1="8" y1="57" x2="52" y2="57" stroke="#9e8f72" stroke-width="1.6" stroke-linecap="round"/>' +
        '<line x1="8" y1="58.2" x2="52" y2="58.2" stroke="rgba(255,255,255,0.7)" stroke-width="0.8" stroke-linecap="round"/>' +
        '<circle cx="30" cy="57" r="2.2" fill="#c79e3b" stroke="#8e6c1e" stroke-width="0.5"/>' +
        renderPipsSvg(a, colorPips, 0, -1, false) +
        renderPipsSvg(b, colorPips, 0, 57, false);
    } else {
      body +=
        '<line x1="58" y1="7" x2="58" y2="51" stroke="#9e8f72" stroke-width="1.6" stroke-linecap="round"/>' +
        '<line x1="59.2" y1="7" x2="59.2" y2="51" stroke="rgba(255,255,255,0.7)" stroke-width="0.8" stroke-linecap="round"/>' +
        '<circle cx="58" cy="28" r="2.2" fill="#c79e3b" stroke="#8e6c1e" stroke-width="0.5"/>' +
        renderPipsSvg(a, colorPips, 0, -1, true) +
        renderPipsSvg(b, colorPips, 58, -1, true);
    }

    body += '</svg>';
    return body;
  }

  function createTileElement(tile, opts) {
    opts = opts || {};
    var tag = opts.asDiv ? 'div' : 'button';
    var el = document.createElement(tag);
    if (tag === 'button') {
      el.type = 'button';
    }
    var orientation = opts.orientation === 'h' ? 'h' : 'v';
    el.className = 'domino-tile orient-' + orientation;
    if (opts.className) {
      el.className += ' ' + opts.className;
    }
    el.dataset.id = tile.id;
    el.dataset.a = String(opts.a !== undefined ? opts.a : tile.a);
    el.dataset.b = String(opts.b !== undefined ? opts.b : tile.b);
    if (opts.faceDown) {
      el.setAttribute('aria-label', '裏向きの牌');
    } else {
      el.setAttribute('aria-label', (opts.a !== undefined ? opts.a : tile.a) + '-' + (opts.b !== undefined ? opts.b : tile.b));
    }
    el.draggable = false;

    var drawA = opts.a !== undefined ? opts.a : tile.a;
    var drawB = opts.b !== undefined ? opts.b : tile.b;
    el.innerHTML = renderTileSVG(drawA, drawB, {
      orientation: orientation,
      faceDown: opts.faceDown,
      colorPips: opts.colorPips
    });

    if (opts.badge !== undefined && opts.badge !== null && opts.badge !== '') {
      var badge = document.createElement('span');
      badge.className = 'tile-badge';
      badge.textContent = String(opts.badge);
      el.appendChild(badge);
    }
    return el;
  }

  /* Unified Pointer Drag-and-Drop (mouse + touch, tap-safe with 8px threshold) */
  var activeDrag = null;
  var suppressNextClickUntil = 0;

  function clearDragVisuals() {
    if (!activeDrag) return;
    if (activeDrag.ghost && activeDrag.ghost.parentNode) {
      activeDrag.ghost.parentNode.removeChild(activeDrag.ghost);
    }
    if (activeDrag.sourceEl) {
      activeDrag.sourceEl.classList.remove('is-dragging');
    }
    var prevTargets = document.querySelectorAll('.drop-hover');
    for (var i = 0; i < prevTargets.length; i++) {
      prevTargets[i].classList.remove('drop-hover');
    }
    var validTargets = document.querySelectorAll('.drop-valid');
    for (var j = 0; j < validTargets.length; j++) {
      validTargets[j].classList.remove('drop-valid');
    }
  }

  function findDropTarget(x, y, filterFn) {
    var els = document.elementsFromPoint ? document.elementsFromPoint(x, y) : [];
    for (var i = 0; i < els.length; i++) {
      var cur = els[i];
      if (activeDrag && cur === activeDrag.ghost) continue;
      if (cur && cur.closest) {
        var target = cur.closest('[data-drop-target]');
        if (target && (!activeDrag || target !== activeDrag.sourceEl)) {
          if (!filterFn || filterFn(target)) {
            return target;
          }
        }
      }
    }
    return null;
  }

  function attachPointerDrag(el, config) {
    el.addEventListener('pointerdown', function (e) {
      if (e.button !== undefined && e.button !== 0) return;
      if (config.canDrag && !config.canDrag()) return;

      activeDrag = {
        pointerId: e.pointerId,
        sourceEl: el,
        startX: e.clientX,
        startY: e.clientY,
        started: false,
        ghost: null,
        hovered: null,
        config: config
      };
      try {
        el.setPointerCapture(e.pointerId);
      } catch (err) {}
    });

    el.addEventListener('pointermove', function (e) {
      if (!activeDrag || activeDrag.pointerId !== e.pointerId || activeDrag.sourceEl !== el) return;
      var dx = e.clientX - activeDrag.startX;
      var dy = e.clientY - activeDrag.startY;
      if (!activeDrag.started) {
        if (Math.hypot(dx, dy) < 8) return;
        activeDrag.started = true;
        var rect = el.getBoundingClientRect();
        var ghost = el.cloneNode(true);
        ghost.classList.add('drag-ghost');
        ghost.classList.remove('is-selected', 'is-hint', 'is-playable');
        ghost.style.width = rect.width + 'px';
        ghost.style.height = rect.height + 'px';
        ghost.style.left = (e.clientX - rect.width / 2) + 'px';
        ghost.style.top = (e.clientY - rect.height / 2) + 'px';
        document.body.appendChild(ghost);
        activeDrag.ghost = ghost;
        activeDrag.offsetX = rect.width / 2;
        activeDrag.offsetY = rect.height / 2;
        el.classList.add('is-dragging');

        // Highlight valid drop targets
        var candidates = document.querySelectorAll('[data-drop-target]');
        for (var i = 0; i < candidates.length; i++) {
          var cand = candidates[i];
          if (cand !== el && (!config.canDrop || config.canDrop(cand))) {
            cand.classList.add('drop-valid');
          }
        }
        if (config.onDragStart) config.onDragStart();
      }

      if (activeDrag.ghost) {
        activeDrag.ghost.style.left = (e.clientX - activeDrag.offsetX) + 'px';
        activeDrag.ghost.style.top = (e.clientY - activeDrag.offsetY) + 'px';
      }

      var target = findDropTarget(e.clientX, e.clientY, config.canDrop);
      if (target !== activeDrag.hovered) {
        if (activeDrag.hovered) activeDrag.hovered.classList.remove('drop-hover');
        activeDrag.hovered = target;
        if (target) target.classList.add('drop-hover');
      }
    });

    function finishDrag(e, cancelled) {
      if (!activeDrag || activeDrag.pointerId !== e.pointerId || activeDrag.sourceEl !== el) return;
      var wasStarted = activeDrag.started;
      var target = !cancelled && wasStarted ? findDropTarget(e.clientX, e.clientY, config.canDrop) : null;
      var onDrop = activeDrag.config.onDrop;
      var onDragEnd = activeDrag.config.onDragEnd;

      clearDragVisuals();
      activeDrag = null;
      try {
        el.releasePointerCapture(e.pointerId);
      } catch (err) {}

      if (wasStarted) {
        suppressNextClickUntil = Date.now() + 260;
        if (target && onDrop) {
          onDrop(target);
        } else if (onDragEnd) {
          onDragEnd(false);
        }
      }
    }

    el.addEventListener('pointerup', function (e) { finishDrag(e, false); });
    el.addEventListener('pointercancel', function (e) { finishDrag(e, true); });
  }

  function wasJustDragging() {
    return Date.now() < suppressNextClickUntil;
  }

  App.Domino = {
    PIP_COLORS: PIP_COLORS,
    randomSeed: randomSeed,
    createRng: createRng,
    createDeck: createDeck,
    shuffleArray: shuffleArray,
    shuffleDeck: shuffleDeck,
    sharesPip: sharesPip,
    pipMatchesTile: pipMatchesTile,
    renderTileSVG: renderTileSVG,
    createTileElement: createTileElement
  };

  App.Drag = {
    attach: attachPointerDrag,
    wasJustDragging: wasJustDragging
  };
})(window.DominoApp = window.DominoApp || {});
