// node --test api/_lib/verseChallenge.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { modeKind, recordVerseBest, readVerseChallenger, reportVerseBeat, verseBeatMessage, verseBestKey } from './verseChallenge.js';
import { readVerseChallengeQuery, verseChallengePath, verseChallengePreview } from './verseChallengeLink.js';
import { DAILY_CAP } from './wordCardChallenge.js';

const A = 'Abcdef2345'; // 挑戰者
const B = 'Bcdefg3456'; // 接受挑戰的人
const REF = '詩篇 65:10';
const NOW = new Date('2026-12-20T05:00:00Z');

function stubRedis() {
  const z = new Map(); const h = new Map(); const lists = new Map(); const counters = new Map();
  const zs = (k) => { if (!z.has(k)) z.set(k, new Map()); return z.get(k); };
  return {
    lists,
    async zscore(k, m) { const v = zs(k).get(m); return v === undefined ? null : v; },
    async zadd(k, ...args) {
      const opts = args.length > 1 ? args[0] : {};
      const { score, member } = args[args.length - 1];
      const cur = zs(k).get(member);
      if (opts.gt && cur !== undefined && score <= cur) return 0;
      zs(k).set(member, score); return 1;
    },
    async hget(k, f) { const x = h.get(k); return x && x[f] !== undefined ? x[f] : null; },
    async hset(k, o) { h.set(k, { ...(h.get(k) || {}), ...o }); },
    async expire() {},
    async incr(k) { const n = (counters.get(k) || 0) + 1; counters.set(k, n); return n; },
    async lpush(k, v) { if (!lists.has(k)) lists.set(k, []); lists.get(k).unshift(JSON.parse(v)); },
    async ltrim() {},
  };
}

async function world({ aBest = 2674, bBest = 3120, mode = 'square_solo-f3' } = {}) {
  const r = stubRedis();
  await r.hset('player_mapping', { [A]: '小明', [B]: '大衛' });
  if (aBest) await recordVerseBest(r, { name: '小明', verseRef: REF, mode, score: aBest });
  if (bBest) await recordVerseBest(r, { name: '大衛', verseRef: REF, mode, score: bBest });
  return r;
}
const body = (extra = {}) => ({ email: 'd@x.com', sessionKey: 'k', toCode: A, fromCode: B, verseRef: REF, mode: 'square_solo', set: 'cards-0123abcd4567ef89', level: 3, version: 'cuv', lang: 'zh', ...extra });
const okSession = async () => ({ valid: true, playerName: '大衛' });

test('modeKind: square and rain are compared, other modes are not', () => {
  assert.equal(modeKind('square_solo-dx2-f3'), 'square');
  assert.equal(modeKind('rain_solo'), 'rain');
  assert.equal(modeKind('rain'), 'rain');
  assert.equal(modeKind('mask_solo-m2'), '');
  assert.equal(modeKind('voice_solo'), '');
});

test('recordVerseBest keeps the best score per mode and only goes up', async () => {
  const r = stubRedis();
  await recordVerseBest(r, { name: '小明', verseRef: REF, mode: 'square_solo', score: 2000 });
  await recordVerseBest(r, { name: '小明', verseRef: REF, mode: 'square_solo', score: 1500 });
  await recordVerseBest(r, { name: '小明', verseRef: REF, mode: 'rain_solo', score: 900 });
  assert.equal(await r.zscore(verseBestKey('square', REF), '小明'), 2000);
  assert.equal(await r.zscore(verseBestKey('rain', REF), '小明'), 900);
  assert.equal(await recordVerseBest(r, { name: '小明', verseRef: REF, mode: 'mask_solo', score: 900 }), false);
});

test('readVerseChallenger: name from the code, best from the same mode only', async () => {
  const r = await world();
  assert.deepEqual(await readVerseChallenger(r, { code: A, verseRef: REF, mode: 'square_solo' }), { name: '小明', best: 2674 });
  assert.deepEqual(await readVerseChallenger(r, { code: A, verseRef: REF, mode: 'rain_solo' }), { name: '小明', best: 0 });
  assert.deepEqual(await readVerseChallenger(r, { code: 'Zzzzzz2345', verseRef: REF, mode: 'square' }), { name: null, best: 0 });
});

test('older scores (before per-mode bests) count when the leaderboard entry is that mode', async () => {
  const r = stubRedis();
  await r.hset('player_mapping', { [A]: '小明' });
  await r.zadd(`leaderboard:${REF}`, { score: 1800, member: '小明' });
  await r.hset(`leaderboard_meta:${REF}`, { 小明: 'rain_solo-f2' });
  assert.equal((await readVerseChallenger(r, { code: A, verseRef: REF, mode: 'rain' })).best, 1800);
  assert.equal((await readVerseChallenger(r, { code: A, verseRef: REF, mode: 'square' })).best, 0);
});

test('beating the challenger in the same mode notifies them once, with a rematch that challenges back', async () => {
  const r = await world();
  const pushes = [];
  const out = await reportVerseBeat(r, body(), { sessionCheck: okSession, push: async (c, m) => pushes.push([c, m]), now: NOW });
  assert.deepEqual(out, { beaten: true, notified: true, name: '小明', best: 2674, score: 3120 });
  const [item] = r.lists.get(`gamification:notify:${A}`);
  assert.equal(item.kind, 'vc_beat');
  assert.equal(item.game, 'square');
  assert.equal(item.fromName, '大衛');
  assert.equal(item.title, REF);
  assert.equal(item.url, `/?vchal=cards-0123abcd4567ef89&mode=square&level=3&version=cuv&ref=${B}`);
  assert.equal(pushes.length, 1);
  assert.match(pushes[0][1].body, /大衛 接受了你的九宮格挑戰，拿到 3120 分，超越你的 2674 分/);
  const again = await reportVerseBeat(r, body(), { sessionCheck: okSession, push: async (c, m) => pushes.push([c, m]), now: NOW });
  assert.equal(again.notified, false);
  assert.equal(pushes.length, 1);
});

test('a better score in the other mode does not count', async () => {
  const r = await world({ bBest: 0 });
  await recordVerseBest(r, { name: '大衛', verseRef: REF, mode: 'rain_solo', score: 9000 });
  const out = await reportVerseBeat(r, body(), { sessionCheck: okSession, now: NOW });
  assert.equal(out.beaten, false);
  assert.equal(out.score, 0);
});

test('not beaten, not signed in, playing yourself, bad input', async () => {
  const r = await world({ bBest: 2000 });
  assert.equal((await reportVerseBeat(r, body(), { sessionCheck: okSession, now: NOW })).beaten, false);
  assert.deepEqual(await reportVerseBeat(r, body({ sessionKey: '' }), { sessionCheck: okSession }), { error: 'login_required' });
  assert.deepEqual(await reportVerseBeat(r, body(), { sessionCheck: async () => ({ valid: false }) }), { error: 'session_invalid' });
  assert.deepEqual(await reportVerseBeat(r, body({ mode: 'mask_solo' }), { sessionCheck: okSession }), { error: 'bad_request' });
  assert.deepEqual(await reportVerseBeat(r, body({ set: '' }), { sessionCheck: okSession }), { error: 'bad_request' });
  const self = await reportVerseBeat(r, body(), { sessionCheck: async () => ({ valid: true, playerName: '小明' }) });
  assert.equal(self.self, true);
});

test('the rematch leaves out a code that is not the beater’s, and the daily cap holds', async () => {
  const r = await world();
  await reportVerseBeat(r, body({ fromCode: 'Zzzzzz2345' }), { sessionCheck: okSession, now: NOW });
  assert.equal(r.lists.get(`gamification:notify:${A}`)[0].url, '/?vchal=cards-0123abcd4567ef89&mode=square&level=3&version=cuv');
  const capped = await world();
  for (let i = 0; i < DAILY_CAP; i += 1) await capped.incr(`vc_beat_n:${A}:2026-12-20`);
  assert.equal((await reportVerseBeat(capped, body(), { sessionCheck: okSession, now: NOW })).notified, false);
});

test('verseBeatMessage speaks Chinese for zh links, English otherwise', () => {
  assert.match(verseBeatMessage({ lang: 'zh', beaterName: '大衛', score: 3, best: 2, kind: 'rain' }), /經文雨挑戰/);
  assert.match(verseBeatMessage({ lang: 'de', beaterName: 'D', score: 3, best: 2, kind: 'square' }), /Square challenge/);
});

test('link query, app path and preview card', () => {
  const link = readVerseChallengeQuery({ set: 'cards-0123abcd4567ef89', mode: 'rain', level: '2', version: 'cuv', score: '2674', lang: 'zh', ref: A, t: 'x' });
  assert.deepEqual(link, { set: 'cards-0123abcd4567ef89', mode: 'rain', level: 2, version: 'cuv', score: 2674, lang: 'zh', ref: A });
  assert.equal(verseChallengePath(link), `/?vchal=cards-0123abcd4567ef89&mode=rain&level=2&version=cuv&lang=zh&ref=${A}`);
  const bad = readVerseChallengeQuery({ set: 'a b', mode: 'mask', level: '9', version: '<x>', score: '0', lang: 'xx', ref: 'nope' });
  assert.deepEqual(bad, { set: '', mode: '', level: 0, version: '', score: 0, lang: '', ref: '' });
  const p = verseChallengePreview(link, REF, '大衛');
  assert.equal(p.title, `🌧 經文雨 · ${REF}`);
  assert.equal(p.desc, '難度 2｜大衛 拿了 2674 分，換你挑戰！');
  assert.equal(verseChallengePreview({ ...link, mode: 'square', score: 0, level: 0 }, REF, '').desc, '一起來背經文！');
  assert.equal(verseChallengePreview({ ...link, lang: 'en' }, REF, 'David').desc, 'Difficulty 2｜David scored 2674 — your turn!');
});
