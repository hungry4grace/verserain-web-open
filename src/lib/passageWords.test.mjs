// Run: node --test src/lib/passageWords.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  baseLangForVersion, zhScriptForVersion, pairLangsFor, wordText, plainHebrew,
  passageWordPool, distinctPairCount, matchAvailable, playablePairLangs, pickRound, MATCH_PAIRS, fillerWords, resolveWordCards,
} from './passageWords.js';
import { EXTRA_CARD_LANGS, cardBaseForVersion, isExtraCardLang, extraCardPool, isRtlCardLang, usesParallelZh } from './passageWords.js';
import { buildDeck } from './flashcardMatch.js';
import { BIBLE_WORDS } from '../data/bibleWords.js';
import AR_WORDS from '../data/bibleWords.ar.js';

const w = (id, rank, zhHant, en, he, extra = {}) => ({
  id, rank, zhHant, zhHans: extra.zhHans || zhHant, zhAlt: extra.zhAlt || [], zhAltHans: extra.zhAltHans || extra.zhAlt || [],
  en, enForms: extra.enForms || [en.toLowerCase()], enExact: extra.enExact, he, heForms: extra.heForms || [plainHebrew(he)],
});
const BANK = [
  w('jehovah', 1, '耶和華', 'Jehovah', 'יְהוָה', { enForms: ['jehovah'], enExact: ['LORD'] }),
  w('son', 2, '子', 'son', 'בֵּן', { enForms: ['son', 'sons'], heForms: ['בן', 'בנו'] }),
  w('day', 3, '日子', 'day', 'יוֹם', { enForms: ['day', 'days'] }),
  w('lord', 4, '主', 'Lord', 'אָדוֹן', { enForms: ['lord', 'lords'] }),
  w('spirit', 5, '靈', 'spirit', 'רוּחַ'),
  w('wind', 6, '風', 'wind', 'רוּחַ'),
  w('love', 7, '愛', 'love', 'אָהַב', { enForms: ['love', 'loved', 'loveth'], zhAlt: ['慈愛'] }),
  w('holy-spirit', 8, '聖靈', 'Holy Spirit', 'רוּחַ הַקֹּדֶשׁ', { enForms: ['holy spirit', 'holy ghost'] }),
  w('love2', 9, '慈愛', 'steadfast love', 'חֶסֶד', { enForms: ['mercy'] }),
];

test('主語言跟著聖經版本', () => {
  assert.equal(baseLangForVersion('cuv'), 'zh');
  assert.equal(baseLangForVersion('cuvs-pinyin'), 'zh');
  assert.equal(baseLangForVersion('cuv-yue'), 'zh');
  assert.equal(baseLangForVersion('niv'), 'en');
  assert.equal(baseLangForVersion('he'), 'he');
  assert.equal(baseLangForVersion('ja'), null);
  assert.equal(baseLangForVersion('tw'), null);
  assert.equal(zhScriptForVersion('cuvs'), 'hans');
  assert.equal(zhScriptForVersion('cuv'), 'hant');
  assert.deepEqual(pairLangsFor('zh'), ['en', 'he', 'el']); // 希臘文是第四個語言（2026-12-13）
  assert.equal(wordText(BANK[6], 'zh', 'hans'), '愛');
});

test('中文：長的詞先比，「日子」不會也算成「子」；主要寫法優先於其他譯法', () => {
  const ids = (t) => passageWordPool(BANK, [t], 'zh').map((x) => x.id);
  assert.deepEqual(ids('這日子'), ['day']);
  assert.deepEqual(ids('人子與日子'), ['son', 'day']);
  assert.deepEqual(ids('他的慈愛'), ['love2']);
  assert.deepEqual(ids('聖靈與靈'), ['spirit', 'holy-spirit']);
  assert.deepEqual(passageWordPool(BANK, ['耶和華 是 我的 主'], 'zh').map((x) => x.id), ['jehovah', 'lord']);
});

test('英文：變化形、全大寫 LORD、片語、所有格', () => {
  const ids = (t) => passageWordPool(BANK, [t], 'en').map((x) => x.id);
  assert.deepEqual(ids('The LORD loved his Son'), ['jehovah', 'son', 'love']);
  assert.deepEqual(ids('the Lord of lords'), ['lord']);
  assert.deepEqual(ids("the Holy Ghost came on the Lord's day"), ['day', 'lord', 'holy-spirit']);
  assert.deepEqual(ids('sonnet'), []);
});

test('希伯來文：去母音點、帶字首也找得到', () => {
  const ids = (t) => passageWordPool(BANK, [t], 'he').map((x) => x.id);
  assert.deepEqual(ids('וּבְנוֹ'), ['son']);
  assert.deepEqual(ids('יְהוָה'), ['jehovah']);
  assert.deepEqual(ids('הָרוּחַ'), ['spirit']);
});

test('撞字的詞不會在同一局：靈和風在希伯來文都是 רוּחַ', () => {
  const pool = [BANK[4], BANK[5]];
  assert.equal(distinctPairCount(pool, 'zh', 'he'), 1);
  assert.equal(distinctPairCount(pool, 'zh', 'en'), 2);
});

test('不到 6 組就不能玩；抽出來的一局不撞字、每次不一樣', () => {
  assert.equal(matchAvailable(BANK.slice(0, 5), 'zh', 'en'), false);
  const text = ['「神愛世人，甚至將他的獨生子賜給他們，叫一切信他的，不至滅亡，反得永生。'];
  const pool = passageWordPool(BIBLE_WORDS, text, 'zh');
  assert.ok(matchAvailable(pool, 'zh', 'en'));
  assert.deepEqual(playablePairLangs(pool, 'zh'), ['en', 'he']);
  const seen = new Set();
  for (let i = 0; i < 20; i += 1) {
    const round = pickRound(pool, 'zh', 'he');
    assert.equal(round.length, MATCH_PAIRS);
    assert.equal(new Set(round.map((x) => plainHebrew(x.he))).size, MATCH_PAIRS);
    seen.add(round.map((x) => x.id).sort().join());
  }
  assert.ok(seen.size > 1, 'different words across plays');
});

test('真實經文：約翰福音 3:16、詩篇 23:1、創世記 1:1', () => {
  const zh = passageWordPool(BIBLE_WORDS, ['「神愛世人，甚至將他的獨生子賜給他們，叫一切信他的，不至滅亡，反得永生。'], 'zh').map((x) => x.zhHant);
  for (const z of ['神', '愛', '信', '滅亡', '永生']) assert.ok(zh.includes(z), z);
  const en = passageWordPool(BIBLE_WORDS, ['The LORD is my shepherd; I shall not want.'], 'en').map((x) => x.zhHant);
  assert.ok(en.includes('耶和華') && en.includes('牧者'), en.join());
  const he = passageWordPool(BIBLE_WORDS, ['בְּרֵאשִׁית בָּרָא אֱלֹהִים אֵת הַשָּׁמַיִם וְאֵת הָאָרֶץ׃'], 'he').map((x) => x.zhHant);
  assert.deepEqual(he.sort(), ['創造', '地', '天', '神', '起初'].sort());
});

test('一節經文不夠 6 組：經文的詞全部上桌，其他用常見詞補，每局補的不一樣', () => {
  const verse = ['因為你的財寶在那裡，你的心也在那裡。'];
  const pool = passageWordPool(BIBLE_WORDS, verse, 'zh', 'hant');
  assert.ok(pool.length > 0 && pool.length < MATCH_PAIRS);
  assert.deepEqual(playablePairLangs(pool, 'zh', 'hant'), []);
  const fill = fillerWords(BIBLE_WORDS, pool);
  assert.ok(fill.every((x) => x.rank <= 400 && x.cat !== 'name' && !pool.includes(x)));
  assert.deepEqual(playablePairLangs(pool, 'zh', 'hant', fill), ['en', 'he']);
  const seen = new Set();
  for (let i = 0; i < 8; i += 1) {
    const round = pickRound(pool, 'zh', 'he', Math.random, 'hant', MATCH_PAIRS, fill);
    assert.equal(round.length, MATCH_PAIRS);
    for (const p of pool) assert.ok(round.includes(p), `經文的詞 ${p.id} 每局都在`);
    seen.add(round.map((x) => x.id).sort().join());
  }
  assert.ok(seen.size > 1);
  // 經文的詞夠的時候不動到補的詞。
  const john = passageWordPool(BIBLE_WORDS, ['「神愛世人，甚至將他的獨生子賜給他們，叫一切信他的，不至滅亡，反得永生。'], 'zh', 'hant');
  const r = pickRound(john, 'zh', 'en', Math.random, 'hant', MATCH_PAIRS, fillerWords(BIBLE_WORDS, john));
  assert.ok(r.every((x) => john.includes(x)));
});

// ── 其他語言（日、韓、西、印尼、馬來文）────────────────────────────────

test('其他語言：版本對到主語言，第二語言是英中希；對戰用的 baseLangForVersion 不變', () => {
  assert.equal(cardBaseForVersion('ja'), 'ja');
  assert.equal(cardBaseForVersion('ja-njb'), 'ja');
  assert.equal(cardBaseForVersion('ko'), 'ko');
  assert.equal(cardBaseForVersion('es'), 'es');
  assert.equal(cardBaseForVersion('id'), 'id');
  assert.equal(cardBaseForVersion('ms'), 'ms');
  assert.equal(cardBaseForVersion('cuv'), 'zh');
  assert.equal(cardBaseForVersion('de'), 'de');
  assert.equal(cardBaseForVersion('fr'), 'fr');
  assert.equal(cardBaseForVersion('pt'), 'pt');
  // 2026-12-01：波斯、阿拉伯、土耳其、俄、印地、緬甸、越南文
  for (const v of ['fa', 'ar', 'tr', 'ru', 'hi', 'my', 'vi']) {
    assert.equal(cardBaseForVersion(v), v, v);
    assert.ok(isExtraCardLang(v), v);
    assert.equal(baseLangForVersion(v), null, `${v}: 對戰仍只有中英希`);
    assert.deepEqual(pairLangsFor(v), ['en', 'zh', 'he'], v);
  }
  // 高棉文沒有聖經經文，不做字卡。
  assert.equal(cardBaseForVersion('km'), null);
  assert.ok(!isExtraCardLang('km'));
  assert.equal(baseLangForVersion('ja'), null);
  assert.deepEqual(pairLangsFor('ja'), ['en', 'zh', 'he']);
  assert.ok(EXTRA_CARD_LANGS.every(isExtraCardLang));
  assert.ok(!isExtraCardLang('zh'));
});

test('其他語言：用和合本找詞、只留有詞表的詞，牌上是那個語言', () => {
  const words = [
    { id: 'love', rank: 50, cat: 'concept', zhHant: '愛', zhHans: '爱', en: 'love', he: 'אָהַב', ja: '愛する' },
    { id: 'world', rank: 80, cat: 'concept', zhHant: '世人', zhHans: '世人', en: 'world', he: 'עוֹלָם', ja: '世' },
    { id: 'god', rank: 3, cat: 'concept', zhHant: '神', zhHans: '神', en: 'God', he: 'אֱלֹהִים' }, // 沒有日文
  ];
  const pool = extraCardPool(words, ['神愛世人，甚至將他的獨生子賜給他們'], 'ja');
  assert.deepEqual(pool.map((w) => w.id).sort(), ['love', 'world']);
  assert.deepEqual(extraCardPool(words, ['神愛世人'], 'zh'), []);
  assert.deepEqual(fillerWords(words, [], 'ja').map((w) => w.id).sort(), ['love', 'world']);
  assert.equal(fillerWords(words, []).length, 3);
  const deck = buildDeck(pool, 'ja', 'en');
  assert.deepEqual(deck.slice(0, 2).map((c) => c.lang), ['ja', 'ja']);
  assert.deepEqual(deck.slice(0, 2).map((c) => c.text).sort(), ['世', '愛する']);
  assert.equal(wordText(words[2], 'ja'), '');
});

test('由右到左：希伯來、阿拉伯、波斯文；其他都不是', () => {
  for (const l of ['he', 'ar', 'fa']) assert.ok(isRtlCardLang(l), l);
  for (const l of ['zh', 'en', 'ja', 'ru', 'hi', 'my', 'vi', 'tr']) assert.ok(!isRtlCardLang(l), l);
});

test('其他語言的和合本全部抓不到：照樣用常見詞墊底開局（瑞爸 2026-12-03）', () => {
  // 日文詞表：love、world 有日文，god 沒有 → 墊底只能用前兩個，湊不滿 6 組 → 不能玩
  const small = [
    { id: 'love', rank: 50, cat: 'concept', zhHant: '愛', zhHans: '爱', en: 'love', he: 'אָהַב', ja: '愛する' },
    { id: 'world', rank: 80, cat: 'concept', zhHant: '世人', zhHans: '世人', en: 'world', he: 'עוֹלָם', ja: '世' },
    { id: 'god', rank: 3, cat: 'concept', zhHant: '神', zhHans: '神', en: 'God', he: 'אֱלֹהִים' }, // 沒有日文
  ];
  assert.equal(resolveWordCards(small, { base: 'ja', pool: [], parallel: true }), null);
  // 真實阿拉伯文詞表：常見詞（rank ≤ 400、有阿拉伯文）夠 6 組 → pool 空、fill 上桌，三種第二語言都能玩
  const words = BIBLE_WORDS.map((w) => ({ ...w, ar: AR_WORDS[w.id] || '' }));
  const r = resolveWordCards(words, { base: 'ar', pool: [], parallel: true });
  assert.ok(r, '和合本抓不到也要能玩');
  assert.deepEqual(r.pool, []);
  assert.ok(r.fill.length >= MATCH_PAIRS && r.fill.every((w) => w.ar && w.rank <= 400 && w.cat !== 'name'));
  assert.deepEqual(r.langs, ['en', 'zh', 'he']);
  assert.deepEqual(r.filled, ['en', 'zh', 'he'], '三種第二語言都是靠補詞才湊到 6 組');
  // 抓到一些經文詞時照舊：經文詞優先、不夠的補（神愛世人 → 神、人、愛 三個詞，不到 6 組）
  const pool = extraCardPool(words, ['神愛世人'], 'ar');
  assert.deepEqual(pool.map((w) => w.zhHant).sort(), ['人', '愛', '神']);
  const r2 = resolveWordCards(words, { base: 'ar', pool, parallel: true });
  assert.ok(r2.fill.length && r2.fill.every((w) => !pool.includes(w)));
  assert.deepEqual(r2.langs, ['en', 'zh', 'he']);
  // 中英希的經文詞來自本機文字，不走這條路：一個詞都沒有就還是不能玩（挑戰視窗的舊規則不變）
  assert.equal(resolveWordCards(BIBLE_WORDS, { base: 'zh', pool: [], withFill: true }), null);
  // 中英希有詞但不到 6 組：挑戰視窗用常見詞補
  const few = passageWordPool(BIBLE_WORDS, ['因為你的財寶在那裡，你的心也在那裡。'], 'zh', 'hant');
  const r3 = resolveWordCards(BIBLE_WORDS, { base: 'zh', pool: few, withFill: true });
  assert.deepEqual(r3.langs, ['en', 'he']);
  assert.ok(r3.fill.length > 0);
  // 沒開 withFill 的中英希：不補詞，不到 6 組就不能玩
  assert.equal(resolveWordCards(BIBLE_WORDS, { base: 'zh', pool: few }), null);
  assert.equal(resolveWordCards(BIBLE_WORDS, { base: '' }), null);
});

test('台語漢字本：用中文卡，找詞用同一段的和合本；對戰的主語言判斷不變', () => {
  assert.equal(cardBaseForVersion('tw'), 'zh');
  assert.ok(usesParallelZh('tw'));
  assert.ok(!usesParallelZh('cuv'));
  assert.ok(!isExtraCardLang('tw'));
  assert.equal(baseLangForVersion('tw'), null);
  // 和合本的經文（parallelZh 抓來的）找得到詞，牌上是中文
  const pool = passageWordPool(BIBLE_WORDS, ['神愛世人，甚至將他的獨生子賜給他們，叫一切信他的，不至滅亡，反得永生。'], 'zh', 'hant');
  assert.ok(pool.some((x) => x.zhHant === '神'));
  assert.ok(playablePairLangs(pool, 'zh', 'hant', fillerWords(BIBLE_WORDS, pool)).includes('en'));
});

test('希臘文（第四語言，瑞爸 2026-12-13）：中英希都選得到它；希臘文版本當主語言，用和合本找詞；沒有希臘字的詞略過', async () => {
  const { default: EL } = await import('../data/bibleWords.el.js');
  const { WORD_STRONG } = await import('../data/bibleWords.strong.js');
  assert.deepEqual(pairLangsFor('en'), ['zh', 'he', 'el']);
  assert.deepEqual(pairLangsFor('he'), ['zh', 'en', 'el']);
  assert.deepEqual(pairLangsFor('el'), ['zh', 'en', 'he']);
  assert.deepEqual(pairLangsFor('ja'), ['en', 'zh', 'he']);
  assert.equal(cardBaseForVersion('el'), 'el');
  assert.equal(usesParallelZh('el'), true);
  assert.equal(cardBaseForVersion('tw'), 'zh');
  assert.equal(baseLangForVersion('el'), null); // 對戰的主語言仍是中英希
  for (const x of BIBLE_WORDS) { x.el = EL[x.id]; x.strong = WORD_STRONG[x.id] || null; }
  assert.equal(EL.say, 'λέγω');
  assert.equal(wordText(BIBLE_WORDS.find((x) => x.id === 'say'), 'el'), 'λέγω');
  assert.equal(EL.jehovah, undefined);
  assert.ok(Object.keys(EL).length >= 900 && Object.keys(EL).length <= 949);
  const JOHN = '「神愛世人，甚至將他的獨生子賜給他們，叫一切信他的，不至滅亡，反得永生。';
  // 主語言是希臘文：在同一段的和合本找詞，只留有希臘文的
  const pool = extraCardPool(BIBLE_WORDS, [JOHN], 'el');
  assert.ok(pool.length >= 3 && pool.every((x) => typeof x.el === 'string' && x.el));
  const fill = fillerWords(BIBLE_WORDS, pool, 'el');
  assert.ok(fill.length >= 100 && fill.every((x) => !!x.el));
  const r = resolveWordCards(BIBLE_WORDS, { base: 'el', pool, parallel: true });
  assert.deepEqual(r.langs, ['zh', 'en', 'he']);
  // 中文當主語言：第二語言選得到希臘文（不夠 6 組時用有希臘文的常見詞補）
  const zhPool = passageWordPool(BIBLE_WORDS, [JOHN], 'zh');
  assert.ok(playablePairLangs(zhPool, 'zh', 'hant', fill).includes('el'));
  // 牌面：希臘文那一側是 Strong's 字典形式；靈／聖靈的希臘文都是 πνεῦμα → 同一局只出一個
  const round = pickRound(zhPool, 'zh', 'el', seeded(3), 'hant', MATCH_PAIRS, fill);
  assert.equal(round.length, MATCH_PAIRS);
  assert.ok(round.every((x) => !!x.el));
  const greek = round.map((x) => x.el);
  assert.equal(new Set(greek).size, greek.length);
  const deck = buildDeck(round, 'zh', 'el', seeded(3), 'hant');
  assert.equal(deck.filter((c) => c.lang === 'el' && c.text).length, MATCH_PAIRS);
  assert.equal(deck.filter((c) => c.lang === 'el' && c.text === 'πνεῦμα').length <= 1, true);
});

// 固定種子的亂數（跟遊戲無關，只讓測試可以重跑）
function seeded(a) {
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
