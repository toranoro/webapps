/**
 * Saiki Push! - アプリケーションコントローラ
 * マルチデバイス操作(キーボード/D-Pad/スワイプ/スマートタップ)、PWA/全画面、厳格キャッシュ管理
 */

import { STAGES, SPECIALTIES, CHAPTERS } from './stages.js';
import { PuzzleGame, DIR_MAP } from './game.js';
import { BoardRenderer } from './renderer.js';
import { sound } from './sound.js';

const APP_VERSION = '1.2.0.20261227222747';
const STORAGE_KEY = 'saiki_push_save_v1';

const game = new PuzzleGame();
const canvas = document.getElementById('gameCanvas');
const boardWrap = document.getElementById('boardWrap');
const renderer = new BoardRenderer(canvas);

let progress = loadProgress();
let autoWalkTimer = null;
let toastTimer = null;
let deferredInstallPrompt = null;
let dpadHidden = localStorage.getItem('saiki_push_dpad_hidden') === '1';
let activeChapterId = 1;

// UI要素参照
const el = {
  headerStageNum: document.getElementById('headerStageNum'),
  hudSpecialtyBadge: document.getElementById('hudSpecialtyBadge'),
  hudStageTitle: document.getElementById('hudStageTitle'),
  hudGoals: document.getElementById('hudGoals'),
  hudMoves: document.getElementById('hudMoves'),
  hudPar: document.getElementById('hudPar'),
  metricHookBox: document.getElementById('metricHookBox'),
  hudHooks: document.getElementById('hudHooks'),
  toastBanner: document.getElementById('toastBanner'),
  controlsPanel: document.getElementById('controlsPanel'),
  btnUndo: document.getElementById('btnUndo'),
  btnRetry: document.getElementById('btnRetry'),
  btnHook: document.getElementById('btnHook'),
  btnHookCount: document.getElementById('btnHookCount'),
  btnHint: document.getElementById('btnHint'),
  btnToggleDpad: document.getElementById('btnToggleDpad'),
  btnStageSelect: document.getElementById('btnStageSelect'),
  btnTitleHome: document.getElementById('btnTitleHome'),
  btnInstall: document.getElementById('btnInstall'),
  btnFullscreen: document.getElementById('btnFullscreen'),
  btnEncyclopedia: document.getElementById('btnEncyclopedia'),
  badgeUnlocked: document.getElementById('badgeUnlocked'),
  btnSound: document.getElementById('btnSound'),
  iconSound: document.getElementById('iconSound'),
  btnSettings: document.getElementById('btnSettings'),
  titleScreen: document.getElementById('titleScreen'),
  btnTitleInstall: document.getElementById('btnTitleInstall'),
  btnTitleFullscreen: document.getElementById('btnTitleFullscreen'),
  btnTitleSound: document.getElementById('btnTitleSound'),
  iconTitleSound: document.getElementById('iconTitleSound'),
  btnTitleSettings: document.getElementById('btnTitleSettings'),
  tpCleared: document.getElementById('tpCleared'),
  tpStars: document.getElementById('tpStars'),
  tpSpecs: document.getElementById('tpSpecs'),
  btnTitlePlay: document.getElementById('btnTitlePlay'),
  titlePlayLabel: document.getElementById('titlePlayLabel'),
  btnTitleStages: document.getElementById('btnTitleStages'),
  btnTitleEncyclopedia: document.getElementById('btnTitleEncyclopedia'),
  btnTitleFromStart: document.getElementById('btnTitleFromStart'),
  modalStages: document.getElementById('modalStages'),
  summaryCleared: document.getElementById('summaryCleared'),
  summaryStars: document.getElementById('summaryStars'),
  btnJumpNextUncleared: document.getElementById('btnJumpNextUncleared'),
  chapterTabs: document.getElementById('chapterTabs'),
  stageListContainer: document.getElementById('stageListContainer'),
  modalClear: document.getElementById('modalClear'),
  clearStars: document.getElementById('clearStars'),
  clearRankText: document.getElementById('clearRankText'),
  clearMoves: document.getElementById('clearMoves'),
  clearPar: document.getElementById('clearPar'),
  clearSpecialtyCard: document.getElementById('clearSpecialtyCard'),
  btnClearReplay: document.getElementById('btnClearReplay'),
  btnClearNext: document.getElementById('btnClearNext'),
  modalEncyclopedia: document.getElementById('modalEncyclopedia'),
  encyclopediaContainer: document.getElementById('encyclopediaContainer'),
  modalSettings: document.getElementById('modalSettings'),
  appVersionText: document.getElementById('appVersionText'),
  btnClearCacheReload: document.getElementById('btnClearCacheReload'),
  btnResetProgress: document.getElementById('btnResetProgress')
};

function loadProgress() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        currentStage: Number.isInteger(parsed.currentStage) ? parsed.currentStage : 0,
        cleared: parsed.cleared || {}
      };
    }
  } catch (_) {}
  return { currentStage: 0, cleared: {} };
}

function saveProgress() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
  } catch (_) {}
}

function showToast(msg, duration = 2600) {
  el.toastBanner.textContent = msg;
  el.toastBanner.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    el.toastBanner.classList.add('hidden');
  }, duration);
}

function stopAutoWalk() {
  if (autoWalkTimer) {
    clearTimeout(autoWalkTimer);
    autoWalkTimer = null;
  }
}

function startStage(index) {
  stopAutoWalk();
  game.loadStage(index);
  progress.currentStage = game.stageIndex;
  saveProgress();
  renderer.syncImmediate(game);
  resizeBoard();
  updateHUD();
}

function resizeBoard() {
  const rect = boardWrap.getBoundingClientRect();
  renderer.resize(rect.width, rect.height, game);
}

function getUnlockedSpecialties() {
  const set = new Set();
  for (const st of STAGES) {
    if (progress.cleared[st.id]) {
      set.add(st.specialtyId);
    }
  }
  return set;
}

function updateHUD() {
  const st = game.stage;
  const spec = SPECIALTIES[st.specialtyId] || SPECIALTIES.buri;
  const onGoalCount = game.boxes.filter((b) => game.goals.has(game.key(b.x, b.y))).length;

  el.headerStageNum.textContent = `Lv.${game.stageIndex + 1} / ${STAGES.length}`;
  el.hudSpecialtyBadge.textContent = spec.name;
  el.hudSpecialtyBadge.style.background = spec.color;
  el.hudStageTitle.textContent = st.title;
  el.hudGoals.textContent = `${onGoalCount} / ${game.boxes.length}`;
  el.hudMoves.textContent = String(game.moves);
  el.hudPar.textContent = String(st.parMoves);

  if ((st.hooks || 0) > 0) {
    el.metricHookBox.classList.remove('hidden');
    el.btnHook.classList.remove('hidden');
    el.hudHooks.textContent = String(game.hooksLeft);
    el.btnHookCount.textContent = String(game.hooksLeft);
    el.btnHook.disabled = game.hooksLeft <= 0;
    el.btnHook.classList.toggle('active', game.hookMode);
  } else {
    el.metricHookBox.classList.add('hidden');
    el.btnHook.classList.add('hidden');
    el.btnHook.classList.remove('active');
  }

  el.btnUndo.disabled = game.history.length === 0;
  el.iconSound.textContent = sound.isMuted() ? '🔇' : '🔊';

  const unlockedSet = getUnlockedSpecialties();
  const totalSpecs = Object.keys(SPECIALTIES).length;
  el.badgeUnlocked.textContent = `${unlockedSet.size}/${totalSpecs}`;
}

function executeStep(dirName, options = {}) {
  const result = game.step(dirName, options);
  if (!result.ok) {
    sound.blocked();
    updateHUD();
    return false;
  }

  if (result.action === 'move') {
    sound.move();
  } else if (result.action === 'push') {
    sound.push();
  } else if (result.action === 'ice') {
    sound.iceSlide();
  } else if (result.action === 'hook') {
    sound.hook();
  }

  if (result.goalReached) {
    sound.goalSnap();
    const pushedBox = game.boxes.find((b) => game.goals.has(game.key(b.x, b.y)) && b.x === game.player.x + (DIR_MAP[dirName]?.dx || 0));
    if (pushedBox) {
      renderer.spawnSparkles(pushedBox.x, pushedBox.y);
    }
  }

  updateHUD();

  if (result.solved) {
    stopAutoWalk();
    setTimeout(() => handleStageClear(), 220);
  }
  return true;
}

function handleStageClear() {
  sound.clear();
  const st = game.stage;
  const spec = SPECIALTIES[st.specialtyId] || SPECIALTIES.buri;
  const stars = game.getStars();

  const prev = progress.cleared[st.id];
  const bestMoves = prev ? Math.min(prev.bestMoves, game.moves) : game.moves;
  const bestStars = prev ? Math.max(prev.stars, stars) : stars;
  progress.cleared[st.id] = { stars: bestStars, bestMoves };
  saveProgress();
  updateHUD();

  el.clearStars.textContent = '★'.repeat(stars) + '☆'.repeat(3 - stars);
  const isFinal = game.stageIndex === STAGES.length - 1;
  el.clearRankText.textContent = isFinal
    ? '🏆 全100レベル制覇！佐伯出荷マスター！'
    : stars === 3
      ? '特選出荷ランク！（目標以内達成）'
      : stars === 2
        ? '上出荷ランク！'
        : '出荷完了！';
  el.clearMoves.textContent = String(game.moves);
  el.clearPar.textContent = String(st.parMoves);

  el.clearSpecialtyCard.innerHTML = `
    <h4>🎁 図鑑登録：${spec.name}（${spec.area}）</h4>
    <p><strong>${spec.catchcopy}</strong><br>${spec.description}</p>
  `;

  const hasNext = game.stageIndex < STAGES.length - 1;
  el.btnClearNext.textContent = hasNext ? '次のレベルへ ▶' : 'Lv.1から遊ぶ ↺';
  openModal('modalClear');
}

function toggleHookMode() {
  if (game.hooksLeft <= 0) return;
  const targets = game.getPullableTargets();
  if (targets.length === 1 && !game.hookMode) {
    // 隣接する引ける箱が1つだけならワンタップで即座に引き寄せる
    executeStep(targets[0].dirName, { forceHook: true });
    showToast('🪝 手鉤で荷物を引き寄せました！');
    return;
  }
  game.hookMode = !game.hookMode;
  updateHUD();
  if (game.hookMode) {
    showToast('🪝 手鉤モードON：引きたい箱の方向へ操作（または箱をタップ）');
  } else {
    showToast('手鉤モードを解除しました', 1500);
  }
}

// モーダル制御
function openModal(id) {
  stopAutoWalk();
  const modal = document.getElementById(id);
  if (modal) modal.classList.remove('hidden');
}

function closeModal(id) {
  const modal = document.getElementById(id);
  if (modal) modal.classList.add('hidden');
}

function isAnyModalOpen() {
  return !!document.querySelector('.modal-backdrop:not(.hidden)');
}

function renderStageList(targetChapter = null) {
  if (targetChapter !== null) {
    activeChapterId = targetChapter;
  } else {
    const curStage = game.stage || STAGES[0];
    activeChapterId = curStage.chapter || 1;
  }

  // 総計計算
  let clearedCount = 0;
  let totalStars = 0;
  let firstUnclearedIdx = -1;
  STAGES.forEach((st, i) => {
    const rec = progress.cleared[st.id];
    if (rec) {
      clearedCount++;
      totalStars += rec.stars;
    } else if (firstUnclearedIdx < 0) {
      firstUnclearedIdx = i;
    }
  });
  el.summaryCleared.textContent = `${clearedCount} / ${STAGES.length}`;
  el.summaryStars.textContent = `★ ${totalStars} / ${STAGES.length * 3}`;
  el.btnJumpNextUncleared.onclick = () => {
    const idx = firstUnclearedIdx >= 0 ? firstUnclearedIdx : 0;
    closeModal('modalStages');
    enterGame(idx);
  };

  // チャプタータブ描画
  el.chapterTabs.innerHTML = '';
  CHAPTERS.forEach((ch) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `chapter-tab${ch.id === activeChapterId ? ' active' : ''}`;
    btn.textContent = ch.label;
    btn.title = ch.title;
    btn.addEventListener('click', () => renderStageList(ch.id));
    el.chapterTabs.appendChild(btn);
  });

  // 選択チャプター内のステージ一覧描画
  el.stageListContainer.innerHTML = '';
  el.stageListContainer.scrollTop = 0;
  STAGES.forEach((st, idx) => {
    const stChapter = st.chapter || 1;
    if (stChapter !== activeChapterId) return;

    const spec = SPECIALTIES[st.specialtyId] || SPECIALTIES.buri;
    const rec = progress.cleared[st.id];
    const starsStr = rec ? '★'.repeat(rec.stars) + '☆'.repeat(3 - rec.stars) : '☆☆☆';
    const bestStr = rec ? `ベスト ${rec.bestMoves}手` : `目標 ${st.parMoves}手`;
    const hasIce = st.map.some((row) => row.includes('~'));
    const hasHook = (st.hooks || 0) > 0;
    const gimmickHtml =
      (hasIce ? '<span class="gimmick-pill">❄️氷</span>' : '') +
      (hasHook ? `<span class="gimmick-pill hook">🪝×${st.hooks}</span>` : '');

    const card = document.createElement('button');
    card.type = 'button';
    card.className = `stage-card${idx === game.stageIndex ? ' current' : ''}`;
    card.innerHTML = `
      <div class="stage-card-top">
        <span>Lv.${idx + 1} ・ ${spec.name}${gimmickHtml}</span>
        <span class="stage-card-stars">${starsStr}</span>
      </div>
      <div class="stage-card-title">${st.title}</div>
      <div class="stage-card-sub">${st.subtitle}（${bestStr}）</div>
    `;
    card.addEventListener('click', () => {
      closeModal('modalStages');
      enterGame(idx);
    });
    el.stageListContainer.appendChild(card);
  });
}

function renderEncyclopedia() {
  el.encyclopediaContainer.innerHTML = '';
  const unlockedSet = getUnlockedSpecialties();
  Object.values(SPECIALTIES).forEach((spec, idx) => {
    const unlocked = unlockedSet.has(spec.id);
    const firstStage = STAGES.find((s) => s.specialtyId === spec.id);

    const card = document.createElement('div');
    card.className = `enc-card${unlocked ? '' : ' locked'}`;
    if (unlocked) {
      card.innerHTML = `
        <div class="enc-area">📍 ${spec.area}（No.${idx + 1}）</div>
        <h3 class="enc-name">${spec.name}</h3>
        <p class="enc-catch">${spec.catchcopy}</p>
        <p class="enc-desc">${spec.description}</p>
      `;
    } else {
      const unlockHint = firstStage ? `Lv.${firstStage.id} などのクリアで解放` : '関連ステージクリアで解放';
      card.innerHTML = `
        <div class="enc-area">📍 ${unlockHint}</div>
        <h3 class="enc-name">？？？</h3>
        <p class="enc-desc">${spec.area}の名産品です。対応ステージを出荷完了すると図鑑に登録されます。</p>
      `;
    }
    el.encyclopediaContainer.appendChild(card);
  });
}

// D-Pad 制御（長押しリピート対応）
let repeatTimer = null;
let repeatInterval = null;

function startDpadRepeat(dir) {
  stopAutoWalk();
  executeStep(dir);
  clearTimeout(repeatTimer);
  clearInterval(repeatInterval);
  repeatTimer = setTimeout(() => {
    repeatInterval = setInterval(() => {
      executeStep(dir);
    }, 135);
  }, 280);
}

function stopDpadRepeat() {
  clearTimeout(repeatTimer);
  clearInterval(repeatInterval);
}

document.querySelectorAll('.dpad-btn[data-dir]').forEach((btn) => {
  const dir = btn.dataset.dir;
  btn.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    sound.ensureContext();
    startDpadRepeat(dir);
  });
  btn.addEventListener('pointerup', stopDpadRepeat);
  btn.addEventListener('pointercancel', stopDpadRepeat);
  btn.addEventListener('pointerleave', stopDpadRepeat);
});

// 盤面スワイプ＆スマートタップ
let touchOrigin = null;
let swipeConsumed = false;

canvas.addEventListener('pointerdown', (e) => {
  if (isAnyModalOpen()) return;
  sound.ensureContext();
  canvas.setPointerCapture(e.pointerId);
  touchOrigin = { x: e.clientX, y: e.clientY };
  swipeConsumed = false;
});

canvas.addEventListener('pointermove', (e) => {
  if (!touchOrigin || isAnyModalOpen()) return;
  const dx = e.clientX - touchOrigin.x;
  const dy = e.clientY - touchOrigin.y;
  const threshold = Math.max(22, renderer.tileSize * 0.55);

  if (Math.abs(dx) >= threshold || Math.abs(dy) >= threshold) {
    stopAutoWalk();
    let dir;
    if (Math.abs(dx) > Math.abs(dy)) {
      dir = dx > 0 ? 'right' : 'left';
    } else {
      dir = dy > 0 ? 'down' : 'up';
    }
    executeStep(dir);
    touchOrigin = { x: e.clientX, y: e.clientY };
    swipeConsumed = true;
  }
});

canvas.addEventListener('pointerup', (e) => {
  if (!touchOrigin) return;
  if (!swipeConsumed && !isAnyModalOpen()) {
    handleBoardTap(e.clientX, e.clientY);
  }
  touchOrigin = null;
  swipeConsumed = false;
});

canvas.addEventListener('pointercancel', () => {
  touchOrigin = null;
  swipeConsumed = false;
});

function handleBoardTap(clientX, clientY) {
  stopAutoWalk();
  const { gx, gy } = renderer.clientToGrid(clientX, clientY);
  if (!game.inBounds(gx, gy)) return;

  const dx = gx - game.player.x;
  const dy = gy - game.player.y;

  // 隣接1マス（空きまたは箱）なら直接ステップ
  if (Math.abs(dx) + Math.abs(dy) === 1) {
    let dir = 'up';
    if (dx === 1) dir = 'right';
    else if (dx === -1) dir = 'left';
    else if (dy === 1) dir = 'down';
    executeStep(dir);
    return;
  }

  // 空きマスならBFS自動歩行
  const path = game.findWalkPath(gx, gy);
  if (!path || path.length === 0) return;

  let stepIdx = 0;
  const walkNext = () => {
    if (stepIdx >= path.length) {
      autoWalkTimer = null;
      return;
    }
    const ok = executeStep(path[stepIdx]);
    stepIdx += 1;
    if (ok && stepIdx < path.length) {
      autoWalkTimer = setTimeout(walkNext, 70);
    } else {
      autoWalkTimer = null;
    }
  };
  walkNext();
}

// キーボード操作
window.addEventListener('keydown', (e) => {
  if (isAnyModalOpen()) {
    if (e.key === 'Escape') {
      document.querySelectorAll('.modal-backdrop').forEach((m) => m.classList.add('hidden'));
    }
    return;
  }

  if (isTitleVisible()) {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      enterGame(progress.currentStage || 0);
    }
    return;
  }

  const key = e.key.toLowerCase();
  const forceHook = e.shiftKey;
  let dir = null;

  if (e.key === 'ArrowUp' || key === 'w') dir = 'up';
  else if (e.key === 'ArrowDown' || key === 's') dir = 'down';
  else if (e.key === 'ArrowLeft' || key === 'a') dir = 'left';
  else if (e.key === 'ArrowRight' || key === 'd') dir = 'right';

  if (dir) {
    e.preventDefault();
    stopAutoWalk();
    sound.ensureContext();
    executeStep(dir, { forceHook });
    return;
  }

  if (key === 'z' || e.key === 'Backspace') {
    e.preventDefault();
    stopAutoWalk();
    if (game.undo()) {
      sound.undo();
      updateHUD();
    }
  } else if (key === 'r') {
    e.preventDefault();
    startStage(game.stageIndex);
  } else if (key === ' ' || key === 'e') {
    e.preventDefault();
    toggleHookMode();
  } else if (key === 'h') {
    e.preventDefault();
    showToast(`💡 ${game.stage.hint}`, 4500);
  } else if (key === 'f') {
    e.preventDefault();
    toggleFullscreen();
  }
});

// ボタンイベント
el.btnUndo.addEventListener('click', () => {
  sound.ensureContext();
  stopAutoWalk();
  if (game.undo()) {
    sound.undo();
    updateHUD();
  }
});

el.btnRetry.addEventListener('click', () => {
  sound.ensureContext();
  startStage(game.stageIndex);
  showToast('ステージを最初からやり直しました', 1500);
});

el.btnHook.addEventListener('click', () => {
  sound.ensureContext();
  toggleHookMode();
});

el.btnHint.addEventListener('click', () => {
  sound.ensureContext();
  showToast(`💡 ${game.stage.hint}`, 4800);
});

function applyDpadVisibility() {
  el.controlsPanel.classList.toggle('dpad-hidden', dpadHidden);
  const txt = el.btnToggleDpad.querySelector('.ctrl-txt');
  if (txt) txt.textContent = dpadHidden ? 'キー表示' : 'キー隠す';
  requestAnimationFrame(resizeBoard);
}

el.btnToggleDpad.addEventListener('click', () => {
  dpadHidden = !dpadHidden;
  try {
    localStorage.setItem('saiki_push_dpad_hidden', dpadHidden ? '1' : '0');
  } catch (_) {}
  applyDpadVisibility();
});

el.btnStageSelect.addEventListener('click', () => {
  renderStageList();
  openModal('modalStages');
});

el.btnEncyclopedia.addEventListener('click', () => {
  renderEncyclopedia();
  openModal('modalEncyclopedia');
});

function isTitleVisible() {
  return !el.titleScreen.classList.contains('hidden');
}

function updateTitleScreen() {
  let clearedCount = 0;
  let totalStars = 0;
  STAGES.forEach((st) => {
    const rec = progress.cleared[st.id];
    if (rec) {
      clearedCount++;
      totalStars += rec.stars;
    }
  });
  const unlockedSpecs = getUnlockedSpecialties().size;
  const totalSpecs = Object.keys(SPECIALTIES).length;

  el.tpCleared.textContent = `${clearedCount} / ${STAGES.length}`;
  el.tpStars.textContent = `★ ${totalStars} / ${STAGES.length * 3}`;
  el.tpSpecs.textContent = `${unlockedSpecs} / ${totalSpecs}`;

  const resumeIdx = Math.max(0, Math.min(STAGES.length - 1, progress.currentStage || 0));
  const hasProgress = clearedCount > 0 || resumeIdx > 0;
  el.titlePlayLabel.textContent = hasProgress
    ? `つづきから遊ぶ（Lv.${resumeIdx + 1}）`
    : 'はじめから遊ぶ（Lv.1）';
  el.btnTitleFromStart.classList.toggle('hidden', !hasProgress);
  el.iconTitleSound.textContent = sound.isMuted() ? '🔇' : '🔊';
}

function showTitleScreen() {
  stopAutoWalk();
  document.querySelectorAll('.modal-backdrop').forEach((m) => m.classList.add('hidden'));
  updateTitleScreen();
  el.titleScreen.classList.remove('hidden');
}

function enterGame(stageIndex) {
  sound.ensureContext();
  sound.start();
  el.titleScreen.classList.add('hidden');
  startStage(stageIndex);
  requestAnimationFrame(resizeBoard);
}

el.btnTitleHome.addEventListener('click', showTitleScreen);

el.btnTitlePlay.addEventListener('click', () => {
  enterGame(progress.currentStage || 0);
});

el.btnTitleFromStart.addEventListener('click', () => {
  enterGame(0);
});

el.btnTitleStages.addEventListener('click', () => {
  renderStageList();
  openModal('modalStages');
});

el.btnTitleEncyclopedia.addEventListener('click', () => {
  renderEncyclopedia();
  openModal('modalEncyclopedia');
});

el.btnTitleSound.addEventListener('click', () => {
  sound.toggleMute();
  if (!sound.isMuted()) sound.ensureContext();
  updateHUD();
  updateTitleScreen();
});

el.btnTitleSettings.addEventListener('click', () => {
  el.appVersionText.textContent = APP_VERSION;
  openModal('modalSettings');
});

el.btnTitleFullscreen.addEventListener('click', toggleFullscreen);

el.btnSound.addEventListener('click', () => {
  sound.toggleMute();
  if (!sound.isMuted()) sound.ensureContext();
  updateHUD();
  updateTitleScreen();
});

el.btnSettings.addEventListener('click', () => {
  el.appVersionText.textContent = APP_VERSION;
  openModal('modalSettings');
});

el.btnClearReplay.addEventListener('click', () => {
  closeModal('modalClear');
  startStage(game.stageIndex);
});

el.btnClearNext.addEventListener('click', () => {
  closeModal('modalClear');
  const next = game.stageIndex < STAGES.length - 1 ? game.stageIndex + 1 : 0;
  startStage(next);
});

document.querySelectorAll('[data-close]').forEach((btn) => {
  btn.addEventListener('click', () => closeModal(btn.dataset.close));
});

document.querySelectorAll('.modal-backdrop').forEach((backdrop) => {
  backdrop.addEventListener('click', (e) => {
    if (e.target === backdrop) {
      backdrop.classList.add('hidden');
    }
  });
});

// 全画面表示（Chrome Fullscreen API + iOS Safariガイド）
async function toggleFullscreen() {
  const docEl = document.documentElement;
  const isFs = !!(document.fullscreenElement || document.webkitFullscreenElement);

  if (isFs) {
    try {
      if (document.exitFullscreen) await document.exitFullscreen();
      else if (document.webkitExitFullscreen) await document.webkitExitFullscreen();
    } catch (_) {}
    return;
  }

  const req = docEl.requestFullscreen || docEl.webkitRequestFullscreen;
  if (req) {
    try {
      await req.call(docEl);
      return;
    } catch (_) {
      // iOS Safari 等で拒否・未対応時はガイドモーダルを表示
    }
  }

  if (window.navigator.standalone) {
    showToast('すでに全画面アプリモードで動作中です！');
  } else {
    el.appVersionText.textContent = APP_VERSION;
    openModal('modalSettings');
    showToast('Safariでは「ホーム画面に追加」で全画面表示できます', 3500);
  }
}

el.btnFullscreen.addEventListener('click', toggleFullscreen);

// Chrome PWA インストールプロンプト
async function handleInstallClick() {
  if (!deferredInstallPrompt) return;
  deferredInstallPrompt.prompt();
  await deferredInstallPrompt.userChoice;
  deferredInstallPrompt = null;
  el.btnInstall.classList.add('hidden');
  el.btnTitleInstall.classList.add('hidden');
}

window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferredInstallPrompt = e;
  el.btnInstall.classList.remove('hidden');
  el.btnTitleInstall.classList.remove('hidden');
});

el.btnInstall.addEventListener('click', handleInstallClick);
el.btnTitleInstall.addEventListener('click', handleInstallClick);

// キャッシュ強制クリア＆更新チェック
async function purgeCachesAndReload() {
  try {
    if ('caches' in window) {
      const keys = await caches.keys();
      await Promise.all(keys.map((k) => caches.delete(k)));
    }
    if ('serviceWorker' in navigator) {
      const regs = await navigator.serviceWorker.getRegistrations();
      await Promise.all(regs.map((r) => r.unregister()));
    }
  } catch (_) {}
  const url = new URL(window.location.href);
  url.searchParams.set('nocache', String(Date.now()));
  window.location.replace(url.toString());
}

el.btnClearCacheReload.addEventListener('click', purgeCachesAndReload);

el.btnResetProgress.addEventListener('click', () => {
  if (window.confirm('クリア記録と図鑑データを初期化しますか？')) {
    progress = { currentStage: 0, cleared: {} };
    saveProgress();
    closeModal('modalSettings');
    startStage(0);
    updateTitleScreen();
    showToast('セーブデータを初期化しました');
  }
});

async function checkRemoteVersion() {
  if (!window.location.protocol.startsWith('http')) return;
  try {
    const res = await fetch(`./version.json?t=${Date.now()}`, { cache: 'no-store' });
    if (!res.ok) return;
    const data = await res.json();
    if (data && data.version && data.version !== APP_VERSION) {
      showToast('最新バージョンを検出しました。更新します...', 2000);
      setTimeout(purgeCachesAndReload, 600);
    }
  } catch (_) {}
}

function registerNoCacheServiceWorker() {
  if (!window.location.protocol.startsWith('http')) return;
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker
      .register(`./sw.js?v=${APP_VERSION}`, { updateViaCache: 'none' })
      .then((reg) => reg.update().catch(() => {}))
      .catch(() => {});
  }
}

// 誤操作・ピンチズーム・スクロールの徹底ガード
function installViewportGuards() {
  const prevent = (e) => e.preventDefault();

  ['gesturestart', 'gesturechange', 'gestureend', 'dragstart', 'contextmenu'].forEach((ev) => {
    document.addEventListener(ev, prevent, { passive: false });
  });

  document.addEventListener(
    'touchstart',
    (e) => {
      if (e.touches.length > 1) e.preventDefault();
    },
    { passive: false }
  );

  document.addEventListener(
    'touchmove',
    (e) => {
      if (e.touches.length > 1) {
        e.preventDefault();
        return;
      }
      // モーダル内のスクロール領域以外はスクロール禁止
      if (!e.target.closest('.modal-body')) {
        e.preventDefault();
      }
    },
    { passive: false }
  );

  window.addEventListener(
    'wheel',
    (e) => {
      if (e.ctrlKey || e.metaKey || !e.target.closest('.modal-body')) {
        e.preventDefault();
      }
    },
    { passive: false }
  );
}

// ResizeObserver による縦横回転・ウィンドウ変更即応
const ro = new ResizeObserver(() => resizeBoard());
ro.observe(boardWrap);
window.addEventListener('orientationchange', () => setTimeout(resizeBoard, 120));
window.addEventListener('resize', resizeBoard);
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') {
    checkRemoteVersion();
  }
});

// 描画ループ
function tick(now) {
  renderer.render(now, game);
  requestAnimationFrame(tick);
}

// 初期化
installViewportGuards();
registerNoCacheServiceWorker();
checkRemoteVersion();
applyDpadVisibility();
startStage(progress.currentStage || 0);
updateTitleScreen();
requestAnimationFrame(tick);
