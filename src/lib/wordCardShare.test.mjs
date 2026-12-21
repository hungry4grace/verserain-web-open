import test from 'node:test';
import assert from 'node:assert/strict';
import { fetchSharedCardSet, parseWordCardLink, scopeForSharedSet, shareStamp, shareUrlWithoutScore, wordCardShareSet } from './wordCardShare.js';

const verse = { reference: '約翰福音 3:16', text: '神愛世人', extra: 'x' };
const verseGame = { scope: 'v:約翰福音 3:16', title: '約翰福音 3:16', textVersion: 'cuv', verses: [verse] };

test('a one-verse game is shared as a small set with a stable id and the same leaderboard scope', () => {
  const a = wordCardShareSet(verseGame);
  assert.match(a.id, /^cards-[0-9a-f]{16}$/);
  assert.equal(wordCardShareSet(verseGame).id, a.id);
  assert.notEqual(wordCardShareSet({ ...verseGame, textVersion: 'cuvs' }).id, a.id);
  assert.deepEqual(a.verses, [{ reference: '約翰福音 3:16', text: '神愛世人' }]);
  assert.equal(scopeForSharedSet(a), verseGame.scope);
});

test('a set game shares the whole set under its own id', () => {
  const full = { id: 'gen-1', title: '創世記 1', background: 'preset:x', verses: [verse] };
  const game = { scope: 'set:gen-1', title: '創世記 1', textVersion: 'cuv', verses: [verse] };
  assert.equal(wordCardShareSet(game, (id) => (id === 'gen-1' ? full : null)), full);
  assert.equal(wordCardShareSet(game).id, 'gen-1');
  assert.equal(scopeForSharedSet(full), 'set:gen-1');
});

test('links: known languages and versions only', () => {
  assert.deepEqual(parseWordCardLink('?cards=gen-1&pair=he&version=cuv'), { setId: 'gen-1', pair: 'he', version: 'cuv' });
  assert.deepEqual(parseWordCardLink('?cards=gen-1&pair=xx&version=nope'), { setId: 'gen-1', pair: '', version: '' });
  assert.deepEqual(parseWordCardLink('?cards=gen-1&pair=he&version=cuv&ref=Shds4UZmmn&lang=zh'), { setId: 'gen-1', pair: 'he', version: 'cuv', ref: 'Shds4UZmmn', lang: 'zh' });
  assert.deepEqual(parseWordCardLink('?cards=gen-1&ref=bad&lang=<x>'), { setId: 'gen-1', pair: '', version: '' });
  assert.equal(parseWordCardLink('?listenSet=gen-1'), null);
  assert.equal(parseWordCardLink('?cards=a/b'), null);
});

test('the published set wins, then the shared copy, else null', async () => {
  const pub = { id: 'a', title: 'new', verses: [verse] };
  const shared = { id: 'a', title: 'old', verses: [verse] };
  const from = (p, s) => ({ host: 'h', fetchJson: async (u) => (u.includes('custom-sets') ? { sets: p ? [p] : [] } : s && { set: s }) });
  assert.equal(await fetchSharedCardSet('a', from(pub, shared)), pub);
  assert.equal(await fetchSharedCardSet('a', from(null, shared)), shared);
  assert.equal(await fetchSharedCardSet('a', from(null, null)), null);
  assert.equal(await fetchSharedCardSet('a', { host: 'h', fetchJson: async () => { throw new Error('off'); } }), null);
});

test('shareUrlWithoutScore drops only the score', () => {
  assert.equal(
    shareUrlWithoutScore('https://www.verserain.com/wc?lang=zh&ref=abc&set=cards-1&pair=he&version=cuv&score=5070'),
    'https://www.verserain.com/wc?lang=zh&ref=abc&set=cards-1&pair=he&version=cuv',
  );
  assert.equal(shareUrlWithoutScore('https://x.com/wc?set=a'), 'https://x.com/wc?set=a');
  assert.equal(shareUrlWithoutScore('not a url'), 'not a url');
});

test('a link waiting for sign-in survives the LINE login redirect, until it is forgotten', async () => {
  const { takeWordCardLink, forgetWordCardLink } = await import('./wordCardShare.js');
  const store = new Map();
  const storage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: (k) => store.delete(k) };
  assert.equal(takeWordCardLink('', storage), null);
  assert.deepEqual(takeWordCardLink('?cards=gen-1&pair=en&version=cuv&ref=abc', storage), { setId: 'gen-1', pair: 'en', version: 'cuv' });
  assert.deepEqual(takeWordCardLink('', storage), { setId: 'gen-1', pair: 'en', version: 'cuv' });
  forgetWordCardLink(storage);
  assert.equal(takeWordCardLink('', storage), null);
  const broken = { getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('blocked'); }, removeItem: () => { throw new Error('blocked'); } };
  assert.deepEqual(takeWordCardLink('?cards=gen-1', broken), { setId: 'gen-1', pair: '', version: '' });
  forgetWordCardLink(broken);
});

test('each share gets its own stamp, so LINE fetches a fresh preview; the link ignores it', () => {
  assert.notEqual(shareStamp(1_766_000_000_000), shareStamp(1_766_000_001_000));
  assert.match(shareStamp(), /^[0-9a-z]{6,8}$/);
  assert.deepEqual(parseWordCardLink('?cards=gen-1&pair=he&version=cuv&t=t7k2m9'), { setId: 'gen-1', pair: 'he', version: 'cuv' });
  assert.equal(shareUrlWithoutScore('https://x.com/wc?set=a&score=5&t=t7k2m9'), 'https://x.com/wc?set=a&t=t7k2m9');
});
