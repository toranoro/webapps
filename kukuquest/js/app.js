/* KUKU QUEST - Main RPG Controller (NetHack Dungeon + Multi-Enemy + Card Sealing) */
(function (global) {
  'use strict';

  const Audio = global.KukuAudio;
  const Sprites = global.KukuSprites;
  const Data = global.KukuData;
  const Dungeon = global.KukuDungeon;
  const Storage = global.KukuStorage;

  const APP_VERSION = '20261213074359';
  const $ = (id) => document.getElementById(id);

  let save = Storage.loadSave();
  let currentView = 'title';
  let selectedDan = Math.min(9, save.unlockedDan || 1);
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
    const maxHp = Data.maxHpForLevel(save.level, save.heroClass);
    const maxMp = Data.maxMpForLevel(save.level, save.heroClass);
    save.hp = Math.min(maxHp, Math.max(0, save.hp));
    save.mp = Math.min(maxMp, Math.max(0, save.mp));

    $('ui-lv').textContent = save.level;
    $('ui-hp-text').textContent = `${save.hp}/${maxHp}`;
    $('ui-hp-bar').style.width = `${Math.round((save.hp / maxHp) * 100)}%`;
    $('ui-mp-text').textContent = `${save.mp}/${maxMp}`;
    $('ui-mp-bar').style.width = `${Math.round((save.mp / maxMp) * 100)}%`;
    $('ui-herbs').textContent = save.herbs;
    $('ui-d-herbs').textContent = save.herbs;
    $('ui-d-mppot').textContent = save.mpPotions;
    $('ui-battle-herbs').textContent = save.herbs;

    const muted = Audio.isMuted();
    $('btn-mute').textContent = muted ? '🔇けす' : '🔊おと';
    $('btn-setting-mute').textContent = muted ? 'OFF' : 'ON';
    $('btn-setting-order').textContent = save.orderMode === 'shuffle' ? 'ランダム' : 'じゅんばん';
    $('btn-setting-unlock').textContent = save.unlockAll ? 'ON' : 'OFF';

    $('btn-choose-char').classList.toggle('hidden', !save.heroChosen);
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
    activeDungeon = Dungeon.createDungeon(dan, save.orderMode);
    const area = Data.getArea(dan);
    $('ui-dungeon-msg').textContent = `${dan}のだん「${area.name}」に はいった！ モンスターに ぶつかると バトルだ！`;
    renderDungeonUI();
  }

  function renderDungeonUI() {
    const area = Data.getArea(selectedDan);
    const hc = Data.getHeroClass(save.heroClass);
    const maxUnlocked = save.unlockAll ? 9 : (save.unlockedDan || 1);
    const caught = Object.keys(save.zukan).length;

    $('ui-dungeon-title').textContent = `${area.dan}のだん：${area.name}`;
    $('ui-map-progress').textContent = `ふういん: ${caught}/84`;
    $('ui-hero-badge').textContent = `${hc.name} (こうげき ${Data.atkForLevel(save.level, save.heroClass)})`;

    const needed = Data.expNeededForLevel(save.level);
    $('ui-exp-text').textContent = `${save.exp}/${needed}`;
    $('ui-exp-bar').style.width = `${Math.min(100, Math.round((save.exp / needed) * 100))}%`;

    const pillsEl = $('dan-pills');
    pillsEl.innerHTML = '';
    for (let d = 1; d <= 9; d++) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'dan-pill';
      if (d === selectedDan) btn.classList.add('selected');
      if (save.clearedDans.includes(d)) btn.classList.add('cleared');
      if (d > maxUnlocked) btn.classList.add('locked');
      btn.textContent = d > maxUnlocked ? `🔒${d}` : `${d}`;
      btn.addEventListener('click', () => {
        if (d > maxUnlocked) {
          Audio.playSE('cancel');
          showDialog('まだ すすめない！', `${d - 1}のだんの ボスを ふういんすると いけるようになるぞ！`);
          return;
        }
        Audio.playSE('decide');
        enterFloor(d);
      });
      pillsEl.appendChild(btn);
    }

    const canInfinity = save.clearedDans.includes(9) || save.infinityCleared || save.unlockAll;
    $('btn-infinity-rush').classList.toggle('hidden', !canInfinity);
    syncTopHud();
  }

  function moveInDungeon(dx, dy) {
    if (currentView !== 'dungeon' || !activeDungeon) return;
    if (!$('modal-dialog').classList.contains('hidden')) return;

    const res = Dungeon.stepPlayer(activeDungeon, dx, dy);
    if (res.type === 'blocked') {
      Audio.playSE('cancel');
      $('ui-dungeon-msg').textContent = 'カベがあって すすめない！';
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
      } else {
        enterFloor(1);
      }
      return;
    }

    Audio.playSE('step');

    if (res.pickup) {
      if (res.pickup.kind === 'chest') {
        Audio.playSE('heal');
        if (res.pickup.reward === 'herb') {
          save.herbs = Math.min(9, save.herbs + 1);
          $('ui-dungeon-msg').textContent = 'たからばこを あけた！ やくそうを 1つ てにいれた！';
        } else {
          save.mpPotions = Math.min(9, save.mpPotions + 1);
          $('ui-dungeon-msg').textContent = 'たからばこを あけた！ まほうのみずを 1つ てにいれた！';
        }
        Storage.writeSave(save);
        syncTopHud();
      } else if (res.pickup.kind === 'spring') {
        Audio.playSE('heal');
        save.hp = Data.maxHpForLevel(save.level, save.heroClass);
        save.mp = Data.maxMpForLevel(save.level, save.heroClass);
        Storage.writeSave(save);
        syncTopHud();
        $('ui-dungeon-msg').textContent = 'せいれいの いずみだ！ HPと MPが ぜんかいふくした！';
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
    const clickX = (e.clientX - rect.left) / rect.width;
    const clickY = (e.clientY - rect.top) / rect.height;

    const tileW = Math.floor(cvs.width / activeDungeon.cols);
    const tileH = Math.floor(cvs.height / activeDungeon.rows);
    const tile = Math.max(12, Math.min(tileW, tileH));
    const ox = Math.floor((cvs.width - tile * activeDungeon.cols) / 2);
    const oy = Math.floor((cvs.height - tile * activeDungeon.rows) / 2);

    const heroNormX = (ox + (activeDungeon.playerX + 0.5) * tile) / cvs.width;
    const heroNormY = (oy + (activeDungeon.playerY + 0.5) * tile) / cvs.height;
    const dx = clickX - heroNormX;
    const dy = clickY - heroNormY;

    if (Math.abs(dx) < 0.02 && Math.abs(dy) < 0.02) return;
    if (Math.abs(dx) > Math.abs(dy)) {
      moveInDungeon(dx > 0 ? 1 : -1, 0);
    } else {
      moveInDungeon(0, dy > 0 ? 1 : -1);
    }
  }

  // =========================================================
  // Battle System (Multi-Enemy + Card Sealing + Goddess Rescue)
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

  function startDungeonEncounter(monsterGroup) {
    const dan = monsterGroup.dan;
    const area = Data.getArea(dan);

    // Floor 9 Boss triggers Infinity Castle 3-Boss Climax!
    if (dan === 9 && monsterGroup.isBoss) {
      startInfinityCastleSequence(monsterGroup.uid);
      return;
    }

    const enemies = monsterGroup.subIndices.map((sub) => {
      const m = Data.getMonster(dan, sub);
      m.hitFlashMs = 0;
      m.sealAnimMs = 0;
      return m;
    });

    const hc = Data.getHeroClass(save.heroClass);
    let timeLimit = area.timeLimit + (enemies.length - 1) * 1.5;
    if (area.gimmick === 'shorten' && Math.random() < 0.35) {
      timeLimit = Math.max(7.5, timeLimit - 1.5);
    }

    battle = {
      mode: 'dungeon',
      groupUid: monsterGroup.uid,
      isFloorBoss: monsterGroup.isBoss,
      dan,
      area,
      enemies,
      input: '',
      awaitingNext: false,
      nextCallback: null,
      locked: false,
      questionStartMs: 0,
      timeLimit,
      critSec: area.critSec + hc.critBonus,
      isInfinityCastle: false,
      infinityPhaseIndex: 0,
      fx: {
        slashMs: 0,
        lastHitIndex: 0,
        popupMs: 0,
        popupText: '',
        popupColor: '#ffe848',
        lastWasCrit: false
      }
    };

    switchView('battle');
    const names = enemies.map((e) => (e.isAreaBoss ? `👑${e.name}` : e.name)).join('・');
    $('ui-battle-stage').textContent = `${dan}のだん`;
    $('ui-enemy-name').textContent = enemies.length > 1 ? `${enemies.length}たいの むれ！` : names;
    Audio.playBGM(monsterGroup.isBoss ? 'boss' : 'battle');

    setBattleMessage(
      enemies.length > 1
        ? `${names} たちが あらわれた！ どこからでも こたえを ぶつけよう！`
        : `${names} が あらわれた！`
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
      const m = Data.getMonster(p.a, p.b);
      m.exp = Math.round(m.exp * 1.5);
      m.hitFlashMs = 0;
      m.sealAnimMs = 0;
      return m;
    });

    const hc = Data.getHeroClass(save.heroClass);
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
      critSec: 3.3 + hc.critBonus,
      isInfinityCastle: false,
      fx: { slashMs: 0, lastHitIndex: 0, popupMs: 0, popupText: '', popupColor: '#ffe848', lastWasCrit: false }
    };

    switchView('battle');
    $('ui-battle-stage').textContent = 'しゅくてき とっくん';
    $('ui-enemy-name').textContent = enemies.map((e) => e.name).join('・');
    Audio.playBGM('boss');
    setBattleMessage('しゅくてきが たちふさがる！ けいけんち 1.5ばい！');
    refreshBattleUI();
  }

  function startInfinityCastleSequence(groupUid = null) {
    const hc = Data.getHeroClass(save.heroClass);
    battle = {
      mode: 'infinity',
      groupUid,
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
      critSec: 3.2 + hc.critBonus,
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

    $('ui-battle-stage').textContent = `むげんじょう ${boss.phase}/3`;
    $('ui-enemy-name').textContent = boss.name;
    $('ui-question-expr').textContent = '??? × ??? =';
    $('ui-answer-display').textContent = '...';
    updateTotalEnemyHpUI();

    battle.timeLimit = boss.timeLimit;
    battle.critSec = boss.critSec + hc.critBonus;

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

  function refreshBattleUI() {
    if (!battle) return;
    const living = battle.enemies.filter((e) => e.hp > 0);
    if (living.length === 1) {
      $('ui-question-expr').textContent = `${living[0].a} × ${living[0].b} =`;
    } else if (living.length > 1) {
      $('ui-question-expr').textContent = living.map((e) => `${e.a}×${e.b}`).join(' / ');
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
    $('ui-enemy-hp-text').textContent = `${cur}/${max}`;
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

  function submitAnswer(overrideVal = null) {
    if (!battle || battle.locked || battle.awaitingNext) return;
    const raw = overrideVal !== null ? String(overrideVal) : battle.input;
    if (!raw) return;

    const val = parseInt(raw, 10);
    const elapsedMs = performance.now() - battle.questionStartMs;
    const elapsedSec = elapsedMs / 1000;
    const isCrit = elapsedSec <= battle.critSec;

    // Match ANY living monster whose answer equals val! ("どこからでも応えを入力してぶつける")
    const targetIdx = battle.enemies.findIndex((e) => e.hp > 0 && e.answer === val);

    battle.locked = true;

    if (targetIdx !== -1) {
      const target = battle.enemies[targetIdx];
      Storage.recordResult(save, `${target.a}x${target.b}`, Math.round(elapsedMs), true, isCrit);

      let dmg;
      if (target.isInfinityBoss) {
        dmg = isCrit ? 2 : 1;
      } else {
        const heroAtk = Data.atkForLevel(save.level, save.heroClass);
        if (isCrit) {
          dmg = Math.max(target.maxHp, heroAtk * 2);
        } else if (battle.area.gimmick === 'armor') {
          dmg = Math.max(8, Math.round(heroAtk * 0.55));
        } else {
          dmg = heroAtk;
        }
      }

      target.hp = Math.max(0, target.hp - dmg);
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

      // Check if this monster's HP hit 0 -> Card Throw Sealing!
      if (target.hp <= 0) {
        target.sealAnimMs = 550;
        Audio.playSE('card');
        Storage.recordZukan(save, target.id, Math.round(elapsedMs), true);
        save.totalWins += 1;
        const healBonus = battle.area.gimmick === 'heal' && !target.isInfinityBoss ? 6 : 0;
        if (healBonus) {
          save.hp = Math.min(Data.maxHpForLevel(save.level, save.heroClass), save.hp + healBonus);
        }
        const leveledUp = grantExp(target.exp);
        Storage.writeSave(save);
        syncTopHud();

        const allSealed = battle.enemies.every((e) => e.hp <= 0);
        const prefix = isCrit ? 'かいしんの いちげき！ ' : '';
        const healMsg = healBonus ? ' いずみの ちからで HP6 かいふく！' : '';
        setBattleMessage(
          `${prefix}ふういんカードを なげた！ ${target.name} を ふういんした！ (+${target.exp}EXP)${healMsg}`,
          false,
          () => {
            if (leveledUp) {
              Audio.playSE('levelup');
              setBattleMessage(`レベルアップ！ LV ${save.level} になった！ HPと MPが ぜんかいふく！`);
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
            refreshBattleUI();
          }
        }, leveledUp ? 1600 : 950);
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

    // Hero HP reaches 0 -> Faints (きぜつ) & Goddess rescues back to start tile!
    if (save.hp <= 0) {
      setBattleMessage(`ゆうしゃは きぜつしてしまった…！！`);
      setTimeout(() => {
        Audio.playSE('goddess');
        save.hp = Data.maxHpForLevel(save.level, save.heroClass);
        save.mp = Data.maxMpForLevel(save.level, save.heroClass);
        Storage.writeSave(save);
        if (activeDungeon) {
          Dungeon.respawnAtGoddess(activeDungeon);
        }
        battle = null;
        showDialog(
          '✨ めがみさまの おたすけ',
          'きぜつしてしまった ゆうしゃを\nめがみさまが もとの いちまで もどしてくれた！\n（HPと MPが ぜんかいふく した！）',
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

    const hint = living.map((e) => `${e.a}×${e.b}`).join(' / ');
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
      save.hp = Data.maxHpForLevel(save.level, save.heroClass);
      save.mp = Data.maxMpForLevel(save.level, save.heroClass);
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
          if (activeDungeon && battle.groupUid) {
            Dungeon.removeMonster(activeDungeon, battle.groupUid);
          }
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
      if (activeDungeon && battle.groupUid) {
        Dungeon.removeMonster(activeDungeon, battle.groupUid);
      }
      if (wasBoss) {
        Audio.playSE('clear');
        if (!save.clearedDans.includes(dan)) save.clearedDans.push(dan);
        if (dan >= save.unlockedDan && dan < 9) save.unlockedDan = dan + 1;
        save.herbs = Math.min(9, save.herbs + 2);
        save.mpPotions = Math.min(9, save.mpPotions + 1);
        Storage.writeSave(save);
        const titleEarned = battle.area.title;
        battle = null;
        showDialog(
          `🎉 ${dan}のだん ボスを ふういん！`,
          `「${titleEarned}」の しょうごうを もらった！\nかいだん（▶）が ひらいて つぎの だんへ すすめるぞ！`,
          () => switchView('dungeon')
        );
      } else {
        battle = null;
        switchView('dungeon');
        $('ui-dungeon-msg').textContent = 'モンスターを カードに ふういんした！ 先へ すすもう！';
      }
      return;
    }

    // Weak training
    battle = null;
    showDialog('🔥 しゅくてき とっくん カンリョウ！', 'にがてな くくを ぜんぶ ふういんしたぞ！', () => switchView('dungeon'));
  }

  // =========================================================
  // MP Spells & Items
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
      const maxHp = Data.maxHpForLevel(save.level, save.heroClass);
      save.hp = Math.min(maxHp, save.hp + 30);
      Storage.writeSave(save);
      syncTopHud();
      setBattleMessage('ホイミを となえた！ HPが 30 かいふくした！');
    } else if (sp.id === 'timestop') {
      battle.questionStartMs = performance.now();
      battle.timeLimit += 3.0;
      setBattleMessage('ストップを となえた！ じかんが のびたぞ！');
    } else if (sp.id === 'fire') {
      battle.locked = true;
      const fireDmg = save.heroClass === 'mage' ? 18 : 12;
      battle.fx.popupMs = 950;
      battle.fx.popupText = `メラバーン！ -${fireDmg}`;
      battle.fx.popupColor = '#ff8830';
      triggerFlashAndShake(true, true);

      let anySealed = false;
      battle.enemies.forEach((e) => {
        if (e.hp > 0) {
          const d = e.isInfinityBoss ? 1 : fireDmg;
          e.hp = Math.max(0, e.hp - d);
          e.hitFlashMs = 200;
          if (e.hp <= 0) {
            e.sealAnimMs = 550;
            anySealed = true;
            Storage.recordZukan(save, e.id, 3000, true);
            save.totalWins += 1;
            grantExp(e.exp);
          }
        }
      });
      if (anySealed) Audio.playSE('card');
      Storage.writeSave(save);
      syncTopHud();
      updateTotalEnemyHpUI();

      const allSealed = battle.enemies.every((e) => e.hp <= 0);
      setBattleMessage('メラバーン！ ほのおが てき ぜんたいを つつみこんだ！');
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
    const maxHp = Data.maxHpForLevel(save.level, save.heroClass);
    if (save.herbs <= 0) {
      Audio.playSE('cancel');
      setBattleMessage('やくそうを もっていない！');
      return;
    }
    if (save.hp >= maxHp) {
      Audio.playSE('cancel');
      setBattleMessage('HPは すでに まんたんだ！');
      return;
    }
    Audio.playSE('heal');
    save.herbs -= 1;
    save.hp = Math.min(maxHp, save.hp + 25);
    Storage.writeSave(save);
    syncTopHud();
    setBattleMessage('やくそうを つかった！ HPが 25 かいふくした！');
  }

  function useHerbInDungeon() {
    const maxHp = Data.maxHpForLevel(save.level, save.heroClass);
    if (save.herbs <= 0) {
      Audio.playSE('cancel');
      $('ui-dungeon-msg').textContent = 'やくそうを もっていない！';
      return;
    }
    if (save.hp >= maxHp) {
      Audio.playSE('cancel');
      $('ui-dungeon-msg').textContent = 'HPは まんたんだ！';
      return;
    }
    Audio.playSE('heal');
    save.herbs -= 1;
    save.hp = Math.min(maxHp, save.hp + 25);
    Storage.writeSave(save);
    syncTopHud();
    $('ui-dungeon-msg').textContent = 'やくそうで HPが 25 かいふくした！';
  }

  function useMpPotionInDungeon() {
    const maxMp = Data.maxMpForLevel(save.level, save.heroClass);
    if (save.mpPotions <= 0) {
      Audio.playSE('cancel');
      $('ui-dungeon-msg').textContent = 'まほうのみずを もっていない！';
      return;
    }
    if (save.mp >= maxMp) {
      Audio.playSE('cancel');
      $('ui-dungeon-msg').textContent = 'MPは まんたんだ！';
      return;
    }
    Audio.playSE('heal');
    save.mpPotions -= 1;
    save.mp = Math.min(maxMp, save.mp + 10);
    Storage.writeSave(save);
    syncTopHud();
    $('ui-dungeon-msg').textContent = 'まほうのみずで MPが 10 かいふくした！';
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
      `ゆうしゃ LV ${save.level} ／ ふういん ${save.totalWins}かい ／ かいしん ${save.totalCrits}かい\n` +
      `ふういんカードずかん：${caughtCount} / 84 まい\n` +
      `いつでも「🏯むげんじょう」に さいちょうせん できるぞ！`;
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
    if (isVoiceListening) {
      stopVoiceInput();
      return;
    }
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
    } catch (_) {
      stopVoiceInput();
    }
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
  // Zukan & Password Modals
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
      const star = rec && rec.bestMs <= 3500 ? '👑' : '';
      label.textContent = rec ? `${star}${m.name}` : `??? (${m.a}×${m.b})`;

      const sub = document.createElement('div');
      sub.style.color = '#a6b4d0';
      sub.textContent = rec
        ? `${m.a}×${m.b}=${m.answer} (${(rec.bestMs / 1000).toFixed(1)}s)`
        : 'みふういん';

      card.appendChild(cvs);
      card.appendChild(label);
      card.appendChild(sub);
      grid.appendChild(card);
    });

    $('ui-zukan-count').textContent = caught;
    openModal('modal-zukan');
  }

  function openPasswordModal() {
    $('ui-current-password').textContent = Storage.encodePassword(save);
    $('input-password').value = '';
    $('pw-status').textContent = '';
    openModal('modal-password');
  }

  // =========================================================
  // Animation Loop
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
      const cvs = $('dungeon-canvas');
      const hc = Data.getHeroClass(save.heroClass);
      Sprites.drawDungeon(cvs.getContext('2d'), cvs.width, cvs.height, activeDungeon, hc.spriteKey, now);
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
        $('ui-timer-text').textContent = `${remain.toFixed(1)}s`;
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
      save.hp = Data.maxHpForLevel(save.level, save.heroClass);
      save.mp = Data.maxMpForLevel(save.level, save.heroClass);
      Storage.writeSave(save);
      switchView('dungeon');
    });
    $('btn-title-password').addEventListener('click', openPasswordModal);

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
    $('btn-new-floor').addEventListener('click', () => {
      Audio.playSE('decide');
      enterFloor(selectedDan);
    });
    $('btn-weak-train').addEventListener('click', () => { Audio.playSE('decide'); startWeakTraining(); });
    $('btn-infinity-rush').addEventListener('click', () => { Audio.playSE('decide'); startInfinityCastleSequence(); });
    $('btn-open-zukan').addEventListener('click', openZukanModal);
    $('btn-open-password').addEventListener('click', openPasswordModal);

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

    $('btn-ending-map').addEventListener('click', () => { Audio.playSE('decide'); switchView('dungeon'); });

    document.querySelectorAll('.modal-close').forEach((btn) => {
      btn.addEventListener('click', () => closeModal(btn.dataset.close));
    });

    $('btn-copy-pw').addEventListener('click', () => {
      const pw = $('ui-current-password').textContent;
      if (navigator.clipboard) navigator.clipboard.writeText(pw).catch(() => {});
      Audio.playSE('decide');
      $('pw-status').textContent = 'じゅもんを コピーしたぞ！';
    });

    $('btn-load-pw').addEventListener('click', () => {
      const parsed = Storage.decodePassword($('input-password').value);
      if (!parsed) {
        Audio.playSE('cancel');
        $('pw-status').textContent = 'じゅもんが ちがうようだ…（ひらがな12もじ）';
        return;
      }
      Object.assign(save, parsed);
      save.hp = Data.maxHpForLevel(save.level, save.heroClass);
      save.mp = Data.maxMpForLevel(save.level, save.heroClass);
      Storage.writeSave(save);
      Audio.playSE('levelup');
      closeModal('modal-password');
      syncTopHud();
      switchView('dungeon');
      showDialog('✨ ふっかつ せいこう！', `LV ${save.level} の ${Data.getHeroClass(save.heroClass).name} として ふっかつした！`);
    });

    $('btn-setting-mute').addEventListener('click', () => { Audio.toggleMute(); syncTopHud(); });
    $('btn-setting-order').addEventListener('click', () => {
      Audio.playSE('decide');
      save.orderMode = save.orderMode === 'order' ? 'shuffle' : 'order';
      Storage.writeSave(save);
      syncTopHud();
    });
    $('btn-setting-unlock').addEventListener('click', () => {
      Audio.playSE('decide');
      save.unlockAll = !save.unlockAll;
      Storage.writeSave(save);
      syncTopHud();
      if (currentView === 'dungeon') renderDungeonUI();
    });
    $('btn-setting-char').addEventListener('click', () => {
      closeModal('modal-settings');
      switchView('charselect');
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

    // PC Keyboard shortcuts (Dungeon movement + Battle input)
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
