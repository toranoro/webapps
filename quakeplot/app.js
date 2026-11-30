/**
 * QuakePlot - 地震情報プロット＆リアルタイムモニター
 */

// グローバル状態
const state = {
  map: null,
  rawEarthquakes: [],
  filteredEarthquakes: [],
  selectedPeriod: '24', // '24', '48', '168', 'all'
  minScale: 10, // 10=震度1, 20=震度2, 30=震度3, 40=震度4, 45=震度5弱
  soundEnabled: true,
  autoZoom: true,
  rippleAnim: true,
  userLocation: null,
  ws: null,
  wsReconnectTimer: null,
  audioCtx: null,
  wakeLock: null,
  wakeLockEnabled: false,
  deferredInstallPrompt: null,
  speechEnabled: true,
  speechMinScale: '10', // '10', '20', '30', '40', '45', 'eew'
  jaVoice: null,
  speechDelayTimer: null,
  simTimer: null,
  eewForecastEnabled: true,
  wolfxWs: null,
  wolfxReconnectTimer: null,
  eewEventStates: new Map(), // eventId -> { lastAlertedAt, lastWarn, lastMaxScale, lastCancel }
  layers: {
    baseTiles: {},
    currentTile: null,
    quakes: null,
    userLocation: null,
    ripples: null
  },
  quakeMarkersMap: new Map() // id -> marker
};

// 震度コード定義
const SCALE_CONFIG = {
  10: { label: '震度1', color: '#4682b4', class: 'bg-scale-1' },
  20: { label: '震度2', color: '#1e90ff', class: 'bg-scale-2' },
  30: { label: '震度3', color: '#10b981', class: 'bg-scale-3' },
  40: { label: '震度4', color: '#facc15', class: 'bg-scale-4' },
  45: { label: '震度5弱', color: '#f97316', class: 'bg-scale-5' },
  46: { label: '震度5強', color: '#ea580c', class: 'bg-scale-5' },
  50: { label: '震度6弱', color: '#ef4444', class: 'bg-scale-6' },
  55: { label: '震度6強', color: '#b91c1c', class: 'bg-scale-6' },
  60: { label: '震度7', color: '#a855f7', class: 'bg-scale-7' },
  70: { label: '震度7', color: '#a855f7', class: 'bg-scale-7' }
};

// Wolfx 予想震度文字列 -> 震度コード変換
const INTENSITY_STR_TO_SCALE = {
  '1': 10,
  '2': 20,
  '3': 30,
  '4': 40,
  '5弱': 45,
  '5強': 46,
  '6弱': 50,
  '6強': 55,
  '7': 60,
  '7以上': 60
};

// 津波ステータス日本語変換
const TSUNAMI_LABELS = {
  'None': '津波の心配なし',
  'Unknown': '津波の有無は不明',
  'Checking': '津波の有無を調査中',
  'NonEffective': '若干の海面変動の可能性あり',
  'Watch': '津波注意報発表中',
  'Warning': '津波警報発表中'
};

// 津波ステータス読み上げ文
const TSUNAMI_SPEECH = {
  'None': '津波の心配はありません。',
  'Unknown': '',
  'Checking': '津波の有無を調査中です。',
  'NonEffective': '若干の海面変動がありますが、被害の心配はありません。',
  'Watch': '津波注意報が発表されています。',
  'Warning': '津波警報が発表されています。直ちに避難してください。'
};

// 難読震源地・地域名の読み補正テーブル
const SPEECH_PLACE_FIXES = {
  '茨城県': 'いばらきけん',
  '茨城沖': 'いばらきおき',
  '日向灘': 'ひゅうがなだ',
  '浦河沖': 'うらかわおき',
  '択捉島': 'えとろふとう',
  '国後島': 'くなしりとう',
  '色丹島': 'しこたんとう',
  '吐噶喇列島': 'とかられっとう',
  'トカラ列島': 'とかられっとう',
  '父島': 'ちちじま',
  '母島': 'ははじま',
  '小笠原': 'おがさわら',
  '胆振': 'いぶり',
  '十勝': 'とかち',
  '釧路': 'くしろ',
  '根室': 'ねむろ',
  '留萌': 'るもい',
  '宗谷': 'そうや',
  '檜山': 'ひやま',
  '渡島': 'おしま',
  '後志': 'しりべし',
  '石狩': 'いしかり',
  '空知': 'そらち',
  '上川': 'かみかわ',
  '網走': 'あばしり',
  '日高': 'ひだか',
  '三陸沖': 'さんりくおき',
  '薩摩': 'さつま',
  '大隅': 'おおすみ',
  '天草': 'あまくさ',
  '芦北': 'あしきた',
  '球磨': 'くま',
  '豊後水道': 'ぶんごすいどう',
  '伊予灘': 'いよなだ',
  '安芸灘': 'あきなだ',
  '周防灘': 'すおうなだ',
  '紀伊水道': 'きいすいどう',
  '播磨灘': 'はりまなだ',
  '遠州灘': 'えんしゅうなだ',
  '熊野灘': 'くまのなだ',
  '相模湾': 'さがみわん',
  '駿河湾': 'するがわん',
  '東京湾': 'とうきょうわん',
  '能登': 'のと',
  '佐渡': 'さど',
  '隠岐': 'おき',
  '種子島': 'たねがしま',
  '屋久島': 'やくしま',
  '奄美': 'あまみ',
  '宮古島': 'みやこじま',
  '石垣島': 'いしがきじま',
  '与那国島': 'よなぐにじま',
  '西表島': 'いりおもてじま'
};

// DOM構築完了時に初期化
document.addEventListener('DOMContentLoaded', () => {
  initMap();
  initEventListeners();
  initAudio();
  initSpeech();
  initPWA();
  initWakeLock();
  initFullscreen();
  fetchPastEarthquakes();
  connectWebSocket();
  initWolfxEEW();
  requestUserLocation();
});

/**
 * 1. 地図の初期化
 */
function initMap() {
  const defaultCenter = [36.2048, 138.2529]; // 日本の中心付近
  const defaultZoom = 6;

  state.map = L.map('map', {
    center: defaultCenter,
    zoom: defaultZoom,
    zoomControl: false
  });

  // ズームコントロールを右下に配置
  L.control.zoom({ position: 'bottomright' }).addTo(state.map);

  // マップタイルの定義 (APIキー不要・完全無料)
  state.layers.baseTiles = {
    'gsi-dark': L.tileLayer('https://cyberjapandata.gsi.go.jp/xyz/pale/{z}/{x}/{y}.png', {
      attribution: '&copy; <a href="https://maps.gsi.go.jp/development/ichiran.html" target="_blank">国土地理院</a>',
      maxZoom: 18,
      className: 'gsi-dark-tile'
    }),
    'gsi-pale': L.tileLayer('https://cyberjapandata.gsi.go.jp/xyz/pale/{z}/{x}/{y}.png', {
      attribution: '&copy; <a href="https://maps.gsi.go.jp/development/ichiran.html" target="_blank">国土地理院</a>',
      maxZoom: 18
    }),
    'gsi-std': L.tileLayer('https://cyberjapandata.gsi.go.jp/xyz/std/{z}/{x}/{y}.png', {
      attribution: '&copy; <a href="https://maps.gsi.go.jp/development/ichiran.html" target="_blank">国土地理院</a>',
      maxZoom: 18
    }),
    'osm': L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; <a href="https://www.openstreetmap.org/" target="_blank">OpenStreetMap</a>',
      maxZoom: 19
    }),
    'gsi-photo': L.tileLayer('https://cyberjapandata.gsi.go.jp/xyz/seamlessphoto/{z}/{x}/{y}.jpg', {
      attribution: '&copy; <a href="https://maps.gsi.go.jp/development/ichiran.html" target="_blank">国土地理院</a>',
      maxZoom: 18
    })
  };

  // デフォルトタイル追加 (国土地理院ダーク)
  state.layers.currentTile = state.layers.baseTiles['gsi-dark'].addTo(state.map);

  // 各レイヤーグループの作成
  state.layers.quakes = L.layerGroup().addTo(state.map);
  state.layers.userLocation = L.layerGroup().addTo(state.map);
  state.layers.ripples = L.layerGroup().addTo(state.map);
}

/**
 * 2. 現在地取得 (Geolocation API)
 */
function requestUserLocation() {
  if (!navigator.geolocation) {
    console.warn('Geolocation API is not supported.');
    return;
  }

  navigator.geolocation.getCurrentPosition(
    (pos) => {
      const { latitude, longitude } = pos.coords;
      state.userLocation = [latitude, longitude];

      state.layers.userLocation.clearLayers();

      const pulseHtml = `
        <div class="user-location-marker">
          <div class="user-location-pulse"></div>
          <div class="user-location-center"></div>
        </div>
      `;
      const icon = L.divIcon({
        html: pulseHtml,
        className: 'user-pos-icon',
        iconSize: [32, 32],
        iconAnchor: [16, 16]
      });

      const userMarker = L.marker([latitude, longitude], { icon: icon, zIndexOffset: 1000 })
        .bindPopup('<div style="font-weight:600; padding:4px;">📍 現在地周辺</div>');

      state.layers.userLocation.addLayer(userMarker);
      state.map.setView([latitude, longitude], 8, { animate: true });
    },
    (err) => {
      console.warn('現在地の取得に失敗、または拒否されました:', err.message);
    },
    { enableHighAccuracy: false, timeout: 8000, maximumAge: 60000 }
  );
}

/**
 * 3. 過去地震情報APIの取得 (P2P地震情報 v2)
 */
async function fetchPastEarthquakes() {
  const listEl = document.getElementById('quake-list');
  listEl.innerHTML = `
    <div class="loading-state">
      <div class="spinner"></div>
      <p>地震データを取得中...</p>
    </div>
  `;

  try {
    const res = await fetch('https://api.p2pquake.net/v2/history?codes=551&limit=100');
    if (!res.ok) throw new Error(`HTTP error! status: ${res.status}`);
    
    const data = await res.json();
    
    // 同一地震（同じearthquake.time）の重複をスマートに統合
    // 震源情報（DetailScale / Destination）があるものを優先
    const quakeMap = new Map();
    data.forEach(item => {
      const eq = item.earthquake;
      if (!eq || !eq.time) return;
      const existing = quakeMap.get(eq.time);
      if (!existing) {
        quakeMap.set(eq.time, item);
      } else {
        const existingHasLoc = existing.earthquake?.hypocenter?.latitude > 0 && !!existing.earthquake?.hypocenter?.name;
        const newHasLoc = item.earthquake?.hypocenter?.latitude > 0 && !!item.earthquake?.hypocenter?.name;
        const isDetail = item.issue?.type === 'DetailScale';
        if ((!existingHasLoc && newHasLoc) || isDetail) {
          quakeMap.set(eq.time, item);
        }
      }
    });

    state.rawEarthquakes = Array.from(quakeMap.values());
    applyFiltersAndRender();
  } catch (err) {
    console.error('地震情報取得エラー:', err);
    listEl.innerHTML = `
      <div class="log-empty" style="color: #ef4444;">
        地震データの取得に失敗しました。<br>
        <button id="retry-fetch-btn" class="clear-btn" style="margin-top:10px;">再試行</button>
      </div>
    `;
    document.getElementById('retry-fetch-btn')?.addEventListener('click', fetchPastEarthquakes);
  }
}

/**
 * 日本時間の日時文字列を確実にDate型へ変換
 */
function parseJSTDate(dateStr) {
  if (!dateStr) return new Date();
  const cleanStr = dateStr.trim().replace(/\//g, '-').replace(' ', 'T');
  return new Date(cleanStr + '+09:00');
}

/**
 * 4. フィルター適用と再描画
 */
function applyFiltersAndRender() {
  const now = Date.now();
  const periodHours = state.selectedPeriod === 'all' ? Infinity : parseInt(state.selectedPeriod, 10);

  state.filteredEarthquakes = state.rawEarthquakes.filter(item => {
    const eq = item.earthquake;
    if (!eq) return false;

    // 震度フィルター
    const scale = eq.maxScale || -1;
    if (scale < state.minScale) return false;

    // 時間フィルター
    if (periodHours !== Infinity) {
      const eqTime = parseJSTDate(eq.time).getTime();
      const diffHours = (now - eqTime) / (1000 * 60 * 60);
      if (diffHours > periodHours) return false;
    }

    return true;
  });

  renderMapMarkers();
  renderList();
  updateStats();
}

/**
 * 観測地点の都道府県＋地名を重複なく整形
 */
function formatPointLocation(pt) {
  if (!pt) return '';
  const pref = pt.pref || '';
  const addr = pt.addr || '';
  if (pref && addr.startsWith(pref)) return addr;
  return `${pref}${addr}`;
}

/**
 * 5. 地図上への◯プロット描画
 */
function renderMapMarkers() {
  state.layers.quakes.clearLayers();
  state.quakeMarkersMap.clear();

  state.filteredEarthquakes.forEach(item => {
    const eq = item.earthquake;
    const hyp = eq.hypocenter || {};
    const lat = hyp.latitude;
    const lng = hyp.longitude;
    const mag = hyp.magnitude > 0 ? hyp.magnitude : 3.0;
    const scale = eq.maxScale || -1;

    // 震源座標が未定（第1報の震度速報など）の場合はマーカーを描画しない
    if (!lat || lat <= 0 || !lng || lng <= 0) return;

    const scaleCfg = SCALE_CONFIG[scale] || { label: '不明', color: '#64748b' };
    const radius = Math.max(6, Math.pow(mag, 1.8) * 0.75);

    const marker = L.circleMarker([lat, lng], {
      radius: radius,
      fillColor: scaleCfg.color,
      color: '#ffffff',
      weight: 1.5,
      opacity: 0.9,
      fillOpacity: 0.75,
      className: 'quake-circle-marker'
    });

    // 観測点情報の集計（最大震度を記録した主な地域）
    let pointsHtml = '';
    if (item.points && item.points.length > 0) {
      const grouped = {};
      item.points.forEach(pt => {
        const sc = pt.scale;
        if (!grouped[sc]) grouped[sc] = [];
        grouped[sc].push(formatPointLocation(pt));
      });

      const sortedScales = Object.keys(grouped).map(Number).sort((a, b) => b - a);
      if (sortedScales.length > 0) {
        pointsHtml += '<div class="popup-points-section" style="margin-top:6px; padding-top:4px; border-top:1px dashed rgba(255,255,255,0.15); font-size:0.75rem;">';
        pointsHtml += '<div style="color:var(--text-muted); font-weight:600; margin-bottom:2px;">各地の観測震度:</div>';
        
        sortedScales.slice(0, 2).forEach(sc => {
          const cfg = SCALE_CONFIG[sc] || { label: `震度${sc/10}`, color: '#fff' };
          const places = grouped[sc].slice(0, 4).join(', ');
          const more = grouped[sc].length > 4 ? ` 他${grouped[sc].length - 4}地点` : '';
          pointsHtml += `<div style="margin:2px 0;"><span style="color:${cfg.color}; font-weight:700;">【${cfg.label}】</span> ${places}${more}</div>`;
        });
        pointsHtml += '</div>';
      }
    }

    const popupContent = `
      <div class="quake-popup">
        <div class="popup-title">${hyp.name || '震源地不明'}</div>
        <div class="popup-row">
          <span>発生時刻:</span>
          <span class="popup-val">${eq.time}</span>
        </div>
        <div class="popup-row">
          <span>最大震度:</span>
          <span class="popup-val scale" style="color:${scaleCfg.color}; font-weight:700;">${scaleCfg.label}</span>
        </div>
        <div class="popup-row">
          <span>規模:</span>
          <span class="popup-val">M${hyp.magnitude > 0 ? hyp.magnitude.toFixed(1) : '不明'}</span>
        </div>
        <div class="popup-row">
          <span>深さ:</span>
          <span class="popup-val">${hyp.depth >= 0 ? hyp.depth + 'km' : 'ごく浅い'}</span>
        </div>
        <div class="popup-row">
          <span>津波:</span>
          <span class="popup-val">${TSUNAMI_LABELS[eq.domesticTsunami] || '津波の心配なし'}</span>
        </div>
        ${pointsHtml}
      </div>
    `;

    marker.bindPopup(popupContent, { maxWidth: 300 });
    state.layers.quakes.addLayer(marker);
    state.quakeMarkersMap.set(item.id, marker);
  });
}

/**
 * 6. リスト＆統計の描画
 */
function renderList() {
  const listEl = document.getElementById('quake-list');
  const countEl = document.getElementById('list-count');
  countEl.textContent = state.filteredEarthquakes.length;

  if (state.filteredEarthquakes.length === 0) {
    listEl.innerHTML = `<div class="log-empty">条件に一致する地震情報はありません。</div>`;
    return;
  }

  let html = '';
  state.filteredEarthquakes.forEach(item => {
    const eq = item.earthquake;
    const hyp = eq.hypocenter || {};
    const scale = eq.maxScale || -1;
    const scaleCfg = SCALE_CONFIG[scale] || { label: '?', color: '#64748b', class: 'bg-scale-unknown' };
    const hasLocation = hyp.name && hyp.name.trim().length > 0 && hyp.latitude > 0;

    // 震源地名の決定
    let placeName = hyp.name || '';
    let metaText = '';

    if (!hasLocation) {
      placeName = '震源地 計算中 (第1報)';
      if (item.points && item.points.length > 0) {
        const topPts = item.points.slice(0, 2).map(p => formatPointLocation(p)).join('、');
        metaText = `<span>観測: ${topPts}</span>`;
      } else {
        metaText = `<span>気象庁が震源地を計算中...</span>`;
      }
    } else {
      const magText = hyp.magnitude > 0 ? `M${hyp.magnitude.toFixed(1)}` : 'M不明';
      const depthText = hyp.depth >= 0 ? `${hyp.depth}km` : 'ごく浅い';
      metaText = `<span>${magText}</span><span>深さ ${depthText}</span>`;
    }

    html += `
      <div class="quake-card ${!hasLocation ? 'prompt-card' : ''}" data-id="${item.id}" data-has-loc="${hasLocation}">
        <div class="quake-card-info">
          <div class="quake-card-place">${placeName}</div>
          <div class="quake-card-meta">
            ${metaText}
          </div>
          <div class="quake-card-time">${eq.time}</div>
        </div>
        <div class="quake-card-scale ${scaleCfg.class}">
          ${getScaleShortText(scale)}
        </div>
      </div>
    `;
  });

  listEl.innerHTML = html;

  listEl.querySelectorAll('.quake-card').forEach(card => {
    card.addEventListener('click', () => {
      const id = card.dataset.id;
      const marker = state.quakeMarkersMap.get(id);
      if (marker) {
        const latLng = marker.getLatLng();
        state.map.flyTo(latLng, 8, { duration: 1.2 });
        setTimeout(() => {
          marker.openPopup();
        }, 1250);
      } else {
        // 震源未定の場合
        addLogEntry('この地震は第1報（震度速報）のため、現在気象庁が震源地を計算中です。続報をお待ちください。', false);
      }
    });
  });
}

function updateStats() {
  document.getElementById('stat-count').textContent = state.filteredEarthquakes.length;

  let maxScale = -1;
  let maxMag = -1;

  state.filteredEarthquakes.forEach(item => {
    const eq = item.earthquake;
    if (eq.maxScale > maxScale) maxScale = eq.maxScale;
    if (eq.hypocenter && eq.hypocenter.magnitude > maxMag) maxMag = eq.hypocenter.magnitude;
  });

  const scaleCfg = SCALE_CONFIG[maxScale];
  document.getElementById('stat-max-scale').textContent = scaleCfg ? getScaleShortText(maxScale) : '-';
  document.getElementById('stat-max-mag').textContent = maxMag > 0 ? `M${maxMag.toFixed(1)}` : 'M-';
}

function getScaleShortText(scale) {
  if (scale === 10) return '1';
  if (scale === 20) return '2';
  if (scale === 30) return '3';
  if (scale === 40) return '4';
  if (scale === 45) return '5弱';
  if (scale === 46) return '5強';
  if (scale === 50) return '6弱';
  if (scale === 55) return '6強';
  if (scale === 70 || scale === 60) return '7';
  return '-';
}

/**
 * 7. リアルタイム把握モード (WebSocket)
 */
function connectWebSocket() {
  const statusEl = document.getElementById('ws-status');
  const statusText = statusEl.querySelector('.status-text');

  statusEl.className = 'status-indicator connecting';
  statusText.textContent = '接続中...';

  try {
    state.ws = new WebSocket('wss://api.p2pquake.net/v2/ws');

    state.ws.onopen = () => {
      statusEl.className = 'status-indicator connected';
      statusText.textContent = 'LIVE 接続中';
      addLogEntry('WebSocketサーバーに接続しました。リアルタイム監視中...', false);
    };

    state.ws.onmessage = (event) => {
      try {
        const msg = JSON.parse(event.data);
        handleRealtimeMessage(msg);
      } catch (e) {
        console.error('受信メッセージ解析エラー:', e);
      }
    };

    state.ws.onclose = () => {
      statusEl.className = 'status-indicator disconnected';
      statusText.textContent = '切断 (再接続待機)';
      addLogEntry('WebSocket接続が切断されました。5秒後に再接続します...', false);
      scheduleReconnect();
    };

    state.ws.onerror = (err) => {
      console.warn('WebSocketエラー:', err);
      statusEl.className = 'status-indicator disconnected';
      statusText.textContent = 'エラー';
    };
  } catch (e) {
    console.error('WebSocket初期化失敗:', e);
    scheduleReconnect();
  }
}

function scheduleReconnect() {
  if (state.wsReconnectTimer) clearTimeout(state.wsReconnectTimer);
  state.wsReconnectTimer = setTimeout(() => {
    connectWebSocket();
  }, 5000);
}

function handleRealtimeMessage(data) {
  const code = data.code;
  const nowStr = new Date().toLocaleTimeString('ja-JP');

  if (code === 551 && data.earthquake) {
    const eq = data.earthquake;
    const hyp = eq.hypocenter || {};
    const issueType = data.issue?.type || '';

    // スマートマージ準備：同一地震が既にあるか確認
    const existingIndex = state.rawEarthquakes.findIndex(item => item.earthquake?.time === eq.time);
    const existingItem = existingIndex >= 0 ? state.rawEarthquakes[existingIndex] : null;

    // Destination等(maxScale: -1, points: [])の場合、既存の震度や観測点を引き継ぐ
    const effectiveScale = (eq.maxScale && eq.maxScale > 0)
      ? eq.maxScale
      : (existingItem?.earthquake?.maxScale || -1);
    const effectivePoints = (data.points && data.points.length > 0)
      ? data.points
      : (existingItem?.points || []);

    const mergedData = {
      ...data,
      earthquake: {
        ...eq,
        maxScale: effectiveScale
      },
      points: effectivePoints
    };

    const scaleCfg = SCALE_CONFIG[effectiveScale] || { label: '震度不明', color: '#facc15' };

    // 震源が計算・特定されているか判定
    const hasLocation = hyp.name && hyp.name.trim().length > 0 && hyp.latitude > 0;
    const isPrompt = issueType === 'ScalePrompt' || !hasLocation;

    // 観測地域名（震度速報などの第一報で役立つ情報）
    let areaInfo = '';
    if (effectivePoints.length > 0) {
      const topPoints = effectivePoints.slice(0, 3).map(p => formatPointLocation(p)).join('、');
      areaInfo = topPoints ? `観測: ${topPoints}` : '';
    }

    // 音声アラート再生
    playAlertSound('quake');

    // 速報バナー表示
    const badgeText = isPrompt ? '🚨 震度速報 (第1報)' : (issueType === 'Destination' ? '📍 震源特定' : '🚨 地震情報');
    const placeTitle = isPrompt
      ? (areaInfo ? `震源地 計算中 (${areaInfo})` : '震源地 計算中（気象庁が計算中）')
      : hyp.name;
    const magText = (hyp.magnitude && hyp.magnitude > 0) ? `M${hyp.magnitude.toFixed(1)}` : 'M計算中';
    const depthText = (hyp.depth !== undefined && hyp.depth >= 0) ? `深さ ${hyp.depth}km` : (isPrompt ? '深さ 計算中' : 'ごく浅い');
    const tsunamiText = isPrompt
      ? '※気象庁による震源特定（続報）をお待ちください'
      : (TSUNAMI_LABELS[eq.domesticTsunami] || '津波の心配なし');

    showAlertBanner({
      badge: badgeText,
      place: placeTitle,
      scale: scaleCfg.label,
      mag: magText,
      depth: depthText,
      tsunami: tsunamiText,
      time: nowStr,
      isPrompt: isPrompt
    });

    // 震源地へ地図ズーム ＆ 波紋アニメーション演出
    if (hasLocation) {
      if (state.rippleAnim) {
        triggerRippleAnimation(hyp.latitude, hyp.longitude, scaleCfg.color);
      }
      if (state.autoZoom) {
        state.map.flyTo([hyp.latitude, hyp.longitude], 8, { duration: 1.5 });
      }
    }

    // 音声読み上げテキスト構築＆発話
    const testPrefix = data.isTest ? '模擬テストです。' : '';
    let speechMsg = '';

    if (isPrompt) {
      const uniquePrefs = [...new Set(effectivePoints.map(p => p.pref).filter(Boolean))].slice(0, 3);
      const prefSpeech = uniquePrefs.length > 0 ? `${uniquePrefs.join('、')}などで、` : '';
      const scaleSpeech = effectiveScale > 0 ? `最大${scaleCfg.label}を観測しました。` : '揺れを観測しました。';
      speechMsg = `${testPrefix}地震速報です。${prefSpeech}${scaleSpeech}震源地は調査中です。`;
    } else {
      const magSpeech = (hyp.magnitude && hyp.magnitude > 0) ? `マグニチュード${hyp.magnitude.toFixed(1)}、` : '';
      const scaleSpeech = effectiveScale > 0 ? `最大${scaleCfg.label}。` : '';
      const tsunamiSpeech = TSUNAMI_SPEECH[eq.domesticTsunami] !== undefined
        ? TSUNAMI_SPEECH[eq.domesticTsunami]
        : '津波の心配はありません。';

      if (issueType === 'Destination') {
        const depthSpeech = (hyp.depth !== undefined && hyp.depth >= 0) ? `深さ${hyp.depth}キロ、` : '';
        speechMsg = `${testPrefix}震源が特定されました。震源は${hyp.name}、${magSpeech}${depthSpeech}${scaleSpeech}${tsunamiSpeech}`;
      } else {
        speechMsg = `${testPrefix}地震情報です。震源は${hyp.name}、${magSpeech}${scaleSpeech}${tsunamiSpeech}`;
      }
    }

    const willSpeak = shouldSpeakForQuake(effectiveScale);
    if (willSpeak) {
      speakText(speechMsg, { delayMs: 550 });
    }

    // リアルタイムログ記録
    const skipNote = (!willSpeak && state.soundEnabled && state.speechEnabled)
      ? ' ※読み上げ条件未満のためスキップ'
      : '';

    if (isPrompt) {
      addLogEntry(`【震度速報】各地で最大${scaleCfg.label}を観測。気象庁が震源地・規模を計算中... ${areaInfo}${skipNote}`, true);
    } else {
      addLogEntry(`【震源特定】震源は「${hyp.name}」 最大${scaleCfg.label} (${magText} ${depthText})${skipNote}`, true);
    }

    // スマートマージ（同一地震の既存速報データを上書き更新）
    if (existingIndex >= 0) {
      state.rawEarthquakes[existingIndex] = mergedData;
    } else {
      state.rawEarthquakes.unshift(mergedData);
    }

    applyFiltersAndRender();
  } else if (code === 556) {
    const testPrefix = data.isTest ? '模擬テストです。' : '';

    if (data.cancelled) {
      showAlertBanner({
        badge: 'ℹ️ 緊急地震速報 取消',
        place: '先ほどの緊急地震速報は取り消されました',
        scale: '-',
        mag: '-',
        depth: '-',
        tsunami: '誤報または震度基準未満のためキャンセルされました',
        time: nowStr,
        isPrompt: false
      });
      addLogEntry(`【緊急地震速報（取消）】${testPrefix}先ほどの緊急地震速報は取り消されました。`, false);
      if (state.soundEnabled && state.speechEnabled) {
        speakText(`${testPrefix}先ほどの緊急地震速報は取り消されました。`, { delayMs: 250 });
      }
      return;
    }

    const eq = data.earthquake || {};
    const hyp = eq.hypocenter || {};
    const areas = data.areas || [];
    const eventId = String(data.issue?.eventId || '');
    const isAssumed = eq.condition === '仮定震源要素';
    const placeName = hyp.name || hyp.reduceName || '震源推定中';

    // Wolfx側で既に同一EventIDの警報を直近で発報済みかチェック
    const prevState = eventId ? state.eewEventStates.get(eventId) : null;
    const alreadyWarned = !!(prevState && prevState.lastWarn && (Date.now() - prevState.lastAlertedAt < 30000));
    if (eventId) {
      state.eewEventStates.set(eventId, {
        lastAlertedAt: Date.now(),
        lastWarn: true,
        lastMaxScale: Math.max(prevState?.lastMaxScale || -1, 50),
        lastCancel: false
      });
    }

    // 警報対象地域の都道府県抽出と予想最大震度算出
    const prefs = [...new Set(areas.map(a => a.pref).filter(Boolean))];
    let maxExpectedScale = -1;
    areas.forEach(a => {
      if (a.scaleFrom && a.scaleFrom < 99 && a.scaleFrom > maxExpectedScale) {
        maxExpectedScale = a.scaleFrom;
      }
    });
    const expectedCfg = SCALE_CONFIG[maxExpectedScale];
    const scaleText = expectedCfg ? `${expectedCfg.label}以上予想` : '強い揺れに警戒';
    const magText = (!isAssumed && hyp.magnitude && hyp.magnitude > 0) ? `M${hyp.magnitude.toFixed(1)}` : 'M推定中';
    const depthText = (!isAssumed && hyp.depth !== undefined && hyp.depth >= 0) ? `深さ ${hyp.depth}km` : '深さ推定中';
    const areasSummary = prefs.length > 0 ? `警報対象: ${prefs.slice(0, 6).join('・')}` : '強い揺れに警戒してください';

    if (!alreadyWarned) {
      playAlertSound('eew');
    }

    showAlertBanner({
      badge: '🚨 緊急地震速報（警報）',
      place: placeName,
      scale: scaleText,
      mag: magText,
      depth: depthText,
      tsunami: areasSummary,
      time: nowStr,
      isPrompt: false
    });

    if (hyp.latitude > 0 && hyp.longitude > 0) {
      if (state.rippleAnim) {
        triggerRippleAnimation(hyp.latitude, hyp.longitude, '#ef4444');
      }
      if (state.autoZoom && !alreadyWarned) {
        state.map.flyTo([hyp.latitude, hyp.longitude], 7, { duration: 1.2 });
      }
    }

    addLogEntry(`【緊急地震速報（警報）】${placeName}で地震（${scaleText} / ${magText}）${areasSummary}`, true);

    if (!alreadyWarned && state.soundEnabled && state.speechEnabled) {
      const prefsSpeech = prefs.length > 0 ? `${prefs.slice(0, 4).join('、')}では、` : '';
      const eewSpeech = `${testPrefix}緊急地震速報です。${placeName}で地震。${prefsSpeech}強い揺れに警戒してください。`;
      speakText(eewSpeech, { delayMs: 380 });
    }
  } else if (code === 5610) {
    const count = data.count || 0;
    if (count >= 5) {
      addLogEntry(`【揺れ感知】全国のユーザー端末で揺れを感知 (${count}件)`, false);
    }
  }
}

/**
 * 8. 音声アラート (Web Audio API)
 */
function initAudio() {
  const resumeAudio = () => {
    if (!state.audioCtx) {
      state.audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (state.audioCtx.state === 'suspended') {
      state.audioCtx.resume();
    }
    window.removeEventListener('click', resumeAudio);
    window.removeEventListener('keydown', resumeAudio);
  };
  window.addEventListener('click', resumeAudio);
  window.addEventListener('keydown', resumeAudio);
}

function playAlertSound(type = 'quake') {
  if (!state.soundEnabled) return;
  
  if (!state.audioCtx) {
    state.audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  }
  if (state.audioCtx.state === 'suspended') {
    state.audioCtx.resume();
  }

  const ctx = state.audioCtx;
  const now = ctx.currentTime;

  if (type === 'quake') {
    [523.25, 783.99].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.15);

      gain.gain.setValueAtTime(0, now + i * 0.15);
      gain.gain.linearRampToValueAtTime(0.3, now + i * 0.15 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.15 + 0.5);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now + i * 0.15);
      osc.stop(now + i * 0.15 + 0.5);
    });
  } else if (type === 'eew-forecast') {
    // 予報向けの注意喚起トーン (軽快な2音チャイム)
    [659.25, 880].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.12);

      gain.gain.setValueAtTime(0, now + i * 0.12);
      gain.gain.linearRampToValueAtTime(0.28, now + i * 0.12 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.12 + 0.35);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now + i * 0.12);
      osc.stop(now + i * 0.12 + 0.35);
    });
  } else if (type === 'eew') {
    [880, 880, 880].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + i * 0.1);

      gain.gain.setValueAtTime(0.35, now + i * 0.1);
      gain.gain.exponentialRampToValueAtTime(0.01, now + i * 0.1 + 0.08);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now + i * 0.1);
      osc.stop(now + i * 0.1 + 0.08);
    });
  }
}

/**
 * 9. 波紋アニメーション演出 (P波・S波の広がり)
 */
function triggerRippleAnimation(lat, lng, color = '#f43f5e') {
  const rippleHtml = `
    <div class="ripple-circle" style="border-color: ${color}; box-shadow: 0 0 20px ${color};"></div>
  `;
  const icon = L.divIcon({
    html: rippleHtml,
    className: 'ripple-container',
    iconSize: [0, 0]
  });

  const marker = L.marker([lat, lng], { icon: icon }).addTo(state.layers.ripples);

  setTimeout(() => {
    state.layers.ripples.removeLayer(marker);
  }, 12000);
}

/**
 * 10. 速報バナー制御
 */
function showAlertBanner(opts) {
  const banner = document.getElementById('alert-banner');
  const badgeEl = document.getElementById('alert-badge') || banner.querySelector('.alert-badge');
  if (badgeEl) badgeEl.textContent = opts.badge || '🚨 地震速報 受信';

  document.getElementById('alert-place').textContent = `震源地: ${opts.place}`;
  document.getElementById('alert-scale').textContent = `最大${opts.scale}`;
  document.getElementById('alert-mag').textContent = opts.mag;
  document.getElementById('alert-depth').textContent = opts.depth;
  document.getElementById('alert-tsunami').textContent = opts.tsunami;
  document.getElementById('alert-time').textContent = opts.time;

  banner.classList.remove('hidden');

  if (state.alertTimer) clearTimeout(state.alertTimer);
  state.alertTimer = setTimeout(() => {
    banner.classList.add('hidden');
  }, 16000);
}

/**
 * 11. イベントリスナーとUI操作
 */
function initEventListeners() {
  document.getElementById('time-chips').addEventListener('click', (e) => {
    const chip = e.target.closest('.chip');
    if (!chip) return;

    document.querySelectorAll('#time-chips .chip').forEach(c => c.classList.remove('active'));
    chip.classList.add('active');
    state.selectedPeriod = chip.dataset.period;
    applyFiltersAndRender();
  });

  const SCALE_STEPS = [
    { scale: 10, label: '震度1以上' },
    { scale: 20, label: '震度2以上' },
    { scale: 30, label: '震度3以上' },
    { scale: 40, label: '震度4以上' },
    { scale: 45, label: '震度5弱以上' }
  ];
  const scaleSlider = document.getElementById('scale-slider');
  const scaleValBadge = document.getElementById('scale-filter-val');
  scaleSlider.addEventListener('input', (e) => {
    const stepIdx = parseInt(e.target.value, 10);
    const step = SCALE_STEPS[stepIdx] || SCALE_STEPS[0];
    state.minScale = step.scale;
    scaleValBadge.textContent = step.label;
    applyFiltersAndRender();
  });

  document.getElementById('tile-select').addEventListener('change', (e) => {
    const tileKey = e.target.value;
    if (state.layers.currentTile) {
      state.map.removeLayer(state.layers.currentTile);
    }
    state.layers.currentTile = state.layers.baseTiles[tileKey].addTo(state.map);
    state.layers.quakes.bringToFront();
    state.layers.userLocation.bringToFront();
  });

  const sidebar = document.getElementById('sidebar');
  const mobileCollapseBtn = document.getElementById('mobile-panel-collapse-btn');

  const isMobileVerticalLayout = () => {
    return window.matchMedia('(max-width: 768px), (max-width: 900px) and (orientation: portrait)').matches;
  };

  const syncCollapseButtonUI = () => {
    if (!mobileCollapseBtn || !sidebar) return;
    const isCollapsed = sidebar.classList.contains('mobile-collapsed');
    mobileCollapseBtn.textContent = isCollapsed ? '▲' : '▼';
    mobileCollapseBtn.title = isCollapsed ? 'パネルを開く' : 'パネルを折りたたむ';
  };

  const toggleSidebarPanel = () => {
    if (!sidebar) return;
    if (isMobileVerticalLayout()) {
      sidebar.classList.toggle('mobile-collapsed');
      syncCollapseButtonUI();
    } else {
      sidebar.classList.toggle('collapsed');
    }
    setTimeout(() => {
      if (state.map) state.map.invalidateSize();
    }, 320);
  };

  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
      document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));

      btn.classList.add('active');
      const targetId = btn.dataset.tab;
      document.getElementById(targetId).classList.add('active');

      // スマホ縦向きで折りたたまれていた場合、タブタップで自動展開
      if (isMobileVerticalLayout() && sidebar && sidebar.classList.contains('mobile-collapsed')) {
        sidebar.classList.remove('mobile-collapsed');
        syncCollapseButtonUI();
        setTimeout(() => {
          if (state.map) state.map.invalidateSize();
        }, 320);
      }
    });
  });

  const soundBtn = document.getElementById('sound-toggle-btn');
  soundBtn.addEventListener('click', () => {
    state.soundEnabled = !state.soundEnabled;
    soundBtn.querySelector('.btn-icon').textContent = state.soundEnabled ? '🔊' : '🔇';
    soundBtn.querySelector('.btn-label').textContent = state.soundEnabled ? '音声 ON' : '音声 OFF';
    if (!state.soundEnabled) {
      stopSpeech();
    }
    updateSpeechUiState();
  });

  // 音声読み上げ設定
  const speechToggle = document.getElementById('speech-enabled-toggle');
  if (speechToggle) {
    speechToggle.addEventListener('change', (e) => {
      state.speechEnabled = e.target.checked;
      if (!state.speechEnabled) {
        stopSpeech();
      }
      saveSpeechSettings();
      updateSpeechUiState();
    });
  }

  const speechMinSelect = document.getElementById('speech-min-scale');
  if (speechMinSelect) {
    speechMinSelect.addEventListener('change', (e) => {
      state.speechMinScale = e.target.value;
      saveSpeechSettings();
      const label = e.target.options[e.target.selectedIndex]?.text || state.speechMinScale;
      addLogEntry(`読み上げ条件を「${label}」に変更しました`, false);
    });
  }

  const speechTestBtn = document.getElementById('speech-test-btn');
  if (speechTestBtn) {
    speechTestBtn.addEventListener('click', () => {
      playAlertSound('quake');
      speakText('音声読み上げのテストです。茨城県沖で地震、最大震度3、津波の心配はありません。', {
        delayMs: 550,
        force: true
      });
    });
  }

  document.getElementById('locate-btn').addEventListener('click', () => {
    if (state.userLocation) {
      state.map.flyTo(state.userLocation, 9, { duration: 1.2 });
    } else {
      requestUserLocation();
    }
  });

  document.getElementById('refresh-btn').addEventListener('click', () => {
    fetchPastEarthquakes();
  });

  // サイドバートグル（モバイル・タブレット横置き・PC共通）
  const sidebarBtn = document.getElementById('toggle-sidebar-btn');
  if (sidebarBtn) {
    sidebarBtn.addEventListener('click', toggleSidebarPanel);
  }
  if (mobileCollapseBtn) {
    mobileCollapseBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      toggleSidebarPanel();
    });
  }

  // 画面回転・リサイズ時に地図サイズを再計算
  let resizeTimer = null;
  const handleLayoutChange = () => {
    if (resizeTimer) clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      syncCollapseButtonUI();
      if (state.map) state.map.invalidateSize();
    }, 200);
  };
  window.addEventListener('resize', handleLayoutChange);
  window.addEventListener('orientationchange', handleLayoutChange);

  document.getElementById('alert-close-btn').addEventListener('click', () => {
    document.getElementById('alert-banner').classList.add('hidden');
  });

  document.getElementById('auto-zoom-toggle').addEventListener('change', (e) => {
    state.autoZoom = e.target.checked;
  });
  document.getElementById('ripple-anim-toggle').addEventListener('change', (e) => {
    state.rippleAnim = e.target.checked;
  });
  document.getElementById('eew-forecast-toggle')?.addEventListener('change', (e) => {
    state.eewForecastEnabled = e.target.checked;
    saveForecastSetting();
    if (state.eewForecastEnabled) {
      connectWolfxWebSocket();
    } else {
      disconnectWolfxWebSocket();
    }
  });

  document.getElementById('clear-log-btn').addEventListener('click', () => {
    document.getElementById('realtime-logs').innerHTML = `<div class="log-empty">ログをクリアしました。</div>`;
  });

  document.getElementById('sim-quake-btn').addEventListener('click', () => {
    simulateIncomingQuake();
  });

  document.getElementById('sim-eew-forecast-btn')?.addEventListener('click', () => {
    simulateEEWForecast();
  });

  document.getElementById('sim-eew-btn')?.addEventListener('click', () => {
    simulateEEW();
  });
}

/**
 * 12. 動作確認用シミュレーション（模擬地震の発生：2段階速報テスト）
 */
function simulateIncomingQuake() {
  if (state.simTimer) {
    clearTimeout(state.simTimer);
    state.simTimer = null;
  }

  const now = new Date();
  const timeStr = `${now.getFullYear()}/${String(now.getMonth()+1).padStart(2,'0')}/${String(now.getDate()).padStart(2,'0')} ${String(now.getHours()).padStart(2,'0')}:${String(now.getMinutes()).padStart(2,'0')}:${String(now.getSeconds()).padStart(2,'0')}`;
  const simId = 'demo_' + Date.now();

  // ステップ1: 第1報（震度速報：各地で揺れ観測、震源地は計算中）
  const promptData = {
    id: simId,
    code: 551,
    isTest: true,
    time: timeStr,
    issue: {
      type: 'ScalePrompt',
      source: '気象庁 (模擬テスト)'
    },
    earthquake: {
      time: timeStr,
      domesticTsunami: 'None',
      maxScale: 30, // 震度3
      hypocenter: {
        name: '',
        latitude: -200,
        longitude: -200,
        magnitude: -1,
        depth: -1
      }
    },
    points: [
      { pref: '茨城県', addr: '水戸市千波町', scale: 30 },
      { pref: '福島県', addr: '郡山市湖南町', scale: 30 }
    ]
  };

  addLogEntry('⚡ [模擬テスト開始] 地震発生の第1報（震度速報）を受信します...', false);
  handleRealtimeMessage(promptData);

  // ステップ2: 7.5秒後に第2報（詳細報：震源地「茨城県沖」特定、M5.6 深さ20km）
  state.simTimer = setTimeout(() => {
    state.simTimer = null;
    const detailData = {
      id: simId,
      code: 551,
      isTest: true,
      time: timeStr,
      issue: {
        type: 'DetailScale',
        source: '気象庁 (模擬テスト)'
      },
      earthquake: {
        time: timeStr,
        domesticTsunami: 'None',
        maxScale: 30,
        hypocenter: {
          name: '茨城県沖 (模擬テスト)',
          latitude: 36.2,
          longitude: 141.6,
          magnitude: 5.6,
          depth: 20
        }
      },
      points: [
        { pref: '茨城県', addr: '水戸市千波町', scale: 30 },
        { pref: '福島県', addr: '郡山市湖南町', scale: 30 },
        { pref: '栃木県', addr: '宇都宮市明保野町', scale: 20 }
      ]
    };

    addLogEntry('⚡ [模擬テスト続報] 気象庁から震源特定（詳細報）を受信。自動上書きします...', false);
    handleRealtimeMessage(detailData);
  }, 7500);
}

/**
 * 模擬「緊急地震速報（警報）」受信テスト
 */
function simulateEEW() {
  const now = new Date();
  const timeStr = `${now.getFullYear()}/${String(now.getMonth()+1).padStart(2,'0')}/${String(now.getDate()).padStart(2,'0')} ${String(now.getHours()).padStart(2,'0')}:${String(now.getMinutes()).padStart(2,'0')}:${String(now.getSeconds()).padStart(2,'0')}`;

  const mockEew = {
    id: 'demo_eew_' + Date.now(),
    code: 556,
    isTest: true,
    cancelled: false,
    time: timeStr,
    issue: {
      eventId: String(Date.now()),
      serial: '1',
      time: timeStr
    },
    earthquake: {
      originTime: timeStr,
      arrivalTime: timeStr,
      condition: '',
      hypocenter: {
        name: '茨城県沖 (模擬テスト)',
        reduceName: '茨城県沖',
        latitude: 36.2,
        longitude: 141.6,
        magnitude: 6.4,
        depth: 20
      }
    },
    areas: [
      { pref: '茨城', name: '茨城県北部', scaleFrom: 50, scaleTo: 99 },
      { pref: '茨城', name: '茨城県南部', scaleFrom: 50, scaleTo: 99 },
      { pref: '福島', name: '福島県浜通り', scaleFrom: 45, scaleTo: 99 },
      { pref: '栃木', name: '栃木県南部', scaleFrom: 45, scaleTo: 99 },
      { pref: '千葉', name: '千葉県北東部', scaleFrom: 45, scaleTo: 99 }
    ]
  };

  addLogEntry('🚨 [模擬テスト] 緊急地震速報（警報）を受信します...', false);
  handleRealtimeMessage(mockEew);
}

/**
 * 模擬「緊急地震速報（予報・震度3）」受信テスト
 */
function simulateEEWForecast() {
  const now = new Date();
  const timeStr = `${now.getFullYear()}/${String(now.getMonth()+1).padStart(2,'0')}/${String(now.getDate()).padStart(2,'0')} ${String(now.getHours()).padStart(2,'0')}:${String(now.getMinutes()).padStart(2,'0')}:${String(now.getSeconds()).padStart(2,'0')}`;

  const mockForecast = {
    type: 'jma_eew',
    isTest: true,
    Title: '緊急地震速報（予報）',
    EventID: 'demo_fc_' + Date.now(),
    Serial: 1,
    AnnouncedTime: timeStr,
    OriginTime: timeStr,
    Hypocenter: '熊本県天草・芦北地方 (模擬テスト)',
    Latitude: 32.3,
    Longitude: 130.5,
    Magnitude: 3.3,
    Depth: 10,
    MaxIntensity: '3',
    isAssumption: false,
    isWarn: false,
    isFinal: false,
    isCancel: false,
    isTraining: false
  };

  addLogEntry('📡 [模擬テスト] 緊急地震速報（予報・震度3）を受信します...', false);
  handleWolfxEEWMessage(mockForecast);
}

/**
 * ログ追加ヘルパー
 */
function addLogEntry(msg, isUrgent = false) {
  const container = document.getElementById('realtime-logs');
  const empty = container.querySelector('.log-empty');
  if (empty) empty.remove();

  const timeStr = new Date().toLocaleTimeString('ja-JP');
  const entry = document.createElement('div');
  entry.className = `log-entry ${isUrgent ? 'urgent' : ''}`;
  entry.innerHTML = `
    <span class="log-time">${timeStr}</span>
    <span class="log-msg">${msg}</span>
  `;

  container.prepend(entry);
}

/**
 * 13. PWA (Progressive Web Apps) 初期化
 */
function initPWA() {
  const installBtn = document.getElementById('pwa-install-btn');

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js')
      .then((reg) => {
        console.log('ServiceWorker registered:', reg.scope);
      })
      .catch((err) => {
        console.warn('ServiceWorker registration failed:', err);
      });
  }

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    state.deferredInstallPrompt = e;
    if (installBtn) {
      installBtn.classList.remove('hidden');
    }
  });

  if (installBtn) {
    installBtn.addEventListener('click', async () => {
      if (!state.deferredInstallPrompt) return;
      state.deferredInstallPrompt.prompt();
      const { outcome } = await state.deferredInstallPrompt.userChoice;
      if (outcome === 'accepted') {
        addLogEntry('アプリをホーム画面に追加しました。', false);
      }
      state.deferredInstallPrompt = null;
      installBtn.classList.add('hidden');
    });
  }

  window.addEventListener('appinstalled', () => {
    addLogEntry('QuakePlot が端末にインストールされました！', false);
    if (installBtn) installBtn.classList.add('hidden');
  });
}

/**
 * 14. 常時点灯 (Screen Wake Lock API)
 */
function initWakeLock() {
  const btn = document.getElementById('wakelock-btn');
  if (!btn) return;

  if (!('wakeLock' in navigator)) {
    btn.title = 'お使いのブラウザは常時点灯機能に未対応です';
    btn.style.opacity = '0.5';
    return;
  }

  btn.addEventListener('click', async () => {
    if (!state.wakeLockEnabled) {
      try {
        state.wakeLock = await navigator.wakeLock.request('screen');
        state.wakeLockEnabled = true;
        btn.classList.add('active-state');
        btn.querySelector('.btn-label').textContent = '常時点灯中';
        btn.querySelector('.btn-icon').textContent = '🔆';
        addLogEntry('常時点灯モードを有効にしました (画面が自動消灯しません)', false);

        state.wakeLock.addEventListener('release', () => {
          if (!state.wakeLockEnabled) {
            btn.classList.remove('active-state');
            btn.querySelector('.btn-label').textContent = '常時点灯';
            btn.querySelector('.btn-icon').textContent = '💡';
          }
        });
      } catch (err) {
        console.warn('Wake Lock request failed:', err);
        addLogEntry('常時点灯の要求に失敗しました: ' + err.message, false);
      }
    } else {
      state.wakeLockEnabled = false;
      if (state.wakeLock) {
        await state.wakeLock.release();
        state.wakeLock = null;
      }
      btn.classList.remove('active-state');
      btn.querySelector('.btn-label').textContent = '常時点灯';
      btn.querySelector('.btn-icon').textContent = '💡';
      addLogEntry('常時点灯モードを解除しました', false);
    }
  });

  document.addEventListener('visibilitychange', async () => {
    if (state.wakeLockEnabled && document.visibilityState === 'visible') {
      try {
        state.wakeLock = await navigator.wakeLock.request('screen');
      } catch (err) {
        console.warn('Wake Lock re-acquire failed:', err);
      }
    }
  });
}

/**
 * 15. 全画面表示 (Fullscreen API)
 */
function initFullscreen() {
  const btn = document.getElementById('fullscreen-btn');
  if (!btn) return;

  btn.addEventListener('click', () => {
    if (!document.fullscreenElement && !document.webkitFullscreenElement) {
      const docEl = document.documentElement;
      if (docEl.requestFullscreen) {
        docEl.requestFullscreen();
      } else if (docEl.webkitRequestFullscreen) {
        docEl.webkitRequestFullscreen();
      }
    } else {
      if (document.exitFullscreen) {
        document.exitFullscreen();
      } else if (document.webkitExitFullscreen) {
        document.webkitExitFullscreen();
      }
    }
  });

  const onFullscreenChange = () => {
    const isFull = !!(document.fullscreenElement || document.webkitFullscreenElement);
    if (isFull) {
      btn.classList.add('active-state');
      btn.querySelector('.btn-icon').textContent = '✕';
      btn.querySelector('.btn-label').textContent = '全画面解除';
    } else {
      btn.classList.remove('active-state');
      btn.querySelector('.btn-icon').textContent = '⛶';
      btn.querySelector('.btn-label').textContent = '全画面';
    }
    setTimeout(() => {
      if (state.map) state.map.invalidateSize();
    }, 250);
  };

  document.addEventListener('fullscreenchange', onFullscreenChange);
  document.addEventListener('webkitfullscreenchange', onFullscreenChange);
}

/**
 * 16. 音声読み上げ機能 (Web Speech API)
 */
const SPEECH_STORAGE_KEYS = {
  enabled: 'quakeplot_speechEnabled',
  minScale: 'quakeplot_speechMinScale'
};

function loadSpeechSettings() {
  try {
    const savedEnabled = localStorage.getItem(SPEECH_STORAGE_KEYS.enabled);
    if (savedEnabled !== null) {
      state.speechEnabled = savedEnabled === 'true';
    }
    const savedMinScale = localStorage.getItem(SPEECH_STORAGE_KEYS.minScale);
    if (savedMinScale && ['10', '20', '30', '40', '45', 'eew'].includes(savedMinScale)) {
      state.speechMinScale = savedMinScale;
    }
  } catch (err) {
    console.warn('Failed to load speech settings:', err);
  }
}

function saveSpeechSettings() {
  try {
    localStorage.setItem(SPEECH_STORAGE_KEYS.enabled, String(state.speechEnabled));
    localStorage.setItem(SPEECH_STORAGE_KEYS.minScale, state.speechMinScale);
  } catch (err) {
    console.warn('Failed to save speech settings:', err);
  }
}

function selectJapaneseVoice() {
  if (!('speechSynthesis' in window)) return;
  const voices = window.speechSynthesis.getVoices();
  if (!voices || voices.length === 0) return;

  const jaVoices = voices.filter(v => v.lang && v.lang.toLowerCase().startsWith('ja'));
  if (jaVoices.length === 0) return;

  const preferredKeywords = ['Google', 'Nanami', 'Haruka', 'Ayumi', 'Kyoko', 'O-Ren'];
  for (const kw of preferredKeywords) {
    const found = jaVoices.find(v => v.name && v.name.includes(kw));
    if (found) {
      state.jaVoice = found;
      return;
    }
  }
  state.jaVoice = jaVoices.find(v => v.default) || jaVoices[0];
}

function updateSpeechUiState() {
  const toggleEl = document.getElementById('speech-enabled-toggle');
  const selectEl = document.getElementById('speech-min-scale');
  const testBtn = document.getElementById('speech-test-btn');
  const noteEl = document.getElementById('speech-status-note');

  const supported = 'speechSynthesis' in window;
  if (!supported) {
    if (toggleEl) toggleEl.disabled = true;
    if (selectEl) selectEl.disabled = true;
    if (testBtn) testBtn.disabled = true;
    if (noteEl) {
      noteEl.textContent = '※お使いのブラウザは音声読み上げに未対応です';
      noteEl.classList.remove('hidden');
    }
    return;
  }

  if (selectEl) {
    selectEl.disabled = !state.speechEnabled;
  }

  if (noteEl) {
    if (!state.soundEnabled) {
      noteEl.textContent = '※上部の「音声」がOFFのため、チャイム・読み上げとも停止中です';
      noteEl.classList.remove('hidden');
    } else {
      noteEl.classList.add('hidden');
    }
  }
}

function initSpeech() {
  loadSpeechSettings();

  const toggleEl = document.getElementById('speech-enabled-toggle');
  const selectEl = document.getElementById('speech-min-scale');

  if (toggleEl) toggleEl.checked = state.speechEnabled;
  if (selectEl) selectEl.value = state.speechMinScale;

  if ('speechSynthesis' in window) {
    selectJapaneseVoice();
    if (typeof window.speechSynthesis.addEventListener === 'function') {
      window.speechSynthesis.addEventListener('voiceschanged', selectJapaneseVoice);
    } else {
      window.speechSynthesis.onvoiceschanged = selectJapaneseVoice;
    }
  }

  updateSpeechUiState();
}

function normalizeTextForSpeech(text) {
  if (!text) return '';
  let result = text
    .replace(/\s*\(模擬テスト\)/g, '')
    .replace(/M(\d+(?:\.\d+)?)/g, 'マグニチュード$1')
    .replace(/(\d+)km/g, '$1キロ');

  // 長いキーから順に1パスで読み補正
  const keys = Object.keys(SPEECH_PLACE_FIXES).sort((a, b) => b.length - a.length);
  if (keys.length > 0) {
    const pattern = new RegExp(keys.join('|'), 'g');
    result = result.replace(pattern, (matched) => SPEECH_PLACE_FIXES[matched] || matched);
  }
  return result;
}

function stopSpeech() {
  if (state.speechDelayTimer) {
    clearTimeout(state.speechDelayTimer);
    state.speechDelayTimer = null;
  }
  if ('speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
}

function speakText(text, { delayMs = 550, force = false } = {}) {
  if (!('speechSynthesis' in window) || !text) return;
  if (!force && (!state.soundEnabled || !state.speechEnabled)) return;

  stopSpeech();

  const normalized = normalizeTextForSpeech(text);
  const waitMs = Math.max(50, delayMs);

  // Android Chrome 対策：cancel() の直後に speak() すると無音になるため遅延させる
  state.speechDelayTimer = setTimeout(() => {
    state.speechDelayTimer = null;
    if (!force && (!state.soundEnabled || !state.speechEnabled)) return;

    const utterance = new SpeechSynthesisUtterance(normalized);
    utterance.lang = 'ja-JP';
    utterance.rate = 1.05;
    utterance.pitch = 1.0;
    utterance.volume = 1.0;
    if (state.jaVoice) {
      utterance.voice = state.jaVoice;
    }

    try {
      window.speechSynthesis.speak(utterance);
    } catch (err) {
      console.warn('Speech synthesis speak failed:', err);
    }
  }, waitMs);
}

function shouldSpeakForQuake(effectiveScale) {
  if (!state.soundEnabled || !state.speechEnabled) return false;
  if (state.speechMinScale === 'eew') return false;

  const minSc = parseInt(state.speechMinScale, 10) || 10;
  if (!effectiveScale || effectiveScale <= 0) {
    return minSc <= 10;
  }
  return effectiveScale >= minSc;
}

/**
 * 17. 緊急地震速報（予報）受信 (Wolfx Open API WebSocket)
 */
const WOLFX_STORAGE_KEY = 'quakeplot_eewForecastEnabled';

function loadForecastSetting() {
  try {
    const saved = localStorage.getItem(WOLFX_STORAGE_KEY);
    if (saved !== null) {
      state.eewForecastEnabled = saved === 'true';
    }
  } catch (err) {
    console.warn('Failed to load forecast setting:', err);
  }
}

function saveForecastSetting() {
  try {
    localStorage.setItem(WOLFX_STORAGE_KEY, String(state.eewForecastEnabled));
  } catch (err) {
    console.warn('Failed to save forecast setting:', err);
  }
}

function updateWolfxStatus(mode, text) {
  const lineEl = document.getElementById('wolfx-status-line');
  const textEl = document.getElementById('wolfx-status-text');
  if (!lineEl || !textEl) return;

  lineEl.className = `wolfx-status-line ${mode}`;
  textEl.textContent = text;
}

function initWolfxEEW() {
  loadForecastSetting();
  const toggleEl = document.getElementById('eew-forecast-toggle');
  if (toggleEl) {
    toggleEl.checked = state.eewForecastEnabled;
  }

  if (state.eewForecastEnabled) {
    connectWolfxWebSocket();
  } else {
    updateWolfxStatus('disabled', '予報チャンネル (Wolfx): OFF');
  }
}

function disconnectWolfxWebSocket() {
  if (state.wolfxReconnectTimer) {
    clearTimeout(state.wolfxReconnectTimer);
    state.wolfxReconnectTimer = null;
  }
  if (state.wolfxWs) {
    try {
      state.wolfxWs.onclose = null;
      state.wolfxWs.close();
    } catch (e) {
      console.warn('Wolfx WS close error:', e);
    }
    state.wolfxWs = null;
  }
  updateWolfxStatus('disabled', '予報チャンネル (Wolfx): OFF');
}

function scheduleWolfxReconnect() {
  if (!state.eewForecastEnabled) return;
  if (state.wolfxReconnectTimer) clearTimeout(state.wolfxReconnectTimer);
  state.wolfxReconnectTimer = setTimeout(() => {
    connectWolfxWebSocket();
  }, 5000);
}

function connectWolfxWebSocket() {
  if (!state.eewForecastEnabled) return;

  if (state.wolfxWs && (state.wolfxWs.readyState === WebSocket.OPEN || state.wolfxWs.readyState === WebSocket.CONNECTING)) {
    return;
  }

  updateWolfxStatus('connecting', '予報チャンネル (Wolfx): 接続中...');

  try {
    const ws = new WebSocket('wss://ws-api.wolfx.jp/jma_eew');
    state.wolfxWs = ws;

    ws.onopen = () => {
      updateWolfxStatus('connected', '予報チャンネル (Wolfx): 監視中');
      addLogEntry('緊急地震速報（予報）チャンネル (Wolfx) に接続しました。', false);
    };

    ws.onmessage = (event) => {
      try {
        const msg = JSON.parse(event.data);
        if (msg.type === 'heartbeat') {
          if (ws.readyState === WebSocket.OPEN) {
            ws.send('ping');
          }
          return;
        }
        if (msg.type === 'pong') return;

        if (msg.type === 'jma_eew' || msg.EventID) {
          handleWolfxEEWMessage(msg);
        }
      } catch (err) {
        console.warn('Wolfx message parse error:', err);
      }
    };

    ws.onclose = () => {
      state.wolfxWs = null;
      if (state.eewForecastEnabled) {
        updateWolfxStatus('disconnected', '予報チャンネル (Wolfx): 再接続待機');
        scheduleWolfxReconnect();
      } else {
        updateWolfxStatus('disabled', '予報チャンネル (Wolfx): OFF');
      }
    };

    ws.onerror = () => {
      updateWolfxStatus('disconnected', '予報チャンネル (Wolfx): 接続エラー');
    };
  } catch (err) {
    console.warn('Wolfx WS init failed:', err);
    updateWolfxStatus('disconnected', '予報チャンネル (Wolfx): 接続エラー');
    scheduleWolfxReconnect();
  }
}

function shouldSpeakForForecast(expectedScale, isWarn) {
  if (!state.soundEnabled || !state.speechEnabled) return false;
  if (isWarn || state.speechMinScale === 'eew') return true;
  if (!expectedScale || expectedScale <= 0) return true;

  const minSc = parseInt(state.speechMinScale, 10) || 10;
  return expectedScale >= minSc;
}

function handleWolfxEEWMessage(data) {
  if (!state.eewForecastEnabled && !data.isTest) return;

  if (data.isTraining) {
    addLogEntry(`【訓練報】Wolfx 緊急地震速報の訓練データを受信しました (${data.Hypocenter || ''})`, false);
    return;
  }

  // 古いキャッシュ情報の誤発報を防止（発表時刻から5分以上経過しているものはスキップ）
  if (!data.isTest && data.AnnouncedTime) {
    const announcedMs = parseJSTDate(data.AnnouncedTime).getTime();
    if (!Number.isNaN(announcedMs) && (Date.now() - announcedMs > 5 * 60 * 1000)) {
      return;
    }
  }

  const nowStr = new Date().toLocaleTimeString('ja-JP');
  const testPrefix = data.isTest ? '模擬テストです。' : '';
  const eventId = String(data.EventID || '');
  const serial = data.Serial || 1;
  const isCancel = !!data.isCancel;
  const isWarn = !!data.isWarn;
  const isAssumed = !!data.isAssumption;
  const placeName = data.Hypocenter || '震源推定中';
  const maxIntStr = String(data.MaxIntensity || '').trim();
  const expectedScale = INTENSITY_STR_TO_SCALE[maxIntStr] || -1;

  const prev = eventId ? state.eewEventStates.get(eventId) : null;

  if (isCancel) {
    if (prev?.lastCancel) return;
    if (eventId) {
      state.eewEventStates.set(eventId, {
        lastAlertedAt: Date.now(),
        lastWarn: prev?.lastWarn || false,
        lastMaxScale: prev?.lastMaxScale || -1,
        lastCancel: true
      });
    }
    showAlertBanner({
      badge: 'ℹ️ 緊急地震速報 取消',
      place: '先ほどの緊急地震速報は取り消されました',
      scale: '-',
      mag: '-',
      depth: '-',
      tsunami: '基準未満または誤報のためキャンセルされました',
      time: nowStr,
      isPrompt: false
    });
    addLogEntry(`【緊急地震速報（取消）】${testPrefix}先ほどの速報は取り消されました。`, false);
    if (state.soundEnabled && state.speechEnabled) {
      speakText(`${testPrefix}先ほどの緊急地震速報は取り消されました。`, { delayMs: 250 });
    }
    return;
  }

  // P2P地震情報の警報(code 556)や同一EventIDの続報との重複鳴動を防止
  const isNewEvent = !prev;
  const upgradedToWarn = isWarn && !(prev?.lastWarn);
  const scaleIncreased = expectedScale > (prev?.lastMaxScale || -1);
  const shouldTriggerAudio = isNewEvent || upgradedToWarn || scaleIncreased;

  if (eventId) {
    state.eewEventStates.set(eventId, {
      lastAlertedAt: Date.now(),
      lastWarn: isWarn || (prev?.lastWarn || false),
      lastMaxScale: Math.max(prev?.lastMaxScale || -1, expectedScale),
      lastCancel: false
    });
  }

  const rawMag = data.Magnitude ?? data.Magunitude;
  const magNum = typeof rawMag === 'number' ? rawMag : parseFloat(rawMag);
  const magText = (!isAssumed && !Number.isNaN(magNum) && magNum > 0) ? `M${magNum.toFixed(1)}` : 'M推定中';
  const depthNum = typeof data.Depth === 'number' ? data.Depth : parseFloat(data.Depth);
  const depthText = (!isAssumed && !Number.isNaN(depthNum) && depthNum >= 0) ? `深さ ${depthNum}km` : '深さ推定中';
  const scaleText = maxIntStr ? `予想最大震度${maxIntStr}` : '揺れに注意';

  const warnAreas = Array.isArray(data.WarnArea) ? data.WarnArea.map(a => a.Chiiki).filter(Boolean) : [];
  const subNote = isWarn
    ? (warnAreas.length > 0 ? `警報対象: ${warnAreas.slice(0, 6).join('・')}` : '強い揺れに警戒してください')
    : `緊急地震速報（予報${data.isFinal ? '・最終' : ''} 第${serial}報 / Wolfx）`;

  if (shouldTriggerAudio) {
    playAlertSound(isWarn ? 'eew' : 'eew-forecast');
  }

  showAlertBanner({
    badge: isWarn ? '🚨 緊急地震速報（警報）' : `⚡ 緊急地震速報（予報 第${serial}報）`,
    place: placeName,
    scale: scaleText,
    mag: magText,
    depth: depthText,
    tsunami: subNote,
    time: nowStr,
    isPrompt: false
  });

  const lat = parseFloat(data.Latitude);
  const lng = parseFloat(data.Longitude);
  if (lat > 0 && lng > 0) {
    if (state.rippleAnim && shouldTriggerAudio) {
      triggerRippleAnimation(lat, lng, isWarn ? '#ef4444' : '#f59e0b');
    }
    if (state.autoZoom && (isNewEvent || upgradedToWarn)) {
      state.map.flyTo([lat, lng], 7, { duration: 1.2 });
    }
  }

  const logKind = isWarn ? '【緊急地震速報（警報）】' : `【緊急地震速報（予報 第${serial}報）】`;
  addLogEntry(`${logKind}${placeName}（${scaleText} / ${magText} ${depthText}）`, true);

  if (shouldTriggerAudio && shouldSpeakForForecast(expectedScale, isWarn)) {
    const cleanPlace = placeName;
    let forecastSpeech = '';
    if (isWarn) {
      forecastSpeech = `${testPrefix}緊急地震速報です。${cleanPlace}で地震。${maxIntStr ? '予想最大震度' + maxIntStr + '。' : ''}強い揺れに警戒してください。`;
    } else {
      const intSpeech = maxIntStr ? `予想最大震度${maxIntStr}。` : '';
      forecastSpeech = `${testPrefix}緊急地震速報、予報です。${cleanPlace}で地震、${intSpeech}揺れに注意してください。`;
    }
    speakText(forecastSpeech, { delayMs: 420 });
  }
}
