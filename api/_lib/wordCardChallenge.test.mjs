// node --test api/_lib/wordCardChallenge.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readChallenger, reportChallengeBeat, rematchPath, beatMessage, DAILY_CAP } from './wordCardChallenge.js';
import { matchBoardKeys } from './matchBoard.js';

const A = 'Abcdef2345'; // 挑戰者
const B = 'Bcdefg3456'; // 接受挑戰的人
const SCOPE = 'set:gen-1#s2';
const NOW = new Date('2026-12-20T05:00:00Z');

function stubRedis() {
  const z = new Map(); const h = new Map(); const lists = new Map(); const counters = new Map();
  const zs = (k) => { if (!z.has(k)) z.set(k, new Map()); return z.get(k); };
  return {
    lists,
    async zscore(k, m) { const v = zs(k).get(m); return v === undefined ? null : v; },
    async zadd(k, { score, member }) { zs(k).set(member, score); },
    async hget(k, f) { const x = h.get(k); return x && x[f] !== undefined ? x[f] : null; },
    async hset(k, o) { h.set(k, { ...(h.get(k) || {}), ...o }); },
    async expire() {},
    async incr(k) { const n = (counters.get(k) || 0) + 1; counters.set(k, n); return n; },
    async lpush(k, v) { if (!lists.has(k)) lists.set(k, []); lists.get(k).unshift(JSON.parse(v)); },
    async ltrim() {},
  };
}

async function world({ aBest = 5610, bBest = 6200 } = {}) {
  const r = stubRedis();
  await r.hset('player_mapping', { [A]: '小明', [B]: '大衛' });
  const board = matchBoardKeys(SCOPE).alltime;
  if (aBest) await r.zadd(board, { score: aBest, member: '小明' });
  if (bBest) await r.zadd(board, { score: bBest, member: '大衛' });
  return r;
}
const body = (extra = {}) => ({ email: 'd@x.com', sessionKey: 'k', toCode: A, fromCode: B, scope: SCOPE, set: 'gen-1', pair: 'en', version: 'cuv', title: '創世記 1', lang: 'zh', ...extra });
const okSession = async () => ({ valid: true, playerName: '大衛' });

test('readChallenger: the name and best score come from the leaderboard', async () => {
  const r = await world();
  assert.deepEqual(await readChallenger(r, { code: A, scope: SCOPE }), { name: '小明', best: 5610 });
  assert.deepEqual(await readChallenger(r, { code: 'Zzzzzz2345', scope: SCOPE }), { name: null, best: 0 });
  assert.deepEqual(await readChallenger(r, { code: A, scope: 'nope' }), { name: null, best: 0 });
});

test('beating the challenger notifies them once, with a rematch that challenges back', async () => {
  const r = await world();
  const pushes = [];
  const out = await reportChallengeBeat(r, body(), { sessionCheck: okSession, push: async (c, m) => pushes.push([c, m]), now: NOW });
  assert.deepEqual(out, { beaten: true, notified: true, name: '小明', best: 5610, score: 6200 });
  const [item] = r.lists.get(`gamification:notify:${A}`);
  assert.equal(item.kind, 'wc_beat');
  assert.equal(item.fromName, '大衛');
  assert.equal(item.url, `/?cards=gen-1&pair=en&version=cuv&ref=${B}`);
  assert.equal(pushes.length, 1);
  assert.equal(pushes[0][0], A);
  assert.match(pushes[0][1].body, /大衛 接受了你的字卡挑戰，拿到 6200 分，超越你的 5610 分/);
  // 同一個分數再報一次：不再通知
  const again = await reportChallengeBeat(r, body(), { sessionCheck: okSession, push: async (c, m) => pushes.push([c, m]), now: NOW });
  assert.equal(again.notified, false);
  assert.equal(pushes.length, 1);
  // 刷新自己的最高分：再通知一次
  await r.zadd(matchBoardKeys(SCOPE).alltime, { score: 6500, member: '大衛' });
  const better = await reportChallengeBeat(r, body(), { sessionCheck: okSession, push: async (c, m) => pushes.push([c, m]), now: NOW });
  assert.equal(better.notified, true);
  assert.equal(pushes.length, 2);
});

test('no notice without beating, for yourself, or without a valid sign-in', async () => {
  const r = await world({ bBest: 5000 });
  assert.deepEqual(await reportChallengeBeat(r, body(), { sessionCheck: okSession, now: NOW }), { beaten: false, notified: false, name: '小明', best: 5610, score: 5000 });
  const tie = await world({ bBest: 5610 });
  assert.equal((await reportChallengeBeat(tie, body(), { sessionCheck: okSession, now: NOW })).beaten, false);
  const self = await world();
  assert.equal((await reportChallengeBeat(self, body(), { sessionCheck: async () => ({ valid: true, playerName: '小明' }), now: NOW })).self, true);
  assert.equal((await reportChallengeBeat(r, body({ sessionKey: '' }), { sessionCheck: okSession })).error, 'login_required');
  assert.equal((await reportChallengeBeat(r, body(), { sessionCheck: async () => ({ valid: false }) })).error, 'session_invalid');
  assert.equal((await reportChallengeBeat(r, body(), { sessionCheck: async () => { throw new Error('down'); } })).error, 'verify_unavailable');
  assert.equal((await reportChallengeBeat(r, body({ toCode: 'bad' }), { sessionCheck: okSession })).error, 'bad_request');
  assert.equal((await reportChallengeBeat(r, body({ set: '' }), { sessionCheck: okSession })).error, 'bad_request');
  // 挑戰者還沒上榜：沒有分數可以超越
  const noBoard = await world({ aBest: 0 });
  assert.equal((await reportChallengeBeat(noBoard, body(), { sessionCheck: okSession, now: NOW })).beaten, false);
});

test('a code that is not the winner\'s own is left out of the rematch link', async () => {
  const r = await world();
  await reportChallengeBeat(r, body({ fromCode: 'Cdefgh4567' }), { sessionCheck: okSession, now: NOW });
  const [item] = r.lists.get(`gamification:notify:${A}`);
  assert.equal(item.url, '/?cards=gen-1&pair=en&version=cuv');
  assert.equal(item.fromCode, '');
});

test('each challenger gets at most DAILY_CAP notices a day', async () => {
  const r = await world();
  let notified = 0;
  for (let i = 0; i < DAILY_CAP + 3; i += 1) {
    await r.zadd(matchBoardKeys(SCOPE).alltime, { score: 6000 + i, member: '大衛' });
    if ((await reportChallengeBeat(r, body(), { sessionCheck: okSession, now: NOW })).notified) notified += 1;
  }
  assert.equal(notified, DAILY_CAP);
});

test('a Greek pair keeps its pair in the rematch link', async () => {
  const r = await world();
  await reportChallengeBeat(r, body({ pair: 'el' }), { sessionCheck: okSession, now: NOW });
  assert.equal(r.lists.get(`gamification:notify:${A}`)[0].url, `/?cards=gen-1&pair=el&version=cuv&ref=${B}`);
});

test('rematch path and message', () => {
  assert.equal(rematchPath({ set: 'cards-ab', pair: 'he', version: 'kjv', ref: B }), `/?cards=cards-ab&pair=he&version=kjv&ref=${B}`);
  assert.match(beatMessage({ lang: 'en', beaterName: 'D', score: 2, best: 1 }), /D took your Word Cards challenge and scored 2, beating your 1/);
  assert.match(beatMessage({ lang: '', beaterName: 'D', score: 2, best: 1 }), /接受了你的字卡挑戰/);
});
