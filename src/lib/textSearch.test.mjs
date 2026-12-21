import test from 'node:test';
import assert from 'node:assert/strict';
import { matchesAllWords, searchWords } from './textSearch.js';

const has = (q, ...fields) => matchesAllWords(searchWords(q), ...fields);

test('every word must appear, in any order, with anything in between', () => {
  assert.ok(has('jesus king', 'Jesus is King of the nations'));
  assert.ok(has('King  JESUS', 'Jesus is King of the nations'));
  assert.ok(!has('jesus queen', 'Jesus is King of the nations'));
});

test('Chinese with or without spaces', () => {
  assert.ok(has('利未 記', '利未記 19 章'));
  assert.ok(has('利未記', '利未 記'));
});

test('words may come from different fields', () => {
  assert.ok(has('john love', 'John 3:16', '', 'For God so loved the world'));
  assert.ok(!has('john hope', 'John 3:16', null, 'For God so loved the world'));
});

test('nothing typed matches nothing', () => {
  assert.deepEqual(searchWords('   '), []);
  assert.ok(!has('', 'anything'));
});
