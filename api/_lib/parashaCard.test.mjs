// node --test api/_lib/*.test.mjs
import { test } from 'node:test';
import assert from 'node:assert';
import { shouldLocalizeParashaCard, localizeParashaCard, fetchParashaVerseText } from './parashaCard.js';

test('only parasha sets read in another version are localized', () => {
  assert.equal(shouldLocalizeParashaCard('parasha-noach-full', 'cuv', 'id'), true);
  assert.equal(shouldLocalizeParashaCard('parasha-noach-full', undefined, 'esv'), true);
  assert.equal(shouldLocalizeParashaCard('parasha-noach-full', 'cuv', 'cuv'), false);
  assert.equal(shouldLocalizeParashaCard('parasha-noach-full', 'cuv', ''), false);
  assert.equal(shouldLocalizeParashaCard('gospel-of-john', 'cuv', 'id'), false);
});

test('title and reference follow the version', () => {
  assert.deepEqual(localizeParashaCard({ setId: 'parasha-noach-full', version: 'id', verse: '創世記 6:9-10' }),
    { title: '2. Nuh Noach', reference: 'Kejadian 6:9-10' });
  assert.deepEqual(localizeParashaCard({ setId: 'parasha-noach-full', version: 'esv', verse: '創世記 6:9-10' }),
    { title: '2. Noah Noach', reference: 'Genesis 6:9-10' });
  assert.equal(localizeParashaCard({ setId: 'gospel-of-john', version: 'id', verse: '約翰福音 1:1' }), null);
});

test('ESV text comes from the site API; a failure gives an empty string', async () => {
  const calls = [];
  const ok = async (url) => { calls.push(url); return { ok: true, json: async () => ({ text: '  These are the\n generations of Noah. ' }) }; };
  assert.equal(await fetchParashaVerseText('創世記 6:9-10', 'esv', { origin: 'https://x.test', fetchImpl: ok }), 'These are the generations of Noah.');
  assert.match(calls[0], /^https:\/\/x\.test\/api\/esv-passage\?q=Genesis/);
  const bad = async () => ({ ok: false, json: async () => ({}) });
  assert.equal(await fetchParashaVerseText('創世記 6:9-10', 'esv', { origin: 'https://x.test', fetchImpl: bad }), '');
  const slow = () => new Promise(() => {});
  assert.equal(await fetchParashaVerseText('創世記 6:9-10', 'niv', { origin: 'https://x.test', fetchImpl: slow, timeoutMs: 50 }), '');
});
