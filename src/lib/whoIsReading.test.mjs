import test from 'node:test';
import assert from 'node:assert/strict';
import { fetchWhoIsReading, resetWhoIsReadingCache } from './whoIsReading.js';

const NOW = 1_800_000_000_000;
const HOUR = 3600 * 1000;
const PLAYERS = [
  { name: '阿明', updatedAt: NOW - 1 * HOUR, roomId: 'room-1' },      // active + live
  { name: 'David', updatedAt: NOW - 3 * HOUR, roomId: null },          // active
  { name: '小雨', updatedAt: NOW - 2 * HOUR, roomId: 'room-2' },      // active + live + friend
  { name: 'old-timer', updatedAt: NOW - 30 * HOUR, roomId: null },     // stale — excluded
  { name: 'no-stamp', roomId: null },                                  // never active — excluded
  { name: '阿明', updatedAt: NOW - 5 * HOUR, roomId: null },          // duplicate name
];

// fakeFetch routes by URL; handlers map a URL fragment to a body (or an Error).
function fakeFetch(routes) {
  return async (url) => {
    const u = String(url);
    for (const [frag, body] of Object.entries(routes)) {
      if (u.indexOf(frag) !== -1) {
        if (body instanceof Error) throw body;
        return { ok: !(body && body.__status), status: (body && body.__status) || 200, json: async () => body };
      }
    }
    return { ok: false, status: 404, json: async () => ({}) };
  };
}

test('counts map players and listeners, taking the larger as the headcount', async () => {
  resetWhoIsReadingCache();
  const d = await fetchWhoIsReading({
    fetchImpl: fakeFetch({
      '/api/get-player-map': PLAYERS,
      '/api/get-reading-today': { listensToday: 12 },
    }),
    friends: ['小雨', '阿明', '  ', ''],
    now: () => NOW,
  });
  assert.equal(d.total24h, 12); // listeners (12) > map actives (4)
  assert.equal(d.liveNow, 2);
  assert.deepEqual(d.friends, ['阿明', '小雨']); // deduped, first-seen order
});

test('map players can also outnumber listeners', async () => {
  resetWhoIsReadingCache();
  const d = await fetchWhoIsReading({
    fetchImpl: fakeFetch({
      '/api/get-player-map': PLAYERS,
      '/api/get-reading-today': { listensToday: 2 },
    }),
    now: () => NOW,
  });
  assert.equal(d.total24h, 4);
});

test('one source failing leaves the other standing', async () => {
  resetWhoIsReadingCache();
  const onlyListeners = await fetchWhoIsReading({
    fetchImpl: fakeFetch({ '/api/get-player-map': new Error('down'), '/api/get-reading-today': { listensToday: 7 } }),
    now: () => NOW,
  });
  assert.equal(onlyListeners.total24h, 7);
  assert.equal(onlyListeners.liveNow, 0);
  resetWhoIsReadingCache();
  const onlyMap = await fetchWhoIsReading({
    fetchImpl: fakeFetch({ '/api/get-player-map': PLAYERS, '/api/get-reading-today': new Error('down') }),
    now: () => NOW,
  });
  assert.equal(onlyMap.total24h, 4);
});

test('both sources failing throws so the card can hide itself', async () => {
  resetWhoIsReadingCache();
  await assert.rejects(fetchWhoIsReading({
    fetchImpl: fakeFetch({ '/api/get-player-map': new Error('down'), '/api/get-reading-today': new Error('down') }),
    now: () => NOW,
  }));
  await assert.rejects(fetchWhoIsReading({ fetchImpl: fakeFetch({ '/api/get-player-map': { __status: 500 }, '/api/get-reading-today': { __status: 500 } }), now: () => NOW }));
});

test('memoises for 5 minutes and honours a forced reset', async () => {
  resetWhoIsReadingCache();
  let calls = 0;
  const impl = async (url) => {
    calls += 1;
    const body = String(url).indexOf('get-reading-today') !== -1 ? { listensToday: 0 } : PLAYERS;
    return { ok: true, status: 200, json: async () => body };
  };
  const a = await fetchWhoIsReading({ fetchImpl: impl, now: () => NOW });
  const b = await fetchWhoIsReading({ fetchImpl: impl, now: () => NOW + 4 * 60 * 1000 });
  assert.equal(calls, 2); // one per source, memoised after
  assert.equal(a, b);
  await fetchWhoIsReading({ fetchImpl: impl, now: () => NOW + 6 * 60 * 1000 });
  assert.equal(calls, 4);
  resetWhoIsReadingCache();
  await fetchWhoIsReading({ fetchImpl: impl, now: () => NOW });
  assert.equal(calls, 6);
});

test('empty map and zero listeners is a valid answer — nothing to show', async () => {
  resetWhoIsReadingCache();
  const d = await fetchWhoIsReading({
    fetchImpl: fakeFetch({ '/api/get-player-map': [], '/api/get-reading-today': { listensToday: 0 } }),
    now: () => NOW,
  });
  assert.deepEqual(d, { total24h: 0, liveNow: 0, friends: [] });
});
