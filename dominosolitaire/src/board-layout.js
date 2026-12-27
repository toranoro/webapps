/* Domino Solitaire — Shared 2D Pinwheel / Chain Board Layout & Auto-Fit Renderer
 * Used by Solitaire Block (2 arms) and All Fives Solo (up to 4 arms with spinner).
 */
(function (App) {
  'use strict';

  var UNIT = 34; // px per grid unit (tile is 2x1 or 1x2 units)
  var TURN_AFTER = {
    right: 4,
    left: 4,
    top: 3,
    bottom: 3
  };
  var SECOND_TURN_AFTER = 11;

  function dirVec(dir) {
    if (dir === 'r') return { dx: 1, dy: 0 };
    if (dir === 'l') return { dx: -1, dy: 0 };
    if (dir === 'u') return { dx: 0, dy: -1 };
    return { dx: 0, dy: 1 };
  }

  function bendDirForBranch(branch, turnIndex) {
    if (branch === 'right') return turnIndex === 1 ? 'd' : 'r';
    if (branch === 'left') return turnIndex === 1 ? 'u' : 'l';
    if (branch === 'top') return turnIndex === 1 ? 'r' : 'u';
    return turnIndex === 1 ? 'l' : 'd'; // bottom
  }

  function placeNextItem(prevInfo, dir, innerPip, outerPip, isDouble) {
    var v = dirVec(dir);
    var orientation;
    var cx, cy, edgeX, edgeY;
    var len = isDouble ? 1 : 2;
    if (dir === 'r' || dir === 'l') {
      orientation = isDouble ? 'v' : 'h';
    } else {
      orientation = isDouble ? 'h' : 'v';
    }

    cx = prevInfo.edgeX + v.dx * (len / 2);
    cy = prevInfo.edgeY + v.dy * (len / 2);
    edgeX = prevInfo.edgeX + v.dx * len;
    edgeY = prevInfo.edgeY + v.dy * len;

    var drawA, drawB;
    if (orientation === 'h') {
      if (dir === 'r') {
        drawA = innerPip;
        drawB = outerPip;
      } else {
        drawA = outerPip;
        drawB = innerPip;
      }
    } else {
      if (dir === 'd') {
        drawA = innerPip;
        drawB = outerPip;
      } else {
        drawA = outerPip;
        drawB = innerPip;
      }
    }

    return {
      cx: cx,
      cy: cy,
      w: orientation === 'h' ? 2 : 1,
      h: orientation === 'h' ? 1 : 2,
      orientation: orientation,
      drawA: drawA,
      drawB: drawB,
      dir: dir,
      edgeX: edgeX,
      edgeY: edgeY,
      isDouble: isDouble
    };
  }

  /* Compute the attachment edge when turning 90° flush from prev tile */
  function cornerStart(prev, fromDir, toDir) {
    // Shift anchor onto the outer square of prev so the perpendicular tile touches cleanly
    var ax = prev.cx;
    var ay = prev.cy;
    var hw = prev.w / 2;
    var hh = prev.h / 2;

    if (fromDir === 'r' && toDir === 'd') {
      ax = prev.isDouble ? prev.cx : prev.cx + hw - 0.5;
      ay = prev.cy + hh;
    } else if (fromDir === 'r' && toDir === 'u') {
      ax = prev.isDouble ? prev.cx : prev.cx + hw - 0.5;
      ay = prev.cy - hh;
    } else if (fromDir === 'l' && toDir === 'u') {
      ax = prev.isDouble ? prev.cx : prev.cx - hw + 0.5;
      ay = prev.cy - hh;
    } else if (fromDir === 'l' && toDir === 'd') {
      ax = prev.isDouble ? prev.cx : prev.cx - hw + 0.5;
      ay = prev.cy + hh;
    } else if (fromDir === 'd' && toDir === 'l') {
      ax = prev.cx - hw;
      ay = prev.isDouble ? prev.cy : prev.cy + hh - 0.5;
    } else if (fromDir === 'd' && toDir === 'r') {
      ax = prev.cx + hw;
      ay = prev.isDouble ? prev.cy : prev.cy + hh - 0.5;
    } else if (fromDir === 'u' && toDir === 'r') {
      ax = prev.cx + hw;
      ay = prev.isDouble ? prev.cy : prev.cy - hh + 0.5;
    } else if (fromDir === 'u' && toDir === 'l') {
      ax = prev.cx - hw;
      ay = prev.isDouble ? prev.cy : prev.cy - hh + 0.5;
    }

    return { edgeX: ax, edgeY: ay };
  }

  /* Returns layout for the entire board: { items, slots, minX, maxX, minY, maxY } */
  function computeLayout(board, options) {
    options = options || {};
    var root = board.root;
    var rootOrient = root.isDouble ? 'v' : 'h';
    var rootW = rootOrient === 'h' ? 2 : 1;
    var rootH = rootOrient === 'h' ? 1 : 2;

    var items = [];
    var slots = [];

    items.push({
      id: root.id,
      cx: 0,
      cy: 0,
      w: rootW,
      h: rootH,
      orientation: rootOrient,
      drawA: root.a,
      drawB: root.b,
      isRoot: true,
      isSpinner: board.spinnerBranch === 'root',
      isLatest: board.lastPlacedId === root.id
    });

    // Anchor definitions relative to board root or spinner tile
    var anchors = {
      right: { edgeX: rootW / 2, edgeY: 0, dir: 'r' },
      left: { edgeX: -rootW / 2, edgeY: 0, dir: 'l' }
    };

    var spinnerInfo = null;
    if (board.spinnerBranch === 'root') {
      spinnerInfo = { cx: 0, cy: 0, w: rootW, h: rootH, orientation: rootOrient };
    }

    function layoutBranch(branchName, startAnchor, entries, openPip, isActive) {
      var prev = {
        cx: startAnchor.edgeX,
        cy: startAnchor.edgeY,
        w: 0,
        h: 0,
        edgeX: startAnchor.edgeX,
        edgeY: startAnchor.edgeY,
        dir: startAnchor.dir,
        isDouble: false
      };
      var dir = startAnchor.dir;
      var turn1 = TURN_AFTER[branchName] || 4;
      var turned1 = false;
      var turned2 = false;

      for (var i = 0; i < entries.length; i++) {
        var entry = entries[i];
        var nextDir = dir;
        if (!turned1 && i === turn1 && !entry.tile.isDouble) {
          nextDir = bendDirForBranch(branchName, 1);
          var c1 = cornerStart(prev, dir, nextDir);
          prev = { edgeX: c1.edgeX, edgeY: c1.edgeY, dir: nextDir };
          dir = nextDir;
          turned1 = true;
        } else if (turned1 && !turned2 && i === SECOND_TURN_AFTER && !entry.tile.isDouble) {
          nextDir = bendDirForBranch(branchName, 2);
          var c2 = cornerStart(prev, dir, nextDir);
          prev = { edgeX: c2.edgeX, edgeY: c2.edgeY, dir: nextDir };
          dir = nextDir;
          turned2 = true;
        }

        var placed = placeNextItem(prev, dir, entry.innerPip, entry.outerPip, entry.tile.isDouble);
        var isSp = board.spinnerBranch === branchName && board.spinnerIndex === i;
        items.push({
          id: entry.tile.id,
          cx: placed.cx,
          cy: placed.cy,
          w: placed.w,
          h: placed.h,
          orientation: placed.orientation,
          drawA: placed.drawA,
          drawB: placed.drawB,
          isRoot: false,
          isSpinner: isSp,
          isLatest: board.lastPlacedId === entry.tile.id
        });
        if (isSp) {
          spinnerInfo = placed;
        }
        prev = placed;
      }

      if (isActive && openPip !== null && openPip !== undefined) {
        var slotDir = dir;
        var slotPrev = prev;
        if (entries.length === turn1 && !turned1) {
          slotDir = bendDirForBranch(branchName, 1);
          var cs1 = cornerStart(prev, dir, slotDir);
          slotPrev = { edgeX: cs1.edgeX, edgeY: cs1.edgeY, dir: slotDir };
        } else if (entries.length === SECOND_TURN_AFTER && turned1 && !turned2) {
          slotDir = bendDirForBranch(branchName, 2);
          var cs2 = cornerStart(prev, dir, slotDir);
          slotPrev = { edgeX: cs2.edgeX, edgeY: cs2.edgeY, dir: slotDir };
        }
        var sv = dirVec(slotDir);
        slots.push({
          branch: branchName,
          pip: openPip,
          cx: slotPrev.edgeX + sv.dx * 0.72,
          cy: slotPrev.edgeY + sv.dy * 0.72,
          w: 1.1,
          h: 1.1
        });
      }
    }

    var openEnds = options.openEnds || {};
    layoutBranch('right', anchors.right, board.branches.right, openEnds.right, openEnds.right !== undefined);
    layoutBranch('left', anchors.left, board.branches.left, openEnds.left, openEnds.left !== undefined);

    if (spinnerInfo && board.spinnerOpen) {
      var topAnchor = { edgeX: spinnerInfo.cx, edgeY: spinnerInfo.cy - spinnerInfo.h / 2, dir: 'u' };
      var botAnchor = { edgeX: spinnerInfo.cx, edgeY: spinnerInfo.cy + spinnerInfo.h / 2, dir: 'd' };
      layoutBranch('top', topAnchor, board.branches.top, openEnds.top, openEnds.top !== undefined);
      layoutBranch('bottom', botAnchor, board.branches.bottom, openEnds.bottom, openEnds.bottom !== undefined);
    }

    var minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    var allBoxes = items.concat(slots);
    for (var k = 0; k < allBoxes.length; k++) {
      var b = allBoxes[k];
      minX = Math.min(minX, b.cx - b.w / 2);
      maxX = Math.max(maxX, b.cx + b.w / 2);
      minY = Math.min(minY, b.cy - b.h / 2);
      maxY = Math.max(maxY, b.cy + b.h / 2);
    }

    return {
      items: items,
      slots: slots,
      minX: minX,
      maxX: maxX,
      minY: minY,
      maxY: maxY
    };
  }

  function applyFitTransform(viewport, canvas, layout) {
    var vw = viewport.clientWidth || 320;
    var vh = viewport.clientHeight || 240;
    var pad = 26;
    var worldW = Math.max(2, layout.maxX - layout.minX) * UNIT;
    var worldH = Math.max(2, layout.maxY - layout.minY) * UNIT;
    var midX = ((layout.minX + layout.maxX) / 2) * UNIT;
    var midY = ((layout.minY + layout.maxY) / 2) * UNIT;

    var scaleX = (vw - pad) / worldW;
    var scaleY = (vh - pad) / worldH;
    var scale = Math.min(scaleX, scaleY, 1.18);
    scale = Math.max(0.32, scale);

    canvas.style.transform =
      'translate(' + (vw / 2 - midX * scale).toFixed(1) + 'px, ' + (vh / 2 - midY * scale).toFixed(1) + 'px) ' +
      'scale(' + scale.toFixed(3) + ')';
  }

  function renderBoard(viewport, board, options) {
    options = options || {};
    var layout = computeLayout(board, options);
    viewport.innerHTML = '';

    var canvas = document.createElement('div');
    canvas.className = 'chain-canvas';
    viewport.appendChild(canvas);

    for (var i = 0; i < layout.items.length; i++) {
      var it = layout.items[i];
      var cls = 'chain-tile';
      if (it.isRoot) cls += ' is-root';
      if (it.isSpinner) cls += ' is-spinner';
      if (it.isLatest) cls += ' is-latest';
      var tileObj = { id: it.id, a: it.drawA, b: it.drawB };
      var el = App.Domino.createTileElement(tileObj, {
        orientation: it.orientation,
        asDiv: true,
        colorPips: options.colorPips,
        className: cls
      });
      var pw = it.w * UNIT;
      var ph = it.h * UNIT;
      el.style.width = pw + 'px';
      el.style.height = ph + 'px';
      el.style.left = (it.cx * UNIT - pw / 2) + 'px';
      el.style.top = (it.cy * UNIT - ph / 2) + 'px';
      canvas.appendChild(el);
    }

    for (var j = 0; j < layout.slots.length; j++) {
      var sl = layout.slots[j];
      var slotBtn = document.createElement('button');
      slotBtn.type = 'button';
      slotBtn.className = 'end-slot';
      slotBtn.dataset.dropTarget = 'end';
      slotBtn.dataset.branch = sl.branch;
      slotBtn.dataset.pip = String(sl.pip);
      slotBtn.setAttribute('aria-label', branchLabel(sl.branch) + 'の端（' + sl.pip + '）に配置');

      var matchesSelected = options.selectedTile && App.Domino.pipMatchesTile(sl.pip, options.selectedTile);
      var isHintBranch = options.hintBranch === sl.branch;
      if (matchesSelected) slotBtn.classList.add('is-active-slot');
      if (isHintBranch) slotBtn.classList.add('is-hint');

      var sw = sl.w * UNIT;
      var sh = sl.h * UNIT;
      slotBtn.style.width = sw + 'px';
      slotBtn.style.height = sh + 'px';
      slotBtn.style.left = (sl.cx * UNIT - sw / 2) + 'px';
      slotBtn.style.top = (sl.cy * UNIT - sh / 2) + 'px';
      slotBtn.innerHTML = '<span class="slot-pip">' + sl.pip + '</span>';

      (function (branchName) {
        slotBtn.addEventListener('click', function () {
          if (options.onSlotClick) options.onSlotClick(branchName);
        });
      })(sl.branch);

      canvas.appendChild(slotBtn);
    }

    // Apply immediately and once more on next frame (handles layout settling)
    applyFitTransform(viewport, canvas, layout);
    window.requestAnimationFrame(function () {
      if (viewport.isConnected) {
        applyFitTransform(viewport, canvas, layout);
      }
    });

    return {
      refit: function () {
        if (viewport.isConnected) {
          applyFitTransform(viewport, canvas, layout);
        }
      }
    };
  }

  function branchLabel(b) {
    if (b === 'left') return '左';
    if (b === 'right') return '右';
    if (b === 'top') return '上';
    return '下';
  }

  App.BoardLayout = {
    UNIT: UNIT,
    computeLayout: computeLayout,
    renderBoard: renderBoard,
    branchLabel: branchLabel
  };
})(window.DominoApp = window.DominoApp || {});
