/* New Year Game Pack - Portal Home Screen */
'use strict';

window.NYGP = window.NYGP || {};

NYGP.Portal = (function () {
  function renderStars(level) {
    const filled = '★'.repeat(level);
    const empty = '☆'.repeat(Math.max(0, 5 - level));
    return filled + empty;
  }

  function mount(container, callbacks) {
    const state = NYGP.Store.getState();
    const freeAvailable = NYGP.Store.hasFreeOmikujiToday();
    const unlockedCount = state.skins.unlocked.length;
    const totalSkins = NYGP.CONFIG.skins.length;

    const readyCount = NYGP.CONFIG.games.filter((g) => g.status === 'ready').length;
    const totalCount = NYGP.CONFIG.games.length;

    const cardsHtml = NYGP.CONFIG.games.map((game) => {
      const isReady = game.status === 'ready';
      const hi = state.highScores && state.highScores[game.id];
      const badge = isReady
        ? (game.id === 'omikuji' && freeAvailable
          ? '<span class="card-badge badge-free">無料あり</span>'
          : '<span class="card-badge badge-ready">あそべる！</span>')
        : '<span class="card-badge badge-soon">準備中</span>';

      return `
        <button
          type="button"
          class="game-card ${isReady ? 'is-ready' : 'is-soon'}"
          data-game-id="${game.id}"
          style="--card-accent: ${game.accent}"
          aria-label="${game.order}. ${game.title} ${isReady ? 'を遊ぶ' : '（準備中）'}"
        >
          <div class="card-top">
            <span class="card-order">#${String(game.order).padStart(2, '0')}</span>
            ${badge}
          </div>
          <div class="card-emoji" aria-hidden="true">${game.emoji}</div>
          <div class="card-title">${game.title}</div>
          <div class="card-meta">
            <span>${game.genre}</span>
            <span class="card-stars" aria-label="難易度 ${game.difficulty}">${renderStars(game.difficulty)}</span>
            ${hi ? `<span class="card-highscore">ベスト: ${hi}点</span>` : ''}
          </div>
          <p class="card-desc">${game.description}</p>
        </button>
      `;
    }).join('');

    container.innerHTML = `
      <div class="portal-view" data-scroll-area="true">
        <section class="hero-banner" aria-label="お正月ゲームパック案内">
          <div class="hero-ornament hero-left" aria-hidden="true">🎍</div>
          <div class="hero-text">
            <p class="hero-kicker">迎春・ミニゲームパック（プロトタイプ）</p>
            <h1 class="hero-title">${NYGP.CONFIG.appName}</h1>
            <p class="hero-sub">
              「おみくじ」「高速餅つき」「福笑い」が遊べます！コインとスキンを集めよう。
            </p>
            <div class="hero-stats">
              <span class="stat-chip">🪙 <strong>${state.coins}</strong> コイン</span>
              <span class="stat-chip">🎋 <strong>${state.omikuji.totalDraws}</strong> 回引いた</span>
              <span class="stat-chip">🎁 スキン <strong>${unlockedCount}/${totalSkins}</strong></span>
            </div>
          </div>
          <div class="hero-ornament hero-right" aria-hidden="true">🌅</div>
          <button type="button" class="btn btn-gold hero-cta" id="portal-quick-omikuji">
            ${freeAvailable ? '🎋 今日の無料おみくじを引く！' : '🎋 おみくじを遊ぶ'}
          </button>
        </section>

        <section class="games-section" aria-label="ゲーム一覧">
          <div class="section-head">
            <h2 class="section-title">収録ミニゲーム（全${totalCount}種・順次追加）</h2>
            <span class="section-note">公開中 ${readyCount} / ${totalCount}</span>
          </div>
          <div class="games-grid">
            ${cardsHtml}
          </div>
        </section>

        <footer class="portal-footer">
          <div class="portal-footer-links">
            <button type="button" class="link-btn" id="portal-open-skins">🎁 スキン確認</button>
            <button type="button" class="link-btn" id="portal-open-sound">🎵 BGM・音量</button>
            <a class="link-btn" href="${NYGP.CONFIG.manualPath}" target="_blank" rel="noopener">📖 マニュアル</a>
          </div>
          <span class="portal-version">Ver. ${NYGP.CONFIG.version}</span>
        </footer>
      </div>
    `;

    container.querySelector('#portal-quick-omikuji').addEventListener('click', () => {
      NYGP.Audio.unlock();
      NYGP.Audio.tap();
      callbacks.onOpenGame('omikuji');
    });

    container.querySelector('#portal-open-skins').addEventListener('click', () => {
      NYGP.Audio.unlock();
      NYGP.Audio.tap();
      callbacks.onOpenSkins();
    });

    container.querySelector('#portal-open-sound').addEventListener('click', () => {
      NYGP.Audio.unlock();
      NYGP.Audio.tap();
      if (callbacks.onOpenSound) callbacks.onOpenSound();
    });

    container.querySelectorAll('.game-card').forEach((card) => {
      card.addEventListener('click', () => {
        NYGP.Audio.unlock();
        const gameId = card.dataset.gameId;
        const game = NYGP.CONFIG.games.find((g) => g.id === gameId);
        if (!game) return;
        if (game.status === 'ready') {
          NYGP.Audio.tap();
          callbacks.onOpenGame(game.id);
        } else {
          NYGP.Audio.error();
          const hasBgm = NYGP.CONFIG.bgmTracks && NYGP.CONFIG.bgmTracks[game.id];
          const actions = [
            { label: '閉じる', variant: 'secondary' }
          ];
          if (hasBgm) {
            actions.push({
              label: '🎵 BGMを試聴',
              variant: 'gold',
              closeOnClick: false,
              onClick: () => {
                if (NYGP.Store.getState().muted) NYGP.Store.setMuted(false);
                if (!NYGP.Store.getState().bgmEnabled) NYGP.Store.setBgmEnabled(true);
                NYGP.Audio.unlock();
                NYGP.Audio.playBgm(game.id, { forceRestart: true });
                NYGP.Modal.showToast(`♪ ${hasBgm.title} を試聴中`, 'gold');
              }
            });
          }
          actions.push({
            label: '🎋 おみくじへ',
            variant: 'primary',
            onClick: () => callbacks.onOpenGame('omikuji')
          });

          NYGP.Modal.open({
            title: `${game.emoji} ${game.title}（準備中）`,
            content: `
              <div class="soon-modal">
                <div class="soon-emoji" aria-hidden="true">${game.emoji}</div>
                <p>このゲームは制作ロードマップ <strong>#${game.order}</strong> として順次実装予定です！</p>
                <dl class="soon-details">
                  <dt>ジャンル</dt><dd>${game.genre}</dd>
                  <dt>プレイ人数</dt><dd>${game.players}</dd>
                  <dt>実装難易度</dt><dd>${renderStars(game.difficulty)}</dd>
                  <dt>内容</dt><dd>${game.description}</dd>
                  ${hasBgm ? `<dt>収録BGM</dt><dd>♪ ${hasBgm.title}</dd>` : ''}
                </dl>
                <p class="soon-hint">まずは「おみくじ」でお正月コインと限定スキンを集めてお待ちください♪</p>
              </div>
            `,
            actions
          });
        }
      });
    });
  }

  return { mount };
})();
