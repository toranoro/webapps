/* New Year Game Pack - Game #8: お正月すごろく (Sugoroku Board Game)
 * Features:
 *   - Pure CSS 3D tumbling 6-faced die (transform-style: preserve-3d, zero libs!)
 *   - 24-tile & 30-tile serpentine New Year event boards
 *   - Rich events: お年玉 / もう1回 / +2〜+4ダッシュ / -2〜-3戻る / 1回休み / 場所チェンジ / おみくじ
 *   - 2〜4 players (1P vs AI or local pass-and-play) + optional exact-finish rule
 */
'use strict';

window.NYGP = window.NYGP || {};
NYGP.Games = NYGP.Games || {};

NYGP.Games.sugoroku = (function () {
  const PLAYER_META = [
    { badge: '松', color: '#dc2626', bg: '#fee2e2' },
    { badge: '竹', color: '#2563eb', bg: '#dbeafe' },
    { badge: '梅', color: '#16a34a', bg: '#dcfce7' },
    { badge: '鶴', color: '#d97706', bg: '#fef3c7' }
  ];

  // Exact CSS 3D rotations showing each die face directly toward the camera
  const FACE_ROTATIONS = {
    1: { x: 0, y: 0 },
    2: { x: -90, y: 0 },
    3: { x: 0, y: -90 },
    4: { x: 0, y: 90 },
    5: { x: 90, y: 0 },
    6: { x: 0, y: 180 }
  };

  // Board event templates (0 = start, last = goal)
  function buildBoard(size) {
    const events24 = {
      0: { kind: 'start', icon: '🎍', label: 'スタート', desc: '元旦の出発！' },
      2: { kind: 'coin', icon: '🧧', label: 'お年玉', desc: 'お年玉 +20🪙', coins: 20 },
      4: { kind: 'move', icon: '🪁', label: '+2進む', desc: '追い風に乗った！2マス進む！', delta: 2 },
      6: { kind: 'roll', icon: '🎲', label: 'もう1回', desc: 'ラッキー！もう1回サイコロ！' },
      7: { kind: 'skip', icon: '💤', label: '1回休み', desc: 'こたつでうたた寝…1回休み' },
      9: { kind: 'back', icon: '🍶', label: '2戻る', desc: 'お屠蘇を飲みすぎた…2マス戻る', delta: -2 },
      11: { kind: 'coin', icon: '🎍', label: '初詣', desc: 'お参り完了！+25🪙', coins: 25 },
      12: { kind: 'omikuji', icon: '🎴', label: 'おみくじ', desc: '運試し！吉なら+2、中吉なら+30🪙' },
      14: { kind: 'move', icon: '🚀', label: '+3進む', desc: '初日の出ダッシュ！3マス進む！', delta: 3 },
      15: { kind: 'back', icon: '❄️', label: '3戻る', desc: '雪道でつるっ！3マス戻る…', delta: -3 },
      17: { kind: 'swap', icon: '🔄', label: '大逆転', desc: '1位（自分が1位なら最下位）と入替！' },
      18: { kind: 'skip', icon: '🍡', label: '1回休み', desc: 'お餅を食べすぎて眠い…1回休み' },
      20: { kind: 'coin', icon: '💰', label: '大お年玉', desc: '大当たり！+40🪙', coins: 40 },
      21: { kind: 'roll', icon: '🎲', label: 'もう1回', desc: '勢いに乗って、もう1回！' },
      22: { kind: 'back', icon: '👹', label: '3戻る', desc: '鬼の落とし穴！3マス戻る！', delta: -3 },
      23: { kind: 'goal', icon: '🏁', label: 'ゴール', desc: '初夢成就！おめでとう！！' }
    };

    const events30 = {
      0: { kind: 'start', icon: '🎍', label: 'スタート', desc: '元旦の出発！' },
      2: { kind: 'coin', icon: '🧧', label: 'お年玉', desc: 'お年玉 +20🪙', coins: 20 },
      4: { kind: 'move', icon: '🪁', label: '+2進む', desc: '追い風に乗った！2マス進む！', delta: 2 },
      6: { kind: 'roll', icon: '🎲', label: 'もう1回', desc: 'ラッキー！もう1回サイコロ！' },
      8: { kind: 'skip', icon: '💤', label: '1回休み', desc: 'こたつでうたた寝…1回休み' },
      10: { kind: 'back', icon: '❄️', label: '3戻る', desc: '雪道でつるっ！3マス戻る！', delta: -3 },
      12: { kind: 'coin', icon: '🎍', label: '初詣', desc: '初詣でお守りゲット +25🪙', coins: 25 },
      13: { kind: 'omikuji', icon: '🎴', label: 'おみくじ', desc: 'お正月おみくじイベント！' },
      15: { kind: 'move', icon: '🐉', label: '+4進む', desc: '龍の昇天！一気に4マス進む！', delta: 4 },
      17: { kind: 'back', icon: '🍶', label: '2戻る', desc: '飲みすぎた…2マス戻る', delta: -2 },
      18: { kind: 'swap', icon: '🔄', label: '大逆転', desc: '1位（自分が1位なら最下位）と入替！' },
      20: { kind: 'skip', icon: '🍡', label: '1回休み', desc: 'お餅の食べすぎ…1回休み' },
      22: { kind: 'coin', icon: '💰', label: '大お年玉', desc: '超ラッキー！+45🪙', coins: 45 },
      23: { kind: 'roll', icon: '🎲', label: 'もう1回', desc: 'もう1回サイコロを振ろう！' },
      25: { kind: 'move', icon: '🚀', label: '+3進む', desc: '初日の出ダッシュ！3マス進む！', delta: 3 },
      26: { kind: 'back', icon: '👹', label: '3戻る', desc: '鬼の落とし穴！3マス戻る！', delta: -3 },
      27: { kind: 'omikuji', icon: '🎴', label: 'おみくじ', desc: 'ゴール前の運試し！' },
      28: { kind: 'coin', icon: '⛩️', label: '厄落とし', desc: '清めて +30🪙！', coins: 30 },
      29: { kind: 'goal', icon: '🏁', label: 'ゴール', desc: '大開運ゴール！おめでとう！！' }
    };

    const map = size === 30 ? events30 : events24;
    const board = [];
    for (let i = 0; i < size; i++) {
      board.push(map[i] || { kind: 'normal', icon: '', label: '', desc: '穏やかなお正月' });
    }
    return board;
  }

  function renderPips(n) {
    // 3x3 grid pip positions for crisp traditional dice faces
    const masks = {
      1: [4],
      2: [0, 8],
      3: [0, 4, 8],
      4: [0, 2, 6, 8],
      5: [0, 2, 4, 6, 8],
      6: [0, 2, 3, 5, 6, 8]
    };
    const active = masks[n] || [];
    let html = '';
    for (let i = 0; i < 9; i++) {
      const isPip = active.includes(i);
      const cls = isPip ? (n === 1 ? 'pip pip-red' : 'pip') : 'pip-empty';
      html += `<span class="${cls}"></span>`;
    }
    return html;
  }

  let containerEl = null;
  let callbacksRef = null;
  let timers = new Set();

  // Setup choices
  let boardSize = 24; // 24 | 30
  let playerCount = 3; // 2 | 3 | 4
  let playMode = 'ai'; // 'ai' | 'pass'
  let exactGoal = false;

  // Match state
  let board = [];
  let players = [];
  let turnIdx = 0;
  let phase = 'setup'; // setup | rolling | moving | event | result
  let diceValue = 1;
  let diceRotX = 0;
  let diceRotY = 0;
  let rollLogs = [];
  let statusMsg = '';
  let bonusTurn = false;
  let ui = {};

  function addTimer(fn, ms) {
    const id = setTimeout(() => {
      timers.delete(id);
      fn();
    }, ms);
    timers.add(id);
    return id;
  }

  function clearAllTimers() {
    timers.forEach((id) => clearTimeout(id));
    timers.clear();
  }

  function renderSetup() {
    clearAllTimers();
    phase = 'setup';
    const state = NYGP.Store.getState();
    const wins = state.highScores.sugoroku || 0;

    containerEl.innerHTML = `
      <div class="sugo-view sugo-setup-view" data-scroll-area="true">
        <div class="mochi-ready-card sugo-card">
          <p class="hero-kicker">ボード・ターン制</p>
          <h1 class="mochi-title">お正月すごろく！</h1>
          <p class="mochi-lead">
            <strong>クルクル回る3Dサイコロ</strong>を振って、お年玉・もう1回・大逆転・落とし穴など<br>
            イベント満載のお正月マップを駆け抜けろ！
          </p>
          <div class="mochi-best-chip">🏆 優勝回数：<strong>${wins}</strong> 回</div>

          <div class="hyaku-opts">
            <div class="skin-toggle-bar">
              <span>マップ：</span>
              <button type="button" class="link-btn ${boardSize === 24 ? 'is-selected' : ''}" data-size="24">標準 24マス</button>
              <button type="button" class="link-btn ${boardSize === 30 ? 'is-selected' : ''}" data-size="30">大開運 30マス</button>
            </div>
            <div class="skin-toggle-bar">
              <span>人数：</span>
              <button type="button" class="link-btn ${playerCount === 2 ? 'is-selected' : ''}" data-pcount="2">2人</button>
              <button type="button" class="link-btn ${playerCount === 3 ? 'is-selected' : ''}" data-pcount="3">3人</button>
              <button type="button" class="link-btn ${playerCount === 4 ? 'is-selected' : ''}" data-pcount="4">4人</button>
            </div>
            <div class="skin-toggle-bar">
              <span>形式：</span>
              <button type="button" class="link-btn ${playMode === 'ai' ? 'is-selected' : ''}" data-pmode="ai">1人 vs AI</button>
              <button type="button" class="link-btn ${playMode === 'pass' ? 'is-selected' : ''}" data-pmode="pass">みんなで回し遊び</button>
            </div>
            <div class="hyaku-checks">
              <label><input type="checkbox" id="sugo-exact-cb" ${exactGoal ? 'checked' : ''} /> 🎯 ぴったりゴール（超えた分は跳ね返る）</label>
            </div>
          </div>

          <button type="button" class="btn btn-primary mochi-start-btn" id="sugo-start-btn">
            🎲 すごろくスタート！
          </button>
        </div>
      </div>
    `;

    containerEl.querySelectorAll('[data-size]').forEach((b) => {
      b.addEventListener('click', () => { NYGP.Audio.unlock(); NYGP.Audio.tap(); boardSize = Number(b.dataset.size); renderSetup(); });
    });
    containerEl.querySelectorAll('[data-pcount]').forEach((b) => {
      b.addEventListener('click', () => { NYGP.Audio.unlock(); NYGP.Audio.tap(); playerCount = Number(b.dataset.pcount); renderSetup(); });
    });
    containerEl.querySelectorAll('[data-pmode]').forEach((b) => {
      b.addEventListener('click', () => { NYGP.Audio.unlock(); NYGP.Audio.tap(); playMode = b.dataset.pmode; renderSetup(); });
    });
    const exCb = containerEl.querySelector('#sugo-exact-cb');
    if (exCb) exCb.addEventListener('change', () => { exactGoal = exCb.checked; });

    containerEl.querySelector('#sugo-start-btn').addEventListener('click', () => {
      NYGP.Audio.unlock(); NYGP.Audio.tap();
      startGame();
    });
  }

  function startGame() {
    clearAllTimers();
    board = buildBoard(boardSize);
    players = [];
    for (let i = 0; i < playerCount; i++) {
      const m = PLAYER_META[i];
      const isHuman = playMode === 'pass' || i === 0;
      players.push({
        id: i,
        name: playMode === 'pass' ? `${i + 1}P（${m.badge}）` : (i === 0 ? 'あなた' : `AI ${i}`),
        badge: m.badge,
        color: m.color,
        bg: m.bg,
        isHuman,
        pos: 0,
        skipTurns: 0,
        earnedCoins: 0
      });
    }
    turnIdx = 0;
    phase = 'idle';
    diceValue = 1;
    diceRotX = 0;
    diceRotY = 0;
    rollLogs = [];
    bonusTurn = false;
    statusMsg = `${players[0].name}の番です！サイコロを振ろう！`;

    NYGP.Audio.playBgm('sugoroku');
    renderGame();
  }

  function renderBoardHtml() {
    const cols = 6;
    const rows = Math.ceil(board.length / cols);
    let html = '';

    for (let r = 0; r < rows; r++) {
      const startIdx = r * cols;
      const slice = board.slice(startIdx, startIdx + cols).map((tile, offset) => ({
        idx: startIdx + offset,
        tile
      }));
      // Serpentine order: reverse odd rows so the track snakes continuously!
      const ordered = r % 2 === 1 ? slice.reverse() : slice;

      html += `<div class="sugo-row">`;
      ordered.forEach(({ idx, tile }) => {
        const occupants = players.filter((p) => p.pos === idx);
        const pawnsHtml = occupants.map((p) => `
          <span class="sugo-pawn" style="background:${p.color}" title="${p.name}">${p.badge}</span>
        `).join('');

        html += `
          <div class="sugo-tile kind-${tile.kind}" data-idx="${idx}" title="${tile.desc}">
            <span class="tile-num">${idx === 0 ? 'S' : (idx === board.length - 1 ? 'G' : idx)}</span>
            <span class="tile-icon" aria-hidden="true">${tile.icon}</span>
            <span class="tile-label">${tile.label}</span>
            <div class="tile-pawns">${pawnsHtml}</div>
          </div>
        `;
      });
      html += `</div>`;
    }
    return html;
  }

  function renderGame() {
    const cur = players[turnIdx];
    const canRoll = phase === 'idle' && cur.isHuman;

    const playersHtml = players.map((p, idx) => `
      <div class="sugo-player-card ${idx === turnIdx ? 'is-turn' : ''}" style="--pcol:${p.color}; --pbg:${p.bg}">
        <span class="sp-badge" style="background:${p.color}">${p.badge}</span>
        <div class="sp-info">
          <div class="sp-name">${p.name} ${p.skipTurns > 0 ? '<em class="skip-tag">休</em>' : ''}</div>
          <div class="sp-pos">${p.pos === board.length - 1 ? 'ゴール！' : `${p.pos} / ${board.length - 1} マス`}</div>
        </div>
      </div>
    `).join('');

    const logsHtml = rollLogs.slice(0, 4).map((l) => `<li>${l}</li>`).join('');

    containerEl.innerHTML = `
      <div class="sugo-view sugo-play-view" data-scroll-area="true">
        <div class="sugo-players-bar">${playersHtml}</div>

        <div class="sugo-main-layout">
          <!-- Serpentine Event Board -->
          <div class="sugo-board" id="sugo-board">${renderBoardHtml()}</div>

          <!-- 3D Tumbling Die & Controls -->
          <div class="sugo-side-panel">
            <div class="sugo-status-box" id="sugo-status-box">${statusMsg}</div>

            <div class="dice-scene" id="sugo-dice-scene" aria-label="3Dサイコロ">
              <div class="dice-cube" id="sugo-dice-cube" style="transform: rotateX(${diceRotX}deg) rotateY(${diceRotY}deg);">
                <div class="dice-face face-1">${renderPips(1)}</div>
                <div class="dice-face face-2">${renderPips(2)}</div>
                <div class="dice-face face-3">${renderPips(3)}</div>
                <div class="dice-face face-4">${renderPips(4)}</div>
                <div class="dice-face face-5">${renderPips(5)}</div>
                <div class="dice-face face-6">${renderPips(6)}</div>
              </div>
            </div>

            <button type="button" class="btn btn-primary sugo-roll-btn" id="sugo-roll-btn" ${canRoll ? '' : 'disabled'}>
              ${cur.isHuman ? `🎲 ${cur.name}：サイコロを振る！` : `🤖 ${cur.name} が考えています…`}
            </button>

            <div class="sugo-log-box">
              <div class="sugo-log-title">実況ログ</div>
              <ul>${logsHtml || '<li>さあ、スタート！</li>'}</ul>
            </div>

            <button type="button" class="link-btn" id="sugo-quit-btn">⚙ 設定へ戻る</button>
          </div>
        </div>
      </div>
    `;

    ui.cube = containerEl.querySelector('#sugo-dice-cube');
    ui.status = containerEl.querySelector('#sugo-status-box');

    const rollBtn = containerEl.querySelector('#sugo-roll-btn');
    const diceScene = containerEl.querySelector('#sugo-dice-scene');
    if (rollBtn) rollBtn.addEventListener('click', () => { if (phase === 'idle' && cur.isHuman) rollDice(); });
    if (diceScene) diceScene.addEventListener('click', () => { if (phase === 'idle' && cur.isHuman) rollDice(); });
    containerEl.querySelector('#sugo-quit-btn').addEventListener('click', () => {
      clearAllTimers();
      renderSetup();
    });
  }

  function pushLog(msg) {
    rollLogs.unshift(msg);
    if (rollLogs.length > 8) rollLogs.length = 8;
  }

  function rollDice() {
    if (phase !== 'idle') return;
    NYGP.Audio.unlock();
    const cur = players[turnIdx];
    phase = 'rolling';
    bonusTurn = false;

    const val = Math.floor(Math.random() * 6) + 1;
    diceValue = val;

    // Spin 2–3 full revolutions along X and Y, landing cleanly on exact rolled face!
    const target = FACE_ROTATIONS[val];
    const baseSpinX = Math.floor(diceRotX / 360) * 360 + 720 + (Math.random() < 0.5 ? 360 : 0);
    const baseSpinY = Math.floor(diceRotY / 360) * 360 + 720 + (Math.random() < 0.5 ? 360 : 0);
    diceRotX = baseSpinX + target.x;
    diceRotY = baseSpinY + target.y;

    statusMsg = `🎲 ${cur.name} がサイコロを振っています…`;
    const rollBtn = containerEl.querySelector('#sugo-roll-btn');
    if (rollBtn) rollBtn.disabled = true;
    if (ui.status) ui.status.textContent = statusMsg;
    if (ui.cube) {
      ui.cube.style.transform = `rotateX(${diceRotX}deg) rotateY(${diceRotY}deg)`;
    }
    NYGP.Audio.diceRoll();

    addTimer(() => {
      statusMsg = `🎲 ${cur.name} は「${val}」を出した！`;
      pushLog(`${cur.badge} ${cur.name}：出目 ${val}`);
      moveSteps(cur, val, true);
    }, 980);
  }

  function moveSteps(player, steps, triggerTileEvent) {
    phase = 'moving';
    const goalIdx = board.length - 1;
    let remaining = Math.abs(steps);
    let dir = steps >= 0 ? 1 : -1;

    const tick = () => {
      if (remaining <= 0) {
        if (player.pos === goalIdx) {
          finishGame(player);
          return;
        }
        if (triggerTileEvent) {
          resolveTileEvent(player);
        } else {
          advanceTurn();
        }
        return;
      }

      if (dir > 0 && player.pos >= goalIdx) {
        if (exactGoal) {
          // Bounce back from goal!
          dir = -1;
          player.pos -= 1;
          statusMsg = `跳ね返った！あと ${remaining - 1} マス戻る`;
        } else {
          player.pos = goalIdx;
          remaining = 0;
          NYGP.Audio.sugoStep();
          renderGame();
          addTimer(() => finishGame(player), 550);
          return;
        }
      } else {
        player.pos = Math.max(0, Math.min(goalIdx, player.pos + dir));
      }

      remaining -= 1;
      NYGP.Audio.sugoStep();
      renderGame();
      addTimer(tick, 220);
    };
    tick();
  }

  function resolveTileEvent(player) {
    phase = 'event';
    const tile = board[player.pos];

    if (tile.kind === 'coin') {
      player.earnedCoins += tile.coins;
      if (player.isHuman && (playMode === 'pass' || player.id === 0)) {
        NYGP.Store.addCoins(tile.coins);
      }
      NYGP.Audio.sugoGood();
      statusMsg = `${tile.icon} ${player.name}：${tile.desc}`;
      pushLog(`${player.badge} ${tile.icon}${tile.label}`);
      renderGame();
      addTimer(advanceTurn, 1100);
      return;
    }

    if (tile.kind === 'roll') {
      bonusTurn = true;
      NYGP.Audio.sugoBonus();
      statusMsg = `${tile.icon} ${player.name}：${tile.desc}`;
      pushLog(`${player.badge} 🎲もう1回！`);
      renderGame();
      addTimer(advanceTurn, 1050);
      return;
    }

    if (tile.kind === 'skip') {
      player.skipTurns += 1;
      NYGP.Audio.sugoBad();
      statusMsg = `${tile.icon} ${player.name}：${tile.desc}`;
      pushLog(`${player.badge} ${tile.icon}1回休み`);
      renderGame();
      addTimer(advanceTurn, 1150);
      return;
    }

    if (tile.kind === 'move' || tile.kind === 'back') {
      if (tile.delta > 0) NYGP.Audio.sugoGood();
      else NYGP.Audio.sugoBad();
      statusMsg = `${tile.icon} ${player.name}：${tile.desc}`;
      pushLog(`${player.badge} ${tile.icon}${tile.label}`);
      renderGame();
      addTimer(() => moveSteps(player, tile.delta, false), 850);
      return;
    }

    if (tile.kind === 'swap') {
      const others = players.filter((p) => p.id !== player.id);
      if (others.length > 0) {
        const leader = others.reduce((a, b) => (a.pos >= b.pos ? a : b));
        const target = player.pos < leader.pos ? leader : others.reduce((a, b) => (a.pos <= b.pos ? a : b));
        const tmp = player.pos;
        player.pos = target.pos;
        target.pos = tmp;
        NYGP.Audio.sugoBonus();
        statusMsg = `🔄 大逆転！${player.name} と ${target.name} が入れ替わった！`;
        pushLog(`🔄 ${player.badge}⇄${target.badge} 入替！`);
      }
      renderGame();
      addTimer(advanceTurn, 1300);
      return;
    }

    if (tile.kind === 'omikuji') {
      if (Math.random() < 0.55) {
        NYGP.Audio.sugoGood();
        statusMsg = `🎴 大吉！+2マス進む！`;
        pushLog(`${player.badge} 🎴大吉+2`);
        renderGame();
        addTimer(() => moveSteps(player, 2, false), 850);
      } else {
        player.earnedCoins += 30;
        if (player.id === 0) NYGP.Store.addCoins(30);
        NYGP.Audio.sugoGood();
        statusMsg = `🎴 中吉！お年玉 +30🪙！`;
        pushLog(`${player.badge} 🎴中吉+30🪙`);
        renderGame();
        addTimer(advanceTurn, 1100);
      }
      return;
    }

    // Normal tile
    addTimer(advanceTurn, 520);
  }

  function advanceTurn() {
    if (phase === 'result') return;

    if (!bonusTurn) {
      turnIdx = (turnIdx + 1) % players.length;
    } else {
      bonusTurn = false;
    }

    const next = players[turnIdx];
    if (next.skipTurns > 0) {
      next.skipTurns -= 1;
      statusMsg = `💤 ${next.name} はお休みです…`;
      pushLog(`${next.badge} お休み`);
      phase = 'event';
      renderGame();
      addTimer(advanceTurn, 1000);
      return;
    }

    phase = 'idle';
    statusMsg = `${next.name} の番です！サイコロを振ろう！`;
    renderGame();

    if (!next.isHuman) {
      addTimer(() => {
        if (phase === 'idle' && !players[turnIdx].isHuman) {
          rollDice();
        }
      }, 750);
    }
  }

  function finishGame(winner) {
    clearAllTimers();
    phase = 'result';
    NYGP.Audio.sugoGoal();

    const humanWon = playMode === 'pass' || winner.id === 0;
    if (humanWon) {
      const prevWins = NYGP.Store.getState().highScores.sugoroku || 0;
      NYGP.Store.setHighScore('sugoroku', prevWins + 1);
    }
    NYGP.Store.incrementPlayCount('sugoroku');

    const bonusCoins = humanWon ? (boardSize === 30 ? 50 : 35) : 12;
    NYGP.Store.addCoins(bonusCoins);

    const newly = [];
    if (humanWon && NYGP.Store.unlockSkin('gold_dice')) newly.push('gold_dice');
    if (humanWon && boardSize === 30 && NYGP.Store.unlockSkin('gold_pawn')) newly.push('gold_pawn');

    NYGP.Audio.playBgm(humanWon ? 'result' : 'gameover', { forceRestart: true });
    if (newly.length > 0) addTimer(() => NYGP.Audio.skinUnlock(), 550);

    const sorted = players.slice().sort((a, b) => b.pos - a.pos);
    const rankRows = sorted.map((p, idx) => `
      <div class="res-stat"><span>${idx + 1}位</span><strong>${p.badge} ${p.name}（${p.pos}マス）</strong></div>
    `).join('');

    const unlockHtml = newly.length > 0
      ? `<div class="unlock-banner">🎁 新スキン解放！${newly.map((id) => { const s = NYGP.CONFIG.skins.find((x) => x.id === id); return s ? `<strong>${s.emoji} ${s.name}</strong>` : id; }).join('・')}</div>`
      : '';

    containerEl.innerHTML = `
      <div class="sugo-view sugo-setup-view" data-scroll-area="true">
        <div class="mochi-result-card sugo-card">
          <div class="result-reason-badge ${humanWon ? 'badge-clear' : 'badge-out'}">
            🏁 ゴール！！${winner.name} の優勝！！
          </div>
          <div class="result-title-emoji">🎲</div>
          ${unlockHtml}
          <div class="result-stats-grid">
            ${rankRows}
            <div class="res-stat"><span>獲得コイン</span><strong class="coin-gain">+${bonusCoins} 🪙</strong></div>
          </div>
          <div class="result-actions">
            <button type="button" class="btn btn-primary" id="sugo-retry">🔄 もう一回！</button>
            <button type="button" class="btn btn-secondary" id="sugo-to-setup">⚙️ 設定変更</button>
            <button type="button" class="btn btn-outline" id="sugo-portal">← ポータルへ戻る</button>
          </div>
        </div>
      </div>
    `;

    containerEl.querySelector('#sugo-retry').addEventListener('click', () => { NYGP.Audio.unlock(); NYGP.Audio.tap(); startGame(); });
    containerEl.querySelector('#sugo-to-setup').addEventListener('click', () => { NYGP.Audio.unlock(); NYGP.Audio.tap(); NYGP.Audio.playBgm('sugoroku'); renderSetup(); });
    containerEl.querySelector('#sugo-portal').addEventListener('click', () => { NYGP.Audio.unlock(); NYGP.Audio.tap(); if (callbacksRef && callbacksRef.onBack) callbacksRef.onBack(); });
  }

  function mount(container, callbacks) {
    containerEl = container;
    callbacksRef = callbacks || {};
    renderSetup();
  }

  function unmount() {
    clearAllTimers();
    containerEl = null;
    callbacksRef = null;
    ui = {};
  }

  return { mount, unmount };
})();
