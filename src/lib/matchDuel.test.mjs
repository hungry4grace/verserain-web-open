// Run: node --test src/lib/matchDuel.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  MATCH_DUEL_MODE, duelBaseFor, duelPairLang, duelGroups, duelCapacity, pickDuelWords, seededRng,
  buildDuelSetup, duelRoundFromEntry, describeDuel, duelRoundLabel, langName,
} from './matchDuel.js';
import { BIBLE_WORDS } from '../data/bibleWords.js';
import { passageWordPool, fillerWords } from './passageWords.js';

const t = (zh) => zh;
const JOHN316 = '「神愛世人，甚至將他的獨生子賜給他們，叫一切信他的，不至滅亡，反得永生。';
const pool = passageWordPool(BIBLE_WORDS, [JOHN316, '起初，神創造天地。地是空虛混沌，淵面黑暗；神的靈運行在水面上。'], 'zh');

// 一副牌＝上半（主語言，依翻開順序）接下半（攤開的第二語言）。
const deck = (r) => r.board.top.concat(r.board.bottom);

test('模式名稱沿用 *_solo 管道', () => {
  assert.equal(MATCH_DUEL_MODE, 'match_solo');
});

test('主語言跟著自己的聖經版本；第二語言撞到主語言就換一個', () => {
  assert.equal(duelBaseFor('cuv'), 'zh');
  assert.equal(duelBaseFor('niv'), 'en');
  assert.equal(duelBaseFor('he'), 'he');
  assert.equal(duelBaseFor('ja'), 'zh');
  assert.equal(duelPairLang('en', 'zh'), 'en');
  assert.equal(duelPairLang('en', 'en'), 'zh');
  assert.equal(duelPairLang('zh', 'zh'), 'en');
  assert.equal(duelPairLang('he', 'he'), 'zh');
  assert.equal(duelPairLang('ja', 'zh'), '');
});

test('相撞的詞分在同一組（靈和風在希伯來文都是 רוּחַ）', () => {
  const spirit = BIBLE_WORDS.find((w) => w.id === 'spirit');
  const wind = BIBLE_WORDS.find((w) => w.id === 'wind');
  const god = BIBLE_WORDS.find((w) => w.id === 'god');
  assert.equal(duelGroups([spirit, wind, god]).length, 2);
  assert.equal(duelCapacity([spirit, wind, god]), 2);
});

test('同一個種子 → 同樣的詞；不同種子通常不同', () => {
  const a = pickDuelWords(pool, seededRng(42)).map((w) => w.id);
  const b = pickDuelWords(pool, seededRng(42)).map((w) => w.id);
  assert.deepEqual(a, b);
  assert.equal(a.length, 6);
  const others = new Set();
  for (let s = 1; s < 20; s += 1) others.add(pickDuelWords(pool, seededRng(s)).map((w) => w.id).sort().join());
  assert.ok(others.size > 1);
});

test('房主的設定 → 每個人用自己的語言產生同一副牌（同樣的詞、同樣的位置）', () => {
  const entries = buildDuelSetup({ title: '約翰福音 3:16', pool, lang: 'en', boards: 3, seed: 12345 });
  assert.equal(entries.length, 3);
  assert.equal(entries[0].match.pairs, 6);
  assert.equal(entries[1].match.board, 1);
  const zh = duelRoundFromEntry(entries[0], 'cuv', BIBLE_WORDS);
  const en = duelRoundFromEntry(entries[0], 'kjv', BIBLE_WORDS);
  const he = duelRoundFromEntry(entries[0], 'he', BIBLE_WORDS);
  assert.equal(zh.base, 'zh'); assert.equal(zh.pair, 'en');
  assert.equal(en.base, 'en'); assert.equal(en.pair, 'zh');
  assert.equal(he.base, 'he'); assert.equal(he.pair, 'en');
  assert.equal(deck(zh).length, 12);
  // 同樣的位置、同樣的詞（key）、同一面（主／副）
  assert.deepEqual(deck(zh).map((c) => c.key + c.side), deck(en).map((c) => c.key + c.side));
  assert.deepEqual(deck(zh).map((c) => c.key + c.side), deck(he).map((c) => c.key + c.side));
  const simp = duelRoundFromEntry(entries[0], 'cuvs', BIBLE_WORDS);
  assert.ok(deck(simp).some((c) => c.lang === 'zh' && /[爱灵这说]/.test(c.text)) || simp.zhScript === 'hans');
  // 第二版換一副牌
  const zh2 = duelRoundFromEntry(entries[1], 'cuv', BIBLE_WORDS);
  assert.notDeepEqual(deck(zh).map((c) => c.key), deck(zh2).map((c) => c.key));
});

test('詞不夠 6 組或資料不全 → 不能開賽', () => {
  assert.deepEqual(buildDuelSetup({ title: 'x', pool: pool.slice(0, 3), lang: 'en', boards: 1, seed: 1 }), []);
  assert.deepEqual(buildDuelSetup({ title: 'x', pool, lang: 'ja', boards: 1, seed: 1 }), []);
  assert.equal(duelRoundFromEntry({ reference: 'x' }, 'cuv', BIBLE_WORDS), null);
  assert.equal(duelRoundFromEntry({ match: { pool: ['love'], lang: 'en', seed: 1, board: 0 } }, 'cuv', BIBLE_WORDS), null);
  assert.equal(duelRoundFromEntry(buildDuelSetup({ title: 'x', pool, lang: 'en', boards: 1, seed: 1 })[0], 'cuv', null), null);
});

test('說明文字與回合標籤', () => {
  assert.equal(describeDuel({ base: 'zh', pair: 'he', boards: 3 }, t), '字卡遊戲 · 中文 ↔ 希伯來文 · 3 回合');
  assert.equal(duelRoundLabel(0, 3, t), '第 1/3 回合');
});

test('一節經文不夠 6 組 → 用常見詞補，經文的詞每回合都在，每個人的牌一樣', () => {
  const short = passageWordPool(BIBLE_WORDS, ['因為你的財寶在那裡，你的心也在那裡。'], 'zh');
  assert.ok(duelCapacity(short) < 6);
  assert.deepEqual(buildDuelSetup({ title: '馬太福音 6:21', pool: short, lang: 'en', boards: 2, seed: 7 }), []);
  const entries = buildDuelSetup({ title: '馬太福音 6:21', pool: short, lang: 'en', boards: 2, seed: 7, fill: fillerWords(BIBLE_WORDS, short) });
  assert.equal(entries.length, 2);
  assert.equal(entries[0].match.core, short.length);
  assert.ok(entries[0].match.pool.length <= short.length + 40);
  const zh = duelRoundFromEntry(entries[0], 'cuv', BIBLE_WORDS);
  const en = duelRoundFromEntry(entries[0], 'kjv', BIBLE_WORDS);
  assert.equal(deck(zh).length, 12);
  assert.deepEqual(deck(zh).map((c) => c.key + c.side), deck(en).map((c) => c.key + c.side));
  for (const e of entries) {
    const keys = new Set(deck(duelRoundFromEntry(e, 'cuv', BIBLE_WORDS)).map((c) => c.key));
    for (const w of short) assert.ok(keys.has(w.id), `${w.id} 在牌裡`);
  }
  // 經文的詞夠的時候不補（房間裡只有經文的詞）。
  const full = buildDuelSetup({ title: 'x', pool, lang: 'en', boards: 1, seed: 1, fill: fillerWords(BIBLE_WORDS, pool) });
  assert.equal(full[0].match.core, undefined);
  assert.equal(full[0].match.pool.length, pool.length);
});

test('希臘文當第二語言（瑞爸 2026-12-13）：選得到、那局的詞都有希臘文、希臘文撞字的詞分在同一組', async () => {
  const { default: EL } = await import('../data/bibleWords.el.js');
  assert.equal(duelPairLang('el', 'zh'), 'el');
  assert.equal(duelPairLang('el', 'en'), 'el');
  assert.equal(duelPairLang('el', 'he'), 'el');
  assert.equal(duelPairLang('el', 'el'), ''); // 主語言沒有希臘文
  assert.equal(duelBaseFor('el'), 'zh'); // 希臘文版本的玩家，對戰主語言用中文
  for (const x of BIBLE_WORDS) x.el = EL[x.id];
  assert.equal(langName('el', t), '希臘文');
  const spirit = BIBLE_WORDS.find((x) => x.id === 'spirit');
  const holy = BIBLE_WORDS.find((x) => x.id === 'holy-spirit');
  assert.equal(spirit.el, holy.el); // πνεῦμα
  assert.ok(duelGroups([spirit, holy]).some((g) => g.includes(spirit) && g.includes(holy)));
  const fill = fillerWords(BIBLE_WORDS, pool, 'el').slice(0, 40);
  const boards = buildDuelSetup({ title: 't', pool, lang: 'el', boards: 2, seed: 7, fill });
  assert.equal(boards.length, 2);
  const ids = boards.flatMap((b) => b.match.pool);
  assert.ok(ids.length >= 12);
  for (const id of ids) assert.ok(EL[id], `round has a word without Greek: ${id}`);
});
