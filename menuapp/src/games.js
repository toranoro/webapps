/**
 * とらのろ・クラシックゲームセンター — 収録アプリ一覧（一元管理）
 *
 * 新しいアプリを追加するときは、APPS 配列に 1 エントリ追記するだけで自動的にメニューへ反映されます。
 * - folder: c:\git\webapps\ 配下のフォルダ名（デフォルトURLは "<baseUrl><folder>/index.html"）
 * - url: 個別にフルURLや別パスを指定したい場合のみ記入（省略可）
 * - icon: 実アプリアイコンの相対パス（"<baseUrl><icon>" で読込、読込失敗時は svgIcon に自動フォールバック）
 * - manualPath: オンラインマニュアルの相対パス（"<baseUrl><manualPath>"、存在しない場合は null）
 * - floor: "table" | "solitaire" | "puzzle" | "action" | "tool"
 * - isGame: true（ゲーム） / false（ツール・開発環境）
 */

export const FLOORS = [
  { id: "all",       label: "すべて",             shortLabel: "すべて",   emoji: "🕹️", desc: "全タイトル一覧" },
  { id: "favorites", label: "お気に入り",         shortLabel: "お気に入り", emoji: "★",  desc: "ピン留めしたタイトル" },
  { id: "table",     label: "テーブル＆ボード",   shortLabel: "テーブル", emoji: "🎲", desc: "麻雀・将棋・囲碁・チェス・ご当地ドンジャラ" },
  { id: "solitaire", label: "ソリティア＆牌パズル", shortLabel: "ソリティア", emoji: "🃏", desc: "トランプ・ドミノ・上海・四川省" },
  { id: "puzzle",    label: "頭脳＆落ち物パズル", shortLabel: "パズル",   emoji: "🧩", desc: "100レベル倉庫番・渋滞脱出・落ち物・マージ" },
  { id: "action",    label: "3D＆アクション",     shortLabel: "3D・ACT",  emoji: "🏎️", desc: "格闘・カート・クリスマス3D" },
  { id: "tool",      label: "ツール＆開発",       shortLabel: "ツール",   emoji: "🛠️", desc: "BASIC環境・地震情報モニター" },
];

export const DEFAULT_BASE_URL = "../";

export const APPS = [
  // ===== フロアA：テーブル＆ボード =====
  {
    id: "saikidonjara",
    folder: "saikidonjara",
    title: "さいきいいじゃん",
    subtitle: "佐伯9地域ご当地ドンジャラ",
    floor: "table",
    isGame: true,
    accent: "#10b981",
    badge: "9地域対応",
    desc: "大分県佐伯市の旧9地域（佐伯・上浦・弥生・本匠・直川・宇目・鶴見・米水津・蒲江）を牌にしたご当地ゲーム。3-3-3に加え4-3-2 / 3-2-2-2 / 九地域制覇対応。",
    keywords: ["佐伯", "ドンジャラ", "テーブル", "牌", "ご当地", "大分", "ローカル", "saiki"],
    icon: "saikidonjara/icons/icon-192.png",
    svgIcon: "tile",
    manualPath: "saikidonjara/manual/index.html",
  },
  {
    id: "chessdojo",
    folder: "chessdojo",
    title: "ChessDojo",
    subtitle: "初心者フレンドリー チェス",
    floor: "table",
    isGame: true,
    accent: "#60a5fa",
    badge: "3段階CPU",
    desc: "合法手ハイライト・無制限Undo・簡易コーチ・3段階CPU対戦を備えた、楽しく遊びながら学べるチェス道場。",
    keywords: ["チェス", "chess", "ボード", "初心者", "CPU", "AI", "頭脳"],
    icon: "chessdojo/icons/icon-192.png",
    svgIcon: "chess",
    manualPath: "chessdojo/manual/index.html",
  },
  {
    id: "mahjong",
    folder: "mahjong",
    title: "雅 3D麻雀",
    subtitle: "初心者アシスト付",
    floor: "table",
    isGame: true,
    accent: "#34d399",
    badge: "3D・4人/2人",
    desc: "美しい3Dグラフィックスと赤枠ナビ・オートリーチで気持ちよく楽しめる本格4人/2人打ち麻雀。",
    keywords: ["麻雀", "マージャン", "mahjong", "3D", "テーブル", "初心者", "アシスト"],
    icon: "mahjong/assets/icon-192.png",
    svgIcon: "mahjong",
    manualPath: "mahjong/manual/index.html",
  },
  {
    id: "shogi",
    folder: "shogi",
    title: "中村将棋倶楽部",
    subtitle: "本格ブラウザ将棋",
    floor: "table",
    isGame: true,
    accent: "#f59e0b",
    badge: "本格対局",
    desc: "温かみのある木盤と駒で、ブラウザから手軽に本格対局が楽しめる将棋Webアプリ。",
    keywords: ["将棋", "shogi", "ボード", "対局", "和風", "テーブル"],
    icon: "shogi/assets/icon-192.png",
    svgIcon: "shogi",
    manualPath: "shogi/manual/index.html",
  },
  {
    id: "igo",
    folder: "igo",
    title: "九路盤・囲碁道場",
    subtitle: "サクッと遊べる囲碁",
    floor: "table",
    isGame: true,
    accent: "#cbd5e1",
    badge: "9路盤",
    desc: "初心者から上級者まで、短い空き時間でも奥深い読み合いを楽しめる九路盤Web囲碁アプリ。",
    keywords: ["囲碁", "igo", "go", "九路盤", "ボード", "対局", "道場"],
    icon: "igo/icons/icon-192.png",
    svgIcon: "go",
    manualPath: "igo/manual/index.html",
  },
  {
    id: "bgdojo",
    folder: "bgdojo",
    title: "バックギャモン道場",
    subtitle: "AI対戦・2人対戦",
    floor: "table",
    isGame: true,
    accent: "#fb923c",
    badge: "AI / 2人",
    desc: "サイコロと戦略が織りなすクラシックボードゲーム。AI対戦・2人対戦に対応した本格バックギャモン。",
    keywords: ["バックギャモン", "backgammon", "bgdojo", "ダイス", "サイコロ", "ボード", "AI"],
    icon: "bgdojo/icons/icon-192.png",
    svgIcon: "dice",
    manualPath: "bgdojo/manual/index.html",
  },

  // ===== フロアB：ソリティア＆牌パズル =====
  {
    id: "paipuzzle",
    folder: "paipuzzle",
    title: "上海・四川省",
    subtitle: "統合麻雀牌パズル",
    floor: "solitaire",
    isGame: true,
    accent: "#22c55e",
    badge: "2モード収録",
    desc: "立体積層の「上海」と二角取りの「四川省」を1本に統合。Undo・ヒント・シャッフル・効果音付き。",
    keywords: ["上海", "四川省", "麻雀牌", "パズル", "二角取り", "ソリティア", "paipuzzle"],
    icon: "paipuzzle/icons/icon-192.png",
    svgIcon: "mahjong",
    manualPath: "paipuzzle/manual/index.html",
  },
  {
    id: "trumpsolitaire",
    folder: "trumpsolitaire",
    title: "8種総合トランプソリティア",
    subtitle: "定番から通好みまで",
    floor: "solitaire",
    isGame: true,
    accent: "#f43f5e",
    badge: "全8種収録",
    desc: "クロンダイク／スパイダー／ゴルフ／ピラミッド／カルキュー／カドリール／タワーズ／キャンフィールドの8種を収録。",
    keywords: ["トランプ", "ソリティア", "クロンダイク", "スパイダー", "ピラミッド", "ゴルフ", "カード", "8種"],
    icon: "trumpsolitaire/assets/icon-192.png",
    svgIcon: "cards",
    manualPath: "trumpsolitaire/manual/index.html",
  },
  {
    id: "dominosolitaire",
    folder: "dominosolitaire",
    title: "Domino Solitaire",
    subtitle: "総合ドミノ・ソリティア",
    floor: "solitaire",
    isGame: true,
    accent: "#14b8a6",
    badge: "全6種収録",
    desc: "ダブルシックス（28枚）のドミノ牌で遊ぶペアーズ12／グッド・ネイバーズ／ピラミッド／ブロック／ファイブス／コンボ・チェーン。",
    keywords: ["ドミノ", "domino", "ソリティア", "パズル", "28枚", "6種"],
    icon: "dominosolitaire/icons/icon-192.png",
    svgIcon: "domino",
    manualPath: "dominosolitaire/manual/index.html",
  },

  // ===== フロアC：頭脳＆落ち物パズル =====
  {
    id: "pushpush",
    folder: "pushpush",
    title: "さいきプッシュ！",
    subtitle: "佐伯名産品 出荷パズル",
    floor: "puzzle",
    isGame: true,
    accent: "#06b6d4",
    badge: "100レベル",
    desc: "佐伯市の名産品（ブリ・ごまだし・佐伯寿司など）を出荷マットへ押し込む、王道倉庫番風ロジックパズル100ステージ！",
    keywords: ["倉庫番", "佐伯", "プッシュ", "100", "パズル", "ロジック", "出荷", "pushpush"],
    icon: "pushpush/assets/icons/icon-192.png",
    svgIcon: "box",
    manualPath: "pushpush/manual/index.html",
  },
  {
    id: "trafficjam",
    folder: "trafficjam",
    title: "Traffic Jam",
    subtitle: "渋滞脱出マッチパズル",
    floor: "puzzle",
    isGame: true,
    accent: "#fb7185",
    badge: "100レベル",
    desc: "色とりどりの車を渋滞した駐車場から脱出させ、同じ色の乗客グループを乗せていく爽快パズル100ステージ！",
    keywords: ["渋滞", "脱出", "車", "100", "パズル", "traffic", "マッチ", "スライド"],
    icon: "trafficjam/icons/icon-192.png",
    svgIcon: "car",
    manualPath: "trafficjam/manual/index.html",
  },
  {
    id: "beautyblockf",
    folder: "beautyblockf",
    title: "BeautyBlock",
    subtitle: "Crystal Tetris",
    floor: "puzzle",
    isGame: true,
    accent: "#818cf8",
    badge: "落ち物",
    desc: "輝くクリスタルブロックと心地よい演出で爽快にラインを消せる、美しいテトリス系パズル。",
    keywords: ["テトリス", "tetris", "落ち物", "クリスタル", "ブロック", "beautyblock"],
    icon: "beautyblockf/icon-192.png",
    svgIcon: "blocks",
    manualPath: "beautyblockf/manual/index.html",
  },
  {
    id: "beauty3block",
    folder: "beauty3block",
    title: "Beauty 3-Block",
    subtitle: "Jewel Columns",
    floor: "puzzle",
    isGame: true,
    accent: "#c084fc",
    badge: "落ち物",
    desc: "宝石のような美しいパネルを縦横斜めに揃えて大連鎖を狙う、爽快コラムス系パズル。",
    keywords: ["コラムス", "columns", "落ち物", "宝石", "3-block", "連鎖", "パズル"],
    icon: "beauty3block/icons/icon-192.png",
    svgIcon: "gem",
    manualPath: "beauty3block/manual/index.html",
  },
  {
    id: "kuttuke",
    folder: "kuttuke",
    title: "くっつけ！ぷにスクイーズ",
    subtitle: "ふんわかマージパズル",
    floor: "puzzle",
    isGame: true,
    accent: "#f472b6",
    badge: "マージ系",
    desc: "ふんわか柔らかいスクイーズを落としてくっつけ、大きく進化させていく癒やし系物理パズル。",
    keywords: ["スクイーズ", "マージ", "ぷに", "パズル", "物理", "かわいい", "スイカ"],
    icon: "kuttuke/assets/icons/icon-192.png",
    svgIcon: "bubble",
    manualPath: "kuttuke/manual/index.html",
  },

  // ===== フロアD：3D＆アクション =====
  {
    id: "3dfight",
    folder: "3dfight",
    title: "ANIMAL BUDOKAI '96",
    subtitle: "動物ローポリ3D格闘ゲーム",
    floor: "action",
    isGame: true,
    accent: "#ef4444",
    badge: "3D格闘",
    desc: "個性豊かな動物ファイターたちがローポリ3Dで激突！専用BGM・トーナメント・キャラ別エンディング付きの本格格闘。",
    keywords: ["格闘", "3D", "動物", "アクション", "ファイト", "budokai", "対戦"],
    icon: null,
    svgIcon: "fight",
    manualPath: "3dfight/manual/index.html",
  },
  {
    id: "kartgame",
    folder: "kartgame",
    title: "3D KART GRAND PRIX",
    subtitle: "高速3Dカートレース",
    floor: "action",
    isGame: true,
    accent: "#38bdf8",
    badge: "3Dレース",
    desc: "スピード感あふれる3Dカートレースでグランプリ制覇を目指せ！コースごとの専用BGMと爽快ドリフトが魅力。",
    keywords: ["レース", "カート", "3D", "アクション", "グランプリ", "kart", "車"],
    icon: null,
    svgIcon: "kart",
    manualPath: "kartgame/manual/index.html",
  },
  {
    id: "xmass",
    folder: "xmass",
    title: "あかはなのサンタびん",
    subtitle: "3Dクリスマス配達ゲーム",
    floor: "action",
    isGame: true,
    accent: "#eab308",
    badge: "3D・季節",
    desc: "雪降る中世ヨーロッパの街並みをサンタとトナカイのソリで飛び、窓からのぞく子どもたちにプレゼントを届けよう。",
    keywords: ["クリスマス", "サンタ", "3D", "アクション", "ソリ", "プレゼント", "xmas"],
    icon: "xmass/icons/icon-192.png",
    svgIcon: "star",
    manualPath: "xmass/manual/index.html",
  },

  // ===== フロアE：ツール＆開発（ゲーム以外） =====
  {
    id: "basic",
    folder: "basic",
    title: "どこでもBASIC 2.2.3",
    subtitle: "BASIC & グラフィックス環境",
    floor: "tool",
    isGame: false,
    accent: "#22d3ee",
    badge: "開発ツール",
    desc: "どこでも使える高速フルスクリーンBASIC＆グラフィックス環境。サンプル収録でレトロプログラミングがすぐ楽しめる。",
    keywords: ["BASIC", "ベーシック", "プログラミング", "ツール", "開発", "グラフィック"],
    icon: "basic/icons/icon-192.png",
    svgIcon: "terminal",
    manualPath: "basic/manual/index.html",
  },
  {
    id: "quakeplot",
    folder: "quakeplot",
    title: "QuakePlot",
    subtitle: "地震情報リアルタイムモニター",
    floor: "tool",
    isGame: false,
    accent: "#f97316",
    badge: "モニター",
    desc: "地震情報をリアルタイムにプロットして可視化できる常時監視ダッシュボード。",
    keywords: ["地震", "quake", "モニター", "ツール", "プロット", "防災"],
    icon: "quakeplot/icons/icon-192.png",
    svgIcon: "pulse",
    manualPath: null,
  },
];

/**
 * アプリの起動URLを解決する（カスタムURL > baseUrl + folder/index.html）
 */
export function resolveAppUrl(app, settings) {
  const override = settings?.urlOverrides?.[app.id];
  if (override && override.trim()) {
    return override.trim();
  }
  if (app.url && app.url.trim()) {
    return app.url.trim();
  }
  const base = normalizeBaseUrl(settings?.baseUrl ?? DEFAULT_BASE_URL);
  return `${base}${app.folder}/index.html`;
}

/**
 * アイコンURLを解決する
 */
export function resolveIconUrl(app, settings) {
  if (!app.icon) return null;
  const base = normalizeBaseUrl(settings?.baseUrl ?? DEFAULT_BASE_URL);
  return `${base}${app.icon}`;
}

/**
 * マニュアルURLを解決する
 */
export function resolveManualUrl(app, settings) {
  if (!app.manualPath) return null;
  const base = normalizeBaseUrl(settings?.baseUrl ?? DEFAULT_BASE_URL);
  return `${base}${app.manualPath}`;
}

export function normalizeBaseUrl(raw) {
  let base = String(raw || DEFAULT_BASE_URL).trim();
  if (!base) base = DEFAULT_BASE_URL;
  if (!base.endsWith("/")) base += "/";
  return base;
}
