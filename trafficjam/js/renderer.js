(function () {
  'use strict';

  window.TrafficJam = window.TrafficJam || {};

  const Config = window.TrafficJam.Config;
  const Levels = window.TrafficJam.Levels;
  const Engine = window.TrafficJam.Engine;

  const SVG_NS = 'http://www.w3.org/2000/svg';
  const SLOT_NAMES = Engine.SLOT_NAMES;
  const SLOT_ANGLES = Engine.SLOT_ANGLES;

  function el(tag, className, attrs) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (attrs) {
      const keys = Object.keys(attrs);
      for (let i = 0; i < keys.length; i++) {
        node.setAttribute(keys[i], String(attrs[keys[i]]));
      }
    }
    return node;
  }

  function svgEl(tag, attrs) {
    const node = document.createElementNS(SVG_NS, tag);
    if (attrs) {
      const keys = Object.keys(attrs);
      for (let i = 0; i < keys.length; i++) {
        node.setAttribute(keys[i], String(attrs[keys[i]]));
      }
    }
    return node;
  }

  function buildArrowPolygon(cx, cy, size, dir) {
    const s = size;
    if (dir === 'up') return cx + ',' + (cy - s) + ' ' + (cx - s * 0.92) + ',' + (cy + s * 0.72) + ' ' + (cx + s * 0.92) + ',' + (cy + s * 0.72);
    if (dir === 'down') return cx + ',' + (cy + s) + ' ' + (cx - s * 0.92) + ',' + (cy - s * 0.72) + ' ' + (cx + s * 0.92) + ',' + (cy - s * 0.72);
    if (dir === 'left') return (cx - s) + ',' + cy + ' ' + (cx + s * 0.72) + ',' + (cy - s * 0.92) + ' ' + (cx + s * 0.72) + ',' + (cy + s * 0.92);
    return (cx + s) + ',' + cy + ' ' + (cx - s * 0.72) + ',' + (cy - s * 0.92) + ' ' + (cx - s * 0.72) + ',' + (cy + s * 0.92);
  }

  function buildCuboidVehicleSvg(vehicle, orientation, opts) {
    const options = opts || {};
    const color = options.mystery
      ? { fill: '#64748b', dark: '#334155', light: '#94a3b8' }
      : (Config.COLORS[vehicle.color] || Config.COLORS.red);
    const typeSpec = Config.VEHICLE_TYPES[vehicle.type] || Config.VEHICLE_TYPES.taxi;
    const dir = options.direction || vehicle.direction || 'up';
    const isHorizontal = orientation === 'horizontal';
    const inBay = Boolean(options.inBay);
    const boarded = options.boarded || 0;
    const len = typeSpec.length;

    const vbW = isHorizontal ? len * 50 : 50;
    const vbH = isHorizontal ? 50 : len * 50;

    const svg = svgEl('svg', {
      viewBox: '0 0 ' + vbW + ' ' + vbH,
      class: 'vehicle-svg vehicle-3d vehicle-' + vehicle.type + (inBay ? ' is-in-bay' : ''),
      'aria-hidden': 'true'
    });

    const depth = vehicle.type === 'bus' ? (inBay ? 14 : 13) : (vehicle.type === 'wagon' ? 10 : 8);
    const padX = 4;
    const padTop = 3;
    const padBottom = 3;
    const boxX = padX;
    const boxW = vbW - padX * 2;
    const boxTopY = padTop;
    const boxTotalH = vbH - padTop - padBottom;
    const faceH = Math.max(20, boxTotalH - depth);
    const r = vehicle.type === 'bus' ? 6 : 8;

    svg.appendChild(svgEl('rect', {
      x: boxX + 2, y: boxTopY + depth + 2.5, width: boxW, height: faceH, rx: r, ry: r,
      fill: 'rgba(2, 6, 23, 0.48)'
    }));

    if (isHorizontal) {
      const wheelXList = vehicle.type === 'bus' ? [0.16, 0.56, 0.80] : [0.22, 0.72];
      for (let i = 0; i < wheelXList.length; i++) {
        svg.appendChild(svgEl('rect', {
          x: boxX + boxW * wheelXList[i] - 5, y: boxTopY + boxTotalH - 3.5, width: 10, height: 5, rx: 2, fill: '#0f172a'
        }));
      }
    } else {
      const wheelYList = vehicle.type === 'bus' ? [0.22, 0.58, 0.82] : [0.28, 0.74];
      for (let i = 0; i < wheelYList.length; i++) {
        const wy = boxTopY + faceH * wheelYList[i] + depth * 0.45 - 4;
        svg.appendChild(svgEl('rect', { x: boxX - 2.2, y: wy, width: 4, height: 9, rx: 1.5, fill: '#0f172a' }));
        svg.appendChild(svgEl('rect', { x: boxX + boxW - 1.8, y: wy, width: 4, height: 9, rx: 1.5, fill: '#0f172a' }));
      }
    }

    svg.appendChild(svgEl('rect', {
      x: boxX, y: boxTopY + depth, width: boxW, height: faceH, rx: r, ry: r,
      fill: color.dark, stroke: 'rgba(15, 23, 42, 0.55)', 'stroke-width': 1.4
    }));

    if (isHorizontal) {
      const winCount = vehicle.type === 'bus' ? 5 : (vehicle.type === 'wagon' ? 3 : 2);
      const winMargin = 8;
      const gap = 4;
      const winW = Math.max(8, (boxW - winMargin * 2 - gap * (winCount - 1)) / winCount);
      for (let w = 0; w < winCount; w++) {
        svg.appendChild(svgEl('rect', {
          x: boxX + winMargin + w * (winW + gap), y: boxTopY + faceH + 1.5,
          width: winW, height: Math.max(4, depth - 4), rx: 1.5,
          fill: 'rgba(224, 242, 254, 0.72)', stroke: 'rgba(15, 23, 42, 0.35)', 'stroke-width': 0.8
        }));
      }
    } else {
      svg.appendChild(svgEl('rect', {
        x: boxX + 6, y: boxTopY + faceH + 2, width: boxW - 12, height: Math.max(3, depth - 4.5), rx: 2,
        fill: dir === 'down' ? '#fef9c3' : 'rgba(224, 242, 254, 0.55)', stroke: 'rgba(15, 23, 42, 0.3)', 'stroke-width': 0.8
      }));
    }

    svg.appendChild(svgEl('rect', {
      x: boxX, y: boxTopY, width: boxW, height: faceH, rx: r, ry: r,
      fill: color.fill, stroke: color.dark, 'stroke-width': 1.8
    }));
    svg.appendChild(svgEl('rect', {
      x: boxX + 2.5, y: boxTopY + 2, width: boxW - 5, height: faceH - 4, rx: Math.max(3, r - 2), ry: Math.max(3, r - 2),
      fill: 'none', stroke: 'rgba(255, 255, 255, 0.42)', 'stroke-width': 1.4
    }));

    if (inBay) {
      const trayX = boxX + 5;
      const trayY = boxTopY + 14;
      const trayW = boxW - 10;
      const trayH = Math.max(20, faceH - 22);

      svg.appendChild(svgEl('rect', {
        x: boxX + 5, y: boxTopY + 4, width: boxW - 10, height: 8, rx: 3,
        fill: '#e0f2fe', stroke: 'rgba(15,23,42,0.35)', 'stroke-width': 1
      }));
      svg.appendChild(svgEl('rect', {
        x: trayX, y: trayY, width: trayW, height: trayH, rx: 4,
        fill: 'rgba(15, 23, 42, 0.34)', stroke: 'rgba(255,255,255,0.28)', 'stroke-width': 1
      }));

      const cols = 2;
      const rows = Math.ceil(vehicle.capacity / cols);
      const cellW = trayW / cols;
      const cellH = trayH / rows;
      const seatR = Math.max(2.8, Math.min(cellW, cellH) * 0.4);

      for (let s = 0; s < vehicle.capacity; s++) {
        const sr = Math.floor(s / cols);
        const sc = s % cols;
        const sx = trayX + sc * cellW + cellW / 2;
        const sy = trayY + sr * cellH + cellH / 2;
        if (s < boarded) {
          svg.appendChild(svgEl('circle', { cx: sx, cy: sy + 0.8, r: seatR, fill: 'rgba(15, 23, 42, 0.45)' }));
          svg.appendChild(svgEl('circle', { cx: sx, cy: sy, r: seatR, fill: color.fill, stroke: '#ffffff', 'stroke-width': 1.15 }));
        } else {
          svg.appendChild(svgEl('circle', {
            cx: sx, cy: sy, r: seatR * 0.78, fill: 'rgba(15, 23, 42, 0.35)',
            stroke: 'rgba(255, 255, 255, 0.22)', 'stroke-width': 0.8
          }));
        }
      }
      return svg;
    }

    if (isHorizontal) {
      const wsW = vehicle.type === 'bus' ? 14 : 13;
      const wsX = dir === 'right' ? (boxX + boxW - wsW - 5) : (boxX + 5);
      svg.appendChild(svgEl('rect', {
        x: wsX, y: boxTopY + 5, width: wsW, height: faceH - 10, rx: 3.5,
        fill: '#e0f2fe', stroke: 'rgba(15, 23, 42, 0.35)', 'stroke-width': 1.1
      }));
      const hlX = dir === 'right' ? (boxX + boxW - 2.5) : (boxX + 0.5);
      svg.appendChild(svgEl('rect', { x: hlX, y: boxTopY + 6, width: 2.5, height: 6, rx: 1, fill: '#fef08a' }));
      svg.appendChild(svgEl('rect', { x: hlX, y: boxTopY + faceH - 12, width: 2.5, height: 6, rx: 1, fill: '#fef08a' }));
    } else {
      const wsH = vehicle.type === 'bus' ? 13 : 12;
      const wsY = dir === 'down' ? (boxTopY + faceH - wsH - 5) : (boxTopY + 5);
      svg.appendChild(svgEl('rect', {
        x: boxX + 5, y: wsY, width: boxW - 10, height: wsH, rx: 3.5,
        fill: '#e0f2fe', stroke: 'rgba(15, 23, 42, 0.35)', 'stroke-width': 1.1
      }));
      const hlY = dir === 'down' ? (boxTopY + faceH - 2.5) : (boxTopY + 0.5);
      svg.appendChild(svgEl('rect', { x: boxX + 6, y: hlY, width: 7, height: 2.5, rx: 1, fill: '#fef08a' }));
      svg.appendChild(svgEl('rect', { x: boxX + boxW - 13, y: hlY, width: 7, height: 2.5, rx: 1, fill: '#fef08a' }));
    }

    const rInsetX = isHorizontal ? (dir === 'right' ? 10 : 21) : 7;
    const rInsetW = isHorizontal ? boxW - 31 : boxW - 14;
    const rInsetY = isHorizontal ? 6 : (dir === 'down' ? 10 : 20);
    const rInsetH = isHorizontal ? faceH - 12 : faceH - 30;
    if (rInsetW > 10 && rInsetH > 10) {
      svg.appendChild(svgEl('rect', {
        x: boxX + rInsetX, y: boxTopY + rInsetY, width: rInsetW, height: rInsetH, rx: 4,
        fill: 'rgba(255, 255, 255, 0.16)', stroke: 'rgba(255, 255, 255, 0.25)', 'stroke-width': 0.8
      }));
    }

    if (!options.hideArrow) {
      const cx = boxX + boxW / 2;
      const cy = boxTopY + faceH / 2;
      const arrowSize = vehicle.type === 'bus' ? 11.5 : (vehicle.type === 'wagon' ? 10.5 : 9.5);
      svg.appendChild(svgEl('polygon', {
        points: buildArrowPolygon(cx, cy, arrowSize, dir),
        fill: '#ffffff', stroke: 'rgba(15, 23, 42, 0.65)', 'stroke-width': 1.5, 'stroke-linejoin': 'round'
      }));
    }

    return svg;
  }

  function buildPassengerFigure(colorSpec, extraClass) {
    const fig = el('span', 'pax-figure' + (extraClass ? ' ' + extraClass : ''));
    const head = el('span', 'pax-head');
    head.style.setProperty('--pax-fill', colorSpec.fill);
    head.style.setProperty('--pax-light', colorSpec.light);
    head.style.setProperty('--pax-dark', colorSpec.dark);
    const body = el('span', 'pax-body');
    body.style.setProperty('--pax-fill', colorSpec.fill);
    body.style.setProperty('--pax-light', colorSpec.light);
    body.style.setProperty('--pax-dark', colorSpec.dark);
    fig.appendChild(head);
    fig.appendChild(body);
    return fig;
  }

  /* Squad container holding 4 INDEPENDENT radial ◯□ figures positioned on 4 concentric circles! */
  function buildPassengerSquad(item) {
    const color = Config.COLORS[item.color] || Config.COLORS.red;
    const squad = el('div', 'pax-squad');
    squad.dataset.groupId = item.id;
    squad.dataset.color = item.color;
    squad.style.setProperty('--pax-color', color.fill);
    squad.style.setProperty('--pax-dark', color.dark);
    squad.style.setProperty('--pax-light', color.light);
    squad.style.setProperty('--pax-text', color.text);

    // Optional colorblind badge (hidden in normal play, shown only in colorblind mode)
    const sym = el('span', 'color-symbol-badge pax-sym');
    sym.textContent = color.symbol;
    sym.style.backgroundColor = color.fill;
    sym.style.color = color.text;
    sym.title = color.label;
    squad.appendChild(sym);

    const mysteryMark = el('span', 'pax-mystery-mark');
    mysteryMark.textContent = '?';
    squad.appendChild(mysteryMark);

    const figs = [];
    for (let k = 0; k < Config.GROUP_SIZE; k++) {
      const f = buildPassengerFigure(color, 'is-radial');
      f.dataset.lane = String(k);
      squad.appendChild(f);
      figs.push(f);
    }
    squad._figs = figs;
    squad._sym = sym;
    squad._mysteryMark = mysteryMark;
    return squad;
  }

  function evalQuad(p0, p1, p2, t) {
    const u = 1 - t;
    return {
      x: u * u * p0.x + 2 * u * t * p1.x + t * t * p2.x,
      y: u * u * p0.y + 2 * u * t * p1.y + t * t * p2.y
    };
  }

  function lerp(a, b, t) { return a + (b - a) * t; }
  function easeOutCubic(t) { const u = 1 - t; return 1 - u * u * u; }
  function easeInOutCubic(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }

  /* Equal-arc-length wavy SINE curve sampler (guaranteed zero overlap with rotary!) */
  function buildSineCurve(x0, x1, baseY, amp, waves, phase, samples) {
    const n = samples || 160;
    const pts = [];
    const lens = [0];
    let total = 0;

    for (let i = 0; i <= n; i++) {
      const u = i / n;
      const x = lerp(x0, x1, u);
      const y = baseY + Math.sin(u * Math.PI * waves + phase) * amp;
      pts.push({ x: x, y: y });
      if (i > 0) {
        total += Math.hypot(x - pts[i - 1].x, y - pts[i - 1].y);
        lens.push(total);
      }
    }

    function toSvgPath() {
      let d = 'M ' + pts[0].x.toFixed(1) + ' ' + pts[0].y.toFixed(1);
      for (let i = 2; i <= n; i += 2) {
        d += ' L ' + pts[i].x.toFixed(1) + ' ' + pts[i].y.toFixed(1);
      }
      if (n % 2 !== 0) {
        d += ' L ' + pts[n].x.toFixed(1) + ' ' + pts[n].y.toFixed(1);
      }
      return d;
    }

    function sampleAtDist(dist) {
      if (dist <= 0) {
        const dx = pts[1].x - pts[0].x;
        const dy = pts[1].y - pts[0].y;
        const m = Math.max(0.001, Math.hypot(dx, dy));
        return { x: pts[0].x, y: pts[0].y, tx: dx / m, ty: dy / m };
      }
      if (dist >= total) {
        const dx = pts[n].x - pts[n - 1].x;
        const dy = pts[n].y - pts[n - 1].y;
        const m = Math.max(0.001, Math.hypot(dx, dy));
        const extra = dist - total;
        return { x: pts[n].x + (dx / m) * extra, y: pts[n].y + (dy / m) * extra, tx: dx / m, ty: dy / m };
      }
      let lo = 0;
      let hi = n;
      while (lo + 1 < hi) {
        const mid = (lo + hi) >> 1;
        if (lens[mid] < dist) lo = mid;
        else hi = mid;
      }
      const seg = Math.max(0.001, lens[hi] - lens[lo]);
      const lt = (dist - lens[lo]) / seg;
      const a = pts[lo];
      const b = pts[hi];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const m = Math.max(0.001, Math.hypot(dx, dy));
      return { x: lerp(a.x, b.x, lt), y: lerp(a.y, b.y, lt), tx: dx / m, ty: dy / m };
    }

    return { total: total, toSvgPath: toSvgPath, sampleAtDist: sampleAtDist };
  }

  function samplePolyline(points, t) {
    if (points.length === 0) return { x: 0, y: 0, dx: 0, dy: -1 };
    if (points.length === 1) return { x: points[0].x, y: points[0].y, dx: 0, dy: -1 };
    const lens = [0];
    let total = 0;
    for (let i = 1; i < points.length; i++) {
      total += Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y);
      lens.push(total);
    }
    if (total <= 0.001) return { x: points[0].x, y: points[0].y, dx: 0, dy: -1 };
    const dist = Math.max(0, Math.min(total, t * total));
    for (let i = 1; i < lens.length; i++) {
      if (dist <= lens[i] || i === lens.length - 1) {
        const segLen = Math.max(0.001, lens[i] - lens[i - 1]);
        const lt = (dist - lens[i - 1]) / segLen;
        return {
          x: lerp(points[i - 1].x, points[i].x, lt),
          y: lerp(points[i - 1].y, points[i].y, lt),
          dx: points[i].x - points[i - 1].x,
          dy: points[i].y - points[i - 1].y
        };
      }
    }
    return { x: points[points.length - 1].x, y: points[points.length - 1].y, dx: 0, dy: -1 };
  }

  class GameRenderer {
    constructor(dom, handlers) {
      this.dom = dom;
      this.handlers = handlers || {};
      this.cellSize = 24;
      this.boardGap = 2;
      this.lastSnapshot = null;
      this.hintVehicleId = null;
      this.resizeObserver = null;
      this.isLandscape = false;
      this.vehicleElements = new Map();
      this.bayElements = [];

      // Persistent stationary concentric plaza nodes
      this.plazaInitialized = false;
      this.plazaBgSvg = null;
      this.plazaCrowd = null;
      this.plazaBadgeLeft = null;
      this.plazaBadgeRight = null;
      this.plazaGateArrow = null;
      this.queueNodes = new Map();
      this.plazaGeom = null;
      this.lastPlazaSize = '';
      this.lastLevelId = null;
      this.shiftAnimRaf = null;

      this.bindResize();
    }

    bindResize() {
      const recalc = () => this.fitLayout();
      if (typeof window.ResizeObserver === 'function' && this.dom.parkingZone) {
        this.resizeObserver = new window.ResizeObserver(recalc);
        this.resizeObserver.observe(this.dom.parkingZone);
        if (this.dom.queueTrack) this.resizeObserver.observe(this.dom.queueTrack);
        if (this.dom.waitingBays) this.resizeObserver.observe(this.dom.waitingBays);
      }
      window.addEventListener('resize', recalc, { passive: true });
      window.addEventListener('orientationchange', () => {
        window.setTimeout(recalc, 120);
        window.setTimeout(recalc, 360);
      }, { passive: true });
      if (window.visualViewport) {
        window.visualViewport.addEventListener('resize', recalc, { passive: true });
      }
    }

    fitLayout() {
      const snapshot = this.lastSnapshot;
      if (!snapshot || !this.dom.parkingZone || !this.dom.parkingBoard) return;

      this.isLandscape = window.innerWidth > window.innerHeight && window.innerWidth >= 600;

      const zoneRect = this.dom.parkingZone.getBoundingClientRect();
      if (zoneRect.width >= 40 && zoneRect.height >= 40) {
        const rows = snapshot.gridSize.rows;
        const cols = snapshot.gridSize.cols;
        const pad = 18;
        const availW = Math.max(80, zoneRect.width - pad);
        const availH = Math.max(80, zoneRect.height - pad);
        const gap = cols >= 12 ? 1.5 : (cols >= 10 ? 2 : 2.5);

        const maxCellW = Math.floor((availW - gap * (cols - 1)) / cols);
        const maxCellH = Math.floor((availH - gap * (rows - 1)) / rows);
        const fitCell = Math.min(maxCellW, maxCellH);

        // 1:1 scale match with vehicles parked inside the vertical bus bays!
        let bayUnit = 999;
        if (this.bayElements.length > 0) {
          const bayRect = this.bayElements[0].getBoundingClientRect();
          if (bayRect.height > 40) {
            const busVisualH = Math.max(52, (bayRect.height - 22) * 0.96);
            bayUnit = Math.floor(busVisualH / 4);
          }
        }

        const cell = Math.max(13, Math.min(fitCell, bayUnit, 64));
        this.cellSize = cell;
        this.boardGap = gap;

        const boardW = cols * cell + (cols - 1) * gap;
        const boardH = rows * cell + (rows - 1) * gap;

        this.dom.parkingBoard.style.setProperty('--cell-size', cell + 'px');
        this.dom.parkingBoard.style.setProperty('--grid-gap', gap + 'px');
        this.dom.parkingBoard.classList.toggle('is-mini', cell <= 22);
        this.dom.parkingBoard.classList.toggle('is-dense', cell > 22 && cell < 30);
        this.dom.parkingBoard.style.width = boardW + 'px';
        this.dom.parkingBoard.style.height = boardH + 'px';
      }

      if (this.dom.queueTrack && this.lastSnapshot) {
        const r = this.dom.queueTrack.getBoundingClientRect();
        const sig = Math.round(r.width) + 'x' + Math.round(r.height);
        if (r.width > 40 && r.height > 40 && sig !== this.lastPlazaSize) {
          if (this.plazaCrowd) this.plazaCrowd.classList.add('is-resizing');
          this.renderQueue(this.lastSnapshot);
          if (this.plazaCrowd) {
            void this.plazaCrowd.offsetWidth;
            window.requestAnimationFrame(() => {
              if (this.plazaCrowd) this.plazaCrowd.classList.remove('is-resizing');
            });
          }
        }
      }
    }

    setHintVehicle(vehicleId) {
      this.hintVehicleId = vehicleId;
      this.vehicleElements.forEach((node, id) => {
        node.classList.toggle('is-hint', id === vehicleId);
      });
    }

    resetQueueNodes() {
      if (this.shiftAnimRaf) {
        window.cancelAnimationFrame(this.shiftAnimRaf);
        this.shiftAnimRaf = null;
      }
      this.queueNodes.forEach((node) => {
        if (node.parentNode) node.parentNode.removeChild(node);
      });
      this.queueNodes.clear();
    }

    render(snapshot) {
      if (this.lastLevelId !== snapshot.level.level) {
        this.resetQueueNodes();
        this.lastLevelId = snapshot.level.level;
      }
      this.lastSnapshot = snapshot;
      this.renderHeader(snapshot);
      this.renderBays(snapshot);
      this.renderParkingLot(snapshot);
      this.renderQueue(snapshot);
      this.fitLayout();
    }

    renderHeader(snapshot) {
      if (this.dom.levelBadge) this.dom.levelBadge.textContent = 'Lv.' + snapshot.level.level;
      if (this.dom.levelSubtitle) this.dom.levelSubtitle.textContent = snapshot.level.title;
      if (this.dom.remainingGroups) {
        this.dom.remainingGroups.textContent = snapshot.boardedGroups + '/' + snapshot.totalGroups;
      }
      if (this.dom.progressFill) {
        const pct = snapshot.totalGroups > 0
          ? Math.round((snapshot.boardedGroups / snapshot.totalGroups) * 100)
          : 0;
        this.dom.progressFill.style.width = pct + '%';
      }
      if (this.dom.queueOverflow) {
        this.dom.queueOverflow.textContent = snapshot.remainingGroups === 0
          ? '完了！'
          : '残り ' + snapshot.remainingGroups + '組 (' + (snapshot.remainingGroups * 4) + '人)';
        this.dom.queueOverflow.hidden = false;
      }
      if (this.dom.gimmickStrip) {
        const list = (snapshot.level && snapshot.level.gimmicks) || [];
        if (list.length === 0) {
          this.dom.gimmickStrip.hidden = true;
          this.dom.gimmickStrip.innerHTML = '';
        } else {
          this.dom.gimmickStrip.hidden = false;
          this.dom.gimmickStrip.innerHTML = '';
          for (let i = 0; i < list.length; i++) {
            const meta = Config.GIMMICK_META[list[i]];
            if (!meta) continue;
            const chip = el('span', 'gimmick-chip', { title: meta.short + '：' + meta.tip });
            const iconEl = el('span');
            iconEl.textContent = meta.icon;
            const lblEl = el('span', 'gimmick-label');
            lblEl.textContent = meta.short;
            chip.appendChild(iconEl);
            chip.appendChild(lblEl);
            this.dom.gimmickStrip.appendChild(chip);
          }
        }
      }
    }

    ensurePlazaStage() {
      const container = this.dom.queueTrack;
      if (!container) return false;
      if (this.plazaInitialized && container.contains(this.plazaCrowd)) return true;

      container.innerHTML = '';
      this.plazaBgSvg = svgEl('svg', { class: 'plaza-bg-svg', 'aria-hidden': 'true' });
      this.plazaCrowd = el('div', 'plaza-crowd');
      this.plazaBadgeLeft = el('span', 'wing-count-badge is-left');
      this.plazaBadgeRight = el('span', 'wing-count-badge is-right');
      this.plazaGateArrow = el('span', 'gate-drop-arrow');
      this.plazaGateArrow.textContent = '▼';

      container.appendChild(this.plazaBgSvg);
      container.appendChild(this.plazaCrowd);
      container.appendChild(this.plazaBadgeLeft);
      container.appendChild(this.plazaBadgeRight);
      container.appendChild(this.plazaGateArrow);

      this.plazaInitialized = true;
      this.lastPlazaSize = '';
      return true;
    }

    /* 16-slot tightly packed 4 concentric ellipses + NON-OVERLAPPING wavy SINE queues! */
    computeAndDrawPlazaGeometry(w, h) {
      const cx = w / 2;
      const cy = h * 0.50;
      const headR = w < 420 ? 6.5 : 8.5;

      // Dense concentric vertical radii (k=0 smallest inner ring -> k=3 largest outer ring)
      const ry0 = Math.max(13, h * 0.135);
      const ry3 = Math.max(36, Math.min(h * 0.345, h * 0.5 - 15));
      const ryStep = (ry3 - ry0) / 3;

      // Keep horizontal rotary compact enough so left/right sine queues have roomy waving width!
      const rx0 = Math.max(ry0 * 1.12, Math.min(w * 0.072, 30));
      const rx3 = Math.max(rx0 + ryStep * 3.0, Math.min(w * 0.185, h * 0.40));
      const rxStep = (rx3 - rx0) / 3;

      const rings = [];
      for (let k = 0; k < 4; k++) {
        rings.push({
          rx: rx0 + k * rxStep,
          ry: ry0 + k * ryStep
        });
      }

      // Strict outer boundary of the rotary crowd — queues start strictly OUTSIDE this!
      const rxOut = rx3 + headR + 5;
      const laneSpread = ry3 - ry0;
      const sideGap = w < 420 ? 11 : 13;

      const leftX0 = cx - rxOut - sideGap;
      const leftX1 = -34;
      const rightX0 = cx + rxOut + sideGap;
      const rightX1 = w + 34;

      const baseY = h * 0.46;
      // Amplitude safely bounded so even top/bottom sine peaks never clip inside .queue-track
      const maxSafeAmp = Math.max(8, (h - laneSpread - 28) * 0.40);
      const amp = Math.max(9, Math.min(24, maxSafeAmp));
      const availWingW = Math.max(50, leftX0);
      const waves = availWingW >= 180 ? 2.4 : (availWingW >= 100 ? 1.8 : 1.4);

      // Phase starts gently lifted near the rotary side door (L6=225° / R6=315°), then waves across!
      const leftArc = buildSineCurve(leftX0, leftX1, baseY, amp, waves, -0.35, 160);
      const rightArc = buildSineCurve(rightX0, rightX1, baseY, amp, waves, -0.35, 160);

      const svg = this.plazaBgSvg;
      svg.setAttribute('viewBox', '0 0 ' + w + ' ' + h);
      svg.innerHTML = '';

      const leftD = leftArc.toSvgPath();
      const rightD = rightArc.toSvgPath();
      const pathW = Math.max(26, laneSpread + 14);

      // Wavy sine-curve paved walkways (clearly separated from rotary!)
      [leftD, rightD].forEach((d) => {
        svg.appendChild(svgEl('path', {
          d: d, fill: 'none', stroke: 'rgba(148, 163, 184, 0.22)',
          'stroke-width': pathW + 4, 'stroke-linecap': 'round', 'stroke-linejoin': 'round'
        }));
        svg.appendChild(svgEl('path', {
          d: d, fill: 'none', stroke: 'rgba(26, 36, 54, 0.94)',
          'stroke-width': pathW, 'stroke-linecap': 'round', 'stroke-linejoin': 'round'
        }));
      });

      // Short subtle connector bridges joining queue tips into L6 (225°) / R6 (315°)
      const lTip = leftArc.sampleAtDist(0);
      const rTip = rightArc.sampleAtDist(0);
      const lDoor = { x: cx + Math.cos((225 * Math.PI) / 180) * rx3, y: cy + Math.sin((225 * Math.PI) / 180) * ry3 };
      const rDoor = { x: cx + Math.cos((315 * Math.PI) / 180) * rx3, y: cy + Math.sin((315 * Math.PI) / 180) * ry3 };
      svg.appendChild(svgEl('line', {
        x1: lTip.x, y1: lTip.y, x2: lDoor.x, y2: lDoor.y,
        stroke: 'rgba(56, 189, 248, 0.32)', 'stroke-width': 8, 'stroke-linecap': 'round'
      }));
      svg.appendChild(svgEl('line', {
        x1: rTip.x, y1: rTip.y, x2: rDoor.x, y2: rDoor.y,
        stroke: 'rgba(56, 189, 248, 0.32)', 'stroke-width': 8, 'stroke-linecap': 'round'
      }));

      // Outer rotary plaza floor disc
      svg.appendChild(svgEl('ellipse', {
        cx: cx, cy: cy, rx: rx3 + 12, ry: ry3 + 11,
        fill: 'rgba(26, 36, 54, 0.96)',
        stroke: 'rgba(148, 163, 184, 0.38)', 'stroke-width': 2
      }));

      // 4 subtle concentric circular track lines
      for (let k = 0; k < 4; k++) {
        svg.appendChild(svgEl('ellipse', {
          cx: cx, cy: cy, rx: rings[k].rx, ry: rings[k].ry,
          fill: 'none',
          stroke: k === 0 ? 'rgba(56, 189, 248, 0.34)' : (k === 3 ? 'rgba(250, 204, 21, 0.28)' : 'rgba(148, 163, 184, 0.14)'),
          'stroke-width': k === 0 || k === 3 ? 1.2 : 0.85,
          'stroke-dasharray': k === 0 || k === 3 ? '3 4' : ''
        }));
      }

      // Central fountain/island hub inside k=0
      svg.appendChild(svgEl('ellipse', {
        cx: cx, cy: cy, rx: Math.max(7, rx0 - 8), ry: Math.max(6, ry0 - 6),
        fill: 'rgba(11, 17, 32, 0.95)',
        stroke: 'rgba(56, 189, 248, 0.55)', 'stroke-width': 1.4
      }));

      // 6 o'clock boarding gate highlight strip
      svg.appendChild(svgEl('rect', {
        x: cx - 9, y: cy + ry0 - 5, width: 18, height: (ry3 - ry0) + 12, rx: 9,
        fill: 'rgba(250, 204, 21, 0.2)', stroke: 'rgba(250, 204, 21, 0.82)', 'stroke-width': 1.4
      }));

      this.plazaGateArrow.style.left = Math.round(cx) + 'px';
      this.plazaGateArrow.style.top = Math.round(Math.min(h - 6, cy + ry3 + 11)) + 'px';

      this.plazaGeom = {
        w: w, h: h, cx: cx, cy: cy, rings: rings, rxOut: rxOut,
        laneSpread: laneSpread,
        leftArc: leftArc,
        rightArc: rightArc,
        stepPx: w < 420 ? 11.5 : 14.5
      };
      this.lastPlazaSize = Math.round(w) + 'x' + Math.round(h);
    }

    /* Place each of the 4 figures strictly on its own concentric ellipse (k=0 small -> k=3 large)!
       At 0° (3 o'clock) & 180° (9 o'clock), all 4 sit PERFECTLY HORIZONTAL (真横)! */
    getRingPositions(angleDeg) {
      const geom = this.plazaGeom;
      const rad = (angleDeg * Math.PI) / 180;
      const cosA = Math.cos(rad);
      const sinA = Math.sin(rad);
      const coords = [];
      for (let k = 0; k < 4; k++) {
        coords.push({
          x: geom.cx + cosA * geom.rings[k].rx,
          y: geom.cy + sinA * geom.rings[k].ry
        });
      }
      return coords;
    }

    /* Place each of the 4 figures along the curve normal (k=0 lower/inner -> k=3 upper/outer) */
    getCurvePositions(sample, side) {
      const geom = this.plazaGeom;
      // Tangent goes away from TOP toward off-screen edge; choose normal pointing UP (negative Y)
      let nx = -sample.ty;
      let ny = sample.tx;
      if (ny > 0) {
        nx = -nx;
        ny = -ny;
      }
      const coords = [];
      for (let k = 0; k < 4; k++) {
        const offset = (k - 1.5) * (geom.laneSpread / 3);
        coords.push({
          x: sample.x + nx * offset,
          y: sample.y + ny * offset
        });
      }
      void side;
      return coords;
    }

    applySquadCoords(squad, coords, isHead) {
      const figs = squad._figs;
      if (!figs) return;
      for (let k = 0; k < 4; k++) {
        const f = figs[k];
        const pt = coords[k];
        f.style.transform = 'translate3d(' + pt.x.toFixed(1) + 'px, ' + pt.y.toFixed(1) + 'px, 0) translate(-50%, -50%)';
        f.style.zIndex = String(isHead ? 900 + Math.round(pt.y) : Math.max(10, Math.round(pt.y * 2) + k));
        f.style.opacity = '1';
      }
      if (squad._sym) {
        const mid = coords[1];
        squad._sym.style.transform = 'translate3d(' + (mid.x + 6).toFixed(1) + 'px, ' + (mid.y + 4).toFixed(1) + 'px, 0) translate(-50%, -50%)';
        squad._sym.style.zIndex = String(isHead ? 999 : Math.max(20, Math.round(mid.y * 2) + 10));
      }
      if (squad._mysteryMark) {
        const midM = coords[2];
        squad._mysteryMark.style.transform = 'translate3d(' + midM.x.toFixed(1) + 'px, ' + midM.y.toFixed(1) + 'px, 0) translate(-50%, -50%)';
        squad._mysteryMark.style.zIndex = String(Math.max(24, Math.round(midM.y * 2) + 14));
      }
      squad.classList.toggle('is-head', Boolean(isHead));
    }

    /* Render stationary concentric rotary & equal-arc left/right curved feeder queues */
    renderQueue(snapshot) {
      if (!this.ensurePlazaStage()) return;
      const container = this.dom.queueTrack;
      const rect = container.getBoundingClientRect();
      const w = rect.width > 40 ? rect.width : (this.isLandscape ? 380 : Math.min(440, window.innerWidth - 12));
      const h = rect.height > 40 ? rect.height : (this.isLandscape ? 186 : 128);

      if (!this.plazaGeom || (Math.round(w) + 'x' + Math.round(h)) !== this.lastPlazaSize) {
        this.computeAndDrawPlazaGeometry(w, h);
      }
      const geom = this.plazaGeom;

      if (snapshot.remainingGroups === 0) {
        this.resetQueueNodes();
        this.plazaBadgeLeft.hidden = true;
        this.plazaBadgeRight.hidden = true;
        this.plazaGateArrow.hidden = true;
        let done = container.querySelector('.queue-complete');
        if (!done) {
          done = el('div', 'queue-complete');
          done.textContent = '全員乗車完了！';
          container.appendChild(done);
        }
        return;
      }

      const oldDone = container.querySelector('.queue-complete');
      if (oldDone) oldDone.parentNode.removeChild(oldDone);
      this.plazaGateArrow.hidden = false;

      const activeIds = new Set();

      // 1) 8 fixed radial positions on the 4 concentric ellipses
      for (let i = 0; i < SLOT_NAMES.length; i++) {
        const name = SLOT_NAMES[i];
        const item = snapshot.ring[name];
        if (!item) continue;
        activeIds.add(item.id);
        let squad = this.queueNodes.get(item.id);
        if (!squad) {
          squad = buildPassengerSquad(item);
          this.plazaCrowd.appendChild(squad);
          this.queueNodes.set(item.id, squad);
        }
        squad.dataset.slotName = name;
        squad.classList.remove('is-mystery-pax');
        const coords = this.getRingPositions(SLOT_ANGLES[name]);
        this.applySquadCoords(squad, coords, name === 'head');
      }

      // 2) Equal-arc-length wavy SINE-CURVE left & right feeder queues (strictly non-overlapping!)
      const MAX_CURVE_DRAW = 26;
      const hideQueueColors = Boolean(snapshot.mysteryPassengers);
      let leftDrawn = 0;
      let rightDrawn = 0;

      for (let i = 0; i < Math.min(snapshot.leftQueue.length, MAX_CURVE_DRAW); i++) {
        const item = snapshot.leftQueue[i];
        const s = geom.leftArc.sampleAtDist(geom.stepPx * (i + 0.5));
        if (s.x < -30) break;
        leftDrawn += 1;
        activeIds.add(item.id);
        let squad = this.queueNodes.get(item.id);
        if (!squad) {
          squad = buildPassengerSquad(item);
          this.plazaCrowd.appendChild(squad);
          this.queueNodes.set(item.id, squad);
        }
        squad.dataset.slotName = 'L_curve_' + i;
        squad.classList.toggle('is-mystery-pax', hideQueueColors);
        this.applySquadCoords(squad, this.getCurvePositions(s, 'left'), false);
      }

      for (let i = 0; i < Math.min(snapshot.rightQueue.length, MAX_CURVE_DRAW); i++) {
        const item = snapshot.rightQueue[i];
        const s = geom.rightArc.sampleAtDist(geom.stepPx * (i + 0.5));
        if (s.x > w + 30) break;
        rightDrawn += 1;
        activeIds.add(item.id);
        let squad = this.queueNodes.get(item.id);
        if (!squad) {
          squad = buildPassengerSquad(item);
          this.plazaCrowd.appendChild(squad);
          this.queueNodes.set(item.id, squad);
        }
        squad.dataset.slotName = 'R_curve_' + i;
        squad.classList.toggle('is-mystery-pax', hideQueueColors);
        this.applySquadCoords(squad, this.getCurvePositions(s, 'right'), false);
      }

      this.queueNodes.forEach((node, id) => {
        if (!activeIds.has(id)) {
          if (node.parentNode) node.parentNode.removeChild(node);
          this.queueNodes.delete(id);
        }
      });

      const leftHidden = Math.max(0, snapshot.leftQueue.length - leftDrawn);
      const rightHidden = Math.max(0, snapshot.rightQueue.length - rightDrawn);
      this.plazaBadgeLeft.hidden = snapshot.leftQueue.length === 0;
      this.plazaBadgeLeft.textContent = leftHidden > 0 ? '← +' + leftHidden + '組' : '← ' + snapshot.leftQueue.length + '組';
      this.plazaBadgeRight.hidden = snapshot.rightQueue.length === 0;
      this.plazaBadgeRight.textContent = rightHidden > 0 ? '+' + rightHidden + '組 →' : snapshot.rightQueue.length + '組 →';
    }

    /* TRUE concentric circular arc slide!
       k=0 glides ONLY on the smallest inner ellipse, k=3 ONLY on the largest outer ellipse! */
    animateRotaryShift(info) {
      if (!this.plazaGeom) return;
      if (this.shiftAnimRaf) window.cancelAnimationFrame(this.shiftAnimRaf);

      const self = this;
      const geom = this.plazaGeom;
      const dur = info.duration || 245;
      const moves = info.arcMoves || [];
      const side = info.side;
      const incoming = info.incomingGroup;

      // Capture starting coordinates of the incoming curve squad entering side door L6 (225°) / R6 (315°)
      let incSquad = null;
      let incFromCoords = null;
      let incToCoords = null;
      const entryAngle = info.entryAngle != null ? info.entryAngle : (side === 'left' ? 225 : 315);
      if (incoming) {
        incSquad = this.queueNodes.get(incoming.id);
        if (incSquad) {
          incSquad.classList.remove('is-mystery-pax');
          const arc = side === 'left' ? geom.leftArc : geom.rightArc;
          incFromCoords = this.getCurvePositions(arc.sampleAtDist(geom.stepPx * 0.5), side);
          incToCoords = this.getRingPositions(entryAngle);
        }
      }

      // Capture curve squads stepping 1 slot forward along the wavy sine curve
      const curveSteps = [];
      const qList = side === 'left' ? this.lastSnapshot.leftQueue : this.lastSnapshot.rightQueue;
      const arc = side === 'left' ? geom.leftArc : geom.rightArc;
      if (qList) {
        for (let i = 0; i < Math.min(qList.length, 26); i++) {
          const item = qList[i];
          const node = this.queueNodes.get(item.id);
          if (!node) continue;
          const fromS = arc.sampleAtDist(geom.stepPx * (i + 1.5));
          const toS = arc.sampleAtDist(geom.stepPx * (i + 0.5));
          if (side === 'left' && toS.x < -30) break;
          if (side === 'right' && toS.x > geom.w + 30) break;
          curveSteps.push({
            node: node,
            from: this.getCurvePositions(fromS, side),
            to: this.getCurvePositions(toS, side)
          });
        }
      }

      const t0 = performance.now();
      function step(now) {
        const rawT = Math.min(1, (now - t0) / dur);
        const e = easeInOutCubic(rawT);

        // 1) Ring squads glide along exact concentric ellipses (k=0 small, k=3 large!)
        for (let i = 0; i < moves.length; i++) {
          const mv = moves[i];
          const node = self.queueNodes.get(mv.group.id);
          if (!node) continue;
          const ang = lerp(mv.fromAngle, mv.toAngle, e);
          self.applySquadCoords(node, self.getRingPositions(ang), mv.toAngle === 90 && rawT > 0.75);
        }

        // 2) Incoming curve squad smoothly feeds into TOP (270°)
        if (incSquad && incFromCoords && incToCoords) {
          const interp = [];
          for (let k = 0; k < 4; k++) {
            interp.push({
              x: lerp(incFromCoords[k].x, incToCoords[k].x, e),
              y: lerp(incFromCoords[k].y, incToCoords[k].y, e)
            });
          }
          self.applySquadCoords(incSquad, interp, false);
        }

        // 3) Remaining curve queue slides 1 spot closer smoothly
        for (let i = 0; i < curveSteps.length; i++) {
          const cs = curveSteps[i];
          const interp = [];
          for (let k = 0; k < 4; k++) {
            interp.push({
              x: lerp(cs.from[k].x, cs.to[k].x, e),
              y: lerp(cs.from[k].y, cs.to[k].y, e)
            });
          }
          self.applySquadCoords(cs.node, interp, false);
        }

        if (rawT < 1) {
          self.shiftAnimRaf = window.requestAnimationFrame(step);
        } else {
          self.shiftAnimRaf = null;
        }
      }

      this.shiftAnimRaf = window.requestAnimationFrame(step);
    }

    buildBayInner(slot, i, bay, lockInfo, boardedGroups) {
      slot.innerHTML = '';
      const isLocked = Boolean(lockInfo && !lockInfo.unlocked && lockInfo.unlockAtGroups > (boardedGroups || 0));
      slot.className = 'waiting-bay' + (isLocked ? ' is-bay-locked' : (bay ? ' is-occupied status-' + bay.status : ' is-empty'));
      slot.dataset.bayIndex = String(i);
      slot.appendChild(el('span', 'bay-wheelstop'));

      const num = el('span', 'bay-number');
      num.textContent = 'P' + (i + 1);
      slot.appendChild(num);

      if (isLocked) {
        slot.style.removeProperty('--bay-color');
        slot.style.borderColor = '';
        const lockMark = el('div', 'bay-lock-mark');
        const icon = el('span');
        icon.textContent = '🚧';
        const lbl = el('small');
        lbl.textContent = lockInfo.unlockAtGroups === Infinity
          ? '工事中'
          : 'あと' + Math.max(1, lockInfo.unlockAtGroups - (boardedGroups || 0)) + '組';
        lockMark.appendChild(icon);
        lockMark.appendChild(lbl);
        slot.appendChild(lockMark);
        return;
      }

      if (bay) {
        const color = Config.COLORS[bay.color] || Config.COLORS.red;
        slot.style.setProperty('--bay-color', color.fill);
        slot.style.borderColor = color.fill;

        const vehStage = el('div', 'bay-vehicle-stage');
        const vehWrap = el('div', 'bay-vehicle veh-size-' + bay.type);
        vehWrap.appendChild(buildCuboidVehicleSvg(bay, 'vertical', {
          direction: 'up', hideArrow: true, inBay: true, boarded: bay.boarded
        }));

        const sym = el('span', 'color-symbol-badge bay-sym');
        sym.textContent = color.symbol;
        sym.style.backgroundColor = color.fill;
        sym.style.color = color.text;
        vehWrap.appendChild(sym);

        vehStage.appendChild(vehWrap);
        slot.appendChild(vehStage);

        const footer = el('div', 'bay-footer');
        const pipRow = el('div', 'bay-pips');
        const boardedGroups = Math.floor(bay.boarded / Config.GROUP_SIZE);
        for (let p = 0; p < bay.groups; p++) {
          const pip = el('span', 'bay-pip' + (p < boardedGroups ? ' is-filled' : ''));
          if (p < boardedGroups) pip.style.backgroundColor = color.fill;
          pipRow.appendChild(pip);
        }
        footer.appendChild(pipRow);

        const capLabel = el('span', 'bay-cap');
        capLabel.textContent = bay.boarded + '/' + bay.capacity;
        footer.appendChild(capLabel);
        slot.appendChild(footer);
      } else {
        slot.style.removeProperty('--bay-color');
        slot.style.borderColor = '';
        const emptyMark = el('div', 'bay-empty-mark');
        emptyMark.innerHTML = '<span>P' + (i + 1) + '</span><small>BUS</small>';
        slot.appendChild(emptyMark);
      }
    }

    renderBays(snapshot) {
      const container = this.dom.waitingBays;
      if (!container) return;

      const filledCount = snapshot.waitingBays.filter((b) => b !== null).length;
      const unlockedMax = snapshot.unlockedBayCount != null ? snapshot.unlockedBayCount : Config.MAX_WAITING_SLOTS;
      const isDanger = filledCount >= unlockedMax - 1;
      container.classList.toggle('is-danger', isDanger);
      container.classList.toggle('is-full', filledCount >= unlockedMax);

      if (this.dom.bayCounter) {
        this.dom.bayCounter.textContent = filledCount + '/' + unlockedMax;
        this.dom.bayCounter.classList.toggle('is-danger', isDanger);
      }
      if (this.dom.waitingZoneTitle) {
        this.dom.waitingZoneTitle.textContent = '🅿️ 縦型駐車レーン（' + unlockedMax + '枠）';
      }

      if (this.bayElements.length !== Config.MAX_WAITING_SLOTS) {
        container.innerHTML = '';
        this.bayElements = [];
        for (let i = 0; i < Config.MAX_WAITING_SLOTS; i++) {
          const slot = el('div', 'waiting-bay is-empty');
          container.appendChild(slot);
          this.bayElements.push(slot);
        }
      }

      const locks = snapshot.bayLocks || [];
      for (let i = 0; i < Config.MAX_WAITING_SLOTS; i++) {
        const lockInfo = locks.find((lk) => lk.bayIndex === i) || null;
        this.buildBayInner(this.bayElements[i], i, snapshot.waitingBays[i], lockInfo, snapshot.boardedGroups);
      }
    }

    updateSingleBay(bayIndex, bay) {
      const slot = this.bayElements[bayIndex];
      if (!slot) return;
      this.buildBayInner(slot, bayIndex, bay, null, 0);
      slot.classList.remove('is-boarding-pulse');
      void slot.offsetWidth;
      slot.classList.add('is-boarding-pulse');
    }

    renderParkingLot(snapshot) {
      const board = this.dom.parkingBoard;
      if (!board) return;
      board.innerHTML = '';
      this.vehicleElements.clear();

      const rows = snapshot.gridSize.rows;
      const cols = snapshot.gridSize.cols;

      // Apply hazard wall border classes on .parking-frame
      const frame = board.parentNode;
      if (frame && frame.classList) {
        const wallSet = new Set(snapshot.blockedWalls || []);
        frame.classList.toggle('wall-up', wallSet.has('up'));
        frame.classList.toggle('wall-down', wallSet.has('down'));
        frame.classList.toggle('wall-left', wallSet.has('left'));
        frame.classList.toggle('wall-right', wallSet.has('right'));
      }

      const gridBg = el('div', 'lot-grid');
      gridBg.style.gridTemplateColumns = 'repeat(' + cols + ', 1fr)';
      gridBg.style.gridTemplateRows = 'repeat(' + rows + ', 1fr)';
      for (let i = 0; i < rows * cols; i++) {
        gridBg.appendChild(el('div', 'lot-cell'));
      }
      board.appendChild(gridBg);

      // Fixed Pillars
      const pillars = snapshot.pillars || [];
      for (let p = 0; p < pillars.length; p++) {
        const pil = el('div', 'lot-pillar', { 'aria-hidden': 'true' });
        pil.style.left = 'calc(' + pillars[p].c + ' * (var(--cell-size) + var(--grid-gap)))';
        pil.style.top = 'calc(' + pillars[p].r + ' * (var(--cell-size) + var(--grid-gap)))';
        pil.style.width = 'var(--cell-size)';
        pil.style.height = 'var(--cell-size)';
        board.appendChild(pil);
      }

      // Garage Tunnel Portals
      const tunnels = snapshot.tunnels || [];
      for (let t = 0; t < tunnels.length; t++) {
        const tun = tunnels[t];
        const rem = tun.queue ? tun.queue.length : 0;
        const port = el('div', 'lot-tunnel dir-' + tun.direction + (rem === 0 ? ' is-empty' : ''), {
          'data-tunnel-id': tun.id,
          'aria-label': 'トンネル車庫 残り' + rem + '台'
        });
        port.style.left = 'calc(' + tun.col + ' * (var(--cell-size) + var(--grid-gap)))';
        port.style.top = 'calc(' + tun.row + ' * (var(--cell-size) + var(--grid-gap)))';
        port.style.width = 'var(--cell-size)';
        port.style.height = 'var(--cell-size)';

        const cnt = el('span', 'lot-tunnel-count');
        cnt.textContent = String(rem);
        const arr = el('span', 'lot-tunnel-arrow');
        arr.textContent = Config.DIRECTIONS[tun.direction].arrow;
        port.appendChild(cnt);
        port.appendChild(arr);
        board.appendChild(port);
      }

      const layer = el('div', 'lot-vehicles');
      for (let i = 0; i < snapshot.lotVehicles.length; i++) {
        const v = snapshot.lotVehicles[i];
        const dims = Levels.getVehicleDims(v);
        const blocker = Levels.getBlockingVehicle(v, snapshot.lotVehicles, snapshot.gridSize);
        const isFree = !blocker && !v.lockedBy && !(v.iceCount > 0);
        const color = Config.COLORS[v.color] || Config.COLORS.red;
        const typeSpec = Config.VEHICLE_TYPES[v.type];

        const extraCls =
          (v.mystery ? ' is-mystery' : '') +
          (v.iceCount > 0 ? ' is-frozen' : '') +
          (v.lockedBy ? ' is-locked' : '') +
          (v.keyId ? ' has-key' : '') +
          (v.bombFuse != null && v.bombFuse <= 3 ? ' is-bomb-urgent' : '') +
          (v.justSpawned ? ' is-spawning' : '');

        const statusLabel = v.lockedBy
          ? 'ロック中（鍵' + v.lockedBy + '）'
          : (v.iceCount > 0 ? '氷結中（あと' + v.iceCount + '）' : (isFree ? '出庫可能' : '前方に障害車あり'));
        const colorLabel = v.mystery ? '正体不明' : color.label;

        const btn = el('button', 'lot-vehicle' + (isFree ? ' is-free' : ' is-blocked') + extraCls, {
          type: 'button',
          'data-vehicle-id': v.id,
          'data-direction': v.direction,
          'data-color': v.mystery ? 'mystery' : v.color,
          'aria-label': colorLabel + 'の' + typeSpec.label + ' ' + Config.DIRECTIONS[v.direction].arrow + ' ' + statusLabel
        });

        btn.style.left = 'calc(' + v.col + ' * (var(--cell-size) + var(--grid-gap)))';
        btn.style.top = 'calc(' + v.row + ' * (var(--cell-size) + var(--grid-gap)))';
        btn.style.width = 'calc(' + dims.colSpan + ' * var(--cell-size) + ' + (dims.colSpan - 1) + ' * var(--grid-gap))';
        btn.style.height = 'calc(' + dims.rowSpan + ' * var(--cell-size) + ' + (dims.rowSpan - 1) + ' * var(--grid-gap))';
        btn.style.setProperty('--veh-color', color.fill);
        btn.style.setProperty('--veh-dark', color.dark);

        if (v.id === this.hintVehicleId) btn.classList.add('is-hint');

        btn.appendChild(buildCuboidVehicleSvg(v, dims.isHorizontal ? 'horizontal' : 'vertical', {
          direction: v.direction,
          mystery: Boolean(v.mystery)
        }));

        if (!v.mystery) {
          const badge = el('span', 'color-symbol-badge veh-sym');
          badge.textContent = color.symbol;
          badge.style.backgroundColor = color.fill;
          badge.style.color = color.text;
          badge.style.borderColor = '#ffffff';
          btn.appendChild(badge);
        }

        // Gimmick overlay badge (only the single highest-priority active gimmick shows cleanly)
        if (v.bombFuse != null && v.bombFuse > 0) {
          const gb = el('span', 'veh-gimmick-badge is-bomb');
          gb.textContent = '💣' + v.bombFuse;
          btn.appendChild(gb);
        } else if (v.lockedBy) {
          const ks = (Config.KEY_STYLES && Config.KEY_STYLES[(v.lockedBy - 1) % Config.KEY_STYLES.length]) || { fill: '#facc15', text: '#1e293b' };
          const gb = el('span', 'veh-gimmick-badge is-lock');
          gb.textContent = '🔒' + v.lockedBy;
          gb.style.backgroundColor = ks.fill;
          gb.style.color = ks.text;
          btn.appendChild(gb);
        } else if (v.keyId) {
          const ks = (Config.KEY_STYLES && Config.KEY_STYLES[(v.keyId - 1) % Config.KEY_STYLES.length]) || { fill: '#facc15', text: '#1e293b' };
          const gb = el('span', 'veh-gimmick-badge is-key');
          gb.textContent = '🔑' + v.keyId;
          gb.style.backgroundColor = ks.fill;
          gb.style.color = ks.text;
          btn.appendChild(gb);
        } else if (v.iceCount > 0) {
          const gb = el('span', 'veh-gimmick-badge is-ice');
          gb.textContent = '❄' + v.iceCount;
          btn.appendChild(gb);
        } else if (v.mystery) {
          const gb = el('span', 'veh-gimmick-badge is-mystery-q');
          gb.textContent = '?';
          btn.appendChild(gb);
        }

        const capBadge = el('span', 'veh-cap-badge');
        capBadge.textContent = String(v.capacity);
        btn.appendChild(capBadge);

        btn.addEventListener('pointerdown', (e) => {
          e.preventDefault();
          e.stopPropagation();
          if (typeof this.handlers.onVehicleTap === 'function') {
            this.handlers.onVehicleTap(v.id);
          }
        });

        layer.appendChild(btn);
        this.vehicleElements.set(v.id, btn);
      }
      board.appendChild(layer);
    }

    flashVehicles(ids, className, durationMs) {
      if (!ids || ids.length === 0) return;
      for (let i = 0; i < ids.length; i++) {
        const node = this.vehicleElements.get(ids[i]);
        if (!node) continue;
        node.classList.remove(className);
        void node.offsetWidth;
        node.classList.add(className);
        window.setTimeout(() => node.classList.remove(className), durationMs || 400);
      }
    }

    animateReveal(ids) { this.flashVehicles(ids, 'is-revealed', 380); }
    animateIceBreak(ids) { this.flashVehicles(ids, 'is-ice-broken', 380); }
    animateKeyUnlock(ids) { this.flashVehicles(ids, 'is-key-unlocked', 440); }
    animateBombExplode(vehicleId) { this.flashVehicles([vehicleId], 'is-exploded', 420); }

    animateBlocked(vehicleId, blockerId) {
      const node = this.vehicleElements.get(vehicleId);
      if (node) {
        const dir = node.dataset.direction || 'up';
        const dx = dir === 'left' ? -7 : (dir === 'right' ? 7 : 0);
        const dy = dir === 'up' ? -7 : (dir === 'down' ? 7 : 0);
        node.style.setProperty('--bump-x', dx + 'px');
        node.style.setProperty('--bump-y', dy + 'px');
        node.classList.remove('is-bumping');
        void node.offsetWidth;
        node.classList.add('is-bumping');
        window.setTimeout(() => node.classList.remove('is-bumping'), 260);
      }
      const blockerNode = blockerId ? this.vehicleElements.get(blockerId) : null;
      if (blockerNode) {
        blockerNode.classList.remove('is-blocker-flash');
        void blockerNode.offsetWidth;
        blockerNode.classList.add('is-blocker-flash');
        window.setTimeout(() => blockerNode.classList.remove('is-blocker-flash'), 360);
      }
    }

    animateDispatchToBay(vehicle, bayIndex) {
      const fxLayer = this.dom.fxLayer;
      const startNode = this.vehicleElements.get(vehicle.id);
      const bayEl = this.bayElements[bayIndex];
      if (!fxLayer || !startNode || !bayEl) return;

      const startRect = startNode.getBoundingClientRect();
      const boardRect = this.dom.parkingBoard.getBoundingClientRect();
      const bayRect = bayEl.getBoundingClientRect();

      const startCX = startRect.left + startRect.width / 2;
      const startCY = startRect.top + startRect.height / 2;
      const endCX = bayRect.left + bayRect.width / 2;
      const endCY = bayRect.top + bayRect.height * 0.44;

      const bayHFactor = vehicle.type === 'bus' ? 0.72 : (vehicle.type === 'wagon' ? 0.56 : 0.42);
      const endH = Math.max(32, bayRect.height * bayHFactor);
      const endW = Math.max(18, Math.min(bayRect.width * 0.72, endH / (vehicle.type === 'bus' ? 2.8 : (vehicle.type === 'wagon' ? 2.1 : 1.6))));

      const margin = 20;
      const pts = [{ x: startCX, y: startCY }];
      let exitPt = { x: startCX, y: startCY };
      if (vehicle.direction === 'up') exitPt = { x: startCX, y: boardRect.top - margin };
      else if (vehicle.direction === 'down') exitPt = { x: startCX, y: boardRect.bottom + margin };
      else if (vehicle.direction === 'left') exitPt = { x: boardRect.left - margin, y: startCY };
      else exitPt = { x: boardRect.right + margin, y: startCY };
      pts.push(exitPt);

      const approachY = bayRect.bottom + 12;
      if (vehicle.direction === 'down') {
        const sideX = startCX < boardRect.left + boardRect.width / 2 ? boardRect.left - 18 : boardRect.right + 18;
        pts.push({ x: sideX, y: exitPt.y });
        pts.push({ x: sideX, y: approachY });
      } else if (vehicle.direction === 'left' || vehicle.direction === 'right') {
        pts.push({ x: exitPt.x, y: approachY });
      }
      pts.push({ x: endCX, y: approachY });
      pts.push({ x: endCX, y: endCY });

      const car = el('div', 'fx-car');
      car.appendChild(buildCuboidVehicleSvg(vehicle, 'vertical', { direction: 'up', hideArrow: true }));
      const startW = vehicle.direction === 'left' || vehicle.direction === 'right' ? startRect.height : startRect.width;
      const startH = vehicle.direction === 'left' || vehicle.direction === 'right' ? startRect.width : startRect.height;

      car.style.width = Math.round(startW) + 'px';
      car.style.height = Math.round(startH) + 'px';
      fxLayer.appendChild(car);

      const duration = 405;
      const t0 = performance.now();
      function frame(now) {
        const rawT = Math.min(1, (now - t0) / duration);
        const eased = easeInOutCubic(rawT);
        const sample = samplePolyline(pts, eased);
        const angleDeg = (Math.atan2(sample.dy, sample.dx) * 180) / Math.PI + 90;
        const parkBlend = rawT > 0.72 ? easeOutCubic((rawT - 0.72) / 0.28) : 0;
        const normAngle = ((angleDeg + 540) % 360) - 180;
        const finalAngle = lerp(normAngle, 0, parkBlend);
        const curW = lerp(startW, endW, eased);
        const curH = lerp(startH, endH, eased);
        const bounce = rawT > 0.88 ? Math.sin(((rawT - 0.88) / 0.12) * Math.PI) * 0.08 : 0;

        car.style.width = curW.toFixed(1) + 'px';
        car.style.height = curH.toFixed(1) + 'px';
        car.style.transform =
          'translate3d(' + Math.round(sample.x) + 'px, ' + Math.round(sample.y) + 'px, 0) ' +
          'translate(-50%, -50%) rotate(' + finalAngle.toFixed(1) + 'deg) scale(' + (1 + bounce).toFixed(3) + ')';

        if (rawT < 1) window.requestAnimationFrame(frame);
        else if (car.parentNode) car.parentNode.removeChild(car);
      }
      window.requestAnimationFrame(frame);
    }

    /* 1-by-1 boarding from outermost k=3 (closest to bus!) -> innermost k=0! */
    animateBoardingOneByOne(group, bayIndex) {
      const fxLayer = this.dom.fxLayer;
      const bayEl = this.bayElements[bayIndex];
      if (!fxLayer || !bayEl) return;

      const squadNode = this.queueNodes.get(group.id);
      const figs = squadNode && squadNode._figs ? squadNode._figs : [];
      const bayRect = bayEl.getBoundingClientRect();
      const color = Config.COLORS[group.color] || Config.COLORS.red;
      const endX = bayRect.left + bayRect.width / 2;
      const endY = bayRect.top + bayRect.height * 0.42;

      const order = [3, 2, 1, 0]; // outer to inner!
      for (let i = 0; i < order.length; i++) {
        const k = order[i];
        const delay = i * 60;
        const fig = figs[k];
        const fRect = fig ? fig.getBoundingClientRect() : null;
        const startX = fRect ? (fRect.left + fRect.width / 2) : endX;
        const startY = fRect ? (fRect.top + fRect.height / 2) : (bayRect.top - 20);

        window.setTimeout(() => {
          if (fig) fig.style.opacity = '0.08';

          const runner = el('div', 'fx-pax-runner');
          runner.appendChild(buildPassengerFigure(color, 'is-fx-big'));
          fxLayer.appendChild(runner);

          const dur = 150;
          const rt0 = performance.now();
          const arcLift = Math.max(18, Math.abs(endX - startX) * 0.22);

          function step(now) {
            const t = Math.min(1, (now - rt0) / dur);
            const e = easeOutCubic(t);
            const x = lerp(startX, endX, e);
            const y = lerp(startY, endY, e) - Math.sin(t * Math.PI) * arcLift;
            const sc = lerp(1.02, 0.7, t);
            runner.style.transform =
              'translate3d(' + Math.round(x) + 'px, ' + Math.round(y) + 'px, 0) translate(-50%, -50%) scale(' + sc.toFixed(2) + ')';
            if (t < 1) window.requestAnimationFrame(step);
            else if (runner.parentNode) runner.parentNode.removeChild(runner);
          }
          window.requestAnimationFrame(step);
        }, delay);
      }

      // Clean up the emptied HEAD squad node right before the step shift begins
      window.setTimeout(() => {
        if (squadNode && squadNode.parentNode) squadNode.parentNode.removeChild(squadNode);
        this.queueNodes.delete(group.id);
      }, 345);
    }

    animateDepartBay(bayIndex, bay) {
      const fxLayer = this.dom.fxLayer;
      const bayEl = this.bayElements[bayIndex];
      if (!fxLayer || !bayEl) return;

      const vehWrap = bayEl.querySelector('.bay-vehicle');
      const rect = vehWrap ? vehWrap.getBoundingClientRect() : bayEl.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const color = Config.COLORS[bay.color] || Config.COLORS.yellow;

      const car = el('div', 'fx-car is-departing');
      car.style.width = Math.round(rect.width) + 'px';
      car.style.height = Math.round(rect.height) + 'px';
      car.appendChild(buildCuboidVehicleSvg(bay, 'vertical', {
        direction: 'up', hideArrow: true, inBay: true, boarded: bay.capacity
      }));
      fxLayer.appendChild(car);

      const dur = 300;
      const t0 = performance.now();
      function departFrame(now) {
        const t = Math.min(1, (now - t0) / dur);
        const y = cy - (t * t) * (cy + rect.height + 90);
        car.style.transform =
          'translate3d(' + Math.round(cx) + 'px, ' + Math.round(y) + 'px, 0) translate(-50%, -50%) scale(' + lerp(1, 0.86, t).toFixed(3) + ')';
        car.style.opacity = String(Math.max(0, 1 - t * 0.45));
        if (t < 1) window.requestAnimationFrame(departFrame);
        else if (car.parentNode) car.parentNode.removeChild(car);
      }
      window.requestAnimationFrame(departFrame);

      for (let i = 0; i < 8; i++) {
        const p = el('div', 'fx-spark');
        p.style.left = cx + 'px';
        p.style.top = cy + 'px';
        p.style.backgroundColor = i % 2 === 0 ? color.fill : '#fef08a';
        fxLayer.appendChild(p);
        const angle = (Math.PI * 2 * i) / 8;
        const dist = 28 + (i % 2) * 14;
        window.requestAnimationFrame(() => {
          p.style.transition = 'transform 280ms ease-out, opacity 280ms ease-out';
          p.style.transform = 'translate(' + Math.round(Math.cos(angle) * dist) + 'px, ' + Math.round(Math.sin(angle) * dist) + 'px) scale(0.2)';
          p.style.opacity = '0';
        });
        window.setTimeout(() => { if (p.parentNode) p.parentNode.removeChild(p); }, 320);
      }
    }

    showToast(message, kind) {
      const toast = this.dom.toast;
      if (!toast) return;
      toast.textContent = message;
      toast.className = 'toast is-visible' + (kind ? ' is-' + kind : '');
      if (this._toastTimer) window.clearTimeout(this._toastTimer);
      this._toastTimer = window.setTimeout(() => toast.classList.remove('is-visible'), 1900);
    }
  }

  window.TrafficJam.Renderer = GameRenderer;
})();
