// entities.js - Helper factories & bullet-hell math utilities
(function () {
  "use strict";

  const CFG = window.EXD_CONFIG;

  function createPlayer() {
    return {
      x: CFG.GAME_W / 2,
      y: CFG.GAME_H * 0.80,
      lives: CFG.PLAYER_INIT_LIVES,
      barrier: false,
      invincible: 0,
      bombs: 2,
      charge: 0,
      chargeFullAnnounced: false,
      wideLv: 1,
      laserLv: 0,
      missileLv: 0,
      options: 0, // max 2
      speedLv: 0, // max 3
      fireCooldown: 0,
      missileCooldown: 0,
      beamTimer: 0,
      bombTimer: 0,
      focus: false,
      tilt: 0,
      exiting: false,
      noMissThisStage: true,
      getOptionPositions() {
        const list = [];
        if (this.options >= 1) {
          const ox = this.focus ? 20 : 40;
          const oy = this.focus ? -12 : 6;
          list.push({ x: this.x - ox, y: this.y + oy });
        }
        if (this.options >= 2) {
          const ox = this.focus ? 20 : 40;
          const oy = this.focus ? -12 : 6;
          list.push({ x: this.x + ox, y: this.y + oy });
        }
        return list;
      }
    };
  }

  function spawnEnemyBullet(game, x, y, vx, vy, color = "#ff3b7c", r = 5, shape = "orb", extra = {}) {
    if (game.enemyBullets.length > 640) return; // safety cap for mobile FPS
    game.enemyBullets.push({
      x, y, vx, vy, color, r, shape,
      age: 0,
      angle: Math.atan2(vy, vx),
      ax: extra.ax || 0,
      ay: extra.ay || 0,
      spin: extra.spin || 0,
      turnRate: extra.turnRate || 0
    });
  }

  function fireAimed(game, x, y, speed, spreadCount = 1, spreadRad = 0.22, color = "#ff4e88", r = 5, shape = "orb") {
    const base = Math.atan2(game.player.y - y, game.player.x - x);
    for (let i = 0; i < spreadCount; i++) {
      const offset = spreadCount === 1 ? 0 : (i - (spreadCount - 1) / 2) * spreadRad;
      const a = base + offset;
      spawnEnemyBullet(game, x, y, Math.cos(a) * speed, Math.sin(a) * speed, color, r, shape);
    }
  }

  function fireRing(game, x, y, count, speed, offsetAngle = 0, color = "#3be8ff", r = 5, shape = "orb", extra = {}) {
    for (let i = 0; i < count; i++) {
      const a = offsetAngle + (Math.PI * 2 * i) / count;
      spawnEnemyBullet(game, x, y, Math.cos(a) * speed, Math.sin(a) * speed, color, r, shape, extra);
    }
  }

  function fireFan(game, x, y, centerAngle, count, totalArc, speed, color = "#ffbe3b", r = 5, shape = "diamond") {
    for (let i = 0; i < count; i++) {
      const t = count === 1 ? 0.5 : i / (count - 1);
      const a = centerAngle - totalArc / 2 + totalArc * t;
      spawnEnemyBullet(game, x, y, Math.cos(a) * speed, Math.sin(a) * speed, color, r, shape);
    }
  }

  function pickRandomItemType(preferPower = false) {
    const keys = preferPower
      ? ["WIDE", "LASER", "MISSILE", "OPTION", "BARRIER", "SPEED", "BOMB"]
      : ["WIDE", "LASER", "MISSILE", "SPEED", "OPTION", "BARRIER", "BOMB"];
    const weights = preferPower
      ? [22, 22, 16, 16, 10, 8, 6]
      : [24, 20, 16, 14, 10, 8, 8];
    let sum = weights.reduce((a, b) => a + b, 0);
    let r = Math.random() * sum;
    for (let i = 0; i < keys.length; i++) {
      r -= weights[i];
      if (r <= 0) return CFG.ITEM_TYPES[keys[i]];
    }
    return CFG.ITEM_TYPES.WIDE;
  }

  function spawnItem(game, x, y, itemSpec) {
    const spec = itemSpec || pickRandomItemType();
    game.items.push({
      x: Math.max(24, Math.min(CFG.GAME_W - 24, x)),
      y: Math.max(20, y),
      vx: (Math.random() - 0.5) * 45,
      vy: -95,
      spec,
      age: 0
    });
  }

  function spawnExplosion(game, x, y, count = 14, color = "#ffae3b", size = 3.5) {
    const budget = Math.max(0, 260 - game.particles.length);
    const n = Math.min(count, budget);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 30 + Math.random() * 190;
      game.particles.push({
        x, y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        life: 0.25 + Math.random() * 0.45,
        maxLife: 0.7,
        r: size * (0.5 + Math.random() * 1.1),
        color: i % 3 === 0 ? "#ffffff" : color
      });
    }
    if (game.rings.length < 40) {
      game.rings.push({
        x, y,
        r: 4,
        maxR: 18 + count * 2.1,
        life: 0.35,
        maxLife: 0.35,
        color
      });
    }
  }

  function spawnPopup(game, x, y, text, color = "#fff4a3") {
    game.popups.push({
      x, y,
      text,
      color,
      life: 0.85,
      maxLife: 0.85
    });
  }

  window.EXD_Entities = {
    createPlayer,
    spawnEnemyBullet,
    fireAimed,
    fireRing,
    fireFan,
    pickRandomItemType,
    spawnItem,
    spawnExplosion,
    spawnPopup
  };
})();
