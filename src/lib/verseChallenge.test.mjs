import test from 'node:test';
import assert from 'node:assert/strict';
import {
  challengeKind, playModeForKind, verseChallengeSet, verseChallengeParams, parseVerseChallengeLink,
  takeVerseChallengeLink, forgetVerseChallengeLink, matchesVerseChallenge, isVerseRematchPath,
} from './verseChallenge.js';

const A = 'Abcdef2345';
const verse = { reference: '詩篇 65:10', text: '你澆透地的犁溝' };
const memory = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k) }; };

test('challengeKind: square and rain have challenge links, other modes do not', () => {
  assert.equal(challengeKind('square_solo'), 'square');
  assert.equal(challengeKind('rain_solo'), 'rain');
  assert.equal(challengeKind('mask_solo'), '');
  assert.equal(challengeKind('voice_solo'), '');
  assert.equal(playModeForKind('square'), 'square_solo');
  assert.equal(playModeForKind('rain'), 'rain_solo');
});

test('verseChallengeSet stores the one verse under a stable id', () => {
  const a = verseChallengeSet(verse, 'cuv');
  assert.match(a.id, /^cards-[0-9a-f]{16}$/);
  assert.equal(a.title, '詩篇 65:10');
  assert.deepEqual(a.verses, [verse]);
  assert.equal(verseChallengeSet(verse, 'cuv').id, a.id);
  assert.notEqual(verseChallengeSet(verse, 'kjv').id, a.id);
  assert.equal(verseChallengeSet({ reference: 'x' }, 'cuv'), null);
});

test('share params and the in-app link read back the same challenge', () => {
  const set = verseChallengeSet(verse, 'cuv');
  const params = verseChallengeParams({ set, kind: 'square', level: 3, version: 'cuv', score: 2674, ref: A });
  assert.deepEqual(params, { set: set.id, mode: 'square', level: 3, version: 'cuv', score: 2674, ref: A });
  assert.deepEqual(verseChallengeParams({ set, kind: 'rain', level: 9, version: 'cuv', score: 0, ref: 'bad' }), { set: set.id, mode: 'rain', level: 3, version: 'cuv' });
  const parsed = parseVerseChallengeLink(`?vchal=${set.id}&mode=square&level=3&version=cuv&lang=zh&ref=${A}`);
  assert.deepEqual(parsed, { setId: set.id, kind: 'square', level: 3, version: 'cuv', ref: A, lang: 'zh' });
});

test('parseVerseChallengeLink ignores other links and bad values', () => {
  assert.equal(parseVerseChallengeLink('?cards=x&pair=en'), null);
  assert.equal(parseVerseChallengeLink('?vchal=x&mode=mask'), null);
  assert.deepEqual(parseVerseChallengeLink('?vchal=x&mode=rain&level=7&version=<b>&ref=no'), { setId: 'x', kind: 'rain', level: 0, version: '' });
});

test('a pending link survives the sign-in redirect until it is forgotten', () => {
  const s = memory();
  const link = takeVerseChallengeLink('?vchal=x&mode=rain&level=2', s);
  assert.equal(link.setId, 'x');
  assert.deepEqual(takeVerseChallengeLink('', s), link);
  forgetVerseChallengeLink(s);
  assert.equal(takeVerseChallengeLink('', s), null);
});

test('a round counts for the challenge only on the same verse and mode', () => {
  const c = { name: '小明', best: 2674, verseRef: '詩篇 65:10', kind: 'square' };
  assert.equal(matchesVerseChallenge(c, '詩篇 65:10', 'square_solo'), true);
  assert.equal(matchesVerseChallenge(c, '詩篇 65:10', 'rain_solo'), false);
  assert.equal(matchesVerseChallenge(c, '詩篇 65:11', 'square_solo'), false);
  assert.equal(matchesVerseChallenge(null, '詩篇 65:10', 'square_solo'), false);
});

test('isVerseRematchPath accepts only in-app verse challenge links', () => {
  assert.equal(isVerseRematchPath(`/?vchal=cards-0123&mode=square&level=3&ref=${A}`), true);
  assert.equal(isVerseRematchPath('/?vchal=cards-0123&mode=mask'), false);
  assert.equal(isVerseRematchPath('https://evil.example/?vchal=x&mode=rain'), false);
  assert.equal(isVerseRematchPath('/?cards=x'), false);
});
