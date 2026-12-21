import test from 'node:test';
import assert from 'node:assert/strict';
import { readWordCardQuery, wordCardAppUrl, wordCardHtml, wordCardPreview } from './wordCardLink.js';

const O = 'https://www.verserain.com';

test('the link carries the passage, both languages, UI language and referral code into the app', () => {
  const link = readWordCardQuery({ set: 'gen-1', pair: 'he', version: 'cuv', score: '4300', lang: 'zh', ref: 'gZvyq8PkXB' });
  assert.equal(wordCardAppUrl(link, O), `${O}/?cards=gen-1&pair=he&version=cuv&lang=zh&ref=gZvyq8PkXB`);
  const p = wordCardPreview(link, '創世記 1');
  assert.equal(p.title, '🃏 字卡遊戲 · 創世記 1');
  assert.match(p.desc, /中文 ↔ 希伯來文.*我拿了 4300 分，換你挑戰！/);
});

test('no score → an invitation; unknown values are dropped', () => {
  const link = readWordCardQuery({ set: 'a b', pair: 'xx', version: 'nope', score: '-5', lang: 'constructor', ref: '<x>' });
  assert.deepEqual(link, { set: '', pair: '', version: '', score: 0, lang: '', ref: '' });
  assert.equal(wordCardPreview(link).desc, '一起來玩字卡遊戲！');
  assert.equal(wordCardPreview(readWordCardQuery({ lang: 'ar' })).dir, 'rtl');
});

test('the sender\'s name replaces 「我」 in the preview, in the link\'s language', () => {
  const withScore = readWordCardQuery({ set: 'gen-1', score: '5610', lang: 'zh', ref: 'gZvyq8PkXB' });
  assert.equal(wordCardPreview(withScore, '', '大衛').desc, '大衛 拿了 5610 分，換你挑戰！');
  assert.equal(wordCardPreview(withScore, '', '').desc, '我拿了 5610 分，換你挑戰！');
  assert.equal(wordCardPreview(readWordCardQuery({ set: 'gen-1', lang: 'zh' }), '', '大衛').desc, '大衛 邀你一起來玩字卡遊戲！');
  assert.equal(wordCardPreview(readWordCardQuery({ set: 'gen-1', score: '12', lang: 'en' }), '', 'David').desc, 'David scored 12 — your turn!');
  assert.equal(wordCardPreview(withScore, '', 'x'.repeat(40)).desc, `${'x'.repeat(20)} 拿了 5610 分，換你挑戰！`);
  const html = wordCardHtml({ preview: wordCardPreview(withScore, '', '<b>"x"</b>'), destUrl: wordCardAppUrl(withScore, O), pageUrl: O, image: O });
  assert.ok(!html.includes('<b>'));
});

test('every preview language has both named lines', async () => {
  const src = (await import('node:fs')).readFileSync(new URL('./wordCardLink.js', import.meta.url), 'utf8');
  const rows = src.match(/^ {2}\w+: \{ htmlLang: .*$/gm);
  assert.ok(rows.length >= 20);
  for (const r of rows) assert.match(r, /byScore: ".*\{name\}.*\{n\}.*", byInvite: ".*\{name\}.*"/, r.slice(0, 30));
});

test('set titles and ids are escaped in the page', () => {
  const link = readWordCardQuery({ set: '"><script>x' });
  const html = wordCardHtml({ preview: wordCardPreview(link, '<b>"x"</b>'), destUrl: wordCardAppUrl(link, O), pageUrl: O + '/wc?set="><script>x', image: O });
  assert.ok(!html.includes('<b>'));
  assert.equal(html.match(/<script>/g).length, 1);
});
