(function (global) {
  'use strict';

  var NS = (global.SaikiDonjara = global.SaikiDonjara || {});

  var REGIONS = [
    {
      id: 'saiki', name: '佐伯', reading: 'さいき', category: 'region', catLabel: '地域',
      color: '#d94848', dark: '#a52a2a', bg: '#fff5f5', motif: '佐伯城',
      desc: '城山の緑と重厚な石垣の上にそびえる、歴史のシンボル「佐伯城」を描いた佐伯地域の牌です。'
    },
    {
      id: 'kamiura', name: '上浦', reading: 'かみうら', category: 'region', catLabel: '地域',
      color: '#2b6cb0', dark: '#1a4971', bg: '#f0f7ff', motif: '夫婦岩（豊後二見ヶ浦）',
      desc: '大しめ縄で結ばれた夫婦岩と朝日が美しい景勝地・豊後二見ヶ浦の牌です。'
    },
    {
      id: 'yayoi', name: '弥生', reading: 'やよい', category: 'region', catLabel: '地域',
      color: '#e67700', dark: '#b35400', bg: '#fff8ec', motif: 'コスモス畑と菜の花畑',
      desc: '春は一面の菜の花、秋は色鮮やかなコスモスが咲き誇る花の里・弥生の牌です。'
    },
    {
      id: 'honjo', name: '本匠', reading: 'ほんじょう', category: 'region', catLabel: '地域',
      color: '#40916c', dark: '#235a41', bg: '#f2fbf6', motif: '大水車とホタル',
      desc: '日本一級の「大水車」と清流・番匠川に舞うホタルが象徴的な本匠の牌です。'
    },
    {
      id: 'naokawa', name: '直川', reading: 'なおかわ', category: 'region', catLabel: '地域',
      color: '#8d5524', dark: '#5d3614', bg: '#fbf5ee', motif: 'カブトムシ',
      desc: '「かぶとむしふれあい館」で知られる、豊かな森とカブトムシの里・直川の牌です。'
    },
    {
      id: 'ume', name: '宇目', reading: 'うめ', category: 'region', catLabel: '地域',
      color: '#1b4332', dark: '#0f291e', bg: '#f1f7f4', motif: '唄げんか大橋',
      desc: '山あいの北川ダム湖に堂々と架かる「唄げんか大橋」を描いた宇目の牌です。'
    },
    {
      id: 'tsurumi', name: '鶴見', reading: 'つるみ', category: 'region', catLabel: '地域',
      color: '#1d3557', dark: '#102036', bg: '#f1f5fb', motif: '鶴御崎灯台',
      desc: '九州最東端・紺碧の海に白く映える「鶴御崎灯台」をデザインした鶴見の牌です。'
    },
    {
      id: 'yonouzu', name: '米水津', reading: 'よのうづ', category: 'region', catLabel: '地域',
      color: '#0096c7', dark: '#00648a', bg: '#effaff', motif: '空の公園',
      desc: '青い海と空を一望する絶景展望台「空の公園」と心地よい風の米水津の牌です。'
    },
    {
      id: 'kamae', name: '蒲江', reading: 'かまえ', category: 'region', catLabel: '地域',
      color: '#e05d88', dark: '#ab365e', bg: '#fff2f7', motif: 'ヒオウギ貝',
      desc: '紫・橙・黄など色とりどりの扇形が美しい名産「ヒオウギ貝」の蒲江の牌です。'
    }
  ];

  var MEIBUTSU_TILES = [
    {
      id: 'm_gomadashi', name: 'ごまだしうどん', tileLabel: 'ごまだし', reading: 'ごまだしうどん',
      category: 'meibutsu', catLabel: '名物', color: '#c2410c', dark: '#7c2d12', bg: '#fff7ed',
      motif: 'ごまだしうどん',
      desc: '焼いたエソなどの身と胡麻・醤油を混ぜた佐伯の郷土調味料「ごまだし」を溶かして食べる名物うどん。'
    },
    {
      id: 'm_sushi', name: '佐伯寿司', tileLabel: '佐伯寿司', reading: 'さいきずし',
      category: 'meibutsu', catLabel: '名物', color: '#be123c', dark: '#881337', bg: '#fff1f2',
      motif: '佐伯寿司',
      desc: '豊後水道の荒波に育まれた新鮮で大きなネタが自慢の「佐伯寿司」。世界一・佐伯寿司海道で有名。'
    },
    {
      id: 'm_iseebi', name: '伊勢海老料理', tileLabel: '伊勢海老料理', reading: 'いせえびりょうり',
      category: 'meibutsu', catLabel: '名物', color: '#dc2626', dark: '#991b1b', bg: '#fef2f2',
      motif: '伊勢海老の活き造り（東九州伊勢えび海道）', sourceName: '参考：佐伯市観光ナビ',
      desc: '蒲江・米水津・鶴見で秋〜冬に味わえる豪華な「伊勢海老の活き造り」。ぷりぷりの刺身にかぼすを絞って絶品。'
    },
    {
      id: 'm_ramen', name: '佐伯ラーメン', tileLabel: '佐伯ラーメン', reading: 'さいきらーめん',
      category: 'meibutsu', catLabel: '名物', color: '#b45309', dark: '#78350f', bg: '#fffbeb',
      motif: '佐伯ラーメン',
      desc: '濃厚な醤油豚骨スープにニンニクとコショウ、中太麺が絡む佐伯っ子熱愛のご当地ラーメン。'
    },
    {
      id: 'm_kabosuburi', name: 'かぼすブリ', tileLabel: 'かぼすブリ', reading: 'かぼすぶり',
      category: 'meibutsu', catLabel: '名物', color: '#4d7c0f', dark: '#365314', bg: '#f7fee7',
      motif: 'かぼすブリ',
      desc: '大分特産のかぼすをエサに育てた爽やかなブランドブリ。脂がのりつつさっぱりとした味わい。'
    },
    {
      id: 'm_kujaku', name: 'くじゃく', tileLabel: 'くじゃく', reading: 'くじゃく',
      category: 'meibutsu', catLabel: '名物', color: '#15803d', dark: '#14532d', bg: '#f0fdf4',
      motif: 'くじゃく（卵入りすり身天）', sourceName: '参考：佐伯市観光ナビ',
      desc: '鮮やかな緑・桃・橙のすり身でゆで卵を包んだ、佐伯のめでたい郷土天ぷら「くじゃく」。'
    },
    {
      id: 'm_kaisendon', name: '海鮮丼', tileLabel: '海鮮丼', reading: 'かいせんどん',
      category: 'meibutsu', catLabel: '名物', color: '#0369a1', dark: '#0c4a6e', bg: '#f0f9ff',
      motif: '海鮮丼',
      desc: '佐伯港や道の駅などで味わえる、豊後水道の旬の刺し身をどっさり載せた贅沢な丼ぶり。'
    },
    {
      id: 'm_yukinko', name: '雪ん子寿司', tileLabel: '雪ん子寿司', reading: 'ゆきんこずし',
      category: 'meibutsu', catLabel: '名物', color: '#64748b', dark: '#334155', bg: '#f8fafc',
      motif: '雪ん子寿司', sourceName: '参考：佐伯市観光ナビ',
      desc: '薄切りの酢漬け大根の雪布団の下に、味付きしいたけと酢飯が隠れた佐伯の伝統郷土寿司。'
    },
    {
      id: 'm_inbiocha', name: '因尾茶', tileLabel: '因尾茶', reading: 'いんびちゃ',
      category: 'meibutsu', catLabel: '名物', color: '#3f6212', dark: '#1a2e05', bg: '#f7fee7',
      motif: '因尾茶（釜炒り茶）', sourceName: '参考：佐伯市立本匠中学校HP',
      desc: '本匠・因尾地区で受け継がれる全国的にも珍しい「釜炒り茶」。香ばしい風味と澄んだ甘みが魅力。'
    }
  ];

  var MEISHO_TILES = [
    {
      id: 's_fujigochi', name: '藤河内渓谷', tileLabel: '藤河内渓谷', reading: 'ふじがわちけいこく',
      category: 'meisho', catLabel: '名所', color: '#0f766e', dark: '#134e4a', bg: '#f0fdfa',
      motif: '藤河内渓谷', sourceName: '参考：佐伯市観光ナビ',
      desc: '宇目の祖母傾国定公園に広がる約8kmの渓谷。滑らかな花崗岩の甌穴とエメラルドの清流が見事。'
    },
    {
      id: 's_motozaru', name: '元猿海岸', tileLabel: '元猿海岸', reading: 'もとざるかいがん',
      category: 'meisho', catLabel: '名所', color: '#0284c7', dark: '#075985', bg: '#f0f9ff',
      motif: '元猿海岸', sourceName: '参考：佐伯市観光ナビ',
      desc: '蒲江の美しい砂浜と澄み渡る遠浅の海。夏は海水浴やサーフィンで賑わう人気ビーチ。'
    },
    {
      id: 's_hatozu', name: '波当津海岸', tileLabel: '波当津海岸', reading: 'はとうづかいがん',
      category: 'meisho', catLabel: '名所', color: '#0e7490', dark: '#155e75', bg: '#ecfeff',
      motif: '波当津海岸', sourceName: '参考：佐伯市観光ナビ',
      desc: '「日本の白砂青松100選」に選ばれた蒲江の海岸。さらさらの砂浜と透明度の高い青い海が広がる。'
    },
    {
      id: 's_oshima', name: '大島と元の間海峡', tileLabel: '元の間海峡', reading: 'おおしまともとのまかいきょう',
      category: 'meisho', catLabel: '名所', color: '#1d4ed8', dark: '#1e3a8a', bg: '#eff6ff',
      motif: '大島と元の間海峡',
      desc: '鶴見半島と大島の間にある名所「元の間海峡」。大潮の干潮・満潮時に現れる段差の急流で知られる。'
    },
    {
      id: 's_ajisai', name: '空の公園のあじさい', tileLabel: '空の公園花', reading: 'そらのこうえんのあじさい',
      category: 'meisho', catLabel: '名所', color: '#4f46e5', dark: '#3730a3', bg: '#eef2ff',
      motif: '空の公園のあじさい', sourceName: '参考：佐伯市観光ナビ',
      desc: '初夏の米水津・空の公園を彩る青いあじさいの群生と、青い海・島影の絶景コントラスト。'
    },
    {
      id: 's_mizunoko', name: '水の子灯台', tileLabel: '水の子灯台', reading: 'みずのこじまとうだい',
      category: 'meisho', catLabel: '名所', color: '#334155', dark: '#0f172a', bg: '#f1f5f9',
      motif: '水の子島灯台', sourceName: '参考：ユーザー提供写真',
      desc: '豊後水道のど真ん中に立つ石造りの歴史的灯台。白と黒の縞模様が青い海と空に堂々と映える。'
    },
    {
      id: 's_kabuto_mon', name: '直川カブトムシモニュメント', tileLabel: 'カブト像', reading: 'なおかわかぶとむしもにゅめんと',
      category: 'meisho', catLabel: '名所', color: '#b91c1c', dark: '#7f1d1d', bg: '#fef2f2',
      motif: '直川カブトムシモニュメント', sourceName: '参考：佐伯市観光ナビ',
      desc: '直川シンボルである巨大な赤いカブトムシのモニュメント。かぶとむしふれあい館・温泉への目印。'
    },
    {
      id: 's_hazama', name: '間越海岸', tileLabel: '間越海岸', reading: 'はざまかいがん',
      category: 'meisho', catLabel: '名所', color: '#0369a1', dark: '#075985', bg: '#f0f9ff',
      motif: '間越海岸', sourceName: '参考：佐伯市観光ナビ',
      desc: '米水津に広がる静かで美しいリアス式の入り江。海の色が澄み、釣りや散策に人気の景勝地。'
    },
    {
      id: 's_senbonzakura', name: '岩屋の千本桜', tileLabel: '千本桜', reading: 'いわやのせんぼんざくら',
      category: 'meisho', catLabel: '名所', color: '#db2777', dark: '#9d174d', bg: '#fdf2f8',
      motif: '岩屋の千本桜', sourceName: '参考：佐伯市観光ナビ',
      desc: '弥生・岩屋地区の山肌を埋め尽くすように咲き誇る山桜。春には白と桃色の絶景パノラマが広がる。'
    },
    {
      id: 's_joyara', name: '五丁の市とジョーヤラ船', tileLabel: 'ジョーヤラ船', reading: 'ごちょうのいちとじょーやらぶね',
      category: 'meisho', catLabel: '名所', color: '#ea580c', dark: '#9a3412', bg: '#fff7ed',
      motif: '五丁の市とジョーヤラ船', sourceName: '参考：佐伯市観光ナビ',
      desc: '大漁旗をはためかせ威勢よく漕ぐ伝統行事「ジョーヤラ船」と賑やかな「五丁の市」。'
    },
    {
      id: 's_ooiri', name: '大入島', tileLabel: '大入島', reading: 'おおにゅうじま',
      category: 'meisho', catLabel: '島', color: '#0d9488', dark: '#115e59', bg: '#f0fdfa',
      motif: '大入島（地理院地図イメージ）', sourceName: '参考：国土地理院 地理院地図',
      desc: '佐伯港からフェリーですぐのひょうたん型の島。オルレコースや自然豊かな漁村風景が魅力。'
    },
    {
      id: 's_fukashima', name: '深島', tileLabel: '深島', reading: 'ふかしま',
      category: 'meisho', catLabel: '島', color: '#f97316', dark: '#9a3412', bg: '#fff7ed',
      motif: '深島の猫と深島みそ',
      desc: '蒲江から船で渡る小さな離島。人懐っこい「猫の島」と伝統の麦みそ「深島みそ」で有名。'
    },
    {
      id: 's_yakatajima', name: '屋形島', tileLabel: '屋形島', reading: 'やかたじま',
      category: 'meisho', catLabel: '島', color: '#d97706', dark: '#92400e', bg: '#fffbeb',
      motif: '屋形島のヒオウギ貝の浜辺', sourceName: '参考：ユーザー提供写真',
      desc: '蒲江沖に浮かぶ静かな島。色とりどりの特産「ヒオウギ貝」の貝殻が砂浜を鮮やかに彩る。'
    },
    {
      id: 's_oshimaisland', name: '大島', tileLabel: '大島', reading: 'おおしま',
      category: 'meisho', catLabel: '島', color: '#0284c7', dark: '#0c4a6e', bg: '#f0f9ff',
      motif: '大島の海食洞と漁業の海', sourceName: '参考：ユーザー提供写真',
      desc: '鶴見半島の先に浮かぶ漁業が盛んな島。青い海に突き出した緑の岬と特徴的な海食洞のアーチが見どころ。'
    },
    {
      id: 's_hikodake', name: '彦岳', tileLabel: '彦岳', reading: 'ひこだけ',
      category: 'meisho', catLabel: '名所', color: '#475569', dark: '#1e293b', bg: '#f8fafc',
      motif: '彦岳から望むリアス式海岸の絶景', sourceName: '参考：ユーザー提供写真',
      desc: '佐伯市北部の名峰。山頂付近からは光る佐伯湾と連なる島々、リアス式海岸の大パノラマが広がる。'
    },
    {
      id: 's_shakumasan', name: '尺間山', tileLabel: '尺間山', reading: 'しゃくまさん',
      category: 'meisho', catLabel: '名所', color: '#16a34a', dark: '#14532d', bg: '#f0fdf4',
      motif: '尺間山からの眺望', sourceName: '参考：ユーザー提供写真',
      desc: '信仰と展望の山。山頂から眼下の山々と高架道路、青い佐伯湾・島影までを一望できる絶景スポット。'
    },
    {
      id: 's_motogoesan', name: '元越山', tileLabel: '元越山', reading: 'もとごえさん',
      category: 'meisho', catLabel: '名所', color: '#0369a1', dark: '#0c4a6e', bg: '#f0f9ff',
      motif: '元越山の石碑と絶景', sourceName: '参考：ユーザー提供写真',
      desc: '山頂の御影石の石碑が印象的な名山。豊後水道の水平線と連なる半島・島々を望む爽快な景色が魅力。'
    },
    {
      id: 's_haitatesan', name: '佩楯山', tileLabel: '佩楯山', reading: 'はいたてさん',
      category: 'meisho', catLabel: '名所', color: '#15803d', dark: '#14532d', bg: '#f0fdf4',
      motif: '本匠の佩楯山（イメージ）',
      desc: '本匠にそびえる堂々とした山容の佩楯山。深い緑の稜線と雲海、清流・番匠川の谷を見渡すシンボル。'
    }
  ];

  var WILD_TILES = [
    {
      id: 'wild_bungo', name: '豊後水道', tileLabel: '豊後水道★', reading: 'ぶんごすいどう',
      category: 'wild', catLabel: 'オールマイティ', shortLabel: '万能',
      color: '#d4a017', dark: '#8f6500', bg: '#fffbeb', motif: '豊後水道（オールマイティ）',
      desc: '黒潮とリアス海岸が広がる雄大な海峡「豊後水道」。どの牌の代わりにも使えます。',
      isWild: true
    },
    {
      id: 'wild_sobo', name: '祖母傾大崩ユネスコエコパーク', tileLabel: '祖母傾大崩★', reading: 'そぼかたむきおおくえ ゆねすこえこぱーく',
      category: 'wild', catLabel: 'オールマイティ', shortLabel: '万能',
      color: '#d4a017', dark: '#8f6500', bg: '#fffbeb', motif: '祖母傾大崩ユネスコエコパーク（オールマイティ）',
      desc: 'ユネスコエコパーク登録の険しい連峰と原生林。どの牌の代わりにも使えます。',
      isWild: true
    },
    {
      id: 'wild_banjo', name: '番匠川', tileLabel: '番匠川★', reading: 'ばんじょうがわ',
      category: 'wild', catLabel: 'オールマイティ', shortLabel: '万能',
      color: '#d4a017', dark: '#8f6500', bg: '#fffbeb', motif: '番匠川（オールマイティ）',
      desc: '佐伯の9地域を潤す清流「番匠川」と9地域ドット。どの牌の代わりにも使えます。',
      isWild: true
    }
  ];

  var WILD_TILE = WILD_TILES[2];
  var NORMAL_TILES = REGIONS.concat(MEIBUTSU_TILES, MEISHO_TILES);
  var ALL_TILES = NORMAL_TILES.concat(WILD_TILES);

  var REGION_IDS = REGIONS.map(function (r) { return r.id; });
  var MEIBUTSU_IDS = MEIBUTSU_TILES.map(function (t) { return t.id; });
  var MEISHO_IDS = MEISHO_TILES.map(function (t) { return t.id; });
  var NORMAL_IDS = NORMAL_TILES.map(function (t) { return t.id; });
  var WILD_IDS = WILD_TILES.map(function (w) { return w.id; });

  var TILE_MAP = {};
  var SORT_ORDER = {};
  ALL_TILES.forEach(function (t, idx) {
    TILE_MAP[t.id] = t;
    SORT_ORDER[t.id] = idx;
  });

  function pickRandomTileIds(count) {
    var n = Number(count) || 18;
    if (n < 9) n = 9;
    if (n > NORMAL_IDS.length) n = NORMAL_IDS.length;
    var picked = shuffle(NORMAL_IDS).slice(0, n);
    return sortHand(picked);
  }

  var DECK_PRESETS = {
    random18: {
      id: 'random18',
      name: 'ランダム18種',
      shortName: '18種ランダム',
      desc: '全36種から毎回ランダムに18種を選出（各5枚・万能2枚＝計92枚）',
      copies: 5,
      wildCount: 2,
      isRandom: true,
      randomCount: 18,
      tileIds: REGION_IDS.concat([
        'm_gomadashi', 'm_sushi', 'm_iseebi', 'm_kujaku', 'm_yukinko', 'm_inbiocha',
        's_fujigochi', 's_joyara', 's_ooiri'
      ])
    },
    full: {
      id: 'full',
      name: 'もりだくさん（全36種）',
      shortName: '36種',
      desc: '9地域＋名物9種＋名所・島18種すべて（各4枚・万能2枚＝計146枚）',
      copies: 4,
      wildCount: 2,
      tileIds: NORMAL_IDS.slice()
    },
    classic: {
      id: 'classic',
      name: '9地域クラシック（9種）',
      shortName: '9種',
      desc: '旧9地域のみ（各9枚・万能3枚＝計84枚）地名覚えに最適！',
      copies: 9,
      wildCount: 3,
      tileIds: REGION_IDS.slice()
    }
  };

  function isWildTile(id) {
    if (id === 'wild') return true;
    var info = TILE_MAP[id];
    return !!(info && info.isWild);
  }

  function isRegionTile(id) {
    var info = TILE_MAP[id];
    return !!(info && info.category === 'region');
  }

  function isMeibutsuTile(id) {
    var info = TILE_MAP[id];
    return !!(info && info.category === 'meibutsu');
  }

  function isMeishoTile(id) {
    var info = TILE_MAP[id];
    return !!(info && info.category === 'meisho');
  }

  function getTileInfo(id) {
    return TILE_MAP[id] || WILD_TILE;
  }

  function getAssetPrefix() {
    return typeof global.SAIKI_ASSET_PREFIX === 'string' ? global.SAIKI_ASSET_PREFIX : '';
  }

  function getCustomImagePath(id) {
    var map = global.SAIKI_CUSTOM_TILES;
    if (!map || typeof map !== 'object') return null;
    var path = map[id];
    if (typeof path === 'string' && path.trim().length > 0) {
      return getAssetPrefix() + path.trim();
    }
    return null;
  }

  function getPhotoPath(id) {
    var custom = getCustomImagePath(id);
    if (custom) return custom;
    var info = TILE_MAP[id];
    if (info && info.photo) {
      return getAssetPrefix() + info.photo;
    }
    return null;
  }

  function buildIllustration(id) {
    switch (id) {
      case 'saiki':
        return (
          '<circle cx="40" cy="54" r="24" fill="#f7b2a8" opacity="0.55"/>' +
          '<circle cx="40" cy="52" r="17" fill="#ffd8d1" opacity="0.65"/>' +
          '<path d="M9 90 L9 74 Q23 61 40 64 Q57 61 71 74 L71 90 Z" fill="#8fb398"/>' +
          '<path d="M9 90 L9 79 Q26 70 40 73 Q56 70 71 79 L71 90 Z" fill="#5e8a6c"/>' +
          '<polygon points="18,90 23,71 57,71 62,90" fill="#8d8b84" stroke="#4a4842" stroke-width="1.6" stroke-linejoin="round"/>' +
          '<path d="M21 77 L59 77 M20 83 L60 83" stroke="#5f5d57" stroke-width="1.1"/>' +
          '<path d="M31 71 L30 77 M43 71 L43 77 M51 71 L52 77 M26 77 L25 83 M37 77 L37 83 M48 77 L49 83 M32 83 L31 90 M45 83 L46 90" stroke="#5f5d57" stroke-width="1"/>' +
          '<rect x="24" y="61" width="32" height="10" fill="#fffdf8" stroke="#3b2626" stroke-width="1.4"/>' +
          '<rect x="29" y="64" width="4" height="4" rx="0.5" fill="#7a2626"/>' +
          '<rect x="38" y="64" width="4" height="4" rx="0.5" fill="#7a2626"/>' +
          '<rect x="47" y="64" width="4" height="4" rx="0.5" fill="#7a2626"/>' +
          '<path d="M16 62 Q28 59 31 55 L49 55 Q52 59 64 62 Q52 63 40 62.5 Q28 63 16 62 Z" fill="#3a2f3d" stroke="#1f1722" stroke-width="1.3" stroke-linejoin="round"/>' +
          '<rect x="29" y="48" width="22" height="9" fill="#fffdf8" stroke="#3b2626" stroke-width="1.4"/>' +
          '<polygon points="34,57 40,51 46,57" fill="#d94848" stroke="#7f1d1d" stroke-width="0.9"/>' +
          '<rect x="32" y="51" width="2.5" height="3.5" fill="#7a2626"/>' +
          '<rect x="45.5" y="51" width="2.5" height="3.5" fill="#7a2626"/>' +
          '<path d="M22 49 Q31 46 34 43 L46 43 Q49 46 58 49 Q49 50 40 49.5 Q31 50 22 49 Z" fill="#3a2f3d" stroke="#1f1722" stroke-width="1.3" stroke-linejoin="round"/>' +
          '<rect x="33" y="39" width="14" height="6" fill="#fffdf8" stroke="#3b2626" stroke-width="1.4"/>' +
          '<line x1="31.5" y1="43.5" x2="48.5" y2="43.5" stroke="#d94848" stroke-width="1.4"/>' +
          '<rect x="36" y="40.3" width="8" height="2.4" fill="#7a2626"/>' +
          '<path d="M27 39.5 Q34 36.5 36.5 33.5 L43.5 33.5 Q46 36.5 53 39.5 Q46 40.5 40 40 Q34 40.5 27 39.5 Z" fill="#3a2f3d" stroke="#1f1722" stroke-width="1.3" stroke-linejoin="round"/>' +
          '<line x1="35.5" y1="33.5" x2="44.5" y2="33.5" stroke="#d4a017" stroke-width="1.8" stroke-linecap="round"/>' +
          '<path d="M35.5 33.5 L34.2 30.2 L36.4 31.6 Z" fill="#f5b700"/>' +
          '<path d="M44.5 33.5 L45.8 30.2 L43.6 31.6 Z" fill="#f5b700"/>' +
          '<circle cx="16" cy="46" r="2.2" fill="#f783ac" opacity="0.8"/>' +
          '<circle cx="64" cy="43" r="2.4" fill="#f783ac" opacity="0.8"/>' +
          '<circle cx="60" cy="34" r="1.7" fill="#faa2c1" opacity="0.85"/>'
        );

      case 'kamiura':
        return (
          '<circle cx="40" cy="52" r="14" fill="#ff9f43" opacity="0.95"/>' +
          '<circle cx="40" cy="52" r="10" fill="#ffd166"/>' +
          '<rect x="9" y="64" width="62" height="26" rx="4" fill="#2b6cb0"/>' +
          '<path d="M12 72 Q26 68 40 72 Q54 76 68 72" fill="none" stroke="#90cdf4" stroke-width="2" stroke-linecap="round"/>' +
          '<path d="M15 81 Q30 77 45 81 Q58 84 66 80" fill="none" stroke="#bee3f8" stroke-width="1.8" stroke-linecap="round"/>' +
          '<path d="M14 70 L18 46 L25 36 L33 44 L36 70 Z" fill="#4a5568" stroke="#1a202c" stroke-width="1.5"/>' +
          '<path d="M46 70 L49 52 L57 44 L64 53 L67 70 Z" fill="#4a5568" stroke="#1a202c" stroke-width="1.5"/>' +
          '<path d="M27 42 Q40 53 54 49" fill="none" stroke="#d69e2e" stroke-width="3.2" stroke-linecap="round"/>' +
          '<path d="M35 47 L33 53 L37 53 Z" fill="#ffffff"/>' +
          '<path d="M46 49 L44 55 L48 55 Z" fill="#ffffff"/>' +
          '<rect x="22" y="31" width="10" height="2.4" fill="#c53030"/>' +
          '<rect x="24" y="33" width="1.8" height="6" fill="#c53030"/>' +
          '<rect x="28.2" y="33" width="1.8" height="6" fill="#c53030"/>'
        );

      case 'yayoi':
        return (
          '<path d="M9 66 Q30 56 50 66 Q62 70 71 63 L71 90 L9 90 Z" fill="#70b354"/>' +
          '<path d="M9 76 Q36 66 71 78 L71 90 L9 90 Z" fill="#ffd43b"/>' +
          '<circle cx="19" cy="80" r="3" fill="#fab005"/>' +
          '<circle cx="29" cy="77" r="2.8" fill="#ffe066"/>' +
          '<circle cx="40" cy="82" r="3.2" fill="#fab005"/>' +
          '<circle cx="51" cy="78" r="2.8" fill="#ffe066"/>' +
          '<circle cx="62" cy="82" r="3" fill="#fab005"/>' +
          '<path d="M29 70 Q27 58 26 46" fill="none" stroke="#2f855a" stroke-width="2.2"/>' +
          '<path d="M51 70 Q53 60 54 50" fill="none" stroke="#2f855a" stroke-width="2.2"/>' +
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
          '<rect x="9" y="72" width="62" height="18" rx="4" fill="#38a3c7"/>' +
          '<path d="M12 79 Q28 75 44 79 Q58 83 68 79" fill="none" stroke="#c3f0ff" stroke-width="2" stroke-linecap="round"/>' +
          '<g transform="translate(38,56)">' +
            '<circle cx="0" cy="0" r="22" fill="none" stroke="#7c4a1d" stroke-width="4.5"/>' +
            '<circle cx="0" cy="0" r="17" fill="none" stroke="#b0753a" stroke-width="2"/>' +
            '<line x1="-23" y1="0" x2="23" y2="0" stroke="#7c4a1d" stroke-width="2.6"/>' +
            '<line x1="0" y1="-23" x2="0" y2="23" stroke="#7c4a1d" stroke-width="2.6"/>' +
            '<line x1="-16" y1="-16" x2="16" y2="16" stroke="#8d5524" stroke-width="2.3"/>' +
            '<line x1="16" y1="-16" x2="-16" y2="16" stroke="#8d5524" stroke-width="2.3"/>' +
            '<circle cx="0" cy="0" r="4.8" fill="#5c3614"/>' +
          '</g>' +
          '<path d="M16 74 L38 56 L60 74" fill="none" stroke="#4a2c10" stroke-width="3" stroke-linecap="round" opacity="0.55"/>' +
          '<circle cx="24" cy="74" r="2.2" fill="#e6f9ff"/>' +
          '<circle cx="52" cy="75" r="2.5" fill="#e6f9ff"/>' +
          '<circle cx="62" cy="36" r="6" fill="#ffe066" opacity="0.35"/>' +
          '<circle cx="62" cy="36" r="2.6" fill="#fff3bf"/>' +
          '<circle cx="17" cy="40" r="5" fill="#ffe066" opacity="0.35"/>' +
          '<circle cx="17" cy="40" r="2.2" fill="#fff3bf"/>' +
          '<circle cx="64" cy="54" r="4" fill="#d8f5a2" opacity="0.45"/>' +
          '<circle cx="64" cy="54" r="1.8" fill="#fff9db"/>'
        );

      case 'naokawa':
        return (
          '<path d="M12 90 Q18 60 15 30 L28 30 Q26 60 32 90 Z" fill="#e7d6c5"/>' +
          '<ellipse cx="62" cy="39" rx="9" ry="5" transform="rotate(-25 62 39)" fill="#52b788" opacity="0.75"/>' +
          '<ellipse cx="18" cy="44" rx="8" ry="4.5" transform="rotate(20 18 44)" fill="#40916c" opacity="0.7"/>' +
          '<path d="M30 57 L19 52 L16 58" fill="none" stroke="#3b200b" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>' +
          '<path d="M50 57 L61 52 L64 58" fill="none" stroke="#3b200b" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>' +
          '<path d="M29 66 L17 67 L15 73" fill="none" stroke="#3b200b" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>' +
          '<path d="M51 66 L63 67 L65 73" fill="none" stroke="#3b200b" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>' +
          '<path d="M31 75 L21 82 L19 88" fill="none" stroke="#3b200b" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>' +
          '<path d="M49 75 L59 82 L61 88" fill="none" stroke="#3b200b" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>' +
          '<ellipse cx="40" cy="70" rx="14" ry="16" fill="#6b3a16" stroke="#2d1706" stroke-width="2"/>' +
          '<line x1="40" y1="56" x2="40" y2="85" stroke="#2d1706" stroke-width="1.6"/>' +
          '<ellipse cx="34" cy="65" rx="3.2" ry="6.5" fill="#9c5a2b" opacity="0.6"/>' +
          '<ellipse cx="40" cy="54" rx="11.5" ry="6.5" fill="#4f290d" stroke="#2d1706" stroke-width="1.8"/>' +
          '<path d="M40 50 L40 31 Q34 30 33 35 M40 31 Q46 30 47 35" fill="none" stroke="#3b1d07" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>' +
          '<path d="M38 44 Q40 42 42 44" fill="none" stroke="#b0753a" stroke-width="1.4" stroke-linecap="round"/>'
        );

      case 'ume':
        return (
          '<path d="M9 66 L26 42 L44 62 L58 44 L71 66 Z" fill="#2d6a4f" opacity="0.72"/>' +
          '<path d="M9 66 L20 52 L35 66 Z" fill="#1b4332" opacity="0.8"/>' +
          '<rect x="9" y="66" width="62" height="24" rx="4" fill="#1e6091"/>' +
          '<path d="M12 75 Q30 72 48 75 Q60 77 68 74" fill="none" stroke="#90e0ef" stroke-width="1.8" opacity="0.8"/>' +
          '<path d="M9 61 Q40 55 71 61" fill="none" stroke="#ffffff" stroke-width="3.8"/>' +
          '<path d="M9 62 Q40 56 71 62" fill="none" stroke="#1b4332" stroke-width="1.2"/>' +
          '<rect x="37.5" y="29" width="5" height="36" rx="1" fill="#ffffff" stroke="#1b4332" stroke-width="1.2"/>' +
          '<path d="M34 34 L46 34" stroke="#1b4332" stroke-width="1.5"/>' +
          '<line x1="40" y1="31" x2="14" y2="60" stroke="#e9ecef" stroke-width="1.3"/>' +
          '<line x1="40" y1="36" x2="22" y2="59" stroke="#e9ecef" stroke-width="1.3"/>' +
          '<line x1="40" y1="42" x2="30" y2="58" stroke="#e9ecef" stroke-width="1.2"/>' +
          '<line x1="40" y1="31" x2="66" y2="60" stroke="#e9ecef" stroke-width="1.3"/>' +
          '<line x1="40" y1="36" x2="58" y2="59" stroke="#e9ecef" stroke-width="1.3"/>' +
          '<line x1="40" y1="42" x2="50" y2="58" stroke="#e9ecef" stroke-width="1.2"/>' +
          '<rect x="38.5" y="68" width="3" height="17" fill="#ffffff" opacity="0.35"/>'
        );

      case 'tsurumi':
        return (
          '<rect x="9" y="28" width="62" height="42" rx="3" fill="#2c5282" opacity="0.22"/>' +
          '<rect x="9" y="68" width="62" height="22" rx="4" fill="#1d3557"/>' +
          '<path d="M12 76 Q26 72 40 76 Q54 80 68 76" fill="none" stroke="#a8dadc" stroke-width="1.8" stroke-linecap="round"/>' +
          '<path d="M9 71 Q26 57 44 63 Q56 67 60 72 L9 72 Z" fill="#2f5d50"/>' +
          '<polygon points="40,39 10,30 10,44" fill="#ffe066" opacity="0.45"/>' +
          '<polygon points="40,39 70,30 70,44" fill="#ffe066" opacity="0.45"/>' +
          '<polygon points="34,63 46,63 43.5,41 36.5,41" fill="#ffffff" stroke="#1d3557" stroke-width="1.8"/>' +
          '<rect x="34.5" y="40" width="11" height="3.5" fill="#1d3557"/>' +
          '<rect x="36.5" y="34" width="7" height="6" fill="#ffd43b" stroke="#1d3557" stroke-width="1.4"/>' +
          '<path d="M34.5 34 Q40 27 45.5 34 Z" fill="#d94848" stroke="#1d3557" stroke-width="1.4"/>' +
          '<rect x="38.5" y="48" width="3" height="5" rx="1" fill="#1d3557"/>' +
          '<rect x="38.5" y="56" width="3" height="4" rx="1" fill="#1d3557"/>'
        );

      case 'yonouzu':
        return (
          '<rect x="9" y="28" width="62" height="32" rx="3" fill="#caf0f8"/>' +
          '<path d="M16 40 Q20 33 27 36 Q33 31 38 38 Q42 38 41 42 L16 42 Z" fill="#ffffff"/>' +
          '<path d="M48 36 Q52 31 58 34 Q63 32 66 37 L48 37 Z" fill="#ffffff"/>' +
          '<rect x="9" y="56" width="62" height="34" rx="4" fill="#0096c7"/>' +
          '<path d="M9 56 L71 56" stroke="#e0f7ff" stroke-width="2"/>' +
          '<path d="M13 65 Q28 61 44 65 Q58 68 68 64" fill="none" stroke="#90e0ef" stroke-width="2" stroke-linecap="round"/>' +
          '<path d="M44 56 Q52 49 62 56 Z" fill="#0077b6"/>' +
          '<path d="M14 48 Q26 44 37 48" fill="none" stroke="#0096c7" stroke-width="2" stroke-linecap="round" opacity="0.7"/>' +
          '<path d="M42 45 Q54 41 64 45" fill="none" stroke="#0077b6" stroke-width="1.8" stroke-linecap="round" opacity="0.6"/>' +
          '<path d="M9 72 Q25 65 44 74 L44 90 L9 90 Z" fill="#2a9d8f"/>' +
          '<line x1="12" y1="67" x2="40" y2="73" stroke="#ffffff" stroke-width="2.6" stroke-linecap="round"/>' +
          '<line x1="16" y1="68" x2="16" y2="76" stroke="#ffffff" stroke-width="2"/>' +
          '<line x1="28" y1="70" x2="28" y2="78" stroke="#ffffff" stroke-width="2"/>' +
          '<line x1="39" y1="72.5" x2="39" y2="80" stroke="#ffffff" stroke-width="2"/>'
        );

      case 'kamae':
        return (
          '<path d="M12 83 Q28 77 44 83 Q58 88 68 82" fill="none" stroke="#f3c6d8" stroke-width="2.5" stroke-linecap="round"/>' +
          '<g transform="translate(22,68) rotate(-22)">' +
            '<path d="M0 10 L-13 -4 Q0 -16 13 -4 Z" fill="#fcc419" stroke="#996300" stroke-width="1.5"/>' +
            '<line x1="0" y1="9" x2="-6" y2="-6" stroke="#e67700" stroke-width="1.2"/>' +
            '<line x1="0" y1="9" x2="0" y2="-8" stroke="#e67700" stroke-width="1.2"/>' +
            '<line x1="0" y1="9" x2="6" y2="-6" stroke="#e67700" stroke-width="1.2"/>' +
          '</g>' +
          '<g transform="translate(58,68) rotate(22)">' +
            '<path d="M0 10 L-13 -4 Q0 -16 13 -4 Z" fill="#9775fa" stroke="#4c1d95" stroke-width="1.5"/>' +
            '<line x1="0" y1="9" x2="-6" y2="-6" stroke="#5f3dc4" stroke-width="1.2"/>' +
            '<line x1="0" y1="9" x2="0" y2="-8" stroke="#5f3dc4" stroke-width="1.2"/>' +
            '<line x1="0" y1="9" x2="6" y2="-6" stroke="#5f3dc4" stroke-width="1.2"/>' +
          '</g>' +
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

      case 'm_kujaku':
        return (
          // 竹ざる背景
          '<rect x="9" y="34" width="62" height="52" rx="10" fill="#d4a359" stroke="#85581f" stroke-width="2"/>' +
          '<path d="M13 48 H67 M13 60 H67 M13 72 H67" stroke="#b07f39" stroke-width="1.4" opacity="0.65"/>' +
          '<path d="M24 36 V84 M40 36 V84 M56 36 V84" stroke="#b07f39" stroke-width="1.2" opacity="0.45"/>' +
          // 奥のくじゃく（橙・桃・緑）
          '<ellipse cx="23" cy="50" rx="10" ry="12" fill="#f59e0b" stroke="#92400e" stroke-width="1.4"/>' +
          '<ellipse cx="40" cy="46" rx="10" ry="12" fill="#ec4899" stroke="#831843" stroke-width="1.4"/>' +
          '<ellipse cx="57" cy="49" rx="10" ry="12" fill="#4ade80" stroke="#14532d" stroke-width="1.4"/>' +
          // 手前・断面2つ（緑のすり身＋白身＋黄身／桃のすり身＋白身＋黄身）
          '<g transform="translate(27,69)">' +
            '<ellipse cx="0" cy="0" rx="13.5" ry="15" fill="#22c55e" stroke="#14532d" stroke-width="1.8"/>' +
            '<ellipse cx="0" cy="1" rx="8.8" ry="10.2" fill="#ffffff" stroke="#e2e8f0" stroke-width="0.9"/>' +
            '<circle cx="0" cy="2" r="5.3" fill="#facc15" stroke="#ca8a04" stroke-width="1"/>' +
          '</g>' +
          '<g transform="translate(53,70)">' +
            '<ellipse cx="0" cy="0" rx="13" ry="14.5" fill="#db2777" stroke="#831843" stroke-width="1.8"/>' +
            '<ellipse cx="0" cy="1" rx="8.4" ry="9.8" fill="#ffffff" stroke="#e2e8f0" stroke-width="0.9"/>' +
            '<circle cx="0" cy="2" r="5.1" fill="#fbbf24" stroke="#b45309" stroke-width="1"/>' +
          '</g>'
        );

      case 'm_yukinko':
        return (
          // 黒い皿
          '<rect x="9" y="34" width="62" height="54" rx="6" fill="#334155" stroke="#0f172a" stroke-width="1.6"/>' +
          '<path d="M12 46 H68 M12 58 H68 M12 70 H68 M12 80 H68" stroke="#475569" stroke-width="1" opacity="0.55"/>' +
          // 奥の雪ん子寿司（小）
          '<ellipse cx="26" cy="49" rx="13" ry="7" fill="#65a30d" opacity="0.85"/>' +
          '<path d="M16 49 Q26 39 36 49 Q26 54 16 49 Z" fill="#f1f5f9" stroke="#cbd5e1" stroke-width="1.2"/>' +
          '<ellipse cx="26" cy="47.5" rx="6" ry="3.2" fill="#78716c" opacity="0.65"/>' +
          '<ellipse cx="53" cy="52" rx="13" ry="7" fill="#4d7c0f" opacity="0.85"/>' +
          '<path d="M43 52 Q53 42 63 52 Q53 57 43 52 Z" fill="#f1f5f9" stroke="#cbd5e1" stroke-width="1.2"/>' +
          '<ellipse cx="53" cy="50.5" rx="6" ry="3.2" fill="#78716c" opacity="0.65"/>' +
          // 手前の雪ん子寿司（大・笹＋酢飯＋しいたけ＋酢漬け大根）
          '<path d="M14 78 Q38 61 66 75 Q46 88 14 78 Z" fill="#3f6212" stroke="#1a2e05" stroke-width="1.4"/>' +
          '<rect x="23" y="69" width="28" height="11" rx="5" fill="#ffffff" stroke="#cbd5e1" stroke-width="1.2"/>' +
          '<path d="M18 68 Q37 51 56 66 Q41 77 18 68 Z" fill="#f8fafc" stroke="#94a3b8" stroke-width="1.5"/>' +
          '<ellipse cx="37" cy="64" rx="10.5" ry="5.2" fill="#6b5d4f" opacity="0.65"/>' +
          // 人参バラ飾り
          '<circle cx="54" cy="77" r="5" fill="#f97316" stroke="#9a3412" stroke-width="1.1"/>' +
          '<circle cx="54" cy="77" r="2.2" fill="#fdba74"/>'
        );

      case 'm_inbiocha':
        return (
          // かまど本体
          '<rect x="9" y="28" width="62" height="62" rx="4" fill="#e7e5e4"/>' +
          '<path d="M9 50 L71 42 L71 90 L9 90 Z" fill="#c2a37a" stroke="#574128" stroke-width="1.5"/>' +
          // 焦げ模様
          '<path d="M12 66 Q24 58 34 74 L26 90 L10 90 Z" fill="#292524" opacity="0.82"/>' +
          // かまどの火
          '<path d="M18 89 Q19 76 26 73 Q27 81 31 76 Q34 84 31 89 Z" fill="#ea580c"/>' +
          '<path d="M21 89 Q22 81 26 79 Q28 84 29 89 Z" fill="#fde047"/>' +
          // 大きな釜（茶葉を炒る鉄釜）
          '<ellipse cx="42" cy="48" rx="23" ry="11" fill="#44403c" stroke="#1c1917" stroke-width="2"/>' +
          '<ellipse cx="42" cy="50" rx="19" ry="7.8" fill="#4d7c0f"/>' +
          '<ellipse cx="40" cy="49" rx="13" ry="4.5" fill="#84cc16" opacity="0.7"/>' +
          // 手で炒る動き＋湯気
          '<path d="M32 30 Q35 41 37 48 M46 30 Q44 41 44 48" stroke="#fed7aa" stroke-width="4.5" stroke-linecap="round"/>' +
          '<path d="M32 30 L38 30 M44 30 L50 30" stroke="#1e3a8a" stroke-width="6" stroke-linecap="round"/>' +
          '<path d="M28 44 Q26 38 29 33 M54 44 Q52 38 55 33" fill="none" stroke="#ffffff" stroke-width="2" stroke-linecap="round" opacity="0.85"/>' +
          // うちわ
          '<ellipse cx="59" cy="64" rx="8" ry="10" transform="rotate(-18 59 64)" fill="#f8fafc" stroke="#9a3412" stroke-width="1.3"/>' +
          '<path d="M56 60 Q61 59 63 66" fill="none" stroke="#dc2626" stroke-width="1.6"/>' +
          '<rect x="61" y="72" width="3" height="11" rx="1" transform="rotate(-18 62.5 77)" fill="#b45309"/>'
        );

      case 's_fujigochi':
        return (
          // 深緑の渓谷の森
          '<rect x="9" y="28" width="62" height="62" rx="4" fill="#14532d"/>' +
          // 花崗岩の甌穴の岩肌
          '<path d="M22 90 Q18 68 28 52 Q36 38 48 28 L61 28 Q54 48 58 68 Q62 80 56 90 Z" fill="#d6cfc2" stroke="#57534e" stroke-width="1.4"/>' +
          '<path d="M28 90 Q24 72 34 54 Q42 40 50 28 L55 28 Q48 44 50 64 Q53 78 46 90 Z" fill="#a8a29e" opacity="0.55"/>' +
          // エメラルドの清流と白波
          '<path d="M47 28 Q44 40 38 48 Q30 58 40 68 Q48 76 38 90 L31 90 Q39 76 31 66 Q21 56 32 45 Q39 38 43 28 Z" fill="#2dd4bf"/>' +
          '<path d="M45 30 Q41 41 35 48 Q27 57 36 67 Q43 75 34 89" fill="none" stroke="#ecfeff" stroke-width="2.6" stroke-linecap="round"/>' +
          // 甌穴の渦アクセント
          '<ellipse cx="38" cy="64" rx="5" ry="3.2" fill="#0f766e" opacity="0.65"/>' +
          '<ellipse cx="44" cy="48" rx="4" ry="2.6" fill="#0f766e" opacity="0.65"/>' +
          // 手前の木々の葉シルエット
          '<path d="M9 28 L34 28 Q26 42 18 52 Q14 60 9 66 Z" fill="#15803d"/>' +
          '<path d="M9 36 Q20 40 24 50 Q18 56 9 60 Z" fill="#22c55e" opacity="0.8"/>' +
          '<path d="M71 28 L58 28 Q62 48 64 66 Q68 76 71 84 Z" fill="#166534"/>' +
          '<path d="M71 38 Q64 44 62 56 Q67 64 71 72 Z" fill="#4ade80" opacity="0.6"/>'
        );

      case 's_motozaru':
        return (
          // 青空と雲
          '<rect x="9" y="28" width="62" height="32" rx="3" fill="#60a5fa"/>' +
          '<path d="M18 39 Q24 33 32 37 Q38 33 44 39 Z" fill="#ffffff" opacity="0.85"/>' +
          // 遠景の緑の半島（ドーム状）
          '<path d="M9 56 Q16 44 26 56 Z" fill="#15803d"/>' +
          '<path d="M24 56 Q34 40 48 42 Q58 45 62 56 Z" fill="#166534"/>' +
          // 青い海と白い波打ち際
          '<rect x="9" y="54" width="62" height="16" fill="#0284c7"/>' +
          '<path d="M9 59 Q38 56 71 61" fill="none" stroke="#f8fafc" stroke-width="3.2" stroke-linecap="round"/>' +
          '<path d="M20 64 Q45 62 71 66" fill="none" stroke="#bae6fd" stroke-width="2" stroke-linecap="round"/>' +
          // 特徴的な濃い黒砂の広い砂浜＋水面反射
          '<polygon points="9,63 71,69 71,90 9,90" fill="#52525b"/>' +
          '<polygon points="9,63 71,69 71,76 22,68" fill="#60a5fa" opacity="0.55"/>' +
          '<path d="M9 76 Q36 80 71 84" fill="none" stroke="#71717a" stroke-width="1.6" opacity="0.6"/>'
        );

      case 's_hatozu':
        return (
          // 青空
          '<rect x="9" y="28" width="62" height="30" rx="3" fill="#7dd3fc"/>' +
          // 湾を抱く緑の山々
          '<path d="M9 56 L18 42 L34 50 L42 56 Z" fill="#166534"/>' +
          '<path d="M38 54 L52 38 L66 44 L71 54 Z" fill="#15803d"/>' +
          '<path d="M52 38 L58 48 L48 50 Z" fill="#d6b48c" opacity="0.55"/>' +
          // 澄んだ青い海
          '<rect x="9" y="52" width="62" height="14" fill="#0e7490"/>' +
          '<path d="M9 59 Q28 54 48 61 Q60 65 71 60" fill="none" stroke="#ffffff" stroke-width="3.6" stroke-linecap="round"/>' +
          // 広い白砂の浜辺（風紋ライン）
          '<polygon points="9,58 71,66 71,90 9,90" fill="#d6d3c4"/>' +
          '<path d="M9 66 Q32 72 71 76" fill="none" stroke="#b8b4a0" stroke-width="1.8" opacity="0.7"/>' +
          '<path d="M12 78 Q38 83 68 85" fill="none" stroke="#a8a29e" stroke-width="1.5" opacity="0.6"/>' +
          // 左の松林シルエット
          '<path d="M9 48 Q16 50 18 58 L9 60 Z" fill="#14532d"/>'
        );

      case 's_ajisai':
        return (
          // 空と霞む海＋島影
          '<rect x="9" y="28" width="62" height="26" rx="3" fill="#bfdbfe"/>' +
          '<rect x="9" y="48" width="62" height="42" rx="4" fill="#93c5fd"/>' +
          '<path d="M10 62 Q18 49 28 56 L32 64 L10 66 Z" fill="#4d7c6a"/>' +
          '<path d="M40 50 Q45 43 51 50 Z" fill="#64748b" opacity="0.65"/>' +
          // 右の遊歩道の木製柵
          '<line x1="58" y1="88" x2="71" y2="54" stroke="#78350f" stroke-width="3.2"/>' +
          '<line x1="60" y1="68" x2="60" y2="88" stroke="#573014" stroke-width="3"/>' +
          '<line x1="65" y1="58" x2="65" y2="75" stroke="#573014" stroke-width="2.5"/>' +
          // あじさいの葉っぱ
          '<ellipse cx="26" cy="82" rx="18" ry="10" fill="#15803d"/>' +
          '<ellipse cx="48" cy="80" rx="14" ry="9" fill="#166534"/>' +
          // あじさい群生（紫・青・水色）
          '<circle cx="19" cy="75" r="10.5" fill="#7c3aed"/>' +
          '<circle cx="16" cy="72" r="3.5" fill="#a78bfa"/>' +
          '<circle cx="22" cy="74" r="3.2" fill="#c4b5fd"/>' +
          '<circle cx="18" cy="79" r="3" fill="#8b5cf6"/>' +
          '<circle cx="38" cy="68" r="14.5" fill="#2563eb"/>' +
          '<circle cx="33" cy="63" r="4.2" fill="#60a5fa"/>' +
          '<circle cx="42" cy="64" r="4.4" fill="#93c5fd"/>' +
          '<circle cx="38" cy="71" r="4" fill="#3b82f6"/>' +
          '<circle cx="32" cy="72" r="3.6" fill="#60a5fa"/>' +
          '<circle cx="45" cy="72" r="3.6" fill="#bfdbfe"/>' +
          '<circle cx="57" cy="60" r="10" fill="#38bdf8"/>' +
          '<circle cx="55" cy="57" r="3.4" fill="#bae6fd"/>' +
          '<circle cx="60" cy="61" r="3.2" fill="#7dd3fc"/>'
        );

      case 's_kabuto_mon':
        return (
          // 快晴の青空と山並み
          '<rect x="9" y="28" width="62" height="62" rx="4" fill="#3b82f6"/>' +
          '<rect x="9" y="28" width="62" height="36" rx="3" fill="#60a5fa"/>' +
          '<path d="M9 90 L9 68 Q26 62 42 70 Q58 60 71 66 L71 90 Z" fill="#166534"/>' +
          // 斜めの木の丸太柱
          '<line x1="34" y1="90" x2="34" y2="66" stroke="#78716c" stroke-width="7.5"/>' +
          '<line x1="32" y1="74" x2="59" y2="48" stroke="#78716c" stroke-width="7.5" stroke-linecap="round"/>' +
          '<line x1="32" y1="74" x2="59" y2="48" stroke="#a8a29e" stroke-width="2" stroke-linecap="round"/>' +
          // 巨大な赤いカブトムシモニュメント
          '<g transform="translate(41,58) rotate(-42)">' +
            '<path d="M-9 5 L-11 11 M-2 5 L-3 11 M5 5 L6 11" stroke="#450a0a" stroke-width="2" stroke-linecap="round"/>' +
            '<ellipse cx="-4" cy="0" rx="12" ry="7.2" fill="#dc2626" stroke="#7f1d1d" stroke-width="1.5"/>' +
            '<ellipse cx="8" cy="-1" rx="6.5" ry="5.5" fill="#b91c1c" stroke="#7f1d1d" stroke-width="1.4"/>' +
            '<ellipse cx="-6" cy="-2.5" rx="6" ry="2.2" fill="#f87171" opacity="0.65"/>' +
            // 立派な角（大角＋小角）
            '<path d="M12 -2 Q21 -5 23 -15" fill="none" stroke="#991b1b" stroke-width="3.2" stroke-linecap="round"/>' +
            '<path d="M9 -5 Q11 -11 15 -13" fill="none" stroke="#991b1b" stroke-width="2" stroke-linecap="round"/>' +
          '</g>' +
          // 下部の案内板（魚形イエローグリーン）
          '<path d="M36 74 L63 72 L68 77 L63 82 L36 81 Z" fill="#a3e635" stroke="#0284c7" stroke-width="1.6" stroke-linejoin="round"/>' +
          '<line x1="41" y1="77" x2="59" y2="77" stroke="#0c4a6e" stroke-width="1.6" stroke-linecap="round"/>'
        );

      case 's_hazama':
        return (
          // 青空と白い雲
          '<rect x="9" y="28" width="62" height="28" rx="3" fill="#60a5fa"/>' +
          '<path d="M40 42 Q46 34 55 37 Q62 33 68 41 Z" fill="#ffffff" opacity="0.88"/>' +
          // 緑の大きなリアス岬
          '<path d="M9 50 Q24 38 40 43 Q56 49 67 64 L22 64 L9 60 Z" fill="#15803d"/>' +
          '<path d="M18 52 Q36 44 58 58" fill="none" stroke="#22c55e" stroke-width="2" opacity="0.6"/>' +
          // 澄んだ青い入り江の海
          '<rect x="9" y="61" width="62" height="29" rx="4" fill="#0284c7"/>' +
          '<path d="M22 76 Q40 72 60 77" fill="none" stroke="#7dd3fc" stroke-width="2" stroke-linecap="round"/>' +
          // 小さな防波堤・テトラ帯
          '<rect x="26" y="66" width="11" height="3" rx="1" fill="#e2e8f0"/>' +
          '<rect x="41" y="68" width="9" height="2.6" rx="1" fill="#cbd5e1"/>' +
          // 手前の緑の木々フレーミング
          '<path d="M9 52 Q20 56 26 70 Q30 82 36 90 L9 90 Z" fill="#166534"/>' +
          '<circle cx="15" cy="64" r="7" fill="#22c55e" opacity="0.7"/>' +
          '<circle cx="24" cy="78" r="8" fill="#15803d"/>' +
          '<path d="M71 58 Q62 66 58 90 L71 90 Z" fill="#14532d"/>'
        );

      case 's_senbonzakura':
        return (
          // 山肌の濃い緑ベース
          '<rect x="9" y="28" width="62" height="62" rx="4" fill="#2d5a3d"/>' +
          // 上部の濃いピンク山桜ゾーン
          '<circle cx="20" cy="36" r="8" fill="#f472b6"/>' +
          '<circle cx="32" cy="34" r="7.5" fill="#ec4899"/>' +
          '<circle cx="44" cy="38" r="8" fill="#f9a8d4"/>' +
          '<circle cx="58" cy="35" r="8.5" fill="#f472b6"/>' +
          // 中段の白・淡桃の千本桜
          '<circle cx="16" cy="49" r="8.5" fill="#fff1f2"/>' +
          '<circle cx="29" cy="48" r="8" fill="#fbcfe8"/>' +
          '<circle cx="42" cy="52" r="9" fill="#ffffff"/>' +
          '<circle cx="55" cy="47" r="8.5" fill="#fce7f3"/>' +
          '<circle cx="66" cy="52" r="7.5" fill="#fff1f2"/>' +
          // 少し覗く山肌の緑
          '<circle cx="36" cy="59" r="7" fill="#1f4a2e"/>' +
          '<circle cx="58" cy="60" r="6" fill="#22543d"/>' +
          // 下段にびっしり広がる白桜の群生
          '<circle cx="18" cy="64" r="9.5" fill="#ffffff"/>' +
          '<circle cx="30" cy="69" r="9" fill="#fce7f3"/>' +
          '<circle cx="45" cy="67" r="9" fill="#fff1f2"/>' +
          '<circle cx="60" cy="70" r="9.5" fill="#ffffff"/>' +
          '<circle cx="15" cy="80" r="10" fill="#fbcfe8"/>' +
          '<circle cx="28" cy="83" r="10.5" fill="#ffffff"/>' +
          '<circle cx="44" cy="82" r="10" fill="#fce7f3"/>' +
          '<circle cx="59" cy="82" r="10.5" fill="#fff1f2"/>' +
          '<circle cx="67" cy="86" r="7" fill="#ffffff"/>'
        );

      case 's_joyara':
        return (
          // 青い空と海
          '<rect x="9" y="28" width="62" height="36" rx="3" fill="#38bdf8"/>' +
          '<rect x="9" y="64" width="62" height="26" rx="4" fill="#0369a1"/>' +
          // カラフルな大漁旗（左・中央・右）
          '<polygon points="10,28 28,28 24,52 10,48" fill="#1d4ed8" stroke="#ffffff" stroke-width="1"/>' +
          '<polygon points="24,28 42,28 38,54 22,50" fill="#ec4899" stroke="#fde047" stroke-width="1.2"/>' +
          '<polygon points="38,28 56,28 50,52 36,48" fill="#22c55e" stroke="#ffffff" stroke-width="1"/>' +
          '<polygon points="52,28 70,28 70,50 50,54" fill="#f97316" stroke="#fde047" stroke-width="1.2"/>' +
          // 旗の勢いライン
          '<path d="M13 38 L22 36 M28 38 L37 42 M41 36 L50 38 M56 38 L66 42" stroke="#ffffff" stroke-width="1.8" stroke-linecap="round"/>' +
          // ジョーヤラ船（白い船体＋えんじ色船底）
          '<polygon points="11,64 69,62 64,77 16,77" fill="#f8fafc" stroke="#1e293b" stroke-width="1.5" stroke-linejoin="round"/>' +
          '<polygon points="16,77 64,77 60,84 20,84" fill="#7f1d1d"/>' +
          // 漕ぎ手（赤いハッピ）＆櫂（オール）
          '<circle cx="28" cy="57" r="3" fill="#fed7aa"/>' +
          '<rect x="26" y="60" width="5" height="6" fill="#dc2626"/>' +
          '<line x1="29" y1="62" x2="40" y2="86" stroke="#e2e8f0" stroke-width="2.4" stroke-linecap="round"/>' +
          '<circle cx="43" cy="56" r="3" fill="#fed7aa"/>' +
          '<rect x="41" y="59" width="5" height="6" fill="#dc2626"/>' +
          '<line x1="44" y1="61" x2="55" y2="86" stroke="#e2e8f0" stroke-width="2.4" stroke-linecap="round"/>' +
          // 水しぶき・白波
          '<path d="M12 85 Q28 81 44 85 Q58 88 68 84" fill="none" stroke="#e0f2fe" stroke-width="2.2" stroke-linecap="round"/>'
        );

      case 's_ooiri':
        return (
          // 海（国土地理院地図イメージの淡い水色）
          '<rect x="9" y="28" width="62" height="62" rx="4" fill="#bfdbfe"/>' +
          // 左の九州本土（佐伯海岸・佐伯港）
          '<path d="M9 28 L25 28 Q20 44 18 62 Q17 78 24 90 L9 90 Z" fill="#f1f5f9" stroke="#64748b" stroke-width="1.2"/>' +
          // 佐伯港に注ぐ番匠川ライン
          '<path d="M24 90 Q32 82 39 78" fill="none" stroke="#3b82f6" stroke-width="2.5" stroke-linecap="round"/>' +
          // 周囲の小島（彦島・片白島・三栗島）
          '<ellipse cx="26" cy="48" rx="2.5" ry="6" fill="#e2e8f0" stroke="#64748b" stroke-width="0.9"/>' +
          '<circle cx="62" cy="54" r="2.6" fill="#e2e8f0" stroke="#64748b" stroke-width="0.9"/>' +
          '<circle cx="48" cy="80" r="2.2" fill="#e2e8f0" stroke="#64748b" stroke-width="0.9"/>' +
          // 主役：ひょうたん型の大入島（地理院地図風・黄色い海岸線強調）
          '<path d="M35 76 L32 69 Q31 61 38 56 Q34 49 38 40 L48 37 L53 41 Q49 47 47 52 L55 58 Q51 64 46 66 L44 74 Q39 79 35 76 Z" fill="#fefce8" stroke="#eab308" stroke-width="2.4" stroke-linejoin="round"/>' +
          '<path d="M35 76 L32 69 Q31 61 38 56 Q34 49 38 40 L48 37 L53 41 Q49 47 47 52 L55 58 Q51 64 46 66 L44 74 Q39 79 35 76 Z" fill="none" stroke="#854d0e" stroke-width="0.7" opacity="0.6"/>' +
          // 等高線イメージ
          '<ellipse cx="43" cy="45" rx="4" ry="3" fill="none" stroke="#a3a3a3" stroke-width="0.9"/>' +
          '<ellipse cx="41" cy="65" rx="4.5" ry="3.5" fill="none" stroke="#a3a3a3" stroke-width="0.9"/>' +
          // フェリー航路イメージ点線
          '<path d="M30 56 Q30 40 42 33 Q56 32 58 46" fill="none" stroke="#334155" stroke-width="1" stroke-dasharray="3,2.5"/>' +
          // 方位マーク（小）
          '<path d="M61 35 V43 M57 39 H65" stroke="#334155" stroke-width="1.2"/>'
        );

      case 'm_gomadashi':
        return (
          '<path d="M30 46 Q27 40 31 34" fill="none" stroke="#ea580c" stroke-width="2.3" stroke-linecap="round" opacity="0.75"/>' +
          '<path d="M40 44 Q37 37 41 30" fill="none" stroke="#ea580c" stroke-width="2.3" stroke-linecap="round" opacity="0.85"/>' +
          '<path d="M50 46 Q47 41 51 35" fill="none" stroke="#ea580c" stroke-width="2.3" stroke-linecap="round" opacity="0.75"/>' +
          '<path d="M13 56 Q16 86 40 86 Q64 86 67 56 Z" fill="#c2410c" stroke="#7c2d12" stroke-width="2"/>' +
          '<ellipse cx="40" cy="56" rx="27" ry="8" fill="#fef3c7" stroke="#7c2d12" stroke-width="2"/>' +
          '<path d="M21 56 Q30 50 40 56 Q50 50 59 56" fill="none" stroke="#fde68a" stroke-width="3.6" stroke-linecap="round"/>' +
          '<ellipse cx="40" cy="55" rx="6" ry="4" fill="#9a6324"/>' +
          '<circle cx="29" cy="57" r="2.6" fill="#22c55e"/>' +
          '<circle cx="51" cy="55" r="2.6" fill="#22c55e"/>' +
          '<rect x="26" y="69" width="28" height="4" rx="2" fill="#fed7aa"/>'
        );

      case 'm_sushi':
        return (
          '<rect x="12" y="60" width="56" height="22" rx="4" fill="#92400e" stroke="#451a03" stroke-width="1.6"/>' +
          '<rect x="16" y="64" width="48" height="14" rx="2" fill="#d97706" opacity="0.45"/>' +
          // 貫1（マグロ）
          '<rect x="16" y="47" width="20" height="13" rx="5" fill="#ffffff" stroke="#cbd5e1" stroke-width="1.3"/>' +
          '<path d="M14 50 Q26 39 38 50 L36 55 Q26 52 16 55 Z" fill="#e11d48" stroke="#881337" stroke-width="1.3"/>' +
          // 貫2（ハマチ/タイ）
          '<rect x="44" y="47" width="20" height="13" rx="5" fill="#ffffff" stroke="#cbd5e1" stroke-width="1.3"/>' +
          '<path d="M42 50 Q54 39 66 50 L64 55 Q54 52 44 55 Z" fill="#fb923c" stroke="#9a3412" stroke-width="1.3"/>' +
          '<path d="M48 47 L56 49 M55 44 L61 48" stroke="#fed7aa" stroke-width="1.4" stroke-linecap="round"/>' +
          // 貫3（玉子/大葉）
          '<circle cx="40" cy="39" r="3" fill="#22c55e"/>' +
          '<rect x="27" y="34" width="26" height="8" rx="4" fill="#facc15" stroke="#a16207" stroke-width="1.2"/>' +
          '<rect x="37" y="33" width="6" height="10" fill="#1e293b"/>'
        );

      case 'm_iseebi':
        return (
          '<defs>' +
            '<radialGradient id="sd-ie-bg" cx="50%" cy="38%" r="65%">' +
              '<stop offset="0%" stop-color="#fef08a"/>' +
              '<stop offset="65%" stop-color="#fb923c"/>' +
              '<stop offset="100%" stop-color="#dc2626"/>' +
            '</radialGradient>' +
          '</defs>' +
          // 東九州伊勢えび海道イメージの華やかな金色〜朱色の背景
          '<rect x="9" y="28" width="62" height="62" rx="4" fill="url(#sd-ie-bg)"/>' +
          // 笹の葉（左奥・右奥）
          '<path d="M9 50 Q22 44 36 58 L9 64 Z" fill="#15803d"/>' +
          '<path d="M71 42 Q56 48 48 64 L71 60 Z" fill="#166534"/>' +
          // 黒い器（活き造り皿）
          '<ellipse cx="40" cy="76" rx="31" ry="15" fill="#1e293b" stroke="#0f172a" stroke-width="1.5"/>' +
          '<ellipse cx="40" cy="75" rx="28" ry="12" fill="#334155"/>' +
          // ツマ（大根の千切り）
          '<ellipse cx="46" cy="72" rx="16" ry="7" fill="#f8fafc" opacity="0.88"/>' +
          // 伊勢海老の長い触角（斜め上へ華麗に）
          '<path d="M27 50 Q20 38 14 31" fill="none" stroke="#7f1d1d" stroke-width="2.2" stroke-linecap="round"/>' +
          '<path d="M32 48 Q45 36 66 32" fill="none" stroke="#7f1d1d" stroke-width="2.2" stroke-linecap="round"/>' +
          // 伊勢海老の脚（殻の横に添える）
          '<path d="M24 58 L15 64 M26 62 L18 69 M38 51 L43 44" stroke="#991b1b" stroke-width="2" stroke-linecap="round"/>' +
          // 伊勢海老の頭・殻（斜め構図・えんじ赤＋艶ハイライト）
          '<g transform="translate(33,57) rotate(-32)">' +
            '<path d="M-11 -9 L10 -11 L13 10 L-9 10 Z" fill="#991b1b" stroke="#450a0a" stroke-width="1.5" stroke-linejoin="round"/>' +
            '<path d="M-8 -5 L6 -6 M-7 0 L7 -1 M-6 5 L8 4" stroke="#f87171" stroke-width="1.3" stroke-linecap="round" opacity="0.7"/>' +
            '<circle cx="-5" cy="-10" r="2" fill="#0f172a"/>' +
            '<circle cx="4" cy="-11" r="2" fill="#0f172a"/>' +
          '</g>' +
          // 紫の飾り花（桔梗）
          '<circle cx="57" cy="57" r="5" fill="#7c3aed"/>' +
          '<circle cx="57" cy="57" r="1.6" fill="#fef08a"/>' +
          // 主役：ぷりぷりの白い活き造り刺身
          '<path d="M36 68 Q44 58 55 64 Q64 68 58 76 Q46 81 36 74 Z" fill="#f8fafc" stroke="#cbd5e1" stroke-width="1.3"/>' +
          '<ellipse cx="45" cy="69" rx="7" ry="4.5" transform="rotate(-15 45 69)" fill="#ffffff" stroke="#fecaca" stroke-width="1"/>' +
          '<ellipse cx="54" cy="72" rx="6.5" ry="4.2" transform="rotate(14 54 72)" fill="#fff1f2" stroke="#fca5a5" stroke-width="0.9"/>' +
          // 紅葉の添え飾り
          '<polygon points="40,80 43,75 45,80 50,79 46,83 47,87 42,84 37,86" fill="#ea580c"/>' +
          // 大分のかぼす（丸ごと1個＋断面スライス1個）
          '<circle cx="18" cy="76" r="8" fill="#4d7c0f" stroke="#1a2e05" stroke-width="1.4"/>' +
          '<circle cx="16" cy="73" r="2" fill="#a3e635" opacity="0.65"/>' +
          '<circle cx="30" cy="79" r="7.5" fill="#65a30d" stroke="#1a2e05" stroke-width="1.2"/>' +
          '<circle cx="30" cy="79" r="5.5" fill="#fef9c3"/>' +
          '<path d="M30 73.5 V84.5 M24.5 79 H35.5 M26.1 75.1 L33.9 82.9 M33.9 75.1 L26.1 82.9" stroke="#84cc16" stroke-width="0.9"/>'
        );

      case 'm_ramen':
        return (
          '<path d="M31 44 Q28 38 32 32 M42 42 Q39 36 43 30 M52 44 Q49 39 53 33" fill="none" stroke="#b45309" stroke-width="2" stroke-linecap="round" opacity="0.7"/>' +
          '<path d="M12 54 Q15 86 40 86 Q65 86 68 54 Z" fill="#1f2937" stroke="#0f172a" stroke-width="2"/>' +
          '<path d="M18 65 Q40 72 62 65" fill="none" stroke="#f59e0b" stroke-width="3"/>' +
          '<ellipse cx="40" cy="54" rx="27" ry="8" fill="#d97706" stroke="#78350f" stroke-width="2"/>' +
          '<path d="M18 55 Q27 50 38 55 Q49 50 61 55" fill="none" stroke="#fef08a" stroke-width="3.6" stroke-linecap="round"/>' +
          // チャーシュー・ねぎ・もやし・海苔
          '<ellipse cx="29" cy="53" rx="6" ry="3.8" fill="#9a3412" stroke="#431407" stroke-width="1.2"/>' +
          '<ellipse cx="52" cy="52" rx="5.5" ry="3.5" fill="#fef9c3" stroke="#ca8a04" stroke-width="1.1"/>' +
          '<circle cx="41" cy="56" r="2.2" fill="#22c55e"/>' +
          '<circle cx="36" cy="57" r="1.8" fill="#22c55e"/>' +
          '<rect x="52" y="38" width="10" height="12" rx="1" fill="#14532d" transform="rotate(14 57 44)"/>'
        );

      case 'm_kabosuburi':
        return (
          '<rect x="9" y="64" width="62" height="24" rx="4" fill="#d9f99d" opacity="0.65"/>' +
          // ブリのシルエット
          '<path d="M15 56 Q34 38 59 54 L68 46 L65 56 L68 66 L59 58 Q34 74 15 56 Z" fill="#64748b" stroke="#1e293b" stroke-width="1.8" stroke-linejoin="round"/>' +
          '<path d="M16 56 Q34 65 58 58 Q36 53 16 56 Z" fill="#f8fafc" opacity="0.9"/>' +
          '<path d="M22 52 Q36 47 54 53" fill="none" stroke="#facc15" stroke-width="2.5" stroke-linecap="round"/>' +
          '<circle cx="24" cy="54" r="2.2" fill="#0f172a"/>' +
          // かぼす（左下に大きく）
          '<circle cx="28" cy="74" r="11" fill="#65a30d" stroke="#365314" stroke-width="1.8"/>' +
          '<circle cx="28" cy="74" r="7.8" fill="#d9f99d"/>' +
          '<line x1="28" y1="66.2" x2="28" y2="81.8" stroke="#65a30d" stroke-width="1.2"/>' +
          '<line x1="20.2" y1="74" x2="35.8" y2="74" stroke="#65a30d" stroke-width="1.2"/>' +
          '<circle cx="52" cy="75" r="7.5" fill="#4d7c0f" stroke="#365314" stroke-width="1.5"/>' +
          '<ellipse cx="56" cy="67" rx="4.5" ry="2.2" transform="rotate(-25 56 67)" fill="#84cc16"/>'
        );

      case 'm_kaisendon':
        return (
          '<path d="M12 58 Q15 86 40 86 Q65 86 68 58 Z" fill="#0369a1" stroke="#0c4a6e" stroke-width="2"/>' +
          '<ellipse cx="40" cy="58" rx="27" ry="8" fill="#f8fafc" stroke="#0c4a6e" stroke-width="2"/>' +
          // 刺し身盛り合わせ
          '<ellipse cx="26" cy="51" rx="9" ry="5" transform="rotate(-22 26 51)" fill="#f43f5e" stroke="#881337" stroke-width="1.2"/>' +
          '<ellipse cx="42" cy="48" rx="9.5" ry="5.5" transform="rotate(-6 42 48)" fill="#fb923c" stroke="#9a3412" stroke-width="1.2"/>' +
          '<ellipse cx="56" cy="52" rx="8.5" ry="5" transform="rotate(20 56 52)" fill="#fef08a" stroke="#a16207" stroke-width="1.2"/>' +
          // いくら粒
          '<circle cx="32" cy="55" r="2.8" fill="#ea580c"/>' +
          '<circle cx="38" cy="56" r="2.8" fill="#f97316"/>' +
          '<circle cx="44" cy="55" r="2.8" fill="#ea580c"/>' +
          '<circle cx="35" cy="52" r="2.6" fill="#f97316"/>' +
          // しそ葉
          '<path d="M18 46 Q21 36 29 41 Z" fill="#22c55e"/>'
        );

      case 's_oshima':
        return (
          '<rect x="9" y="28" width="62" height="34" rx="3" fill="#dbeafe"/>' +
          '<rect x="9" y="58" width="62" height="32" rx="4" fill="#1d4ed8"/>' +
          // 左：鶴見半島
          '<path d="M9 62 L24 44 L36 56 L36 64 L9 64 Z" fill="#15803d"/>' +
          // 右：大島
          '<path d="M46 64 L48 52 L60 40 L71 52 L71 64 Z" fill="#166534"/>' +
          // 元の間海峡（段差のある急流の白波）
          '<path d="M35 62 L47 62" stroke="#ffffff" stroke-width="3.2" stroke-linecap="round"/>' +
          '<path d="M34 68 Q41 64 48 69 Q54 73 60 70" fill="none" stroke="#bfdbfe" stroke-width="2.4" stroke-linecap="round"/>' +
          '<path d="M22 76 Q38 71 54 77 Q62 79 68 76" fill="none" stroke="#93c5fd" stroke-width="2" stroke-linecap="round"/>' +
          '<path d="M16 83 Q34 80 50 84" fill="none" stroke="#eff6ff" stroke-width="1.8" stroke-linecap="round"/>'
        );

      case 's_mizunoko':
        return (
          '<defs>' +
            '<linearGradient id="sd-mz-sky" x1="0" y1="0" x2="0" y2="1">' +
              '<stop offset="0%" stop-color="#93c5fd"/>' +
              '<stop offset="100%" stop-color="#e0f2fe"/>' +
            '</linearGradient>' +
          '</defs>' +
          '<rect x="9" y="28" width="62" height="50" rx="3" fill="url(#sd-mz-sky)"/>' +
          '<rect x="9" y="76" width="62" height="14" rx="4" fill="#1d4ed8"/>' +
          '<path d="M9 82 Q24 78 39 82 Q55 86 71 81" fill="none" stroke="#bfdbfe" stroke-width="1.8"/>' +
          // 岩礁の島
          '<path d="M10 81 L18 68 L30 66 L54 66 L64 73 L71 81 Z" fill="#8b7355" stroke="#4a3728" stroke-width="1"/>' +
          '<path d="M14 81 L22 71 L38 72 L56 71 L68 81 Z" fill="#a08968" opacity="0.75"/>' +
          // 白い付属舎・コンクリート基礎階段
          '<rect x="26" y="55" width="14" height="12" rx="1" fill="#f8fafc" stroke="#64748b" stroke-width="1"/>' +
          '<polygon points="34,67 44,67 46,81 30,81" fill="#cbd5e1" stroke="#475569" stroke-width="1"/>' +
          // 象徴的な白黒ストライプ灯台
          '<polygon points="37,66 49,66 46,35 40,35" fill="#ffffff" stroke="#0f172a" stroke-width="1.3"/>' +
          '<rect x="38.5" y="42.5" width="9" height="6.2" fill="#0f172a"/>' +
          '<rect x="37.5" y="55" width="11" height="6.2" fill="#0f172a"/>' +
          '<rect x="39.5" y="31.5" width="7" height="3.8" fill="#cbd5e1" stroke="#0f172a" stroke-width="1"/>' +
          '<path d="M39 31.5 Q43 27 47 31.5 Z" fill="#f8fafc" stroke="#0f172a" stroke-width="1"/>'
        );

      case 's_fukashima':
        return (
          '<rect x="9" y="28" width="62" height="30" rx="3" fill="#bae6fd"/>' +
          '<rect x="9" y="56" width="62" height="34" rx="4" fill="#0ea5e9"/>' +
          // 遠くの深島
          '<path d="M12 58 Q28 42 48 48 Q60 51 69 58 Z" fill="#15803d"/>' +
          '<path d="M10 66 Q26 62 42 66 Q58 70 70 65" fill="none" stroke="#e0f2fe" stroke-width="1.8"/>' +
          // 砂浜・桟橋
          '<path d="M9 90 L9 74 Q40 69 71 74 L71 90 Z" fill="#fde68a"/>' +
          // 深島の猫（お座りシルエット・茶トラ風）
          '<polygon points="21,62 24,55 28,60" fill="#fb923c" stroke="#7c2d12" stroke-width="1"/>' +
          '<polygon points="31,60 35,55 37,62" fill="#fb923c" stroke="#7c2d12" stroke-width="1"/>' +
          '<circle cx="29" cy="65" r="8" fill="#fdba74" stroke="#7c2d12" stroke-width="1.2"/>' +
          '<ellipse cx="29" cy="79" rx="9" ry="9" fill="#fb923c" stroke="#7c2d12" stroke-width="1.2"/>' +
          '<path d="M36 81 Q43 79 42 73" fill="none" stroke="#ea580c" stroke-width="3" stroke-linecap="round"/>' +
          '<circle cx="26" cy="64" r="1.2" fill="#1f2937"/>' +
          '<circle cx="32" cy="64" r="1.2" fill="#1f2937"/>' +
          '<path d="M27 67 Q29 69 31 67" fill="none" stroke="#7c2d12" stroke-width="1"/>' +
          // 深島みその木樽
          '<rect x="49" y="68" width="16" height="17" rx="3" fill="#b45309" stroke="#451a03" stroke-width="1.3"/>' +
          '<ellipse cx="57" cy="68" rx="8" ry="3" fill="#d97706" stroke="#451a03" stroke-width="1.2"/>' +
          '<line x1="49" y1="74" x2="65" y2="74" stroke="#451a03" stroke-width="1.2"/>' +
          '<line x1="49" y1="80" x2="65" y2="80" stroke="#451a03" stroke-width="1.2"/>' +
          '<rect x="52" y="75" width="10" height="4.5" rx="1" fill="#fef3c7"/>'
        );

      case 's_yakatajima':
        return (
          '<rect x="9" y="28" width="62" height="26" rx="3" fill="#dbeafe"/>' +
          '<ellipse cx="26" cy="36" rx="11" ry="4" fill="#ffffff" opacity="0.85"/>' +
          '<ellipse cx="55" cy="38" rx="13" ry="4.5" fill="#ffffff" opacity="0.8"/>' +
          // 屋形島・岬
          '<path d="M9 56 L9 36 Q26 42 36 56 Z" fill="#14532d"/>' +
          '<path d="M44 56 Q56 44 71 50 L71 56 Z" fill="#166534"/>' +
          // 海と波打ち際
          '<rect x="9" y="54" width="62" height="13" fill="#0ea5e9"/>' +
          '<path d="M9 65 Q28 60 46 66 Q60 69 71 64 L71 71 L9 71 Z" fill="#e0f2fe"/>' +
          // 砂浜
          '<rect x="9" y="67" width="62" height="23" rx="4" fill="#e7d3a7"/>' +
          // カラフルなヒオウギ貝たち
          '<path d="M18 82 L26 75 L31 82 Z" fill="#f97316" stroke="#9a3412" stroke-width="0.9"/>' +
          '<ellipse cx="25" cy="80" rx="6.5" ry="4" fill="#fb923c" stroke="#9a3412" stroke-width="1"/>' +
          '<ellipse cx="44" cy="81" rx="7.5" ry="4.5" fill="#f97316" stroke="#9a3412" stroke-width="1"/>' +
          '<ellipse cx="56" cy="79" rx="6.8" ry="3.8" fill="#a855f7" stroke="#581c87" stroke-width="1"/>' +
          '<ellipse cx="34" cy="73" rx="4.5" ry="2.6" fill="#facc15" stroke="#854d0e" stroke-width="0.9"/>' +
          '<ellipse cx="50" cy="72" rx="4.2" ry="2.4" fill="#ec4899" stroke="#831843" stroke-width="0.8"/>' +
          '<ellipse cx="64" cy="84" rx="5.5" ry="3.2" fill="#fb923c" stroke="#9a3412" stroke-width="0.9"/>' +
          '<ellipse cx="16" cy="75" rx="4" ry="2.3" fill="#fde047" stroke="#854d0e" stroke-width="0.8"/>'
        );

      case 's_oshimaisland':
        return (
          '<defs>' +
            '<linearGradient id="sd-os-sea" x1="0" y1="0" x2="0" y2="1">' +
              '<stop offset="0%" stop-color="#0284c7"/>' +
              '<stop offset="100%" stop-color="#0c4a6e"/>' +
            '</linearGradient>' +
          '</defs>' +
          '<rect x="9" y="28" width="62" height="28" rx="3" fill="#e0f2fe"/>' +
          '<rect x="9" y="54" width="62" height="36" rx="4" fill="url(#sd-os-sea)"/>' +
          // 象徴的な海食洞のアーチ（添付2枚目）
          '<path d="M9 56 L9 43 Q28 36 46 43 Q56 47 59 56 L47 56 Q44 48 39 56 Z" fill="#6b5e4c" stroke="#3f362a" stroke-width="1"/>' +
          '<path d="M9 49 Q26 39 45 45 L42 50 Q27 45 9 53 Z" fill="#15803d"/>' +
          // 右遠方の島影
          '<path d="M54 55 Q62 49 71 53 L71 56 L54 56 Z" fill="#3b82f6" opacity="0.45"/>' +
          // 航路標識ブイ（添付3枚目）
          '<rect x="19" y="69" width="6" height="4" fill="#1e293b"/>' +
          '<rect x="21" y="60" width="2" height="9" fill="#dc2626"/>' +
          '<circle cx="22" cy="59" r="1.8" fill="#f87171"/>' +
          // 海のきらめき
          '<path d="M30 66 Q44 63 58 67" fill="none" stroke="#bae6fd" stroke-width="1.8" stroke-linecap="round"/>' +
          '<path d="M14 78 Q34 74 52 79 Q62 81 69 78" fill="none" stroke="#7dd3fc" stroke-width="2" stroke-linecap="round"/>'
        );

      case 's_hikodake':
        return (
          '<defs>' +
            '<linearGradient id="sd-hk-sky" x1="0" y1="0" x2="0" y2="1">' +
              '<stop offset="0%" stop-color="#cbd5e1"/>' +
              '<stop offset="100%" stop-color="#f1f5f9"/>' +
            '</linearGradient>' +
            '<linearGradient id="sd-hk-bay" x1="0" y1="0" x2="0" y2="1">' +
              '<stop offset="0%" stop-color="#94a3b8"/>' +
              '<stop offset="100%" stop-color="#e2e8f0"/>' +
            '</linearGradient>' +
          '</defs>' +
          '<rect x="9" y="28" width="62" height="24" rx="3" fill="url(#sd-hk-sky)"/>' +
          '<ellipse cx="28" cy="39" rx="16" ry="4" fill="#ffffff" opacity="0.8"/>' +
          '<ellipse cx="55" cy="37" rx="14" ry="3.5" fill="#ffffff" opacity="0.75"/>' +
          // 光るリアス式の佐伯湾
          '<rect x="9" y="49" width="62" height="25" fill="url(#sd-hk-bay)"/>' +
          '<ellipse cx="48" cy="60" rx="14" ry="4" fill="#ffffff" opacity="0.65"/>' +
          // 幾重にも重なる半島・島影
          '<path d="M9 56 Q22 48 36 53 Q50 56 64 51 L71 54 L71 58 L9 58 Z" fill="#475569" opacity="0.8"/>' +
          '<path d="M12 63 Q26 56 42 61 Q54 65 62 59 L62 66 L12 66 Z" fill="#334155"/>' +
          // 手前の深い山林
          '<path d="M9 90 L9 67 Q22 61 36 70 Q52 74 71 66 L71 90 Z" fill="#1e293b"/>' +
          '<path d="M18 76 L23 62 L28 76 Z" fill="#0f172a"/>' +
          '<path d="M9 82 L14 69 L19 82 Z" fill="#0f172a"/>'
        );

      case 's_shakumasan':
        return (
          '<defs>' +
            '<linearGradient id="sd-sk-sky" x1="0" y1="0" x2="0" y2="1">' +
              '<stop offset="0%" stop-color="#2563eb"/>' +
              '<stop offset="100%" stop-color="#93c5fd"/>' +
            '</linearGradient>' +
          '</defs>' +
          '<rect x="9" y="28" width="62" height="25" rx="3" fill="url(#sd-sk-sky)"/>' +
          // 青い海と島々
          '<rect x="9" y="49" width="62" height="17" fill="#0284c7"/>' +
          '<path d="M9 54 Q28 45 48 51 Q60 53 71 49 L71 56 L9 56 Z" fill="#15803d" opacity="0.85"/>' +
          '<rect x="44" y="55" width="7" height="5" fill="#f8fafc"/>' +
          '<rect x="46" y="52" width="2" height="4" fill="#ef4444"/>' +
          // 緑の山並み
          '<path d="M9 90 L9 60 Q28 56 48 64 Q60 66 71 60 L71 90 Z" fill="#166534"/>' +
          '<path d="M9 90 L9 69 Q30 66 48 73 Q60 76 71 71 L71 90 Z" fill="#15803d"/>' +
          // 特徴的な法面（台形の擁壁）と高速道路の高架橋
          '<polygon points="34,79 41,69 47,79" fill="#d6c7b2" stroke="#78716c" stroke-width="0.9"/>' +
          '<path d="M9 79 Q26 78 41 79 Q56 80 71 75" fill="none" stroke="#f8fafc" stroke-width="3.2" stroke-linecap="round"/>' +
          '<path d="M9 79 Q26 78 41 79 Q56 80 71 75" fill="none" stroke="#94a3b8" stroke-width="0.9"/>' +
          '<line x1="20" y1="79" x2="20" y2="85" stroke="#cbd5e1" stroke-width="1.6"/>' +
          '<line x1="58" y1="78" x2="58" y2="85" stroke="#cbd5e1" stroke-width="1.6"/>'
        );

      case 's_motogoesan':
        return (
          '<defs>' +
            '<linearGradient id="sd-mg-sky" x1="0" y1="0" x2="0" y2="1">' +
              '<stop offset="0%" stop-color="#93c5fd"/>' +
              '<stop offset="100%" stop-color="#e0f2fe"/>' +
            '</linearGradient>' +
          '</defs>' +
          '<rect x="9" y="28" width="62" height="22" rx="3" fill="url(#sd-mg-sky)"/>' +
          // 広大な豊後水道
          '<rect x="9" y="47" width="62" height="22" fill="#38bdf8"/>' +
          '<path d="M9 52 Q22 45 34 51 L9 54 Z" fill="#1e3a8a" opacity="0.55"/>' +
          '<ellipse cx="56" cy="53" rx="6" ry="2.8" fill="#475569" opacity="0.65"/>' +
          '<ellipse cx="63" cy="58" rx="7" ry="3" fill="#334155" opacity="0.7"/>' +
          // 山頂の草地
          '<path d="M9 90 L9 64 Q40 60 71 65 L71 90 Z" fill="#a3a380"/>' +
          '<circle cx="19" cy="60" r="8" fill="#166534"/>' +
          // 前景の御影石「元越山」石碑
          '<polygon points="18,68 62,68 67,89 13,89" fill="#e2e8f0" stroke="#475569" stroke-width="1.4"/>' +
          '<text x="54" y="75" font-family="serif" font-size="6.5" font-weight="900" fill="#1e293b" text-anchor="middle">元越山</text>' +
          '<line x1="46" y1="71" x2="46" y2="85" stroke="#64748b" stroke-width="0.9"/>' +
          '<line x1="40" y1="71" x2="40" y2="86" stroke="#64748b" stroke-width="0.9"/>' +
          '<line x1="34" y1="72" x2="34" y2="86" stroke="#64748b" stroke-width="0.9"/>' +
          '<line x1="28" y1="72" x2="28" y2="85" stroke="#64748b" stroke-width="0.9"/>' +
          '<line x1="22" y1="73" x2="22" y2="84" stroke="#64748b" stroke-width="0.9"/>'
        );

      case 's_haitatesan':
        return (
          '<defs>' +
            '<linearGradient id="sd-ht-sky" x1="0" y1="0" x2="0" y2="1">' +
              '<stop offset="0%" stop-color="#bae6fd"/>' +
              '<stop offset="100%" stop-color="#fef9c3"/>' +
            '</linearGradient>' +
          '</defs>' +
          '<rect x="9" y="28" width="62" height="62" rx="4" fill="url(#sd-ht-sky)"/>' +
          '<ellipse cx="22" cy="40" rx="12" ry="4" fill="#ffffff" opacity="0.85"/>' +
          '<ellipse cx="58" cy="43" rx="11" ry="3.8" fill="#ffffff" opacity="0.8"/>' +
          // 佩楯山の堂々とした稜線
          '<path d="M9 76 L26 52 L40 42 L55 54 L71 72 L71 90 L9 90 Z" fill="#15803d"/>' +
          // 山頂の電波塔シルエット
          '<line x1="40" y1="42" x2="40" y2="33" stroke="#1e293b" stroke-width="1.6"/>' +
          '<line x1="37" y1="36" x2="43" y2="36" stroke="#1e293b" stroke-width="1.2"/>' +
          '<circle cx="40" cy="32.5" r="1.4" fill="#dc2626"/>' +
          // 朝霧と本匠の深い谷
          '<ellipse cx="28" cy="68" rx="18" ry="4.5" fill="#ffffff" opacity="0.55"/>' +
          '<ellipse cx="54" cy="70" rx="16" ry="4" fill="#ffffff" opacity="0.5"/>' +
          '<path d="M9 90 L9 74 Q30 68 48 76 Q62 80 71 74 L71 90 Z" fill="#166534"/>' +
          '<path d="M9 84 Q28 79 44 85 Q58 88 71 83" fill="none" stroke="#38bdf8" stroke-width="3" stroke-linecap="round"/>'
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
          '<rect x="9" y="28" width="62" height="30" rx="3" fill="url(#sd-wb-sky)"/>' +
          '<circle cx="40" cy="52" r="10" fill="#ffd166" opacity="0.9"/>' +
          '<rect x="9" y="54" width="62" height="36" rx="4" fill="url(#sd-wb-sea)"/>' +
          '<path d="M9 56 L22 49 L30 58 L9 61 Z" fill="#1b4332"/>' +
          '<path d="M71 56 L58 49 L50 58 L71 61 Z" fill="#2d6a4f"/>' +
          '<path d="M12 66 Q26 61 40 66 Q54 71 68 65" fill="none" stroke="#caf0f8" stroke-width="2.4" stroke-linecap="round"/>' +
          '<path d="M14 75 Q28 70 42 75 Q56 80 67 74" fill="none" stroke="#90e0ef" stroke-width="2.2" stroke-linecap="round"/>' +
          '<path d="M18 84 Q34 79 48 84 Q58 87 65 83" fill="none" stroke="#48cae4" stroke-width="1.8" stroke-linecap="round"/>' +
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
          '<rect x="9" y="28" width="62" height="62" rx="4" fill="url(#sd-ws-sky)"/>' +
          '<path d="M9 76 L24 47 L38 66 L55 44 L71 72 L71 90 L9 90 Z" fill="#52796f" opacity="0.85"/>' +
          '<path d="M55 44 L61 60 L53 64 L50 54 Z" fill="#d8cfc2" opacity="0.8"/>' +
          '<path d="M24 47 L28 58 L21 62 Z" fill="#e6ddd0" opacity="0.7"/>' +
          '<ellipse cx="26" cy="70" rx="18" ry="5" fill="#ffffff" opacity="0.8"/>' +
          '<ellipse cx="55" cy="72" rx="17" ry="4.5" fill="#ffffff" opacity="0.78"/>' +
          '<path d="M9 90 L9 74 L22 65 L39 77 L56 66 L71 76 L71 90 Z" fill="url(#sd-ws-mtn)"/>' +
          '<path d="M16 40 Q19 37 22 40 Q25 37 28 40" fill="none" stroke="#1b4332" stroke-width="1.5" stroke-linecap="round"/>' +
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
          '<path d="M9 63 Q28 54 46 62 Q60 66 71 58 L71 90 L9 90 Z" fill="#95d5b2" opacity="0.65"/>' +
          '<path d="M9 69 Q24 58 40 67 Q56 76 71 63 L71 89 Q71 91 68 91 L12 91 Q9 91 9 89 Z" fill="url(#sd-wr-riv)"/>' +
          '<path d="M9 76 Q26 66 42 75 Q56 82 71 71" fill="none" stroke="#e1f5fe" stroke-width="2.4" stroke-linecap="round"/>' +
          '<polygon points="40,29 44.5,41 57.5,42 47.2,50 50.8,63 40,55.5 29.2,63 32.8,50 22.5,42 35.5,41" fill="url(#sd-wr-gold)" stroke="#7c5200" stroke-width="1.6" stroke-linejoin="round"/>' +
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
    var fontSize = label.length >= 6 ? '10.0' : label.length === 5 ? '11.3' : label.length >= 3 ? '12.6' : '15.2';
    var frameColor = info.color;
    var headerBg = info.color;
    var textColor = info.isWild ? '#3a2400' : '#ffffff';
    var footLabel = info.isWild ? 'オールマイティ' : (info.category === 'region' ? '' : info.catLabel);

    return (
      '<svg class="tile-svg" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 104" aria-hidden="true">' +
        '<rect x="1.5" y="1.5" width="77" height="101" rx="9" fill="' + info.bg + '" stroke="' + frameColor + '" stroke-width="3.2"/>' +
        '<rect x="5" y="5" width="70" height="20" rx="5" fill="' + headerBg + '"/>' +
        '<text x="40" y="19.6" text-anchor="middle" font-family="sans-serif" font-size="' + fontSize + '" font-weight="800" fill="' + textColor + '">' + label + '</text>' +
        buildIllustration(info.id) +
        (footLabel
          ? '<rect x="5" y="92" width="70" height="7" rx="3" fill="' + frameColor + '" opacity="0.24"/>' +
            '<text x="40" y="97.8" text-anchor="middle" font-family="sans-serif" font-size="6.2" font-weight="800" fill="' + (info.isWild ? '#7c5200' : info.dark) + '">' + footLabel + '</text>'
          : '<rect x="5" y="94" width="70" height="5" rx="2.5" fill="' + frameColor + '" opacity="0.18"/>'
        ) +
      '</svg>'
    );
  }

  function getTileBackSvg() {
    return (
      '<svg class="tile-svg tile-back-svg" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 104" aria-hidden="true">' +
        '<rect x="1.5" y="1.5" width="77" height="101" rx="9" fill="#186049" stroke="#e2c060" stroke-width="3"/>' +
        '<rect x="7" y="7" width="66" height="90" rx="6" fill="#0f4736" stroke="#c9a959" stroke-width="1.5" opacity="0.95"/>' +
        '<rect x="10" y="37" width="60" height="30" rx="15" fill="none" stroke="#e2c060" stroke-width="1.8" opacity="0.8"/>' +
        '<text x="40" y="57.5" text-anchor="middle" font-family="sans-serif" font-size="16.5" font-weight="900" fill="#f7e08a" letter-spacing="1">さいき</text>' +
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
    el.setAttribute('aria-label', info.name + (info.isWild ? '（オールマイティ）' : '（' + info.catLabel + '）'));

    var photoPath = getPhotoPath(info.id);
    if (photoPath) {
      el.classList.add('is-photo-card');
      el.style.setProperty('--tile-accent', info.color);
      el.style.setProperty('--tile-dark', info.dark);
      el.style.setProperty('--tile-bg', info.bg);

      var label = info.tileLabel || info.name;
      var head = document.createElement('div');
      head.className = 'tile-card-head';
      head.textContent = label;
      if (label.length >= 6) head.classList.add('is-long');

      var media = document.createElement('div');
      media.className = 'tile-card-media';
      var img = document.createElement('img');
      img.className = 'tile-photo';
      img.src = photoPath;
      img.alt = info.name;
      img.draggable = false;
      img.addEventListener('error', function () {
        el.classList.remove('is-photo-card');
        el.innerHTML = getTileSvg(info.id);
      }, { once: true });
      media.appendChild(img);

      var foot = document.createElement('div');
      foot.className = 'tile-card-foot';
      foot.textContent = info.catLabel;

      el.appendChild(head);
      el.appendChild(media);
      el.appendChild(foot);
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

  function shuffle(arr) {
    var out = arr.slice();
    for (var j = out.length - 1; j > 0; j--) {
      var r = Math.floor(Math.random() * (j + 1));
      var tmp = out[j];
      out[j] = out[r];
      out[r] = tmp;
    }
    return out;
  }

  function buildDeck(config) {
    // config: number (legacy wildCount) OR { tileIds, copies, wildCount }
    var tileIds;
    var copies;
    var wc;

    if (config && typeof config === 'object') {
      tileIds = Array.isArray(config.tileIds) && config.tileIds.length >= 9
        ? config.tileIds.slice()
        : DECK_PRESETS.random18.tileIds.slice();
      copies = Number(config.copies);
      if (!Number.isFinite(copies) || copies < 4) copies = 5;
      if (copies > 9) copies = 9;
      wc = Number(config.wildCount);
      if (!Number.isFinite(wc) || wc < 0) wc = 2;
      if (wc > 3) wc = 3;
    } else {
      tileIds = REGION_IDS.slice();
      copies = 9;
      wc = Number(config);
      if (!Number.isFinite(wc) || wc < 0) wc = 3;
      if (wc > 3) wc = 3;
    }

    var deck = [];
    for (var i = 0; i < tileIds.length; i++) {
      var id = tileIds[i];
      if (!TILE_MAP[id] || isWildTile(id)) continue;
      for (var c = 0; c < copies; c++) {
        deck.push(id);
      }
    }

    var wildPool = shuffle(WILD_IDS);
    for (var w = 0; w < wc; w++) {
      deck.push(wildPool[w]);
    }

    return shuffle(deck);
  }

  function sortHand(tileIds) {
    return tileIds.slice().sort(function (a, b) {
      return (SORT_ORDER[a] ?? 99) - (SORT_ORDER[b] ?? 99);
    });
  }

  NS.Tiles = {
    REGIONS: REGIONS,
    MEIBUTSU_TILES: MEIBUTSU_TILES,
    MEISHO_TILES: MEISHO_TILES,
    WILD_TILES: WILD_TILES,
    WILD_TILE: WILD_TILE,
    NORMAL_TILES: NORMAL_TILES,
    ALL_TILES: ALL_TILES,
    REGION_IDS: REGION_IDS,
    MEIBUTSU_IDS: MEIBUTSU_IDS,
    MEISHO_IDS: MEISHO_IDS,
    NORMAL_IDS: NORMAL_IDS,
    WILD_IDS: WILD_IDS,
    DECK_PRESETS: DECK_PRESETS,
    isWildTile: isWildTile,
    isRegionTile: isRegionTile,
    isMeibutsuTile: isMeibutsuTile,
    isMeishoTile: isMeishoTile,
    getTileInfo: getTileInfo,
    getTileSvg: getTileSvg,
    getTileBackSvg: getTileBackSvg,
    createTileNode: createTileNode,
    pickRandomTileIds: pickRandomTileIds,
    buildDeck: buildDeck,
    sortHand: sortHand
  };
})(window);
