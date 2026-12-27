/* src/engine.js — Game registry, state/undo manager, dynamic layout metrics, and unified Pointer D&D */
(function () {
  'use strict';
  const S = (window.Solitaire = window.Solitaire || {});

  const games = new Map();
  const gameOrder = [];

  const engine = {
    activeGameId: null,
    activeGame: null,
    state: null,
    seed: 0,
    undoStack: [],
    moves: 0,
    elapsedSec: 0,
    timerId: null,
    timerStarted: false,
    paused: false,
    won: false,
    playRecorded: false,
    selected: null,       // { zone, index }
    hint: null,           // { from: { zone, index } | null, to: { zone } | null, message }
    hintTimer: null,
    autoCompleting: false,
    autoTimer: null,
    boardEl: null,
    metrics: { cardW: 80, cardH: 112, gap: 8, stackDown: 12, stackUp: 24, compact: false, boardW: 800, boardH: 600 },
    callbacks: {}
  };

  let drag = null;
  let lastTap = { key: null, time: 0 };
  let toastTimer = null;

  function registerGame(id, def) {
    if (!games.has(id)) gameOrder.push(id);
    games.set(id, Object.assign({ id }, def));
  }

  function getGame(id) {
    return games.get(id) || null;
  }

  function getAllGames() {
    return gameOrder.map((id) => games.get(id));
  }

  function deepClone(obj) {
    if (typeof window.structuredClone === 'function') {
      try { return window.structuredClone(obj); } catch (e) {}
    }
    return JSON.parse(JSON.stringify(obj));
  }

  function formatTime(sec) {
    const s = Math.max(0, Math.floor(sec || 0));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return m + ':' + (r < 10 ? '0' + r : r);
  }

  function showToast(msg, duration) {
    const el = document.getElementById('toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('is-visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      el.classList.remove('is-visible');
    }, duration || 2200);
  }

  function stopTimer() {
    if (engine.timerId) {
      clearInterval(engine.timerId);
      engine.timerId = null;
    }
  }

  function ensureTimerRunning() {
    if (engine.won || engine.timerStarted) return;
    engine.timerStarted = true;
    engine.timerId = setInterval(() => {
      if (document.hidden || engine.won || engine.paused) return;
      engine.elapsedSec += 1;
      emitHUD();
    }, 1000);
  }

  function setPaused(val) {
    engine.paused = !!val;
    if (engine.paused) cancelDrag();
  }

  function stopAutoComplete() {
    engine.autoCompleting = false;
    if (engine.autoTimer) {
      clearTimeout(engine.autoTimer);
      engine.autoTimer = null;
    }
  }

  function emitHUD() {
    if (engine.callbacks.onHUD) {
      engine.callbacks.onHUD({
        game: engine.activeGame,
        state: engine.state,
        moves: engine.moves,
        elapsedSec: engine.elapsedSec,
        canUndo: engine.undoStack.length > 0,
        canAutoComplete: !engine.won && !engine.autoCompleting && !!(engine.activeGame && engine.activeGame.canAutoComplete && engine.activeGame.canAutoComplete(engine.state))
      });
    }
  }

  function clearHint() {
    engine.hint = null;
    clearTimeout(engine.hintTimer);
    engine.hintTimer = null;
  }

  function computeBoardMetrics() {
    if (!engine.boardEl || !engine.activeGame) return engine.metrics;
    const rect = engine.boardEl.getBoundingClientRect();
    const w = Math.max(260, rect.width || window.innerWidth);
    const h = Math.max(260, rect.height || (window.innerHeight - 80));
    const cols = engine.activeGame.cols || 7;
    const padX = w < 460 ? 6 : w < 820 ? 12 : 20;
    const gap = w < 420 ? (cols >= 10 ? 3 : 4) : w < 700 ? (cols >= 10 ? 4 : 6) : 10;

    let cardW = Math.floor((w - padX * 2 - gap * (cols - 1)) / cols);
    const maxCardW = cols >= 10 ? 96 : cols <= 5 ? 112 : 104;
    const maxByHeight = Math.floor(h / (cols >= 10 ? 4.3 : engine.activeGame.id === 'pyramid' ? 4.5 : 4.1) / 1.4);
    cardW = Math.min(cardW, maxCardW, Math.max(32, maxByHeight));
    cardW = Math.max(30, cardW);

    const cardH = Math.round(cardW * 1.4);
    const compact = cardW < 54;
    const stackDown = Math.max(6, Math.round(cardH * (compact ? 0.12 : 0.115)));
    const stackUp = Math.max(15, Math.round(cardH * (compact ? 0.25 : 0.23)));

    engine.metrics = { cardW, cardH, gap, padX, stackDown, stackUp, compact, boardW: w, boardH: h };

    const root = document.documentElement.style;
    root.setProperty('--card-w', cardW + 'px');
    root.setProperty('--card-h', cardH + 'px');
    root.setProperty('--card-gap', gap + 'px');
    root.setProperty('--stack-down', stackDown + 'px');
    root.setProperty('--stack-up', stackUp + 'px');
    root.setProperty('--board-pad-x', padX + 'px');
    engine.boardEl.classList.toggle('is-compact', compact);
    return engine.metrics;
  }

  function buildHelpers() {
    const theme = S.stats.getSettings().theme || 'green';
    const compact = engine.metrics.compact;

    function createCardEl(card, opts) {
      const o = opts || {};
      const el = document.createElement('div');
      el.className = 'card' + (card.faceUp ? ' is-face-up' : ' is-face-down');
      if (o.extraClass) el.className += ' ' + o.extraClass;
      if (o.zone != null) el.dataset.zone = o.zone;
      if (o.index != null) el.dataset.cardIndex = String(o.index);
      if (o.draggable) el.dataset.draggable = '1';
      if (o.selected) el.classList.add('is-selected');
      if (o.hintSource) el.classList.add('is-hint-source');
      if (o.hintTarget) el.classList.add('is-hint-target');
      if (o.disabled) el.classList.add('is-blocked');
      el.innerHTML = card.faceUp
        ? S.renderCardSVG(card, { compact })
        : S.renderBackSVG(theme);
      return el;
    }

    function createEmptySlot(opts) {
      const o = opts || {};
      const el = document.createElement('div');
      el.className = 'pile-slot' + (o.extraClass ? ' ' + o.extraClass : '');
      if (o.zone != null) el.dataset.zone = o.zone;
      if (o.hintTarget) el.classList.add('is-hint-target');
      if (o.hintSource) el.classList.add('is-hint-source');
      if (o.suit) {
        const meta = S.SUIT_META[o.suit];
        el.innerHTML = `<span class="slot-suit">${S.suitSVG(o.suit, 26)}</span>` + (o.label ? `<span class="slot-label">${o.label}</span>` : '');
        if (meta && meta.color === 'red') el.classList.add('is-red-slot');
      } else if (o.label) {
        el.innerHTML = `<span class="slot-label">${o.label}</span>`;
      }
      return el;
    }

    function isSelected(zone, index) {
      if (!engine.selected) return false;
      if (engine.selected.zone !== zone) return false;
      return index == null ? true : engine.selected.index === index;
    }

    function isHintSource(zone, index) {
      if (!engine.hint || !engine.hint.from) return false;
      if (engine.hint.from.zone !== zone) return false;
      if (engine.hint.from.index == null || index == null) return true;
      return engine.hint.from.index === index;
    }

    function isHintTarget(zone) {
      if (!engine.hint || !engine.hint.to) return false;
      return engine.hint.to.zone === zone;
    }

    return {
      metrics: engine.metrics,
      theme,
      createCardEl,
      createEmptySlot,
      isSelected,
      isHintSource,
      isHintTarget,
      rankLabel: S.rankLabel,
      suitSymbol: S.suitSymbol,
      suitSVG: S.suitSVG,
      options: S.stats.getSettings().options
    };
  }

  function render() {
    if (!engine.boardEl || !engine.activeGame || !engine.state) return;
    computeBoardMetrics();
    engine.boardEl.dataset.game = engine.activeGameId;
    engine.boardEl.innerHTML = '';
    engine.activeGame.render(engine.boardEl, engine.state, buildHelpers());
    emitHUD();
  }

  function pushUndo() {
    engine.undoStack.push({
      state: deepClone(engine.state),
      moves: engine.moves
    });
    if (engine.undoStack.length > 500) engine.undoStack.shift();
  }

  function afterMove(soundType) {
    ensureTimerRunning();
    if (!engine.playRecorded) {
      engine.playRecorded = true;
      S.stats.recordPlay(engine.activeGameId);
    }
    engine.selected = null;
    clearHint();

    if (soundType === 'foundation') S.audio.playFoundation();
    else if (soundType === 'clear') S.audio.playClear();
    else if (soundType === 'flip') S.audio.playFlip();
    else if (soundType === 'error') S.audio.playError();
    else if (soundType !== 'none') S.audio.playPlace();

    render();

    if (!engine.won && engine.activeGame.checkWin(engine.state)) {
      engine.won = true;
      stopTimer();
      stopAutoComplete();
      S.stats.recordWin(engine.activeGameId, engine.elapsedSec, engine.moves);
      S.audio.playWin();
      launchConfetti();
      if (engine.callbacks.onWin) {
        setTimeout(() => {
          engine.callbacks.onWin({
            game: engine.activeGame,
            elapsedSec: engine.elapsedSec,
            moves: engine.moves,
            stats: S.stats.getGameStats(engine.activeGameId)
          });
        }, 420);
      }
      emitHUD();
    }
  }

  function commitMove(move, options) {
    if (!move || engine.won) return false;
    pushUndo();
    const res = engine.activeGame.applyMove(engine.state, move, S.stats.getSettings().options);
    if (res === false) {
      engine.undoStack.pop();
      if (!(options && options.silent)) S.audio.playError();
      return false;
    }
    engine.moves += 1;
    const sound = (typeof res === 'string') ? res : (res && res.sound) || 'place';
    afterMove(sound);
    if (res && res.message) showToast(res.message, 1900);
    return true;
  }

  function undo() {
    if (engine.autoCompleting) {
      stopAutoComplete();
    }
    if (engine.undoStack.length === 0 || engine.won) {
      S.audio.playError();
      return false;
    }
    const snap = engine.undoStack.pop();
    engine.state = snap.state;
    engine.moves = snap.moves;
    engine.selected = null;
    clearHint();
    S.audio.playFlip();
    render();
    return true;
  }

  function startGame(gameId, seed, isRestart) {
    const def = getGame(gameId);
    if (!def) return;
    cancelDrag();
    stopTimer();
    stopAutoComplete();
    clearHint();

    if (!isRestart && engine.activeGameId && engine.playRecorded && !engine.won) {
      S.stats.recordAbandon(engine.activeGameId);
    }

    engine.activeGameId = gameId;
    engine.activeGame = def;
    engine.seed = seed != null ? seed : S.randomSeed();
    engine.state = def.init(engine.seed, S.stats.getSettings().options);
    engine.undoStack = [];
    engine.moves = 0;
    engine.elapsedSec = 0;
    engine.timerStarted = false;
    engine.won = false;
    engine.playRecorded = false;
    engine.selected = null;

    S.stats.saveSettings({ lastGame: gameId });
    render();
    if (engine.callbacks.onGameChange) engine.callbacks.onGameChange(def);
  }

  function newGame(gameId) {
    startGame(gameId || engine.activeGameId || 'klondike', S.randomSeed(), false);
  }

  function restartGame() {
    if (!engine.activeGameId) return;
    startGame(engine.activeGameId, engine.seed, true);
    showToast('同じ配置でリスタートしました', 1500);
  }

  function showHint() {
    if (!engine.activeGame || engine.won) return;
    clearHint();
    const h = engine.activeGame.getHint(engine.state, S.stats.getSettings().options);
    if (!h) {
      S.audio.playError();
      showToast('有効な手が見つかりません。Undoや新しいゲームをお試しください', 2500);
      return;
    }
    engine.hint = h;
    render();
    if (h.message) showToast(h.message, 2500);
    engine.hintTimer = setTimeout(() => {
      engine.hint = null;
      render();
    }, 3200);
  }

  function runAutoComplete() {
    if (!engine.activeGame || !engine.activeGame.stepAutoComplete || engine.won) return;
    if (engine.autoCompleting) return;
    engine.autoCompleting = true;
    emitHUD();

    function step() {
      if (!engine.autoCompleting || engine.won) return;
      const move = engine.activeGame.stepAutoComplete(engine.state, S.stats.getSettings().options);
      if (!move) {
        engine.autoCompleting = false;
        emitHUD();
        return;
      }
      commitMove(move, { silent: true });
      if (!engine.won && engine.autoCompleting) {
        engine.autoTimer = setTimeout(step, 95);
      }
    }
    step();
  }

  /* ======================== Drag & Drop + Tap Controller ======================== */

  function cancelDrag() {
    if (!drag) return;
    if (drag.ghostEl && drag.ghostEl.parentNode) drag.ghostEl.parentNode.removeChild(drag.ghostEl);
    if (drag.sourceEls) {
      drag.sourceEls.forEach((el) => el.classList.remove('is-dragging-source'));
    }
    if (drag.targetEls) {
      drag.targetEls.forEach((el) => el.classList.remove('is-drop-valid', 'is-drop-hover'));
    }
    drag = null;
  }

  function collectStackEls(zone, startIdx) {
    if (!engine.boardEl) return [];
    const selector = `[data-zone="${zone}"][data-card-index]`;
    const all = Array.from(engine.boardEl.querySelectorAll(selector));
    return all
      .filter((el) => Number(el.dataset.cardIndex) >= startIdx)
      .sort((a, b) => Number(a.dataset.cardIndex) - Number(b.dataset.cardIndex));
  }

  function startDragVisual(d) {
    d.dragging = true;
    d.sourceEls = collectStackEls(d.zone, d.index);
    const ghost = document.createElement('div');
    ghost.className = 'drag-ghost';
    ghost.style.width = d.cardRect.width + 'px';
    ghost.style.height = (d.cardRect.height + Math.max(0, d.sourceEls.length - 1) * engine.metrics.stackUp) + 'px';

    d.sourceEls.forEach((el, i) => {
      const clone = el.cloneNode(true);
      clone.classList.remove('is-selected', 'is-hint-source', 'is-hint-target');
      clone.style.position = 'absolute';
      clone.style.left = '0';
      clone.style.top = (i * engine.metrics.stackUp) + 'px';
      clone.style.margin = '0';
      clone.style.width = d.cardRect.width + 'px';
      clone.style.height = d.cardRect.height + 'px';
      clone.style.zIndex = String(i + 1);
      ghost.appendChild(clone);
      el.classList.add('is-dragging-source');
    });

    document.body.appendChild(ghost);
    d.ghostEl = ghost;
    updateDragPosition(d, d.curX, d.curY);

    // Highlight valid drop targets
    const targets = engine.activeGame.getDropTargets
      ? engine.activeGame.getDropTargets(engine.state, { zone: d.zone, index: d.index }, S.stats.getSettings().options)
      : [];
    d.targets = targets || [];
    d.targetEls = [];
    const seen = new Set();
    d.targets.forEach((t) => {
      const zoneSel = `[data-zone="${t.toZone}"]`;
      const candidates = engine.boardEl.querySelectorAll(zoneSel);
      candidates.forEach((el) => {
        if (t.toIndex != null && el.dataset.cardIndex !== String(t.toIndex)) return;
        if (!seen.has(el)) {
          seen.add(el);
          el.classList.add('is-drop-valid');
          d.targetEls.push(el);
        }
      });
    });
  }

  function updateDragPosition(d, clientX, clientY) {
    if (!d.ghostEl) return;
    const x = clientX - d.offsetX;
    const y = clientY - d.offsetY;
    d.ghostEl.style.transform = `translate3d(${Math.round(x)}px, ${Math.round(y)}px, 0)`;

    // Highlight best overlapping target
    const best = findBestDropTarget(d, clientX, clientY);
    if (d.targetEls) {
      d.targetEls.forEach((el) => {
        el.classList.toggle('is-drop-hover', !!best && best.el === el);
      });
    }
  }

  function findBestDropTarget(d, clientX, clientY) {
    if (!d.targets || !d.targets.length || !engine.boardEl) return null;
    const gRect = {
      left: clientX - d.offsetX,
      top: clientY - d.offsetY,
      right: clientX - d.offsetX + d.cardRect.width,
      bottom: clientY - d.offsetY + d.cardRect.height
    };
    const gCx = (gRect.left + gRect.right) / 2;
    const gCy = (gRect.top + gRect.bottom) / 2;

    let best = null;
    let bestScore = 0;

    d.targets.forEach((t) => {
      let targetEl = null;
      if (t.toIndex != null) {
        targetEl = engine.boardEl.querySelector(`[data-zone="${t.toZone}"][data-card-index="${t.toIndex}"]`);
      } else {
        const list = Array.from(engine.boardEl.querySelectorAll(`[data-zone="${t.toZone}"]`));
        targetEl = list.length ? list[list.length - 1] : null;
      }
      if (!targetEl) return;
      const r = targetEl.getBoundingClientRect();
      // Slightly expand hit box for touch comfort
      const pad = 10;
      const ox = Math.max(0, Math.min(gRect.right + pad, r.right + pad) - Math.max(gRect.left - pad, r.left - pad));
      const oy = Math.max(0, Math.min(gRect.bottom + pad, r.bottom + pad) - Math.max(gRect.top - pad, r.top - pad));
      const area = ox * oy;
      if (area > 0) {
        const dist = Math.hypot(gCx - (r.left + r.right) / 2, gCy - (r.top + r.bottom) / 2);
        const score = area - dist * 8;
        if (score > bestScore || !best) {
          bestScore = score;
          best = { target: t, el: targetEl, score };
        }
      }
    });
    return best;
  }

  function handlePointerDown(e) {
    S.audio.unlock();
    if (engine.won || engine.autoCompleting) return;
    if (e.button !== undefined && e.button !== 0) return;

    const target = e.target.closest('[data-zone]');
    if (!target || !engine.boardEl.contains(target)) return;

    const zone = target.dataset.zone;
    const index = target.dataset.cardIndex != null ? Number(target.dataset.cardIndex) : null;
    const rect = target.getBoundingClientRect();
    const draggable = target.dataset.draggable === '1' && index != null && engine.activeGame.canDrag && engine.activeGame.canDrag(engine.state, { zone, index }, S.stats.getSettings().options);

    cancelDrag();
    drag = {
      pointerId: e.pointerId,
      zone,
      index,
      startX: e.clientX,
      startY: e.clientY,
      curX: e.clientX,
      curY: e.clientY,
      offsetX: e.clientX - rect.left,
      offsetY: e.clientY - rect.top,
      cardRect: rect,
      draggable,
      dragging: false,
      targets: [],
      sourceEls: [],
      targetEls: []
    };

    try { target.setPointerCapture(e.pointerId); } catch (err) {}
    if (draggable) e.preventDefault();
  }

  function handlePointerMove(e) {
    if (!drag || e.pointerId !== drag.pointerId) return;
    drag.curX = e.clientX;
    drag.curY = e.clientY;
    const dist = Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY);
    if (!drag.dragging && drag.draggable && dist >= 7) {
      startDragVisual(drag);
    }
    if (drag.dragging) {
      e.preventDefault();
      updateDragPosition(drag, e.clientX, e.clientY);
    }
  }

  function handlePointerUp(e) {
    if (!drag || e.pointerId !== drag.pointerId) return;
    const d = drag;
    const wasDragging = d.dragging;
    const best = wasDragging ? findBestDropTarget(d, e.clientX, e.clientY) : null;
    cancelDrag();

    if (wasDragging) {
      if (best && best.target && best.target.move) {
        commitMove(best.target.move);
      } else {
        S.audio.playPlace();
        render();
      }
      return;
    }

    handleTap(d.zone, d.index);
  }

  function handleTap(zone, index) {
    const game = engine.activeGame;
    const opts = S.stats.getSettings().options;
    const tapKey = zone + ':' + (index == null ? 'slot' : index);
    const now = Date.now();
    const isDouble = (lastTap.key === tapKey && now - lastTap.time < 340);
    lastTap = { key: tapKey, time: now };

    const api = {
      commitMove,
      pushUndo,
      afterMove,
      select(z, i) { engine.selected = z ? { zone: z, index: i } : null; render(); },
      getSelected() { return engine.selected; },
      showToast,
      render,
      getOptions() { return opts; }
    };

    // 1. If the game handles this pile tap directly (e.g., stock, waste, pyramid)
    if (game.onPileClick) {
      const handled = game.onPileClick(engine.state, zone, index, opts, api);
      if (handled) return;
    }

    // 2. If another card is currently selected, try moving selected -> tapped zone
    if (engine.selected) {
      if (engine.selected.zone === zone && engine.selected.index === index) {
        // Re-tapping selected card: try auto-move on double-tap or clear selection
        if (game.getAutoMove) {
          const mv = game.getAutoMove(engine.state, engine.selected, opts, { preferFoundation: isDouble });
          if (mv && commitMove(mv)) return;
        }
        engine.selected = null;
        render();
        return;
      }

      if (game.getDropTargets) {
        const targets = game.getDropTargets(engine.state, engine.selected, opts) || [];
        const match = targets.find((t) => t.toZone === zone && (t.toIndex == null || t.toIndex === index));
        if (match && match.move) {
          commitMove(match.move);
          return;
        }
      }
      engine.selected = null;
    }

    // 3. Tapped a draggable card: auto-move assist or select
    const canDrag = index != null && game.canDrag && game.canDrag(engine.state, { zone, index }, opts);
    if (canDrag) {
      if ((S.stats.getSettings().autoMove || isDouble) && game.getAutoMove) {
        const mv = game.getAutoMove(engine.state, { zone, index }, opts, { preferFoundation: isDouble });
        if (mv && commitMove(mv)) return;
      }
      engine.selected = { zone, index };
      render();
    } else if (engine.selected === null) {
      render();
    }
  }

  /* ======================== Gesture / Zoom Protection ======================== */

  function installTouchGuards() {
    // Prevent iOS Safari pinch-zoom gestures
    ['gesturestart', 'gesturechange', 'gestureend'].forEach((ev) => {
      document.addEventListener(ev, (e) => { e.preventDefault(); }, { passive: false });
    });

    // Prevent multi-touch pinch zoom outside scrollable modals
    document.addEventListener('touchstart', (e) => {
      if (e.touches && e.touches.length > 1) {
        e.preventDefault();
      }
    }, { passive: false });

    document.addEventListener('touchmove', (e) => {
      if (e.touches && e.touches.length > 1) {
        e.preventDefault();
        return;
      }
      // Allow vertical scrolling only inside .modal-body or .title-scroll
      if (!e.target.closest('.modal-body, .title-scroll')) {
        e.preventDefault();
      }
    }, { passive: false });

    // Prevent double-tap zoom on board/buttons
    let lastTouchEnd = 0;
    document.addEventListener('touchend', (e) => {
      if (e.target.closest('.modal-body, .title-scroll')) return;
      const now = Date.now();
      if (now - lastTouchEnd <= 320) {
        e.preventDefault();
      }
      lastTouchEnd = now;
    }, { passive: false });

    // Prevent native HTML5 drag ghost / context menu on board
    document.addEventListener('dragstart', (e) => { e.preventDefault(); });
    document.addEventListener('contextmenu', (e) => {
      if (engine.boardEl && engine.boardEl.contains(e.target)) {
        e.preventDefault();
      }
    });

    window.addEventListener('blur', cancelDrag);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) cancelDrag();
    });
  }

  /* ======================== Confetti Celebration ======================== */

  function launchConfetti() {
    const layer = document.getElementById('confetti-layer');
    if (!layer) return;
    layer.innerHTML = '';
    const colors = ['#f4d03f', '#e74c3c', '#3498db', '#2ecc71', '#ffffff', '#e67e22'];
    const count = 48;
    for (let i = 0; i < count; i++) {
      const p = document.createElement('span');
      p.className = 'confetti-piece';
      p.style.left = (Math.random() * 100) + '%';
      p.style.backgroundColor = colors[i % colors.length];
      p.style.animationDuration = (1.6 + Math.random() * 1.4) + 's';
      p.style.animationDelay = (Math.random() * 0.45) + 's';
      p.style.transform = `rotate(${Math.random() * 360}deg)`;
      layer.appendChild(p);
    }
    setTimeout(() => { layer.innerHTML = ''; }, 3600);
  }

  function initEngine(boardEl, callbacks) {
    engine.boardEl = boardEl;
    engine.callbacks = callbacks || {};

    boardEl.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('pointermove', handlePointerMove, { passive: false });
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', () => { cancelDrag(); });

    let resizeTimer = null;
    function onResize() {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        if (engine.state) render();
      }, 60);
    }
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', () => setTimeout(onResize, 180));

    installTouchGuards();
  }

  S.registerGame = registerGame;
  S.getGame = getGame;
  S.getAllGames = getAllGames;
  S.engine = engine;
  S.initEngine = initEngine;
  S.startGame = startGame;
  S.newGame = newGame;
  S.restartGame = restartGame;
  S.undo = undo;
  S.showHint = showHint;
  S.runAutoComplete = runAutoComplete;
  S.renderBoard = render;
  S.setPaused = setPaused;
  S.formatTime = formatTime;
  S.showToast = showToast;
})();
