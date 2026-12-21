// 「回饋列表」小工具。Run: node --test src/lib/feedbackAdmin.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newestFirst, shortDevice, taipeiTime } from './feedbackAdmin.js';

test('shortDevice', () => {
  assert.equal(shortDevice('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1'), 'iPhone · Safari');
  assert.equal(shortDevice('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36'), 'Mac · Chrome');
  assert.equal(shortDevice('Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/130.0 Mobile Safari/537.36 Line/14.0'), 'Android · LINE');
  assert.equal(shortDevice(''), '—');
});

test('taipeiTime', () => {
  assert.equal(taipeiTime('2026-11-27T08:05:00.000Z'), '2026-11-27 16:05');
  assert.equal(taipeiTime('nope'), '');
});

test('newestFirst', () => {
  const r = newestFirst([{ id: 'a', createdAt: '2026-11-27T01:00:00Z' }, { id: 'b', createdAt: '2026-11-27T03:00:00Z' }]);
  assert.deepEqual(r.map((x) => x.id), ['b', 'a']);
});
