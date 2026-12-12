/* KUKU QUEST - RPG Classes, Spells, 9 Areas (Hiragana) & Infinity Castle Bosses */
(function (global) {
  'use strict';

  const HERO_CLASSES = [
    {
      id: 'hero',
      name: 'ゆうしゃ',
      spriteKey: 'hero',
      desc: 'バランスがよい オールラウンダー',
      hpBonus: 0,
      mpBonus: 0,
      atkBonus: 0,
      critBonus: 0
    },
    {
      id: 'knight',
      name: 'せんし',
      spriteKey: 'knight',
      desc: 'HPと こうげきが たかい！',
      hpBonus: 14,
      mpBonus: -2,
      atkBonus: 4,
      critBonus: 0
    },
    {
      id: 'mage',
      name: 'まどうし',
      spriteKey: 'mage',
      desc: 'MPが おおく じゅもんが とくい！',
      hpBonus: -4,
      mpBonus: 10,
      atkBonus: 0,
      critBonus: 0.2
    },
    {
      id: 'thief',
      name: 'とうぞく',
      spriteKey: 'thief',
      desc: 'かいしんが でやすい スピードスター！',
      hpBonus: -2,
      mpBonus: 2,
      atkBonus: 1,
      critBonus: 0.7
    }
  ];

  const SPELLS = [
    {
      id: 'heal',
      name: 'いやしの ひかり',
      mpCost: 4,
      desc: 'HPを 30 かいふく'
    },
    {
      id: 'timestop',
      name: 'とけいの まほう',
      mpCost: 5,
      desc: 'じかんを のばす！'
    },
    {
      id: 'flare',
      name: 'くくフレア',
      mpCost: 6,
      desc: 'ぜんたいに すうじの ひかり！'
    }
  ];

  const SHOP_ITEMS = [
    {
      id: 'herb',
      name: '🌿 やくそう',
      basePrice: 35,
      stepPrice: 0,
      maxLevel: 9,
      kind: 'consumable',
      desc: 'HPを 25 かいふくする どうぐ'
    },
    {
      id: 'mppot',
      name: '💧 まほうのみず',
      basePrice: 55,
      stepPrice: 0,
      maxLevel: 9,
      kind: 'consumable',
      desc: 'MPを 10 かいふくする どうぐ'
    },
    {
      id: 'mpring',
      name: '💎 ほしの リング',
      basePrice: 250,
      stepPrice: 200,
      maxLevel: 3,
      kind: 'upgrade',
      desc: 'さいだいMP +4！（さいだい Lv3）'
    },
    {
      id: 'charm',
      name: '🃏 かいしんの おまもり',
      basePrice: 400,
      stepPrice: 350,
      maxLevel: 3,
      kind: 'upgrade',
      desc: 'かいしん じかん +0.3s！（さいだい Lv3）'
    },
    {
      id: 'sword',
      name: '🗡 きらめきの けん',
      basePrice: 600,
      stepPrice: 500,
      maxLevel: 5,
      kind: 'upgrade',
      desc: 'こうげき +4！（さいだい Lv5）'
    },
    {
      id: 'crown',
      name: '👑 めがみさまの かんむり',
      basePrice: 1500,
      stepPrice: 0,
      maxLevel: 1,
      kind: 'upgrade',
      desc: 'でんせつの かんむり！ HP+20 / MP+6 / こうげき+6'
    }
  ];

  const AREAS = [
    {
      dan: 1,
      name: 'はじまりの そうげん',
      islandName: 'スライムじま',
      tribe: 'スライムぞく',
      spriteKey: 'slime',
      gimmick: 'none',
      gimmickDesc: 'くくの きほんを まなぶ 1かいめ。',
      timeLimit: 12.5,
      critSec: 3.5,
      baseHp: 12,
      baseAtk: 4,
      baseExp: 9,
      title: '1のだん ゆうしゃ',
      maxGroup: 1
    },
    {
      dan: 2,
      name: 'かぜの けいこく',
      islandName: 'とりかぜじま',
      tribe: 'とり・どうぶつぞく',
      spriteKey: 'bird',
      gimmick: 'speed',
      gimmickDesc: '2とびの リズム！ てんぽよく こたえよう。',
      timeLimit: 11.5,
      critSec: 3.5,
      baseHp: 15,
      baseAtk: 5,
      baseExp: 12,
      title: 'かぜの にとびし',
      maxGroup: 2
    },
    {
      dan: 3,
      name: 'まよいの もり',
      islandName: 'もりハチじま',
      tribe: 'ハチ・むしぞく',
      spriteKey: 'bug',
      gimmick: 'shorten',
      gimmickDesc: 'ハチたちの しびれこうげきで じかんが みじかくなることも！',
      timeLimit: 11.0,
      critSec: 3.3,
      baseHp: 18,
      baseAtk: 6,
      baseExp: 15,
      title: 'もりの たんけんか',
      maxGroup: 2
    },
    {
      dan: 4,
      name: 'こうやの とりで',
      islandName: 'ごぶりんじま',
      tribe: 'ゴブリンぞく',
      spriteKey: 'goblin',
      gimmick: 'tough',
      gimmickDesc: 'HPが たかめ！ かいしんを ねらおう。',
      timeLimit: 11.0,
      critSec: 3.3,
      baseHp: 24,
      baseAtk: 7,
      baseExp: 19,
      title: 'とりでの せんし',
      maxGroup: 2
    },
    {
      dan: 5,
      name: 'せいれいの いずみ',
      islandName: 'ようせいじま',
      tribe: 'ようせいぞく',
      spriteKey: 'fairy',
      gimmick: 'heal',
      gimmickDesc: '5と0の ひみつ！ ふういんすると HPが 6 かいふく。',
      timeLimit: 11.0,
      critSec: 3.2,
      baseHp: 22,
      baseAtk: 7,
      baseExp: 22,
      title: 'せいれいの まもりて',
      maxGroup: 2
    },
    {
      dan: 6,
      name: 'くらやみの ちかぼち',
      islandName: 'おばけじま',
      tribe: 'おばけぞく',
      spriteKey: 'ghost',
      gimmick: 'drain',
      gimmickDesc: 'まちがえると チカラを すわれて ダメージが ふえる！',
      timeLimit: 10.5,
      critSec: 3.2,
      baseHp: 24,
      baseAtk: 9,
      baseExp: 26,
      title: 'やみを はらうもの',
      maxGroup: 3
    },
    {
      dan: 7,
      name: 'てつの かざん',
      islandName: 'ごーれむじま',
      tribe: 'ゴーレムぞく',
      spriteKey: 'golem',
      gimmick: 'armor',
      gimmickDesc: 'かたい そうこう！ かいしんの いちげきで くだこう！',
      timeLimit: 10.5,
      critSec: 3.2,
      baseHp: 30,
      baseAtk: 10,
      baseExp: 32,
      title: '7のだん マスター',
      maxGroup: 3
    },
    {
      dan: 8,
      name: 'まどうの とう',
      islandName: 'まどうじま',
      tribe: 'まどうしぞく',
      spriteKey: 'wizard',
      gimmick: 'haste',
      gimmickDesc: 'まほうの えいしょうより はやく こたえを はなて！',
      timeLimit: 10.0,
      critSec: 3.0,
      baseHp: 28,
      baseAtk: 12,
      baseExp: 38,
      title: 'おんそくの まどうし',
      maxGroup: 3
    },
    {
      dan: 9,
      name: 'まおうじょう',
      islandName: 'むげんまおうじま',
      tribe: 'ドラゴンぞく',
      spriteKey: 'dragon',
      gimmick: 'boss_castle',
      gimmickDesc: 'ドラゴンぐんだんを ぬけると「こだいしんでん」への とびらが ひらく！',
      timeLimit: 10.0,
      critSec: 3.0,
      baseHp: 32,
      baseAtk: 14,
      baseExp: 45,
      title: 'りゅうの ゆうしゃ',
      maxGroup: 3
    },
    {
      dan: 10,
      name: 'こだいしんでん',
      islandName: 'しんぴの せきばん',
      tribe: 'こだいしゅごぞく',
      spriteKey: 'temple_boss',
      gimmick: 'mixed',
      gimmickDesc: 'ふくごうの だんが でる こだいしんでん！ ボスの おくに まおうの ぎょくざが！',
      timeLimit: 10.0,
      critSec: 3.0,
      baseHp: 34,
      baseAtk: 15,
      baseExp: 55,
      title: 'こだいしんでん せいは',
      maxGroup: 3
    }
  ];

  const ANCIENT_TEMPLE_BOSS = {
    id: 'temple_sphinx',
    name: 'こだいしゅごしん スフィンクス',
    subtitle: '【ふくごうボス】こだいしんでんの ばんにん',
    spriteKey: 'temple_boss',
    cards: [
      [7, 8],
      [8, 6],
      [9, 7],
      [6, 9]
    ],
    atk: 16,
    exp: 120,
    gold: 160
  };

  const MONSTER_NAMES = {
    1: ['イチスライム', 'ブルースライム', 'ベリースライム', 'メタルスライム', 'バブルスライム', 'キングもどき', 'スライムナイト', 'プラチナスライム', 'だいおうスライム'],
    2: ['ピヨチュン', 'カゼスズメ', 'ハヤブサマル', 'フクロウシ', 'オオワシマル', 'ストームバード', 'らいちょうサンダー', 'フェニックスJr', 'しっぷうおうガルダ'],
    3: ['ミツバチっち', 'キラービー', 'はなかまきり', 'クワガタムシ', 'どくチョウ', 'スズメバチおう', 'しょくちゅうか', 'もりオニグモ', 'もりのていおう'],
    4: ['チビゴブリン', 'ヤリゴブリン', 'ホブゴブリン', 'オークソルジャー', 'ゴブリンチーフ', 'てつかぶとオーク', 'バーサーカー', 'オーガナイト', 'とりでおうギガゴブ'],
    5: ['コダマ', 'みずようせい', 'リリーフェアリー', 'ほしスピリット', 'シルフィード', 'ひかりのルミ', 'にじヴァルキリー', 'クリスタルようせい', 'じょおうセレス'],
    6: ['ミニゴースト', 'スカルナイト', 'バンシー', 'マミーマン', 'シャドウ', 'デスナイト', 'レイスロード', 'ファントム', 'めいかいおうリッチ'],
    7: ['てつころ', 'アイアンへい', 'ブロンズまじん', 'フレイムロボ', 'ミスリルへい', 'マグマゴーレム', 'チタンのきょじん', 'オリハルコン', 'かざんていバルカン'],
    8: ['プチデビル', 'まどうみならい', 'インプ', 'ダークメイジ', 'サキュバス', 'アークウィザード', 'デーモンロード', 'カオスソーサラー', 'まどうていベリアル'],
    9: ['ベビードラゴン', 'ワイバーン', 'レッドドラゴン', 'ブルードラゴン', 'ゴールドドラゴン', 'ブラックドラゴン', 'メテオドラゴン', 'エンシェントりゅう', 'りゅうしょうバハムート']
  };

  // Infinity Castle 3-phase endgame bosses triggered at Floor 9 Maou throne!
  const INFINITY_BOSSES = [
    {
      id: 'hidden_boss',
      phase: 1,
      name: 'むげんきし ゼロナイト',
      subtitle: '【かくれボス】むげんじょうの ばんにん',
      spriteKey: 'hidden_boss',
      bossType: 'hidden_boss',
      maxHits: 3,
      timeLimit: 9.5,
      critSec: 3.2,
      atk: 15,
      exp: 90,
      introLines: [
        'くくまおうの ぎょくざに たどりついた！',
        'その しゅんかん…… しろの くうかんが ねじまがる！！',
        '『ここは むげんじょう… まおうへ すすむまえに わしが あいてだ！』',
        'かくれボス「むげんきし ゼロナイト」が あらわれた！'
      ],
      questionsPool: [[9, 7], [7, 8], [8, 6], [6, 9], [9, 8], [7, 6], [8, 7], [9, 9]],
      defeatLines: [
        'ゼロナイトは おとなしくなった！',
        'ふういんカードを なげて「むげんきし ゼロナイト」を ふういんした！',
        '『みごとだ…！ だが まおうは さらに おくにいる！』'
      ]
    },
    {
      id: 'maou',
      phase: 2,
      name: 'くくまおう カルキュラ',
      subtitle: '【まおう】くくを すべる やみのおう',
      spriteKey: 'maou',
      bossType: 'maou',
      maxHits: 4,
      timeLimit: 9.0,
      critSec: 3.0,
      atk: 17,
      exp: 140,
      introLines: [
        'むげんじょうの かいろうが どこまでも つづいている！',
        '『よくぞ ここまで きたな、くくの ゆうしゃよ！』',
        'まおう「くくまおう カルキュラ」が たちはだかる！！'
      ],
      questionsPool: [[9, 6], [8, 8], [7, 9], [6, 7], [8, 9], [9, 4], [7, 7], [9, 8], [9, 9]],
      defeatLines: [
        'カルキュラ『ぐわああっ！ この わしが ふういんされるとは…』',
        'ふういんカードを なげて「くくまおう カルキュラ」を ふういんした！',
        '『しかし… しろの さらに しんぶが めざめてしまう……！』'
      ]
    },
    {
      id: 'true_boss',
      phase: 3,
      name: 'しん・むげんだいまおう Ω',
      subtitle: '【しんのボス】かけざんうちゅうの けしん',
      spriteKey: 'true_boss',
      bossType: 'true_boss',
      maxHits: 5,
      timeLimit: 9.0,
      critSec: 3.0,
      atk: 19,
      exp: 250,
      introLines: [
        'むげんじょうの てんじょうが くずれ、ほしぼしの うずが あらわれた！！',
        'まおうの ま力が ひとつに あつまり、しんの すがたが めざめる！',
        '『ワレハ スベテノ カケザンヲ ツカサドル モノ…』',
        'しんのボス「しん・むげんだいまおう Ω」が こうりんした！！'
      ],
      questionsPool: [[7, 8], [8, 7], [6, 8], [9, 7], [7, 9], [8, 9], [9, 8], [6, 9], [9, 9]],
      defeatLines: [
        'しん・むげんだいまおう Ω『マサカ… コノ ワレヲ コエルトハ…』',
        'でんせつの ふういんカードを なげた！ まばゆい ひかりが せかいを つつむ！',
        '「しん・むげんだいまおう Ω」を カードに ふういんし、くくの へいわが もどった！'
      ]
    }
  ];

  function getHeroClass(classId) {
    return HERO_CLASSES.find((c) => c.id === classId) || HERO_CLASSES[0];
  }

  function getArea(dan) {
    return AREAS.find((a) => a.dan === Number(dan)) || AREAS[0];
  }

  function getMonster(dan, subIndex) {
    const area = getArea(dan);
    const idx = Math.max(1, Math.min(9, Number(subIndex)));
    const names = MONSTER_NAMES[area.dan] || MONSTER_NAMES[1];
    const isAreaBoss = idx === 9;
    const hp = isAreaBoss ? Math.round(area.baseHp * 1.9) : area.baseHp + idx * 2;
    return {
      id: `${area.dan}x${idx}`,
      dan: area.dan,
      subIndex: idx,
      a: area.dan,
      b: idx,
      answer: area.dan * idx,
      name: names[idx - 1],
      tribe: area.tribe,
      spriteKey: area.spriteKey,
      isAreaBoss,
      hp,
      maxHp: hp,
      atk: area.baseAtk + Math.floor(idx / 2) + (isAreaBoss ? 3 : 0),
      exp: area.baseExp + idx * 2 + (isAreaBoss ? 25 : 0),
      gold: area.dan * 4 + idx * 3 + (isAreaBoss ? 35 : 0)
    };
  }

  function getAllZukanEntries() {
    const list = [];
    for (let d = 1; d <= 9; d++) {
      for (let b = 1; b <= 9; b++) {
        list.push(getMonster(d, b));
      }
    }
    list.push({
      id: ANCIENT_TEMPLE_BOSS.id,
      dan: 10,
      subIndex: 9,
      a: '?',
      b: '?',
      answer: '複合',
      name: ANCIENT_TEMPLE_BOSS.name,
      tribe: ANCIENT_TEMPLE_BOSS.subtitle,
      spriteKey: ANCIENT_TEMPLE_BOSS.spriteKey,
      bossType: 'temple_boss',
      isBossSpecial: true
    });
    INFINITY_BOSSES.forEach((b) => {
      list.push({
        id: b.id,
        dan: 9,
        subIndex: 9,
        a: '∞',
        b: b.phase,
        answer: '∞',
        name: b.name,
        tribe: b.subtitle,
        spriteKey: b.spriteKey,
        bossType: b.bossType,
        isBossSpecial: true
      });
    });
    return list;
  }

  function expNeededForLevel(level) {
    return Math.round(25 * Math.pow(level, 1.42));
  }

  function maxHpForLevel(level, classId = 'hero', shopUpgrades = null) {
    const hc = getHeroClass(classId);
    const crownBonus = shopUpgrades ? (shopUpgrades.crown || 0) * 20 : 0;
    return Math.max(24, 42 + (level - 1) * 10 + hc.hpBonus + crownBonus);
  }

  function maxMpForLevel(level, classId = 'hero', shopUpgrades = null) {
    const hc = getHeroClass(classId);
    const ringBonus = shopUpgrades ? (shopUpgrades.mpring || 0) * 4 : 0;
    const crownBonus = shopUpgrades ? (shopUpgrades.crown || 0) * 6 : 0;
    return Math.max(8, 14 + (level - 1) * 3 + hc.mpBonus + ringBonus + crownBonus);
  }

  function atkForLevel(level, classId = 'hero', shopUpgrades = null) {
    const hc = getHeroClass(classId);
    const swordBonus = shopUpgrades ? (shopUpgrades.sword || 0) * 4 : 0;
    const crownBonus = shopUpgrades ? (shopUpgrades.crown || 0) * 6 : 0;
    return 14 + (level - 1) * 4 + hc.atkBonus + swordBonus + crownBonus;
  }

  function critBonusFromShop(shopUpgrades = null) {
    return shopUpgrades ? (shopUpgrades.charm || 0) * 0.3 : 0;
  }

  function parseSpokenAnswer(rawText) {
    if (!rawText) return null;
    const norm = rawText
      .replace(/[０-９]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0xfee0))
      .replace(/\s+/g, '');

    const digitMatches = norm.match(/\d{1,2}/g);
    if (digitMatches && digitMatches.length > 0) {
      const val = parseInt(digitMatches[digitMatches.length - 1], 10);
      if (val >= 1 && val <= 81) return val;
    }

    const onesMap = {
      'いち': 1, 'いっ': 1, 'ひ': 1, '一': 1,
      'に': 2, 'ふ': 2, '二': 2,
      'さん': 3, 'み': 3, '三': 3,
      'し': 4, 'よん': 4, 'よ': 4, '四': 4,
      'ご': 5, 'いつ': 5, '五': 5,
      'ろく': 6, 'ろっ': 6, 'む': 6, '六': 6,
      'しち': 7, 'なな': 7, '七': 7,
      'はち': 8, 'はっ': 8, 'や': 8, '八': 8,
      'く': 9, 'きゅう': 9, 'きゅー': 9, '九': 9
    };

    const juIdx = norm.lastIndexOf('じゅう');
    const kanjiJuIdx = norm.lastIndexOf('十');
    const sepIdx = Math.max(juIdx, kanjiJuIdx);
    const sepLen = juIdx > kanjiJuIdx ? 3 : 1;

    if (sepIdx !== -1) {
      const tensPart = norm.slice(0, sepIdx);
      const onesPart = norm.slice(sepIdx + sepLen);
      let tens = 1;
      for (const [k, v] of Object.entries(onesMap)) {
        if (tensPart.endsWith(k)) { tens = v; break; }
      }
      let ones = 0;
      for (const [k, v] of Object.entries(onesMap)) {
        if (onesPart.startsWith(k)) { ones = v; break; }
      }
      const total = tens * 10 + ones;
      if (total >= 10 && total <= 81) return total;
    }

    for (const [k, v] of Object.entries(onesMap)) {
      if (norm.endsWith(k)) return v;
    }
    return null;
  }

  global.KukuData = {
    HERO_CLASSES,
    SPELLS,
    SHOP_ITEMS,
    AREAS,
    ANCIENT_TEMPLE_BOSS,
    INFINITY_BOSSES,
    getHeroClass,
    getArea,
    getMonster,
    getAllZukanEntries,
    expNeededForLevel,
    maxHpForLevel,
    maxMpForLevel,
    atkForLevel,
    critBonusFromShop,
    parseSpokenAnswer
  };
})(window);
