/* KUKU QUEST - RPG Classes, Spells, 10 Areas, Bosses & JP/EN Voice Parser */
(function (global) {
  'use strict';

  function isEn() {
    return global.KukuI18n && global.KukuI18n.getLang() === 'en';
  }

  const HERO_CLASSES = [
    {
      id: 'hero',
      name: 'ゆうしゃ',
      nameEn: 'Hero',
      spriteKey: 'hero',
      desc: 'バランスがよい オールラウンダー',
      descEn: 'Well-balanced all-rounder',
      hpBonus: 0,
      mpBonus: 0,
      atkBonus: 0,
      critBonus: 0
    },
    {
      id: 'knight',
      name: 'せんし',
      nameEn: 'Warrior',
      spriteKey: 'knight',
      desc: 'HPと こうげきが たかい！',
      descEn: 'High HP & strong attacks!',
      hpBonus: 14,
      mpBonus: -2,
      atkBonus: 4,
      critBonus: 0
    },
    {
      id: 'mage',
      name: 'まどうし',
      nameEn: 'Mage',
      spriteKey: 'mage',
      desc: 'MPが おおく まほうが とくい！',
      descEn: 'High MP & boosted magic!',
      hpBonus: -4,
      mpBonus: 10,
      atkBonus: 0,
      critBonus: 0.2
    },
    {
      id: 'thief',
      name: 'とうぞく',
      nameEn: 'Thief',
      spriteKey: 'thief',
      desc: 'かいしんが でやすい スピードスター！',
      descEn: 'Extra critical hit speed!',
      hpBonus: -2,
      mpBonus: 2,
      atkBonus: 1,
      critBonus: 0.7
    }
  ];

  const SPELLS = [
    { id: 'heal', name: 'いやしの ひかり', nameEn: 'Healing Light', mpCost: 4, desc: 'HPを 30 かいふく', descEn: 'Restore 30 HP' },
    { id: 'timestop', name: 'とけいの まほう', nameEn: 'Time Freeze', mpCost: 5, desc: 'じかんを のばす！', descEn: 'Extend timer!' },
    { id: 'flare', name: 'くくフレア', nameEn: 'Times Flare', mpCost: 6, desc: 'ぜんたいに すうじの ひかり！', descEn: 'Hit all enemies!' }
  ];

  const SHOP_ITEMS = [
    { id: 'herb', name: '🌿 やくそう', nameEn: '🌿 Herb', basePrice: 35, stepPrice: 0, maxLevel: 9, kind: 'consumable', desc: 'HPを 25 かいふくする どうぐ', descEn: 'Restores 25 HP' },
    { id: 'mppot', name: '💧 まほうのみず', nameEn: '💧 Magic Water', basePrice: 55, stepPrice: 0, maxLevel: 9, kind: 'consumable', desc: 'MPを 10 かいふくする どうぐ', descEn: 'Restores 10 MP' },
    { id: 'mpring', name: '💎 ほしの リング', nameEn: '💎 Star Ring', basePrice: 250, stepPrice: 200, maxLevel: 3, kind: 'upgrade', desc: 'さいだいMP +4！（さいだい Lv3）', descEn: 'Max MP +4 (Max Lv3)' },
    { id: 'charm', name: '🃏 かいしんの おまもり', nameEn: '🃏 Crit Charm', basePrice: 400, stepPrice: 350, maxLevel: 3, kind: 'upgrade', desc: 'かいしん じかん +0.3s！（さいだい Lv3）', descEn: 'Crit window +0.3s (Max Lv3)' },
    { id: 'sword', name: '🗡 きらめきの けん', nameEn: '🗡 Spark Sword', basePrice: 600, stepPrice: 500, maxLevel: 5, kind: 'upgrade', desc: 'こうげき +4！（さいだい Lv5）', descEn: 'Attack +4 (Max Lv5)' },
    { id: 'crown', name: '👑 めがみさまの かんむり', nameEn: '👑 Goddess Crown', basePrice: 1500, stepPrice: 0, maxLevel: 1, kind: 'upgrade', desc: 'でんせつの かんむり！ HP+20 / MP+6 / こうげき+6', descEn: 'Legendary! HP+20 / MP+6 / ATK+6' }
  ];

  const AREAS = [
    { dan: 1, name: 'はじまりの そうげん', nameEn: 'Starter Prairie', tribe: 'スライムぞく', tribeEn: 'Slime Tribe', spriteKey: 'slime', gimmick: 'none', timeLimit: 12.5, critSec: 3.5, baseHp: 12, baseAtk: 4, baseExp: 9, title: '1のだん ゆうしゃ', titleEn: '1s Hero' },
    { dan: 2, name: 'かぜの けいこく', nameEn: 'Wind Canyon', tribe: 'とり・どうぶつぞく', tribeEn: 'Bird Tribe', spriteKey: 'bird', gimmick: 'speed', timeLimit: 11.5, critSec: 3.5, baseHp: 15, baseAtk: 5, baseExp: 12, title: 'かぜの にとびし', titleEn: '2s Wind Runner' },
    { dan: 3, name: 'まよいの もり', nameEn: 'Misty Forest', tribe: 'ハチ・むしぞく', tribeEn: 'Bug Tribe', spriteKey: 'bug', gimmick: 'shorten', timeLimit: 11.0, critSec: 3.3, baseHp: 18, baseAtk: 6, baseExp: 15, title: 'もりの たんけんか', titleEn: '3s Forest Explorer' },
    { dan: 4, name: 'こうやの とりで', nameEn: 'Wasteland Fort', tribe: 'ゴブリンぞく', tribeEn: 'Goblin Tribe', spriteKey: 'goblin', gimmick: 'tough', timeLimit: 11.0, critSec: 3.3, baseHp: 24, baseAtk: 7, baseExp: 19, title: 'とりでの せんし', titleEn: '4s Fort Knight' },
    { dan: 5, name: 'せいれいの いずみ', nameEn: 'Spirit Spring', tribe: 'ようせいぞく', tribeEn: 'Fairy Tribe', spriteKey: 'fairy', gimmick: 'heal', timeLimit: 11.0, critSec: 3.2, baseHp: 22, baseAtk: 7, baseExp: 22, title: 'せいれいの まもりて', titleEn: '5s Spirit Guardian' },
    { dan: 6, name: 'くらやみの ちかぼち', nameEn: 'Shadow Crypt', tribe: 'おばけぞく', tribeEn: 'Ghost Tribe', spriteKey: 'ghost', gimmick: 'drain', timeLimit: 10.5, critSec: 3.2, baseHp: 24, baseAtk: 9, baseExp: 26, title: 'やみを はらうもの', titleEn: '6s Light Bringer' },
    { dan: 7, name: 'てつの かざん', nameEn: 'Iron Volcano', tribe: 'ゴーレムぞく', tribeEn: 'Golem Tribe', spriteKey: 'golem', gimmick: 'armor', timeLimit: 10.5, critSec: 3.2, baseHp: 30, baseAtk: 10, baseExp: 32, title: '7のだん マスター', titleEn: '7s Master' },
    { dan: 8, name: 'まどうの とう', nameEn: 'Arcane Tower', tribe: 'まどうしぞく', tribeEn: 'Wizard Tribe', spriteKey: 'wizard', gimmick: 'haste', timeLimit: 10.0, critSec: 3.0, baseHp: 28, baseAtk: 12, baseExp: 38, title: 'おんそくの まどうし', titleEn: '8s Sonic Mage' },
    { dan: 9, name: 'まおうじょう', nameEn: 'Demon Castle', tribe: 'ドラゴンぞく', tribeEn: 'Dragon Tribe', spriteKey: 'dragon', gimmick: 'boss_castle', timeLimit: 10.0, critSec: 3.0, baseHp: 32, baseAtk: 14, baseExp: 45, title: 'りゅうの ゆうしゃ', titleEn: '9s Dragon Hero' },
    { dan: 10, name: 'こだいしんでん', nameEn: 'Ancient Temple', tribe: 'こだいしゅごぞく', tribeEn: 'Ancient Tribe', spriteKey: 'temple_boss', gimmick: 'mixed', timeLimit: 10.0, critSec: 3.0, baseHp: 34, baseAtk: 15, baseExp: 55, title: 'こだいしんでん せいは', titleEn: 'Temple Conqueror' },
    { dan: 11, name: 'かがみの じょう', nameEn: 'Mirror Castle', tribe: 'かがみぞく', tribeEn: 'Mirror Tribe', spriteKey: 'true_boss', gimmick: 'mirror', timeLimit: 11.0, critSec: 3.5, baseHp: 36, baseAtk: 17, baseExp: 70, title: '真・くくマスター', titleEn: 'True Times Master' }
  ];

  const URA_SPRITE_KEYS = ['slime', 'bird', 'bug', 'goblin', 'fairy', 'ghost', 'golem', 'wizard', 'dragon'];

  const URA_MONSTER_NAMES = [
    'うらスライム', 'うらバード', 'うらビー', 'うらゴブリン', 'うらフェアリー',
    'うらゴースト', 'うらゴーレム', 'うらウィザード', 'うらドラゴン'
  ];

  const URA_MONSTER_NAMES_EN = [
    'Mirror Slime', 'Mirror Bird', 'Mirror Wasp', 'Mirror Goblin', 'Mirror Fairy',
    'Mirror Ghost', 'Mirror Golem', 'Mirror Wizard', 'Mirror Dragon'
  ];

  const URA_BOSS = {
    id: 'mirror_miraze',
    name: 'はんてんの かがみおう ミラーゼ',
    nameEn: 'Mirror King Miraze',
    subtitle: '【うらボス】さかさまの くくを つかさどる おう',
    subtitleEn: '[Secret Boss] Ruler of Reverse Tables',
    spriteKey: 'mirror_boss',
    bossType: 'mirror_boss',
    maxHits: 12,
    timeLimit: 10.5,
    critSec: 3.2,
    atk: 20,
    exp: 350,
    gold: 500,
    introLines: [
      '『よくぞ この「かがみの せかい」まで たどりついたな…！』',
      '『ここでは まえの かずも うしろの かずも、わしが かくしてやる！』',
      '『ほんとうの 九九マスターか… わしが たしかめてやろう！！』'
    ],
    introLinesEn: [
      '"So you reached the Mirror Realm at last...!"',
      '"Here, I hide the left or right number in every equation!"',
      '"Let me test whether you are a TRUE master of multiplication!!"'
    ],
    defeatLines: [
      'ミラーゼ『ぐぬぬ…！ ぎゃくからでも こたえを みぬくとは……！』',
      'でんせつの「かがみの ふういんカード」を なげた！',
      '『みとめよう… おまえこそ 真の 九九マスターだ！！』'
    ],
    defeatLinesEn: [
      'Miraze: "Gah...! You even see through reverse multiplication...!"',
      'Threw the legendary "Mirror Sealing Card"!',
      '"I yield... You truly are the MASTER of the Times Table!!"'
    ]
  };

  const ANCIENT_TEMPLE_BOSS = {
    id: 'temple_sphinx',
    name: 'こだいしゅごしん スフィンクス',
    nameEn: 'Ancient Sphinx',
    subtitle: '【ふくごうボス】こだいしんでんの ばんにん',
    subtitleEn: '[Mixed Boss] Temple Guardian',
    spriteKey: 'temple_boss',
    cards: [[7, 8], [8, 6], [9, 7], [6, 9], [7, 7], [8, 8], [9, 6], [6, 8], [8, 9], [9, 9]],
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

  const MONSTER_NAMES_EN = {
    1: ['Mini Slime', 'Blue Slime', 'Berry Slime', 'Metal Slime', 'Bubble Slime', 'Mock King', 'Slime Knight', 'Platinum Slime', 'King Slime Ichi'],
    2: ['Chirp Chick', 'Wind Sparrow', 'Falcon Maru', 'Wise Owl', 'Great Eagle', 'Storm Bird', 'Thunder Hawk', 'Phoenix Jr', 'Gale King Garuda'],
    3: ['Honey Bee', 'Killer Wasp', 'Petal Mantis', 'Stag Beetle', 'Venom Moth', 'Hornet King', 'Snapper Plant', 'Forest Spider', 'Forest Emperor'],
    4: ['Tiny Goblin', 'Spear Goblin', 'Hobgoblin', 'Orc Soldier', 'Goblin Chief', 'Iron Orc', 'Berserker', 'Ogre Knight', 'Fort King Giga'],
    5: ['Forest Echo', 'Aqua Fairy', 'Lily Fairy', 'Star Spirit', 'Sylphid', 'Lumi Spirit', 'Iris Valkyrie', 'Crystal Fairy', 'Queen Celeste'],
    6: ['Mini Ghost', 'Skull Knight', 'Banshee', 'Mummy Man', 'Shadow', 'Death Knight', 'Wraith Lord', 'Phantom', 'Lich Overlord'],
    7: ['Pebble Bot', 'Iron Guard', 'Bronze Giant', 'Flame Bot', 'Mythril Bot', 'Magma Golem', 'Titan Golem', 'Orichalcum', 'Volcano Vulcan'],
    8: ['Impling', 'Apprentice', 'Imp', 'Dark Mage', 'Succubus', 'Arch Wizard', 'Demon Lord', 'Chaos Mage', 'Grand Belial'],
    9: ['Baby Dragon', 'Wyvern', 'Red Dragon', 'Blue Dragon', 'Gold Dragon', 'Black Dragon', 'Meteor Dragon', 'Ancient Wyrm', 'Dragon Bahamut']
  };

  const INFINITY_BOSSES = [
    {
      id: 'hidden_boss',
      phase: 1,
      name: 'むげんきし ゼロナイト',
      nameEn: 'Infinity Knight Zero',
      subtitle: '【かくれボス】むげんじょうの ばんにん',
      subtitleEn: '[Hidden Boss] Castle Warden',
      spriteKey: 'hidden_boss',
      bossType: 'hidden_boss',
      maxHits: 6,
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
      introLinesEn: [
        'You reached the Demon King Throne Room!',
        'Suddenly... the castle twists into an infinite dimension!!',
        '"This is Infinity Castle! Face me before the King!"',
        'Hidden Boss "Infinity Knight Zero" appeared!'
      ],
      questionsPool: [[9, 7], [7, 8], [8, 6], [6, 9], [9, 8], [7, 6], [8, 7], [9, 9]],
      defeatLines: [
        'ゼロナイトは おとなしくなった！',
        'ふういんカードを なげて「むげんきし ゼロナイト」を ふういんした！',
        '『みごとだ…！ だが まおうは さらに おくにいる！』'
      ],
      defeatLinesEn: [
        'Zero Knight calmed down!',
        'Threw a Sealing Card! Sealed "Infinity Knight Zero"!',
        '"Well fought...! Yet the Demon King awaits deeper inside!"'
      ]
    },
    {
      id: 'maou',
      phase: 2,
      name: 'くくまおう カルキュラ',
      nameEn: 'King Calcura',
      subtitle: '【まおう】くくを すべる やみのおう',
      subtitleEn: '[Demon King] Lord of Numbers',
      spriteKey: 'maou',
      bossType: 'maou',
      maxHits: 8,
      timeLimit: 9.0,
      critSec: 3.0,
      atk: 17,
      exp: 140,
      introLines: [
        'むげんじょうの かいろうが どこまでも つづいている！',
        '『よくぞ ここまで きたな、くくの ゆうしゃよ！』',
        'まおう「くくまおう カルキュラ」が たちはだかる！！'
      ],
      introLinesEn: [
        'The corridors of Infinity Castle stretch endlessly!',
        '"So you made it this far, young hero!"',
        'Demon King "King Calcura" blocks your path!!'
      ],
      questionsPool: [[9, 6], [8, 8], [7, 9], [6, 7], [8, 9], [9, 4], [7, 7], [9, 8], [9, 9]],
      defeatLines: [
        'カルキュラ『ぐわああっ！ この わしが ふういんされるとは…』',
        'ふういんカードを なげて「くくまおう カルキュラ」を ふういんした！',
        '『しかし… しろの さらに しんぶが めざめてしまう……！』'
      ],
      defeatLinesEn: [
        'Calcura: "No! Sealed by a mere child...!"',
        'Threw a Sealing Card! Sealed "King Calcura"!',
        '"Wait... the deepest core of the castle is awakening...!"'
      ]
    },
    {
      id: 'true_boss',
      phase: 3,
      name: 'しん・むげんだいまおう Ω',
      nameEn: 'Omega Nine',
      subtitle: '【しんのボス】かけざんうちゅうの けしん',
      subtitleEn: '[True Boss] Avatar of Infinity',
      spriteKey: 'true_boss',
      bossType: 'true_boss',
      maxHits: 10,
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
      introLinesEn: [
        'The castle roof shatters into a swirling galaxy of stars!!',
        'All dark magic merges into one True Form!',
        '"I AM THE RULER OF ALL MULTIPLICATION..."',
        'True Boss "Omega Nine" descended!!'
      ],
      questionsPool: [[7, 8], [8, 7], [6, 8], [9, 7], [7, 9], [8, 9], [9, 8], [6, 9], [9, 9]],
      defeatLines: [
        'しん・むげんだいまおう Ω『マサカ… コノ ワレヲ コエルトハ…』',
        'でんせつの ふういんカードを なげた！ まばゆい ひかりが せかいを つつむ！',
        '「しん・むげんだいまおう Ω」を カードに ふういんし、くくの へいわが もどった！'
      ],
      defeatLinesEn: [
        'Omega Nine: "IMPOSSIBLE... YOU SURPASSED EVEN INFINITY..."',
        'Threw the Legendary Sealing Card! Dazzling light fills the world!',
        'Sealed "Omega Nine" into the card! Peace returned to the realm!'
      ]
    }
  ];

  function getHeroClass(classId) {
    const hc = HERO_CLASSES.find((c) => c.id === classId) || HERO_CLASSES[0];
    return {
      ...hc,
      name: isEn() ? hc.nameEn : hc.name,
      desc: isEn() ? hc.descEn : hc.desc
    };
  }

  function getArea(dan) {
    const a = AREAS.find((x) => x.dan === Number(dan)) || AREAS[0];
    return {
      ...a,
      name: isEn() ? a.nameEn : a.name,
      tribe: isEn() ? a.tribeEn : a.tribe,
      title: isEn() ? a.titleEn : a.title
    };
  }

  function getMonster(dan, subIndex) {
    if (Number(dan) === 11) {
      const idx = Math.max(1, Math.min(9, Number(subIndex)));
      const names = isEn() ? URA_MONSTER_NAMES_EN : URA_MONSTER_NAMES;
      const area = getArea(11);
      const isAreaBoss = idx === 9;
      if (isAreaBoss) {
        const b = getLocalizedUraBoss();
        return {
          id: b.id,
          dan: 11,
          subIndex: 9,
          a: '?',
          b: '?',
          answer: 1,
          name: b.name,
          tribe: area.tribe,
          subtitle: b.subtitle,
          spriteKey: b.spriteKey,
          bossType: b.bossType,
          isAreaBoss: true,
          isUraBoss: true,
          hp: b.maxHits * unitHpForDan(11),
          maxHp: b.maxHits * unitHpForDan(11),
          atk: b.atk,
          exp: b.exp,
          gold: b.gold
        };
      }
      const spKey = URA_SPRITE_KEYS[idx - 1] || 'slime';
      return {
        id: `11x${idx}`,
        dan: 11,
        subIndex: idx,
        a: 2,
        b: idx,
        answer: idx,
        name: names[idx - 1],
        tribe: area.tribe,
        spriteKey: spKey,
        isMirror: true,
        isAreaBoss: false,
        hp: area.baseHp + idx * 3,
        maxHp: area.baseHp + idx * 3,
        atk: area.baseAtk + Math.floor(idx / 2),
        exp: area.baseExp + idx * 4,
        gold: 48 + idx * 8
      };
    }
    const area = getArea(dan);
    const idx = Math.max(1, Math.min(9, Number(subIndex)));
    const names = isEn() ? (MONSTER_NAMES_EN[area.dan] || MONSTER_NAMES_EN[1]) : (MONSTER_NAMES[area.dan] || MONSTER_NAMES[1]);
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
      answer: isEn() ? 'Mix' : '複合',
      name: isEn() ? ANCIENT_TEMPLE_BOSS.nameEn : ANCIENT_TEMPLE_BOSS.name,
      tribe: isEn() ? ANCIENT_TEMPLE_BOSS.subtitleEn : ANCIENT_TEMPLE_BOSS.subtitle,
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
        name: isEn() ? b.nameEn : b.name,
        tribe: isEn() ? b.subtitleEn : b.subtitle,
        spriteKey: b.spriteKey,
        bossType: b.bossType,
        isBossSpecial: true
      });
    });
    list.push({
      id: URA_BOSS.id,
      dan: 11,
      subIndex: 9,
      a: '□',
      b: '□',
      answer: isEn() ? 'Mirror' : 'うら',
      name: isEn() ? URA_BOSS.nameEn : URA_BOSS.name,
      tribe: isEn() ? URA_BOSS.subtitleEn : URA_BOSS.subtitle,
      spriteKey: URA_BOSS.spriteKey,
      bossType: URA_BOSS.bossType,
      isBossSpecial: true,
      isUraBoss: true
    });
    return list;
  }

  function getLocalizedUraBoss() {
    return {
      ...URA_BOSS,
      name: isEn() ? URA_BOSS.nameEn : URA_BOSS.name,
      subtitle: isEn() ? URA_BOSS.subtitleEn : URA_BOSS.subtitle,
      introLines: isEn() ? URA_BOSS.introLinesEn : URA_BOSS.introLines,
      defeatLines: isEn() ? URA_BOSS.defeatLinesEn : URA_BOSS.defeatLines
    };
  }

  function makeBlankQuestion(aVal, bVal) {
    const a = Math.max(2, Math.min(9, Number(aVal) || 2));
    const b = Math.max(2, Math.min(9, Number(bVal) || 2));
    const product = a * b;
    const blankSide = Math.random() < 0.5 ? 'left' : 'right';
    const answer = blankSide === 'left' ? a : b;
    const expr = blankSide === 'left' ? `□ × ${b} = ${product}` : `${a} × □ = ${product}`;
    return {
      dan: a,
      a,
      b,
      product,
      blankSide,
      isBlank: true,
      answer,
      expr
    };
  }

  function getLocalizedSpell(sp) {
    return { ...sp, name: isEn() ? sp.nameEn : sp.name, desc: isEn() ? sp.descEn : sp.desc };
  }

  function getLocalizedShopItem(item) {
    return { ...item, name: isEn() ? item.nameEn : item.name, desc: isEn() ? item.descEn : item.desc };
  }

  function getLocalizedTempleBoss() {
    return {
      ...ANCIENT_TEMPLE_BOSS,
      name: isEn() ? ANCIENT_TEMPLE_BOSS.nameEn : ANCIENT_TEMPLE_BOSS.name,
      subtitle: isEn() ? ANCIENT_TEMPLE_BOSS.subtitleEn : ANCIENT_TEMPLE_BOSS.subtitle
    };
  }

  function getLocalizedInfinityBoss(idx) {
    const b = INFINITY_BOSSES[idx];
    return {
      ...b,
      name: isEn() ? b.nameEn : b.name,
      subtitle: isEn() ? b.subtitleEn : b.subtitle,
      introLines: isEn() ? b.introLinesEn : b.introLines,
      defeatLines: isEn() ? b.defeatLinesEn : b.defeatLines
    };
  }

  function expNeededForLevel(level) {
    return Math.round(25 * Math.pow(level, 1.42));
  }

  function maxHpForLevel(level, classId = 'hero', shopUpgrades = null) {
    const hc = getHeroClass(classId);
    const crownBonus = shopUpgrades ? (shopUpgrades.crown || 0) * 20 : 0;
    const mirrorBonus = shopUpgrades ? (shopUpgrades.mirrorCrown || 0) * 25 : 0;
    return Math.max(24, 42 + (level - 1) * 10 + hc.hpBonus + crownBonus + mirrorBonus);
  }

  function maxMpForLevel(level, classId = 'hero', shopUpgrades = null) {
    const hc = getHeroClass(classId);
    const ringBonus = shopUpgrades ? (shopUpgrades.mpring || 0) * 4 : 0;
    const crownBonus = shopUpgrades ? (shopUpgrades.crown || 0) * 6 : 0;
    const mirrorBonus = shopUpgrades ? (shopUpgrades.mirrorCrown || 0) * 8 : 0;
    return Math.max(8, 14 + (level - 1) * 3 + hc.mpBonus + ringBonus + crownBonus + mirrorBonus);
  }

  function atkForLevel(level, classId = 'hero', shopUpgrades = null) {
    const hc = getHeroClass(classId);
    const swordBonus = shopUpgrades ? (shopUpgrades.sword || 0) * 4 : 0;
    const crownBonus = shopUpgrades ? (shopUpgrades.crown || 0) * 6 : 0;
    const mirrorBonus = shopUpgrades ? (shopUpgrades.mirrorCrown || 0) * 8 : 0;
    return 14 + (level - 1) * 4 + hc.atkBonus + swordBonus + crownBonus + mirrorBonus;
  }

  function critBonusFromShop(shopUpgrades = null) {
    return shopUpgrades ? (shopUpgrades.charm || 0) * 0.3 : 0;
  }

  function expectedLvForDan(dan) {
    const d = Math.max(1, Math.min(11, Number(dan) || 1));
    return (d - 1) * 2 + 1;
  }

  function unitHpForDan(dan) {
    const expLv = expectedLvForDan(dan);
    return 14 + (expLv - 1) * 4;
  }

  function damageForAttack(level, classId, shopUpgrades, unitHp, isCrit, gimmick = 'none') {
    const heroAtk = atkForLevel(level, classId, shopUpgrades);
    const gentleFloor = Math.round((unitHp || 14) * 0.6);
    const effectiveBase = Math.max(heroAtk, gentleFloor);
    if (isCrit) {
      return Math.round(effectiveBase * 1.6); // Crit pierces armor & speeds up sealing!
    }
    if (gimmick === 'armor') {
      return Math.max(1, Math.round(effectiveBase * 0.8)); // Gentle resistance (still rewarding)
    }
    return effectiveBase;
  }

  function estHitsLeft(enemy, heroAtk) {
    if (!enemy || enemy.hp <= 0) return 0;
    if (enemy.isInfinityBoss) {
      const infBase = Math.max(enemy.unitHp || 100, Math.round(heroAtk * 1.15));
      return Math.ceil(enemy.hp / infBase);
    }
    const perHit = Math.max(1, Math.max(heroAtk || 14, Math.round((enemy.unitHp || 14) * 0.6)));
    return Math.ceil(enemy.hp / perHit);
  }

  function parseSpokenAnswer(rawText) {
    if (!rawText) return null;
    const norm = rawText
      .replace(/[０-９]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0xfee0))
      .toLowerCase()
      .trim();

    const digitMatches = norm.match(/\d{1,2}/g);
    if (digitMatches && digitMatches.length > 0) {
      const val = parseInt(digitMatches[digitMatches.length - 1], 10);
      if (val >= 1 && val <= 81) return val;
    }

    // English spoken numbers (e.g. "fifty-six", "twenty one", "eight")
    const enOnes = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19 };
    const enTens = { twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80 };
    const words = norm.replace(/-/g, ' ').split(/\s+/);
    for (let i = words.length - 1; i >= 0; i--) {
      const w = words[i];
      if (enTens[w] !== undefined) {
        const nextVal = (i + 1 < words.length && enOnes[words[i + 1]] && enOnes[words[i + 1]] <= 9) ? enOnes[words[i + 1]] : 0;
        const tot = enTens[w] + nextVal;
        if (tot >= 20 && tot <= 81) return tot;
      }
      if (enOnes[w] !== undefined) {
        if (i > 0 && enTens[words[i - 1]] !== undefined) continue;
        return enOnes[w];
      }
    }

    // Japanese reading parsing
    const compact = norm.replace(/\s+/g, '');
    const onesMap = {
      'いち': 1, 'いっ': 1, 'ひ': 1, '一': 1, 'に': 2, 'ふ': 2, '二': 2,
      'さん': 3, 'み': 3, '三': 3, 'し': 4, 'よん': 4, 'よ': 4, '四': 4,
      'ご': 5, 'いつ': 5, '五': 5, 'ろく': 6, 'ろっ': 6, 'む': 6, '六': 6,
      'しち': 7, 'なな': 7, '七': 7, 'はち': 8, 'はっ': 8, 'や': 8, '八': 8,
      'く': 9, 'きゅう': 9, 'きゅー': 9, '九': 9
    };
    const juIdx = compact.lastIndexOf('じゅう');
    const kanjiJuIdx = compact.lastIndexOf('十');
    const sepIdx = Math.max(juIdx, kanjiJuIdx);
    const sepLen = juIdx > kanjiJuIdx ? 3 : 1;
    if (sepIdx !== -1) {
      const tensPart = compact.slice(0, sepIdx);
      const onesPart = compact.slice(sepIdx + sepLen);
      let tens = 1;
      for (const [k, v] of Object.entries(onesMap)) { if (tensPart.endsWith(k)) { tens = v; break; } }
      let ones = 0;
      for (const [k, v] of Object.entries(onesMap)) { if (onesPart.startsWith(k)) { ones = v; break; } }
      const total = tens * 10 + ones;
      if (total >= 10 && total <= 81) return total;
    }
    for (const [k, v] of Object.entries(onesMap)) {
      if (compact.endsWith(k)) return v;
    }
    return null;
  }

  function formatMonsterLabel(m, includeCrown = true) {
    if (!m) return '';
    const crown = (includeCrown && m.isAreaBoss) ? '👑 ' : '';
    if (m.isTempleBoss || m.isInfinityBoss || m.isUraBoss || m.isBossSpecial) {
      const sub = m.subtitle || m.tribe || '';
      return sub ? `${sub} ${m.name}` : m.name;
    }
    const tribe = m.tribe || getArea(m.dan).tribe;
    const lv = m.subIndex || m.b || 1;
    return isEn()
      ? `${tribe} Lv.${lv} ${crown}${m.name}`
      : `${tribe} レベル${lv} ${crown}${m.name}`;
  }

  global.KukuData = {
    HERO_CLASSES,
    SPELLS,
    SHOP_ITEMS,
    AREAS,
    ANCIENT_TEMPLE_BOSS,
    INFINITY_BOSSES,
    URA_BOSS,
    URA_SPRITE_KEYS,
    getHeroClass,
    getArea,
    getMonster,
    formatMonsterLabel,
    getAllZukanEntries,
    getLocalizedSpell,
    getLocalizedShopItem,
    getLocalizedTempleBoss,
    getLocalizedInfinityBoss,
    getLocalizedUraBoss,
    makeBlankQuestion,
    expNeededForLevel,
    maxHpForLevel,
    maxMpForLevel,
    atkForLevel,
    critBonusFromShop,
    expectedLvForDan,
    unitHpForDan,
    damageForAttack,
    estHitsLeft,
    parseSpokenAnswer
  };
})(window);
