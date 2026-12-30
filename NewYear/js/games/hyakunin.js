/* New Year Game Pack - Game #7: 百人一首（早押し）＆ 坊主めくり
 * Dual-mode traditional New Year card game:
 *   1. 'karuta': 百人一首 早押し競技（Web Speech API読み上げ任意・決まり字ヒント・1P/AI/2P）
 *   2. 'bozu':   坊主めくり（殿／坊主／姫／蝉丸 SVG絵札・vs AI / みんなで回し遊び 2〜4人）
 * Data lives cleanly in NYGP.DATA.hyakunin (ready to expand from 20 -> 100 poems!)
 */
'use strict';

window.NYGP = window.NYGP || {};
NYGP.Games = NYGP.Games || {};

NYGP.Games.hyakunin = (function () {
  let containerEl = null;
  let callbacksRef = null;
  let timers = new Set();

  // Top-level setup state
  let mainMode = 'karuta'; // 'karuta' | 'bozu'

  // Karuta options & runtime
  let karutaDeckMode = 'famous10'; // 'famous10' | 'random10' | 'rand20' | 'rand50' | 'all100'
  let karutaOpponent = 'ai_easy'; // 'solo' | 'ai_easy' | 'ai_normal' | 'ai_oni' | 'pvp'
  let karutaSpeech = true;
  let karutaChant = true; // 句末を伸ばす独特の読み方（5-7-5 / 7-7）
  let karutaHint = true;
  let karutaShimoAssist = true;
  let karutaState = null;
  let speechSeqToken = 0;

  // Bozu Mekuri options & runtime
  let bozuPlayersCount = 3; // 2, 3, or 4
  let bozuMode = 'ai'; // 'ai' | 'pass'
  let bozuState = null;

  const PLAYER_COLORS = ['#b91c1c', '#1d4ed8', '#15803d', '#b45309'];
  const PLAYER_BADGES = ['松', '竹', '梅', '鶴'];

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

  function stopSpeech() {
    speechSeqToken += 1;
    try {
      if (window.speechSynthesis) window.speechSynthesis.cancel();
    } catch (_err) {}
  }

  // Convert the last kana of a phrase into a gentle elongated reading vowel
  const VOWEL_MAP = {
    あ: 'あ', か: 'あ', が: 'あ', さ: 'あ', ざ: 'あ', た: 'あ', だ: 'あ', な: 'あ', は: 'あ', ば: 'あ', ぱ: 'あ', ま: 'あ', や: 'あ', ら: 'あ', わ: 'あ', ゃ: 'あ',
    い: 'い', き: 'い', ぎ: 'い', し: 'い', じ: 'い', ち: 'い', ぢ: 'い', に: 'い', ひ: 'い', び: 'い', ぴ: 'い', み: 'い', り: 'い', ゐ: 'い',
    う: 'う', く: 'う', ぐ: 'う', す: 'う', ず: 'う', つ: 'う', づ: 'う', ぬ: 'う', ふ: 'う', ぶ: 'う', ぷ: 'う', む: 'う', ゆ: 'う', る: 'う', ゅ: 'う',
    え: 'え', け: 'え', げ: 'え', せ: 'え', ぜ: 'え', て: 'え', で: 'え', ね: 'え', へ: 'え', べ: 'え', ぺ: 'え', め: 'え', れ: 'え', ゑ: 'え',
    お: 'お', こ: 'お', ご: 'お', そ: 'お', ぞ: 'お', と: 'お', ど: 'お', の: 'お', ほ: 'お', ぼ: 'お', ぽ: 'お', も: 'お', よ: 'お', ろ: 'お', を: 'お', ょ: 'お',
    ん: 'ん'
  };

  function elongatePhrase(phrase) {
    const p = phrase.trim();
    if (!p) return p;
    // Use long dash + comma so Japanese TTS holds a smoother, flatter (→) tone
    // instead of dropping downward (↘) like a period or double-vowel bump.
    const last = p[p.length - 1];
    if (last === 'ー' || last === '〜') return p + '、';
    if (last === 'ん') return p + 'ー、';
    return p + 'ーー、';
  }

  function speakSingleUtterance(text, rate, pitch, onDone) {
    try {
      if (!window.speechSynthesis) {
        onDone(false);
        return;
      }
      const u = new SpeechSynthesisUtterance(text);
      u.lang = 'ja-JP';
      u.rate = rate;
      u.pitch = pitch;
      const voices = window.speechSynthesis.getVoices ? window.speechSynthesis.getVoices() : [];
      const ja = voices.find((v) => v.lang && v.lang.startsWith('ja'));
      if (ja) u.voice = ja;
      let finished = false;
      const finish = () => {
        if (finished) return;
        finished = true;
        onDone(true);
      };
      u.onend = finish;
      u.onerror = finish;
      window.speechSynthesis.speak(u);
      addTimer(finish, 4200);
    } catch (_err) {
      onDone(false);
    }
  }

  // Speak a verse phrase-by-phrase (5-7-5 or 7-7) with elongated endings & pauses!
  function speakPoem(text, onEnd) {
    if (!karutaSpeech || !window.speechSynthesis) {
      if (onEnd) onEnd(false);
      return;
    }
    stopSpeech();
    const myToken = speechSeqToken;
    const rawPhrases = text.replace(/。/g, ' ').split(/\s+/).filter(Boolean);

    if (!karutaChant || rawPhrases.length <= 1) {
      speakSingleUtterance(text, 0.88, 1.0, (ok) => {
        if (myToken === speechSeqToken && onEnd) onEnd(ok);
      });
      return;
    }

    let idx = 0;
    const nextPhrase = () => {
      if (myToken !== speechSeqToken) return;
      if (idx >= rawPhrases.length) {
        if (onEnd) onEnd(true);
        return;
      }
      const spoken = elongatePhrase(rawPhrases[idx]);
      // Keep a consistent, slightly elevated flat pitch (→) across every phrase
      // matching competitive karuta reciter style instead of dipping downward (↘).
      const pitch = 1.24;
      idx += 1;
      speakSingleUtterance(spoken, 0.78, pitch, () => {
        if (myToken !== speechSeqToken) return;
        addTimer(nextPhrase, 280);
      });
    };
    nextPhrase();
  }

  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = a[i]; a[i] = a[j]; a[j] = tmp;
    }
    return a;
  }

  function getDeckSource() {
    return Array.isArray(NYGP.DATA && NYGP.DATA.hyakunin) ? NYGP.DATA.hyakunin : [];
  }

  // ---------- Setup Screen ----------
  function renderSetup() {
    stopSpeech();
    clearAllTimers();
    const state = NYGP.Store.getState();
    const best = state.highScores.hyakunin || 0;
    const totalPoems = getDeckSource().length;

    containerEl.innerHTML = `
      <div class="hyaku-view hyaku-setup-view" data-scroll-area="true">
        <div class="mochi-ready-card hyaku-card">
          <p class="hero-kicker">伝統カード・お正月定番</p>
          <h1 class="mochi-title">百人一首 ＆ 坊主めくり</h1>
          <p class="mochi-lead">
            上の句を聞いて下の句をパシッ！と取る<strong>百人一首</strong>と、<br>
            殿・坊主・姫・蝉丸で大逆転の<strong>坊主めくり</strong>の2大モード！
          </p>
          <div class="mochi-best-chip">🏆 百人一首ベスト：<strong>${best}</strong> 点（収録 ${totalPoems} 首）</div>

          <div class="style-switch" role="tablist" aria-label="あそびかた選択">
            <button type="button" class="style-tab ${mainMode === 'karuta' ? 'active' : ''}" data-main="karuta">🃏 百人一首（早押し）</button>
            <button type="button" class="style-tab ${mainMode === 'bozu' ? 'active' : ''}" data-main="bozu">🙏 坊主めくり</button>
          </div>

          ${mainMode === 'karuta' ? `
            <div class="hyaku-opts">
              <div class="skin-toggle-bar">
                <span>出題：</span>
                <button type="button" class="link-btn ${karutaDeckMode === 'famous10' ? 'is-selected' : ''}" data-deck="famous10">厳選10首</button>
                <button type="button" class="link-btn ${karutaDeckMode === 'random10' ? 'is-selected' : ''}" data-deck="random10">ランダム10首</button>
                <button type="button" class="link-btn ${karutaDeckMode === 'rand20' ? 'is-selected' : ''}" data-deck="rand20">20首</button>
                <button type="button" class="link-btn ${karutaDeckMode === 'rand50' ? 'is-selected' : ''}" data-deck="rand50">50首</button>
                <button type="button" class="link-btn ${karutaDeckMode === 'all100' ? 'is-selected' : ''}" data-deck="all100">全100首</button>
              </div>
              <div class="skin-toggle-bar">
                <span>対戦：</span>
                <button type="button" class="link-btn ${karutaOpponent === 'solo' ? 'is-selected' : ''}" data-opp="solo">1人記録</button>
                <button type="button" class="link-btn ${karutaOpponent === 'ai_easy' ? 'is-selected' : ''}" data-opp="ai_easy">vs AI 初心者</button>
                <button type="button" class="link-btn ${karutaOpponent === 'ai_normal' ? 'is-selected' : ''}" data-opp="ai_normal">vs AI ふつう</button>
                <button type="button" class="link-btn ${karutaOpponent === 'ai_oni' ? 'is-selected' : ''}" data-opp="ai_oni">vs AI 鬼</button>
                <button type="button" class="link-btn ${karutaOpponent === 'pvp' ? 'is-selected' : ''}" data-opp="pvp">2P 上下早押し</button>
              </div>
              <div class="hyaku-checks">
                <label><input type="checkbox" id="hyaku-speech-cb" ${karutaSpeech ? 'checked' : ''} /> 🔊 音声読み上げ</label>
                <label><input type="checkbox" id="hyaku-chant-cb" ${karutaChant ? 'checked' : ''} /> 🎶 句末を伸ばす本格よみ</label>
                <label><input type="checkbox" id="hyaku-hint-cb" ${karutaHint ? 'checked' : ''} /> 💡 決まり字ヒント</label>
                <label><input type="checkbox" id="hyaku-shimo-cb" ${karutaShimoAssist ? 'checked' : ''} /> 📖 下の句アシスト（2.5秒後）</label>
              </div>
            </div>
            <button type="button" class="btn btn-primary mochi-start-btn" id="hyaku-start-btn">🃏 競技スタート！</button>
          ` : `
            <div class="hyaku-opts">
              <div class="skin-toggle-bar">
                <span>人数：</span>
                <button type="button" class="link-btn ${bozuPlayersCount === 2 ? 'is-selected' : ''}" data-pcount="2">2人</button>
                <button type="button" class="link-btn ${bozuPlayersCount === 3 ? 'is-selected' : ''}" data-pcount="3">3人</button>
                <button type="button" class="link-btn ${bozuPlayersCount === 4 ? 'is-selected' : ''}" data-pcount="4">4人</button>
              </div>
              <div class="skin-toggle-bar">
                <span>形式：</span>
                <button type="button" class="link-btn ${bozuMode === 'ai' ? 'is-selected' : ''}" data-bmode="ai">1人 vs AI</button>
                <button type="button" class="link-btn ${bozuMode === 'pass' ? 'is-selected' : ''}" data-bmode="pass">みんなで回し遊び</button>
              </div>
              <p class="hyaku-rule-note">
                <strong>殿</strong>：+1枚 ／ <strong>坊主</strong>：手持ち全部「池」へドボン！<br>
                <strong>姫</strong>：池を総取り！（空なら+1枚） ／ <strong>蝉丸</strong>：相手全員から1枚奪う！
              </p>
            </div>
            <button type="button" class="btn btn-primary mochi-start-btn" id="hyaku-start-btn">🙏 坊主めくり開始！</button>
          `}
        </div>
      </div>
    `;

    containerEl.querySelectorAll('[data-main]').forEach((b) => {
      b.addEventListener('click', () => {
        NYGP.Audio.unlock(); NYGP.Audio.tap();
        mainMode = b.dataset.main;
        renderSetup();
      });
    });
    containerEl.querySelectorAll('[data-deck]').forEach((b) => {
      b.addEventListener('click', () => {
        NYGP.Audio.unlock(); NYGP.Audio.tap();
        karutaDeckMode = b.dataset.deck;
        renderSetup();
      });
    });
    containerEl.querySelectorAll('[data-opp]').forEach((b) => {
      b.addEventListener('click', () => {
        NYGP.Audio.unlock(); NYGP.Audio.tap();
        karutaOpponent = b.dataset.opp;
        renderSetup();
      });
    });
    containerEl.querySelectorAll('[data-pcount]').forEach((b) => {
      b.addEventListener('click', () => {
        NYGP.Audio.unlock(); NYGP.Audio.tap();
        bozuPlayersCount = Number(b.dataset.pcount);
        renderSetup();
      });
    });
    containerEl.querySelectorAll('[data-bmode]').forEach((b) => {
      b.addEventListener('click', () => {
        NYGP.Audio.unlock(); NYGP.Audio.tap();
        bozuMode = b.dataset.bmode;
        renderSetup();
      });
    });

    const spCb = containerEl.querySelector('#hyaku-speech-cb');
    if (spCb) spCb.addEventListener('change', () => { karutaSpeech = spCb.checked; });
    const chCb = containerEl.querySelector('#hyaku-chant-cb');
    if (chCb) chCb.addEventListener('change', () => { karutaChant = chCb.checked; });
    const hCb = containerEl.querySelector('#hyaku-hint-cb');
    if (hCb) hCb.addEventListener('change', () => { karutaHint = hCb.checked; });
    const smCb = containerEl.querySelector('#hyaku-shimo-cb');
    if (smCb) smCb.addEventListener('change', () => { karutaShimoAssist = smCb.checked; });

    containerEl.querySelector('#hyaku-start-btn').addEventListener('click', () => {
      NYGP.Audio.unlock();
      NYGP.Audio.tap();
      if (mainMode === 'karuta') startKaruta();
      else startBozu();
    });
  }

  // =========================================================
  // MODE 1: 百人一首（早押し）
  // =========================================================
  function buildKarutaPool() {
    const all = getDeckSource();
    if (karutaDeckMode === 'famous10') {
      const nums = Array.isArray(NYGP.DATA && NYGP.DATA.hyakuninFamousNums)
        ? NYGP.DATA.hyakuninFamousNums
        : [1, 2, 4, 9, 10, 17, 22, 35, 40, 56];
      return shuffle(all.filter((p) => nums.includes(p.num)));
    }
    if (karutaDeckMode === 'random10') return shuffle(all).slice(0, 10);
    if (karutaDeckMode === 'rand20') return shuffle(all).slice(0, 20);
    if (karutaDeckMode === 'rand50') return shuffle(all).slice(0, 50);
    return shuffle(all); // all100
  }

  function startKaruta() {
    clearAllTimers();
    stopSpeech();
    const pool = buildKarutaPool();

    karutaState = {
      pool,
      roundIdx: 0,
      p1Score: 0,
      p2Score: 0,
      p1Taken: 0,
      p2Taken: 0,
      mistakes: 0,
      streak: 0,
      fastestMs: null,
      roundStartTs: 0,
      locked: false,
      currentPoem: null,
      choices: [],
      feedback: '',
      penaltyUntil: 0,
      p2PenaltyUntil: 0,
      p1LastPick: null
    };

    NYGP.Audio.playBgm('hyakunin');
    loadKarutaRound();
  }

  function loadKarutaRound() {
    clearAllTimers();
    const st = karutaState;
    if (!st) return;
    if (st.roundIdx >= st.pool.length) {
      finishKaruta();
      return;
    }

    const target = st.pool[st.roundIdx];
    const all = getDeckSource();
    const distractors = shuffle(all.filter((p) => p.num !== target.num)).slice(0, 5);
    st.choices = shuffle([target, ...distractors]);
    st.currentPoem = target;
    st.locked = false;
    st.shimoRevealed = false;
    st.feedback = '';
    st.roundStartTs = performance.now();

    renderKarutaBoard();

    const triggerAiScan = (targetNum, totalScanMs, mistakeChance) => {
      if (!karutaState || karutaState.locked) return;
      const fb = containerEl && containerEl.querySelector('#karuta-feedback');
      if (fb) fb.textContent = '👀 AI がキョロキョロ探している…！';

      const cards = containerEl ? Array.from(containerEl.querySelectorAll('.karuta-card[data-owner="p1"]')) : [];
      const scanStepMs = 340;
      let elapsedScan = 0;

      const clearScanGlow = () => {
        cards.forEach((c) => c.classList.remove('is-ai-scanning'));
      };

      const step = () => {
        if (!karutaState || karutaState.locked || karutaState.currentPoem.num !== targetNum) {
          clearScanGlow();
          return;
        }
        clearScanGlow();
        if (cards.length > 0) {
          const pick = Math.floor(Math.random() * cards.length);
          cards[pick].classList.add('is-ai-scanning');
        }
        elapsedScan += scanStepMs;

        if (elapsedScan >= totalScanMs) {
          clearScanGlow();
          if (Math.random() < mistakeChance && st.choices.length > 1) {
            const wrong = st.choices.find((c) => c.num !== targetNum);
            if (wrong) {
              const wBtn = containerEl && containerEl.querySelector(`.karuta-card[data-num="${wrong.num}"]`);
              resolveKarutaPick('p2', wrong.num, wBtn);
              addTimer(() => triggerAiScan(targetNum, 1900, 0), 1050);
              return;
            }
          }
          resolveKarutaPick('p2', targetNum);
        } else {
          addTimer(step, scanStepMs);
        }
      };
      step();
    };

    const triggerShimoAssist = () => {
      if (!karutaState || karutaState.locked || karutaState.currentPoem.num !== target.num || karutaState.shimoRevealed) return;
      karutaState.shimoRevealed = true;
      const box = containerEl && containerEl.querySelector('#karuta-shimo-assist');
      if (box) {
        box.textContent = `下の句：${target.shimo}`;
        box.classList.remove('hidden');
      }
      speakPoem(`${target.shimo}`);
      if (karutaOpponent === 'ai_easy') {
        triggerAiScan(target.num, 2400 + Math.random() * 1800, 0.35);
      }
    };

    speakPoem(`${target.kami}`, (usedSpeech) => {
      if (!karutaState || karutaState.locked || karutaState.currentPoem.num !== target.num) return;
      if (karutaShimoAssist) {
        const waitMs = usedSpeech ? 2500 : 3200;
        addTimer(triggerShimoAssist, waitMs);
      } else if (karutaOpponent === 'ai_easy') {
        addTimer(() => triggerAiScan(target.num, 3200 + Math.random() * 2000, 0.35), 2200);
      }
    });

    if (karutaOpponent === 'ai_normal') {
      const preDelay = karutaShimoAssist ? 4600 : 3400;
      addTimer(() => triggerAiScan(target.num, 1500 + Math.random() * 1400, 0.14), preDelay);
    } else if (karutaOpponent === 'ai_oni') {
      const delay = 2200 + Math.random() * 1300;
      addTimer(() => {
        if (!karutaState || karutaState.locked || karutaState.currentPoem.num !== target.num) return;
        resolveKarutaPick('p2', target.num);
      }, delay);
    }
  }

  function formatKamiWithHint(poem) {
    if (!karutaHint || !poem.kimari) return poem.kami;
    const idx = poem.kami.indexOf(poem.kimari);
    if (idx === 0) {
      return `<mark class="kimari-hl">${poem.kimari}</mark>${poem.kami.slice(poem.kimari.length)}`;
    }
    return poem.kami;
  }

  function renderKarutaBoard() {
    const st = karutaState;
    const p = st.currentPoem;
    const isPvp = karutaOpponent === 'pvp';
    const isAi = karutaOpponent === 'ai_easy' || karutaOpponent === 'ai_normal' || karutaOpponent === 'ai_oni';

    const makeCards = (ownerSide) => st.choices.map((c) => {
      const parts = c.shimo.split(' ');
      return `
        <button
          type="button"
          class="karuta-card"
          data-owner="${ownerSide}"
          data-num="${c.num}"
          aria-label="${c.shimo}"
        >
          <span class="karuta-shimo">${parts.map((pt) => `<span>${pt}</span>`).join('')}</span>
        </button>
      `;
    }).join('');

    containerEl.innerHTML = `
      <div class="hyaku-view karuta-play-view ${isPvp ? 'is-pvp' : ''}">
        <!-- Top Status Bar -->
        <div class="karuta-hud">
          <span>第 <strong>${st.roundIdx + 1}</strong> / ${st.pool.length} 首</span>
          <span class="karuta-scores">
            ${isPvp ? `1P: <strong>${st.p1Taken}</strong> / 2P: <strong>${st.p2Taken}</strong>` : (isAi ? `あなた <strong>${st.p1Taken}</strong> - <strong>${st.p2Taken}</strong> AI` : `スコア: <strong>${st.p1Score}</strong>`)}
          </span>
          <button type="button" class="link-btn btn-xs" id="karuta-reread">🔊 読む</button>
        </div>

        ${isPvp ? `
          <div class="karuta-pvp-half is-top-flipped">
            <div class="karuta-grid">${makeCards('p2')}</div>
          </div>
        ` : ''}

        <!-- Yomi (Reader) Banner -->
        <div class="karuta-yomi-box">
          <div class="yomi-tag">第${p.num}番・上の句${karutaHint ? `（決まり字：${p.kimari}）` : ''}</div>
          <div class="yomi-text">${formatKamiWithHint(p)}</div>
          <div class="yomi-shimo-assist ${st.shimoRevealed ? '' : 'hidden'}" id="karuta-shimo-assist">${st.shimoRevealed ? `下の句：${p.shimo}` : ''}</div>
          <div class="yomi-feedback" id="karuta-feedback">${st.feedback || `歌人：${p.author}`}</div>
        </div>

        <!-- P1 Choice Cards -->
        <div class="karuta-grid">${makeCards('p1')}</div>

        <div class="karuta-bottom-bar">
          <button type="button" class="link-btn" id="karuta-quit-btn">⚙ 設定へ戻る</button>
        </div>
      </div>
    `;

    containerEl.querySelector('#karuta-reread').addEventListener('click', () => {
      NYGP.Audio.unlock();
      if (st.shimoRevealed) {
        speakPoem(`${p.kami}。${p.shimo}。`);
      } else {
        speakPoem(`${p.kami}。`);
      }
    });
    containerEl.querySelector('#karuta-quit-btn').addEventListener('click', () => {
      stopSpeech(); clearAllTimers();
      renderSetup();
    });

    containerEl.querySelectorAll('.karuta-card').forEach((btn) => {
      btn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        NYGP.Audio.unlock();
        const owner = btn.dataset.owner;
        const num = Number(btn.dataset.num);
        resolveKarutaPick(owner, num, btn);
      });
    });
  }

  function resolveKarutaPick(who, pickedNum, clickedEl) {
    const st = karutaState;
    if (!st || st.locked) return;
    const now = performance.now();
    if (who === 'p1' && now < st.penaltyUntil) return;
    if (who === 'p2' && now < st.p2PenaltyUntil) return;

    const fb = containerEl.querySelector('#karuta-feedback');
    if (pickedNum === st.currentPoem.num) {
      st.locked = true;
      stopSpeech();
      const elapsedMs = Math.round(now - st.roundStartTs);
      NYGP.Audio.karutaSnap();

      if (who === 'p1') {
        st.p1Taken += 1;
        st.streak += 1;
        if (st.fastestMs === null || elapsedMs < st.fastestMs) st.fastestMs = elapsedMs;
        const speedPts = Math.max(20, Math.round(110 - elapsedMs / 80));
        st.p1Score += speedPts + Math.min(40, (st.streak - 1) * 10);
        if (clickedEl) clickedEl.classList.add('is-correct');
        if (fb) fb.textContent = `✨ 正解！パシッ！（${(elapsedMs / 1000).toFixed(2)}秒）+${speedPts}`;
      } else {
        st.p2Taken += 1;
        st.streak = 0;
        const targetBtn = containerEl.querySelector(`.karuta-card[data-num="${pickedNum}"]`);
        if (targetBtn) targetBtn.classList.add('is-ai-correct');
        if (fb) fb.textContent = `${karutaOpponent === 'pvp' ? '2P' : 'AI'} に取られた！（${st.currentPoem.shimo}）`;
      }

      addTimer(() => {
        st.roundIdx += 1;
        loadKarutaRound();
      }, 1150);
    } else {
      // Wrong card! Otetsuki!
      NYGP.Audio.karutaMiss();
      if (who === 'p1') {
        st.mistakes += 1;
        st.streak = 0;
        st.p1Score = Math.max(0, st.p1Score - 20);
        st.penaltyUntil = now + 900;
      } else {
        st.p2PenaltyUntil = now + 900;
      }
      if (clickedEl) {
        clickedEl.classList.add('is-wrong');
        addTimer(() => clickedEl.classList.remove('is-wrong'), 500);
      }
      if (fb) fb.textContent = `💦 お手つき！（${who === 'p1' ? 'あなた' : '2P'} 少しお休み）`;
    }
  }

  function finishKaruta() {
    clearAllTimers();
    stopSpeech();
    const st = karutaState;
    const isPvp = karutaOpponent === 'pvp';
    const isAi = karutaOpponent === 'ai_easy' || karutaOpponent === 'ai_normal' || karutaOpponent === 'ai_oni';
    const won = !isAi || st.p1Taken >= st.p2Taken;

    NYGP.Store.setHighScore('hyakunin', st.p1Score);
    NYGP.Store.incrementPlayCount('hyakunin');
    const coins = Math.max(8, Math.round(st.p1Score / 18) + (won ? 10 : 4));
    NYGP.Store.addCoins(coins);

    const newly = [];
    if (st.p1Score >= 500 && NYGP.Store.unlockSkin('gold_karuta')) newly.push('gold_karuta');
    NYGP.Audio.playBgm(won ? 'result' : 'gameover', { forceRestart: true });
    if (newly.length > 0) addTimer(() => NYGP.Audio.skinUnlock(), 500);

    const state = NYGP.Store.getState();
    const unlockHtml = newly.length > 0
      ? `<div class="unlock-banner">🎁 新スキン解放！${newly.map((id) => { const s = NYGP.CONFIG.skins.find((x) => x.id === id); return s ? `<strong>${s.emoji} ${s.name}</strong>` : id; }).join('・')}</div>`
      : '';

    containerEl.innerHTML = `
      <div class="hyaku-view hyaku-setup-view" data-scroll-area="true">
        <div class="mochi-result-card hyaku-card">
          <div class="result-reason-badge ${won ? 'badge-clear' : 'badge-out'}">
            ${isPvp ? (st.p1Taken > st.p2Taken ? '🎉 1P の勝利！' : (st.p2Taken > st.p1Taken ? '🎉 2P の勝利！' : '🤝 引き分け！')) : (won ? '🎉 お見事！競技終了！' : '😢 AIに惜敗…リベンジしよう！')}
          </div>
          <div class="result-title-emoji">📜</div>
          <div class="result-score-box">
            <span class="result-score-num">${st.p1Score}</span>
            <span class="result-score-unit">点</span>
          </div>
          ${unlockHtml}
          <div class="result-stats-grid">
            <div class="res-stat"><span>取った札</span><strong>${st.p1Taken} / ${st.pool.length}</strong></div>
            <div class="res-stat"><span>最速タイム</span><strong>${st.fastestMs ? (st.fastestMs / 1000).toFixed(2) + 's' : '—'}</strong></div>
            <div class="res-stat"><span>お手つき</span><strong>${st.mistakes} 回</strong></div>
            <div class="res-stat"><span>ベストスコア</span><strong>${state.highScores.hyakunin || st.p1Score}</strong></div>
            <div class="res-stat"><span>獲得コイン</span><strong class="coin-gain">+${coins} 🪙</strong></div>
          </div>
          <div class="result-actions">
            <button type="button" class="btn btn-primary" id="hyaku-retry">🔄 もう一回！</button>
            <button type="button" class="btn btn-secondary" id="hyaku-to-setup">⚙️ モード変更</button>
            <button type="button" class="btn btn-outline" id="hyaku-portal">← ポータルへ戻る</button>
          </div>
        </div>
      </div>
    `;
    bindResultBtns(startKaruta);
  }

  // =========================================================
  // MODE 2: 坊主めくり
  // =========================================================
  function buildBozuDeck() {
    const deck = [];
    for (let i = 0; i < 13; i++) deck.push({ type: 'tono', label: '殿' });
    for (let i = 0; i < 5; i++) deck.push({ type: 'bozu', label: '坊主' });
    for (let i = 0; i < 5; i++) deck.push({ type: 'hime', label: '姫' });
    deck.push({ type: 'semimaru', label: '蝉丸' });
    return shuffle(deck);
  }

  function getBozuCardSvg(card) {
    if (!card) {
      return `<svg viewBox="0 0 120 160" width="120" height="160"><rect x="4" y="4" width="112" height="152" rx="12" fill="#15803d" stroke="#fde047" stroke-width="5"/><rect x="14" y="14" width="92" height="132" rx="8" fill="none" stroke="rgba(254,240,138,0.6)" stroke-width="2" stroke-dasharray="6 5"/><text x="60" y="88" text-anchor="middle" font-size="38" fill="#fef08a" font-family="Yu Mincho, serif">雅</text></svg>`;
    }
    if (card.type === 'bozu') {
      return `<svg viewBox="0 0 120 160" width="120" height="160"><rect x="4" y="4" width="112" height="152" rx="12" fill="#f1f5f9" stroke="#334155" stroke-width="5"/><circle cx="60" cy="58" r="24" fill="#fde68a" stroke="#475569" stroke-width="3"/><path d="M48,54 Q52,58 56,54 M64,54 Q68,58 72,54" stroke="#1e293b" stroke-width="2.5" fill="none"/><path d="M53,69 Q60,65 67,69" stroke="#475569" stroke-width="2.5" fill="none"/><path d="M24,142 Q30,90 60,90 Q90,90 96,142 Z" fill="#1e293b"/><text x="60" y="130" text-anchor="middle" font-size="22" font-weight="900" fill="#fff" font-family="Yu Mincho, serif">坊主</text></svg>`;
    }
    if (card.type === 'hime') {
      return `<svg viewBox="0 0 120 160" width="120" height="160"><rect x="4" y="4" width="112" height="152" rx="12" fill="#fff1f2" stroke="#db2777" stroke-width="5"/><path d="M28,142 Q26,32 60,28 Q94,32 92,142 Z" fill="#1c1917"/><circle cx="60" cy="60" r="19" fill="#ffe4c4" stroke="#c78b56" stroke-width="2"/><circle cx="53" cy="59" r="2.2" fill="#1c1917"/><circle cx="67" cy="59" r="2.2" fill="#1c1917"/><path d="M55,68 Q60,72 65,68" stroke="#dc2626" stroke-width="2" fill="none"/><path d="M28,142 L42,88 L78,88 L92,142 Z" fill="#e11d48"/><path d="M42,88 L60,106 L78,88" fill="#fde047"/><text x="60" y="130" text-anchor="middle" font-size="22" font-weight="900" fill="#fff" font-family="Yu Mincho, serif">姫</text></svg>`;
    }
    if (card.type === 'semimaru') {
      return `<svg viewBox="0 0 120 160" width="120" height="160"><rect x="4" y="4" width="112" height="152" rx="12" fill="#fef3c7" stroke="#d97706" stroke-width="5"/><rect x="38" y="28" width="44" height="18" rx="4" fill="#1e293b"/><circle cx="60" cy="62" r="20" fill="#fde68a" stroke="#78350f" stroke-width="2.5"/><path d="M48,60 L57,60 M63,60 L72,60" stroke="#1c1917" stroke-width="3"/><path d="M26,142 Q34,90 60,90 Q86,90 94,142 Z" fill="#b45309"/><text x="60" y="130" text-anchor="middle" font-size="22" font-weight="900" fill="#fef9c3" font-family="Yu Mincho, serif">蝉丸</text></svg>`;
    }
    // Tono
    return `<svg viewBox="0 0 120 160" width="120" height="160"><rect x="4" y="4" width="112" height="152" rx="12" fill="#eff6ff" stroke="#1d4ed8" stroke-width="5"/><path d="M46,26 L74,26 L68,46 L52,46 Z" fill="#1c1917"/><circle cx="60" cy="62" r="20" fill="#ffdfb8" stroke="#b07d56" stroke-width="2"/><circle cx="53" cy="60" r="2.5" fill="#1c1917"/><circle cx="67" cy="60" r="2.5" fill="#1c1917"/><path d="M54,70 Q60,73 66,70" stroke="#991b1b" stroke-width="2" fill="none"/><path d="M24,142 Q32,88 60,88 Q88,88 96,142 Z" fill="#1d4ed8"/><text x="60" y="130" text-anchor="middle" font-size="22" font-weight="900" fill="#fff" font-family="Yu Mincho, serif">殿</text></svg>`;
  }

  function startBozu() {
    clearAllTimers();
    stopSpeech();
    const players = [];
    for (let i = 0; i < bozuPlayersCount; i++) {
      const isHuman = bozuMode === 'pass' || i === 0;
      players.push({
        name: bozuMode === 'pass' ? `${i + 1}P（${PLAYER_BADGES[i]}）` : (i === 0 ? 'あなた' : `AI ${i}`),
        color: PLAYER_COLORS[i],
        isHuman,
        cards: 0
      });
    }

    bozuState = {
      players,
      deck: buildBozuDeck(),
      pond: 0,
      turnIdx: 0,
      lastCard: null,
      log: '山札をタップして最初の1枚をめくろう！',
      busy: false
    };

    NYGP.Audio.playBgm('hyakunin');
    renderBozuBoard();
  }

  function drawBozuCard() {
    const st = bozuState;
    if (!st || st.busy || st.deck.length === 0) return;

    st.busy = true;
    const p = st.players[st.turnIdx];
    const card = st.deck.pop();
    st.lastCard = card;

    if (card.type === 'tono') {
      p.cards += 1;
      NYGP.Audio.karutaFlip();
      st.log = `${p.name}：「殿」！＋1枚ゲット！`;
    } else if (card.type === 'bozu') {
      const lost = p.cards;
      st.pond += lost;
      p.cards = 0;
      NYGP.Audio.bozuDobon();
      st.log = lost > 0
        ? `😱 ${p.name}：「坊主」！！${lost}枚すべて池へドボン！`
        : `${p.name}：「坊主」！（手持ち0枚でセーフ）`;
    } else if (card.type === 'hime') {
      if (st.pond > 0) {
        const won = st.pond;
        p.cards += won + 1;
        st.pond = 0;
        NYGP.Audio.himeJackpot();
        st.log = `✨ ${p.name}：「姫」！！池の ${won}枚＋1枚を総取り！！`;
      } else {
        p.cards += 1;
        NYGP.Audio.karutaFlip();
        st.log = `${p.name}：「姫」！＋1枚ゲット（池は空）`;
      }
    } else if (card.type === 'semimaru') {
      let stolen = 0;
      st.players.forEach((other, idx) => {
        if (idx !== st.turnIdx && other.cards > 0) {
          other.cards -= 1;
          stolen += 1;
        }
      });
      p.cards += stolen + 1;
      NYGP.Audio.semimaruChime();
      st.log = `🎵 ${p.name}：レア「蝉丸」！！全員から ${stolen}枚＋1枚ゲット！`;
    }

    renderBozuBoard();

    if (st.deck.length === 0) {
      addTimer(() => finishBozu(), 1200);
      return;
    }

    addTimer(() => {
      st.turnIdx = (st.turnIdx + 1) % st.players.length;
      st.busy = false;
      renderBozuBoard();
      if (!st.players[st.turnIdx].isHuman) {
        addTimer(() => drawBozuCard(), 850);
      }
    }, 850);
  }

  function renderBozuBoard() {
    const st = bozuState;
    const cur = st.players[st.turnIdx];
    const playersHtml = st.players.map((pl, idx) => `
      <div class="bozu-player ${idx === st.turnIdx ? 'is-turn' : ''}" style="--pcol:${pl.color}">
        <span class="bp-name">${pl.name}</span>
        <strong class="bp-cards">${pl.cards}<span>枚</span></strong>
      </div>
    `).join('');

    containerEl.innerHTML = `
      <div class="hyaku-view bozu-play-view" data-scroll-area="true">
        <div class="bozu-players-row">${playersHtml}</div>

        <div class="bozu-table">
          <div class="bozu-deck-col">
            <button type="button" class="bozu-deck-btn" id="bozu-draw-btn" ${(!cur.isHuman || st.busy || st.deck.length === 0) ? 'disabled' : ''}>
              ${getBozuCardSvg(null)}
              <span class="bozu-deck-count">のこり ${st.deck.length} 枚</span>
            </button>
          </div>
          <div class="bozu-pond-col">
            <div class="bozu-pond-badge">💧 池の札：<strong>${st.pond}</strong> 枚</div>
            <div class="bozu-last-card ${st.lastCard ? 'type-' + st.lastCard.type : ''}">
              ${st.lastCard ? getBozuCardSvg(st.lastCard) : '<div class="bozu-empty-card">ここに<br>めくった札が<br>出ます</div>'}
            </div>
          </div>
        </div>

        <div class="bozu-log">${st.log}</div>

        <div class="bozu-actions">
          <button type="button" class="btn btn-primary" id="bozu-draw-cta" ${(!cur.isHuman || st.busy || st.deck.length === 0) ? 'disabled' : ''}>
            ${cur.isHuman ? `🃏 ${cur.name} が1枚めくる！` : `🤖 ${cur.name} の番…`}
          </button>
          <button type="button" class="link-btn" id="bozu-quit-btn">⚙ 設定へ戻る</button>
        </div>
      </div>
    `;

    const drawBtn = containerEl.querySelector('#bozu-draw-btn');
    const drawCta = containerEl.querySelector('#bozu-draw-cta');
    if (drawBtn) drawBtn.addEventListener('click', () => { NYGP.Audio.unlock(); drawBozuCard(); });
    if (drawCta) drawCta.addEventListener('click', () => { NYGP.Audio.unlock(); drawBozuCard(); });
    containerEl.querySelector('#bozu-quit-btn').addEventListener('click', () => {
      clearAllTimers();
      renderSetup();
    });
  }

  function finishBozu() {
    clearAllTimers();
    const st = bozuState;
    const sorted = st.players.slice().sort((a, b) => b.cards - a.cards);
    const topCards = sorted[0].cards;
    const winners = sorted.filter((p) => p.cards === topCards);
    const humanWon = bozuMode === 'pass' || st.players[0].cards === topCards;

    NYGP.Store.incrementPlayCount('hyakunin');
    const coins = humanWon ? 28 : 10;
    NYGP.Store.addCoins(coins);

    const newly = [];
    if (humanWon && NYGP.Store.unlockSkin('gold_bozu')) newly.push('gold_bozu');
    NYGP.Audio.playBgm(humanWon ? 'result' : 'gameover', { forceRestart: true });
    if (newly.length > 0) addTimer(() => NYGP.Audio.skinUnlock(), 500);

    const rankRows = sorted.map((p, idx) => `
      <div class="res-stat"><span>${idx + 1}位</span><strong>${p.name}（${p.cards}枚）</strong></div>
    `).join('');

    const unlockHtml = newly.length > 0
      ? `<div class="unlock-banner">🎁 新スキン解放！🙏 <strong>黄金の坊主札</strong></div>`
      : '';

    containerEl.innerHTML = `
      <div class="hyaku-view hyaku-setup-view" data-scroll-area="true">
        <div class="mochi-result-card hyaku-card">
          <div class="result-reason-badge ${humanWon ? 'badge-clear' : 'badge-out'}">
            🏆 優勝：${winners.map((w) => w.name).join(' ＆ ')}（${topCards}枚）！
          </div>
          <div class="result-title-emoji">🙏</div>
          ${unlockHtml}
          <div class="result-stats-grid">
            ${rankRows}
            <div class="res-stat"><span>獲得コイン</span><strong class="coin-gain">+${coins} 🪙</strong></div>
          </div>
          <div class="result-actions">
            <button type="button" class="btn btn-primary" id="hyaku-retry">🔄 もう一回！</button>
            <button type="button" class="btn btn-secondary" id="hyaku-to-setup">⚙️ モード変更</button>
            <button type="button" class="btn btn-outline" id="hyaku-portal">← ポータルへ戻る</button>
          </div>
        </div>
      </div>
    `;
    bindResultBtns(startBozu);
  }

  function bindResultBtns(retryFn) {
    containerEl.querySelector('#hyaku-retry').addEventListener('click', () => {
      NYGP.Audio.unlock(); NYGP.Audio.tap(); retryFn();
    });
    containerEl.querySelector('#hyaku-to-setup').addEventListener('click', () => {
      NYGP.Audio.unlock(); NYGP.Audio.tap();
      NYGP.Audio.playBgm('hyakunin');
      renderSetup();
    });
    containerEl.querySelector('#hyaku-portal').addEventListener('click', () => {
      NYGP.Audio.unlock(); NYGP.Audio.tap();
      if (callbacksRef && callbacksRef.onBack) callbacksRef.onBack();
    });
  }

  function mount(container, callbacks) {
    containerEl = container;
    callbacksRef = callbacks || {};
    renderSetup();
  }

  function unmount() {
    clearAllTimers();
    stopSpeech();
    containerEl = null;
    callbacksRef = null;
    karutaState = null;
    bozuState = null;
  }

  return { mount, unmount };
})();
