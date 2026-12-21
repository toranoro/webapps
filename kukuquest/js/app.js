/* KUKU QUEST - Main RPG Controller (Bilingual JP/EN + 55x41 Labyrinth + Ancient Temple) */
(function (global) {
  'use strict';

  const I18n = global.KukuI18n;
  const Audio = global.KukuAudio;
  const Sprites = global.KukuSprites;
  const Data = global.KukuData;
  const Dungeon = global.KukuDungeon;
  const Storage = global.KukuStorage;
  const QR = global.KukuQR;

  function getShareUrl() {
    const raw = (global.location && global.location.href) ? global.location.href.split('#')[0] : '';
    return raw || 'https://example.com/';
  }

  function renderTitleQR() {
    if (!QR) return;
    const url = getShareUrl();
    const miniCvs = $('title-qr-canvas');
    if (miniCvs) QR.drawToCanvas(miniCvs, url, { sizePx: 140, quietModules: 2 });
    if ($('ui-qr-url')) $('ui-qr-url').textContent = url;
  }

  function openQrModal() {
    if (!QR) return;
    const url = getShareUrl();
    const bigCvs = $('modal-qr-canvas');
    if (bigCvs) QR.drawToCanvas(bigCvs, url, { sizePx: 260, quietModules: 3 });
    if ($('ui-modal-qr-url')) $('ui-modal-qr-url').textContent = url;
    if ($('qr-copy-status')) $('qr-copy-status').textContent = '';
    const isFile = global.location && global.location.protocol === 'file:';
    if ($('ui-qr-file-hint')) {
      $('ui-qr-file-hint').textContent = t('qrFileHint');
      $('ui-qr-file-hint').classList.toggle('hidden', !isFile);
    }
    openModal('modal-qr');
  }

  const APP_VERSION = '20261221215538';
  const $ = (id) => document.getElementById(id);
  const t = (key, params) => I18n.t(key, params);

  let save = Storage.loadSave();
  let currentView = 'title';
  let selectedDan = Math.max(1, Math.min(11, save.currentDan || save.unlockedDan || 1));
  let activeDungeon = null;
  let deferredInstallPrompt = null;
  let battle = null;
  let typewriterTimer = null;
  let speechRec = null;
  let isVoiceListening = false;
  let lastWorldMsg = { key: 'dungeonMsgDefault', params: null, isEnter: false, enterDan: 1 };

  const INPUT_MODE_KEY = 'kukuquest_input_mode';
  let inputMode = 'handwriting'; // Default: handwriting (ktatsujin MNIST recognizer)
  try {
    const savedMode = localStorage.getItem(INPUT_MODE_KEY);
    if (savedMode === 'keypad' || savedMode === 'handwriting') inputMode = savedMode;
  } catch (_) {}
  let tensPad = null;
  let onesPad = null;

  function getHwBubbleTexts() {
    return {
      placeholder: t('hwPlaceholder'),
      zeroInvalid: t('hwZeroInvalid'),
      recognized: (d) => t('hwRecognized', { d }),
      unsure: (d, s) => t('hwUnsure', { d, s })
    };
  }

  function clearHandwritingPads() {
    if (tensPad) tensPad.clear();
    if (onesPad) onesPad.clear();
  }

  function syncHandwritingAnswer() {
    if (!battle || battle.locked || battle.awaitingNext || inputMode !== 'handwriting') return;
    const tPred = tensPad && !tensPad.isEmpty() ? tensPad.prediction : null;
    const oPred = onesPad && !onesPad.isEmpty() ? onesPad.prediction : null;
    const tValid = tPred && tPred.digit !== 0 ? tPred.digit : null;
    const oValid = oPred ? oPred.digit : null;
    if (tValid !== null && oValid !== null) {
      battle.input = `${tValid}${oValid}`;
    } else if (tValid !== null) {
      battle.input = `${tValid}_`;
    } else if (oValid !== null) {
      battle.input = String(oValid);
    } else {
      battle.input = '';
    }
    updateAnswerDisplay();
  }

  function setInputMode(mode, silent = false) {
    inputMode = mode === 'keypad' ? 'keypad' : 'handwriting';
    try { localStorage.setItem(INPUT_MODE_KEY, inputMode); } catch (_) {}
    if ($('btn-mode-hw')) $('btn-mode-hw').classList.toggle('active', inputMode === 'handwriting');
    if ($('btn-mode-pad')) $('btn-mode-pad').classList.toggle('active', inputMode === 'keypad');
    if ($('handwriting-panel')) $('handwriting-panel').classList.toggle('hidden', inputMode !== 'handwriting');
    if ($('numpad')) $('numpad').classList.toggle('hidden', inputMode !== 'keypad');
    if (!silent) Audio.playSE('cursor');
    clearHandwritingPads();
    if (battle && !battle.locked && !battle.awaitingNext) {
      battle.input = '';
      updateAnswerDisplay();
    }
  }

  function initHandwritingPads() {
    if (!global.DigitPad) return;
    const cT = $('canvas-tens');
    const cO = $('canvas-ones');
    if (!cT || !cO) return;
    tensPad = new global.DigitPad({
      canvas: cT,
      bubbleEl: $('bubble-tens'),
      disallowZero: true,
      getTexts: getHwBubbleTexts,
      onUpdate: syncHandwritingAnswer
    });
    onesPad = new global.DigitPad({
      canvas: cO,
      bubbleEl: $('bubble-ones'),
      disallowZero: false,
      getTexts: getHwBubbleTexts,
      onUpdate: syncHandwritingAnswer
    });
    setInputMode(inputMode, true);
  }

  function setWorldMessage(key, params = null, isEnter = false, enterDan = 1) {
    lastWorldMsg = { key, params, isEnter, enterDan };
    if (isEnter) {
      const area = Data.getArea(enterDan);
      const floorTag = enterDan === 10 ? area.name : t('dungeonTitleNormal', { dan: enterDan, name: area.name });
      $('ui-dungeon-msg').textContent = t('dungeonEntered', { floor: floorTag });
    } else {
      $('ui-dungeon-msg').textContent = t(key, params);
    }
  }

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
        showDialog(t('fsTitle'), t('fsFallbackMsg'));
      });
    } else {
      showDialog(t('fsIosTitle'), t('fsIosMsg'));
    }
  }

  // =========================================================
  // Dialogs & Modals
  // =========================================================
  function showDialog(title, message, onConfirm = null, onCancel = null) {
    $('dialog-title').textContent = title;
    $('dialog-message').textContent = message;
    const cancelBtn = $('dialog-cancel');
    const okBtn = $('dialog-ok');
    cancelBtn.textContent = t('btnCancel');
    okBtn.textContent = t('btnOk');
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
      if (onCancel) onCancel();
    };
  }

  function openModal(id) {
    Audio.playSE('decide');
    $(id).classList.remove('hidden');
  }

  function closeModal(id) {
    Audio.playSE('cancel');
    $(id).classList.add('hidden');
    if (id === 'modal-shop' && currentView === 'dungeon') {
      Audio.playBGM(`world_${selectedDan}`, 'map');
    }
  }

  // =========================================================
  // Language & HUD Sync
  // =========================================================
  function applyStaticLanguage() {
    document.title = t('appTitle');
    document.documentElement.lang = I18n.getLang();

    $('btn-install').textContent = t('btnInstall');
    $('btn-fullscreen').textContent = t('btnFullscreen');
    $('ui-title-sub').textContent = t('titleSub');
    $('ui-title-logo-sub').textContent = t('titleLogoSub');
    $('ui-title-desc').textContent = t('titleDesc');
    $('btn-choose-char').textContent = t('btnChooseChar');
    $('btn-title-password').textContent = t('btnPassword');
    $('btn-title-manual').textContent = t('btnManual');
    $('btn-title-lang').textContent = t('btnLangToggle');
    if ($('ui-qr-share-title')) $('ui-qr-share-title').textContent = t('qrShareTitle');
    if ($('btn-qr-zoom')) $('btn-qr-zoom').textContent = t('qrZoomBtn');
    if ($('ui-modal-qr-title')) $('ui-modal-qr-title').textContent = t('qrModalTitle');
    if ($('btn-close-qr')) $('btn-close-qr').textContent = t('modalClose');
    if ($('ui-modal-qr-lead')) $('ui-modal-qr-lead').textContent = t('qrModalLead');
    if ($('btn-copy-qr-url')) $('btn-copy-qr-url').textContent = `📋 ${t('btnCopy').replace(/^📋\s*/, '')}`;
    if ($('ui-qr-file-hint')) $('ui-qr-file-hint').textContent = t('qrFileHint');
    $('btn-setting-lang').textContent = t('btnLangToggle');

    $('ui-char-title').textContent = t('charTitle');
    $('ui-char-sub').textContent = t('charSub');
    $('btn-confirm-char').textContent = t('btnConfirmChar');

    $('ui-dungeon-legend').textContent = selectedDan === 11 ? t('dungeonLegendUra') : t('dungeonLegend');
    $('btn-weak-train').textContent = t('btnWeakTrain');
    $('btn-open-zukan').textContent = t('btnZukan');
    $('btn-return-title').textContent = t('btnReturnTitle');

    $('ui-enemy-hp-label').textContent = t('battleEnemyHp');
    $('ui-crit-label').textContent = t('battleCritLabel');
    $('btn-msg-next').textContent = t('btnMsgNext');
    $('btn-open-spell').textContent = t('btnSpell');
    $('btn-voice').textContent = isVoiceListening ? t('btnVoiceListening') : t('btnVoice');
    $('btn-retreat').textContent = t('btnRetreat');
    $('btn-key-clear').textContent = t('btnClear');
    $('btn-key-enter').textContent = t('btnAttack');
    if ($('btn-mode-hw')) $('btn-mode-hw').textContent = t('inputModeHw');
    if ($('btn-mode-pad')) $('btn-mode-pad').textContent = t('inputModePad');
    if ($('btn-hw-clear')) $('btn-hw-clear').textContent = t('btnClear');
    if ($('btn-hw-enter')) $('btn-hw-enter').textContent = t('btnAttack');
    if ($('btn-clear-tens')) $('btn-clear-tens').textContent = t('btnClear');
    if ($('btn-clear-ones')) $('btn-clear-ones').textContent = t('btnClear');
    if ($('label-slot-tens')) $('label-slot-tens').textContent = t('hwTensLabel');
    if ($('label-slot-ones')) $('label-slot-ones').textContent = t('hwOnesLabel');
    if ($('watermark-tens')) $('watermark-tens').textContent = t('hwTensWm');
    if ($('watermark-ones')) $('watermark-ones').textContent = t('hwOnesWm');
    if (tensPad) tensPad.updateBubble();
    if (onesPad) onesPad.updateBubble();

    $('ui-ending-title').textContent = t('endingTitle');
    $('ui-ending-pw-label').textContent = t('endingPwLabel');
    $('btn-ending-map').textContent = t('btnEndingMap');
    if ($('btn-ending-ura')) $('btn-ending-ura').textContent = save.uraFallLockDan ? t('btnUraLocked', { dan: save.uraFallLockDan }) : t('btnUraWorld');
    if ($('btn-ending-cert')) $('btn-ending-cert').textContent = t('btnCertificate');
    if ($('btn-title-cert')) $('btn-title-cert').textContent = t('btnCertificate');
    if ($('ui-ura-consent-title')) $('ui-ura-consent-title').textContent = t('uraConsentTitle');
    if ($('ui-ura-consent-body')) $('ui-ura-consent-body').textContent = t('uraConsentBody');
    if ($('btn-ura-consent-ok')) $('btn-ura-consent-ok').textContent = t('uraConsentOk');
    if ($('btn-ura-consent-cancel')) $('btn-ura-consent-cancel').textContent = t('uraConsentCancel');
    if ($('ui-cert-title')) $('ui-cert-title').textContent = t('certTitle');
    if ($('ui-cert-name-label')) $('ui-cert-name-label').textContent = t('certNameLabel');
    if ($('input-cert-name')) $('input-cert-name').placeholder = t('certNamePlaceholder');
    if ($('btn-cert-save')) $('btn-cert-save').textContent = t('certSavePng');
    if ($('btn-cert-print')) $('btn-cert-print').textContent = t('certPrint');
    if ($('btn-cert-back')) $('btn-cert-back').textContent = t('certBack');
    if ($('btn-pw-tab-main')) $('btn-pw-tab-main').textContent = t('pwTabMain');
    if ($('btn-pw-tab-ura')) $('btn-pw-tab-ura').textContent = t('pwTabUra');
    if ($('ui-pw-device-badge') && Storage.getDeviceTag) {
      $('ui-pw-device-badge').textContent = t('pwDeviceHint', { id: Storage.getDeviceTag() });
    }
    if ($('ui-pw-chal-title')) $('ui-pw-chal-title').textContent = t('pwChallengeTitle');
    if ($('btn-pw-chal-clear')) $('btn-pw-chal-clear').textContent = t('btnClear');
    if ($('btn-pw-chal-submit')) $('btn-pw-chal-submit').textContent = t('pwChallengeSubmit');
    if ($('btn-pw-chal-cancel')) $('btn-pw-chal-cancel').textContent = t('pwChallengeCancel');

    $('ui-modal-spell-title').textContent = t('modalSpellTitle');
    $('btn-close-shop').textContent = t('modalClose');
    $('ui-modal-zukan-title').textContent = t('modalZukanTitle');
    $('btn-close-zukan').textContent = t('modalClose');
    $('ui-modal-pw-title').textContent = t('modalPasswordTitle');
    $('btn-close-pw').textContent = t('modalClose');
    $('btn-copy-pw').textContent = t('btnCopy');
    $('btn-pw-go-title').textContent = t('btnPwGoTitle');
    $('ui-pw-input-label').textContent = t('pwInputLabel');
    $('input-password').placeholder = t('pwPlaceholder');
    $('ui-pw-no-sep-hint').textContent = t('pwNoSepHint');
    if ($('btn-pw-backspace')) $('btn-pw-backspace').textContent = t('pwBackspace');
    if ($('btn-pw-clear')) $('btn-pw-clear').textContent = t('pwClearAll');
    $('btn-load-pw').textContent = t('btnLoadPw');
    syncPasswordInputMode();

    $('ui-modal-settings-title').textContent = t('modalSettingsTitle');
    $('btn-close-settings').textContent = t('modalClose');
    $('ui-setting-lang-label').textContent = t('settingLang');
    $('ui-setting-sound-label').textContent = t('settingSound');
    $('ui-setting-bgm-vol-label').textContent = t('settingBgmVol');
    $('ui-setting-se-vol-label').textContent = t('settingSeVol');
    $('ui-setting-char-label').textContent = t('settingChar');
    $('btn-setting-char').textContent = t('btnSelectChar');
    $('ui-setting-teacher-label').textContent = t('settingTeacherLabel');
    $('btn-open-teacher').textContent = t('btnTeacherMenu');
    $('ui-modal-teacher-title').textContent = t('modalTeacherTitle');
    $('btn-close-teacher').textContent = t('modalClose');
    $('ui-teacher-pw-prompt').textContent = t('teacherPwPrompt');
    $('input-teacher-pw').placeholder = t('teacherPwPlaceholder');
    $('btn-teacher-unlock').textContent = t('btnTeacherUnlock');
    $('ui-setting-test-label').textContent = t('settingTestJump');
    $('btn-test-jump').textContent = t('btnGo');
    $('ui-setting-manual-label').textContent = t('settingManual');
    $('btn-setting-manual').textContent = t('btnOpen');
    $('ui-ios-guide-title').textContent = t('iosGuideTitle');
    $('ui-ios-guide-body').textContent = t('iosGuideBody');
    $('btn-reset-save').textContent = t('btnResetSave');

    // Update Test Floor selector labels
    const sel = $('select-test-floor');
    if (sel) {
      Array.from(sel.options).forEach((opt) => {
        if (opt.value === '10') opt.textContent = Data.getArea(10).name;
        else if (opt.value === '11') opt.textContent = `🌑 ${Data.getArea(11).name}`;
        else if (opt.value === 'cert') opt.textContent = I18n.getLang() === 'en' ? '🏆 Certificate Preview' : '🏆 かんしゃじょう（プレビュー）';
        else if (opt.value === 'throne') opt.textContent = I18n.getLang() === 'en' ? 'Maou Throne' : 'まおうのぎょくざ';
        else opt.textContent = t('floorLabel', { dan: opt.value });
      });
    }
  }

  function formatFloorLabel(dan) {
    if (dan === 10) return Data.getArea(10).name;
    if (dan === 11) return `🌑 ${Data.getArea(11).name}`;
    return t('floorLabel', { dan });
  }

  function syncTopHud() {
    applyStaticLanguage();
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

    $('btn-dungeon-herb').innerHTML = `${t('btnHerbShort')} (<span id="ui-d-herbs">${save.herbs}</span>)`;
    $('btn-dungeon-mp').innerHTML = `${t('btnMpShort')} (<span id="ui-d-mppot">${save.mpPotions}</span>)`;
    $('btn-use-herb').innerHTML = `${t('btnHerbShort')} (<span id="ui-battle-herbs">${save.herbs}</span>)`;

    const muted = Audio.isMuted();
    $('btn-mute').textContent = muted ? t('btnMuteOff') : t('btnMuteOn');
    $('btn-setting-mute').textContent = muted ? 'OFF' : 'ON';

    const bgmPct = Math.round(Audio.getBgmVolume() * 100);
    const sePct = Math.round(Audio.getSeVolume() * 100);
    if ($('range-bgm-vol')) $('range-bgm-vol').value = bgmPct;
    if ($('ui-bgm-vol-val')) $('ui-bgm-vol-val').textContent = `${bgmPct}%`;
    if ($('range-se-vol')) $('range-se-vol').value = sePct;
    if ($('ui-se-vol-val')) $('ui-se-vol-val').textContent = `${sePct}%`;

    $('btn-choose-char').classList.toggle('hidden', !save.heroChosen);
    const uraUnlocked = !!(save.infinityCleared || save.uraSeals > 0 || save.uraCleared || save.uraFallLockDan);
    const uraBtn = $('btn-title-ura');
    if (uraBtn) {
      uraBtn.classList.toggle('hidden', !uraUnlocked);
      uraBtn.disabled = !!save.uraFallLockDan;
      uraBtn.textContent = save.uraFallLockDan
        ? t('btnUraLocked', { dan: save.uraFallLockDan })
        : t('btnUraWorld');
    }
    if ($('btn-title-cert')) {
      $('btn-title-cert').classList.toggle('hidden', !save.uraCleared);
    }
    const startBtn = $('btn-start-game');
    if (save.heroChosen) {
      startBtn.textContent = t('btnStartCont', { floor: formatFloorLabel(selectedDan) });
    } else {
      startBtn.textContent = t('btnStartNew');
    }
  }

  function handleLanguageToggle() {
    Audio.playSE('decide');
    I18n.toggleLang();
    syncTopHud();
    if (currentView === 'charselect') renderCharSelect();
    else if (currentView === 'dungeon') {
      renderDungeonUI();
      setWorldMessage(lastWorldMsg.key, lastWorldMsg.params, lastWorldMsg.isEnter, lastWorldMsg.enterDan);
    } else if (currentView === 'battle' && battle) {
      $('ui-battle-stage').textContent = battle.mode === 'infinity'
        ? t('stageThrone', { phase: battle.infinityPhaseIndex + 1 })
        : (battle.mode === 'weak' ? t('stageWeak') : (selectedDan === 10 ? t('stageTemple') : formatFloorLabel(battle.dan)));
      // Refresh enemy names & tribes in new language
      battle.enemies.forEach((e) => {
        if (e.isTempleBoss) {
          const tb = Data.getLocalizedTempleBoss();
          e.name = tb.name;
          e.subtitle = tb.subtitle;
        } else if (e.isInfinityBoss) {
          const ib = Data.getLocalizedInfinityBoss(battle.infinityPhaseIndex);
          e.name = ib.name;
          e.subtitle = ib.subtitle;
        } else {
          const m = Data.getMonster(e.dan, e.subIndex);
          e.name = m.name;
          e.tribe = m.tribe;
        }
      });
      $('ui-enemy-name').textContent = formatBattleEnemyHeader(battle.enemies);
    } else if (currentView === 'ending') {
      showEndingScreen();
    }
    if (!$('modal-shop').classList.contains('hidden')) renderShopList();
    if (!$('modal-zukan').classList.contains('hidden')) openZukanModal(true);
    if (!$('modal-password').classList.contains('hidden')) {
      $('ui-current-password').textContent = pwTabMode === 'ura'
        ? Storage.encodeUraPassword(save, I18n.getLang())
        : Storage.encodePassword(save, I18n.getLang());
      syncPasswordInputMode();
      renderPwGojuonSlots();
    }
    if (currentView === 'certificate') {
      renderCertificateCanvas();
    }
  }

  function switchView(viewName) {
    currentView = viewName;
    document.querySelectorAll('.view').forEach((v) => v.classList.remove('active'));
    $(`view-${viewName}`).classList.add('active');

    if (viewName === 'title') {
      Audio.playBGM('opening', 'title');
    } else if (viewName === 'charselect') {
      renderCharSelect();
      Audio.playBGM('opening', 'title');
    } else if (viewName === 'dungeon') {
      if (!activeDungeon || activeDungeon.dan !== selectedDan) {
        enterFloor(selectedDan);
      } else {
        renderDungeonUI();
      }
      Audio.playBGM(`world_${selectedDan}`, 'map');
    } else if (viewName === 'ending') {
      Audio.playBGM('ending', 'ending');
    }
    syncTopHud();
  }

  // =========================================================
  // Character Select
  // =========================================================
  function renderCharSelect() {
    const grid = $('char-grid');
    grid.innerHTML = '';
    Data.HERO_CLASSES.forEach((rawHc) => {
      const hc = Data.getHeroClass(rawHc.id);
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
  function getSealedSubsForDan(dan) {
    if (save.uraFallLockDan && save.uraFallLockDan === dan) {
      return new Set(save.uraFallDefeatedSubs || []);
    }
    const s = new Set();
    for (let b = 1; b <= 8; b++) {
      if (save.zukan[`${dan}x${b}`]) s.add(b);
    }
    return s;
  }

  function getMissingSubsForDan(dan) {
    const sealed = getSealedSubsForDan(dan);
    const missing = [];
    for (let b = 1; b <= 8; b++) {
      if (!sealed.has(b)) missing.push(b);
    }
    return missing;
  }

  function enterFloor(dan) {
    selectedDan = dan;
    save.currentDan = dan;
    Storage.writeSave(save);
    const sealedSubs = getSealedSubsForDan(dan);
    activeDungeon = Dungeon.createDungeon(dan, {
      sealedSubs,
      uraSeals: save.uraSeals || 0,
      bossUnlocked: dan === 11 ? ((save.uraSeals || 0) >= 6) : undefined
    });
    if (dan === 11) {
      setWorldMessage('dungeonMsgUraDefault');
    } else if (dan === 10 || activeDungeon.bossUnlocked) {
      setWorldMessage('dungeonEnteredBossReady', null, true, dan);
    } else {
      setWorldMessage('dungeonEntered', null, true, dan);
    }
    renderDungeonUI();
    if (currentView === 'dungeon') {
      Audio.playBGM(dan === 11 ? 'throne' : `world_${dan}`, 'map');
    }
  }

  function renderDungeonUI() {
    const area = Data.getArea(selectedDan);
    const hc = Data.getHeroClass(save.heroClass);
    const caught = Object.keys(save.zukan).length;
    const totalZukan = Data.getAllZukanEntries().length;

    if (selectedDan === 11) {
      $('ui-dungeon-title').textContent = t('dungeonTitleUra', { name: area.name });
      if ($('ui-dungeon-legend')) $('ui-dungeon-legend').textContent = t('dungeonLegendUra');
      const uCount = Math.min(6, save.uraSeals || 0);
      if (save.uraCleared && activeDungeon && activeDungeon.bossDefeated) {
        $('ui-map-progress').textContent = t('dungeonProgressUraDone');
      } else if (uCount >= 6) {
        $('ui-map-progress').textContent = t('dungeonProgressUraReady', { count: uCount });
      } else {
        $('ui-map-progress').textContent = t('dungeonProgressUra', { count: uCount, rem: 6 - uCount });
      }
    } else {
      $('ui-dungeon-title').textContent = selectedDan === 10
        ? t('dungeonTitleTemple', { name: area.name })
        : t('dungeonTitleNormal', { dan: area.dan, name: area.name });
      if ($('ui-dungeon-legend')) $('ui-dungeon-legend').textContent = t('dungeonLegend');
      if (selectedDan <= 9 && activeDungeon) {
        const rem = getMissingSubsForDan(selectedDan).length;
        if (save.uraFallLockDan === selectedDan && rem > 0) {
          $('ui-map-progress').textContent = t('dungeonProgressFallLock', { dan: selectedDan, rem });
        } else if (activeDungeon.bossDefeated) {
          $('ui-map-progress').textContent = t('dungeonProgressGateOpen', { count: caught });
        } else {
          $('ui-map-progress').textContent = rem > 0
            ? t('dungeonProgressBossRem', { count: caught, rem })
            : t('dungeonProgressBossReady', { count: caught });
        }
      } else {
        $('ui-map-progress').textContent = `${t('dungeonProgress', { count: caught }).replace('/ 85', `/ ${totalZukan}`)}`;
      }
    }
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
      setWorldMessage('blockedMsg');
      return;
    }

    if (res.type === 'shop') {
      openShopModal(res.source);
      return;
    }

    if (res.type === 'pitfall') {
      Audio.playSE('boss_roar');
      triggerScreenShake();
      save.hp = Math.max(1, save.hp - 8);
      const pool = [6, 7, 8, 9];
      const dropDan = pool[Math.floor(Math.random() * pool.length)];
      save.uraFallLockDan = dropDan;
      save.uraFallDefeatedSubs = []; // Strict rule: seal 1..8 fresh on dropped floor!
      Storage.writeSave(save);
      enterFloor(dropDan);
      showDialog(t('uraFallTitle'), t('uraFallMsg', { dan: dropDan, seals: save.uraSeals || 0 }));
      return;
    }

    if (res.type === 'encounter') {
      Audio.playSE(res.monsterGroup.isBoss ? 'boss_roar' : 'decide');
      startDungeonEncounter(res.monsterGroup);
      return;
    }

    if (res.type === 'stairs') {
      if (!res.unlocked) {
        Audio.playSE('cancel');
        if (selectedDan <= 9 && activeDungeon && !activeDungeon.bossUnlocked) {
          const missing = getMissingSubsForDan(selectedDan).join(',');
          setWorldMessage('stairsLockedNeedSubsMsg', { missing });
        } else {
          setWorldMessage('stairsLockedMsg');
        }
        return;
      }
      Audio.playSE('gate_open');
      if (selectedDan < 9) {
        enterFloor(selectedDan + 1);
      } else if (selectedDan === 9) {
        enterFloor(10);
        showDialog(t('templeUnlockTitle'), t('templeUnlockMsg'));
      } else if (selectedDan === 11) {
        showCertificateScreen();
      } else {
        startInfinityCastleSequence();
      }
      return;
    }

    Audio.playSE('step');

    if (res.pickup) {
      if (res.pickup.kind === 'chest') {
        Audio.playSE('chest');
        if (res.pickup.reward === 'herb') {
          save.herbs = Math.min(9, save.herbs + 1);
          setWorldMessage('chestHerb');
        } else if (res.pickup.reward === 'mp') {
          save.mpPotions = Math.min(9, save.mpPotions + 1);
          setWorldMessage('chestMp');
        } else {
          const chestGold = 25 + selectedDan * 10;
          save.gold = (save.gold || 0) + chestGold;
          setWorldMessage('chestGold', { gold: chestGold });
        }
        Storage.writeSave(save);
        syncTopHud();
      } else if (res.pickup.kind === 'spring') {
        Audio.playSE('spring');
        save.hp = Data.maxHpForLevel(save.level, save.heroClass, save.shopUpgrades);
        save.mp = Data.maxMpForLevel(save.level, save.heroClass, save.shopUpgrades);
        Storage.writeSave(save);
        syncTopHud();
        setWorldMessage('springMsg');
      }
    }

    if (res.bossAltarLocked && !res.pickup && !res.encounter && selectedDan <= 9) {
      const missing = getMissingSubsForDan(selectedDan).join(',');
      if (missing) setWorldMessage('bossLockedAltarMsg', { missing });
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
  // Battle System
  // =========================================================
  function triggerScreenShake() {
    const shell = $('app-shell');
    if (!shell) return;
    shell.classList.remove('shake-anim');
    void shell.offsetWidth;
    shell.classList.add('shake-anim');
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
    const firstCard = cardObjects[0];
    const ownerDan = (overrides && overrides.ownerDan) || firstCard.dan;
    const ownerB = (overrides && overrides.ownerB) || firstCard.ownerB || firstCard.b;
    const monsterMeta = Data.getMonster(ownerDan, ownerB);
    const isMirrorSet = !!(overrides && overrides.isMirror) || firstCard.isBlank === true || ownerDan === 11;
    const queue = cardObjects.map((c) => {
      if (c.isBlank) {
        return { ...monsterMeta, ...c };
      }
      return Data.getMonster(c.dan, c.b);
    });
    const firstQ = queue[0];
    const unitHp = Data.unitHpForDan(ownerDan);
    const totalQuestions = queue.length;
    const totalHp = unitHp * totalQuestions;
    const rounds = isMirrorSet ? 1 : (ownerB === 9 ? 3 : (ownerB >= 5 ? 2 : 1));
    return Object.assign({
      ...monsterMeta,
      ownerDan,
      ownerB,
      a: firstQ.a,
      b: firstQ.b,
      answer: firstQ.answer,
      isBlank: !!firstQ.isBlank,
      expr: firstQ.expr || '',
      product: firstQ.product || (firstQ.a * firstQ.b),
      blankSide: firstQ.blankSide || '',
      isMirror: isMirrorSet,
      cardQueue: queue,
      totalQuestions,
      rounds,
      unitHp,
      hp: totalHp,
      maxHp: totalHp,
      exp: monsterMeta.exp * rounds,
      gold: monsterMeta.gold * rounds,
      hitFlashMs: 0,
      sealAnimMs: 0
    }, overrides || {});
  }

  function refillQuestionQueue(target) {
    if (target.isTempleBoss) {
      const tb = Data.getLocalizedTempleBoss();
      const shuffled = tb.cards.slice().sort(() => Math.random() - 0.5);
      target.cardQueue = shuffled.map(([a, b]) => Data.getMonster(a, b));
      return;
    }
    if (target.isUraBoss) {
      target.cardQueue = Dungeon.buildMirrorCards(12);
      return;
    }
    if (target.isMirror) {
      target.cardQueue = Dungeon.buildMirrorCards(3);
      return;
    }
    const fresh = Dungeon.buildQuestionCards(target.ownerDan || target.dan, target.ownerB || target.subIndex || 1);
    target.cardQueue = fresh.map((c) => Data.getMonster(c.dan, c.b));
  }

  function currentHeroAtk() {
    return Data.atkForLevel(save.level, save.heroClass, save.shopUpgrades);
  }

  function formatBattleEnemyHeader(enemies) {
    if (!enemies || enemies.length === 0) return '';
    const atk = currentHeroAtk();
    const totalCards = enemies.reduce((s, e) => s + Data.estHitsLeft(e, atk), 0);
    if (enemies.length === 1) {
      const e = enemies[0];
      if (e.isInfinityBoss) return Data.formatMonsterLabel(e);
      return `${Data.formatMonsterLabel(e)} (${t('remainQsShort', { cards: totalCards })})`;
    }
    const lvPrefix = I18n.getLang() === 'en' ? 'Lv.' : 'レベル';
    const sameTribe = enemies.every((e) => e.tribe && e.tribe === enemies[0].tribe);
    const lvs = enemies.map((e) => e.subIndex).join('・');
    if (sameTribe) {
      return `${enemies[0].tribe} ${lvPrefix}${lvs} (${t('remainQsShort', { cards: totalCards })})`;
    }
    return t('stageMultiName', { n: enemies.length, cards: totalCards });
  }

  function startDungeonEncounter(monsterGroup) {
    const dan = monsterGroup.dan;
    const area = Data.getArea(dan);

    let enemies;
    if (monsterGroup.isTempleBoss) {
      const tb = Data.getLocalizedTempleBoss();
      const cards = tb.cards.map(([a, b]) => ({ dan: a, b }));
      enemies = [makeBattleEnemyFromCards(cards, {
        id: tb.id,
        name: tb.name,
        subtitle: tb.subtitle,
        spriteKey: tb.spriteKey,
        bossType: 'temple_boss',
        isTempleBoss: true,
        isAreaBoss: true,
        atk: tb.atk,
        exp: tb.exp,
        gold: tb.gold
      })];
    } else if (monsterGroup.isUraBoss) {
      const ub = Data.getLocalizedUraBoss();
      const cards = monsterGroup.monsterDefs[0].cards;
      enemies = [makeBattleEnemyFromCards(cards, {
        id: ub.id,
        ownerDan: 11,
        ownerB: 9,
        name: ub.name,
        subtitle: ub.subtitle,
        spriteKey: ub.spriteKey,
        bossType: 'mirror_boss',
        isUraBoss: true,
        isMirror: true,
        isAreaBoss: true,
        atk: ub.atk,
        exp: ub.exp,
        gold: ub.gold
      })];
    } else if (monsterGroup.dan === 11) {
      const defs = monsterGroup.monsterDefs;
      enemies = defs.map((def) => makeBattleEnemyFromCards(def.cards, {
        ownerDan: 11,
        ownerB: def.ownerB,
        isMirror: true
      }));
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
      isUraBoss: !!monsterGroup.isUraBoss,
      dan,
      area,
      enemies,
      input: '',
      awaitingNext: false,
      nextCallback: null,
      locked: false,
      questionStartMs: 0,
      timeLimit: monsterGroup.isUraBoss ? Data.URA_BOSS.timeLimit : timeLimit,
      critSec: (monsterGroup.isUraBoss ? Data.URA_BOSS.critSec : area.critSec) + hc.critBonus + shopCrit,
      isInfinityCastle: false,
      infinityPhaseIndex: 0,
      fx: { slashMs: 0, lastHitIndex: 0, popupMs: 0, popupText: '', popupColor: '#ffe848', lastWasCrit: false }
    };

    switchView('battle');
    const names = enemies.map((e) => (e.isAreaBoss ? `👑 ${e.name}` : e.name)).join('・');
    const singleLabel = enemies.length === 1 ? Data.formatMonsterLabel(enemies[0]) : names;
    const totalCards = enemies.reduce((s, e) => s + e.cardQueue.length, 0);
    $('ui-battle-stage').textContent = selectedDan === 10 ? t('stageTemple') : formatFloorLabel(dan);
    $('ui-enemy-name').textContent = formatBattleEnemyHeader(enemies);
    Audio.playBGM(dan === 11 ? 'throne' : `battle_${dan}`, monsterGroup.isBoss ? 'boss' : 'battle');

    if (monsterGroup.isUraBoss) {
      playStoryLines(Data.getLocalizedUraBoss().introLines, () => {
        setBattleMessage(t('appearSingleCards', { name: singleLabel, cards: totalCards }));
        refreshBattleUI();
      });
      refreshBattleUI();
      return;
    }

    setBattleMessage(
      monsterGroup.isTempleBoss
        ? t('appearTempleBoss', { name: Data.getLocalizedTempleBoss().name })
        : (enemies.length > 1
          ? t('appearMulti', { names })
          : (totalCards > 1 ? t('appearSingleCards', { name: singleLabel, cards: totalCards }) : t('appearSingle', { name: singleLabel })))
    );
    refreshBattleUI();
  }

  function startWeakTraining() {
    const weak = Storage.getWeakProblems(save, 6);
    if (weak.length === 0) {
      showDialog(t('noWeakTitle'), t('noWeakMsg'));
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
    $('ui-battle-stage').textContent = t('stageWeak');
    $('ui-enemy-name').textContent = formatBattleEnemyHeader(enemies);
    Audio.playBGM(`battle_${enemies[0].dan}`, 'boss');
    setBattleMessage(t('weakIntro'));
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
    const boss = Data.getLocalizedInfinityBoss(phaseIdx);
    const hc = Data.getHeroClass(save.heroClass);
    battle.infinityPhaseIndex = phaseIdx;
    battle.locked = true;

    Audio.playSE('warp');
    Audio.playBGM('throne', 'infinity');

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
      unitHp: 100,
      hp: boss.maxHits * 100,
      maxHp: boss.maxHits * 100,
      atk: boss.atk,
      exp: boss.exp,
      isInfinityBoss: true,
      hitFlashMs: 0,
      sealAnimMs: 0
    }];

    $('ui-battle-stage').textContent = t('stageThrone', { phase: boss.phase });
    $('ui-enemy-name').textContent = Data.formatMonsterLabel(battle.enemies[0]);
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
    const prevKey = `${e.a}x${e.b}`;
    let a = 9, b = 9;
    for (let tries = 0; tries < 10; tries++) {
      if (weak.length > 0 && Math.random() < 0.35) {
        const pick = weak[Math.floor(Math.random() * weak.length)];
        a = pick.a; b = pick.b;
      } else {
        const pick = boss.questionsPool[Math.floor(Math.random() * boss.questionsPool.length)];
        a = pick[0]; b = pick[1];
      }
      if (`${a}x${b}` !== prevKey) break;
    }
    e.a = a;
    e.b = b;
    e.answer = a * b;
    battle.input = '';
    setBattleMessage(t('bossApproaches', { sub: boss.subtitle, name: boss.name }));
    refreshBattleUI();
  }

  function renderQuestionHTML(living) {
    const units = living.map((e) => {
      if (e.isBlank) {
        const left = e.blankSide === 'left'
          ? '<span class="math-blank-box">□</span>'
          : `<span class="math-num">${e.a}</span>`;
        const right = e.blankSide === 'right'
          ? '<span class="math-blank-box">□</span>'
          : `<span class="math-num">${e.b}</span>`;
        return `<span class="math-expr-unit">${left}<span class="math-op">×</span>${right}<span class="math-op">=</span><span class="math-num">${e.product}</span></span>`;
      }
      return `<span class="math-expr-unit"><span class="math-num">${e.a}</span><span class="math-op">×</span><span class="math-num">${e.b}</span></span>`;
    });
    if (units.length === 1) return living[0].isBlank ? units[0] : `${units[0]}<span class="math-op">=</span>`;
    return units.join('<span class="math-sep">/</span>');
  }

  function refreshBattleUI() {
    if (!battle) return;
    const living = battle.enemies.filter((e) => e.hp > 0);
    const allBlank = living.length > 0 && living.every((e) => e.isBlank);
    if ($('handwriting-panel')) {
      $('handwriting-panel').classList.toggle('is-blank-mode', allBlank);
    }
    if (living.length > 0) {
      $('ui-question-expr').innerHTML = renderQuestionHTML(living);
      if (!living[0].isInfinityBoss) {
        $('ui-enemy-name').textContent = formatBattleEnemyHeader(living);
      }
    }
    battle.input = '';
    clearHandwritingPads();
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
    $('ui-answer-display').textContent = battle.input.length > 0 ? battle.input.replace('_', '?') : '?';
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
    clearHandwritingPads();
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

    // Apply REAL damage weighted by Level, Gear, Critical Hit, and Area Gimmick!
    target.hp = Math.max(0, target.hp - dmg);

    if (target.hp > 0) {
      if (target.cardQueue && target.cardQueue.length > 0) {
        target.cardQueue.shift();
      }
      if (!target.cardQueue || target.cardQueue.length === 0) {
        refillQuestionQueue(target);
      }
      const nextQ = target.cardQueue[0];
      target.a = nextQ.a;
      target.b = nextQ.b;
      target.answer = nextQ.answer;
      target.isBlank = !!nextQ.isBlank;
      target.expr = nextQ.expr || '';
      target.product = nextQ.product || (nextQ.a * nextQ.b);
      target.blankSide = nextQ.blankSide || '';
      return { sealedCards: [], expGain: 0 };
    }

    target.hp = 0;
    const recordId = target.id;
    const wasSealed = !!save.zukan[recordId];
    if (!target.isMirror || target.isUraBoss) {
      Storage.recordZukan(save, recordId, Math.round(elapsedMs), true);
    }
    if (target.dan >= 1 && target.dan <= 9 && target.subIndex >= 1 && target.subIndex <= 8 && save.uraFallLockDan === target.dan) {
      if (!Array.isArray(save.uraFallDefeatedSubs)) save.uraFallDefeatedSubs = [];
      if (!save.uraFallDefeatedSubs.includes(target.subIndex)) {
        save.uraFallDefeatedSubs.push(target.subIndex);
      }
    }
    if (target.dan === 11 && !target.isUraBoss) {
      save.uraSeals = Math.min(6, (save.uraSeals || 0) + 1);
      if (activeDungeon && activeDungeon.dan === 11) {
        activeDungeon.uraSeals = save.uraSeals;
      }
    }
    const baseGold = target.gold || 15;
    const goldGain = baseGold + (wasSealed ? Math.round(baseGold * 0.5) : 0);
    save.gold = (save.gold || 0) + goldGain;
    save.totalWins += 1;
    const labelName = (target.isTempleBoss || target.isUraBoss)
      ? target.name
      : (target.isMirror ? target.name : `${target.dan} × ${target.subIndex} (${target.name})`);
    return {
      sealedCards: [{ name: labelName, gold: goldGain, repeat: wasSealed }],
      expGain: target.exp || 10
    };
  }

  function submitAnswer(overrideVal = null) {
    if (!battle || battle.locked || battle.awaitingNext) return;
    let raw = overrideVal !== null ? String(overrideVal) : battle.input;
    if (overrideVal === null && inputMode === 'handwriting' && ((tensPad && tensPad.hasStrokes) || (onesPad && onesPad.hasStrokes))) {
      const tPred = tensPad ? tensPad.recognizeNow() : null;
      const oPred = onesPad ? onesPad.recognizeNow() : null;
      const tValid = tPred && tPred.digit !== 0 ? tPred.digit : null;
      const oValid = oPred ? oPred.digit : null;
      if (tValid !== null && oValid === null) {
        Audio.playSE('cancel');
        setBattleMessage(t('hwNeedOnesMsg'));
        return;
      }
      if (tValid === null && oValid === null) return;
      raw = tValid !== null ? `${tValid}${oValid}` : String(oValid);
    }
    if (!raw || raw.includes('_')) return;

    const val = parseInt(raw, 10);
    const elapsedMs = performance.now() - battle.questionStartMs;
    const elapsedSec = elapsedMs / 1000;
    const isCrit = elapsedSec <= battle.critSec;

    const targetIdx = battle.enemies.findIndex((e) => e.hp > 0 && e.answer === val);
    battle.locked = true;

    if (targetIdx !== -1) {
      const target = battle.enemies[targetIdx];
      Storage.recordResult(save, `${target.a}x${target.b}`, Math.round(elapsedMs), true, isCrit);

      const heroAtk = currentHeroAtk();
      let dmg;
      if (target.isInfinityBoss) {
        const infBase = Math.max(target.unitHp || 100, Math.round(heroAtk * 1.15));
        dmg = isCrit ? Math.round(infBase * 1.6) : infBase;
      } else {
        dmg = Data.damageForAttack(
          save.level,
          save.heroClass,
          save.shopUpgrades,
          target.unitHp || 14,
          isCrit,
          battle.area.gimmick
        );
      }

      const res = applyCardDamageAndSeal(target, dmg, elapsedMs, isCrit);
      target.hitFlashMs = isCrit ? 340 : 240;
      battle.fx.slashMs = 260;
      battle.fx.lastHitIndex = targetIdx;
      battle.fx.lastWasCrit = isCrit;
      battle.fx.popupMs = 950;
      battle.fx.popupText = isCrit ? t('critPopup', { dmg }) : `-${dmg}`;
      battle.fx.popupColor = isCrit ? '#ffe848' : '#ffffff';

      if (isCrit) {
        save.totalCrits += 1;
        Audio.playSE('crit');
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
        const lvUpInfo = grantExp(res.expGain);
        Storage.writeSave(save);
        syncTopHud();

        const totalGold = res.sealedCards.reduce((s, c) => s + c.gold, 0);
        const repeatTxt = res.sealedCards.some((c) => c.repeat) ? t('repeatGoldTxt') : '';
        const cardNames = res.sealedCards.map((c) => c.name).join('・');
        const allSealed = battle.enemies.every((e) => e.hp <= 0);
        const prefix = isCrit ? t('critPrefix') : '';
        const healMsg = healBonus ? t('healSpringBattle') : '';
        const nextCardTxt = target.hp > 0 ? t('nextCardBattle', { a: target.a, b: target.b }) : '';

        const proceedAfterSeal = () => {
          if (!battle) return;
          if (allSealed) {
            finishBattleVictory();
          } else {
            battle.locked = false;
            battle.input = '';
            if (target.isInfinityBoss) {
              pickNextInfinityQuestion(Data.getLocalizedInfinityBoss(battle.infinityPhaseIndex));
            } else {
              refreshBattleUI();
            }
          }
        };

        setBattleMessage(
          t('sealedMsg', {
            prefix,
            names: cardNames,
            exp: res.expGain,
            gold: totalGold,
            repeat: repeatTxt,
            heal: healMsg,
            next: nextCardTxt
          }),
          false,
          () => {
            if (lvUpInfo) {
              Audio.playSE('levelup');
              setBattleMessage(
                t('levelUpMsg', {
                  lv: save.level,
                  atk: lvUpInfo.atk,
                  hp: lvUpInfo.hp,
                  mp: lvUpInfo.mp
                }),
                false,
                () => {
                  setTimeout(proceedAfterSeal, 2200);
                }
              );
            } else {
              setTimeout(proceedAfterSeal, 900);
            }
          }
        );
      } else {
        Storage.writeSave(save);
        const rem = Data.estHitsLeft(target, heroAtk);
        if (target.isInfinityBoss) {
          setBattleMessage(isCrit
            ? t('critDmgBossMsg', { name: target.name })
            : t('normalDmgBossMsg', { name: target.name, dmg }));
        } else {
          setBattleMessage(isCrit
            ? t('critDmgMsg', { name: target.name, dmg, rem })
            : t('normalDmgMsg', { name: target.name, dmg, rem }));
        }
        setTimeout(() => {
          if (!battle) return;
          battle.locked = false;
          battle.input = '';
          if (target.isInfinityBoss) {
            pickNextInfinityQuestion(Data.getLocalizedInfinityBoss(battle.infinityPhaseIndex));
          } else {
            refreshBattleUI();
          }
        }, target.isInfinityBoss ? 720 : 380);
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
    triggerScreenShake();
    battle.fx.popupMs = 950;
    battle.fx.popupText = isTimeout ? t('timeoutPopup') : t('missPopup');
    battle.fx.popupColor = '#ff5868';

    if (save.hp <= 0) {
      Audio.playSE('faint');
      setBattleMessage(t('faintMsg'));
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
          t('goddessRescueTitle'),
          t('goddessRescueMsg'),
          () => {
            switchView('dungeon');
            setWorldMessage('goddessRescueDungeon');
          }
        );
      }, 1150);
      return;
    }

    const hint = living.map((e) => `${e.a} × ${e.b}`).join(' / ');
    const reason = isTimeout ? t('reasonTimeout') : t('reasonWrong', { hint });
    setBattleMessage(t('counterMsg', { reason, name: attacker.name, dmg }));

    setTimeout(() => {
      if (!battle) return;
      battle.locked = false;
      battle.input = '';
      refreshBattleUI();
    }, 950);
  }

  function grantExp(amount) {
    const prevLv = save.level;
    const prevMaxHp = Data.maxHpForLevel(prevLv, save.heroClass, save.shopUpgrades);
    const prevMaxMp = Data.maxMpForLevel(prevLv, save.heroClass, save.shopUpgrades);
    const prevAtk = Data.atkForLevel(prevLv, save.heroClass, save.shopUpgrades);
    save.exp += amount;
    while (save.exp >= Data.expNeededForLevel(save.level)) {
      save.exp -= Data.expNeededForLevel(save.level);
      save.level += 1;
    }
    if (save.level === prevLv) return null;
    const nextMaxHp = Data.maxHpForLevel(save.level, save.heroClass, save.shopUpgrades);
    const nextMaxMp = Data.maxMpForLevel(save.level, save.heroClass, save.shopUpgrades);
    const nextAtk = Data.atkForLevel(save.level, save.heroClass, save.shopUpgrades);
    save.hp = nextMaxHp;
    save.mp = nextMaxMp;
    return {
      levels: save.level - prevLv,
      atk: nextAtk - prevAtk,
      hp: nextMaxHp - prevMaxHp,
      mp: nextMaxMp - prevMaxMp
    };
  }

  function finishBattleVictory() {
    if (!battle) return;

    if (battle.mode === 'infinity') {
      const boss = Data.getLocalizedInfinityBoss(battle.infinityPhaseIndex);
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
      const wasUraBoss = battle.isUraBoss;
      if (activeDungeon && battle.groupUid) {
        Dungeon.removeMonster(activeDungeon, battle.groupUid);
      }
      if (wasUraBoss) {
        const ub = Data.getLocalizedUraBoss();
        playStoryLines(ub.defeatLines, () => {
          Audio.playSE('victory');
          save.uraCleared = true;
          save.mirrorCrown = true;
          save.shopUpgrades.mirrorCrown = 1;
          save.uraClearedDate = new Date().toISOString().slice(0, 10);
          save.hp = Data.maxHpForLevel(save.level, save.heroClass, save.shopUpgrades);
          save.mp = Data.maxMpForLevel(save.level, save.heroClass, save.shopUpgrades);
          Storage.writeSave(save);
          battle = null;
          showDialog(t('uraBossAppearedTitle'), t('uraClearRewardMsg'), () => {
            showCertificateScreen();
          });
        });
        return;
      }
      if (wasBoss) {
        Audio.playSE('clear');
        if (dan <= 9 && !save.clearedDans.includes(dan)) save.clearedDans.push(dan);
        if (dan >= save.unlockedDan && dan < 10) save.unlockedDan = dan + 1;
        save.herbs = Math.min(9, save.herbs + 2);
        save.mpPotions = Math.min(9, save.mpPotions + 1);
        const clearedFallLock = (save.uraFallLockDan && save.uraFallLockDan === dan);
        if (clearedFallLock) {
          save.uraFallLockDan = 0;
          save.uraFallDefeatedSubs = [];
        }
        Storage.writeSave(save);
        const titleEarned = battle.area.title;
        battle = null;
        if (clearedFallLock) {
          showDialog(
            t('uraUnlockReturnTitle'),
            t('uraUnlockReturnMsg', { dan }),
            () => { enterFloor(11); switchView('dungeon'); },
            () => switchView('dungeon')
          );
        } else if (wasTempleBoss) {
          showDialog(t('templeClearTitle'), t('templeClearMsg'), () => switchView('dungeon'));
        } else {
          const nextDesc = dan === 9
            ? t('floorClearNext9')
            : t('floorClearNextN', { next: dan + 1 });
          showDialog(
            t('floorClearTitle', { dan }),
            t('floorClearMsg', { title: titleEarned, next: nextDesc }),
            () => switchView('dungeon')
          );
        }
      } else if (dan === 11) {
        if (activeDungeon && !activeDungeon.bossUnlocked && (save.uraSeals || 0) >= 6) {
          Dungeon.spawnBoss(activeDungeon);
          battle = null;
          Audio.playSE('boss_roar');
          showDialog(t('uraBossAppearedTitle'), t('uraBossAppearedMsg'), () => {
            switchView('dungeon');
            setWorldMessage('uraBossAppearedTitle');
          });
          return;
        }
        battle = null;
        switchView('dungeon');
        setWorldMessage('cardSealedDungeon');
      } else {
        if (activeDungeon) {
          Dungeon.refreshMonsterSealFlags(activeDungeon, getSealedSubsForDan(dan));
        }
        if (dan <= 9 && activeDungeon && !activeDungeon.bossUnlocked) {
          const missing = getMissingSubsForDan(dan);
          if (missing.length === 0) {
            Dungeon.spawnBoss(activeDungeon);
            const areaBoss = Data.getMonster(dan, 9);
            battle = null;
            Audio.playSE('boss_roar');
            showDialog(
              t('bossAppearedTitle'),
              t('bossAppearedMsg', { name: areaBoss.name }),
              () => {
                switchView('dungeon');
                setWorldMessage('bossAppearedTitle');
              }
            );
            return;
          }
          battle = null;
          switchView('dungeon');
          setWorldMessage('cardSealedNeedSubs', { rem: missing.length, missing: missing.join(',') });
          return;
        }
        battle = null;
        switchView('dungeon');
        setWorldMessage('cardSealedDungeon');
      }
      return;
    }

    battle = null;
    showDialog(t('weakClearTitle'), t('weakClearMsg'), () => switchView('dungeon'));
  }

  // =========================================================
  // MP Original Spells & Items & Random Shop/Peddler
  // =========================================================
  function openSpellModal() {
    if (!battle || battle.locked || battle.awaitingNext) return;
    const list = $('spell-list');
    list.innerHTML = '';
    Data.SPELLS.forEach((rawSp) => {
      const sp = Data.getLocalizedSpell(rawSp);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'fc-btn spell-btn';
      const canCast = save.mp >= sp.mpCost;
      if (!canCast) btn.style.opacity = '0.45';
      btn.innerHTML = `<span>${sp.name} (${sp.desc})</span><strong>MP ${sp.mpCost}</strong>`;
      btn.addEventListener('click', () => {
        if (!canCast) { Audio.playSE('cancel'); return; }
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
    Storage.writeSave(save);
    syncTopHud();

    if (sp.id === 'heal') {
      Audio.playSE('spell_heal');
      const maxHp = Data.maxHpForLevel(save.level, save.heroClass, save.shopUpgrades);
      save.hp = Math.min(maxHp, save.hp + 30);
      Storage.writeSave(save);
      syncTopHud();
      setBattleMessage(t('spellHealMsg'));
    } else if (sp.id === 'timestop') {
      Audio.playSE('spell_time');
      battle.questionStartMs = performance.now();
      battle.timeLimit += 3.0;
      setBattleMessage(t('spellTimeMsg'));
    } else if (sp.id === 'flare') {
      Audio.playSE('spell_flare');
      battle.locked = true;
      const heroAtk = currentHeroAtk();
      const flareDmg = Math.round(heroAtk * (save.heroClass === 'mage' ? 1.25 : 0.9));
      battle.fx.popupMs = 950;
      battle.fx.popupText = t('spellFlarePopup', { dmg: flareDmg });
      battle.fx.popupColor = '#ff8830';

      let anySealed = false;
      let totalGold = 0;
      let totalExp = 0;
      battle.enemies.forEach((e) => {
        if (e.hp > 0) {
          const d = e.isInfinityBoss
            ? Math.max(90, Math.round(flareDmg * 1.1))
            : Math.max(flareDmg, Math.round((e.unitHp || 14) * 0.6));
          const res = applyCardDamageAndSeal(e, d, 3000, false);
          e.hitFlashMs = 300;
          if (res.sealedCards.length > 0) {
            e.sealAnimMs = 550;
            anySealed = true;
            totalGold += res.sealedCards.reduce((s, c) => s + c.gold, 0);
            totalExp += res.expGain;
          }
        }
      });
      const lvUpInfo = totalExp > 0 ? grantExp(totalExp) : null;
      if (anySealed) Audio.playSE('card');
      Storage.writeSave(save);
      syncTopHud();
      updateTotalEnemyHpUI();

      const allSealed = battle.enemies.every((e) => e.hp <= 0);
      const goldTxt = totalGold > 0 ? ` (+${totalGold} G)` : '';
      const proceedAfterFlare = () => {
        if (!battle) return;
        if (allSealed) {
          finishBattleVictory();
        } else {
          battle.locked = false;
          refreshBattleUI();
        }
      };

      setBattleMessage(`${t('spellFlareMsg')}${goldTxt}`, false, () => {
        if (lvUpInfo) {
          Audio.playSE('levelup');
          setBattleMessage(
            t('levelUpMsg', {
              lv: save.level,
              atk: lvUpInfo.atk,
              hp: lvUpInfo.hp,
              mp: lvUpInfo.mp
            }),
            false,
            () => setTimeout(proceedAfterFlare, 2200)
          );
        } else {
          setTimeout(proceedAfterFlare, 900);
        }
      });
    }
  }

  function useHerbInBattle() {
    if (!battle || battle.locked || battle.awaitingNext) return;
    const maxHp = Data.maxHpForLevel(save.level, save.heroClass, save.shopUpgrades);
    if (save.herbs <= 0) { Audio.playSE('cancel'); setBattleMessage(t('noHerb')); return; }
    if (save.hp >= maxHp) { Audio.playSE('cancel'); setBattleMessage(t('fullHp')); return; }
    Audio.playSE('heal');
    save.herbs -= 1;
    save.hp = Math.min(maxHp, save.hp + 25);
    Storage.writeSave(save);
    syncTopHud();
    setBattleMessage(t('usedHerb'));
  }

  function useHerbInDungeon() {
    const maxHp = Data.maxHpForLevel(save.level, save.heroClass, save.shopUpgrades);
    if (save.herbs <= 0) { Audio.playSE('cancel'); setWorldMessage('noHerb'); return; }
    if (save.hp >= maxHp) { Audio.playSE('cancel'); setWorldMessage('fullHp'); return; }
    Audio.playSE('heal');
    save.herbs -= 1;
    save.hp = Math.min(maxHp, save.hp + 25);
    Storage.writeSave(save);
    syncTopHud();
    setWorldMessage('usedHerb');
  }

  function useMpPotionInDungeon() {
    const maxMp = Data.maxMpForLevel(save.level, save.heroClass, save.shopUpgrades);
    if (save.mpPotions <= 0) { Audio.playSE('cancel'); setWorldMessage('noMpPot'); return; }
    if (save.mp >= maxMp) { Audio.playSE('cancel'); setWorldMessage('fullMp'); return; }
    Audio.playSE('heal');
    save.mpPotions -= 1;
    save.mp = Math.min(maxMp, save.mp + 10);
    Storage.writeSave(save);
    syncTopHud();
    setWorldMessage('usedMpPot');
  }

  function openShopModal(source = 'stall') {
    Audio.playSE('shop_open');
    Audio.playBGM('shop', 'map');
    const isPeddler = source === 'peddler';
    const titleStr = isPeddler ? t('shopTitlePeddler') : t('shopTitleStall');
    $('ui-shop-title').innerHTML = `${titleStr} (🪙 <span id="ui-shop-gold">${save.gold || 0}</span> G)`;
    $('shop-status').textContent = isPeddler ? t('shopGreetingPeddler') : t('shopGreetingStall');
    renderShopList();
    openModal('modal-shop');
  }

  function renderShopList() {
    const goldSpan = $('ui-shop-gold');
    if (goldSpan) goldSpan.textContent = save.gold || 0;
    const list = $('shop-list');
    list.innerHTML = '';
    const ups = save.shopUpgrades || { sword: 0, charm: 0, mpring: 0, crown: 0 };

    Data.SHOP_ITEMS.forEach((rawItem) => {
      const item = Data.getLocalizedShopItem(rawItem);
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
        if (maxed) { Audio.playSE('cancel'); $('shop-status').textContent = t('shopMaxed'); return; }
        if ((save.gold || 0) < price) {
          Audio.playSE('cancel');
          $('shop-status').textContent = t('shopNoGold');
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
        $('shop-status').textContent = t('shopBought', { item: item.name });
      });

      row.appendChild(info);
      row.appendChild(buyBtn);
      list.appendChild(row);
    });
  }

  function retreatFromBattle() {
    if (!battle) return;
    Audio.playSE('cancel');
    showDialog(t('retreatTitle'), t('retreatMsg'), () => {
      stopVoiceInput();
      battle = null;
      switchView('dungeon');
    });
  }

  function showEndingScreen() {
    const caughtCount = Object.keys(save.zukan).length;
    $('ui-ending-summary').textContent = t('endingSummary', {
      lv: save.level,
      wins: save.totalWins,
      crits: save.totalCrits,
      caught: caughtCount
    });
    $('ui-ending-password').textContent = Storage.encodePassword(save, I18n.getLang());
    if ($('btn-ending-ura')) {
      $('btn-ending-ura').disabled = !!save.uraFallLockDan;
      $('btn-ending-ura').textContent = save.uraFallLockDan
        ? t('btnUraLocked', { dan: save.uraFallLockDan })
        : t('btnUraWorld');
    }
    if ($('btn-ending-cert')) {
      $('btn-ending-cert').classList.toggle('hidden', !save.uraCleared);
    }
    switchView('ending');
  }

  // =========================================================
  // Goddess Appreciation Certificate (PNG Save & Print)
  // =========================================================
  function renderCertificateCanvas() {
    const cvs = $('cert-canvas');
    if (!cvs) return;
    const ctx = cvs.getContext('2d');
    const W = cvs.width;
    const H = cvs.height;
    const isEn = I18n.getLang() === 'en';
    const rawName = (save.playerName || '').trim();
    const displayName = rawName || (isEn ? 'Brave Hero' : 'ゆうしゃ');
    const dateStr = save.uraClearedDate || new Date().toISOString().slice(0, 10);
    const totalZukan = Data.getAllZukanEntries().length;
    const caughtCount = Object.keys(save.zukan).length;

    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#101438');
    bg.addColorStop(0.5, '#1d164e');
    bg.addColorStop(1, '#0b102c');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    ctx.fillStyle = 'rgba(255, 232, 128, 0.35)';
    for (let i = 0; i < 42; i++) {
      const sx = ((i * 197 + 43) % (W - 100)) + 50;
      const sy = ((i * 131 + 37) % (H - 100)) + 50;
      const sr = (i % 3 === 0) ? 4 : 2;
      ctx.fillRect(sx, sy, sr, sr);
    }

    ctx.strokeStyle = '#ffd84d';
    ctx.lineWidth = 10;
    ctx.strokeRect(24, 24, W - 48, H - 48);
    ctx.strokeStyle = '#fff3b0';
    ctx.lineWidth = 3;
    ctx.strokeRect(42, 42, W - 84, H - 84);

    [[42, 42], [W - 42, 42], [42, H - 42], [W - 42, H - 42]].forEach(([cx, cy]) => {
      ctx.fillStyle = '#ffe048';
      ctx.fillRect(cx - 10, cy - 10, 20, 20);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(cx - 4, cy - 4, 8, 8);
    });

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#80e8ff';
    ctx.font = 'bold 26px "DotGothic16", monospace';
    ctx.fillText('★  KUKU QUEST  -  MIRROR REALM CHAMPION  ★', W / 2, 108);

    ctx.fillStyle = '#ffe038';
    ctx.font = 'bold 64px "DotGothic16", monospace';
    ctx.fillText(isEn ? 'CERTIFICATE OF MASTERY' : 'か ん し ゃ じ ょ う', W / 2, 186);

    ctx.fillStyle = '#ffe038';
    ctx.fillRect(W / 2 - 280, 230, 560, 4);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 48px "DotGothic16", monospace';
    ctx.fillText(isEn ? `To: ${displayName}` : `${displayName} どの`, W / 2, 306);

    ctx.font = 'bold 30px "DotGothic16", monospace';
    const lines = isEn
      ? [
          'You mastered every multiplication table (1–9),',
          'braved the hidden pitfalls of Mirror Castle,',
          'and sealed Mirror King Miraze with reverse math!',
          'With great pride, I name you:',
          'TRUE MASTER OF THE TIMES TABLE!'
        ]
      : [
          'あなたは 1〜9 のだんを すべて マスターし、',
          'おとしあな たくさんの かがみの じょうへ いどみ、',
          '「あなうめ九九」で かがみおう ミラーゼを ふういんしました！',
          'その ゆうきと どりょくを たたえ、',
          '「真・くくマスター」の しょうごうを おくります！'
        ];
    lines.forEach((ln, idx) => {
      ctx.fillStyle = idx === lines.length - 1 ? '#ffe038' : '#f5f0ff';
      ctx.fillText(ln, W / 2, 388 + idx * 48);
    });

    ctx.fillStyle = 'rgba(20, 32, 76, 0.85)';
    ctx.fillRect(140, 622, W - 280, 74);
    ctx.strokeStyle = '#60d8ff';
    ctx.lineWidth = 3;
    ctx.strokeRect(140, 622, W - 280, 74);

    ctx.fillStyle = '#a8f0ff';
    ctx.font = 'bold 26px "DotGothic16", monospace';
    const statLine = isEn
      ? `LV ${save.level}   |   Cards ${caughtCount}/${totalZukan}   |   Date: ${dateStr}`
      : `LV ${save.level}   ｜   ふういん ${caughtCount}/${totalZukan}   ｜   ${dateStr}`;
    ctx.fillText(statLine, W / 2, 659);

    const sx = W - 185;
    const sy = 758;
    ctx.fillStyle = '#d89810';
    ctx.beginPath();
    ctx.arc(sx, sy, 48, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffe048';
    ctx.beginPath();
    ctx.arc(sx, sy, 40, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#fff8c8';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = '#5c2800';
    ctx.font = 'bold 46px "DotGothic16", monospace';
    ctx.fillText('×', sx, sy + 2);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffe8a0';
    ctx.font = 'bold 28px "DotGothic16", monospace';
    ctx.fillText(
      isEn ? 'From: The Goddess of Light, KUKU QUEST' : 'ひかりの めがみさま より（くくクエスト）',
      100,
      760
    );

    const img = $('cert-print-img');
    if (img) {
      try {
        img.src = cvs.toDataURL('image/png');
      } catch (_) {}
    }
  }

  function showCertificateScreen() {
    if ($('input-cert-name')) $('input-cert-name').value = save.playerName || '';
    renderCertificateCanvas();
    switchView('certificate');
  }

  function openUraConsentModal() {
    if (save.uraFallLockDan) {
      showDialog(t('uraFallTitle'), t('btnUraLocked', { dan: save.uraFallLockDan }));
      return;
    }
    Audio.playSE('decide');
    openModal('modal-ura-consent');
  }

  // =========================================================
  // Voice Input (JP & EN)
  // =========================================================
  function toggleVoiceInput() {
    const SpeechRecognition = global.SpeechRecognition || global.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      showDialog(t('voiceTitle'), t('voiceUnsupported'));
      return;
    }
    if (isVoiceListening) { stopVoiceInput(); return; }
    try {
      speechRec = new SpeechRecognition();
      speechRec.lang = I18n.getLang() === 'en' ? 'en-US' : 'ja-JP';
      speechRec.interimResults = false;
      speechRec.maxAlternatives = 3;
      isVoiceListening = true;
      $('btn-voice').classList.add('active');
      $('btn-voice').textContent = t('btnVoiceListening');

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
    $('btn-voice').textContent = t('btnVoice');
    if (speechRec) {
      try { speechRec.stop(); } catch (_) {}
      speechRec = null;
    }
  }

  // =========================================================
  // Zukan & Password
  // =========================================================
  function openZukanModal(skipModalOpen = false) {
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

      const tribeMeta = document.createElement('div');
      tribeMeta.style.color = '#48d8ff';
      tribeMeta.style.fontSize = '0.66rem';
      if (m.isBossSpecial) {
        tribeMeta.textContent = m.tribe;
      } else {
        const lvPrefix = I18n.getLang() === 'en' ? 'Lv.' : 'レベル';
        tribeMeta.textContent = `${m.tribe} ${lvPrefix}${m.subIndex}`;
      }

      const label = document.createElement('div');
      const star = rec && rec.bestMs <= 3500 ? '👑 ' : '';
      label.textContent = rec ? `${star}${m.name}` : `??? (${m.a} × ${m.b})`;

      const sub = document.createElement('div');
      sub.style.color = '#a6b4d0';
      sub.textContent = rec
        ? `${m.a} × ${m.b} = ${m.answer} (${(rec.bestMs / 1000).toFixed(1)} s)`
        : t('zukanUnsealed');

      card.appendChild(cvs);
      card.appendChild(tribeMeta);
      card.appendChild(label);
      card.appendChild(sub);
      grid.appendChild(card);
    });

    $('ui-zukan-count').textContent = caught;
    if ($('ui-zukan-total')) $('ui-zukan-total').textContent = entries.length;
    if (!skipModalOpen) openModal('modal-zukan');
  }

  let pwGojuonValue = '';
  let pwTabMode = 'main';

  function currentPwMaxLen() {
    return pwTabMode === 'ura' ? 16 : 12;
  }

  function syncPasswordInputMode() {
    const isEn = I18n.getLang() === 'en';
    if ($('pw-gojuon-panel')) $('pw-gojuon-panel').classList.toggle('hidden', isEn);
    if ($('pw-en-input-wrap')) $('pw-en-input-wrap').classList.toggle('hidden', !isEn);
    if ($('btn-pw-tab-main')) $('btn-pw-tab-main').classList.toggle('active', pwTabMode === 'main');
    if ($('btn-pw-tab-ura')) $('btn-pw-tab-ura').classList.toggle('active', pwTabMode === 'ura');
    if ($('ui-pw-input-label')) {
      $('ui-pw-input-label').textContent = pwTabMode === 'ura'
        ? (isEn ? t('pwInputLabelUraEn') : t('pwInputLabelUraJa'))
        : t('pwInputLabel');
    }
  }

  function renderPwGojuonSlots() {
    const box = $('pw-slot-display');
    if (!box) return;
    box.innerHTML = '';
    const groups = pwTabMode === 'ura' ? 4 : 3;
    for (let g = 0; g < groups; g++) {
      const grp = document.createElement('span');
      grp.className = 'pw-slot-group';
      for (let i = 0; i < 4; i++) {
        const idx = g * 4 + i;
        const cell = document.createElement('span');
        cell.className = 'pw-slot-cell';
        if (idx < pwGojuonValue.length) {
          cell.classList.add('filled');
          cell.textContent = pwGojuonValue[idx];
        } else {
          if (idx === pwGojuonValue.length) cell.classList.add('active');
          cell.textContent = '・';
        }
        grp.appendChild(cell);
      }
      box.appendChild(grp);
    }
    if ($('input-password') && I18n.getLang() !== 'en') {
      $('input-password').value = pwGojuonValue;
    }
  }

  function initPasswordGojuonBoard() {
    const grid = $('pw-gojuon-grid');
    if (!grid || !Storage.HIRAGANA_CHARS) return;
    grid.innerHTML = '';
    const totalCols = Math.ceil(Storage.HIRAGANA_CHARS.length / 5); // 7 cols: あ行(right) -> ま行(left)
    for (let i = 0; i < Storage.HIRAGANA_CHARS.length; i++) {
      const ch = Storage.HIRAGANA_CHARS[i];
      const groupIdx = Math.floor(i / 5);
      const rowIdx = i % 5;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'fc-btn pw-kana-btn';
      btn.style.gridColumn = String(totalCols - groupIdx);
      btn.style.gridRow = String(rowIdx + 1);
      btn.textContent = ch;
      btn.addEventListener('click', () => {
        if (pwGojuonValue.length >= currentPwMaxLen()) {
          Audio.playSE('cancel');
          return;
        }
        Audio.playSE('cursor');
        pwGojuonValue += ch;
        $('pw-status').textContent = '';
        renderPwGojuonSlots();
      });
      grid.appendChild(btn);
    }
    if ($('btn-pw-backspace')) {
      $('btn-pw-backspace').addEventListener('click', () => {
        if (!pwGojuonValue.length) return;
        Audio.playSE('cancel');
        pwGojuonValue = pwGojuonValue.slice(0, -1);
        $('pw-status').textContent = '';
        renderPwGojuonSlots();
      });
    }
    if ($('btn-pw-clear')) {
      $('btn-pw-clear').addEventListener('click', () => {
        Audio.playSE('cancel');
        pwGojuonValue = '';
        $('pw-status').textContent = '';
        renderPwGojuonSlots();
      });
    }
    renderPwGojuonSlots();
  }

  function switchPasswordTab(mode) {
    pwTabMode = mode === 'ura' ? 'ura' : 'main';
    pwGojuonValue = '';
    if ($('input-password')) $('input-password').value = '';
    $('pw-status').textContent = '';
    $('ui-current-password').textContent = pwTabMode === 'ura'
      ? Storage.encodeUraPassword(save, I18n.getLang())
      : Storage.encodePassword(save, I18n.getLang());
    $('pw-lead-text').textContent = pwTabMode === 'ura' ? t('pwUraLead') : t('pwLeadNormal');
    syncPasswordInputMode();
    renderPwGojuonSlots();
  }

  let pwChallenge = null;

  function buildPwChallengeQuestions(mode, parsed) {
    const questions = [];
    const used = new Set();
    const maxDan = Math.max(2, Math.min(9, (parsed && parsed.unlockedDan) || 9));
    for (let i = 0; i < 3; i++) {
      let a = 2, b = 2, tries = 0;
      do {
        if (mode === 'ura') {
          a = 2 + Math.floor(Math.random() * 8);
          b = 2 + Math.floor(Math.random() * 8);
        } else {
          a = 1 + Math.floor(Math.random() * maxDan);
          b = 2 + Math.floor(Math.random() * 8);
        }
        tries++;
      } while (used.has(`${a}x${b}`) && tries < 25);
      used.add(`${a}x${b}`);
      if (mode === 'ura') {
        questions.push(Data.makeBlankQuestion(a, b));
      } else {
        questions.push({ a, b, answer: a * b, isBlank: false });
      }
    }
    return questions;
  }

  function renderPwChallenge() {
    if (!pwChallenge) return;
    const q = pwChallenge.questions[pwChallenge.index];
    const dots = [0, 1, 2].map((i) => (i < pwChallenge.index ? '●' : '○')).join(' ');
    if ($('ui-pw-chal-dots')) $('ui-pw-chal-dots').textContent = dots;
    if ($('ui-pw-chal-prog')) $('ui-pw-chal-prog').textContent = t('pwChallengeProgress', { cur: pwChallenge.index + 1 });
    if ($('ui-pw-chal-lead')) {
      $('ui-pw-chal-lead').textContent = pwChallenge.mode === 'ura' ? t('pwChallengeLeadUra') : t('pwChallengeLeadMain');
    }
    if ($('ui-pw-chal-expr')) {
      if (q.isBlank) {
        const left = q.blankSide === 'left'
          ? '<span class="math-blank-box">□</span>'
          : `<span class="math-num">${q.a}</span>`;
        const right = q.blankSide === 'right'
          ? '<span class="math-blank-box">□</span>'
          : `<span class="math-num">${q.b}</span>`;
        $('ui-pw-chal-expr').innerHTML = `<span class="math-expr-unit">${left}<span class="math-op">×</span>${right}<span class="math-op">=</span><span class="math-num">${q.product}</span></span>`;
      } else {
        $('ui-pw-chal-expr').innerHTML = `<span class="math-expr-unit"><span class="math-num">${q.a}</span><span class="math-op">×</span><span class="math-num">${q.b}</span><span class="math-op">=</span></span>`;
      }
    }
    if ($('ui-pw-chal-ans')) {
      $('ui-pw-chal-ans').textContent = pwChallenge.input.length > 0 ? pwChallenge.input : '?';
    }
  }

  function openPwChallenge(mode, parsed) {
    pwChallenge = {
      mode,
      parsed,
      questions: buildPwChallengeQuestions(mode, parsed),
      index: 0,
      input: '',
      locked: false
    };
    if ($('pw-chal-status')) $('pw-chal-status').textContent = '';
    closeModal('modal-password');
    renderPwChallenge();
    openModal('modal-pw-challenge');
  }

  function applyVerifiedPasswordRestore() {
    if (!pwChallenge) return;
    const { mode, parsed } = pwChallenge;
    pwChallenge = null;
    closeModal('modal-pw-challenge');
    Object.assign(save, parsed);
    if (mode === 'ura') {
      selectedDan = parsed.currentDan || 11;
      activeDungeon = null;
      save.hp = Data.maxHpForLevel(save.level, save.heroClass, save.shopUpgrades);
      save.mp = Data.maxMpForLevel(save.level, save.heroClass, save.shopUpgrades);
      Storage.writeSave(save);
      Audio.playSE('pw_ok');
      syncTopHud();
      enterFloor(selectedDan);
      switchView('dungeon');
      showDialog(t('pwLoadedTitle'), t('pwUraLoaded'));
    } else {
      selectedDan = save.currentDan || save.unlockedDan || 1;
      activeDungeon = null;
      save.hp = Data.maxHpForLevel(save.level, save.heroClass, save.shopUpgrades);
      save.mp = Data.maxMpForLevel(save.level, save.heroClass, save.shopUpgrades);
      Storage.writeSave(save);
      Audio.playSE('pw_ok');
      syncTopHud();
      switchView('dungeon');
      showDialog(t('pwLoadedTitle'), t('pwLoadedMsg', {
        lv: save.level,
        cls: Data.getHeroClass(save.heroClass).name,
        floor: formatFloorLabel(selectedDan)
      }));
    }
  }

  function submitPwChallenge() {
    if (!pwChallenge || pwChallenge.locked || !pwChallenge.input) return;
    const val = parseInt(pwChallenge.input, 10);
    const q = pwChallenge.questions[pwChallenge.index];
    pwChallenge.locked = true;
    if (val === q.answer) {
      Audio.playSE('attack');
      if (pwChallenge.index >= 2) {
        if ($('ui-pw-chal-dots')) $('ui-pw-chal-dots').textContent = '● ● ●';
        if ($('pw-chal-status')) $('pw-chal-status').textContent = t('pwChallengeClear');
        setTimeout(applyVerifiedPasswordRestore, 550);
      } else {
        if ($('pw-chal-status')) $('pw-chal-status').textContent = t('pwChallengeOk');
        setTimeout(() => {
          if (!pwChallenge) return;
          pwChallenge.index += 1;
          pwChallenge.input = '';
          pwChallenge.locked = false;
          if ($('pw-chal-status')) $('pw-chal-status').textContent = '';
          renderPwChallenge();
        }, 480);
      }
    } else {
      Audio.playSE('cancel');
      if ($('pw-chal-status')) $('pw-chal-status').textContent = t('pwChallengeWrong');
      setTimeout(() => {
        if (!pwChallenge) return;
        pwChallenge.questions = buildPwChallengeQuestions(pwChallenge.mode, pwChallenge.parsed);
        pwChallenge.index = 0;
        pwChallenge.input = '';
        pwChallenge.locked = false;
        renderPwChallenge();
      }, 950);
    }
  }

  function openPasswordModal(fromReturnToTitle = false) {
    save.currentDan = selectedDan;
    Storage.writeSave(save);
    pwTabMode = selectedDan === 11 ? 'ura' : 'main';
    switchPasswordTab(pwTabMode);
    if ($('ui-pw-device-badge') && Storage.getDeviceTag) {
      $('ui-pw-device-badge').textContent = t('pwDeviceHint', { id: Storage.getDeviceTag() });
    }
    if (fromReturnToTitle) {
      $('pw-lead-text').textContent = pwTabMode === 'ura' ? t('pwUraLead') : t('pwLeadReturn');
      $('btn-pw-go-title').classList.remove('hidden');
    } else {
      $('btn-pw-go-title').classList.add('hidden');
    }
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
        heroAtk: currentHeroAtk(),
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
    $('btn-title-lang').addEventListener('click', handleLanguageToggle);
    $('btn-setting-lang').addEventListener('click', handleLanguageToggle);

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
        showDialog(t('blessingTitle'), t('blessingMsg'));
      }
    });
    $('btn-title-password').addEventListener('click', () => openPasswordModal(false));
    if ($('btn-title-ura')) $('btn-title-ura').addEventListener('click', openUraConsentModal);
    if ($('btn-title-cert')) $('btn-title-cert').addEventListener('click', showCertificateScreen);
    if ($('btn-ending-ura')) $('btn-ending-ura').addEventListener('click', openUraConsentModal);
    if ($('btn-ending-cert')) $('btn-ending-cert').addEventListener('click', showCertificateScreen);
    if ($('btn-ura-consent-cancel')) {
      $('btn-ura-consent-cancel').addEventListener('click', () => {
        Audio.playSE('cancel');
        closeModal('modal-ura-consent');
      });
    }
    if ($('btn-ura-consent-ok')) {
      $('btn-ura-consent-ok').addEventListener('click', () => {
        Audio.playSE('decide');
        closeModal('modal-ura-consent');
        save.heroChosen = true;
        save.goddessBlessed = true;
        enterFloor(11);
        switchView('dungeon');
      });
    }
    if ($('btn-pw-tab-main')) $('btn-pw-tab-main').addEventListener('click', () => { Audio.playSE('cursor'); switchPasswordTab('main'); });
    if ($('btn-pw-tab-ura')) $('btn-pw-tab-ura').addEventListener('click', () => { Audio.playSE('cursor'); switchPasswordTab('ura'); });
    if ($('input-cert-name')) {
      $('input-cert-name').addEventListener('input', (e) => {
        save.playerName = e.target.value;
        Storage.writeSave(save);
        renderCertificateCanvas();
      });
    }
    if ($('btn-cert-save')) {
      $('btn-cert-save').addEventListener('click', () => {
        const cvs = $('cert-canvas');
        if (!cvs) return;
        renderCertificateCanvas();
        const a = document.createElement('a');
        a.download = 'kukuquest_certificate.png';
        a.href = cvs.toDataURL('image/png');
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        Audio.playSE('card');
      });
    }
    if ($('btn-cert-print')) {
      $('btn-cert-print').addEventListener('click', () => {
        renderCertificateCanvas();
        Audio.playSE('decide');
        window.print();
      });
    }
    if ($('btn-cert-back')) {
      $('btn-cert-back').addEventListener('click', () => {
        Audio.playSE('decide');
        syncTopHud();
        switchView('title');
      });
    }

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
    $('btn-open-zukan').addEventListener('click', () => openZukanModal(false));
    $('btn-return-title').addEventListener('click', () => openPasswordModal(true));

    document.querySelectorAll('.num-key').forEach((btn) => {
      btn.addEventListener('click', () => appendDigit(btn.dataset.num));
    });
    $('btn-key-clear').addEventListener('click', clearInput);
    $('btn-key-enter').addEventListener('click', () => submitAnswer());
    if ($('btn-hw-clear')) $('btn-hw-clear').addEventListener('click', clearInput);
    if ($('btn-hw-enter')) $('btn-hw-enter').addEventListener('click', () => submitAnswer());
    if ($('btn-clear-tens')) $('btn-clear-tens').addEventListener('click', () => { Audio.playSE('cancel'); if (tensPad) tensPad.clear(); });
    if ($('btn-clear-ones')) $('btn-clear-ones').addEventListener('click', () => { Audio.playSE('cancel'); if (onesPad) onesPad.clear(); });
    if ($('btn-mode-hw')) $('btn-mode-hw').addEventListener('click', () => setInputMode('handwriting'));
    if ($('btn-mode-pad')) $('btn-mode-pad').addEventListener('click', () => setInputMode('keypad'));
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
      $('pw-status').textContent = t('pwCopied');
    });

    if ($('btn-qr-zoom')) $('btn-qr-zoom').addEventListener('click', openQrModal);
    if ($('btn-qr-canvas-tap')) $('btn-qr-canvas-tap').addEventListener('click', openQrModal);
    if ($('btn-copy-qr-url')) {
      $('btn-copy-qr-url').addEventListener('click', () => {
        const url = getShareUrl();
        if (navigator.clipboard) navigator.clipboard.writeText(url).catch(() => {});
        Audio.playSE('decide');
        if ($('qr-copy-status')) $('qr-copy-status').textContent = t('qrCopiedMsg');
      });
    }

    $('btn-pw-go-title').addEventListener('click', () => {
      closeModal('modal-password');
      switchView('title');
    });

    $('btn-load-pw').addEventListener('click', () => {
      const rawPw = I18n.getLang() === 'en' ? $('input-password').value : pwGojuonValue;
      if (pwTabMode === 'ura') {
        const parsedUra = Storage.decodeUraPassword(rawPw);
        if (!parsedUra) {
          Audio.playSE('cancel');
          $('pw-status').textContent = t('pwUraBad');
          return;
        }
        openPwChallenge('ura', parsedUra);
        return;
      }
      const parsed = Storage.decodePassword(rawPw);
      if (!parsed) {
        Audio.playSE('cancel');
        $('pw-status').textContent = t('pwInvalidDevice');
        return;
      }
      openPwChallenge('main', parsed);
    });

    document.querySelectorAll('.pw-chal-key').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (!pwChallenge || pwChallenge.locked || pwChallenge.input.length >= 2) return;
        Audio.playSE('cursor');
        pwChallenge.input += btn.dataset.num;
        renderPwChallenge();
      });
    });
    if ($('btn-pw-chal-clear')) {
      $('btn-pw-chal-clear').addEventListener('click', () => {
        if (!pwChallenge || pwChallenge.locked) return;
        Audio.playSE('cancel');
        pwChallenge.input = '';
        renderPwChallenge();
      });
    }
    if ($('btn-pw-chal-submit')) {
      $('btn-pw-chal-submit').addEventListener('click', submitPwChallenge);
    }
    if ($('btn-pw-chal-cancel')) {
      $('btn-pw-chal-cancel').addEventListener('click', () => {
        pwChallenge = null;
        closeModal('modal-pw-challenge');
      });
    }
    document.querySelectorAll('.btn-se-test').forEach((btn) => {
      btn.addEventListener('click', () => {
        Audio.playSE(btn.dataset.se);
      });
    });

    $('btn-setting-mute').addEventListener('click', () => { Audio.toggleMute(); syncTopHud(); });
    $('range-bgm-vol').addEventListener('input', (e) => {
      const pct = parseInt(e.target.value, 10) || 0;
      Audio.setBgmVolume(pct / 100);
      $('ui-bgm-vol-val').textContent = `${pct}%`;
    });
    $('range-se-vol').addEventListener('input', (e) => {
      const pct = parseInt(e.target.value, 10) || 0;
      Audio.setSeVolume(pct / 100);
      $('ui-se-vol-val').textContent = `${pct}%`;
    });
    $('range-se-vol').addEventListener('change', () => {
      Audio.playSE('decide');
    });
    $('btn-setting-char').addEventListener('click', () => {
      closeModal('modal-settings');
      switchView('charselect');
    });
    $('btn-open-teacher').addEventListener('click', () => {
      closeModal('modal-settings');
      $('input-teacher-pw').value = '';
      $('teacher-pw-status').textContent = '';
      $('teacher-auth-box').classList.remove('hidden');
      $('teacher-panel').classList.add('hidden');
      openModal('modal-teacher');
    });
    const tryUnlockTeacher = () => {
      const pw = ($('input-teacher-pw').value || '').trim().toLowerCase();
      if (pw === 'sensei') {
        Audio.playSE('decide');
        $('teacher-auth-box').classList.add('hidden');
        $('teacher-panel').classList.remove('hidden');
      } else {
        Audio.playSE('cancel');
        $('teacher-pw-status').textContent = t('teacherPwWrong');
      }
    };
    $('btn-teacher-unlock').addEventListener('click', tryUnlockTeacher);
    $('input-teacher-pw').addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); tryUnlockTeacher(); }
    });
    $('btn-test-jump').addEventListener('click', () => {
      const val = $('select-test-floor').value;
      closeModal('modal-teacher');
      $('teacher-auth-box').classList.remove('hidden');
      $('teacher-panel').classList.add('hidden');
      if (val === 'throne') {
        startInfinityCastleSequence();
      } else if (val === '11') {
        openUraConsentModal();
      } else if (val === 'cert') {
        showCertificateScreen();
      } else {
        const dan = parseInt(val, 10) || 1;
        save.heroChosen = true;
        save.goddessBlessed = true;
        enterFloor(dan);
        switchView('dungeon');
      }
    });
    $('btn-reset-save').addEventListener('click', () => {
      showDialog(t('dialogConfirmResetTitle'), t('dialogConfirmResetMsg'), () => {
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
      if (!$('modal-pw-challenge').classList.contains('hidden') && pwChallenge && !pwChallenge.locked) {
        if (e.key >= '0' && e.key <= '9' && pwChallenge.input.length < 2) {
          e.preventDefault();
          pwChallenge.input += e.key;
          renderPwChallenge();
        } else if (e.key === 'Backspace' || e.key === 'Escape') {
          e.preventDefault();
          pwChallenge.input = '';
          renderPwChallenge();
        } else if (e.key === 'Enter') {
          e.preventDefault();
          submitPwChallenge();
        }
        return;
      }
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
    initHandwritingPads();
    initPasswordGojuonBoard();
    bindEvents();
    renderTitleQR();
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
