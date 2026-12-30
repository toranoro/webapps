/* New Year Game Pack - Game #1: おみくじ (Omikuji) */
'use strict';

window.NYGP = window.NYGP || {};
NYGP.Games = NYGP.Games || {};

NYGP.Games.omikuji = (function () {
  const RANKS = [
    {
      id: 'daikichi',
      label: '大吉',
      weight: 14,
      rewardCoins: 50,
      theme: 'rank-daikichi',
      badge: '🎉 超ラッキー！',
      mottos: [
        '初日の出のごとく、すべてが輝き出す一年！',
        '思い立ったが吉日。挑戦するほど幸運が舞い込む！',
        '笑顔の先に福来たる。最高のスタートを切れるでしょう。'
      ],
      details: {
        wish: '驚くほど順調に叶う',
        work: 'ひらめきが冴えわたり大活躍',
        money: '嬉しい臨時収入やお得あり',
        health: '絶好調！朝の一杯の水が吉',
        love: '素直なひと言が距離を縮める',
        game: '連勝フィーバー！記録更新の時'
      },
      items: ['金の扇子', '紅白の鶴', '温かい抹茶', 'ピカピカの硬貨'],
      colors: ['黄金色', '朱赤', '初空ブルー']
    },
    {
      id: 'chukichi',
      label: '中吉',
      weight: 20,
      rewardCoins: 25,
      theme: 'rank-chukichi',
      badge: '✨ いい流れ！',
      mottos: [
        'あわてず丁寧に進めば、望みはしっかり叶います。',
        '小さな積み重ねが春に大きな花を咲かせるでしょう。',
        '周りの人への感謝を言葉にすると、運気がさらに上昇！'
      ],
      details: {
        wish: 'コツコツ続ければ叶う',
        work: '丁寧な準備が評価される',
        money: '計画通りに貯まって安心',
        health: 'よく眠ると元気が満ちる',
        love: '落ち着いた会話が吉',
        game: '集中力バッチリ。あと一歩！'
      },
      items: ['みかん', '木製のしおり', 'お気に入りのマグ', '梅の小枝'],
      colors: ['山吹色', '松葉グリーン', '生成り白']
    },
    {
      id: 'shokichi',
      label: '小吉',
      weight: 22,
      rewardCoins: 15,
      theme: 'rank-shokichi',
      badge: '🌸 ほっこり吉',
      mottos: [
        'ささやかな幸せが毎日を明るく照らします。',
        '好きなことを楽しむ時間が、次の幸運を連れてくる！',
        '深呼吸ひとつで気持ちスッキリ。マイペースが一番。'
      ],
      details: {
        wish: '時期を待てば良い方向に',
        work: '一歩ずつ片づけると捗る',
        money: '小さな節約が後で効く',
        health: 'ストレッチで気分爽快',
        love: '身近な優しさに気づく日',
        game: '楽しみながら遊ぶと好スコア'
      },
      items: ['黒豆のおやつ', '手ぬぐい', '付箋メモ', 'ほうじ茶'],
      colors: ['桜ピンク', '若草色', '琥珀色']
    },
    {
      id: 'kichi',
      label: '吉',
      weight: 20,
      rewardCoins: 12,
      theme: 'rank-kichi',
      badge: '🎍 穏やかな運',
      mottos: [
        '穏やかな追い風。無理せず自然体で過ごしましょう。',
        '普段どおりの丁寧な選択が、いちばん確かな近道。',
        'お正月のんびり気分を味わうことで運気が充電されます。'
      ],
      details: {
        wish: '願いは整理して一つずつ',
        work: '基本に立ち返れば安心',
        money: 'バランス重視で堅実',
        health: '温かい食べ物が味方',
        love: '挨拶から良い縁が広がる',
        game: '焦らなければ安定して勝てる'
      },
      items: ['お雑煮', '鉛筆', '小豆のお菓子', '白い靴下'],
      colors: ['アイボリー', '藍色', 'うぐいす色']
    },
    {
      id: 'suekichi',
      label: '末吉',
      weight: 14,
      rewardCoins: 8,
      theme: 'rank-suekichi',
      badge: '🌱 のびしろ大！',
      mottos: [
        '今は種まきの時。後からぐんぐん伸びる運勢です！',
        '焦らず充電しておけば、思わぬタイミングで好機到来。',
        '少しの工夫や順番変えが、嬉しい変化を生むカギ。'
      ],
      details: {
        wish: 'ゆっくり叶う兆しあり',
        work: '見直し・整理整頓が吉',
        money: '衝動買いは一晩寝かせて',
        health: '首元を温かくして過ごそう',
        love: '聞き役に回ると好印象',
        game: '練習ラウンドが勝利の土台'
      },
      items: ['湯たんぽ', 'ポケットティッシュ', 'ノート', 'ゆず'],
      colors: ['からし色', '藤色', '薄灰']
    },
    {
      id: 'kyo',
      label: '凶',
      weight: 7,
      rewardCoins: 10,
      theme: 'rank-kyo',
      badge: '🪢 ここから上昇！',
      mottos: [
        'ここからは上がるだけ！厄を落としてスッキリ出発。',
        'うっかりに注意すれば大丈夫。確認をひとつ増やそう。',
        'ひと休みして温かいお茶を飲めば、流れはすぐ変わる！'
      ],
      details: {
        wish: '今日は焦らず様子見が吉',
        work: 'ダブルチェックでミス回避',
        money: 'お財布の紐をしっかりめに',
        health: '早寝早起きで運気回復',
        love: '言い間違いに注意して笑顔',
        game: '次はきっと逆転チャンス！'
      },
      items: ['お守り', '温かいココア', 'メモ帳', 'ハンカチ'],
      colors: ['深緑', 'クリーム色', '紺色']
    },
    {
      id: 'daikyo',
      label: '大凶',
      weight: 3,
      rewardCoins: 15,
      theme: 'rank-daikyo',
      badge: '🔥 超レア！大逆転運',
      mottos: [
        '激レア大凶を引き当てた強運の持ち主！あとは上がるのみ！',
        'おみくじに結んで厄落とし！限定スキンも手に入る大チャンス！',
        '笑い飛ばせば吉に転ず。今日いちばんの話題作りにどうぞ！'
      ],
      details: {
        wish: '発想を逆転させると道が開く',
        work: '無理な予定はリスケして正解',
        money: '使うより守る日にすればOK',
        health: 'たっぷり休んで体力温存',
        love: 'ユーモアがピンチを救う',
        game: '底を打った！次は神プレイ確定'
      },
      items: ['招き猫', '塩アメ', 'ふかふかの枕', 'けん玉'],
      colors: ['漆黒', 'えんじ色', '金色']
    }
  ];

  const DETAIL_LABELS = {
    wish: '願望',
    work: '学業・仕事',
    money: '金運',
    health: '健康',
    love: 'ご縁',
    game: '勝負運'
  };

  let isDrawing = false;
  let activeTab = 'play';
  let currentContainer = null;
  let currentResult = null;
  let tiedJustNow = false;
  let newSkinsJustUnlocked = [];

  function pickRandom(arr) {
    return arr[Math.floor(Math.random() * arr.length)];
  }

  function rollFortune() {
    const totalWeight = RANKS.reduce((sum, r) => sum + r.weight, 0);
    let rand = Math.random() * totalWeight;
    let chosen = RANKS[0];
    for (const rank of RANKS) {
      rand -= rank.weight;
      if (rand <= 0) {
        chosen = rank;
        break;
      }
    }
    const stickNo = Math.floor(Math.random() * 100) + 1;
    return {
      id: `${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      stickNo,
      rankId: chosen.id,
      rankLabel: chosen.label,
      badge: chosen.badge,
      theme: chosen.theme,
      rewardCoins: chosen.rewardCoins,
      motto: pickRandom(chosen.mottos),
      details: { ...chosen.details },
      luckyItem: pickRandom(chosen.items),
      luckyColor: pickRandom(chosen.colors)
    };
  }

  function getTubeSvg() {
    return `
      <svg class="omikuji-tube-svg" viewBox="0 0 180 230" width="180" height="230" aria-hidden="true">
        <defs>
          <linearGradient id="tubeRed" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stop-color="#7f1d1d"/>
            <stop offset="30%" stop-color="#dc2626"/>
            <stop offset="68%" stop-color="#b91c1c"/>
            <stop offset="100%" stop-color="#5c1313"/>
          </linearGradient>
          <linearGradient id="tubeGold" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stop-color="#b45309"/>
            <stop offset="45%" stop-color="#fde047"/>
            <stop offset="100%" stop-color="#92400e"/>
          </linearGradient>
          <linearGradient id="stickWood" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stop-color="#d6b482"/>
            <stop offset="50%" stop-color="#f7e4bf"/>
            <stop offset="100%" stop-color="#c39a62"/>
          </linearGradient>
        </defs>
        <!-- Emerging stick -->
        <g class="omikuji-stick">
          <rect x="82" y="26" width="16" height="66" rx="4" fill="url(#stickWood)" stroke="#7c5625" stroke-width="2"/>
          <rect x="82" y="26" width="16" height="12" rx="3" fill="#b91c1c"/>
          <text x="90" y="64" text-anchor="middle" font-size="11" font-weight="900" fill="#5c3d15" font-family="Yu Mincho, serif">吉</text>
        </g>
        <!-- Shadow -->
        <ellipse cx="90" cy="212" rx="52" ry="10" fill="rgba(60, 20, 10, 0.22)"/>
        <!-- Hexagonal body -->
        <rect x="46" y="70" width="88" height="136" rx="10" fill="url(#tubeRed)" stroke="#5c1313" stroke-width="3"/>
        <!-- Facet highlights -->
        <line x1="68" y1="74" x2="68" y2="202" stroke="rgba(255,255,255,0.16)" stroke-width="2"/>
        <line x1="112" y1="74" x2="112" y2="202" stroke="rgba(0,0,0,0.18)" stroke-width="2"/>
        <!-- Gold bands -->
        <rect x="43" y="66" width="94" height="14" rx="5" fill="url(#tubeGold)" stroke="#78350f" stroke-width="2"/>
        <rect x="43" y="196" width="94" height="14" rx="5" fill="url(#tubeGold)" stroke="#78350f" stroke-width="2"/>
        <!-- Top lid hole -->
        <ellipse cx="90" cy="66" rx="22" ry="5" fill="#450a0a"/>
        <ellipse cx="90" cy="66" rx="6" ry="2.2" fill="#1c0404"/>
        <!-- Center gold label -->
        <rect x="70" y="96" width="40" height="84" rx="6" fill="#fffdf5" stroke="#d97706" stroke-width="3"/>
        <text x="90" y="118" text-anchor="middle" font-size="16" font-weight="900" fill="#991b1b" font-family="Yu Mincho, serif">お</text>
        <text x="90" y="138" text-anchor="middle" font-size="16" font-weight="900" fill="#991b1b" font-family="Yu Mincho, serif">み</text>
        <text x="90" y="158" text-anchor="middle" font-size="16" font-weight="900" fill="#991b1b" font-family="Yu Mincho, serif">く</text>
        <text x="90" y="176" text-anchor="middle" font-size="16" font-weight="900" fill="#991b1b" font-family="Yu Mincho, serif">じ</text>
      </svg>
    `;
  }

  function spawnConfetti(host, isGrand) {
    const colors = isGrand
      ? ['#fde047', '#f59e0b', '#dc2626', '#fff7ed', '#fb7185']
      : ['#fca5a5', '#fde68a', '#f59e0b', '#fffdf5'];
    const count = isGrand ? 34 : 16;
    const layer = document.createElement('div');
    layer.className = 'confetti-layer';
    layer.setAttribute('aria-hidden', 'true');

    for (let i = 0; i < count; i++) {
      const piece = document.createElement('span');
      piece.className = 'confetti-piece';
      const left = 10 + Math.random() * 80;
      const delay = Math.random() * 0.25;
      const dur = 1.1 + Math.random() * 0.9;
      const rot = (Math.random() - 0.5) * 520;
      piece.style.left = `${left}%`;
      piece.style.background = colors[i % colors.length];
      piece.style.animationDelay = `${delay}s`;
      piece.style.animationDuration = `${dur}s`;
      piece.style.setProperty('--rot', `${rot}deg`);
      layer.appendChild(piece);
    }
    host.appendChild(layer);
    setTimeout(() => layer.remove(), 2200);
  }

  function renderResultCard(res) {
    if (!res) {
      return `
        <div class="slip-placeholder">
          <div class="slip-placeholder-icon" aria-hidden="true">📜</div>
          <p class="slip-placeholder-title">ここにおみくじの結果が表示されます</p>
          <p class="slip-placeholder-sub">おみくじ箱をタップするか、<br>「おみくじを引く」ボタンを押してください。</p>
        </div>
      `;
    }

    const canTie = (res.rankId === 'kyo' || res.rankId === 'daikyo') && !tiedJustNow;
    const tiedBanner = tiedJustNow
      ? '<div class="tied-stamp">境内に結びました（厄落とし完了 +5🪙）</div>'
      : '';

    const detailRows = Object.keys(DETAIL_LABELS).map((k) => `
      <div class="slip-detail-row">
        <span class="slip-detail-key">${DETAIL_LABELS[k]}</span>
        <span class="slip-detail-val">${res.details[k]}</span>
      </div>
    `).join('');

    const unlockNotice = newSkinsJustUnlocked.length > 0
      ? `
        <div class="unlock-banner">
          🎁 新しいスキン解放！
          ${newSkinsJustUnlocked.map((id) => {
            const s = NYGP.CONFIG.skins.find((x) => x.id === id);
            return s ? `<strong>${s.emoji} ${s.name}</strong>` : id;
          }).join('・')}
        </div>
      `
      : '';

    return `
      <article class="omikuji-slip ${res.theme} ${tiedJustNow ? 'is-tied' : ''}" aria-live="polite">
        <div class="slip-head">
          <span class="slip-number">第 ${res.stickNo} 番</span>
          <span class="slip-reward">+${res.rewardCoins} 🪙</span>
        </div>
        <div class="slip-rank-wrap">
          <span class="slip-badge">${res.badge}</span>
          <div class="slip-rank">${res.rankLabel}</div>
        </div>
        <p class="slip-motto">「${res.motto}」</p>
        ${unlockNotice}
        ${tiedBanner}
        <div class="slip-details">
          ${detailRows}
        </div>
        <div class="slip-lucky">
          <span>🍀 ラッキーアイテム：<strong>${res.luckyItem}</strong></span>
          <span>🎨 ラッキーカラー：<strong>${res.luckyColor}</strong></span>
        </div>
        ${canTie ? `
          <button type="button" class="btn btn-outline btn-tie" id="omikuji-tie-btn">
            🪢 境内に結んで厄落とし（+5🪙）
          </button>
        ` : ''}
      </article>
    `;
  }

  function renderHistoryPanel(state) {
    const countsHtml = RANKS.map((r) => `
      <div class="rank-stat ${r.theme}">
        <span class="rank-stat-label">${r.label}</span>
        <strong class="rank-stat-val">${state.omikuji.counts[r.id] || 0}</strong>
      </div>
    `).join('');

    const listHtml = state.omikuji.history.length === 0
      ? '<p class="empty-msg">まだ履歴がありません。最初のおみくじを引いてみましょう！</p>'
      : state.omikuji.history.map((h) => {
          const dt = new Date(h.drawnAt);
          const timeLabel = isNaN(dt.getTime())
            ? ''
            : `${dt.getMonth() + 1}/${dt.getDate()} ${String(dt.getHours()).padStart(2, '0')}:${String(dt.getMinutes()).padStart(2, '0')}`;
          return `
            <li class="history-item">
              <span class="history-rank rank-pill-${h.rankId}">${h.rankLabel}</span>
              <span class="history-main">
                <strong>第${h.stickNo}番</strong> ${h.tied ? '<em class="history-tied">結</em>' : ''}
                <small>${h.motto}</small>
              </span>
              <span class="history-meta">
                <span>+${h.rewardCoins}🪙</span>
                <time>${timeLabel}</time>
              </span>
            </li>
          `;
        }).join('');

    return `
      <div class="panel-card">
        <div class="panel-summary">
          <span>累計 <strong>${state.omikuji.totalDraws}</strong> 回</span>
          <span>厄落とし <strong>${state.omikuji.tiedCount}</strong> 回</span>
        </div>
        <div class="rank-stats-grid">${countsHtml}</div>
        <ul class="history-list">${listHtml}</ul>
      </div>
    `;
  }

  function renderCollectionPanel(state) {
    const cards = NYGP.CONFIG.skins.map((s) => {
      const unlocked = state.skins.unlocked.includes(s.id);
      return `
        <div class="skin-card ${unlocked ? 'is-unlocked' : 'is-locked'}">
          <div class="skin-emoji" aria-hidden="true">${unlocked ? s.emoji : '🔒'}</div>
          <div class="skin-info">
            <div class="skin-name">${s.name} ${unlocked ? '<span class="skin-tag">解放済</span>' : ''}</div>
            <p class="skin-desc">${unlocked ? s.description : '解放条件：' + s.unlockHint}</p>
          </div>
        </div>
      `;
    }).join('');
    return `
      <div class="panel-card">
        <p class="collection-note">集めたスキンは、今後のミニゲーム（羽つき・だるま落とし等）で使用できる予定です。</p>
        <div class="skins-grid">${cards}</div>
      </div>
    `;
  }

  function render() {
    if (!currentContainer) return;
    const state = NYGP.Store.getState();
    const freeAvailable = NYGP.Store.hasFreeOmikujiToday();
    const cost = NYGP.CONFIG.omikujiCost;
    const canAfford = freeAvailable || state.coins >= cost;

    let bodyHtml = '';
    if (activeTab === 'play') {
      bodyHtml = `
        <div class="omikuji-stage">
          <div class="omikuji-left">
            <button
              type="button"
              class="tube-button ${isDrawing ? 'is-shaking' : ''}"
              id="omikuji-tube-btn"
              aria-label="おみくじ箱を振って引く"
              ${isDrawing ? 'disabled' : ''}
            >
              ${getTubeSvg()}
              <span class="tube-tap-hint">${isDrawing ? 'シャカシャカ…！' : 'タップして振る'}</span>
            </button>

            <div class="omikuji-controls">
              <button
                type="button"
                class="btn btn-primary btn-draw"
                id="omikuji-draw-btn"
                ${isDrawing ? 'disabled' : ''}
              >
                ${freeAvailable
                  ? '🎋 今日の無料おみくじを引く'
                  : (canAfford ? `🎋 おみくじを引く（${cost}🪙）` : `🪙 お年玉チャージして引く（+${NYGP.CONFIG.chargeBonusCoins}🪙）`)}
              </button>
              <div class="omikuji-status-line">
                <span>所持コイン：<strong>${state.coins}</strong>🪙</span>
                <span>${freeAvailable ? '✨ 本日1回無料！' : `通常 1回 ${cost}🪙`}</span>
              </div>
              ${!freeAvailable && state.coins < cost ? `
                <button type="button" class="btn btn-gold btn-charge" id="omikuji-charge-btn">
                  🧧 お年玉チャージ（+${NYGP.CONFIG.chargeBonusCoins}🪙）
                </button>
              ` : ''}
            </div>
          </div>

          <div class="omikuji-right" id="omikuji-result-slot">
            ${renderResultCard(currentResult)}
          </div>
        </div>
      `;
    } else if (activeTab === 'history') {
      bodyHtml = renderHistoryPanel(state);
    } else {
      bodyHtml = renderCollectionPanel(state);
    }

    currentContainer.innerHTML = `
      <div class="omikuji-view" data-scroll-area="true">
        <div class="sub-tabs" role="tablist" aria-label="おみくじメニュー">
          <button type="button" role="tab" aria-selected="${activeTab === 'play'}" class="sub-tab ${activeTab === 'play' ? 'active' : ''}" data-tab="play">🎋 引く</button>
          <button type="button" role="tab" aria-selected="${activeTab === 'history'}" class="sub-tab ${activeTab === 'history' ? 'active' : ''}" data-tab="history">📜 履歴 (${state.omikuji.totalDraws})</button>
          <button type="button" role="tab" aria-selected="${activeTab === 'skins'}" class="sub-tab ${activeTab === 'skins' ? 'active' : ''}" data-tab="skins">🎁 スキン (${state.skins.unlocked.length}/${NYGP.CONFIG.skins.length})</button>
        </div>
        ${bodyHtml}
      </div>
    `;

    currentContainer.querySelectorAll('.sub-tab').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (isDrawing) return;
        NYGP.Audio.unlock();
        NYGP.Audio.tap();
        activeTab = btn.dataset.tab;
        render();
      });
    });

    const tubeBtn = currentContainer.querySelector('#omikuji-tube-btn');
    const drawBtn = currentContainer.querySelector('#omikuji-draw-btn');
    if (tubeBtn) tubeBtn.addEventListener('click', handleDraw);
    if (drawBtn) drawBtn.addEventListener('click', handleDraw);

    const chargeBtn = currentContainer.querySelector('#omikuji-charge-btn');
    if (chargeBtn) {
      chargeBtn.addEventListener('click', () => {
        NYGP.Audio.unlock();
        NYGP.Store.addCoins(NYGP.CONFIG.chargeBonusCoins);
        NYGP.Audio.coin();
        NYGP.Modal.showToast(`お年玉チャージ！+${NYGP.CONFIG.chargeBonusCoins}コイン`, 'gold');
        render();
      });
    }

    const tieBtn = currentContainer.querySelector('#omikuji-tie-btn');
    if (tieBtn) {
      tieBtn.addEventListener('click', () => {
        NYGP.Audio.unlock();
        if (NYGP.Store.markLatestOmikujiTied(5)) {
          tiedJustNow = true;
          NYGP.Audio.bell();
          NYGP.Modal.showToast('境内に結んで厄落とししました！（+5コイン）', 'info');
          render();
        }
      });
    }
  }

  function handleDraw() {
    if (isDrawing) return;
    NYGP.Audio.unlock();

    const state = NYGP.Store.getState();
    const useFree = NYGP.Store.hasFreeOmikujiToday();
    const cost = NYGP.CONFIG.omikujiCost;

    if (!useFree) {
      if (state.coins < cost) {
        NYGP.Store.addCoins(NYGP.CONFIG.chargeBonusCoins);
        NYGP.Audio.coin();
        NYGP.Modal.showToast(`お年玉チャージ！+${NYGP.CONFIG.chargeBonusCoins}コイン`, 'gold');
      }
      if (!NYGP.Store.spendCoins(cost)) return;
    }

    isDrawing = true;
    tiedJustNow = false;
    newSkinsJustUnlocked = [];
    render();

    NYGP.Audio.shakeRattle();

    setTimeout(() => {
      const result = rollFortune();
      const { newlyUnlocked } = NYGP.Store.recordOmikujiDraw(result, useFree);
      currentResult = result;
      newSkinsJustUnlocked = newlyUnlocked;
      isDrawing = false;
      render();

      NYGP.Audio.reveal(result.rankId);
      if (newlyUnlocked.length > 0) {
        setTimeout(() => NYGP.Audio.skinUnlock(), 450);
      }

      const stage = currentContainer.querySelector('.omikuji-view');
      if (stage && (result.rankId === 'daikichi' || result.rankId === 'chukichi')) {
        spawnConfetti(stage, result.rankId === 'daikichi');
      }
      if (stage) {
        const slot = stage.querySelector('#omikuji-result-slot');
        if (slot && window.innerWidth < 760) {
          slot.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }
      }
    }, 950);
  }

  function mount(container) {
    currentContainer = container;
    activeTab = 'play';
    const state = NYGP.Store.getState();
    currentResult = state.omikuji.lastResult || null;
    tiedJustNow = Boolean(
      state.omikuji.history.length > 0 && state.omikuji.history[0].tied
    );
    newSkinsJustUnlocked = [];
    render();
  }

  function unmount() {
    isDrawing = false;
    currentContainer = null;
  }

  return { mount, unmount };
})();
