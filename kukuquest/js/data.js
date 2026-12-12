/* KUKU QUEST - RPG Areas, 81 Monsters, Infinity Castle Bosses & Voice Parser */
(function (global) {
  'use strict';

  const AREAS = [
    {
      dan: 1,
      name: 'はじまりの草原',
      islandName: 'スライム島',
      tribe: 'スライム族',
      spriteKey: 'slime',
      gimmick: 'none',
      gimmickDesc: '基本操作に慣れるチュートリアル島。',
      timeLimit: 12.0,
      critSec: 3.5,
      baseHp: 10,
      baseAtk: 4,
      baseExp: 8,
      title: '1のだん ゆうしゃ'
    },
    {
      dan: 2,
      name: '風の渓谷',
      islandName: 'とりかぜ島',
      tribe: '鳥獣・小動物族',
      spriteKey: 'bird',
      gimmick: 'speed',
      gimmickDesc: '2とびのリズム！素早く答えて先制しよう。',
      timeLimit: 11.0,
      critSec: 3.5,
      baseHp: 14,
      baseAtk: 5,
      baseExp: 11,
      title: 'かぜの にとびし'
    },
    {
      dan: 3,
      name: '迷いの森',
      islandName: 'もりむし島',
      tribe: '昆虫・植物族',
      spriteKey: 'bug',
      gimmick: 'shorten',
      gimmickDesc: 'しびれのこなで制限時間が少し短くなることも！',
      timeLimit: 10.0,
      critSec: 3.2,
      baseHp: 18,
      baseAtk: 6,
      baseExp: 14,
      title: 'もりの たんけんか'
    },
    {
      dan: 4,
      name: '荒野の砦',
      islandName: 'ごぶりん島',
      tribe: 'ゴブリン・亜人族',
      spriteKey: 'goblin',
      gimmick: 'tough',
      gimmickDesc: 'HPがやや高め！会心の一撃をねらおう。',
      timeLimit: 10.5,
      critSec: 3.2,
      baseHp: 26,
      baseAtk: 8,
      baseExp: 18,
      title: 'とりでの せんし'
    },
    {
      dan: 5,
      name: '精霊の泉',
      islandName: 'ようせい島',
      tribe: '精霊・妖精族',
      spriteKey: 'fairy',
      gimmick: 'heal',
      gimmickDesc: '5と0の規則性が鍵！勝利時にHPが少し回復する。',
      timeLimit: 10.5,
      critSec: 3.2,
      baseHp: 22,
      baseAtk: 7,
      baseExp: 20,
      title: 'せいれいの まもりて'
    },
    {
      dan: 6,
      name: '暗闇の地下墓地',
      islandName: 'おばけ島',
      tribe: 'アンデッド族',
      spriteKey: 'ghost',
      gimmick: 'drain',
      gimmickDesc: 'まちがえるとHPを吸収され大ダメージ！慎重かつ素早く！',
      timeLimit: 10.0,
      critSec: 3.2,
      baseHp: 24,
      baseAtk: 10,
      baseExp: 25,
      title: 'やみを はらうもの'
    },
    {
      dan: 7,
      name: '鉄の火山',
      islandName: 'ごーれむ島',
      tribe: 'ゴーレム・機甲族',
      spriteKey: 'golem',
      gimmick: 'armor',
      gimmickDesc: '鬼門その1！かたい装甲は「かいしん」で砕け！',
      timeLimit: 10.0,
      critSec: 3.2,
      baseHp: 32,
      baseAtk: 11,
      baseExp: 32,
      title: '7のだん マスター'
    },
    {
      dan: 8,
      name: '魔導の塔',
      islandName: 'まどう島',
      tribe: '悪魔・魔導士族',
      spriteKey: 'wizard',
      gimmick: 'haste',
      gimmickDesc: '鬼門その2！呪文の詠唱より速く答えを放て！',
      timeLimit: 9.5,
      critSec: 3.0,
      baseHp: 28,
      baseAtk: 13,
      baseExp: 38,
      title: 'おんそくの けいさんし'
    },
    {
      dan: 9,
      name: '魔王城',
      islandName: 'むげん魔王島',
      tribe: 'ドラゴン族',
      spriteKey: 'dragon',
      gimmick: 'boss_castle',
      gimmickDesc: '最終決戦！魔王に対峙したとき「無限城」の扉が開く…！',
      timeLimit: 9.5,
      critSec: 3.0,
      baseHp: 34,
      baseAtk: 15,
      baseExp: 45,
      title: '九九マスター'
    }
  ];

  const MONSTER_NAMES = {
    1: ['イチスライム', 'ブルースライム', 'ベリースライム', 'メタルスライム', 'バブルスライム', 'キングもどき', 'スライムナイト', 'プラチナスライム', '大王スライム・イチ'],
    2: ['ピヨチュン', 'カゼスズメ', 'ハヤブサマル', 'フクロウシ', 'オオワシ丸', 'ストームバード', '雷鳥サンダー', 'フェニックスJr', '疾風王ガルダ'],
    3: ['ミドリムシ', 'ハナカマキリ', 'ツタカズラ', 'クワガタムシ', 'どくチョウ', 'ヘラクレス', '食虫フラワー', 'もりオニグモ', '森帝ビートル'],
    4: ['チビゴブリン', 'ヤリゴブリン', 'ホブゴブリン', 'オークソルジャー', 'ゴブリンチーフ', '鉄カブトオーク', 'バーサーカー', 'オーガナイト', '砦王ギガゴブ'],
    5: ['コダマ', '水ようせい', 'リリーフェアリー', 'ほしスピリット', 'シルフィード', '光の精霊ルミ', '虹のヴァルキリー', 'クリスタル精霊', '精霊女王セレス'],
    6: ['ミニゴースト', 'スカルナイト', 'バンシー', 'マミーマン', 'シャドウ', 'デスナイト', 'レイスロード', 'ファントム', '冥界王リッチ'],
    7: ['てつころ', 'アイアン兵', 'ブロンズ魔人', 'フレイムロボ', 'ミスリル兵', 'マグマゴーレム', 'チタンの巨人', 'オリハルコン', '火山帝バルカン'],
    8: ['プチデビル', 'まどう見習い', 'インプ', 'ダークメイジ', 'サキュバス', 'アークウィザード', 'デーモンロード', 'カオスソーサラー', '魔導大帝ベリアル'],
    9: ['ベビードラゴン', 'ワイバーン', 'レッドドラゴン', 'ブルードラゴン', 'ゴールドドラゴン', 'ブラックドラゴン', 'メテオドラゴン', 'エンシェント竜', '竜将バハムート']
  };

  // Infinity Castle 3-phase endgame bosses triggered at Area 9 climax!
  const INFINITY_BOSSES = [
    {
      id: 'hidden_boss',
      phase: 1,
      name: 'むげんきし ゼロナイト',
      subtitle: '【隠れボス】無限城の番人',
      spriteKey: 'hidden_boss',
      bossType: 'hidden_boss',
      maxHits: 3, // requires 3 correct answers (crit deals 2 hits!)
      timeLimit: 9.0,
      critSec: 3.2,
      atk: 16,
      exp: 90,
      introLines: [
        '九九魔王の 玉座に たどりついた！',
        'その しゅんかん…… 城の 空間が ねじまがる！！',
        '『ここは 無限城… 魔王へ すすむ前に わしが 相手だ！』',
        'かくれボス「むげんきし ゼロナイト」が あらわれた！'
      ],
      questionsPool: [[9, 7], [7, 8], [8, 6], [6, 9], [9, 8], [7, 6], [8, 7], [9, 9]],
      defeatLines: [
        'ゼロナイト『みごとだ…！ だが 魔王は さらに 奥にいる！』'
      ]
    },
    {
      id: 'maou',
      phase: 2,
      name: '九九魔王 カルキュラ',
      subtitle: '【魔王】九九を統べる闇の王',
      spriteKey: 'maou',
      bossType: 'maou',
      maxHits: 4,
      timeLimit: 8.5,
      critSec: 3.0,
      atk: 18,
      exp: 140,
      introLines: [
        '無限城の かいろうが くらやみに つづいている！',
        '『よくぞ ここまで きたな、九九の ゆうしゃよ！』',
        '魔王「九九魔王 カルキュラ」が 立ちはだかる！！'
      ],
      questionsPool: [[9, 6], [8, 8], [7, 9], [6, 7], [8, 9], [9, 4], [7, 7], [9, 8], [9, 9]],
      defeatLines: [
        'カルキュラ『ぐわああっ！ この わしが やぶれるとは…』',
        '『しかし… 城の さらに しんぶが めざめてしまう……！』'
      ]
    },
    {
      id: 'true_boss',
      phase: 3,
      name: '真・無限大魔王 Ω',
      subtitle: '【真のボス】かけ算宇宙の化身',
      spriteKey: 'true_boss',
      bossType: 'true_boss',
      maxHits: 5,
      timeLimit: 8.5,
      critSec: 3.0,
      atk: 20,
      exp: 250,
      introLines: [
        '無限城の てんじょうが くずれ、星々の うずが あらわれた！！',
        '魔王の ま力が ひとつに 集まり、真の姿が めざめる！',
        '『ワレハ スベテノ カケザンヲ ツカサドル モノ…』',
        '真のボス「真・無限大魔王 Ω（オメガナイン）」が 降臨した！！'
      ],
      questionsPool: [[7, 8], [8, 7], [6, 8], [9, 7], [7, 9], [8, 9], [9, 8], [6, 9], [9, 9]],
      defeatLines: [
        '真・無限大魔王 Ω『マサカ… コノ ワレヲ コエルトハ…』',
        'まばゆい 光が 無限城を つつみこみ、九九の 平和が もどった！'
      ]
    }
  ];

  function getArea(dan) {
    return AREAS.find((a) => a.dan === Number(dan)) || AREAS[0];
  }

  function getMonster(dan, subIndex) {
    const area = getArea(dan);
    const idx = Math.max(1, Math.min(9, Number(subIndex)));
    const names = MONSTER_NAMES[area.dan] || MONSTER_NAMES[1];
    const isAreaBoss = idx === 9;
    const hp = isAreaBoss ? Math.round(area.baseHp * 1.8) : area.baseHp + idx * 2;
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
      exp: area.baseExp + idx * 2 + (isAreaBoss ? 25 : 0)
    };
  }

  function getAllZukanEntries() {
    const list = [];
    for (let d = 1; d <= 9; d++) {
      for (let b = 1; b <= 9; b++) {
        list.push(getMonster(d, b));
      }
    }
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
    return Math.round(25 * Math.pow(level, 1.45));
  }

  function maxHpForLevel(level) {
    return 40 + (level - 1) * 10;
  }

  function atkForLevel(level) {
    return 14 + (level - 1) * 4;
  }

  // Japanese spoken number parser for Web Speech API
  function parseSpokenAnswer(rawText) {
    if (!rawText) return null;
    const norm = rawText
      .replace(/[０-９]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0xfee0))
      .replace(/\s+/g, '');

    // Direct digits (take last 1-2 digit number if phrase includes question like "7×8は56")
    const digitMatches = norm.match(/\d{1,2}/g);
    if (digitMatches && digitMatches.length > 0) {
      const val = parseInt(digitMatches[digitMatches.length - 1], 10);
      if (val >= 1 && val <= 81) return val;
    }

    // Japanese kanji / hiragana reading parsing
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

    // Match "...じゅう..." / "...十..."
    let tail = norm;
    // Strip common chant prefixes like "しちは" / "くく" if followed by separator or longer text
    const juIdx = tail.lastIndexOf('じゅう');
    const kanjiJuIdx = tail.lastIndexOf('十');
    const sepIdx = Math.max(juIdx, kanjiJuIdx);
    const sepLen = juIdx > kanjiJuIdx ? 3 : 1;

    if (sepIdx !== -1) {
      const tensPart = tail.slice(0, sepIdx);
      const onesPart = tail.slice(sepIdx + sepLen);
      let tens = 1;
      for (const [k, v] of Object.entries(onesMap)) {
        if (tensPart.endsWith(k)) {
          tens = v;
          break;
        }
      }
      let ones = 0;
      for (const [k, v] of Object.entries(onesMap)) {
        if (onesPart.startsWith(k)) {
          ones = v;
          break;
        }
      }
      const total = tens * 10 + ones;
      if (total >= 10 && total <= 81) return total;
    }

    // Single digit 1..9 at the end
    for (const [k, v] of Object.entries(onesMap)) {
      if (tail.endsWith(k)) return v;
    }

    return null;
  }

  global.KukuData = {
    AREAS,
    INFINITY_BOSSES,
    getArea,
    getMonster,
    getAllZukanEntries,
    expNeededForLevel,
    maxHpForLevel,
    atkForLevel,
    parseSpokenAnswer
  };
})(window);
