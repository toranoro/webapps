(function (global) {
  'use strict';

  var NS = (global.SaikiDonjara = global.SaikiDonjara || {});

  var REGIONS = [
    {
      id: 'saiki',
      name: '佐伯',
      reading: 'さいき',
      color: '#d94848',
      dark: '#a52a2a',
      bg: '#fff5f5',
      motif: '佐伯城',
      desc: '城山の緑と重厚な石垣の上にそびえる、歴史のシンボル「佐伯城」を描いた佐伯地域の牌です。'
    },
    {
      id: 'kamiura',
      name: '上浦',
      reading: 'かみうら',
      color: '#2b6cb0',
      dark: '#1a4971',
      bg: '#f0f7ff',
      motif: '夫婦岩（豊後二見ヶ浦）',
      desc: '大しめ縄で結ばれた夫婦岩と朝日が美しい景勝地・豊後二見ヶ浦の牌です。'
    },
    {
      id: 'yayoi',
      name: '弥生',
      reading: 'やよい',
      color: '#e67700',
      dark: '#b35400',
      bg: '#fff8ec',
      motif: 'コスモス畑と菜の花畑',
      desc: '春は一面の菜の花、秋は色鮮やかなコスモスが咲き誇る花の里・弥生の牌です。'
    },
    {
      id: 'honjo',
      name: '本匠',
      reading: 'ほんじょう',
      color: '#40916c',
      dark: '#235a41',
      bg: '#f2fbf6',
      motif: '大水車とホタル',
      desc: '日本一級の「大水車」と清流・番匠川に舞うホタルが象徴的な本匠の牌です。'
    },
    {
      id: 'naokawa',
      name: '直川',
      reading: 'なおかわ',
      color: '#8d5524',
      dark: '#5d3614',
      bg: '#fbf5ee',
      motif: 'カブトムシ',
      desc: '「かぶとむしふれあい館」で知られる、豊かな森とカブトムシの里・直川の牌です。'
    },
    {
      id: 'ume',
      name: '宇目',
      reading: 'うめ',
      color: '#1b4332',
      dark: '#0f291e',
      bg: '#f1f7f4',
      motif: '唄げんか大橋',
      desc: '山あいの北川ダム湖に堂々と架かる「唄げんか大橋」を描いた宇目の牌です。'
    },
    {
      id: 'tsurumi',
      name: '鶴見',
      reading: 'つるみ',
      color: '#1d3557',
      dark: '#102036',
      bg: '#f1f5fb',
      motif: '鶴御崎灯台',
      desc: '九州最東端・紺碧の海に白く映える「鶴御崎灯台」をデザインした鶴見の牌です。'
    },
    {
      id: 'yonouzu',
      name: '米水津',
      reading: 'よのうづ',
      color: '#0096c7',
      dark: '#00648a',
      bg: '#effaff',
      motif: '空の公園',
      desc: '青い海と空を一望する絶景展望台「空の公園」と心地よい風の米水津の牌です。'
    },
    {
      id: 'kamae',
      name: '蒲江',
      reading: 'かまえ',
      color: '#e05d88',
      dark: '#ab365e',
      bg: '#fff2f7',
      motif: 'ヒオウギ貝',
      desc: '紫・橙・黄など色とりどりの扇形が美しい名産「ヒオウギ貝」の蒲江の牌です。'
    }
  ];

  var WILD_TILES = [
    {
      id: 'wild_bungo',
      name: '豊後水道',
      tileLabel: '豊後水道★',
      reading: 'ぶんごすいどう',
      shortLabel: '万能',
      color: '#d4a017',
      dark: '#8f6500',
      bg: '#fffbeb',
      motif: '豊後水道（オールマイティ）',
      desc: '黒潮とリアス海岸が広がる雄大な海峡「豊後水道」。どの地域の牌の代わりにも使えます。',
      isWild: true
    },
    {
      id: 'wild_sobo',
      name: '祖母傾大崩ユネスコエコパーク',
      tileLabel: '祖母傾大崩★',
      reading: 'そぼかたむきおおくえ ゆねすこえこぱーく',
      shortLabel: '万能',
      color: '#d4a017',
      dark: '#8f6500',
      bg: '#fffbeb',
      motif: '祖母傾大崩ユネスコエコパーク（オールマイティ）',
      desc: 'ユネスコエコパーク登録の険しい連峰と原生林。どの地域の牌の代わりにも使えます。',
      isWild: true
    },
    {
      id: 'wild_banjo',
      name: '番匠川',
      tileLabel: '番匠川★',
      reading: 'ばんじょうがわ',
      shortLabel: '万能',
      color: '#d4a017',
      dark: '#8f6500',
      bg: '#fffbeb',
      motif: '番匠川（オールマイティ）',
      desc: '佐伯の9地域を潤す清流「番匠川」と9地域ドット。どの地域の牌の代わりにも使えます。',
      isWild: true
    }
  ];

  var WILD_TILE = WILD_TILES[2];
  var WILD_IDS = WILD_TILES.map(function (w) { return w.id; });
  var ALL_TILES = REGIONS.concat(WILD_TILES);
  var REGION_IDS = REGIONS.map(function (r) { return r.id; });
  var TILE_MAP = {};
  var SORT_ORDER = {};
  ALL_TILES.forEach(function (t, idx) {
    TILE_MAP[t.id] = t;
    SORT_ORDER[t.id] = idx;
  });

  function isWildTile(id) {
    if (id === 'wild') return true;
    var info = TILE_MAP[id];
    return !!(info && info.isWild);
  }

  function getTileInfo(id) {
    return TILE_MAP[id] || WILD_TILE;
  }

  function getCustomImagePath(id) {
    var map = global.SAIKI_CUSTOM_TILES;
    if (!map || typeof map !== 'object') return null;
    var path = map[id];
    return typeof path === 'string' && path.trim().length > 0 ? path.trim() : null;
  }

  function buildIllustration(id) {
    switch (id) {
      case 'saiki':
        return (
          // 朝焼けの朱色円背景（テーマ色と調和させ、灯台・橋と一目で区別）
          '<circle cx="40" cy="54" r="24" fill="#f7b2a8" opacity="0.55"/>' +
          '<circle cx="40" cy="52" r="17" fill="#ffd8d1" opacity="0.65"/>' +
          // 城山シルエット
          '<path d="M9 90 L9 74 Q23 61 40 64 Q57 61 71 74 L71 90 Z" fill="#8fb398"/>' +
          '<path d="M9 90 L9 79 Q26 70 40 73 Q56 70 71 79 L71 90 Z" fill="#5e8a6c"/>' +
          // 石垣（台形ベース＋目地線）
          '<polygon points="18,90 23,71 57,71 62,90" fill="#8d8b84" stroke="#4a4842" stroke-width="1.6" stroke-linejoin="round"/>' +
          '<path d="M21 77 L59 77 M20 83 L60 83" stroke="#5f5d57" stroke-width="1.1"/>' +
          '<path d="M31 71 L30 77 M43 71 L43 77 M51 71 L52 77 M26 77 L25 83 M37 77 L37 83 M48 77 L49 83 M32 83 L31 90 M45 83 L46 90" stroke="#5f5d57" stroke-width="1"/>' +
          // 1層目（壁＋屋根）
          '<rect x="24" y="61" width="32" height="10" fill="#fffdf8" stroke="#3b2626" stroke-width="1.4"/>' +
          '<rect x="29" y="64" width="4" height="4" rx="0.5" fill="#7a2626"/>' +
          '<rect x="38" y="64" width="4" height="4" rx="0.5" fill="#7a2626"/>' +
          '<rect x="47" y="64" width="4" height="4" rx="0.5" fill="#7a2626"/>' +
          '<path d="M16 62 Q28 59 31 55 L49 55 Q52 59 64 62 Q52 63 40 62.5 Q28 63 16 62 Z" fill="#3a2f3d" stroke="#1f1722" stroke-width="1.3" stroke-linejoin="round"/>' +
          // 2層目（壁＋千鳥破風＋屋根）
          '<rect x="29" y="48" width="22" height="9" fill="#fffdf8" stroke="#3b2626" stroke-width="1.4"/>' +
          '<polygon points="34,57 40,51 46,57" fill="#d94848" stroke="#7f1d1d" stroke-width="0.9"/>' +
          '<rect x="32" y="51" width="2.5" height="3.5" fill="#7a2626"/>' +
          '<rect x="45.5" y="51" width="2.5" height="3.5" fill="#7a2626"/>' +
          '<path d="M22 49 Q31 46 34 43 L46 43 Q49 46 58 49 Q49 50 40 49.5 Q31 50 22 49 Z" fill="#3a2f3d" stroke="#1f1722" stroke-width="1.3" stroke-linejoin="round"/>' +
          // 3層目（最上階・高欄・大屋根）
          '<rect x="33" y="39" width="14" height="6" fill="#fffdf8" stroke="#3b2626" stroke-width="1.4"/>' +
          '<line x1="31.5" y1="43.5" x2="48.5" y2="43.5" stroke="#d94848" stroke-width="1.4"/>' +
          '<rect x="36" y="40.3" width="8" height="2.4" fill="#7a2626"/>' +
          '<path d="M27 39.5 Q34 36.5 36.5 33.5 L43.5 33.5 Q46 36.5 53 39.5 Q46 40.5 40 40 Q34 40.5 27 39.5 Z" fill="#3a2f3d" stroke="#1f1722" stroke-width="1.3" stroke-linejoin="round"/>' +
          // 棟飾り・金のしゃちほこ
          '<line x1="35.5" y1="33.5" x2="44.5" y2="33.5" stroke="#d4a017" stroke-width="1.8" stroke-linecap="round"/>' +
          '<path d="M35.5 33.5 L34.2 30.2 L36.4 31.6 Z" fill="#f5b700"/>' +
          '<path d="M44.5 33.5 L45.8 30.2 L43.6 31.6 Z" fill="#f5b700"/>' +
          // 桜ひとひらのアクセント（左・右）
          '<circle cx="16" cy="46" r="2.2" fill="#f783ac" opacity="0.8"/>' +
          '<circle cx="64" cy="43" r="2.4" fill="#f783ac" opacity="0.8"/>' +
          '<circle cx="60" cy="34" r="1.7" fill="#faa2c1" opacity="0.85"/>'
        );

      case 'kamiura':
        return (
          // 空と朝日
          '<circle cx="40" cy="52" r="14" fill="#ff9f43" opacity="0.95"/>' +
          '<circle cx="40" cy="52" r="10" fill="#ffd166"/>' +
          // 海
          '<rect x="9" y="64" width="62" height="26" rx="4" fill="#2b6cb0"/>' +
          '<path d="M12 72 Q26 68 40 72 Q54 76 68 72" fill="none" stroke="#90cdf4" stroke-width="2" stroke-linecap="round"/>' +
          '<path d="M15 81 Q30 77 45 81 Q58 84 66 80" fill="none" stroke="#bee3f8" stroke-width="1.8" stroke-linecap="round"/>' +
          // 夫婦岩（左：大岩、右：小岩）
          '<path d="M14 70 L18 46 L25 36 L33 44 L36 70 Z" fill="#4a5568" stroke="#1a202c" stroke-width="1.5"/>' +
          '<path d="M46 70 L49 52 L57 44 L64 53 L67 70 Z" fill="#4a5568" stroke="#1a202c" stroke-width="1.5"/>' +
          // しめ縄と紙垂
          '<path d="M27 42 Q40 53 54 49" fill="none" stroke="#d69e2e" stroke-width="3.2" stroke-linecap="round"/>' +
          '<path d="M35 47 L33 53 L37 53 Z" fill="#ffffff"/>' +
          '<path d="M46 49 L44 55 L48 55 Z" fill="#ffffff"/>' +
          // 鳥居マーク（小）
          '<rect x="22" y="31" width="10" height="2.4" fill="#c53030"/>' +
          '<rect x="24" y="33" width="1.8" height="6" fill="#c53030"/>' +
          '<rect x="28.2" y="33" width="1.8" height="6" fill="#c53030"/>'
        );

      case 'yayoi':
        return (
          // 菜の花の丘（黄色）
          '<path d="M9 66 Q30 56 50 66 Q62 70 71 63 L71 90 L9 90 Z" fill="#70b354"/>' +
          '<path d="M9 76 Q36 66 71 78 L71 90 L9 90 Z" fill="#ffd43b"/>' +
          '<circle cx="19" cy="80" r="3" fill="#fab005"/>' +
          '<circle cx="29" cy="77" r="2.8" fill="#ffe066"/>' +
          '<circle cx="40" cy="82" r="3.2" fill="#fab005"/>' +
          '<circle cx="51" cy="78" r="2.8" fill="#ffe066"/>' +
          '<circle cx="62" cy="82" r="3" fill="#fab005"/>' +
          // コスモスの茎
          '<path d="M29 70 Q27 58 26 46" fill="none" stroke="#2f855a" stroke-width="2.2"/>' +
          '<path d="M51 70 Q53 60 54 50" fill="none" stroke="#2f855a" stroke-width="2.2"/>' +
          // 大コスモス（左・ピンク）
          '<g transform="translate(26,45)">' +
            '<ellipse cx="0" cy="-9" rx="3.4" ry="7.5" fill="#f783ac"/>' +
            '<ellipse cx="0" cy="9" rx="3.4" ry="7.5" fill="#f783ac"/>' +
            '<ellipse cx="-9" cy="0" rx="7.5" ry="3.4" fill="#f06595"/>' +
            '<ellipse cx="9" cy="0" rx="7.5" ry="3.4" fill="#f06595"/>' +
            '<ellipse cx="-6.5" cy="-6.5" rx="3.4" ry="7" transform="rotate(-45 -6.5 -6.5)" fill="#faa2c1"/>' +
            '<ellipse cx="6.5" cy="6.5" rx="3.4" ry="7" transform="rotate(-45 6.5 6.5)" fill="#faa2c1"/>' +
            '<ellipse cx="6.5" cy="-6.5" rx="3.4" ry="7" transform="rotate(45 6.5 -6.5)" fill="#f06595"/>' +
            '<ellipse cx="-6.5" cy="6.5" rx="3.4" ry="7" transform="rotate(45 -6.5 6.5)" fill="#f06595"/>' +
            '<circle cx="0" cy="0" r="4.2" fill="#fcc419"/>' +
          '</g>' +
          // 小コスモス（右・橙ピンク）
          '<g transform="translate(54,48) scale(0.76)">' +
            '<ellipse cx="0" cy="-9" rx="3.6" ry="7.5" fill="#e64980"/>' +
            '<ellipse cx="0" cy="9" rx="3.6" ry="7.5" fill="#e64980"/>' +
            '<ellipse cx="-9" cy="0" rx="7.5" ry="3.6" fill="#ff8787"/>' +
            '<ellipse cx="9" cy="0" rx="7.5" ry="3.6" fill="#ff8787"/>' +
            '<ellipse cx="-6.5" cy="-6.5" rx="3.4" ry="7" transform="rotate(-45 -6.5 -6.5)" fill="#f783ac"/>' +
            '<ellipse cx="6.5" cy="6.5" rx="3.4" ry="7" transform="rotate(-45 6.5 6.5)" fill="#f783ac"/>' +
            '<ellipse cx="6.5" cy="-6.5" rx="3.4" ry="7" transform="rotate(45 6.5 -6.5)" fill="#f783ac"/>' +
            '<ellipse cx="-6.5" cy="6.5" rx="3.4" ry="7" transform="rotate(45 -6.5 6.5)" fill="#f783ac"/>' +
            '<circle cx="0" cy="0" r="4.2" fill="#ffd43b"/>' +
          '</g>'
        );

      case 'honjo':
        return (
          // 清流と草
          '<rect x="9" y="72" width="62" height="18" rx="4" fill="#38a3c7"/>' +
          '<path d="M12 79 Q28 75 44 79 Q58 83 68 79" fill="none" stroke="#c3f0ff" stroke-width="2" stroke-linecap="round"/>' +
          // 大水車本体
          '<g transform="translate(38,56)">' +
            '<circle cx="0" cy="0" r="22" fill="none" stroke="#7c4a1d" stroke-width="4.5"/>' +
            '<circle cx="0" cy="0" r="17" fill="none" stroke="#b0753a" stroke-width="2"/>' +
            '<line x1="-23" y1="0" x2="23" y2="0" stroke="#7c4a1d" stroke-width="2.6"/>' +
            '<line x1="0" y1="-23" x2="0" y2="23" stroke="#7c4a1d" stroke-width="2.6"/>' +
            '<line x1="-16" y1="-16" x2="16" y2="16" stroke="#8d5524" stroke-width="2.3"/>' +
            '<line x1="16" y1="-16" x2="-16" y2="16" stroke="#8d5524" stroke-width="2.3"/>' +
            '<circle cx="0" cy="0" r="4.8" fill="#5c3614"/>' +
          '</g>' +
          // 支柱
          '<path d="M16 74 L38 56 L60 74" fill="none" stroke="#4a2c10" stroke-width="3" stroke-linecap="round" opacity="0.55"/>' +
          // 水しぶき
          '<circle cx="24" cy="74" r="2.2" fill="#e6f9ff"/>' +
          '<circle cx="52" cy="75" r="2.5" fill="#e6f9ff"/>' +
          // ホタルの光
          '<circle cx="62" cy="36" r="6" fill="#ffe066" opacity="0.35"/>' +
          '<circle cx="62" cy="36" r="2.6" fill="#fff3bf"/>' +
          '<circle cx="17" cy="40" r="5" fill="#ffe066" opacity="0.35"/>' +
          '<circle cx="17" cy="40" r="2.2" fill="#fff3bf"/>' +
          '<circle cx="64" cy="54" r="4" fill="#d8f5a2" opacity="0.45"/>' +
          '<circle cx="64" cy="54" r="1.8" fill="#fff9db"/>'
        );

      case 'naokawa':
        return (
          // 木の幹シルエット背景
          '<path d="M12 90 Q18 60 15 30 L28 30 Q26 60 32 90 Z" fill="#e7d6c5"/>' +
          // 葉っぱ
          '<ellipse cx="62" cy="39" rx="9" ry="5" transform="rotate(-25 62 39)" fill="#52b788" opacity="0.75"/>' +
          '<ellipse cx="18" cy="44" rx="8" ry="4.5" transform="rotate(20 18 44)" fill="#40916c" opacity="0.7"/>' +
          // カブトムシの脚
          '<path d="M30 57 L19 52 L16 58" fill="none" stroke="#3b200b" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>' +
          '<path d="M50 57 L61 52 L64 58" fill="none" stroke="#3b200b" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>' +
          '<path d="M29 66 L17 67 L15 73" fill="none" stroke="#3b200b" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>' +
          '<path d="M51 66 L63 67 L65 73" fill="none" stroke="#3b200b" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>' +
          '<path d="M31 75 L21 82 L19 88" fill="none" stroke="#3b200b" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>' +
          '<path d="M49 75 L59 82 L61 88" fill="none" stroke="#3b200b" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>' +
          // 腹部・翅
          '<ellipse cx="40" cy="70" rx="14" ry="16" fill="#6b3a16" stroke="#2d1706" stroke-width="2"/>' +
          '<line x1="40" y1="56" x2="40" y2="85" stroke="#2d1706" stroke-width="1.6"/>' +
          // 光沢
          '<ellipse cx="34" cy="65" rx="3.2" ry="6.5" fill="#9c5a2b" opacity="0.6"/>' +
          // 胸部
          '<ellipse cx="40" cy="54" rx="11.5" ry="6.5" fill="#4f290d" stroke="#2d1706" stroke-width="1.8"/>' +
          // 立派なツノ
          '<path d="M40 50 L40 31 Q34 30 33 35 M40 31 Q46 30 47 35" fill="none" stroke="#3b1d07" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>' +
          '<path d="M38 44 Q40 42 42 44" fill="none" stroke="#b0753a" stroke-width="1.4" stroke-linecap="round"/>'
        );

      case 'ume':
        return (
          // 山々
          '<path d="M9 66 L26 42 L44 62 L58 44 L71 66 Z" fill="#2d6a4f" opacity="0.72"/>' +
          '<path d="M9 66 L20 52 L35 66 Z" fill="#1b4332" opacity="0.8"/>' +
          // ダム湖
          '<rect x="9" y="66" width="62" height="24" rx="4" fill="#1e6091"/>' +
          '<path d="M12 75 Q30 72 48 75 Q60 77 68 74" fill="none" stroke="#90e0ef" stroke-width="1.8" opacity="0.8"/>' +
          // 橋のアーチ・桁
          '<path d="M9 61 Q40 55 71 61" fill="none" stroke="#ffffff" stroke-width="3.8"/>' +
          '<path d="M9 62 Q40 56 71 62" fill="none" stroke="#1b4332" stroke-width="1.2"/>' +
          // 主塔（斜張橋風シルエット）
          '<rect x="37.5" y="29" width="5" height="36" rx="1" fill="#ffffff" stroke="#1b4332" stroke-width="1.2"/>' +
          '<path d="M34 34 L46 34" stroke="#1b4332" stroke-width="1.5"/>' +
          // ケーブル
          '<line x1="40" y1="31" x2="14" y2="60" stroke="#e9ecef" stroke-width="1.3"/>' +
          '<line x1="40" y1="36" x2="22" y2="59" stroke="#e9ecef" stroke-width="1.3"/>' +
          '<line x1="40" y1="42" x2="30" y2="58" stroke="#e9ecef" stroke-width="1.2"/>' +
          '<line x1="40" y1="31" x2="66" y2="60" stroke="#e9ecef" stroke-width="1.3"/>' +
          '<line x1="40" y1="36" x2="58" y2="59" stroke="#e9ecef" stroke-width="1.3"/>' +
          '<line x1="40" y1="42" x2="50" y2="58" stroke="#e9ecef" stroke-width="1.2"/>' +
          // 湖面の反射
          '<rect x="38.5" y="68" width="3" height="17" fill="#ffffff" opacity="0.35"/>'
        );

      case 'tsurumi':
        return (
          // 紺碧の海と空
          '<rect x="9" y="28" width="62" height="42" rx="3" fill="#2c5282" opacity="0.22"/>' +
          '<rect x="9" y="68" width="62" height="22" rx="4" fill="#1d3557"/>' +
          '<path d="M12 76 Q26 72 40 76 Q54 80 68 76" fill="none" stroke="#a8dadc" stroke-width="1.8" stroke-linecap="round"/>' +
          // 岬の崖
          '<path d="M9 71 Q26 57 44 63 Q56 67 60 72 L9 72 Z" fill="#2f5d50"/>' +
          // 灯台の光線
          '<polygon points="40,39 10,30 10,44" fill="#ffe066" opacity="0.45"/>' +
          '<polygon points="40,39 70,30 70,44" fill="#ffe066" opacity="0.45"/>' +
          // 白い灯台本体
          '<polygon points="34,63 46,63 43.5,41 36.5,41" fill="#ffffff" stroke="#1d3557" stroke-width="1.8"/>' +
          '<rect x="34.5" y="40" width="11" height="3.5" fill="#1d3557"/>' +
          '<rect x="36.5" y="34" width="7" height="6" fill="#ffd43b" stroke="#1d3557" stroke-width="1.4"/>' +
          '<path d="M34.5 34 Q40 27 45.5 34 Z" fill="#d94848" stroke="#1d3557" stroke-width="1.4"/>' +
          // 灯台の窓
          '<rect x="38.5" y="48" width="3" height="5" rx="1" fill="#1d3557"/>' +
          '<rect x="38.5" y="56" width="3" height="4" rx="1" fill="#1d3557"/>'
        );

      case 'yonouzu':
        return (
          // 青空と雲
          '<rect x="9" y="28" width="62" height="32" rx="3" fill="#caf0f8"/>' +
          '<path d="M16 40 Q20 33 27 36 Q33 31 38 38 Q42 38 41 42 L16 42 Z" fill="#ffffff"/>' +
          '<path d="M48 36 Q52 31 58 34 Q63 32 66 37 L48 37 Z" fill="#ffffff"/>' +
          // 水平線と海
          '<rect x="9" y="56" width="62" height="34" rx="4" fill="#0096c7"/>' +
          '<path d="M9 56 L71 56" stroke="#e0f7ff" stroke-width="2"/>' +
          '<path d="M13 65 Q28 61 44 65 Q58 68 68 64" fill="none" stroke="#90e0ef" stroke-width="2" stroke-linecap="round"/>' +
          // 島のシルエット
          '<path d="M44 56 Q52 49 62 56 Z" fill="#0077b6"/>' +
          // 風のライン
          '<path d="M14 48 Q26 44 37 48" fill="none" stroke="#0096c7" stroke-width="2" stroke-linecap="round" opacity="0.7"/>' +
          '<path d="M42 45 Q54 41 64 45" fill="none" stroke="#0077b6" stroke-width="1.8" stroke-linecap="round" opacity="0.6"/>' +
          // 展望台デッキ（空の公園）
          '<path d="M9 72 Q25 65 44 74 L44 90 L9 90 Z" fill="#2a9d8f"/>' +
          '<line x1="12" y1="67" x2="40" y2="73" stroke="#ffffff" stroke-width="2.6" stroke-linecap="round"/>' +
          '<line x1="16" y1="68" x2="16" y2="76" stroke="#ffffff" stroke-width="2"/>' +
          '<line x1="28" y1="70" x2="28" y2="78" stroke="#ffffff" stroke-width="2"/>' +
          '<line x1="39" y1="72.5" x2="39" y2="80" stroke="#ffffff" stroke-width="2"/>'
        );

      case 'kamae':
        return (
          // 背景のさざ波
          '<path d="M12 83 Q28 77 44 83 Q58 88 68 82" fill="none" stroke="#f3c6d8" stroke-width="2.5" stroke-linecap="round"/>' +
          // 左の小さな黄貝
          '<g transform="translate(22,68) rotate(-22)">' +
            '<path d="M0 10 L-13 -4 Q0 -16 13 -4 Z" fill="#fcc419" stroke="#996300" stroke-width="1.5"/>' +
            '<line x1="0" y1="9" x2="-6" y2="-6" stroke="#e67700" stroke-width="1.2"/>' +
            '<line x1="0" y1="9" x2="0" y2="-8" stroke="#e67700" stroke-width="1.2"/>' +
            '<line x1="0" y1="9" x2="6" y2="-6" stroke="#e67700" stroke-width="1.2"/>' +
          '</g>' +
          // 右の小さな紫貝
          '<g transform="translate(58,68) rotate(22)">' +
            '<path d="M0 10 L-13 -4 Q0 -16 13 -4 Z" fill="#9775fa" stroke="#4c1d95" stroke-width="1.5"/>' +
            '<line x1="0" y1="9" x2="-6" y2="-6" stroke="#5f3dc4" stroke-width="1.2"/>' +
            '<line x1="0" y1="9" x2="0" y2="-8" stroke="#5f3dc4" stroke-width="1.2"/>' +
            '<line x1="0" y1="9" x2="6" y2="-6" stroke="#5f3dc4" stroke-width="1.2"/>' +
          '</g>' +
          // 中央の大きなヒオウギ貝（桃〜橙）
          '<g transform="translate(40,56)">' +
            '<path d="M-8 20 L8 20 L10 14 L-10 14 Z" fill="#c2255c"/>' +
            '<path d="M0 18 L-24 -2 Q-16 -22 0 -22 Q16 -22 24 -2 Z" fill="#f06595" stroke="#8a1c47" stroke-width="1.8" stroke-linejoin="round"/>' +
            '<path d="M0 18 L-15 -14" stroke="#ffd8e8" stroke-width="1.8"/>' +
            '<path d="M0 18 L-8 -20" stroke="#ffe3a3" stroke-width="1.8"/>' +
            '<path d="M0 18 L0 -21" stroke="#ffd8e8" stroke-width="1.8"/>' +
            '<path d="M0 18 L8 -20" stroke="#ffe3a3" stroke-width="1.8"/>' +
            '<path d="M0 18 L15 -14" stroke="#ffd8e8" stroke-width="1.8"/>' +
            '<path d="M-16 0 Q0 -8 16 0" fill="none" stroke="#ffdeeb" stroke-width="1.4" opacity="0.85"/>' +
          '</g>'
        );

      case 'wild_bungo':
        return (
          '<defs>' +
            '<linearGradient id="sd-wb-sky" x1="0" y1="0" x2="0" y2="1">' +
              '<stop offset="0%" stop-color="#ffe8a3"/>' +
              '<stop offset="100%" stop-color="#90e0ef"/>' +
            '</linearGradient>' +
            '<linearGradient id="sd-wb-sea" x1="0" y1="0" x2="0" y2="1">' +
              '<stop offset="0%" stop-color="#0096c7"/>' +
              '<stop offset="100%" stop-color="#023e8a"/>' +
            '</linearGradient>' +
          '</defs>' +
          // 海峡の空と朝日
          '<rect x="9" y="28" width="62" height="30" rx="3" fill="url(#sd-wb-sky)"/>' +
          '<circle cx="40" cy="52" r="10" fill="#ffd166" opacity="0.9"/>' +
          // 雄大な豊後水道
          '<rect x="9" y="54" width="62" height="36" rx="4" fill="url(#sd-wb-sea)"/>' +
          // リアス海岸の両岬
          '<path d="M9 56 L22 49 L30 58 L9 61 Z" fill="#1b4332"/>' +
          '<path d="M71 56 L58 49 L50 58 L71 61 Z" fill="#2d6a4f"/>' +
          // 波頭と黒潮ライン
          '<path d="M12 66 Q26 61 40 66 Q54 71 68 65" fill="none" stroke="#caf0f8" stroke-width="2.4" stroke-linecap="round"/>' +
          '<path d="M14 75 Q28 70 42 75 Q56 80 67 74" fill="none" stroke="#90e0ef" stroke-width="2.2" stroke-linecap="round"/>' +
          '<path d="M18 84 Q34 79 48 84 Q58 87 65 83" fill="none" stroke="#48cae4" stroke-width="1.8" stroke-linecap="round"/>' +
          // 金の星シンボル
          '<polygon points="40,29 43.2,37 51.8,37.6 45.2,43.2 47.2,51.6 40,47 32.8,51.6 34.8,43.2 28.2,37.6 36.8,37" fill="#ffd43b" stroke="#7c5200" stroke-width="1.5" stroke-linejoin="round"/>'
        );

      case 'wild_sobo':
        return (
          '<defs>' +
            '<linearGradient id="sd-ws-sky" x1="0" y1="0" x2="0" y2="1">' +
              '<stop offset="0%" stop-color="#dbeafe"/>' +
              '<stop offset="100%" stop-color="#fef3c7"/>' +
            '</linearGradient>' +
            '<linearGradient id="sd-ws-mtn" x1="0" y1="0" x2="0" y2="1">' +
              '<stop offset="0%" stop-color="#2d6a4f"/>' +
              '<stop offset="100%" stop-color="#1b4332"/>' +
            '</linearGradient>' +
          '</defs>' +
          // 空
          '<rect x="9" y="28" width="62" height="62" rx="4" fill="url(#sd-ws-sky)"/>' +
          // 遠峰（祖母・傾）
          '<path d="M9 76 L24 47 L38 66 L55 44 L71 72 L71 90 L9 90 Z" fill="#52796f" opacity="0.85"/>' +
          // 花崗岩の岩壁アクセント（大崩山）
          '<path d="M55 44 L61 60 L53 64 L50 54 Z" fill="#d8cfc2" opacity="0.8"/>' +
          '<path d="M24 47 L28 58 L21 62 Z" fill="#e6ddd0" opacity="0.7"/>' +
          // 雲海
          '<ellipse cx="26" cy="70" rx="18" ry="5" fill="#ffffff" opacity="0.8"/>' +
          '<ellipse cx="55" cy="72" rx="17" ry="4.5" fill="#ffffff" opacity="0.78"/>' +
          // 手前の連峰と原生林
          '<path d="M9 90 L9 74 L22 65 L39 77 L56 66 L71 76 L71 90 Z" fill="url(#sd-ws-mtn)"/>' +
          // 飛ぶ鳥シルエット
          '<path d="M16 40 Q19 37 22 40 Q25 37 28 40" fill="none" stroke="#1b4332" stroke-width="1.5" stroke-linecap="round"/>' +
          // 金の星シンボル
          '<polygon points="40,29 43.2,37 51.8,37.6 45.2,43.2 47.2,51.6 40,47 32.8,51.6 34.8,43.2 28.2,37.6 36.8,37" fill="#ffd43b" stroke="#7c5200" stroke-width="1.5" stroke-linejoin="round"/>'
        );

      case 'wild_banjo':
      case 'wild':
      default:
        return (
          '<defs>' +
            '<linearGradient id="sd-wr-gold" x1="0" y1="0" x2="1" y2="1">' +
              '<stop offset="0%" stop-color="#ffe066"/>' +
              '<stop offset="50%" stop-color="#e0a81b"/>' +
              '<stop offset="100%" stop-color="#b87e0e"/>' +
            '</linearGradient>' +
            '<linearGradient id="sd-wr-riv" x1="0" y1="0" x2="1" y2="1">' +
              '<stop offset="0%" stop-color="#4fc3f7"/>' +
              '<stop offset="100%" stop-color="#0277bd"/>' +
            '</linearGradient>' +
          '</defs>' +
          // 川岸の緑
          '<path d="M9 63 Q28 54 46 62 Q60 66 71 58 L71 90 L9 90 Z" fill="#95d5b2" opacity="0.65"/>' +
          // 番匠川の流れ
          '<path d="M9 69 Q24 58 40 67 Q56 76 71 63 L71 89 Q71 91 68 91 L12 91 Q9 91 9 89 Z" fill="url(#sd-wr-riv)"/>' +
          '<path d="M9 76 Q26 66 42 75 Q56 82 71 71" fill="none" stroke="#e1f5fe" stroke-width="2.4" stroke-linecap="round"/>' +
          // 星シンボル
          '<polygon points="40,29 44.5,41 57.5,42 47.2,50 50.8,63 40,55.5 29.2,63 32.8,50 22.5,42 35.5,41" fill="url(#sd-wr-gold)" stroke="#7c5200" stroke-width="1.6" stroke-linejoin="round"/>' +
          // 9地域ドット
          '<circle cx="16" cy="84" r="2.2" fill="#d94848"/>' +
          '<circle cx="22" cy="84" r="2.2" fill="#2b6cb0"/>' +
          '<circle cx="28" cy="84" r="2.2" fill="#e67700"/>' +
          '<circle cx="34" cy="84" r="2.2" fill="#40916c"/>' +
          '<circle cx="40" cy="84" r="2.2" fill="#8d5524"/>' +
          '<circle cx="46" cy="84" r="2.2" fill="#1b4332"/>' +
          '<circle cx="52" cy="84" r="2.2" fill="#1d3557"/>' +
          '<circle cx="58" cy="84" r="2.2" fill="#0096c7"/>' +
          '<circle cx="64" cy="84" r="2.2" fill="#e05d88"/>'
        );
    }
  }

  function getTileSvg(id) {
    var info = getTileInfo(id);
    var label = info.tileLabel || (info.isWild ? info.name + '★' : info.name);
    var fontSize = label.length >= 6 ? '10.2' : label.length === 5 ? '11.5' : label.length >= 3 ? '12.8' : '15.2';
    var frameColor = info.color;
    var headerBg = info.color;
    var textColor = info.isWild ? '#3a2400' : '#ffffff';

    return (
      '<svg class="tile-svg" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 104" aria-hidden="true">' +
        '<rect x="1.5" y="1.5" width="77" height="101" rx="9" fill="' + info.bg + '" stroke="' + frameColor + '" stroke-width="3.2"/>' +
        '<rect x="5" y="5" width="70" height="20" rx="5" fill="' + headerBg + '"/>' +
        '<text x="40" y="19.6" text-anchor="middle" font-family="sans-serif" font-size="' + fontSize + '" font-weight="800" fill="' + textColor + '">' + label + '</text>' +
        buildIllustration(info.id) +
        (info.isWild
          ? '<rect x="5" y="92" width="70" height="7" rx="3" fill="#d4a017" opacity="0.28"/>' +
            '<text x="40" y="97.8" text-anchor="middle" font-family="sans-serif" font-size="6.4" font-weight="800" fill="#7c5200">オールマイティ</text>'
          : '<rect x="5" y="94" width="70" height="5" rx="2.5" fill="' + frameColor + '" opacity="0.18"/>'
        ) +
      '</svg>'
    );
  }

  function getTileBackSvg() {
    return (
      '<svg class="tile-svg tile-back-svg" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 104" aria-hidden="true">' +
        '<rect x="1.5" y="1.5" width="77" height="101" rx="9" fill="#186049" stroke="#e2c060" stroke-width="3"/>' +
        '<rect x="8" y="8" width="64" height="88" rx="6" fill="#0f4736" stroke="#c9a959" stroke-width="1.5" opacity="0.9"/>' +
        '<circle cx="40" cy="52" r="18" fill="none" stroke="#e2c060" stroke-width="2" opacity="0.75"/>' +
        '<text x="40" y="58" text-anchor="middle" font-family="sans-serif" font-size="18" font-weight="800" fill="#f3d982">佐</text>' +
      '</svg>'
    );
  }

  function createTileNode(tileId, options) {
    var opts = options || {};
    var info = getTileInfo(tileId);
    var el = document.createElement(opts.asButton ? 'button' : 'div');
    if (opts.asButton) el.type = 'button';

    el.className = 'tile' +
      (opts.size ? ' tile-' + opts.size : '') +
      (opts.selected ? ' is-selected' : '') +
      (opts.drawn ? ' is-drawn' : '') +
      (opts.back ? ' is-back' : '') +
      (info.isWild && !opts.back ? ' is-wild' : '');

    if (opts.back) {
      el.setAttribute('aria-label', '伏せ牌');
      el.innerHTML = getTileBackSvg();
      return el;
    }

    el.dataset.tileId = info.id;
    el.setAttribute('aria-label', info.name + (info.isWild ? '（オールマイティ）' : ''));

    var customPath = getCustomImagePath(info.id);
    if (customPath) {
      var img = document.createElement('img');
      img.className = 'tile-img';
      img.src = customPath;
      img.alt = info.name;
      img.draggable = false;
      img.addEventListener('error', function () {
        el.innerHTML = getTileSvg(info.id);
      }, { once: true });
      el.appendChild(img);
    } else {
      el.innerHTML = getTileSvg(info.id);
    }

    if (opts.badge) {
      var b = document.createElement('span');
      b.className = 'tile-badge';
      b.textContent = opts.badge;
      el.appendChild(b);
    }

    return el;
  }

  function buildDeck(wildCount) {
    var wc = Number(wildCount);
    if (!Number.isFinite(wc) || wc < 1) wc = 3;
    if (wc > 3) wc = 3;

    var deck = [];
    for (var i = 0; i < REGION_IDS.length; i++) {
      for (var c = 0; c < 9; c++) {
        deck.push(REGION_IDS[i]);
      }
    }

    var wildPool = WILD_IDS.slice();
    for (var k = wildPool.length - 1; k > 0; k--) {
      var wr = Math.floor(Math.random() * (k + 1));
      var wt = wildPool[k];
      wildPool[k] = wildPool[wr];
      wildPool[wr] = wt;
    }
    for (var w = 0; w < wc; w++) {
      deck.push(wildPool[w]);
    }

    // Fisher-Yates shuffle
    for (var j = deck.length - 1; j > 0; j--) {
      var r = Math.floor(Math.random() * (j + 1));
      var tmp = deck[j];
      deck[j] = deck[r];
      deck[r] = tmp;
    }
    return deck;
  }

  function sortHand(tileIds) {
    return tileIds.slice().sort(function (a, b) {
      return (SORT_ORDER[a] ?? 99) - (SORT_ORDER[b] ?? 99);
    });
  }

  NS.Tiles = {
    REGIONS: REGIONS,
    WILD_TILE: WILD_TILE,
    WILD_TILES: WILD_TILES,
    WILD_IDS: WILD_IDS,
    ALL_TILES: ALL_TILES,
    REGION_IDS: REGION_IDS,
    isWildTile: isWildTile,
    getTileInfo: getTileInfo,
    getTileSvg: getTileSvg,
    getTileBackSvg: getTileBackSvg,
    createTileNode: createTileNode,
    buildDeck: buildDeck,
    sortHand: sortHand
  };
})(window);
