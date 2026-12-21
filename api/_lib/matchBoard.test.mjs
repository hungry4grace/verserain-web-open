// node --test api/_lib/*.test.mjs
// 字卡遊戲排行榜 against an in-memory Upstash stub.
import { test } from 'node:test';
import assert from 'node:assert';
import { matchBoardKeys, sumBoardKeys, normalizeScope, normalizeMatchSubmit, submitMatchScore, readMatchBoard, readMatchGlobal, listMatchPairs, matchSumKeys, MATCH_SCORE_MAX } from './matchBoard.js';

function stubRedis() {
  const zsets = new Map();
  const hashes = new Map();
  const sets = new Map();
  const ttl = new Map();
  const z = (k) => { if (!zsets.has(k)) zsets.set(k, new Map()); return zsets.get(k); };
  const api = {
    zsets, hashes, sets, ttl,
    async zscore(k, m) { const v = z(k).get(m); return v === undefined ? null : v; },
    async zadd(k, { score, member }) { z(k).set(member, score); return 1; },
    async zincrby(k, by, member) { const v = (Number(z(k).get(member)) || 0) + by; z(k).set(member, v); return v; },
    async expire(k, s) { ttl.set(k, s); return 1; },
    async hset(k, obj) { if (!hashes.has(k)) hashes.set(k, {}); Object.assign(hashes.get(k), obj); return 1; },
    async hgetall(k) { return hashes.get(k) || null; },
    async hget(k, f) { const h = hashes.get(k); return h && h[f] !== undefined ? h[f] : null; },
    async sadd(k, m) { if (!sets.has(k)) sets.set(k, new Set()); sets.get(k).add(m); return 1; },
    async smembers(k) { return [...(sets.get(k) || [])]; },
    // Upstash 的扁平格式：[member, score, member, score, …]
    async zrange(k, a, b) {
      const sorted = [...z(k).entries()].sort((x, y) => y[1] - x[1]).slice(a, b + 1);
      return sorted.flatMap(([m, s]) => [m, s]);
    },
    pipeline() {
      const jobs = [];
      const p = { zscore: (k, m) => (jobs.push(() => api.zscore(k, m)), p), exec: async () => Promise.all(jobs.map((f) => f())) };
      return p;
    },
  };
  return api;
}

const NOW = new Date('2026-11-27T05:00:00Z');

test('keys: separate from the verse leaderboard, per scope and day/month', () => {
  const k = matchBoardKeys('v:創世記 1:3', NOW);
  assert.strictEqual(k.alltime, 'match_lb:v:創世記 1:3');
  assert.strictEqual(k.monthly, 'match_lb:monthly:2026-11:v:創世記 1:3');
  assert.strictEqual(k.daily, 'match_lb:daily:2026-11-27:v:創世記 1:3');
  assert.ok(!k.alltime.startsWith('leaderboard:'));
});

test('normalize: only verse / set scopes, sane names and scores', () => {
  assert.strictEqual(normalizeScope('v:約翰福音 1:1'), 'v:約翰福音 1:1');
  assert.strictEqual(normalizeScope('set:abc'), 'set:abc');
  assert.strictEqual(normalizeScope('duel'), null);
  assert.strictEqual(normalizeScope('v:'), null);
  assert.strictEqual(normalizeScope('v:' + 'x'.repeat(700)), null);
  const ok = normalizeMatchSubmit({ name: ' 瑞爸 ', score: 2139, scope: 'v:創世記 1:3', pair: 'zh-he' });
  assert.deepStrictEqual(ok, { name: '瑞爸', score: 2139, scope: 'v:創世記 1:3', pair: 'zh-he' });
  assert.strictEqual(normalizeMatchSubmit({ name: '', score: 10, scope: 'set:a' }).error, 'bad_name');
  assert.strictEqual(normalizeMatchSubmit({ name: 'a', score: 0, scope: 'set:a' }).error, 'bad_score');
  assert.strictEqual(normalizeMatchSubmit({ name: 'a', score: 12.5, scope: 'set:a' }).error, 'bad_score');
  assert.strictEqual(normalizeMatchSubmit({ name: 'a', score: MATCH_SCORE_MAX + 1, scope: 'set:a' }).error, 'bad_score');
  assert.strictEqual(normalizeMatchSubmit({ name: 'a', score: 5, scope: 'duel' }).error, 'bad_scope');
  assert.strictEqual(normalizeMatchSubmit({ name: 'a', score: 5, scope: 'set:a', pair: '<b>' }).pair, '');
});

test('submit keeps each player’s best; read returns three boards with the pair tag', async () => {
  const r = stubRedis();
  const scope = 'v:創世記 1:3';
  assert.deepStrictEqual(await submitMatchScore(r, { name: 'Angel', score: 1800, scope, pair: 'zh-en' }, NOW), { alltime: true, monthly: true, daily: true, prevBest: 0 });
  await submitMatchScore(r, { name: '瑞爸', score: 2139, scope, pair: 'zh-he' }, NOW);
  // 比舊紀錄低：不更新，標籤也不變
  assert.deepStrictEqual(await submitMatchScore(r, { name: '瑞爸', score: 900, scope, pair: 'zh-en' }, NOW), { alltime: false, monthly: false, daily: false, prevBest: 2139 });
  const board = await readMatchBoard(r, scope, NOW);
  assert.deepStrictEqual(board.alltime, [
    { name: '瑞爸', score: 2139, mode: 'zh-he' },
    { name: 'Angel', score: 1800, mode: 'zh-en' },
  ]);
  assert.deepStrictEqual(board.daily, board.alltime);
  // 今天、這個月的榜會過期，歷史榜不會
  const k = matchBoardKeys(scope, NOW);
  assert.ok(r.ttl.get(k.daily) > 0 && r.ttl.get(k.monthly) > 0);
  assert.ok(!r.ttl.has(k.alltime));
  // 隔天：今天的榜是空的，歷史榜還在
  const tomorrow = await readMatchBoard(r, scope, new Date('2026-11-28T05:00:00Z'));
  assert.deepStrictEqual(tomorrow.daily, []);
  assert.strictEqual(tomorrow.alltime.length, 2);
});

test('personal codes never show on the board', async () => {
  const r = stubRedis();
  await submitMatchScore(r, { name: 'aB3dEfGh2k', score: 3000, scope: 'set:x', pair: 'zh-en' }, NOW);
  await submitMatchScore(r, { name: 'Emily', score: 1000, scope: 'set:x', pair: 'zh-en' }, NOW);
  const board = await readMatchBoard(r, 'set:x', NOW);
  assert.deepStrictEqual(board.alltime.map((e) => e.name), ['Emily']);
});

test('全站字卡排行榜：每一種語言配對一份榜，累積點數只加破紀錄的部分、玩過幾段只算第一次', async () => {
  const r = stubRedis();
  const a = 'v:創世記 1:3';
  const b = 'set:john';
  // 瑞爸：兩段經文、同一個配對
  await submitMatchScore(r, { name: '瑞爸', score: 2000, scope: a, pair: 'zh-he' }, NOW);
  await submitMatchScore(r, { name: '瑞爸', score: 3000, scope: b, pair: 'zh-he' }, NOW);
  // 同一段再玩：1500 沒破 2000 → 不加；2500 破紀錄 → 只加 500，玩過幾段不變
  await submitMatchScore(r, { name: '瑞爸', score: 1500, scope: a, pair: 'zh-he' }, NOW);
  assert.deepStrictEqual((await readMatchGlobal(r, 'zh-he', NOW)).alltime, [{ name: '瑞爸', total: 5000, scopes: 2 }]);
  await submitMatchScore(r, { name: '瑞爸', score: 2500, scope: a, pair: 'zh-he' }, NOW);
  assert.deepStrictEqual((await readMatchGlobal(r, 'zh-he', NOW)).alltime, [{ name: '瑞爸', total: 5500, scopes: 2 }]);
  // Angel 同一段 1800；另一個配對各記各的
  await submitMatchScore(r, { name: 'Angel', score: 1800, scope: a, pair: 'zh-he' }, NOW);
  await submitMatchScore(r, { name: 'Angel', score: 4000, scope: a, pair: 'zh-en' }, NOW);
  const he = await readMatchGlobal(r, 'zh-he', NOW);
  assert.deepStrictEqual(he.alltime, [
    { name: '瑞爸', total: 5500, scopes: 2 },
    { name: 'Angel', total: 1800, scopes: 1 },
  ]);
  assert.deepStrictEqual(he.daily, he.alltime);
  assert.deepStrictEqual(he.monthly, he.alltime);
  const en = await readMatchGlobal(r, 'zh-en', NOW);
  assert.deepStrictEqual(en.alltime, [{ name: 'Angel', total: 4000, scopes: 1 }]);
  // 個人代碼不上榜；不合格的配對回空榜
  await submitMatchScore(r, { name: 'aB3dEfGh2k', score: 9000, scope: b, pair: 'zh-en' }, NOW);
  assert.deepStrictEqual((await readMatchGlobal(r, 'zh-en', NOW)).alltime.map((e) => e.name), ['Angel']);
  assert.deepStrictEqual(await readMatchGlobal(r, 'zh', NOW), { alltime: [], monthly: [], daily: [] });
  // 今天的榜、這個月的榜會過期
  const k = matchSumKeys('zh-he', NOW);
  assert.ok(r.ttl.get(k.daily.sum) > 0 && r.ttl.get(k.daily.n) > 0 && r.ttl.get(k.monthly.sum) > 0);
  assert.ok(!r.ttl.has(k.alltime.sum));
  // 隔天：今天的榜是空的，歷史榜還在
  const tomorrow = await readMatchGlobal(r, 'zh-he', new Date('2026-11-28T05:00:00Z'));
  assert.deepStrictEqual(tomorrow.daily, []);
  assert.strictEqual(tomorrow.alltime.length, 2);
  // 切換鈕：有人玩過的配對
  assert.deepStrictEqual(await listMatchPairs(r), ['zh-en', 'zh-he']);
  assert.deepStrictEqual(await listMatchPairs(stubRedis()), []);
});

test('全站累積總分：破自己的字卡紀錄才把多出來的分數加進 leaderboard_sum（今天、這個月、歷史）', async () => {
  const r = stubRedis();
  const sums = sumBoardKeys(NOW);
  assert.deepStrictEqual(sums, { alltime: 'leaderboard_sum:alltime', monthly: 'leaderboard_sum:monthly:2026-11', daily: 'leaderboard_sum:daily:2026-11-27' });
  const total = (k, name) => r.zsets.get(k)?.get(name) ?? 0;
  // 經文挑戰已經累積的分數還在，字卡的加上去
  r.zsets.set(sums.alltime, new Map([['瑞爸', 5000]]));
  await submitMatchScore(r, { name: '瑞爸', score: 2000, scope: 'set:john', pair: 'zh-en' }, NOW);
  assert.strictEqual(total(sums.alltime, '瑞爸'), 7000);
  assert.strictEqual(total(sums.monthly, '瑞爸'), 2000);
  assert.strictEqual(total(sums.daily, '瑞爸'), 2000);
  // 沒破紀錄：不加
  await submitMatchScore(r, { name: '瑞爸', score: 1500, scope: 'set:john', pair: 'zh-en' }, NOW);
  assert.strictEqual(total(sums.alltime, '瑞爸'), 7000);
  // 破紀錄：只加多出來的 500
  await submitMatchScore(r, { name: '瑞爸', score: 2500, scope: 'set:john', pair: 'zh-he' }, NOW);
  assert.strictEqual(total(sums.alltime, '瑞爸'), 7500);
  assert.strictEqual(total(sums.daily, '瑞爸'), 2500);
  // 另一段經文是另一份紀錄，第一次全加
  await submitMatchScore(r, { name: '瑞爸', score: 1200, scope: 'v:約翰福音 3:16', pair: 'zh-en' }, NOW);
  assert.strictEqual(total(sums.alltime, '瑞爸'), 8700);
  // 隔天：今天的榜重新算，那段經文今天第一次玩就全加；歷史只加破紀錄的部分（這次沒破）
  const next = new Date('2026-11-28T05:00:00Z');
  await submitMatchScore(r, { name: '瑞爸', score: 2400, scope: 'set:john', pair: 'zh-en' }, next);
  assert.strictEqual(total(sumBoardKeys(next).daily, '瑞爸'), 2400);
  assert.strictEqual(total(sums.alltime, '瑞爸'), 8700);
  // 「通過幾節」不算字卡
  assert.ok(![...r.zsets.keys()].some((k) => k.startsWith('leaderboard_clears')));
});
