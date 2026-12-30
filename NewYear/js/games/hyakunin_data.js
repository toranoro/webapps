/* New Year Game Pack - Hyakunin Isshu Data (20 iconic classic poems)
 * Structured cleanly so expanding to all 100 poems later is drop-in!
 * Fields: num (1..100), kami (上の句), shimo (下の句), kimari (決まり字),
 *         author (歌人), type ('tono'|'hime'|'bozu'|'semimaru')
 */
'use strict';

window.NYGP = window.NYGP || {};
NYGP.DATA = NYGP.DATA || {};

NYGP.DATA.hyakunin = [
  {
    num: 1,
    kami: 'あきのたの かりほのいほの とまをあらみ',
    shimo: 'わがころもでは つゆにぬれつつ',
    kimari: 'あきの',
    author: '天智天皇',
    type: 'tono'
  },
  {
    num: 2,
    kami: 'はるすぎて なつきにけらし しろたへの',
    shimo: 'ころもほすてふ あまのかぐやま',
    kimari: 'はるす',
    author: '持統天皇',
    type: 'hime'
  },
  {
    num: 3,
    kami: 'あしびきの やまどりのをの しだりをの',
    shimo: 'ながながしよを ひとりかもねむ',
    kimari: 'あし',
    author: '柿本人麻呂',
    type: 'tono'
  },
  {
    num: 4,
    kami: 'たごのうらに うちいでてみれば しろたへの',
    shimo: 'ふじのたかねに ゆきはふりつつ',
    kimari: 'たご',
    author: '山部赤人',
    type: 'tono'
  },
  {
    num: 5,
    kami: 'おくやまに もみぢふみわけ なくしかの',
    shimo: 'こゑきくときぞ あきはかなしき',
    kimari: 'おく',
    author: '猿丸大夫',
    type: 'tono'
  },
  {
    num: 8,
    kami: 'わがいほは みやこのたつみ しかぞすむ',
    shimo: 'よをうぢやまと ひとはいふなり',
    kimari: 'わがい',
    author: '喜撰法師',
    type: 'bozu'
  },
  {
    num: 9,
    kami: 'はなのいろは うつりにけりな いたづらに',
    shimo: 'わがみよにふる ながめせしまに',
    kimari: 'はなの',
    author: '小野小町',
    type: 'hime'
  },
  {
    num: 10,
    kami: 'これやこの ゆくもかへるも わかれては',
    shimo: 'しるもしらぬも あふさかのせき',
    kimari: 'これ',
    author: '蝉丸',
    type: 'semimaru'
  },
  {
    num: 12,
    kami: 'あまつかぜ くものかよひぢ ふきとぢよ',
    shimo: 'をとめのすがた しばしとどめむ',
    kimari: 'あまつ',
    author: '僧正遍昭',
    type: 'bozu'
  },
  {
    num: 15,
    kami: 'きみがため はるののにいでて わかなつむ',
    shimo: 'わがころもでに ゆきはふりつつ',
    kimari: 'きみがためは',
    author: '光孝天皇',
    type: 'tono'
  },
  {
    num: 16,
    kami: 'たちわかれ いなばのやまの みねにおふる',
    shimo: 'まつとしきかば いまかへりこむ',
    kimari: 'たち',
    author: '中納言行平',
    type: 'tono'
  },
  {
    num: 17,
    kami: 'ちはやぶる かみよもきかず たつたがは',
    shimo: 'からくれなゐに みづくくるとは',
    kimari: 'ちは',
    author: '在原業平朝臣',
    type: 'tono'
  },
  {
    num: 22,
    kami: 'ふくからに あきのくさきの しをるれば',
    shimo: 'むべやまかぜを あらしといふらむ',
    kimari: 'ふ',
    author: '文屋康秀',
    type: 'tono'
  },
  {
    num: 23,
    kami: 'つきみれば ちぢにものこそ かなしけれ',
    shimo: 'わがみひとつの あきにはあらねど',
    kimari: 'つき',
    author: '大江千里',
    type: 'tono'
  },
  {
    num: 24,
    kami: 'このたびは ぬさもとりあえず たむけやま',
    shimo: 'もみぢのにしき かみのまにまに',
    kimari: 'この',
    author: '菅家',
    type: 'tono'
  },
  {
    num: 35,
    kami: 'ひとはいさ こころもしらず ふるさとは',
    shimo: 'はなぞむかしの かににほひける',
    kimari: 'ひと',
    author: '紀貫之',
    type: 'tono'
  },
  {
    num: 40,
    kami: 'しのぶれど いろにいでにけり わがこひは',
    shimo: 'ものやおもふと ひとのとふまで',
    kimari: 'しの',
    author: '平兼盛',
    type: 'tono'
  },
  {
    num: 43,
    kami: 'あひみての のちのこころに くらぶれば',
    shimo: 'むかしはものを おもはざりけり',
    kimari: 'あひ',
    author: '権中納言敦忠',
    type: 'tono'
  },
  {
    num: 56,
    kami: 'あらざらむ このよのほかの おもひでに',
    shimo: 'いまひとたびの あふこともがな',
    kimari: 'あらざ',
    author: '和泉式部',
    type: 'hime'
  },
  {
    num: 69,
    kami: 'あらしふく みむろのやまの もみぢばは',
    shimo: 'たつたのかはの にしきなりけり',
    kimari: 'あらし',
    author: '能因法師',
    type: 'bozu'
  }
];
