/* New Year Game Pack - Game #3: 福笑い (Fukuwarai Puzzle & Creative)
 * Features:
 *   - 3 face bases: おかめ / ひょっとこ / 紅白だるま
 *   - 3 expression prompts: 基本の笑顔 / おこった顔 / びっくりの顔
 *   - 2 play modes: 🙈 目隠しチャレンジ (scored) / 🎨 自由におえかき (sandbox)
 *   - Pointer Events drag & drop + tap-to-place fallback + rotate (-15° / +15°)
 *   - Pure HTML5 Canvas PNG export (zero external deps, file:// safe!)
 */
'use strict';

window.NYGP = window.NYGP || {};
NYGP.Games = NYGP.Games || {};

NYGP.Games.fukuwarai = (function () {
  const BOARD_W = 320;
  const BOARD_H = 360;

  const FACES = {
    okame: { id: 'okame', label: 'おかめ', emoji: '👩' },
    hyottoko: { id: 'hyottoko', label: 'ひょっとこ', emoji: '🤪' },
    daruma: { id: 'daruma', label: 'だるま', emoji: '🎎' }
  };

  const PLAY_MODES = {
    blind: { id: 'blind', label: '🙈 目隠しチャレンジ', desc: 'お手本を見てから目隠しで配置！採点＆コイン獲得' },
    free: { id: 'free', label: '🎨 自由におえかき', desc: '見えながら自由に配置＆回転して画像保存！' }
  };

  const PROMPTS = {
    smile: {
      id: 'smile',
      label: '基本の笑顔',
      emoji: '😊',
      targets: {
        browL: { x: 112, y: 128, rot: -10 },
        browR: { x: 208, y: 128, rot: 10 },
        eyeL: { x: 114, y: 170, rot: 0 },
        eyeR: { x: 206, y: 170, rot: 0 },
        nose: { x: 160, y: 214, rot: 0 },
        mouth: { x: 160, y: 266, rot: 0 }
      }
    },
    angry: {
      id: 'angry',
      label: 'おこった顔',
      emoji: '😠',
      targets: {
        browL: { x: 116, y: 138, rot: 22 },
        browR: { x: 204, y: 138, rot: -22 },
        eyeL: { x: 114, y: 172, rot: 10 },
        eyeR: { x: 206, y: 172, rot: -10 },
        nose: { x: 160, y: 216, rot: 0 },
        mouth: { x: 160, y: 272, rot: 180 }
      }
    },
    surprise: {
      id: 'surprise',
      label: 'びっくりの顔',
      emoji: '😲',
      targets: {
        browL: { x: 112, y: 114, rot: -18 },
        browR: { x: 208, y: 114, rot: 18 },
        eyeL: { x: 112, y: 168, rot: 0 },
        eyeR: { x: 208, y: 168, rot: 0 },
        nose: { x: 160, y: 218, rot: 0 },
        mouth: { x: 160, y: 276, rot: 0 }
      }
    }
  };

  const PART_DEFS = [
    { id: 'browL', label: '左眉', w: 60, h: 28 },
    { id: 'browR', label: '右眉', w: 60, h: 28 },
    { id: 'eyeL', label: '左目', w: 56, h: 36 },
    { id: 'eyeR', label: '右目', w: 56, h: 36 },
    { id: 'nose', label: '鼻', w: 46, h: 50 },
    { id: 'mouth', label: '口', w: 78, h: 42 }
  ];

  const RANKS = [
    { min: 92, name: '神の福笑い師', emoji: '👑', comment: '奇跡のバランス！正月から福が舞い込む！' },
    { min: 80, name: '笑顔の達人', emoji: '🎉', comment: 'お見事！とても美しい表情に仕上がりました！' },
    { min: 65, name: 'お笑い名人', emoji: '😆', comment: '味のあるナイス表情！みんなニッコリ！' },
    { min: 45, name: '珍アート誕生！', emoji: '🎨', comment: '個性爆発！これはこれで愛嬌バツグン！' },
    { min: 0, name: '大爆笑の傑作！', emoji: '🤣', comment: '笑う門には福来たる！最高の新年スタート！' }
  ];

  let containerEl = null;
  let callbacksRef = null;

  let selectedFaceId = 'okame';
  let selectedModeId = 'blind';
  let selectedBlindLevel = 'soft'; // 'soft' (ふつう) | 'dark' (ガチ・まっくら)
  let selectedPromptId = 'smile';
  let stagePhase = 'setup'; // setup | peek | play | reveal
  let selectedPartId = 'browL';
  let showGuide = false;

  // Map of partId -> { x, y, rot, placed }
  let placements = {};
  let lastScoreResult = null;
  let peekTimer = null;
  let dragGhostEl = null;
  let activeDrag = null;

  let ui = {};

  function getFace() {
    return FACES[selectedFaceId] || FACES.okame;
  }

  function getPrompt() {
    return PROMPTS[selectedPromptId] || PROMPTS.smile;
  }

  function getRank(val) {
    return RANKS.find((r) => val >= r.min) || RANKS[RANKS.length - 1];
  }

  function resetPlacements() {
    placements = {};
    PART_DEFS.forEach((p) => {
      placements[p.id] = { x: 160, y: 180, rot: 0, placed: false };
    });
    selectedPartId = PART_DEFS[0].id;
    lastScoreResult = null;
  }

  function clearPeekTimer() {
    if (peekTimer) {
      clearTimeout(peekTimer);
      peekTimer = null;
    }
  }

  function cleanupDrag() {
    if (dragGhostEl) {
      dragGhostEl.remove();
      dragGhostEl = null;
    }
    activeDrag = null;
  }

  function getFaceBaseSvg(faceId) {
    if (faceId === 'hyottoko') {
      return `
        <svg class="fuku-base-svg" viewBox="0 0 320 360" width="320" height="360" aria-hidden="true">
          <defs>
            <radialGradient id="skinH" cx="45%" cy="40%" r="60%">
              <stop offset="0%" stop-color="#ffe7c8"/>
              <stop offset="100%" stop-color="#f5c79a"/>
            </radialGradient>
          </defs>
          <!-- Background card -->
          <rect x="6" y="6" width="308" height="348" rx="22" fill="#fffaf0" stroke="#e4cfa9" stroke-width="3"/>
          <!-- Ears -->
          <ellipse cx="42" cy="186" rx="20" ry="30" fill="#f5c79a" stroke="#c78b56" stroke-width="3"/>
          <ellipse cx="278" cy="186" rx="20" ry="30" fill="#f5c79a" stroke="#c78b56" stroke-width="3"/>
          <!-- Face contour -->
          <ellipse cx="160" cy="196" rx="116" ry="128" fill="url(#skinH)" stroke="#c78b56" stroke-width="3.5"/>
          <!-- Tenugui headscarf (blue/white dots) -->
          <path d="M46,120 Q160,34 274,120 Q276,82 238,54 Q160,26 82,54 Q44,82 46,120 Z" fill="#1d4ed8" stroke="#1e3a8a" stroke-width="3"/>
          <path d="M44,116 Q160,76 276,116 L272,138 Q160,98 48,138 Z" fill="#2563eb" stroke="#1e3a8a" stroke-width="2.5"/>
          <g fill="#ffffff" opacity="0.88">
            <circle cx="88" cy="112" r="5"/><circle cx="122" cy="100" r="5"/><circle cx="160" cy="96" r="5"/>
            <circle cx="198" cy="100" r="5"/><circle cx="232" cy="112" r="5"/>
            <circle cx="105" cy="72" r="4"/><circle cx="160" cy="60" r="4"/><circle cx="215" cy="72" r="4"/>
          </g>
          <!-- Rosy cheeks -->
          <ellipse cx="86" cy="222" rx="22" ry="15" fill="#fb7185" opacity="0.35"/>
          <ellipse cx="234" cy="222" rx="22" ry="15" fill="#fb7185" opacity="0.35"/>
        </svg>
      `;
    }

    if (faceId === 'daruma') {
      return `
        <svg class="fuku-base-svg" viewBox="0 0 320 360" width="320" height="360" aria-hidden="true">
          <defs>
            <radialGradient id="darumaRed" cx="45%" cy="35%" r="65%">
              <stop offset="0%" stop-color="#ef4444"/>
              <stop offset="70%" stop-color="#b91c1c"/>
              <stop offset="100%" stop-color="#7f1d1d"/>
            </radialGradient>
          </defs>
          <rect x="6" y="6" width="308" height="348" rx="22" fill="#fffaf0" stroke="#e4cfa9" stroke-width="3"/>
          <!-- Outer Daruma Body -->
          <ellipse cx="160" cy="196" rx="126" ry="138" fill="url(#darumaRed)" stroke="#7f1d1d" stroke-width="4"/>
          <!-- Inner Gold Trim -->
          <ellipse cx="160" cy="186" rx="102" ry="96" fill="none" stroke="#f59e0b" stroke-width="6"/>
          <!-- Face Inner Cream -->
          <ellipse cx="160" cy="186" rx="96" ry="90" fill="#fff6e0" stroke="#b45309" stroke-width="2.5"/>
          <!-- Gold Belly Character 福 -->
          <text x="160" y="310" text-anchor="middle" font-size="38" font-weight="900" fill="#fde047" stroke="#92400e" stroke-width="1.5" font-family="Yu Mincho, serif">福</text>
          <!-- Rosy cheeks -->
          <ellipse cx="94" cy="212" rx="18" ry="12" fill="#f87171" opacity="0.28"/>
          <ellipse cx="226" cy="212" rx="18" ry="12" fill="#f87171" opacity="0.28"/>
        </svg>
      `;
    }

    // Default: okame (おかめ)
    return `
      <svg class="fuku-base-svg" viewBox="0 0 320 360" width="320" height="360" aria-hidden="true">
        <defs>
          <radialGradient id="skinO" cx="46%" cy="38%" r="62%">
            <stop offset="0%" stop-color="#fff8f0"/>
            <stop offset="78%" stop-color="#ffebd8"/>
            <stop offset="100%" stop-color="#f6d1b6"/>
          </radialGradient>
        </defs>
        <rect x="6" y="6" width="308" height="348" rx="22" fill="#fffaf0" stroke="#e4cfa9" stroke-width="3"/>
        <!-- Hair back -->
        <path d="M36,204 Q32,70 160,44 Q288,70 284,204 Q284,122 246,104 Q160,72 74,104 Q36,122 36,204 Z" fill="#1c1917"/>
        <!-- Face base -->
        <ellipse cx="160" cy="198" rx="120" ry="128" fill="url(#skinO)" stroke="#dfb293" stroke-width="3.5"/>
        <!-- Traditional Okame curved hairline -->
        <path d="M40,180 Q46,96 160,82 Q274,96 280,180 Q276,68 160,44 Q44,68 40,180 Z" fill="#1c1917"/>
        <!-- Gold hair ribbon -->
        <path d="M128,50 Q160,36 192,50" fill="none" stroke="#f59e0b" stroke-width="8" stroke-linecap="round"/>
        <circle cx="160" cy="46" r="9" fill="#dc2626" stroke="#fde047" stroke-width="3"/>
        <!-- Cute forehead dots (お公家風) -->
        <circle cx="148" cy="108" r="4" fill="#1c1917" opacity="0.22"/>
        <circle cx="172" cy="108" r="4" fill="#1c1917" opacity="0.22"/>
        <!-- Chubby rosy cheeks -->
        <ellipse cx="82" cy="222" rx="28" ry="19" fill="#fb7185" opacity="0.42"/>
        <ellipse cx="238" cy="222" rx="28" ry="19" fill="#fb7185" opacity="0.42"/>
      </svg>
    `;
  }

  function getPartSvg(partId, promptId) {
    const p = promptId || selectedPromptId;
    switch (partId) {
      case 'browL':
        return `<svg viewBox="0 0 60 28" width="60" height="28" aria-hidden="true"><path d="M6,20 Q28,4 54,16" fill="none" stroke="#1c1917" stroke-width="7" stroke-linecap="round"/></svg>`;
      case 'browR':
        return `<svg viewBox="0 0 60 28" width="60" height="28" aria-hidden="true"><path d="M6,16 Q32,4 54,20" fill="none" stroke="#1c1917" stroke-width="7" stroke-linecap="round"/></svg>`;
      case 'eyeL':
        if (p === 'surprise') {
          return `<svg viewBox="0 0 56 36" width="56" height="36" aria-hidden="true"><ellipse cx="28" cy="18" rx="18" ry="14" fill="#fff" stroke="#1c1917" stroke-width="4"/><circle cx="28" cy="18" r="7" fill="#1c1917"/><circle cx="31" cy="15" r="2.5" fill="#fff"/></svg>`;
        }
        return `<svg viewBox="0 0 56 36" width="56" height="36" aria-hidden="true"><path d="M6,23 Q28,4 50,23" fill="none" stroke="#1c1917" stroke-width="6.5" stroke-linecap="round"/><circle cx="28" cy="21" r="3" fill="#1c1917"/></svg>`;
      case 'eyeR':
        if (p === 'surprise') {
          return `<svg viewBox="0 0 56 36" width="56" height="36" aria-hidden="true"><ellipse cx="28" cy="18" rx="18" ry="14" fill="#fff" stroke="#1c1917" stroke-width="4"/><circle cx="28" cy="18" r="7" fill="#1c1917"/><circle cx="31" cy="15" r="2.5" fill="#fff"/></svg>`;
        }
        return `<svg viewBox="0 0 56 36" width="56" height="36" aria-hidden="true"><path d="M6,23 Q28,4 50,23" fill="none" stroke="#1c1917" stroke-width="6.5" stroke-linecap="round"/><circle cx="28" cy="21" r="3" fill="#1c1917"/></svg>`;
      case 'nose':
        return `<svg viewBox="0 0 46 50" width="46" height="50" aria-hidden="true"><path d="M23,6 L11,35 Q23,44 35,35 Z" fill="#f0ba93" stroke="#b97d56" stroke-width="3" stroke-linejoin="round"/><ellipse cx="17" cy="34" rx="3" ry="2.2" fill="#8b5428"/><ellipse cx="29" cy="34" rx="3" ry="2.2" fill="#8b5428"/></svg>`;
      case 'mouth':
        if (p === 'surprise') {
          return `<svg viewBox="0 0 78 42" width="78" height="42" aria-hidden="true"><ellipse cx="39" cy="21" rx="18" ry="16" fill="#dc2626" stroke="#7f1d1d" stroke-width="3.5"/><ellipse cx="39" cy="28" rx="9" ry="5" fill="#fda4af"/></svg>`;
        }
        return `<svg viewBox="0 0 78 42" width="78" height="42" aria-hidden="true"><path d="M8,12 Q39,40 70,12 Q64,34 39,34 Q14,34 8,12 Z" fill="#dc2626" stroke="#7f1d1d" stroke-width="3.5" stroke-linejoin="round"/><path d="M20,24 Q39,32 58,24" fill="none" stroke="#fda4af" stroke-width="4" stroke-linecap="round"/></svg>`;
      default:
        return '';
    }
  }

  function getPlacedCount() {
    return PART_DEFS.filter((p) => placements[p.id] && placements[p.id].placed).length;
  }

  function normalizeAngleDiff(a, b) {
    let diff = Math.abs((a - b) % 360);
    if (diff > 180) diff = 360 - diff;
    return diff;
  }

  function calculateScore() {
    const targets = getPrompt().targets;
    const perPart = {};
    let total = 0;

    PART_DEFS.forEach((def) => {
      const pl = placements[def.id];
      const tgt = targets[def.id];
      if (!pl || !pl.placed) {
        perPart[def.id] = 0;
        return;
      }
      const dist = Math.hypot(pl.x - tgt.x, pl.y - tgt.y);
      const angDiff = normalizeAngleDiff(pl.rot, tgt.rot);
      const distScore = Math.max(0, 100 - dist * 1.15);
      const angScore = Math.max(0, 100 - angDiff * 1.1);
      const partScore = Math.round(distScore * 0.78 + angScore * 0.22);
      perPart[def.id] = partScore;
      total += partScore;
    });

    const finalScore = Math.round(total / PART_DEFS.length);
    return { total: finalScore, perPart, rank: getRank(finalScore) };
  }

  // ---------- Pure Canvas PNG Export (file:// safe, zero taint) ----------
  function exportAsPng() {
    const canvas = document.createElement('canvas');
    canvas.width = 640;
    canvas.height = 780;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Outer festive background
    ctx.fillStyle = '#fdf5e6';
    ctx.fillRect(0, 0, 640, 780);
    ctx.strokeStyle = '#b91c1c';
    ctx.lineWidth = 10;
    ctx.strokeRect(16, 16, 608, 748);
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 3;
    ctx.strokeRect(28, 28, 584, 724);

    // Header text
    ctx.fillStyle = '#881313';
    ctx.font = 'bold 34px "Hiragino Mincho ProN", "Yu Mincho", serif';
    ctx.textAlign = 'center';
    ctx.fillText(`お正月ゲーム！！ 福笑い（${getFace().label}）`, 320, 76);

    ctx.fillStyle = '#574c44';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillText(`お題：${getPrompt().label}`, 320, 108);

    // Draw scaled board at (64, 130) -> 512 x 576 (scale = 1.6)
    ctx.save();
    ctx.translate(64, 130);
    const S = 1.6;
    ctx.scale(S, S);

    // Card
    ctx.fillStyle = '#fffaf0';
    ctx.strokeStyle = '#e4cfa9';
    ctx.lineWidth = 3;
    ctx.fillRect(6, 6, 308, 348);
    ctx.strokeRect(6, 6, 308, 348);

    // Base face
    if (selectedFaceId === 'hyottoko') {
      ctx.fillStyle = '#f5c79a';
      ctx.strokeStyle = '#c78b56';
      ctx.lineWidth = 3;
      [42, 278].forEach((cx) => {
        ctx.beginPath(); ctx.ellipse(cx, 186, 20, 30, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      });
      ctx.fillStyle = '#ffdfb8';
      ctx.beginPath(); ctx.ellipse(160, 196, 116, 128, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#1d4ed8';
      ctx.beginPath(); ctx.ellipse(160, 92, 112, 46, 0, Math.PI, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#2563eb';
      ctx.fillRect(46, 98, 228, 30);
      ctx.fillStyle = 'rgba(251,113,133,0.35)';
      [86, 234].forEach((cx) => { ctx.beginPath(); ctx.ellipse(cx, 222, 22, 15, 0, 0, Math.PI * 2); ctx.fill(); });
    } else if (selectedFaceId === 'daruma') {
      ctx.fillStyle = '#b91c1c';
      ctx.strokeStyle = '#7f1d1d';
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.ellipse(160, 196, 126, 138, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#fff6e0';
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 6;
      ctx.beginPath(); ctx.ellipse(160, 186, 98, 92, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#fde047';
      ctx.font = 'bold 38px "Yu Mincho", serif';
      ctx.fillText('福', 160, 310);
      ctx.fillStyle = 'rgba(248,113,113,0.28)';
      [94, 226].forEach((cx) => { ctx.beginPath(); ctx.ellipse(cx, 212, 18, 12, 0, 0, Math.PI * 2); ctx.fill(); });
    } else {
      ctx.fillStyle = '#1c1917';
      ctx.beginPath(); ctx.ellipse(160, 168, 126, 124, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffebd8';
      ctx.strokeStyle = '#dfb293';
      ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.ellipse(160, 198, 120, 128, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#1c1917';
      ctx.beginPath(); ctx.ellipse(160, 96, 108, 48, 0, Math.PI, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#dc2626';
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(160, 46, 9, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = 'rgba(251,113,133,0.42)';
      [82, 238].forEach((cx) => { ctx.beginPath(); ctx.ellipse(cx, 222, 28, 19, 0, 0, Math.PI * 2); ctx.fill(); });
    }

    // Draw placed parts
    PART_DEFS.forEach((def) => {
      const pl = placements[def.id];
      if (!pl || !pl.placed) return;
      ctx.save();
      ctx.translate(pl.x, pl.y);
      ctx.rotate((pl.rot * Math.PI) / 180);

      if (def.id === 'browL') {
        ctx.strokeStyle = '#1c1917'; ctx.lineWidth = 7; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(-24, 6); ctx.quadraticCurveTo(-2, -10, 24, 2); ctx.stroke();
      } else if (def.id === 'browR') {
        ctx.strokeStyle = '#1c1917'; ctx.lineWidth = 7; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(-24, 2); ctx.quadraticCurveTo(2, -10, 24, 6); ctx.stroke();
      } else if (def.id === 'eyeL' || def.id === 'eyeR') {
        if (selectedPromptId === 'surprise') {
          ctx.fillStyle = '#fff'; ctx.strokeStyle = '#1c1917'; ctx.lineWidth = 4;
          ctx.beginPath(); ctx.ellipse(0, 0, 18, 14, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          ctx.fillStyle = '#1c1917'; ctx.beginPath(); ctx.arc(0, 0, 7, 0, Math.PI * 2); ctx.fill();
        } else {
          ctx.strokeStyle = '#1c1917'; ctx.lineWidth = 6.5; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(-22, 5); ctx.quadraticCurveTo(0, -14, 22, 5); ctx.stroke();
        }
      } else if (def.id === 'nose') {
        ctx.fillStyle = '#f0ba93'; ctx.strokeStyle = '#b97d56'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(0, -19); ctx.lineTo(-12, 10); ctx.quadraticCurveTo(0, 19, 12, 10); ctx.closePath();
        ctx.fill(); ctx.stroke();
      } else if (def.id === 'mouth') {
        ctx.fillStyle = '#dc2626'; ctx.strokeStyle = '#7f1d1d'; ctx.lineWidth = 3.5;
        if (selectedPromptId === 'surprise') {
          ctx.beginPath(); ctx.ellipse(0, 0, 18, 16, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        } else {
          ctx.beginPath(); ctx.moveTo(-31, -9); ctx.quadraticCurveTo(0, 19, 31, -9);
          ctx.quadraticCurveTo(25, 13, 0, 13); ctx.quadraticCurveTo(-25, 13, -31, -9);
          ctx.fill(); ctx.stroke();
        }
      }
      ctx.restore();
    });
    ctx.restore();

    // Footer stamp
    ctx.fillStyle = '#881313';
    if (lastScoreResult) {
      ctx.font = 'bold 28px system-ui, sans-serif';
      ctx.fillText(`採点：${lastScoreResult.total} 点（${lastScoreResult.rank.name}）`, 320, 742);
    } else {
      ctx.font = 'bold 22px system-ui, sans-serif';
      ctx.fillText('笑う門には福来たる！', 320, 742);
    }

    try {
      const link = document.createElement('a');
      const now = new Date();
      const stamp = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}-${String(now.getHours()).padStart(2, '0')}${String(now.getMinutes()).padStart(2, '0')}${String(now.getSeconds()).padStart(2, '0')}`;
      link.download = `fukuwarai-${stamp}.png`;
      link.href = canvas.toDataURL('image/png');
      document.body.appendChild(link);
      link.click();
      link.remove();
      NYGP.Modal.showToast('画像を保存しました！📷', 'gold');
    } catch (_err) {
      NYGP.Modal.showToast('この環境では画像保存が制限されています', 'info');
    }
  }

  // ---------- Rendering ----------
  function renderSetup() {
    const state = NYGP.Store.getState();
    const best = state.highScores.fukuwarai || 0;

    const modeBtns = Object.values(PLAY_MODES).map((m) => `
      <button type="button" class="mode-pill ${m.id === selectedModeId ? 'active' : ''}" data-mode="${m.id}">
        <span class="mode-name">${m.label}</span>
        <span class="mode-desc">${m.desc}</span>
      </button>
    `).join('');

    const faceBtns = Object.values(FACES).map((f) => `
      <button type="button" class="fuku-choice-btn ${f.id === selectedFaceId ? 'active' : ''}" data-face="${f.id}">
        <span class="choice-emoji">${f.emoji}</span>
        <span>${f.label}</span>
      </button>
    `).join('');

    const promptBtns = Object.values(PROMPTS).map((p) => `
      <button type="button" class="fuku-choice-btn ${p.id === selectedPromptId ? 'active' : ''}" data-prompt="${p.id}">
        <span class="choice-emoji">${p.emoji}</span>
        <span>${p.label}</span>
      </button>
    `).join('');

    containerEl.innerHTML = `
      <div class="fuku-view fuku-setup-view" data-scroll-area="true">
        <div class="fuku-setup-card">
          <p class="hero-kicker">パズル・クリエイティブ</p>
          <h1 class="fuku-title">福笑い！</h1>
          <p class="fuku-lead">
            ドラッグ＆ドロップ（またはタップ）で顔のパーツを並べよう！<br>
            完成したおもしろ顔は <strong>PNG画像として保存</strong> もできます♪
          </p>
          <div class="mochi-best-chip">🏆 最高得点（目隠し）：<strong>${best}</strong> 点</div>

          <div class="fuku-option-group">
            <h3>あそびかた</h3>
            <div class="fuku-mode-grid">${modeBtns}</div>
          </div>

          ${selectedModeId === 'blind' ? `
          <div class="fuku-option-group">
            <h3>目隠しの濃さ</h3>
            <div class="fuku-mode-grid">
              <button type="button" class="mode-pill ${selectedBlindLevel === 'soft' ? 'active' : ''}" data-blind-level="soft">
                <span class="mode-name">🌫️ ふつう（うっすら）</span>
                <span class="mode-desc">輪郭がうっすら見えて、「？」ピンで位置を確認できる</span>
              </button>
              <button type="button" class="mode-pill ${selectedBlindLevel === 'dark' ? 'active' : ''}" data-blind-level="dark">
                <span class="mode-name">🌑 ガチ（まっくら！）</span>
                <span class="mode-desc">完全暗闇＆ピン非表示！コイン1.5倍ボーナス</span>
              </button>
            </div>
          </div>
          ` : ''}

          <div class="fuku-option-group">
            <h3>輪郭をえらぶ</h3>
            <div class="fuku-choice-row">${faceBtns}</div>
          </div>

          <div class="fuku-option-group">
            <h3>お題をえらぶ</h3>
            <div class="fuku-choice-row">${promptBtns}</div>
          </div>

          <button type="button" class="btn btn-primary mochi-start-btn" id="fuku-start-btn">
            ${selectedModeId === 'blind' ? '🙈 お手本を見てスタート！' : '🎨 自由におえかき開始！'}
          </button>
        </div>
      </div>
    `;

    containerEl.querySelectorAll('[data-mode]').forEach((b) => {
      b.addEventListener('click', () => {
        NYGP.Audio.unlock(); NYGP.Audio.tap();
        selectedModeId = b.dataset.mode;
        renderSetup();
      });
    });
    containerEl.querySelectorAll('[data-blind-level]').forEach((b) => {
      b.addEventListener('click', () => {
        NYGP.Audio.unlock(); NYGP.Audio.tap();
        selectedBlindLevel = b.dataset.blindLevel;
        renderSetup();
      });
    });
    containerEl.querySelectorAll('[data-face]').forEach((b) => {
      b.addEventListener('click', () => {
        NYGP.Audio.unlock(); NYGP.Audio.tap();
        selectedFaceId = b.dataset.face;
        renderSetup();
      });
    });
    containerEl.querySelectorAll('[data-prompt]').forEach((b) => {
      b.addEventListener('click', () => {
        NYGP.Audio.unlock(); NYGP.Audio.tap();
        selectedPromptId = b.dataset.prompt;
        renderSetup();
      });
    });
    containerEl.querySelector('#fuku-start-btn').addEventListener('click', () => {
      NYGP.Audio.unlock(); NYGP.Audio.tap();
      resetPlacements();
      if (selectedModeId === 'blind') {
        stagePhase = 'peek';
        renderPlayView();
        peekTimer = setTimeout(() => {
          if (stagePhase === 'peek') {
            stagePhase = 'play';
            renderPlayView();
          }
        }, 3200);
      } else {
        stagePhase = 'play';
        renderPlayView();
      }
    });
  }

  function renderBoardPartsHtml() {
    const isBlindHidden = selectedModeId === 'blind' && stagePhase === 'play';
    const isPeek = stagePhase === 'peek';
    const targets = getPrompt().targets;

    if (isPeek) {
      return PART_DEFS.map((def) => {
        const t = targets[def.id];
        return `
          <div
            class="fuku-placed-part is-sample"
            style="left:${(t.x / BOARD_W) * 100}%; top:${(t.y / BOARD_H) * 100}%; width:${(def.w / BOARD_W) * 100}%; height:${(def.h / BOARD_H) * 100}%; transform: translate(-50%, -50%) rotate(${t.rot}deg);"
          >
            ${getPartSvg(def.id)}
          </div>
        `;
      }).join('');
    }

    const guideHtml = (showGuide && stagePhase === 'reveal')
      ? PART_DEFS.map((def) => {
          const t = targets[def.id];
          return `
            <div
              class="fuku-placed-part is-guide"
              style="left:${(t.x / BOARD_W) * 100}%; top:${(t.y / BOARD_H) * 100}%; width:${(def.w / BOARD_W) * 100}%; height:${(def.h / BOARD_H) * 100}%; transform: translate(-50%, -50%) rotate(${t.rot}deg);"
            >
              ${getPartSvg(def.id)}
            </div>
          `;
        }).join('')
      : '';

    const placedHtml = PART_DEFS.map((def) => {
      const pl = placements[def.id];
      if (!pl || !pl.placed) return '';
      const isSelected = def.id === selectedPartId && stagePhase === 'play';
      if (isBlindHidden) {
        if (selectedBlindLevel === 'dark') {
          // Pure blindfold: hide placed markers completely for authentic comedy!
          return '';
        }
        return `
          <div
            class="fuku-blind-pin"
            style="left:${(pl.x / BOARD_W) * 100}%; top:${(pl.y / BOARD_H) * 100}%;"
            aria-hidden="true"
          >？</div>
        `;
      }
      return `
        <div
          class="fuku-placed-part ${isSelected ? 'is-selected' : ''}"
          data-placed-part="${def.id}"
          style="left:${(pl.x / BOARD_W) * 100}%; top:${(pl.y / BOARD_H) * 100}%; width:${(def.w / BOARD_W) * 100}%; height:${(def.h / BOARD_H) * 100}%; transform: translate(-50%, -50%) rotate(${pl.rot}deg);"
        >
          ${getPartSvg(def.id)}
        </div>
      `;
    }).join('');

    return guideHtml + placedHtml;
  }

  function renderPlayView() {
    const isBlind = selectedModeId === 'blind';
    const isPeek = stagePhase === 'peek';
    const isPlay = stagePhase === 'play';
    const isReveal = stagePhase === 'reveal';
    const placedCount = getPlacedCount();
    const curPart = PART_DEFS.find((d) => d.id === selectedPartId);
    const curRot = placements[selectedPartId] ? placements[selectedPartId].rot : 0;

    const trayHtml = PART_DEFS.map((def) => {
      const pl = placements[def.id];
      const isSel = def.id === selectedPartId && isPlay;
      return `
        <button
          type="button"
          class="fuku-tray-item ${pl && pl.placed ? 'is-placed' : ''} ${isSel ? 'is-selected' : ''}"
          data-tray-part="${def.id}"
          ${!isPlay ? 'disabled' : ''}
        >
          <span class="tray-svg">${getPartSvg(def.id)}</span>
          <span class="tray-lbl">${def.label}${pl && pl.placed ? ' ✓' : ''}</span>
        </button>
      `;
    }).join('');

    const isDarkBlind = isBlind && selectedBlindLevel === 'dark';
    const statusText = isPeek
      ? `👀 お手本をよく覚えてね！（${getPrompt().label}）`
      : isPlay
        ? (isBlind
            ? (isDarkBlind
                ? `🌑 まっくら目隠し中：勘で置こう (${placedCount}/6)`
                : `🙈 目隠し中：パーツを配置 (${placedCount}/6)`)
            : `🎨 自由にドラッグ＆回転してみよう (${placedCount}/6)`)
        : (lastScoreResult
            ? `${lastScoreResult.rank.emoji} ${lastScoreResult.total}点 — ${lastScoreResult.rank.name}`
            : '✨ できた！保存してシェアしよう');

    containerEl.innerHTML = `
      <div class="fuku-view fuku-play-view" data-scroll-area="true">
        <div class="fuku-top-bar">
          <span class="fuku-status-pill">${statusText}</span>
          <button type="button" class="link-btn" id="fuku-back-setup">⚙ 設定</button>
        </div>

        <div class="fuku-layout">
          <!-- Face Board -->
          <div class="fuku-board-col">
            <div class="fuku-board ${isBlind && isPlay ? (isDarkBlind ? 'is-blindfolded is-blind-dark' : 'is-blindfolded') : ''}" id="fuku-board">
              ${getFaceBaseSvg(selectedFaceId)}
              ${isBlind && isPlay
                ? (isDarkBlind
                    ? '<div class="fuku-veil fuku-veil-dark" aria-hidden="true"><span>🌑 まっくら目隠し中<br><small>勘と記憶を信じて置こう！</small></span></div>'
                    : '<div class="fuku-veil" aria-hidden="true"><span>目隠し中<br><small>ここに置こう</small></span></div>')
                : ''}
              <div class="fuku-parts-layer" id="fuku-parts-layer">${renderBoardPartsHtml()}</div>
            </div>
          </div>

          <!-- Controls / Tray Column -->
          <div class="fuku-side-col">
            ${isPeek ? `
              <div class="fuku-panel">
                <p class="fuku-panel-lead"><strong>「${getPrompt().label}」</strong>の配置をよく覚えてください！まもなく目隠しされます。</p>
                <button type="button" class="btn btn-primary" id="fuku-skip-peek">🙈 いま目隠ししてスタート！</button>
              </div>
            ` : ''}

            ${isPlay ? `
              <div class="fuku-panel">
                <div class="fuku-panel-head">
                  <span>パーツ（ドラッグ or タップ）</span>
                  <strong>${placedCount}/6</strong>
                </div>
                <div class="fuku-tray">${trayHtml}</div>
                <div class="fuku-rotate-bar">
                  <span class="rot-label">選択中：<strong>${curPart ? curPart.label : ''}</strong>（${curRot}°）</span>
                  <div class="rot-btns">
                    <button type="button" class="btn btn-secondary btn-sm" id="fuku-rot-left">↺ -15°</button>
                    <button type="button" class="btn btn-secondary btn-sm" id="fuku-rot-right">↻ +15°</button>
                  </div>
                </div>
                <div class="fuku-action-row">
                  <button type="button" class="btn btn-secondary btn-sm" id="fuku-reset-parts">🔄 やり直し</button>
                  <button type="button" class="btn btn-primary" id="fuku-reveal-btn" ${placedCount === 0 ? 'disabled' : ''}>
                    ${isBlind ? '✨ オープン！答え合わせ' : '📷 完成！確認・保存'}
                  </button>
                </div>
              </div>
            ` : ''}

            ${isReveal ? `
              <div class="fuku-panel fuku-result-panel">
                ${lastScoreResult ? `
                  ${lastScoreResult.isDark ? '<div class="fuku-dark-badge">🌑 まっくらチャレンジ達成！（コイン1.5倍）</div>' : ''}
                  <div class="fuku-score-head">
                    <span class="fuku-score-emoji">${lastScoreResult.rank.emoji}</span>
                    <div>
                      <div class="fuku-score-num">${lastScoreResult.total}<span>点</span></div>
                      <div class="fuku-score-rank">${lastScoreResult.rank.name}</div>
                    </div>
                  </div>
                  <p class="fuku-score-comment">${lastScoreResult.rank.comment}</p>
                  <label class="fuku-guide-toggle">
                    <input type="checkbox" id="fuku-guide-cb" ${showGuide ? 'checked' : ''} />
                    <span>お手本の位置を重ねて表示</span>
                  </label>
                ` : `
                  <p class="fuku-panel-lead">すてきな顔が完成しました！画像として保存できます。</p>
                `}
                <div class="fuku-action-col">
                  <button type="button" class="btn btn-gold" id="fuku-save-png">📷 画像として保存（PNG）</button>
                  <button type="button" class="btn btn-primary" id="fuku-retry-btn">🔄 もう一回あそぶ</button>
                  ${!isBlind ? '<button type="button" class="btn btn-secondary" id="fuku-continue-edit">✏️ 続きを編集</button>' : ''}
                  <button type="button" class="btn btn-outline" id="fuku-portal-btn">← ポータルへ戻る</button>
                </div>
              </div>
            ` : ''}
          </div>
        </div>
      </div>
    `;

    ui.board = containerEl.querySelector('#fuku-board');
    bindPlayEvents();
  }

  function clientToBoardCoords(clientX, clientY) {
    const rect = ui.board.getBoundingClientRect();
    const x = ((clientX - rect.left) / rect.width) * BOARD_W;
    const y = ((clientY - rect.top) / rect.height) * BOARD_H;
    return {
      x: Math.max(18, Math.min(BOARD_W - 18, x)),
      y: Math.max(18, Math.min(BOARD_H - 18, y))
    };
  }

  function startPartDrag(partId, e) {
    if (stagePhase !== 'play') return;
    selectedPartId = partId;
    NYGP.Audio.unlock();
    NYGP.Audio.fukuPickup();

    const ghost = document.createElement('div');
    ghost.className = 'fuku-drag-ghost';
    ghost.innerHTML = getPartSvg(partId);
    ghost.style.left = `${e.clientX}px`;
    ghost.style.top = `${e.clientY}px`;
    const rot = placements[partId] ? placements[partId].rot : 0;
    ghost.style.transform = `translate(-50%, -50%) rotate(${rot}deg) scale(1.12)`;
    document.body.appendChild(ghost);
    dragGhostEl = ghost;

    activeDrag = {
      partId,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      moved: false
    };

    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch (_err) {}
  }

  function movePartDrag(e) {
    if (!activeDrag || e.pointerId !== activeDrag.pointerId) return;
    const dx = e.clientX - activeDrag.startX;
    const dy = e.clientY - activeDrag.startY;
    if (Math.hypot(dx, dy) > 5) activeDrag.moved = true;
    if (dragGhostEl) {
      dragGhostEl.style.left = `${e.clientX}px`;
      dragGhostEl.style.top = `${e.clientY}px`;
    }
  }

  function endPartDrag(e) {
    if (!activeDrag || e.pointerId !== activeDrag.pointerId) return;
    const drag = activeDrag;
    cleanupDrag();

    if (drag.moved && ui.board) {
      const rect = ui.board.getBoundingClientRect();
      const inside = e.clientX >= rect.left && e.clientX <= rect.right &&
                     e.clientY >= rect.top && e.clientY <= rect.bottom;
      if (inside) {
        const pt = clientToBoardCoords(e.clientX, e.clientY);
        placements[drag.partId].x = pt.x;
        placements[drag.partId].y = pt.y;
        placements[drag.partId].placed = true;
        NYGP.Audio.fukuDrop();
      }
    }
    renderPlayView();
  }

  function bindPlayEvents() {
    containerEl.querySelector('#fuku-back-setup').addEventListener('click', () => {
      clearPeekTimer();
      cleanupDrag();
      NYGP.Audio.tap();
      stagePhase = 'setup';
      renderSetup();
    });

    const skipBtn = containerEl.querySelector('#fuku-skip-peek');
    if (skipBtn) {
      skipBtn.addEventListener('click', () => {
        clearPeekTimer();
        NYGP.Audio.tap();
        stagePhase = 'play';
        renderPlayView();
      });
    }

    // Drag from tray
    containerEl.querySelectorAll('[data-tray-part]').forEach((btn) => {
      btn.addEventListener('pointerdown', (e) => {
        if (stagePhase !== 'play') return;
        e.preventDefault();
        startPartDrag(btn.dataset.trayPart, e);
      });
      btn.addEventListener('pointermove', movePartDrag);
      btn.addEventListener('pointerup', endPartDrag);
      btn.addEventListener('pointercancel', () => {
        cleanupDrag();
        renderPlayView();
      });
    });

    // Drag placed parts (visible/free mode)
    containerEl.querySelectorAll('[data-placed-part]').forEach((el) => {
      el.addEventListener('pointerdown', (e) => {
        if (stagePhase !== 'play' || selectedModeId === 'blind') return;
        e.preventDefault();
        e.stopPropagation();
        startPartDrag(el.dataset.placedPart, e);
      });
      el.addEventListener('pointermove', movePartDrag);
      el.addEventListener('pointerup', endPartDrag);
      el.addEventListener('pointercancel', () => {
        cleanupDrag();
        renderPlayView();
      });
    });

    // Tap directly on board to place selected part (great fallback for thumbs!)
    if (ui.board && stagePhase === 'play') {
      ui.board.addEventListener('pointerdown', (e) => {
        if (e.target.closest && e.target.closest('[data-placed-part]')) return;
        if (!selectedPartId) return;
        e.preventDefault();
        const pt = clientToBoardCoords(e.clientX, e.clientY);
        placements[selectedPartId].x = pt.x;
        placements[selectedPartId].y = pt.y;
        placements[selectedPartId].placed = true;
        NYGP.Audio.unlock();
        NYGP.Audio.fukuDrop();

        // Auto-advance selection to next unplaced part
        const nextUnplaced = PART_DEFS.find((d) => !placements[d.id].placed);
        if (nextUnplaced) selectedPartId = nextUnplaced.id;
        renderPlayView();
      });
    }

    const rotL = containerEl.querySelector('#fuku-rot-left');
    const rotR = containerEl.querySelector('#fuku-rot-right');
    if (rotL) {
      rotL.addEventListener('click', () => {
        placements[selectedPartId].rot = (placements[selectedPartId].rot - 15) % 360;
        NYGP.Audio.fukuRotate();
        renderPlayView();
      });
    }
    if (rotR) {
      rotR.addEventListener('click', () => {
        placements[selectedPartId].rot = (placements[selectedPartId].rot + 15) % 360;
        NYGP.Audio.fukuRotate();
        renderPlayView();
      });
    }

    const resetBtn = containerEl.querySelector('#fuku-reset-parts');
    if (resetBtn) {
      resetBtn.addEventListener('click', () => {
        NYGP.Audio.tap();
        resetPlacements();
        renderPlayView();
      });
    }

    const revealBtn = containerEl.querySelector('#fuku-reveal-btn');
    if (revealBtn) {
      revealBtn.addEventListener('click', handleReveal);
    }

    const guideCb = containerEl.querySelector('#fuku-guide-cb');
    if (guideCb) {
      guideCb.addEventListener('change', () => {
        showGuide = guideCb.checked;
        renderPlayView();
      });
    }

    const saveBtn = containerEl.querySelector('#fuku-save-png');
    if (saveBtn) saveBtn.addEventListener('click', exportAsPng);

    const retryBtn = containerEl.querySelector('#fuku-retry-btn');
    if (retryBtn) {
      retryBtn.addEventListener('click', () => {
        NYGP.Audio.tap();
        resetPlacements();
        showGuide = false;
        NYGP.Audio.playBgm('fukuwarai');
        if (selectedModeId === 'blind') {
          stagePhase = 'peek';
          renderPlayView();
          peekTimer = setTimeout(() => {
            if (stagePhase === 'peek') {
              stagePhase = 'play';
              renderPlayView();
            }
          }, 3200);
        } else {
          stagePhase = 'play';
          renderPlayView();
        }
      });
    }

    const editBtn = containerEl.querySelector('#fuku-continue-edit');
    if (editBtn) {
      editBtn.addEventListener('click', () => {
        NYGP.Audio.tap();
        stagePhase = 'play';
        renderPlayView();
      });
    }

    const portalBtn = containerEl.querySelector('#fuku-portal-btn');
    if (portalBtn) {
      portalBtn.addEventListener('click', () => {
        NYGP.Audio.tap();
        if (callbacksRef && callbacksRef.onBack) callbacksRef.onBack();
      });
    }
  }

  function handleReveal() {
    clearPeekTimer();
    cleanupDrag();
    showGuide = false;
    stagePhase = 'reveal';

    if (selectedModeId === 'blind') {
      const isDark = selectedBlindLevel === 'dark';
      const res = calculateScore();
      res.isDark = isDark;
      lastScoreResult = res;
      NYGP.Store.setHighScore('fukuwarai', res.total);
      const playCount = NYGP.Store.incrementPlayCount('fukuwarai');
      const baseCoin = Math.max(8, Math.round(res.total / 3) + 5);
      const coinGain = isDark ? Math.round(baseCoin * 1.5) : baseCoin;
      NYGP.Store.addCoins(coinGain);

      const newly = [];
      if (res.total >= 85 && NYGP.Store.unlockSkin('okame_mask')) newly.push('okame_mask');
      if (playCount >= 3 && NYGP.Store.unlockSkin('golden_fan')) newly.push('golden_fan');

      NYGP.Audio.fukuReveal(res.total);
      NYGP.Modal.showToast(`採点結果：${res.total}点（+${coinGain}🪙）`, 'gold');
      if (newly.length > 0) {
        setTimeout(() => {
          NYGP.Audio.skinUnlock();
          const names = newly.map((id) => {
            const s = NYGP.CONFIG.skins.find((x) => x.id === id);
            return s ? `${s.emoji}${s.name}` : id;
          }).join('・');
          NYGP.Modal.showToast(`スキン解放！${names}`, 'gold');
        }, 700);
      }
    } else {
      lastScoreResult = null;
      NYGP.Audio.fukuReveal(90);
      NYGP.Store.incrementPlayCount('fukuwarai');
      if (NYGP.Store.getState().playCounts.fukuwarai >= 3) {
        NYGP.Store.unlockSkin('golden_fan');
      }
    }

    renderPlayView();
  }

  function mount(container, callbacks) {
    containerEl = container;
    callbacksRef = callbacks || {};
    stagePhase = 'setup';
    showGuide = false;
    resetPlacements();
    renderSetup();
  }

  function unmount() {
    clearPeekTimer();
    cleanupDrag();
    containerEl = null;
    callbacksRef = null;
    ui = {};
  }

  return { mount, unmount };
})();
