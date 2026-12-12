/* KUKU QUEST - Main RPG Controller (Full-Screen Dungeon + Ancient Temple + Peddler Shop) */
(function (global) {
  'use strict';

  const Audio = global.KukuAudio;
  const Sprites = global.KukuSprites;
  const Data = global.KukuData;
  const Dungeon = global.KukuDungeon;
  const Storage = global.KukuStorage;

  const APP_VERSION = '20261213082308';
  const $ = (id) => document.getElementById(id);

  let save = Storage.loadSave();
  let currentView = 'title';
  let selectedDan = Math.max(1, Math.min(10, save.currentDan || save.unlockedDan || 1));
  let activeDungeon = null;
  let deferredInstallPrompt = null;
  let battle = null;
  let typewriterTimer = null;
  let speechRec = null;
  let isVoiceListening = false;

  // =========================================================
  // PWA, Cache Cleanup, Fullscreen & Touch/Zoom Guards
  // =========================================================
  function initPWAAndGuards() {
    if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
      navigator.serviceWorker.register(`./sw.js?v=${APP_VERSION}`).then((reg) => {
        reg.update().catch(() => {});
      }).catch(() => {});
    }

    if ('caches' in global) {
      caches.keys().then((keys) => keys.forEach((k) => caches.delete(k))).catch(() => {});
    }

    global.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      deferredInstallPrompt = e;
      $('btn-install').classList.remove('hidden');
    });

    global.addEventListener('appinstalled', () => {
      deferredInstallPrompt = null;
      $('btn-install').classList.add('hidden');
    });

    ['gesturestart', 'gesturechange', 'gestureend'].forEach((evt) => {
      document.addEventListener(evt, (e) => e.preventDefault(), { passive: false });
    });

    document.addEventListener('touchstart', (e) => {
      Audio.unlock();
      if (e.touches && e.touches.length > 1) e.preventDefault();
    }, { passive: false });

    document.addEventListener('touchmove', (e) => {
      const scrollable = e.target && e.target.closest ? e.target.closest('.scrollable-modal-body, .title-card, .char-card') : null;
      if (!scrollable) e.preventDefault();
    }, { passive: false });

    document.addEventListener('pointerdown', () => Audio.unlock(), { passive: true });
    document.addEventListener('keydown', () => Audio.unlock(), { passive: true });
  }

  function isIOS() {
    return /iPad|iPhone|iPod/.test(navigator.userAgent) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  }

  function toggleFullscreen() {
    Audio.playSE('decide');
    const doc = document;
    const el = doc.documentElement;
    const isFs = doc.fullscreenElement || doc.webkitFullscreenElement;
    if (isFs) {
      if (doc.exitFullscreen) doc.exitFullscreen().catch(() => {});
      else if (doc.webkitExitFullscreen) doc.webkitExitFullscreen();
      return;
    }
    const req = el.requestFullscreen || el.webkitRequestFullscreen;
    if (req && !isIOS()) {
      Promise.resolve(req.call(el)).catch(() => {
        showDialog('ぜんがめん', 'ブラウザの メニューから「アプリを インストール」や「ホームがめんに ついか」を おためしください。');
      });
    } else {
      showDialog(
        '📱 ぜんがめんの やりかた',
        'iPad / iPhone の Safari では、きょうゆうボタン［□↑］から\n「ホームがめんに ついか」を えらぶと ぜんがめんアプリで あそべるよ！'
      );
    }
  }

  // =========================================================
  // Dialogs & Modals
  // =========================================================
  function showDialog(title, message, onConfirm = null) {
    $('dialog-title').textContent = title;
    $('dialog-message').textContent = message;
    const cancelBtn = $('dialog-cancel');
    const okBtn = $('dialog-ok');
    if (onConfirm) cancelBtn.classList.remove('hidden');
    else cancelBtn.classList.add('hidden');
    $('modal-dialog').classList.remove('hidden');

    okBtn.onclick = () => {
      Audio.playSE('decide');
      $('modal-dialog').classList.add('hidden');
      if (onConfirm) onConfirm();
    };
    cancelBtn.onclick = () => {
      Audio.playSE('cancel');
      $('modal-dialog').classList.add('hidden');
    };
  }

  function openModal(id) {
    Audio.playSE('decide');
    $(id).classList.remove('hidden');
  }

  function closeModal(id) {
    Audio.playSE('cancel');
    $(id).classList.add('hidden');
  }

  // =========================================================
  // HUD Sync & View Switching
  // =========================================================
  function syncTopHud() {
    const maxHp = Data.maxHpForLevel(save.level, save.heroClass, save.shopUpgrades);
    const maxMp = Data.maxMpForLevel(save.level, save.heroClass, save.shopUpgrades);
    save.hp = Math.min(maxHp, Math.max(0, save.hp));
    save.mp = Math.min(maxMp, Math.max(0, save.mp));

    $('ui-lv').textContent = save.level;
    $('ui-hp-text').textContent = `${save.hp} / ${maxHp}`;
    $('ui-hp-bar').style.width = `${Math.round((save.hp / maxHp) * 100)}%`;
    $('ui-mp-text').textContent = `${save.mp} / ${maxMp}`;
    $('ui-mp-bar').style.width = `${Math.round((save.mp / maxMp) * 100)}%`;
    $('ui-herbs').textContent = save.herbs;
    $('ui-gold').textContent = save.gold || 0;
    $('ui-d-herbs').textContent = save.herbs;
    $('ui-d-mppot').textContent = save.mpPotions;
    $('ui-battle-herbs').textContent = save.herbs;

    const muted = Audio.isMuted();
    $('btn-mute').textContent = muted ? '🔇けす' : '🔊おと';
    $('btn-setting-mute').textContent = muted ? 'OFF' : 'ON';
    $('btn-setting-order').textContent = save.orderMode === 'shuffle' ? 'ランダム' : 'じゅんばん';

    $('btn-choose-char').classList.toggle('hidden', !save.heroChosen);
    const startBtn = $('btn-start-game');
    if (save.heroChosen) {
      const area = Data.getArea(selectedDan);
      const floorLabel = selectedDan === 10 ? area.name : `${selectedDan} のだん`;
      startBtn.textContent = `▶ つづきから（${floorLabel}）`;
    } else {
      startBtn.textContent = '▶ ぼうけんへ！（1 のだん）';
    }
  }

  function switchView(viewName) {
    currentView = viewName;
    document.querySelectorAll('.view').forEach((v) => v.classList.remove('active'));
    $(`view-${viewName}`).classList.add('active');

    if (viewName === 'title') {
      Audio.playBGM('title');
    } else if (viewName === 'charselect') {
      renderCharSelect();
      Audio.playBGM('title');
    } else if (viewName === 'dungeon') {
      if (!activeDungeon || activeDungeon.dan !== selectedDan) {
        enterFloor(selectedDan);
      } else {
        renderDungeonUI();
      }
      Audio.playBGM('map');
    } else if (viewName === 'ending') {
      Audio.playBGM('ending');
    }
    syncTopHud();
  }

  // =========================================================
  // Character Select
  // =========================================================
  function renderCharSelect() {
    const grid = $('char-grid');
    grid.innerHTML = '';
    Data.HERO_CLASSES.forEach((hc) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'char-option';
      if (save.heroClass === hc.id) btn.classList.add('selected');

      const cvs = document.createElement('canvas');
      cvs.width = 48;
      cvs.height = 48;
      Sprites.drawMiniSprite(cvs, hc.spriteKey, 1, 1, null);

      const info = document.createElement('div');
      info.innerHTML = `<strong>${hc.name}</strong><span>${hc.desc}</span>`;

      btn.appendChild(cvs);
      btn.appendChild(info);
      btn.addEventListener('click', () => {
        Audio.playSE('cursor');
        save.heroClass = hc.id;
        renderCharSelect();
      });
      grid.appendChild(btn);
    });
  }

  // =========================================================
  // NetHack Dungeon Flow
  // =========================================================
  function enterFloor(dan) {
    selectedDan = dan;
    save.currentDan = dan;
    Storage.writeSave(save);
    activeDungeon = Dungeon.createDungeon(dan, save.orderMode);
    const area = Data.getArea(dan);
    const floorTag = dan === 10 ? area.name : `${dan} のだん：${area.name}`;
    $('ui-dungeon-msg').textContent = `${floorTag} に はいった！ ボス（👑）を ふういんして かいだん（▶）を ひらこう！`;
    renderDungeonUI();
  }

  function renderDungeonUI() {
    const area = Data.getArea(selectedDan);
    const hc = Data.getHeroClass(save.heroClass);
    const caught = Object.keys(save.zukan).length;

    $('ui-dungeon-title').textContent = selectedDan === 10
      ? `✨ ${area.name}（ふくごうダンジョン）`
      : `${area.dan} のだん：${area.name}`;
    $('ui-map-progress').textContent = `ふういん: ${caught} / 85`;
    $('ui-hero-badge').textContent = `${hc.name} ⚔ ${Data.atkForLevel(save.level, save.heroClass, save.shopUpgrades)}`;

    const needed = Data.expNeededForLevel(save.level);
    $('ui-exp-text').textContent = `${save.exp} / ${needed}`;
    $('ui-exp-bar').style.width = `${Math.min(100, Math.round((save.exp / needed) * 100))}%`;
    syncTopHud();
  }

  function moveInDungeon(dx, dy) {
    if (currentView !== 'dungeon' || !activeDungeon) return;
    if (!$('modal-dialog').classList.contains('hidden')) return;
    if (!$('modal-shop').classList.contains('hidden')) return;
    if (!$('modal-password').classList.contains('hidden')) return;
    if (!$('modal-zukan').classList.contains('hidden')) return;
    if (!$('modal-settings').classList.contains('hidden')) return;

    const res = Dungeon.stepPlayer(activeDungeon, dx, dy);
    if (res.type === 'blocked') {
      Audio.playSE('cancel');
      $('ui-dungeon-msg').textContent = 'そこには すすめない！';
      return;
    }

    if (res.type === 'shop') {
      openShopModal(res.source);
      return;
    }

    if (res.type === 'encounter') {
      Audio.playSE('decide');
      startDungeonEncounter(res.monsterGroup);
      return;
    }

    if (res.type === 'stairs') {
      if (!res.unlocked) {
        Audio.playSE('cancel');
        $('ui-dungeon-msg').textContent = 'かいだんは ふういんされている！ このフロアの ボス（👑）を ふういんしよう！';
        return;
      }
      Audio.playSE('clear');
      if (selectedDan < 9) {
        enterFloor(selectedDan + 1);
      } else if (selectedDan === 9) {
        enterFloor(10);
        showDialog(
          '🏛 こだいしんでん 出現！',
          '9のだんを クリアした！ ゆかの すきまから「こだいしんでん」が あらわれた！\nふくごうの だんを 出題する しゅごしんを ふういんしよう！'
        );
      } else {
        // Floor 10 cleared -> Maou's Throne Room (Infinity Castle 3-Boss Climax)!
        startInfinityCastleSequence();
      }
      return;
    }

    Audio.playSE('step');

    if (res.pickup) {
      if (res.pickup.kind === 'chest') {
        Audio.playSE('heal');
        if (res.pickup.reward === 'herb') {
          save.herbs = Math.min(9, save.herbs + 1);
          $('ui-dungeon-msg').textContent = 'たからばこを あけた！ やくそうを 1 つ てにいれた！';
        } else if (res.pickup.reward === 'mp') {
          save.mpPotions = Math.min(9, save.mpPotions + 1);
          $('ui-dungeon-msg').textContent = 'たからばこを あけた！ まほうのみずを 1 つ てにいれた！';
        } else {
          const chestGold = 25 + selectedDan * 10;
          save.gold = (save.gold || 0) + chestGold;
          $('ui-dungeon-msg').textContent = `たからばこを あけた！ ${chestGold} G を てにいれた！`;
        }
        Storage.writeSave(save);
        syncTopHud();
      } else if (res.pickup.kind === 'spring') {
        Audio.playSE('heal');
        save.hp = Data.maxHpForLevel(save.level, save.heroClass, save.shopUpgrades);
        save.mp = Data.maxMpForLevel(save.level, save.heroClass, save.shopUpgrades);
        Storage.writeSave(save);
        syncTopHud();
        $('ui-dungeon-msg').textContent = 'せいれいの いずみだ！ HP と MP が ぜんかいふくした！';
      }
    }

    if (res.encounter) {
      Audio.playSE('decide');
      startDungeonEncounter(res.encounter);
    }
  }

  function handleDungeonCanvasTap(e) {
    if (!activeDungeon) return;
    const cvs = $('dungeon-canvas');
    const rect = cvs.getBoundingClientRect();
    const clickX = (e.clientX - rect.left) * (cvs.width / rect.width);
    const clickY = (e.clientY - rect.top) * (cvs.height / rect.height);

    const { tile, camX, camY } = Sprites.getDungeonCamera(cvs.width, cvs.height, activeDungeon);
    const heroPx = (activeDungeon.playerX + 0.5) * tile - camX;
    const heroPy = (activeDungeon.playerY + 0.5) * tile - camY;
    const dx = clickX - heroPx;
    const dy = clickY - heroPy;

    if (Math.hypot(dx, dy) < tile * 0.25) return;
    if (Math.abs(dx) > Math.abs(dy)) {
      moveInDungeon(dx > 0 ? 1 : -1, 0);
    } else {
      moveInDungeon(0, dy > 0 ? 1 : -1);
    }
  }

  // =========================================================
  // Battle System (Multi-Enemy + Multi-Card + Card Sealing)
  // =========================================================
  function triggerFlashAndShake(flash = true, shake = true) {
    if (flash) {
      const fl = $('flash-overlay');
      fl.classList.remove('flash-active');
      void fl.offsetWidth;
      fl.classList.add('flash-active');
    }
    if (shake) {
      const box = $('battle-scene-box');
      box.classList.remove('shake-anim');
      void box.offsetWidth;
      box.classList.add('shake-anim');
    }
  }

  function setBattleMessage(text, immediate = false, onDone = null) {
    if (typewriterTimer) {
      clearInterval(typewriterTimer);
      typewriterTimer = null;
    }
    const el = $('ui-battle-msg');
    if (immediate) {
      el.textContent = text;
      if (onDone) onDone();
      return;
    }
    el.textContent = '';
    let i = 0;
    typewriterTimer = setInterval(() => {
      i++;
      el.textContent = text.slice(0, i);
      if (i % 3 === 1) Audio.playSE('blip');
      if (i >= text.length) {
        clearInterval(typewriterTimer);
        typewriterTimer = null;
        if (onDone) onDone();
      }
    }, 22);
  }

  function makeBattleEnemyFromCards(cardObjects, overrides = null) {
    const queue = cardObjects.map((c) => Data.getMonster(c.dan, c.b));
    const first = queue[0];
    const totalHp = queue.reduce((s, c) => s + c.hp, 0);
    return Object.assign({
      ...first,
      cardQueue: queue,
      currentCardHp: first.hp,
      hp: totalHp,
      maxHp: totalHp,
      hitFlashMs: 0,
      sealAnimMs: 0
    }, overrides || {});
  }

  function startDungeonEncounter(monsterGroup) {
    const dan = monsterGroup.dan;
    const area = Data.getArea(dan);

    let enemies;
    if (monsterGroup.isTempleBoss) {
      const tb = Data.ANCIENT_TEMPLE_BOSS;
      const cards = tb.cards.map(([a, b]) => ({ dan: a, b }));
      enemies = [makeBattleEnemyFromCards(cards, {
        id: tb.id,
        name: tb.name,
        spriteKey: tb.spriteKey,
        bossType: 'temple_boss',
        isTempleBoss: true,
        isAreaBoss: true,
        atk: tb.atk,
        exp: tb.exp,
        gold: tb.gold
      })];
    } else {
      const defs = monsterGroup.monsterDefs || monsterGroup.subIndices.map((s) => ({ cards: [{ dan, b: s }] }));
      enemies = defs.map((def) => makeBattleEnemyFromCards(def.cards));
    }

    const hc = Data.getHeroClass(save.heroClass);
    const shopCrit = Data.critBonusFromShop(save.shopUpgrades);
    let timeLimit = area.timeLimit + (enemies.length - 1) * 1.5;
    if (area.gimmick === 'shorten' && Math.random() < 0.35) {
      timeLimit = Math.max(7.5, timeLimit - 1.5);
    }

    battle = {
      mode: 'dungeon',
      groupUid: monsterGroup.uid,
      isFloorBoss: monsterGroup.isBoss,
      isTempleBoss: !!monsterGroup.isTempleBoss,
      dan,
      area,
      enemies,
      input: '',
      awaitingNext: false,
      nextCallback: null,
      locked: false,
      questionStartMs: 0,
      timeLimit,
      critSec: area.critSec + hc.critBonus + shopCrit,
      isInfinityCastle: false,
      infinityPhaseIndex: 0,
      fx: { slashMs: 0, lastHitIndex: 0, popupMs: 0, popupText: '', popupColor: '#ffe848', lastWasCrit: false }
    };

    switchView('battle');
    const names = enemies.map((e) => (e.isAreaBoss ? `👑 ${e.name}` : e.name)).join('・');
    const totalCards = enemies.reduce((s, e) => s + e.cardQueue.length, 0);
    $('ui-battle-stage').textContent = selectedDan === 10 ? 'こだいしんでん' : `${dan} のだん`;
    $('ui-enemy-name').textContent = enemies.length > 1
      ? `${enemies.length} たい（カード ${totalCards} まい）`
      : `${names}（🃏 ${totalCards}）`;
    Audio.playBGM(monsterGroup.isBoss ? 'boss' : 'battle');

    setBattleMessage(
      monsterGroup.isTempleBoss
        ? `ふくごうボス「${Data.ANCIENT_TEMPLE_BOSS.name}」が あらわれた！！`
        : (enemies.length > 1
          ? `${names} たちが あらわれた！ どこからでも こたえを ぶつけよう！`
          : (totalCards > 1 ? `${names} が カードを ${totalCards} まい もって あらわれた！` : `${names} が あらわれた！`))
    );
    refreshBattleUI();
  }

  function startWeakTraining() {
    const weak = Storage.getWeakProblems(save, 6);
    if (weak.length === 0) {
      showDialog('しゅくてきが まだ いないよ', 'バトルで まちがえたり じかんがかかった くくが ここに とうろくされるぞ！');
      return;
    }

    const pick = weak.slice(0, Math.min(3, weak.length));
    const enemies = pick.map((p) => {
      const e = makeBattleEnemyFromCards([{ dan: p.a, b: p.b }]);
      e.exp = Math.round(e.exp * 1.5);
      e.gold = Math.round(e.gold * 1.5);
      return e;
    });

    const hc = Data.getHeroClass(save.heroClass);
    const shopCrit = Data.critBonusFromShop(save.shopUpgrades);
    battle = {
      mode: 'weak',
      groupUid: null,
      isFloorBoss: false,
      dan: enemies[0].dan,
      area: Data.getArea(enemies[0].dan),
      enemies,
      input: '',
      awaitingNext: false,
      nextCallback: null,
      locked: false,
      questionStartMs: 0,
      timeLimit: 11.5,
      critSec: 3.3 + hc.critBonus + shopCrit,
      isInfinityCastle: false,
      fx: { slashMs: 0, lastHitIndex: 0, popupMs: 0, popupText: '', popupColor: '#ffe848', lastWasCrit: false }
    };

    switchView('battle');
    $('ui-battle-stage').textContent = 'しゅくてき とっくん';
    $('ui-enemy-name').textContent = enemies.map((e) => e.name).join('・');
    Audio.playBGM('boss');
    setBattleMessage('しゅくてきが たちふさがる！ けいけんち・ゴールド 1.5 ばい！');
    refreshBattleUI();
  }

  function startInfinityCastleSequence() {
    const hc = Data.getHeroClass(save.heroClass);
    battle = {
      mode: 'infinity',
      groupUid: null,
      isFloorBoss: true,
      dan: 9,
      area: Data.getArea(9),
      enemies: [],
      input: '',
      awaitingNext: false,
      nextCallback: null,
      locked: false,
      questionStartMs: 0,
      timeLimit: 9.5,
      critSec: 3.2 + hc.critBonus + Data.critBonusFromShop(save.shopUpgrades),
      isInfinityCastle: true,
      infinityPhaseIndex: 0,
      fx: { slashMs: 0, lastHitIndex: 0, popupMs: 0, popupText: '', popupColor: '#ffe848', lastWasCrit: false }
    };
    switchView('battle');
    triggerInfinityCastleIntro(0);
  }

  function triggerInfinityCastleIntro(phaseIdx) {
    const boss = Data.INFINITY_BOSSES[phaseIdx];
    const hc = Data.getHeroClass(save.heroClass);
    battle.infinityPhaseIndex = phaseIdx;
    battle.locked = true;

    Audio.playSE('warp');
    triggerFlashAndShake(phaseIdx === 0, true);
    Audio.playBGM('infinity');

    battle.enemies = [{
      id: boss.id,
      dan: 9,
      subIndex: 9,
      a: 9,
      b: 9,
      answer: 81,
      name: boss.name,
      subtitle: boss.subtitle,
      spriteKey: boss.spriteKey,
      bossType: boss.bossType,
      hp: boss.maxHits,
      maxHp: boss.maxHits,
      atk: boss.atk,
      exp: boss.exp,
      isInfinityBoss: true,
      hitFlashMs: 0,
      sealAnimMs: 0
    }];

    $('ui-battle-stage').textContent = `まおうの ぎょくざ ${boss.phase} / 3`;
    $('ui-enemy-name').textContent = boss.name;
    $('ui-question-expr').innerHTML = '<span class="math-expr-unit"><span class="math-num">?</span><span class="math-op">×</span><span class="math-num">?</span></span>';
    $('ui-answer-display').textContent = '...';
    updateTotalEnemyHpUI();

    battle.timeLimit = boss.timeLimit;
    battle.critSec = boss.critSec + hc.critBonus + Data.critBonusFromShop(save.shopUpgrades);

    playStoryLines(boss.introLines, () => {
      battle.locked = false;
      pickNextInfinityQuestion(boss);
    });
  }

  function playStoryLines(lines, onComplete) {
    let idx = 0;
    const showLine = () => {
      battle.awaitingNext = true;
      $('btn-msg-next').classList.remove('hidden');
      setBattleMessage(lines[idx], false);
    };
    battle.nextCallback = () => {
      Audio.playSE('decide');
      idx++;
      if (idx < lines.length) {
        showLine();
      } else {
        battle.awaitingNext = false;
        battle.nextCallback = null;
        $('btn-msg-next').classList.add('hidden');
        onComplete();
      }
    };
    showLine();
  }

  function pickNextInfinityQuestion(boss) {
    const e = battle.enemies[0];
    const weak = Storage.getWeakProblems(save, 4);
    let a, b;
    if (weak.length > 0 && Math.random() < 0.35) {
      const pick = weak[Math.floor(Math.random() * weak.length)];
      a = pick.a;
      b = pick.b;
    } else {
      const pick = boss.questionsPool[Math.floor(Math.random() * boss.questionsPool.length)];
      a = pick[0];
      b = pick[1];
    }
    e.a = a;
    e.b = b;
    e.answer = a * b;
    battle.input = '';
    setBattleMessage(`${boss.subtitle} ${boss.name} が せまる！`);
    refreshBattleUI();
  }

  function renderQuestionHTML(living) {
    const units = living.map((e) =>
      `<span class="math-expr-unit"><span class="math-num">${e.a}</span><span class="math-op">×</span><span class="math-num">${e.b}</span></span>`
    );
    if (units.length === 1) {
      return `${units[0]}<span class="math-op">=</span>`;
    }
    return units.join('<span class="math-sep">/</span>');
  }

  function refreshBattleUI() {
    if (!battle) return;
    const living = battle.enemies.filter((e) => e.hp > 0);
    if (living.length > 0) {
      $('ui-question-expr').innerHTML = renderQuestionHTML(living);
    }
    battle.questionStartMs = performance.now();
    const critPct = Math.max(8, Math.min(90, 100 - (battle.critSec / battle.timeLimit) * 100));
    $('ui-timer-crit-mark').style.left = `${critPct}%`;
    updateTotalEnemyHpUI();
    updateAnswerDisplay();
  }

  function updateTotalEnemyHpUI() {
    if (!battle) return;
    const cur = battle.enemies.reduce((s, e) => s + Math.max(0, e.hp), 0);
    const max = battle.enemies.reduce((s, e) => s + e.maxHp, 0);
    $('ui-enemy-hp-text').textContent = `${cur} / ${max}`;
    $('ui-enemy-hp-bar').style.width = `${max > 0 ? Math.round((cur / max) * 100) : 0}%`;
  }

  function updateAnswerDisplay() {
    if (!battle) return;
    $('ui-answer-display').textContent = battle.input.length > 0 ? battle.input : '?';
  }

  function appendDigit(d) {
    if (!battle || battle.locked || battle.awaitingNext) return;
    if (battle.input.length >= 2) return;
    Audio.playSE('cursor');
    battle.input += String(d);
    updateAnswerDisplay();
  }

  function clearInput() {
    if (!battle || battle.locked || battle.awaitingNext) return;
    Audio.playSE('cancel');
    battle.input = '';
    updateAnswerDisplay();
  }

  function applyCardDamageAndSeal(target, dmg, elapsedMs, isCrit) {
    if (target.isInfinityBoss) {
      target.hp = Math.max(0, target.hp - dmg);
      if (target.hp <= 0) {
        const wasSealed = !!save.zukan[target.id];
        Storage.recordZukan(save, target.id, Math.round(elapsedMs), true);
        const g = 120 + (wasSealed ? 60 : 0);
        save.gold = (save.gold || 0) + g;
        save.totalWins += 1;
        return { sealedCards: [{ name: target.name, gold: g, repeat: wasSealed }], expGain: target.exp };
      }
      return { sealedCards: [], expGain: 0 };
    }

    target.hp = Math.max(0, target.hp - dmg);
    const sealedCards = [];
    let expGain = 0;

    let budget = dmg;
    while (target.cardQueue && target.cardQueue.length > 0) {
      const top = target.cardQueue[0];
      const need = target.currentCardHp !== undefined ? target.currentCardHp : top.hp;
      if (budget >= need || (isCrit && sealedCards.length === 0) || target.hp <= 0) {
        budget = Math.max(0, budget - need);
        target.cardQueue.shift();
        const recordId = target.isTempleBoss && target.cardQueue.length === 0 ? target.id : top.id;
        const wasSealed = !!save.zukan[recordId];
        Storage.recordZukan(save, recordId, Math.round(elapsedMs), true);
        const goldGain = top.gold + (wasSealed ? Math.round(top.gold * 0.5) : 0);
        save.gold = (save.gold || 0) + goldGain;
        save.totalWins += 1;
        expGain += top.exp;
        sealedCards.push({ name: `${top.a} × ${top.b} (${top.name})`, gold: goldGain, repeat: wasSealed });

        if (target.cardQueue.length > 0) {
          const nextCard = target.cardQueue[0];
          target.currentCardHp = nextCard.hp;
          Object.assign(target, {
            a: nextCard.a,
            b: nextCard.b,
            answer: nextCard.answer,
            subIndex: nextCard.subIndex
          });
          if (!target.isTempleBoss) {
            target.id = nextCard.id;
            target.name = nextCard.name;
          }
        } else {
          target.hp = 0;
        }
      } else {
        target.currentCardHp = need - budget;
        break;
      }
    }

    return { sealedCards, expGain };
  }

  function submitAnswer(overrideVal = null) {
    if (!battle || battle.locked || battle.awaitingNext) return;
    const raw = overrideVal !== null ? String(overrideVal) : battle.input;
    if (!raw) return;

    const val = parseInt(raw, 10);
    const elapsedMs = performance.now() - battle.questionStartMs;
    const elapsedSec = elapsedMs / 1000;
    const isCrit = elapsedSec <= battle.critSec;

    const targetIdx = battle.enemies.findIndex((e) => e.hp > 0 && e.answer === val);
    battle.locked = true;

    if (targetIdx !== -1) {
      const target = battle.enemies[targetIdx];
      Storage.recordResult(save, `${target.a}x${target.b}`, Math.round(elapsedMs), true, isCrit);

      let dmg;
      if (target.isInfinityBoss) {
        dmg = isCrit ? 2 : 1;
      } else {
        const heroAtk = Data.atkForLevel(save.level, save.heroClass, save.shopUpgrades);
        const cardHp = target.currentCardHp || target.maxHp;
        if (isCrit) {
          dmg = Math.max(cardHp, heroAtk * 2);
        } else if (battle.area.gimmick === 'armor') {
          dmg = Math.max(8, Math.round(heroAtk * 0.6));
        } else {
          dmg = Math.max(cardHp, heroAtk);
        }
      }

      const res = applyCardDamageAndSeal(target, dmg, elapsedMs, isCrit);
      target.hitFlashMs = isCrit ? 220 : 120;
      battle.fx.slashMs = 260;
      battle.fx.lastHitIndex = targetIdx;
      battle.fx.lastWasCrit = isCrit;
      battle.fx.popupMs = 950;
      battle.fx.popupText = isCrit ? `かいしん！ -${dmg}` : `-${dmg}`;
      battle.fx.popupColor = isCrit ? '#ffe848' : '#ffffff';

      if (isCrit) {
        save.totalCrits += 1;
        Audio.playSE('crit');
        triggerFlashAndShake(true, true);
      } else {
        Audio.playSE('attack');
      }

      updateTotalEnemyHpUI();

      if (res.sealedCards.length > 0) {
        target.sealAnimMs = 550;
        Audio.playSE('card');
        const healBonus = battle.area.gimmick === 'heal' && !target.isInfinityBoss ? 6 : 0;
        if (healBonus) {
          save.hp = Math.min(Data.maxHpForLevel(save.level, save.heroClass, save.shopUpgrades), save.hp + healBonus);
        }
        const leveledUp = grantExp(res.expGain);
        Storage.writeSave(save);
        syncTopHud();

        const totalGold = res.sealedCards.reduce((s, c) => s + c.gold, 0);
        const repeatTxt = res.sealedCards.some((c) => c.repeat) ? '（キラッ！ゴールド 1.5 ばい）' : '';
        const cardNames = res.sealedCards.map((c) => c.name).join('・');
        const allSealed = battle.enemies.every((e) => e.hp <= 0);
        const prefix = isCrit ? 'かいしんの いちげき！ ' : '';
        const healMsg = healBonus ? ' いずみの ちからで HP 6 かいふく！' : '';
        const nextCardTxt = target.hp > 0 ? ` つぎの カード (${target.a} × ${target.b}) が でた！` : '';

        setBattleMessage(
          `${prefix}ふういんカードを なげた！ ${cardNames} を ふういん！ (+${res.expGain} EXP / +${totalGold} G${repeatTxt})${healMsg}${nextCardTxt}`,
          false,
          () => {
            if (leveledUp) {
              Audio.playSE('levelup');
              setBattleMessage(`レベルアップ！ LV ${save.level} になった！ HP と MP が ぜんかいふく！`);
            }
          }
        );

        setTimeout(() => {
          if (!battle) return;
          if (allSealed) {
            finishBattleVictory();
          } else {
            battle.locked = false;
            battle.input = '';
            if (target.isInfinityBoss) {
              pickNextInfinityQuestion(Data.INFINITY_BOSSES[battle.infinityPhaseIndex]);
            } else {
              refreshBattleUI();
            }
          }
        }, leveledUp ? 1600 : 1000);
      } else {
        Storage.writeSave(save);
        setBattleMessage(isCrit
          ? `かいしんの いちげき！！ ${target.name} に 大ダメージ！`
          : `${target.name} に ${dmg} の ダメージ！`);
        setTimeout(() => {
          if (!battle) return;
          battle.locked = false;
          battle.input = '';
          if (target.isInfinityBoss) {
            pickNextInfinityQuestion(Data.INFINITY_BOSSES[battle.infinityPhaseIndex]);
          } else {
            refreshBattleUI();
          }
        }, 780);
      }
    } else {
      handleEnemyCounter(false);
    }
  }

  function handleEnemyCounter(isTimeout) {
    if (!battle) return;
    battle.locked = true;
    const living = battle.enemies.filter((e) => e.hp > 0);
    const attacker = living[0] || battle.enemies[0];

    if (isTimeout && attacker) {
      Storage.recordResult(save, `${attacker.a}x${attacker.b}`, Math.round(battle.timeLimit * 1000), false, false);
    }

    const drainBonus = battle.area.gimmick === 'drain' ? 4 : 0;
    const dmg = (attacker ? attacker.atk : 5) + drainBonus + Math.max(0, living.length - 1) * 2;
    save.hp = Math.max(0, save.hp - dmg);
    Storage.writeSave(save);
    syncTopHud();

    Audio.playSE(isTimeout ? 'miss' : 'damage');
    triggerFlashAndShake(false, true);
    battle.fx.popupMs = 950;
    battle.fx.popupText = isTimeout ? 'じかんぎれ！' : 'ミス！';
    battle.fx.popupColor = '#ff5868';

    if (save.hp <= 0) {
      setBattleMessage(`ゆうしゃは きぜつしてしまった…！！`);
      setTimeout(() => {
        Audio.playSE('goddess');
        save.hp = Data.maxHpForLevel(save.level, save.heroClass, save.shopUpgrades);
        save.mp = Data.maxMpForLevel(save.level, save.heroClass, save.shopUpgrades);
        Storage.writeSave(save);
        if (activeDungeon) {
          Dungeon.respawnAtGoddess(activeDungeon);
        }
        battle = null;
        showDialog(
          '✨ めがみさまの おたすけ',
          'きぜつしてしまった ゆうしゃを\nめがみさまが もとの いちまで もどしてくれた！\n（HP と MP が ぜんかいふく した！）',
          () => {
            switchView('dungeon');
            if ($('ui-dungeon-msg')) {
              $('ui-dungeon-msg').textContent = 'めがみさまが もとの いちまで もどしてくれた！';
            }
          }
        );
      }, 1150);
      return;
    }

    const hint = living.map((e) => `${e.a} × ${e.b}`).join(' / ');
    const reason = isTimeout ? 'じかんぎれ！' : `ちがうみたい…（${hint}）`;
    setBattleMessage(`${reason} ${attacker.name} の はんげきで ${dmg} ダメージ！`);

    setTimeout(() => {
      if (!battle) return;
      battle.locked = false;
      battle.input = '';
      refreshBattleUI();
    }, 950);
  }

  function grantExp(amount) {
    save.exp += amount;
    let leveled = false;
    while (save.exp >= Data.expNeededForLevel(save.level)) {
      save.exp -= Data.expNeededForLevel(save.level);
      save.level += 1;
      save.hp = Data.maxHpForLevel(save.level, save.heroClass, save.shopUpgrades);
      save.mp = Data.maxMpForLevel(save.level, save.heroClass, save.shopUpgrades);
      leveled = true;
    }
    return leveled;
  }

  function finishBattleVictory() {
    if (!battle) return;

    if (battle.mode === 'infinity') {
      const boss = Data.INFINITY_BOSSES[battle.infinityPhaseIndex];
      playStoryLines(boss.defeatLines, () => {
        const nextPhase = battle.infinityPhaseIndex + 1;
        if (nextPhase < Data.INFINITY_BOSSES.length) {
          triggerInfinityCastleIntro(nextPhase);
        } else {
          Audio.playSE('victory');
          if (!save.clearedDans.includes(9)) save.clearedDans.push(9);
          save.infinityCleared = true;
          save.herbs = Math.min(9, save.herbs + 3);
          save.mpPotions = Math.min(9, save.mpPotions + 2);
          save.currentDan = 1;
          Storage.writeSave(save);
          battle = null;
          showEndingScreen();
        }
      });
      return;
    }

    if (battle.mode === 'dungeon') {
      const dan = battle.dan;
      const wasBoss = battle.isFloorBoss;
      const wasTempleBoss = battle.isTempleBoss;
      if (activeDungeon && battle.groupUid) {
        Dungeon.removeMonster(activeDungeon, battle.groupUid);
      }
      if (wasBoss) {
        Audio.playSE('clear');
        if (dan <= 9 && !save.clearedDans.includes(dan)) save.clearedDans.push(dan);
        if (dan >= save.unlockedDan && dan < 10) save.unlockedDan = dan + 1;
        save.herbs = Math.min(9, save.herbs + 2);
        save.mpPotions = Math.min(9, save.mpPotions + 1);
        Storage.writeSave(save);
        const titleEarned = battle.area.title;
        battle = null;
        if (wasTempleBoss) {
          showDialog(
            '🏛 こだいしんでん ボスを ふういん！',
            '「こだいしゅごしん スフィンクス」を ふういんした！\nおくの かいだん（▶）から「まおうの ぎょくざ」へ とつにゅうできるぞ！！',
            () => switchView('dungeon')
          );
        } else {
          const nextDesc = dan === 9
            ? 'まおうじょうを ぬけ、「こだいしんでん」への かいだん（▶）が ひらいた！'
            : `かいだん（▶）が ひらいて ${dan + 1} のだんへ すすめるぞ！`;
          showDialog(
            `🎉 ${dan} のだん ボスを ふういん！`,
            `「${titleEarned}」の しょうごうを もらった！\n${nextDesc}`,
            () => switchView('dungeon')
          );
        }
      } else {
        battle = null;
        switchView('dungeon');
        $('ui-dungeon-msg').textContent = 'モンスターを カードに ふういんした！ 先へ すすもう！';
      }
      return;
    }

    battle = null;
    showDialog('🔥 しゅくてき とっくん カンリョウ！', 'にがてな くくを ぜんぶ ふういんしたぞ！', () => switchView('dungeon'));
  }

  // =========================================================
  // MP Original Spells & Items & Random Shop/Peddler
  // =========================================================
  function openSpellModal() {
    if (!battle || battle.locked || battle.awaitingNext) return;
    const list = $('spell-list');
    list.innerHTML = '';
    Data.SPELLS.forEach((sp) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'fc-btn spell-btn';
      const canCast = save.mp >= sp.mpCost;
      if (!canCast) btn.style.opacity = '0.45';
      btn.innerHTML = `<span>${sp.name}（${sp.desc}）</span><strong>MP ${sp.mpCost}</strong>`;
      btn.addEventListener('click', () => {
        if (!canCast) {
          Audio.playSE('cancel');
          return;
        }
        closeModal('modal-spell');
        castSpell(sp);
      });
      list.appendChild(btn);
    });
    openModal('modal-spell');
  }

  function castSpell(sp) {
    if (!battle || battle.locked || battle.awaitingNext) return;
    save.mp = Math.max(0, save.mp - sp.mpCost);
    Audio.playSE('spell');
    Storage.writeSave(save);
    syncTopHud();

    if (sp.id === 'heal') {
      const maxHp = Data.maxHpForLevel(save.level, save.heroClass, save.shopUpgrades);
      save.hp = Math.min(maxHp, save.hp + 30);
      Storage.writeSave(save);
      syncTopHud();
      setBattleMessage('いやしの ひかりを となえた！ HP が 30 かいふくした！');
    } else if (sp.id === 'timestop') {
      battle.questionStartMs = performance.now();
      battle.timeLimit += 3.0;
      setBattleMessage('とけいの まほうを となえた！ じかんが のびたぞ！');
    } else if (sp.id === 'flare') {
      battle.locked = true;
      const flareDmg = save.heroClass === 'mage' ? 20 : 14;
      battle.fx.popupMs = 950;
      battle.fx.popupText = `くくフレア！ -${flareDmg}`;
      battle.fx.popupColor = '#ff8830';
      triggerFlashAndShake(true, true);

      let anySealed = false;
      let totalGold = 0;
      battle.enemies.forEach((e) => {
        if (e.hp > 0) {
          const d = e.isInfinityBoss ? 1 : flareDmg;
          const res = applyCardDamageAndSeal(e, d, 3000, false);
          e.hitFlashMs = 200;
          if (res.sealedCards.length > 0) {
            e.sealAnimMs = 550;
            anySealed = true;
            totalGold += res.sealedCards.reduce((s, c) => s + c.gold, 0);
            grantExp(res.expGain);
          }
        }
      });
      if (anySealed) Audio.playSE('card');
      Storage.writeSave(save);
      syncTopHud();
      updateTotalEnemyHpUI();

      const allSealed = battle.enemies.every((e) => e.hp <= 0);
      const goldTxt = totalGold > 0 ? ` (+${totalGold} G)` : '';
      setBattleMessage(`くくフレア！ すうじの ひかりが てき ぜんたいを つつんだ！${goldTxt}`);
      setTimeout(() => {
        if (!battle) return;
        if (allSealed) {
          finishBattleVictory();
        } else {
          battle.locked = false;
          refreshBattleUI();
        }
      }, 1000);
    }
  }

  function useHerbInBattle() {
    if (!battle || battle.locked || battle.awaitingNext) return;
    const maxHp = Data.maxHpForLevel(save.level, save.heroClass, save.shopUpgrades);
    if (save.herbs <= 0) { Audio.playSE('cancel'); setBattleMessage('やくそうを もっていない！'); return; }
    if (save.hp >= maxHp) { Audio.playSE('cancel'); setBattleMessage('HP は すでに まんたんだ！'); return; }
    Audio.playSE('heal');
    save.herbs -= 1;
    save.hp = Math.min(maxHp, save.hp + 25);
    Storage.writeSave(save);
    syncTopHud();
    setBattleMessage('やくそうを つかった！ HP が 25 かいふくした！');
  }

  function useHerbInDungeon() {
    const maxHp = Data.maxHpForLevel(save.level, save.heroClass, save.shopUpgrades);
    if (save.herbs <= 0) { Audio.playSE('cancel'); $('ui-dungeon-msg').textContent = 'やくそうを もっていない！'; return; }
    if (save.hp >= maxHp) { Audio.playSE('cancel'); $('ui-dungeon-msg').textContent = 'HP は まんたんだ！'; return; }
    Audio.playSE('heal');
    save.herbs -= 1;
    save.hp = Math.min(maxHp, save.hp + 25);
    Storage.writeSave(save);
    syncTopHud();
    $('ui-dungeon-msg').textContent = 'やくそうで HP が 25 かいふくした！';
  }

  function useMpPotionInDungeon() {
    const maxMp = Data.maxMpForLevel(save.level, save.heroClass, save.shopUpgrades);
    if (save.mpPotions <= 0) { Audio.playSE('cancel'); $('ui-dungeon-msg').textContent = 'まほうのみずを もっていない！'; return; }
    if (save.mp >= maxMp) { Audio.playSE('cancel'); $('ui-dungeon-msg').textContent = 'MP は まんたんだ！'; return; }
    Audio.playSE('heal');
    save.mpPotions -= 1;
    save.mp = Math.min(maxMp, save.mp + 10);
    Storage.writeSave(save);
    syncTopHud();
    $('ui-dungeon-msg').textContent = 'まほうのみずで MP が 10 かいふくした！';
  }

  function openShopModal(source = 'stall') {
    const isPeddler = source === 'peddler';
    $('ui-shop-title').innerHTML = `${isPeddler ? '🎒 ぎょうしょうにん' : '🏪 ダンジョンのおみせ'}（🪙 <span id="ui-shop-gold">${save.gold || 0}</span> G）`;
    $('shop-status').textContent = isPeddler
      ? '『たびの ぎょうしょうにんだよ！ すごい どうぐを もってきたぞ！』'
      : '『いらっしゃい！ ふういんで あつめた ゴールドで おかいもの しよう！』';
    renderShopList();
    openModal('modal-shop');
  }

  function renderShopList() {
    const goldSpan = $('ui-shop-gold');
    if (goldSpan) goldSpan.textContent = save.gold || 0;
    const list = $('shop-list');
    list.innerHTML = '';
    const ups = save.shopUpgrades || { sword: 0, charm: 0, mpring: 0, crown: 0 };

    Data.SHOP_ITEMS.forEach((item) => {
      const row = document.createElement('div');
      row.className = 'shop-item-row';

      let curLv = 0;
      let maxed = false;
      if (item.kind === 'upgrade') {
        curLv = ups[item.id] || 0;
        maxed = curLv >= item.maxLevel;
      } else if (item.id === 'herb') {
        maxed = save.herbs >= item.maxLevel;
      } else if (item.id === 'mppot') {
        maxed = save.mpPotions >= item.maxLevel;
      }

      const price = item.basePrice + item.stepPrice * curLv;
      const canBuy = !maxed && (save.gold || 0) >= price;
      const lvBadge = item.kind === 'upgrade' ? ` [Lv ${curLv} / ${item.maxLevel}]` : '';

      const info = document.createElement('div');
      info.className = 'shop-item-info';
      info.innerHTML = `<strong>${item.name}${lvBadge}</strong><span>${item.desc}</span>`;

      const buyBtn = document.createElement('button');
      buyBtn.type = 'button';
      buyBtn.className = 'fc-btn fc-btn-sm fc-btn-primary';
      buyBtn.textContent = maxed ? 'MAX' : `${price} G`;
      if (!canBuy) buyBtn.style.opacity = '0.45';
      buyBtn.addEventListener('click', () => {
        if (maxed) { Audio.playSE('cancel'); $('shop-status').textContent = 'もう いっぱいです！'; return; }
        if ((save.gold || 0) < price) {
          Audio.playSE('cancel');
          $('shop-status').textContent = 'ゴールドが たりないみたい… モンスターを ふういんして あつめよう！';
          return;
        }
        save.gold -= price;
        if (item.id === 'herb') save.herbs += 1;
        else if (item.id === 'mppot') save.mpPotions += 1;
        else {
          save.shopUpgrades = save.shopUpgrades || { sword: 0, charm: 0, mpring: 0, crown: 0 };
          save.shopUpgrades[item.id] = (save.shopUpgrades[item.id] || 0) + 1;
          if (item.id === 'mpring' || item.id === 'crown') {
            save.hp = Data.maxHpForLevel(save.level, save.heroClass, save.shopUpgrades);
            save.mp = Data.maxMpForLevel(save.level, save.heroClass, save.shopUpgrades);
          }
        }
        Audio.playSE('coin');
        Storage.writeSave(save);
        syncTopHud();
        renderDungeonUI();
        renderShopList();
        $('shop-status').textContent = `『${item.name} を かったよ！ まいどあり！』`;
      });

      row.appendChild(info);
      row.appendChild(buyBtn);
      list.appendChild(row);
    });
  }

  function retreatFromBattle() {
    if (!battle) return;
    Audio.playSE('cancel');
    showDialog('にげる', 'ダンジョンへ もどりますか？', () => {
      stopVoiceInput();
      battle = null;
      switchView('dungeon');
    });
  }

  function showEndingScreen() {
    const caughtCount = Object.keys(save.zukan).length;
    $('ui-ending-summary').textContent =
      `ゆうしゃ LV ${save.level} ／ ふういん ${save.totalWins} かい ／ かいしん ${save.totalCrits} かい\n` +
      `ふういんカードずかん：${caughtCount} / 85 まい\n` +
      `おめでとう！ きみは しんの くくマスター だ！`;
    $('ui-ending-password').textContent = Storage.encodePassword(save);
    switchView('ending');
  }

  // =========================================================
  // Voice Input
  // =========================================================
  function toggleVoiceInput() {
    const SpeechRecognition = global.SpeechRecognition || global.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      showDialog('🎤 おんせい にゅうりょく', 'このブラウザでは おんせいにゅうりょくが つかえません。テンキーで いれてね！');
      return;
    }
    if (isVoiceListening) { stopVoiceInput(); return; }
    try {
      speechRec = new SpeechRecognition();
      speechRec.lang = 'ja-JP';
      speechRec.interimResults = false;
      speechRec.maxAlternatives = 3;
      isVoiceListening = true;
      $('btn-voice').classList.add('active');
      $('btn-voice').textContent = '🎤ききとり';

      speechRec.onresult = (event) => {
        if (!battle || battle.locked || battle.awaitingNext) return;
        for (let i = 0; i < event.results[0].length; i++) {
          const parsed = Data.parseSpokenAnswer(event.results[0][i].transcript);
          if (parsed !== null) {
            battle.input = String(parsed);
            updateAnswerDisplay();
            submitAnswer(parsed);
            break;
          }
        }
      };
      speechRec.onerror = () => stopVoiceInput();
      speechRec.onend = () => {
        if (isVoiceListening && currentView === 'battle') {
          try { speechRec.start(); } catch (_) { stopVoiceInput(); }
        }
      };
      speechRec.start();
    } catch (_) { stopVoiceInput(); }
  }

  function stopVoiceInput() {
    isVoiceListening = false;
    $('btn-voice').classList.remove('active');
    $('btn-voice').textContent = '🎤こえ';
    if (speechRec) {
      try { speechRec.stop(); } catch (_) {}
      speechRec = null;
    }
  }

  // =========================================================
  // Zukan & Password (Save-and-Exit to Title)
  // =========================================================
  function openZukanModal() {
    const entries = Data.getAllZukanEntries();
    const grid = $('zukan-grid');
    grid.innerHTML = '';
    let caught = 0;

    entries.forEach((m) => {
      const rec = save.zukan[m.id];
      if (rec) caught++;
      const card = document.createElement('div');
      card.className = 'zukan-item';
      if (rec) {
        card.classList.add('caught');
        if (rec.bestMs <= 3500) card.classList.add('crown');
      }

      const cvs = document.createElement('canvas');
      cvs.width = 48;
      cvs.height = 48;
      if (rec) {
        Sprites.drawMiniSprite(cvs, m.spriteKey, m.dan, m.subIndex, m.bossType);
      } else {
        const ctx = cvs.getContext('2d');
        ctx.fillStyle = '#182238';
        ctx.fillRect(8, 8, 32, 32);
        ctx.fillStyle = '#586888';
        ctx.font = 'bold 20px monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('?', 24, 25);
      }

      const label = document.createElement('div');
      const star = rec && rec.bestMs <= 3500 ? '👑 ' : '';
      label.textContent = rec ? `${star}${m.name}` : `??? (${m.a} × ${m.b})`;

      const sub = document.createElement('div');
      sub.style.color = '#a6b4d0';
      sub.textContent = rec
        ? `${m.a} × ${m.b} = ${m.answer} (${(rec.bestMs / 1000).toFixed(1)} s)`
        : 'みふういん';

      card.appendChild(cvs);
      card.appendChild(label);
      card.appendChild(sub);
      grid.appendChild(card);
    });

    $('ui-zukan-count').textContent = caught;
    openModal('modal-zukan');
  }

  function openPasswordModal(fromReturnToTitle = false) {
    save.currentDan = selectedDan;
    Storage.writeSave(save);
    $('ui-current-password').textContent = Storage.encodePassword(save);
    $('input-password').value = '';
    $('pw-status').textContent = '';
    if (fromReturnToTitle) {
      $('pw-lead-text').textContent = 'いまの ぼうけんを きろくしたよ！ つぎに あそぶときの じゅもん：';
      $('btn-pw-go-title').classList.remove('hidden');
    } else {
      $('pw-lead-text').textContent = 'いまの ぼうけんの じゅもん：';
      $('btn-pw-go-title').classList.add('hidden');
    }
    openModal('modal-password');
  }

  // =========================================================
  // Animation Loop (Dynamic Full-Viewport Dungeon Canvas)
  // =========================================================
  const titleScratch = [
    { key: 'hero', dan: 1, sub: 1, x: 36 },
    { key: 'slime', dan: 1, sub: 1, x: 112 },
    { key: 'dragon', dan: 9, sub: 9, x: 196 }
  ].map((item) => {
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 64;
    Sprites.drawMiniSprite(c, item.key, item.dan, item.sub, null);
    return { ...item, canvas: c };
  });

  function renderTitleSprites(now) {
    const cvs = $('title-canvas');
    const ctx = cvs.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, cvs.width, cvs.height);
    titleScratch.forEach((s, idx) => {
      const bob = Math.round(Math.sin(now * 0.005 + idx * 1.4) * 5);
      ctx.drawImage(s.canvas, s.x, 16 + bob);
    });
  }

  let lastFrameTs = performance.now();
  function mainLoop(now) {
    const dt = Math.min(100, now - lastFrameTs);
    lastFrameTs = now;

    if (currentView === 'title') {
      renderTitleSprites(now);
    } else if (currentView === 'dungeon' && activeDungeon) {
      const holder = $('dungeon-canvas-holder');
      const cvs = $('dungeon-canvas');
      if (holder && cvs) {
        const hw = Math.max(240, Math.floor(holder.clientWidth));
        const hh = Math.max(180, Math.floor(holder.clientHeight));
        if (cvs.width !== hw || cvs.height !== hh) {
          cvs.width = hw;
          cvs.height = hh;
        }
        const hc = Data.getHeroClass(save.heroClass);
        Sprites.drawDungeon(cvs.getContext('2d'), cvs.width, cvs.height, activeDungeon, hc.spriteKey, now);
      }
    } else if (currentView === 'battle' && battle) {
      ['slashMs', 'popupMs'].forEach((k) => {
        if (battle.fx[k] > 0) battle.fx[k] = Math.max(0, battle.fx[k] - dt);
      });
      battle.enemies.forEach((e) => {
        if (e.hitFlashMs > 0) e.hitFlashMs = Math.max(0, e.hitFlashMs - dt);
        if (e.sealAnimMs > 0) e.sealAnimMs = Math.max(0, e.sealAnimMs - dt);
      });

      if (!battle.locked && !battle.awaitingNext && battle.enemies.some((e) => e.hp > 0)) {
        const elapsedSec = (now - battle.questionStartMs) / 1000;
        const remain = Math.max(0, battle.timeLimit - elapsedSec);
        $('ui-timer-text').textContent = `${remain.toFixed(1)} s`;
        const pct = Math.max(0, Math.min(100, (remain / battle.timeLimit) * 100));
        const bar = $('ui-timer-bar');
        bar.style.width = `${pct}%`;
        bar.style.background = elapsedSec <= battle.critSec ? '#ffe038' : '#38b8ff';
        if (remain <= 0) handleEnemyCounter(true);
      }

      const cvs = $('battle-canvas');
      Sprites.drawBattleScene(cvs.getContext('2d'), cvs.width, cvs.height, {
        dan: battle.dan,
        enemies: battle.enemies,
        isInfinityCastle: battle.isInfinityCastle,
        time: now,
        slashMs: battle.fx.slashMs,
        lastHitIndex: battle.fx.lastHitIndex,
        popupMs: battle.fx.popupMs,
        popupText: battle.fx.popupText,
        popupColor: battle.fx.popupColor,
        lastWasCrit: battle.fx.lastWasCrit
      });
    }

    requestAnimationFrame(mainLoop);
  }

  // =========================================================
  // Events
  // =========================================================
  function bindEvents() {
    $('ui-version').textContent = APP_VERSION;

    $('btn-install').addEventListener('click', () => {
      if (!deferredInstallPrompt) return;
      deferredInstallPrompt.prompt();
      deferredInstallPrompt.userChoice.finally(() => {
        deferredInstallPrompt = null;
        $('btn-install').classList.add('hidden');
      });
    });

    $('btn-mute').addEventListener('click', () => { Audio.toggleMute(); syncTopHud(); });
    $('btn-fullscreen').addEventListener('click', toggleFullscreen);
    $('btn-settings').addEventListener('click', () => { syncTopHud(); openModal('modal-settings'); });

    $('btn-start-game').addEventListener('click', () => {
      Audio.playSE('decide');
      if (!save.heroChosen) {
        selectedDan = 1;
        switchView('charselect');
      } else {
        switchView('dungeon');
      }
    });
    $('btn-choose-char').addEventListener('click', () => {
      Audio.playSE('decide');
      switchView('charselect');
    });
    $('btn-confirm-char').addEventListener('click', () => {
      Audio.playSE('decide');
      save.heroChosen = true;
      save.hp = Data.maxHpForLevel(save.level, save.heroClass, save.shopUpgrades);
      save.mp = Data.maxMpForLevel(save.level, save.heroClass, save.shopUpgrades);
      const needsBlessing = !save.goddessBlessed;
      save.goddessBlessed = true;
      Storage.writeSave(save);
      switchView('dungeon');
      if (needsBlessing) {
        Audio.playSE('goddess');
        showDialog(
          '✨ めがみさまの しゅくふく',
          'めがみさま『ゆうしゃよ、わたしの ひかりの ちからを さずけましょう！\nいちど とおった みちは ずっと あかるく みえるようになりますよ。』'
        );
      }
    });
    $('btn-title-password').addEventListener('click', () => openPasswordModal(false));

    // Dungeon controls
    document.querySelectorAll('.dpad-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const [dx, dy] = btn.dataset.dir.split(',').map(Number);
        moveInDungeon(dx, dy);
      });
    });
    $('dungeon-canvas').addEventListener('click', handleDungeonCanvasTap);
    $('btn-dungeon-herb').addEventListener('click', useHerbInDungeon);
    $('btn-dungeon-mp').addEventListener('click', useMpPotionInDungeon);
    $('btn-weak-train').addEventListener('click', () => { Audio.playSE('decide'); startWeakTraining(); });
    $('btn-open-zukan').addEventListener('click', openZukanModal);
    $('btn-return-title').addEventListener('click', () => openPasswordModal(true));

    // Battle controls
    document.querySelectorAll('.num-key').forEach((btn) => {
      btn.addEventListener('click', () => appendDigit(btn.dataset.num));
    });
    $('btn-key-clear').addEventListener('click', clearInput);
    $('btn-key-enter').addEventListener('click', () => submitAnswer());
    $('btn-use-herb').addEventListener('click', useHerbInBattle);
    $('btn-open-spell').addEventListener('click', openSpellModal);
    $('btn-voice').addEventListener('click', toggleVoiceInput);
    $('btn-retreat').addEventListener('click', retreatFromBattle);

    $('btn-msg-next').addEventListener('click', () => {
      if (battle && battle.awaitingNext && battle.nextCallback) battle.nextCallback();
    });
    $('msg-box').addEventListener('click', () => {
      if (battle && battle.awaitingNext && battle.nextCallback) battle.nextCallback();
    });

    $('btn-ending-map').addEventListener('click', () => {
      Audio.playSE('decide');
      selectedDan = 1;
      activeDungeon = null;
      switchView('dungeon');
    });

    document.querySelectorAll('.modal-close').forEach((btn) => {
      btn.addEventListener('click', () => closeModal(btn.dataset.close));
    });

    $('btn-copy-pw').addEventListener('click', () => {
      const pw = $('ui-current-password').textContent;
      if (navigator.clipboard) navigator.clipboard.writeText(pw).catch(() => {});
      Audio.playSE('decide');
      $('pw-status').textContent = 'じゅもんを コピーしたぞ！';
    });

    $('btn-pw-go-title').addEventListener('click', () => {
      closeModal('modal-password');
      switchView('title');
    });

    $('btn-load-pw').addEventListener('click', () => {
      const parsed = Storage.decodePassword($('input-password').value);
      if (!parsed) {
        Audio.playSE('cancel');
        $('pw-status').textContent = 'じゅもんが ちがうようだ…（ひらがな12もじ）';
        return;
      }
      Object.assign(save, parsed);
      selectedDan = save.currentDan || save.unlockedDan || 1;
      activeDungeon = null;
      save.hp = Data.maxHpForLevel(save.level, save.heroClass, save.shopUpgrades);
      save.mp = Data.maxMpForLevel(save.level, save.heroClass, save.shopUpgrades);
      Storage.writeSave(save);
      Audio.playSE('levelup');
      closeModal('modal-password');
      syncTopHud();
      switchView('dungeon');
      showDialog('✨ ふっかつ せいこう！', `LV ${save.level} の ${Data.getHeroClass(save.heroClass).name} として ${selectedDan} のだんから ふっかつした！`);
    });

    $('btn-setting-mute').addEventListener('click', () => { Audio.toggleMute(); syncTopHud(); });
    $('btn-setting-order').addEventListener('click', () => {
      Audio.playSE('decide');
      save.orderMode = save.orderMode === 'order' ? 'shuffle' : 'order';
      Storage.writeSave(save);
      syncTopHud();
    });
    $('btn-setting-char').addEventListener('click', () => {
      closeModal('modal-settings');
      switchView('charselect');
    });
    $('btn-test-jump').addEventListener('click', () => {
      const val = $('select-test-floor').value;
      closeModal('modal-settings');
      if (val === 'throne') {
        startInfinityCastleSequence();
      } else {
        const dan = parseInt(val, 10) || 1;
        save.heroChosen = true;
        save.goddessBlessed = true;
        enterFloor(dan);
        switchView('dungeon');
      }
    });
    $('btn-reset-save').addEventListener('click', () => {
      showDialog('ほんとうに けしますか？', 'セーブデータを さいしょから に もどします。よろしいですか？', () => {
        save = Storage.resetSave();
        selectedDan = 1;
        activeDungeon = null;
        closeModal('modal-settings');
        syncTopHud();
        switchView('title');
      });
    });

    global.addEventListener('keydown', (e) => {
      if (!$('modal-dialog').classList.contains('hidden')) return;
      if (currentView === 'dungeon') {
        if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') { e.preventDefault(); moveInDungeon(0, -1); }
        else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') { e.preventDefault(); moveInDungeon(0, 1); }
        else if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') { e.preventDefault(); moveInDungeon(-1, 0); }
        else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') { e.preventDefault(); moveInDungeon(1, 0); }
        return;
      }
      if (currentView === 'battle' && battle) {
        if (battle.awaitingNext && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          if (battle.nextCallback) battle.nextCallback();
          return;
        }
        if (e.key >= '0' && e.key <= '9') { e.preventDefault(); appendDigit(e.key); }
        else if (e.key === 'Backspace' || e.key === 'Escape') { e.preventDefault(); clearInput(); }
        else if (e.key === 'Enter') { e.preventDefault(); submitAnswer(); }
      }
    });
  }

  document.addEventListener('DOMContentLoaded', () => {
    initPWAAndGuards();
    bindEvents();
    syncTopHud();
    const eCvs = $('ending-canvas');
    if (eCvs) {
      const ctx = eCvs.getContext('2d');
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(titleScratch[0].canvas, 32, 16);
      ctx.drawImage(titleScratch[1].canvas, 144, 16);
    }
    requestAnimationFrame(mainLoop);
  });
})(window);
