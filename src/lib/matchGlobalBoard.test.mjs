// node --test src/lib/matchGlobalBoard.test.mjs
import { test } from 'node:test';
import assert from 'node:assert';
import { sortPairs, pickPair, pageOf, PAGE_SIZE } from './matchGlobalBoard.js';

test('切換鈕：認識的配對照固定順序，不認識的排後面照字母，雜訊去掉、重複去掉', () => {
  assert.deepStrictEqual(sortPairs(['zh-he', 'zh-en']), ['zh-en', 'zh-he']);
  assert.deepStrictEqual(sortPairs(['he-zh', 'en-zh', 'he-en', 'zh-he', 'zh-en', 'en-he']), ['zh-en', 'zh-he', 'he-en', 'he-zh', 'en-zh', 'en-he']);
  assert.deepStrictEqual(sortPairs(['ja-en', 'ko-zh', 'zh-he', 'ja-en']), ['zh-he', 'ja-en', 'ko-zh']);
  assert.deepStrictEqual(sortPairs(['zh-he', '', 'zh', 'zh-en<script>', 'zh-en', 42, null]), ['zh-en', 'zh-he']);
  assert.deepStrictEqual(sortPairs([]), []);
  assert.deepStrictEqual(sortPairs(null), []);
  assert.deepStrictEqual(sortPairs('zh-en'), []);
});

test('選中的配對：在清單裡就用它，不然用第一個；清單空的回 null', () => {
  assert.strictEqual(pickPair('zh-he', ['zh-en', 'zh-he']), 'zh-he');
  assert.strictEqual(pickPair('zh-en', ['zh-he']), 'zh-he');
  assert.strictEqual(pickPair(null, ['zh-he', 'zh-en']), 'zh-en');
  assert.strictEqual(pickPair('zh-he', []), null);
  assert.strictEqual(pickPair('zh-he', null), null);
});

test('一頁 10 位：總頁數至少 1、頁碼夾在範圍內', () => {
  const rows = Array.from({ length: 23 }, (_, i) => ({ name: 'p' + i }));
  assert.strictEqual(PAGE_SIZE, 10);
  assert.deepStrictEqual(pageOf(rows, 1).rows.map((r) => r.name), ['p0', 'p1', 'p2', 'p3', 'p4', 'p5', 'p6', 'p7', 'p8', 'p9']);
  assert.deepStrictEqual([pageOf(rows, 2).rows.length, pageOf(rows, 3).rows.length, pageOf(rows, 3).pages], [10, 3, 3]);
  assert.deepStrictEqual(pageOf(rows, 0), { rows: pageOf(rows, 1).rows, page: 1, pages: 3 });
  assert.deepStrictEqual(pageOf(rows, 99), { rows: pageOf(rows, 3).rows, page: 3, pages: 3 });
  assert.deepStrictEqual(pageOf([], 1), { rows: [], page: 1, pages: 1 });
  assert.deepStrictEqual(pageOf(undefined, 2), { rows: [], page: 1, pages: 1 });
});
