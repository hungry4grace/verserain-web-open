import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dailyVerseSourceVersion, findVerseByKey, localReference, referenceForVersion } from './dailyVerse.js';

test('dailyVerseSourceVersion: served versions ask for themselves, the rest borrow the Chinese reference', () => {
  assert.deepEqual(dailyVerseSourceVersion('kjv'), { source: 'kjv', needsLocalize: false });
  assert.deepEqual(dailyVerseSourceVersion('cuv'), { source: 'cuv', needsLocalize: false });
  assert.deepEqual(dailyVerseSourceVersion('cuv-bpmf'), { source: 'cuv', needsLocalize: false });
  assert.deepEqual(dailyVerseSourceVersion('cuvs-pinyin'), { source: 'cuvs', needsLocalize: false });
  assert.deepEqual(dailyVerseSourceVersion('ja'), { source: 'cuv', needsLocalize: true });
  assert.deepEqual(dailyVerseSourceVersion('ko'), { source: 'cuv', needsLocalize: true });
  assert.deepEqual(dailyVerseSourceVersion('tw'), { source: 'cuv', needsLocalize: true });
});

test('referenceForVersion: the language own book names', () => {
  assert.equal(referenceForVersion('43|3:16', 'ja'), 'ヨハネによる福音書 3:16');
  assert.equal(referenceForVersion('45|8:38-39', 'ja'), 'ローマの信徒への手紙 8:38-39');
  assert.match(referenceForVersion('43|3:16', 'ko'), /^\S+ 3:16$/);
  assert.equal(referenceForVersion('43|3:16', 'pt'), 'João 3:16');
  assert.equal(referenceForVersion('', 'ja'), '');
  assert.equal(referenceForVersion('99|1:1', 'ja'), '');
});

test('findVerseByKey: matches the same passage across languages', () => {
  const verses = [{ reference: 'ヨハネによる福音書 3:16', text: '神は…' }, { reference: '詩編 23:1', text: '主は…' }];
  assert.equal(findVerseByKey(verses, '43|3:16')?.text, '神は…');
  assert.equal(findVerseByKey(verses, '19|23:1')?.reference, '詩編 23:1');
  assert.equal(findVerseByKey(verses, '45|8:38'), null);
  assert.equal(findVerseByKey(verses, ''), null);
});

test('localReference: full book names from the translation book list, cached', async () => {
  const calls = [];
  const fetchImpl = async (url) => { calls.push(url); return { ok: true, json: async () => [{ bookid: 35, name: '하박국' }, { bookid: 43, name: '요한복음' }] }; };
  assert.equal(await localReference('35|3:17', 'ko', fetchImpl), '하박국 3:17');
  assert.equal(await localReference('43|3:16', 'ko', fetchImpl), '요한복음 3:16');
  assert.deepEqual(calls, ['https://bolls.life/get-books/KRV/']);
  // Japanese never asks the network; a failing list falls back to BIBLE_BOOKS.
  assert.equal(await localReference('43|3:16', 'ja', fetchImpl), 'ヨハネによる福音書 3:16');
  const down = async () => ({ ok: false, json: async () => [] });
  assert.equal(await localReference('35|3:17', 'es', down), referenceForVersion('35|3:17', 'es'));
});
