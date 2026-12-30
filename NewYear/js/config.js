/* New Year Game Pack - Global Configuration & Catalog */
'use strict';

window.NYGP = window.NYGP || {};

NYGP.CONFIG = {
  appName: 'お正月ゲーム！！',
  appSubtitle: 'New Year Game Pack',
  version: '0.15.0',
  buildId: '20261230-235222',
  releaseDate: '2026-12-30',
  storageKey: 'nygp_state_v1',
  copyright: 'Copyright (c) 2026 New Year Game Pack Contributors',
  licenseName: 'MIT License',
  manualPath: './manual/index.html',
  omikujiCost: 10,
  dailyBonusCoins: 50,
  initialCoins: 100,
  chargeBonusCoins: 30,
  maxHistory: 30,

  thirdPartyNotice: [
    '外部ライブラリ・外部フレームワークは一切使用していません（100% Vanilla HTML5 / CSS3 / JavaScript）。',
    '外部フォント・外部画像は一切使用していません（標準システムフォント、Unicode絵文字、CSS/SVGグラフィックのみ）。',
    '効果音は Web Audio API シンセ音、BGM は同梱の audio/ フォルダ内音源（Ogg Vorbis 形式、全13曲・yue2_new_year_bgm_90_ogg.csv 管理）を使用しています。',
    'Node.js などのビルドツール依存はありません。'
  ],

  bgmTracks: {
    portal: { file: '00_opening_01_4', title: 'Title Theme（オープニング）', game: 'ポータル画面' },
    result: { file: '00_result_01_1', title: 'Result Fanfare（リザルト）', game: '結果画面用' },
    gameover: { file: '00_gameover_01_1', title: 'Try Again（リトライ）', game: '失敗画面用' },
    omikuji: { file: '01_omikuji_01', title: 'Omikuji Shrine（おみくじ）', game: '#01 おみくじ' },
    mochitsuki: { file: '02_mochitsuki_01', title: 'Mochitsuki Rhythm（高速餅つき）', game: '#02 高速餅つき' },
    fukuwarai: { file: '03_fukuwarai_01', title: 'Fukuwarai Workshop（福笑い）', game: '#03 福笑い' },
    daruma: { file: '04_daruma_01', title: 'Daruma Otoshi（だるま落とし）', game: '#04 だるま落とし' },
    takoage: { file: '05_takoage_01', title: 'Takoage Sky Flight（凧揚げ）', game: '#05 凧揚げ' },
    hanetsuki: { file: '06_hanetsuki_01', title: 'Hanetsuki 1on1 Battle（羽つき）', game: '#06 1on1 羽つき' },
    hyakunin: { file: '07_hyakunin_01', title: 'Hyakunin Isshu Focus（百人一首）', game: '#07 百人一首' },
    sugoroku: { file: '08_sugoroku_01', title: 'Sugoroku Journey（すごろく）', game: '#08 すごろく' },
    komamawashi: { file: '09_koma_01', title: 'Koma Top Arena（コマ回し）', game: '#09 コマ回し' },
    ohajiki: { file: '10_kendama_01', title: 'Ohajiki Glass Arena（おはじき）', game: '#10 おはじき' }
  },

  skins: [
    {
      id: 'gold_hagoita',
      name: '金の羽子板',
      emoji: '🏆',
      description: '「大吉」を引いた幸運の証。今後の羽つきゲームで使用予定！',
      unlockHint: 'おみくじで「大吉」を引く'
    },
    {
      id: 'red_white_daruma',
      name: '紅白だるま',
      emoji: '🎎',
      description: 'おみくじを3回以上引いた常連さんの証。今後のだるま落としで使用予定！',
      unlockHint: 'おみくじを累計3回引く'
    },
    {
      id: 'black_maneki_neko',
      name: '厄除け黒招き猫',
      emoji: '🐈‍⬛',
      description: 'めったに出ない「大凶」を引いた強運の証。厄除け＆大逆転のお守り！',
      unlockHint: 'おみくじで「大凶」を引く'
    },
    {
      id: 'golden_ema',
      name: '黄金の絵馬',
      emoji: '🎴',
      description: 'おみくじを10回以上引いた達成記念スキン。',
      unlockHint: 'おみくじを累計10回引く'
    },
    {
      id: 'gold_kine',
      name: '黄金の杵',
      emoji: '🔨',
      description: '高速餅つきで「餅つき名人（600点以上）」に到達した証！',
      unlockHint: '高速餅つきで600点以上を獲得する'
    },
    {
      id: 'kagami_mochi',
      name: '紅白お鏡餅',
      emoji: '🎍',
      description: '高速餅つきで30コンボ以上を達成した熟練の証！',
      unlockHint: '高速餅つきで30コンボ以上を達成する'
    },
    {
      id: 'okame_mask',
      name: '伝説のおかめ面',
      emoji: '🎭',
      description: '福笑いの目隠しチャレンジで85点以上を獲得した証！',
      unlockHint: '福笑いの目隠しチャレンジで85点以上'
    },
    {
      id: 'golden_fan',
      name: '笑う門の金扇',
      emoji: '🪭',
      description: '福笑いを3回以上完成させた笑いの達人の証！',
      unlockHint: '福笑いを累計3回完成させる'
    },
    {
      id: 'gold_kizuchi',
      name: '黄金の木槌',
      emoji: '🔨',
      description: 'だるま落としで800点以上を達成した精密打撃の証！',
      unlockHint: 'だるま落としで800点以上を獲得する'
    },
    {
      id: 'gold_daruma',
      name: '不屈の金だるま',
      emoji: '✨',
      description: 'だるま落としの「挑戦 8段」をクリアした証！',
      unlockHint: 'だるま落とし「挑戦 8段」をクリアする'
    },
    {
      id: 'fuji_kite',
      name: '富士の鶴凧',
      emoji: '🗻',
      description: '凧揚げで600点以上を達成した空の旅人の証！',
      unlockHint: '凧揚げで600点以上を獲得する'
    },
    {
      id: 'gold_dragon_kite',
      name: '黄金の龍凧',
      emoji: '🐉',
      description: '凧揚げで1000点以上を達成した伝説の凧揚げ師の証！',
      unlockHint: '凧揚げで1000点以上を獲得する'
    },
    {
      id: 'ebony_hagoita',
      name: '漆黒の羽子板',
      emoji: '🖤',
      description: '1on1 羽つきでラリー10回以上を達成した証！',
      unlockHint: '1on1 羽つきで10回以上ラリーを続ける'
    },
    {
      id: 'sumi_brush',
      name: '墨ぬり大将の筆',
      emoji: '🖌️',
      description: '1on1 羽つきでAI（おに強い）に勝利した証！',
      unlockHint: '1on1 羽つきでAI（おに強い）に勝つ'
    },
    {
      id: 'gold_karuta',
      name: '金箔の百人一首札',
      emoji: '📜',
      description: '百人一首（早押し）で500点以上を達成した証！',
      unlockHint: '百人一首（早押し）で500点以上を獲得する'
    },
    {
      id: 'gold_bozu',
      name: '黄金の坊主札',
      emoji: '🙏',
      description: '坊主めくりで優勝した強運の証！',
      unlockHint: '坊主めくりで1位になる'
    },
    {
      id: 'gold_dice',
      name: '象牙の金サイコロ',
      emoji: '🎲',
      description: 'お正月すごろくで優勝した勝負師の証！',
      unlockHint: 'すごろくで1位になる'
    },
    {
      id: 'gold_pawn',
      name: '大開運の金の駒',
      emoji: '♟️',
      description: 'すごろく（大開運 30マス）で優勝した証！',
      unlockHint: 'すごろく「大開運 30マス」で1位になる'
    },
    {
      id: 'gold_koma',
      name: '黄金のベーゴマ',
      emoji: '🌀',
      description: 'コマ回しバトルで勝利した証！（着せ替え対応！）',
      unlockHint: 'コマ回しで1回勝利する'
    },
    {
      id: 'thunder_koma',
      name: '雷神コマ',
      emoji: '⚡',
      description: 'コマ回しでAI（おに強い）を倒した証！',
      unlockHint: 'コマ回しでAI（おに強い）に勝つ'
    },
    {
      id: 'gold_ohajiki',
      name: '黄金のガラス玉',
      emoji: '✨',
      description: 'おはじき取りで勝利 or パズル5面クリアした証！（着せ替え対応！）',
      unlockHint: 'おはじき取りで勝利 or パズル5問クリア'
    },
    {
      id: 'kiriko_ohajiki',
      name: '江戸切子おはじき',
      emoji: '💎',
      description: 'AI鬼に勝利 or 狙い撃ち/間通しを20問クリアした証！（着せ替え対応！）',
      unlockHint: 'AI鬼に勝利 or 各モード20問クリア'
    }
  ],

  games: [
    {
      id: 'omikuji',
      order: 1,
      title: 'おみくじ',
      emoji: '🎋',
      genre: '運試し・おまけ',
      players: '1人',
      difficulty: 1,
      status: 'ready',
      accent: '#b91c1c',
      description: 'お正月コインや毎日無料枠で運勢チェック！大吉で限定スキン解放。'
    },
    {
      id: 'mochitsuki',
      order: 2,
      title: '高速餅つき',
      emoji: '🍡',
      genre: 'リズム・連打',
      players: '1人',
      difficulty: 2,
      status: 'ready',
      accent: '#d97706',
      description: '「ペッタン！」「はい！」に合わせて左右を交互タップ！'
    },
    {
      id: 'fukuwarai',
      order: 3,
      title: '福笑い',
      emoji: '😊',
      genre: 'パズル・お絵描き',
      players: '1人 / みんな',
      difficulty: 2,
      status: 'ready',
      accent: '#db2777',
      description: '顔のパーツをドラッグ＆ドロップで並べて、目指せ高得点！'
    },
    {
      id: 'daruma',
      order: 4,
      title: 'だるま落とし',
      emoji: '🪵',
      genre: 'タイミング',
      players: '1人',
      difficulty: 3,
      status: 'ready',
      accent: '#dc2626',
      description: 'タイミングよく木槌を振り、崩さずに下の段だけを吹き飛ばそう！'
    },
    {
      id: 'takoage',
      order: 5,
      title: '凧揚げ',
      emoji: '🪁',
      genre: 'エンドレスラン',
      players: '1人',
      difficulty: 3,
      status: 'ready',
      accent: '#0284c7',
      description: 'タップで高度を調整し、電線やカラスを避けてお年玉を集めよう！'
    },
    {
      id: 'hanetsuki',
      order: 6,
      title: '1on1 羽つき',
      emoji: '🏸',
      genre: '対戦アクション',
      players: '1〜2人',
      difficulty: 3,
      status: 'ready',
      accent: '#7c3aed',
      description: '羽を落とすと顔に墨！AI戦や画面分割2Pバトルで白熱ラリー。'
    },
    {
      id: 'hyakunin',
      order: 7,
      title: '百人一首',
      emoji: '🃏',
      genre: '反射神経・クイズ',
      players: '1〜4人',
      difficulty: 3,
      status: 'ready',
      accent: '#15803d',
      description: '百人一首（早押し・音声読み上げ）＆坊主めくりの2大モード！'
    },
    {
      id: 'sugoroku',
      order: 8,
      title: 'すごろく',
      emoji: '🎲',
      genre: 'ボード・ターン制',
      players: '1〜4人',
      difficulty: 4,
      status: 'ready',
      accent: '#b45309',
      description: '3Dサイコロを振ってイベント満載のお正月マップを駆け抜けろ！'
    },
    {
      id: 'komamawashi',
      order: 9,
      title: 'コマ回し',
      emoji: '🌀',
      genre: '物理バトル',
      players: '1〜2人',
      difficulty: 4,
      status: 'ready',
      accent: '#0f766e',
      description: '勢いよく紐を引いてぶつけ合い！火花＆場外弾き飛ばしバトル。'
    },
    {
      id: 'ohajiki',
      order: 10,
      title: 'おはじき',
      emoji: '💠',
      genre: '線引き・精密ショット',
      players: '1〜2人',
      difficulty: 3,
      status: 'ready',
      accent: '#0284c7',
      description: '取り・狙い100・間通し100・積み・倒し・サッカー・カーリングの全7種！'
    }
  ]
};
