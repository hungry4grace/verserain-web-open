// node --test api/_lib/*.test.mjs
// creditAccount (api/_lib/creditGame.js): verse challenges and 字卡遊戲 both
// credit 累積點數 / 今日得分, each against its own best, and pay 每日登入.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { creditAccount } from './creditGame.js';
import { earnedKey, dailyEarnedKey, dailySourceKey, bestKey, taipeiDay } from './points.js';
import { readDailySummary } from './dailyPoints.js';
import { cardsRef } from './matchBoard.js';

function stubRedis() {
  const strings = new Map();
  const hashes = new Map();
  const sets = new Map();
  const num = (k) => Number(strings.get(k) || 0);
  return {
    strings, hashes, sets,
    async get(k) { return strings.has(k) ? strings.get(k) : null; },
    async set(k, v, opts = {}) {
      if (opts.nx && strings.has(k)) return null;
      strings.set(k, String(v)); return 'OK';
    },
    async incrby(k, n) { const v = num(k) + Number(n); strings.set(k, String(v)); return v; },
    async decrby(k, n) { const v = num(k) - Number(n); strings.set(k, String(v)); return v; },
    async expire() { return 1; },
    async hgetall(k) { return hashes.has(k) ? Object.fromEntries(hashes.get(k)) : null; },
    async hincrby(k, f, d) { if (!hashes.has(k)) hashes.set(k, new Map()); const m = hashes.get(k); const n = Number(m.get(f) || 0) + Number(d); m.set(f, String(n)); return n; },
    async hget(k, f) { return hashes.has(k) ? (hashes.get(k).get(f) ?? null) : null; },
    async zscore() { return null; },
    async hset(k, obj) { if (!hashes.has(k)) hashes.set(k, new Map()); for (const [f, v] of Object.entries(obj)) hashes.get(k).set(f, v); return 1; },
    async sadd(k, m) { if (!sets.has(k)) sets.set(k, new Set()); const s = sets.get(k); if (s.has(m)) return 0; s.add(m); return 1; },
    async scard(k) { return sets.has(k) ? sets.get(k).size : 0; },
    async srem(k, m) { return sets.has(k) && sets.get(k).delete(m) ? 1 : 0; },
  };
}

const NOW = new Date('2026-11-27T04:00:00Z'); // noon Taipei
const EMAIL = 'player@example.com';
const ok = async () => ({ valid: true, playerName: '瑞爸' });
const card = (r, score, extra = {}) => creditAccount(r, { email: EMAIL, sessionKey: 'k', playerName: '瑞爸', verseRef: cardsRef('v:創世記 1:3'), score, source: 'cards', now: NOW, sessionCheck: ok, ...extra });

test('字卡遊戲: first round counts in full under 字卡遊戲 and pays the day’s check-in', async () => {
  const r = stubRedis();
  const p = await card(r, 2139, { fallbackBest: 0 });
  assert.equal(p.delta, 2139);
  assert.ok(p.checkin && p.checkin.amount === 1000, 'first finished game of the day is the check-in');
  assert.equal(p.todayPoints, 2139 + 1000);
  const day = taipeiDay(NOW);
  assert.equal(Number(r.strings.get(earnedKey(EMAIL))), 3139);
  assert.equal(Number(r.strings.get(dailyEarnedKey(EMAIL, day))), 3139);
  const src = await r.hgetall(dailySourceKey(EMAIL, day));
  assert.equal(Number(src.cards), 2139);
  assert.equal(src.challenge, undefined);
  const s = await readDailySummary(r, { email: EMAIL, now: NOW, todayPoints: 3139 });
  assert.equal(s.breakdown.cards, 2139);
  assert.equal(s.breakdown.other, 0);
});

test('字卡遊戲: replays only add what beats the card record; check-in pays once', async () => {
  const r = stubRedis();
  await card(r, 2000);
  const lower = await card(r, 1500);
  assert.equal(lower.delta, 0);
  assert.equal(lower.checkin, null);
  const higher = await card(r, 2600);
  assert.equal(higher.delta, 600);
  assert.equal(Number(r.strings.get(earnedKey(EMAIL))), 2600 + 1000);
});

test('字卡遊戲 records never mix with the same verse’s challenge record', async () => {
  const r = stubRedis();
  await creditAccount(r, { email: EMAIL, sessionKey: 'k', verseRef: '創世記 1:3', score: 1600, now: NOW, sessionCheck: ok, fallbackBest: 0 });
  const c = await card(r, 1200, { fallbackBest: 0 });
  assert.equal(c.delta, 1200, 'a lower card score still counts: it is the first card record for this verse');
  const best = await r.hgetall(bestKey(EMAIL));
  assert.equal(Number(best['創世記 1:3']), 1600);
  assert.equal(Number(best[cardsRef('v:創世記 1:3')]), 1200);
  const src = await r.hgetall(dailySourceKey(EMAIL, taipeiDay(NOW)));
  assert.equal(Number(src.challenge), 1600);
  assert.equal(Number(src.cards), 1200);
});

test('字卡遊戲: a leaderboard best from before the account had a card record is the baseline', async () => {
  const r = stubRedis();
  const p = await card(r, 3000, { fallbackBest: 2500 });
  assert.equal(p.delta, 500);
});

test('no session, a bad session or PartyKit down: nothing is credited', async () => {
  const r = stubRedis();
  assert.equal(await creditAccount(r, { email: EMAIL, score: 100, verseRef: 'x', now: NOW }), null);
  assert.deepEqual(await card(r, 100, { sessionCheck: async () => ({ valid: false }) }), { error: 'session_invalid' });
  assert.deepEqual(await card(r, 100, { sessionCheck: async () => { throw new Error('down'); } }), { error: 'verify_unavailable' });
  assert.equal(r.strings.get(earnedKey(EMAIL)), undefined);
});
