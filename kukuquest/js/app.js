/* KUKU QUEST - Main Game Controller */
(function (global) {
  'use strict';

  const Audio = global.KukuAudio;
  const Sprites = global.KukuSprites;
  const Data = global.KukuData;
  const Storage = global.KukuStorage;

  const APP_VERSION = '20261212212818';

  // DOM helpers
  const $ = (id) => document.getElementById(id);

  // State
  let save = Storage.loadSave();
  let currentView = 'title';
  let selectedDan = Math.min(9, save.unlockedDan || 1);
  let deferredInstallPrompt = null;
  let animFrameId = null;

  // Battle runtime state
  let battle = null;
  let typewriterTimer = null;
  let speechRec = null;
  let isVoiceListening = false;

  // =========================================================
  // PWA, Cache Cleanup, Fullscreen & Touch/Zoom Prevention
  // =========================================================
  function initPWAAndGuards() {
    if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
      navigator.serviceWorker.register(`./sw.js?v=${APP_VERSION}`).then((reg) => {
        reg.update().catch(() => {});
      }).catch(() => {});
    }

    if ('caches' in global) {
      caches.keys().then((keys) => {
        keys.forEach((k) => caches.delete(k));
      }).catch(() => {});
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

    // Prevent pinch zoom, double-tap zoom, and background scrolling on iOS/Android
    ['gesturestart', 'gesturechange', 'gestureend'].forEach((evt) => {
      document.addEventListener(evt, (e) => e.preventDefault(), { passive: false });
    });

    document.addEventListener('touchstart', (e) => {
      Audio.unlock();
      if (e.touches && e.touches.length > 1) {
        e.preventDefault();
      }
    }, { passive: false });

    document.addEventListener('touchmove', (e) => {
      const scrollable = e.target && e.target.closest ? e.target.closest('.scrollable-modal-body, .title-card') : null;
      if (!scrollable) {
        e.preventDefault();
      }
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
        showDialog('全画面表示', 'このブラウザでは全画面APIが制限されています。ブラウザメニューの「ホーム画面に追加」や「アプリをインストール」をお試しください。');
      });
    } else {
      showDialog(
        '📱 全画面表示について',
        'iPad / iPhone の Safari では、画面の共有ボタン［□↑］から\n「ホーム画面に追加」を選ぶと、アドレスバーのない全画面アプリとして遊べます！'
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

    if (onConfirm) {
      cancelBtn.classList.remove('hidden');
    } else {
      cancelBtn.classList.add('hidden');
    }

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
  // View Switching & Top HUD Sync
  // =========================================================
  function syncTopHud() {
    const maxHp = Data.maxHpForLevel(save.level);
    save.hp = Math.min(maxHp, Math.max(0, save.hp));
    $('ui-lv').textContent = save.level;
    $('ui-hp-text').textContent = `${save.hp}/${maxHp}`;
    $('ui-hp-bar').style.width = `${Math.round((save.hp / maxHp) * 100)}%`;
    $('ui-herbs').textContent = save.herbs;
    $('ui-battle-herbs').textContent = save.herbs;

    const muted = Audio.isMuted();
    $('btn-mute').textContent = muted ? '🔇消音' : '🔊おと';
    $('btn-setting-mute').textContent = muted ? 'OFF（消音）' : 'ON';
    $('btn-setting-unlock').textContent = save.unlockAll ? 'ON' : 'OFF';
  }

  function switchView(viewName) {
    currentView = viewName;
    document.querySelectorAll('.view').forEach((v) => v.classList.remove('active'));
    $(`view-${viewName}`).classList.add('active');

    if (viewName === 'title') {
      Audio.playBGM('title');
    } else if (viewName === 'map') {
      renderMapUI();
      Audio.playBGM('map');
    } else if (viewName === 'ending') {
      Audio.playBGM('ending');
    }
    syncTopHud();
  }

  // =========================================================
  // World Map Rendering & Controls
  // =========================================================
  function renderMapUI() {
    const maxUnlocked = save.unlockAll ? 9 : (save.unlockedDan || 1);
    if (selectedDan > maxUnlocked) selectedDan = maxUnlocked;

    $('ui-map-progress').textContent = `クリア: ${save.clearedDans.length}/9`;

    // Pills 1..9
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
          showDialog('まだすすめない！', `${d - 1}の段の 島を クリアすると 解放されるぞ！`);
          return;
        }
        Audio.playSE('cursor');
        selectedDan = d;
        renderMapUI();
      });
      pillsEl.appendChild(btn);
    }

    const area = Data.getArea(selectedDan);
    $('ui-area-dan').textContent = `${area.dan}の段`;
    $('ui-area-title').textContent = `${area.name}（${area.islandName}）`;
    $('ui-area-tribe').textContent = area.tribe;
    $('ui-area-gimmick').textContent = area.gimmickDesc;

    const needed = Data.expNeededForLevel(save.level);
    $('ui-exp-text').textContent = `${save.exp}/${needed}`;
    $('ui-exp-bar').style.width = `${Math.min(100, Math.round((save.exp / needed) * 100))}%`;

    Sprites.drawMiniSprite($('area-preview-canvas'), area.spriteKey, area.dan, 9, null);

    $('btn-mode-order').classList.toggle('active', save.orderMode === 'order');
    $('btn-mode-shuffle').classList.toggle('active', save.orderMode === 'shuffle');

    // Show Infinity Castle shortcut once Area 9 is cleared or unlockAll is active
    const canInfinity = save.clearedDans.includes(9) || save.infinityCleared || save.unlockAll;
    $('btn-infinity-rush').classList.toggle('hidden', !canInfinity);
  }

  function handleMapCanvasClick(e) {
    const canvas = $('map-canvas');
    const rect = canvas.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width;
    const ny = (e.clientY - rect.top) / rect.height;

    const coords = [
      [0.14, 0.78], [0.29, 0.62], [0.18, 0.36],
      [0.42, 0.24], [0.48, 0.56], [0.64, 0.78],
      [0.72, 0.44], [0.62, 0.18], [0.86, 0.26]
    ];

    let bestDan = null;
    let bestDist = 0.13;
    coords.forEach(([cx, cy], idx) => {
      const dist = Math.hypot(nx - cx, ny - cy);
      if (dist < bestDist) {
        bestDist = dist;
        bestDan = idx + 1;
      }
    });

    if (bestDan) {
      const maxUnlocked = save.unlockAll ? 9 : (save.unlockedDan || 1);
      if (bestDan > maxUnlocked) {
        Audio.playSE('cancel');
        showDialog('まだすすめない！', `${bestDan - 1}の段を クリアすると 解放されるぞ！`);
        return;
      }
      Audio.playSE('cursor');
      selectedDan = bestDan;
      renderMapUI();
    }
  }

  // =========================================================
  // Battle System & Infinity Castle Climax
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
    }, 24);
  }

  function startAreaBattle(dan) {
    const area = Data.getArea(dan);
    const list = [];
    for (let b = 1; b <= 8; b++) list.push(b);
    if (save.orderMode === 'shuffle') {
      for (let i = list.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [list[i], list[j]] = [list[j], list[i]];
      }
    }
    // 9th encounter: for Dan 9, triggers the Infinity Castle 3-Boss Climax!
    list.push(9);

    save.hp = Data.maxHpForLevel(save.level);
    Storage.writeSave(save);

    battle = {
      mode: 'area', // 'area' | 'weak' | 'infinity'
      dan,
      area,
      queue: list,
      qIndex: 0,
      input: '',
      awaitingNext: false,
      nextCallback: null,
      locked: false,
      enemy: null,
      questionStartMs: 0,
      timeLimit: area.timeLimit,
      critSec: area.critSec,
      isInfinityCastle: false,
      infinityPhaseIndex: 0,
      infinityHitIndex: 0,
      fx: {
        shakeMs: 0,
        flashMs: 0,
        slashMs: 0,
        popupMs: 0,
        popupText: '',
        popupColor: '#ffe848',
        lastWasCrit: false,
        enemyDefeated: false
      }
    };

    switchView('battle');
    spawnCurrentEncounter();
  }

  function startWeakTraining() {
    const weak = Storage.getWeakProblems(save, 9);
    if (weak.length === 0) {
      showDialog('宿敵が まだ いません', 'バトルで まちがえたり じかんがかかった 九九が ここに とうろくされるぞ！');
      return;
    }

    save.hp = Data.maxHpForLevel(save.level);
    battle = {
      mode: 'weak',
      dan: weak[0].a,
      area: Data.getArea(weak[0].a),
      queue: weak,
      qIndex: 0,
      input: '',
      awaitingNext: false,
      nextCallback: null,
      locked: false,
      enemy: null,
      questionStartMs: 0,
      timeLimit: 10.0,
      critSec: 3.2,
      isInfinityCastle: false,
      fx: { shakeMs: 0, flashMs: 0, slashMs: 0, popupMs: 0, popupText: '', popupColor: '#ffe848', lastWasCrit: false, enemyDefeated: false }
    };

    switchView('battle');
    spawnCurrentEncounter();
  }

  function startInfinityCastleDirect() {
    save.hp = Data.maxHpForLevel(save.level);
    battle = {
      mode: 'infinity',
      dan: 9,
      area: Data.getArea(9),
      queue: [9],
      qIndex: 0,
      input: '',
      awaitingNext: false,
      nextCallback: null,
      locked: false,
      enemy: null,
      questionStartMs: 0,
      timeLimit: 9.0,
      critSec: 3.0,
      isInfinityCastle: true,
      infinityPhaseIndex: 0,
      infinityHitIndex: 0,
      fx: { shakeMs: 0, flashMs: 0, slashMs: 0, popupMs: 0, popupText: '', popupColor: '#ffe848', lastWasCrit: false, enemyDefeated: false }
    };
    switchView('battle');
    triggerInfinityCastleIntro(0);
  }

  function spawnCurrentEncounter() {
    if (!battle) return;
    battle.input = '';
    battle.awaitingNext = false;
    battle.locked = false;
    battle.fx.enemyDefeated = false;
    $('btn-msg-next').classList.add('hidden');
    updateAnswerDisplay();

    if (battle.mode === 'area') {
      const sub = battle.queue[battle.qIndex];
      // Dan 9 final battle -> Confronting Maou warps into Infinity Castle!
      if (battle.dan === 9 && sub === 9 && !battle.isInfinityCastle) {
        battle.isInfinityCastle = true;
        battle.infinityPhaseIndex = 0;
        triggerInfinityCastleIntro(0);
        return;
      }

      const m = Data.getMonster(battle.dan, sub);
      battle.enemy = m;
      battle.timeLimit = battle.area.timeLimit;
      if (battle.area.gimmick === 'shorten' && Math.random() < 0.4) {
        battle.timeLimit = Math.max(7.0, battle.area.timeLimit - 1.5);
      }
      battle.critSec = battle.area.critSec;

      $('ui-battle-stage').textContent = `${battle.dan}の段 (${battle.qIndex + 1}/9)`;
      $('ui-enemy-name').textContent = m.isAreaBoss ? `👑 ${m.name}` : m.name;
      Audio.playBGM(m.isAreaBoss ? 'boss' : 'battle');

      const intro = m.isAreaBoss
        ? `エリアボス ${m.name} が あらわれた！！`
        : `${m.name} が あらわれた！`;
      setBattleMessage(intro);
      startQuestionTimer();
    } else if (battle.mode === 'weak') {
      const item = battle.queue[battle.qIndex];
      const m = Data.getMonster(item.a, item.b);
      m.exp = Math.round(m.exp * 1.5);
      battle.dan = item.a;
      battle.area = Data.getArea(item.a);
      battle.enemy = m;
      battle.timeLimit = 10.0;
      battle.critSec = 3.2;

      $('ui-battle-stage').textContent = `宿敵とっくん (${battle.qIndex + 1}/${battle.queue.length})`;
      $('ui-enemy-name').textContent = `🔥宿敵 ${m.name}`;
      Audio.playBGM('boss');
      setBattleMessage(`宿敵 ${m.name} が たちふさがる！ けいけんち1.5ばい！`);
      startQuestionTimer();
    }
  }

  function triggerInfinityCastleIntro(phaseIdx) {
    const boss = Data.INFINITY_BOSSES[phaseIdx];
    battle.infinityPhaseIndex = phaseIdx;
    battle.infinityHitIndex = 0;
    battle.locked = true;
    battle.fx.enemyDefeated = false;

    if (phaseIdx === 0) {
      Audio.playSE('warp');
      triggerFlashAndShake(true, true);
    } else {
      Audio.playSE('warp');
      triggerFlashAndShake(false, true);
    }
    Audio.playBGM('infinity');

    battle.enemy = {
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
      isInfinityBoss: true
    };

    $('ui-battle-stage').textContent = `無限城 Phase ${boss.phase}/3`;
    $('ui-enemy-name').textContent = boss.name;
    $('ui-question-expr').textContent = '??? × ??? =';
    $('ui-answer-display').textContent = '...';
    updateEnemyHpUI();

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
    const pool = boss.questionsPool;
    const weak = Storage.getWeakProblems(save, 4);
    let a, b;
    if (weak.length > 0 && Math.random() < 0.35) {
      const pick = weak[Math.floor(Math.random() * weak.length)];
      a = pick.a;
      b = pick.b;
    } else {
      const pick = pool[Math.floor(Math.random() * pool.length)];
      a = pick[0];
      b = pick[1];
    }
    battle.enemy.a = a;
    battle.enemy.b = b;
    battle.enemy.answer = a * b;
    battle.timeLimit = boss.timeLimit;
    battle.critSec = boss.critSec;
    battle.input = '';
    updateAnswerDisplay();
    setBattleMessage(`${boss.subtitle} ${boss.name} の こうげきが せまる！`);
    startQuestionTimer();
  }

  function startQuestionTimer() {
    battle.questionStartMs = performance.now();
    $('ui-question-expr').textContent = `${battle.enemy.a} × ${battle.enemy.b} =`;
    const critPct = Math.max(8, Math.min(90, 100 - (battle.critSec / battle.timeLimit) * 100));
    $('ui-timer-crit-mark').style.left = `${critPct}%`;
    updateEnemyHpUI();
  }

  function updateEnemyHpUI() {
    if (!battle || !battle.enemy) return;
    const e = battle.enemy;
    $('ui-enemy-hp-text').textContent = `${Math.max(0, e.hp)}/${e.maxHp}`;
    $('ui-enemy-hp-bar').style.width = `${Math.max(0, Math.round((e.hp / e.maxHp) * 100))}%`;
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
    const e = battle.enemy;
    const elapsedMs = performance.now() - battle.questionStartMs;
    const elapsedSec = elapsedMs / 1000;
    const isCorrect = val === e.answer;
    const isCrit = isCorrect && elapsedSec <= battle.critSec;

    battle.locked = true;
    const factKey = `${e.a}x${e.b}`;
    Storage.recordResult(save, factKey, Math.round(elapsedMs), isCorrect, isCrit);

    if (isCorrect) {
      let dmg;
      if (e.isInfinityBoss) {
        dmg = isCrit ? 2 : 1;
      } else {
        const heroAtk = Data.atkForLevel(save.level);
        if (isCrit) {
          dmg = Math.max(e.maxHp, heroAtk * 2);
        } else if (battle.area.gimmick === 'armor') {
          dmg = Math.max(8, Math.round(heroAtk * 0.55));
        } else {
          dmg = heroAtk;
        }
      }

      e.hp = Math.max(0, e.hp - dmg);
      updateEnemyHpUI();

      battle.fx.slashMs = 260;
      battle.fx.flashMs = isCrit ? 180 : 90;
      battle.fx.shakeMs = isCrit ? 260 : 120;
      battle.fx.lastWasCrit = isCrit;
      battle.fx.popupMs = 900;
      battle.fx.popupText = isCrit ? `かいしん！ -${dmg}` : `-${dmg}`;
      battle.fx.popupColor = isCrit ? '#ffe848' : '#ffffff';

      if (isCrit) {
        save.totalCrits += 1;
        Audio.playSE('crit');
        triggerFlashAndShake(true, true);
      } else {
        Audio.playSE('attack');
      }

      if (e.hp <= 0) {
        // Enemy defeated!
        battle.fx.enemyDefeated = true;
        Storage.recordZukan(save, e.id, Math.round(elapsedMs), true);
        save.totalWins += 1;

        const msgPrefix = isCrit ? 'かいしんの いちげき！！ ' : '';
        const healTxt = battle.area.gimmick === 'heal' && !e.isInfinityBoss
          ? ' 精霊の泉で HPが 6 かいふく！'
          : '';
        if (healTxt) {
          save.hp = Math.min(Data.maxHpForLevel(save.level), save.hp + 6);
        }

        const leveledUp = grantExp(e.exp);
        Storage.writeSave(save);
        syncTopHud();

        setBattleMessage(`${msgPrefix}${e.name} を たおした！ ${e.exp} EXP かくとく！${healTxt}`, false, () => {
          if (leveledUp) {
            Audio.playSE('levelup');
            setBattleMessage(`レベルアップ！ LV ${save.level} になった！ HPが ぜんかいふく！`);
          }
        });

        setTimeout(() => advanceAfterVictory(), leveledUp ? 1650 : 950);
      } else {
        // Enemy survived (e.g. Golem or Infinity Boss)
        Storage.writeSave(save);
        setBattleMessage(isCrit
          ? `かいしんの いちげき！！ ${e.name} に 大ダメージ！`
          : `${e.name} に ダメージを あたえた！`);
        setTimeout(() => {
          if (!battle) return;
          battle.locked = false;
          battle.input = '';
          updateAnswerDisplay();
          if (e.isInfinityBoss) {
            pickNextInfinityQuestion(Data.INFINITY_BOSSES[battle.infinityPhaseIndex]);
          } else {
            startQuestionTimer();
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
    const e = battle.enemy;
    const factKey = `${e.a}x${e.b}`;
    if (isTimeout) {
      Storage.recordResult(save, factKey, Math.round(battle.timeLimit * 1000), false, false);
    }

    const drainBonus = battle.area.gimmick === 'drain' ? 4 : 0;
    const dmg = e.atk + drainBonus;
    save.hp = Math.max(0, save.hp - dmg);
    Storage.writeSave(save);
    syncTopHud();

    Audio.playSE(isTimeout ? 'miss' : 'damage');
    triggerFlashAndShake(false, true);
    battle.fx.popupMs = 900;
    battle.fx.popupText = isTimeout ? 'じかんぎれ！' : 'ミス！';
    battle.fx.popupColor = '#ff5868';

    if (save.hp <= 0) {
      setBattleMessage(`${e.name} の こうげき！ ${dmg} ダメージ… ゆうしゃは ちからつきた…`);
      setTimeout(() => {
        save.hp = Data.maxHpForLevel(save.level);
        save.herbs = Math.max(save.herbs, 3);
        Storage.writeSave(save);
        battle = null;
        showDialog('おしろで ふっかつ！', 'ちからつきて しまったが、おうさまの まほうで 元気にもどった！\nもういちど ちょうせんしよう！', () => {
          switchView('map');
        });
      }, 1300);
      return;
    }

    const reason = isTimeout ? 'じかんぎれ！' : `ちがう！（ヒント：${e.a} × ${e.b}）`;
    setBattleMessage(`${reason} ${e.name} の はんげきで ${dmg} ダメージ！`);

    setTimeout(() => {
      if (!battle) return;
      battle.locked = false;
      battle.input = '';
      updateAnswerDisplay();
      startQuestionTimer();
    }, 950);
  }

  function grantExp(amount) {
    save.exp += amount;
    let leveled = false;
    while (save.exp >= Data.expNeededForLevel(save.level)) {
      save.exp -= Data.expNeededForLevel(save.level);
      save.level += 1;
      save.hp = Data.maxHpForLevel(save.level);
      leveled = true;
    }
    return leveled;
  }

  function advanceAfterVictory() {
    if (!battle) return;
    if (battle.enemy && battle.enemy.isInfinityBoss) {
      const boss = Data.INFINITY_BOSSES[battle.infinityPhaseIndex];
      playStoryLines(boss.defeatLines, () => {
        const nextPhase = battle.infinityPhaseIndex + 1;
        if (nextPhase < Data.INFINITY_BOSSES.length) {
          triggerInfinityCastleIntro(nextPhase);
        } else {
          // True Boss Defeated!
          Audio.playSE('victory');
          if (!save.clearedDans.includes(9)) save.clearedDans.push(9);
          save.infinityCleared = true;
          save.herbs = Math.min(9, save.herbs + 3);
          Storage.writeSave(save);
          battle = null;
          showEndingScreen();
        }
      });
      return;
    }

    battle.qIndex += 1;
    if (battle.qIndex < battle.queue.length) {
      spawnCurrentEncounter();
    } else {
      // Area or Weak training complete!
      Audio.playSE('clear');
      if (battle.mode === 'area') {
        const dan = battle.dan;
        if (!save.clearedDans.includes(dan)) save.clearedDans.push(dan);
        if (dan >= save.unlockedDan && dan < 9) save.unlockedDan = dan + 1;
        save.herbs = Math.min(9, save.herbs + 2);
        Storage.writeSave(save);
        const titleEarned = battle.area.title;
        battle = null;
        showDialog(
          `🎉 ${dan}の段 クリア！`,
          `${battle_area_msg(dan, titleEarned)}`,
          () => switchView('map')
        );
      } else {
        battle = null;
        showDialog('🔥 宿敵とっくん カンリョウ！', 'にがてな 九九を すべて うちたおしたぞ！', () => switchView('map'));
      }
    }
  }

  function battle_area_msg(dan, title) {
    const nextTxt = dan < 9 ? `\nつぎの島「${dan + 1}の段」が 解放されたぞ！` : '';
    return `「${title}」の しょうごうを てにいれた！\nやくそうを 2つ もらった！${nextTxt}`;
  }

  function useHerb() {
    if (!battle || battle.locked || battle.awaitingNext) return;
    const maxHp = Data.maxHpForLevel(save.level);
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

  function retreatFromBattle() {
    if (!battle) return;
    Audio.playSE('cancel');
    showDialog('にげる', 'ワールドマップへ もどりますか？', () => {
      stopVoiceInput();
      battle = null;
      switchView('map');
    });
  }

  function showEndingScreen() {
    const caughtCount = Object.keys(save.zukan).length;
    $('ui-ending-summary').textContent =
      `ゆうしゃ LV ${save.level} ／ しょうり数 ${save.totalWins}回 ／ かいしん ${save.totalCrits}回\n` +
      `モンスター図鑑：${caughtCount} / 84 体\n` +
      `マップから いつでも「無限城」に 再挑戦できるぞ！`;
    $('ui-ending-password').textContent = Storage.encodePassword(save);
    switchView('ending');
  }

  // =========================================================
  // Voice Input (Web Speech API)
  // =========================================================
  function toggleVoiceInput() {
    const SpeechRecognition = global.SpeechRecognition || global.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      showDialog('🎤 おんせい入力', 'お使いのブラウザは音声認識に対応していません。テンキーで入力してね！');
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
      $('btn-voice').textContent = '🎤ききとり中';

      speechRec.onresult = (event) => {
        if (!battle || battle.locked || battle.awaitingNext) return;
        for (let i = 0; i < event.results[0].length; i++) {
          const transcript = event.results[0][i].transcript;
          const parsed = Data.parseSpokenAnswer(transcript);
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
    $('btn-voice').textContent = '🎤おんせい';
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
        : 'みはっけん';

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
  // Main Animation Loop (Title, World Map, Battle Timer & FX)
  // =========================================================
  let lastFrameTs = performance.now();
  function mainLoop(now) {
    const dt = Math.min(100, now - lastFrameTs);
    lastFrameTs = now;

    if (currentView === 'title') {
      renderTitleSprites(now);
    } else if (currentView === 'map') {
      const cvs = $('map-canvas');
      Sprites.drawWorldMap(cvs.getContext('2d'), cvs.width, cvs.height, Data.AREAS, save, selectedDan, now);
    } else if (currentView === 'battle' && battle) {
      // Update FX decay
      ['shakeMs', 'flashMs', 'slashMs', 'popupMs'].forEach((k) => {
        if (battle.fx[k] > 0) battle.fx[k] = Math.max(0, battle.fx[k] - dt);
      });

      // Update Question Timer
      if (!battle.locked && !battle.awaitingNext && battle.enemy) {
        const elapsedSec = (now - battle.questionStartMs) / 1000;
        const remain = Math.max(0, battle.timeLimit - elapsedSec);
        $('ui-timer-text').textContent = `${remain.toFixed(1)}s`;
        const pct = Math.max(0, Math.min(100, (remain / battle.timeLimit) * 100));
        const bar = $('ui-timer-bar');
        bar.style.width = `${pct}%`;
        bar.style.background = elapsedSec <= battle.critSec ? '#ffe038' : '#38b8ff';

        if (remain <= 0) {
          handleEnemyCounter(true);
        }
      }

      const cvs = $('battle-canvas');
      Sprites.drawBattleScene(cvs.getContext('2d'), cvs.width, cvs.height, {
        dan: battle.dan,
        subIndex: battle.enemy ? battle.enemy.subIndex : 1,
        spriteKey: battle.enemy ? battle.enemy.spriteKey : 'slime',
        bossType: battle.enemy ? battle.enemy.bossType : null,
        isAreaBoss: battle.enemy ? battle.enemy.isAreaBoss : false,
        isInfinityCastle: battle.isInfinityCastle,
        time: now,
        shakeMs: battle.fx.shakeMs,
        flashMs: battle.fx.flashMs,
        slashMs: battle.fx.slashMs,
        popupMs: battle.fx.popupMs,
        popupText: battle.fx.popupText,
        popupColor: battle.fx.popupColor,
        lastWasCrit: battle.fx.lastWasCrit,
        enemyDefeated: battle.fx.enemyDefeated
      });
    }

    animFrameId = requestAnimationFrame(mainLoop);
  }

  // Offscreen mini-canvases for crisp title & ending animation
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

  // =========================================================
  // Event Wiring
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

    $('btn-mute').addEventListener('click', () => {
      Audio.toggleMute();
      syncTopHud();
    });

    $('btn-fullscreen').addEventListener('click', toggleFullscreen);
    $('btn-settings').addEventListener('click', () => {
      syncTopHud();
      openModal('modal-settings');
    });

    $('btn-start-game').addEventListener('click', () => {
      Audio.playSE('decide');
      switchView('map');
    });
    $('btn-title-password').addEventListener('click', openPasswordModal);

    $('map-canvas').addEventListener('click', handleMapCanvasClick);
    $('btn-mode-order').addEventListener('click', () => {
      Audio.playSE('cursor');
      save.orderMode = 'order';
      Storage.writeSave(save);
      renderMapUI();
    });
    $('btn-mode-shuffle').addEventListener('click', () => {
      Audio.playSE('cursor');
      save.orderMode = 'shuffle';
      Storage.writeSave(save);
      renderMapUI();
    });

    $('btn-enter-area').addEventListener('click', () => {
      Audio.playSE('decide');
      startAreaBattle(selectedDan);
    });
    $('btn-weak-train').addEventListener('click', () => {
      Audio.playSE('decide');
      startWeakTraining();
    });
    $('btn-infinity-rush').addEventListener('click', () => {
      Audio.playSE('decide');
      startInfinityCastleDirect();
    });
    $('btn-open-zukan').addEventListener('click', openZukanModal);
    $('btn-open-password').addEventListener('click', openPasswordModal);

    // Numpad & Battle buttons
    document.querySelectorAll('.num-key').forEach((btn) => {
      btn.addEventListener('click', () => appendDigit(btn.dataset.num));
    });
    $('btn-key-clear').addEventListener('click', clearInput);
    $('btn-key-enter').addEventListener('click', () => submitAnswer());
    $('btn-use-herb').addEventListener('click', useHerb);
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
      switchView('map');
    });

    // Modals close buttons
    document.querySelectorAll('.modal-close').forEach((btn) => {
      btn.addEventListener('click', () => closeModal(btn.dataset.close));
    });

    // Password actions
    $('btn-copy-pw').addEventListener('click', () => {
      const pw = $('ui-current-password').textContent;
      if (navigator.clipboard) {
        navigator.clipboard.writeText(pw).catch(() => {});
      }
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
      save.hp = Data.maxHpForLevel(save.level);
      Storage.writeSave(save);
      Audio.playSE('levelup');
      closeModal('modal-password');
      syncTopHud();
      switchView('map');
      showDialog('✨ ふっかつ せいこう！', `LV ${save.level} の ゆうしゃとして ふっかつした！`);
    });

    // Settings actions
    $('btn-setting-mute').addEventListener('click', () => {
      Audio.toggleMute();
      syncTopHud();
    });
    $('btn-setting-unlock').addEventListener('click', () => {
      Audio.playSE('decide');
      save.unlockAll = !save.unlockAll;
      Storage.writeSave(save);
      syncTopHud();
      if (currentView === 'map') renderMapUI();
    });
    $('btn-reset-save').addEventListener('click', () => {
      showDialog('ほんとうに けしますか？', 'セーブデータを さいしょから に もどします。よろしいですか？', () => {
        save = Storage.resetSave();
        selectedDan = 1;
        closeModal('modal-settings');
        syncTopHud();
        switchView('title');
      });
    });

    // PC Keyboard support during battle
    global.addEventListener('keydown', (e) => {
      if (currentView !== 'battle' || !battle) return;
      if (!$('modal-dialog').classList.contains('hidden')) return;
      if (battle.awaitingNext && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        if (battle.nextCallback) battle.nextCallback();
        return;
      }
      if (e.key >= '0' && e.key <= '9') {
        e.preventDefault();
        appendDigit(e.key);
      } else if (e.key === 'Backspace' || e.key === 'Escape') {
        e.preventDefault();
        clearInput();
      } else if (e.key === 'Enter') {
        e.preventDefault();
        submitAnswer();
      }
    });
  }

  // =========================================================
  // Boot
  // =========================================================
  document.addEventListener('DOMContentLoaded', () => {
    initPWAAndGuards();
    bindEvents();
    syncTopHud();
    // Draw ending celebratory sprite once
    const eCvs = $('ending-canvas');
    if (eCvs) {
      const ctx = eCvs.getContext('2d');
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(titleScratch[0].canvas, 32, 16);
      ctx.drawImage(titleScratch[1].canvas, 144, 16);
    }
    animFrameId = requestAnimationFrame(mainLoop);
  });
})(window);
