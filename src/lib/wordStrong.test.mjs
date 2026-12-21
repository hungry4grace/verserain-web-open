// Run: node --test src/lib/wordStrong.test.mjs（npm run test:lib 會跑到）
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { strongUrl, strongLabel, strongRef, derivationRefs } from './wordStrong.js';
import { BIBLE_WORDS } from '../data/bibleWords.js';
import { WORD_STRONG } from '../data/bibleWords.strong.js';

test('strongUrl：有希伯來文編號連希伯來文頁，只有希臘文編號連希臘文頁，都沒有就不連', () => {
  assert.equal(strongUrl({ he: 1 }), 'https://biblehub.com/hebrew/1.htm'); // אָב 父
  assert.equal(strongUrl({ he: 430, gr: 2316 }), 'https://biblehub.com/hebrew/430.htm'); // 兩個都有：希伯來文優先
  assert.equal(strongUrl({ gr: 2424 }), 'https://biblehub.com/greek/2424.htm'); // 耶穌（新約才有的詞）
  assert.equal(strongUrl({}), null);
  assert.equal(strongUrl({ he: 0, gr: -3 }), null);
  assert.equal(strongUrl({ he: 'abc' }), null);
  assert.equal(strongUrl(null), null);
  assert.equal(strongUrl(undefined), null);
});

test('strongRef：這個詞要看哪一筆（語言、代碼、號碼、H935 這種 id、網址）', () => {
  assert.deepEqual(strongRef({ he: 935, gr: 4398 }), { lang: 'he', code: 'H', n: 935, id: 'H935', url: 'https://biblehub.com/hebrew/935.htm' });
  assert.deepEqual(strongRef({ gr: 2424 }), { lang: 'gr', code: 'G', n: 2424, id: 'G2424', url: 'https://biblehub.com/greek/2424.htm' });
  assert.equal(strongRef(null), null);
  assert.equal(strongRef({}), null);
});

test('strongLabel：讀屏／提示用的編號文字', () => {
  assert.equal(strongLabel({ he: 1, gr: 3962 }), "Strong's H1");
  assert.equal(strongLabel({ gr: 2424 }), "Strong's G2424");
  assert.equal(strongLabel(null), '');
});

test('derivationRefs：字源裡的別筆編號切成可以點的一段一段', () => {
  // "or שְׁאֹל; from H7592 (שָׁאַל)"
  const parts = derivationRefs('or שְׁאֹל; from H7592 (שָׁאַל)');
  assert.equal(parts.length, 3);
  assert.deepEqual(parts[0], { text: 'or שְׁאֹל; from ' });
  assert.equal(parts[1].id, 'H7592');
  assert.equal(parts[1].n, 7592);
  assert.deepEqual(parts[1].strong, { he: 7592 });
  assert.equal(parts[1].url, 'https://biblehub.com/hebrew/7592.htm');
  assert.deepEqual(parts[2], { text: ' (שָׁאַל)' });
  // 希臘文字源："of Hebrew origin (H03091)"（前面的 0 不算）
  const g = derivationRefs('of Hebrew origin (H03091); ');
  assert.equal(g.length, 3);
  assert.equal(g[1].id, 'H3091');
  assert.deepEqual(g[1].strong, { he: 3091 });
  const g2 = derivationRefs('from a compound of G1537 (ἐκ) and a derivative of G2564 (καλέω)');
  assert.deepEqual(g2.filter((p) => p.id).map((p) => p.id), ['G1537', 'G2564']);
  // 沒有編號：整段是一個文字
  assert.deepEqual(derivationRefs('a primitive root'), [{ text: 'a primitive root' }]);
  assert.deepEqual(derivationRefs(''), []);
  // 不會誤抓：經文出處的數字、一般英文
  assert.deepEqual(derivationRefs('(Exodus 15:17), from H6942'), [{ text: '(Exodus 15:17), from ' }, { code: 'H', n: 6942, id: 'H6942', url: 'https://biblehub.com/hebrew/6942.htm', strong: { he: 6942 } }]);
});

test('bibleWords.strong.js：詞庫每一個詞都有一筆、不多不少，每筆至少一個正整數編號、範圍正確', () => {
  const ids = BIBLE_WORDS.map((w) => w.id);
  assert.deepEqual(Object.keys(WORD_STRONG).sort(), [...ids].sort());
  for (const id of ids) {
    const s = WORD_STRONG[id];
    assert.ok(s && typeof s === 'object', id);
    assert.ok(s.he === undefined || (Number.isInteger(s.he) && s.he >= 1 && s.he <= 8674), `${id} he ${s.he}`); // Strong's Hebrew 1–8674
    assert.ok(s.gr === undefined || (Number.isInteger(s.gr) && s.gr >= 1 && s.gr <= 5624), `${id} gr ${s.gr}`); // Strong's Greek 1–5624
    assert.ok(s.he || s.gr, `${id} has neither`);
    assert.deepEqual(Object.keys(s).filter((k) => k !== 'he' && k !== 'gr'), [], `${id} unknown keys`);
  }
});

test('bibleWords.strong.js：抽樣核對編號（和 BibleHub 的頁面一致）', () => {
  const he = (id) => WORD_STRONG[id].he;
  const gr = (id) => WORD_STRONG[id].gr;
  assert.equal(he('father'), 1); // אָב — 瑞爸給的例子 https://biblehub.com/hebrew/1.htm
  assert.equal(he('god'), 430); // אֱלֹהִים（不是 H410 אֵל / H433）
  assert.equal(he('jehovah'), 3068); // יְהוָה
  assert.equal(he('say'), 559); // אָמַר
  assert.equal(he('king'), 4428); // מֶלֶךְ
  assert.equal(he('love'), 157); // אָהַב（動詞，第一個編號）
  assert.equal(he('sheol'), 7585); // שְׁאוֹל 陰間
  assert.equal(he('sanctuary'), 4720); // מִקְדָּשׁ 聖所
  assert.equal(he('son'), 1121); // בֵּן
  assert.equal(gr('father'), 3962); // πατήρ
  // 新約才有的詞：希伯來文牌面是 Delitzsch 的譯法，沒有希伯來文編號，只有希臘文的。
  for (const [id, g] of [['jesus', 2424], ['christ', 5547], ['church', 1577], ['faith', 4102], ['holy-spirit', 4151]]) {
    assert.equal(he(id), undefined, `${id} should have no Hebrew number`);
    assert.equal(gr(id), g, `${id}`);
  }
});

test('bibleWords.strong.js：只有希臘文編號的詞＝新約才有的 114 個詞；沒有編號的 0 個', () => {
  const entries = Object.values(WORD_STRONG);
  const grOnly = entries.filter((s) => !s.he).length;
  const none = entries.filter((s) => !s.he && !s.gr).length;
  assert.equal(grOnly, 114); // words.src.mjs 裡 H 欄空著的詞數（scripts/word-bank/strongs.mjs 會印）
  assert.equal(none, 0);
  assert.equal(entries.filter((s) => s.he).length, BIBLE_WORDS.length - grOnly);
});
