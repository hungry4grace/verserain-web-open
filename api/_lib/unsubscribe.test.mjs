// Run: node --test api/_lib/unsubscribe.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { UNSUB_KEY, decodeEmail, encodeEmail, handleUnsubscribe, signEmail, verifyEmailToken } from './unsubscribe.js';

const SECRET = 'test-secret-123';
const fakeRedis = () => {
  const h = new Map();
  return {
    h,
    hset: async (key, obj) => { assert.equal(key, UNSUB_KEY); for (const [k, v] of Object.entries(obj)) h.set(k, v); },
    hkeys: async (key) => { assert.equal(key, UNSUB_KEY); return [...h.keys()]; },
  };
};
const linkFor = (email, l = 'zh-Hant') => ({ u: encodeEmail(email), t: signEmail(email, SECRET), l });

test('emails round-trip through the link, ignoring case and spaces', () => {
  assert.equal(decodeEmail(encodeEmail(' Grace+Rain@Example.COM ')), 'grace+rain@example.com');
  assert.equal(decodeEmail('not base64 !!'), '');
  assert.equal(decodeEmail(encodeEmail('no-at-sign')), '');
  assert.ok(verifyEmailToken('a@b.co', signEmail('A@B.co', SECRET), SECRET));
  assert.ok(!verifyEmailToken('a@b.co', signEmail('a@b.co', 'other'), SECRET));
  assert.ok(!verifyEmailToken('a@b.co', '', SECRET));
  assert.ok(!verifyEmailToken('a@b.co', signEmail('a@b.co', SECRET), ''));
});

test('GET asks first and changes nothing; POST unsubscribes', async () => {
  const redis = fakeRedis();
  const query = linkFor('Friend@Example.com');
  const ask = await handleUnsubscribe({ method: 'GET', query, url: '/api/unsubscribe?x' }, { redis, secret: SECRET });
  assert.equal(ask.status, 200);
  assert.match(ask.body, /<form method="post" action="\/api\/unsubscribe\?x">/);
  assert.match(ask.body, /friend@example\.com/);
  assert.match(ask.body, /取消訂閱/);
  assert.equal(redis.h.size, 0);

  const done = await handleUnsubscribe({ method: 'POST', query }, { redis, secret: SECRET });
  assert.equal(done.status, 200);
  assert.match(done.body, /已取消/);
  assert.deepEqual([...redis.h.keys()], ['friend@example.com']);
  // Again (e.g. Gmail one-click after the page): still fine.
  assert.equal((await handleUnsubscribe({ method: 'POST', query }, { redis, secret: SECRET })).status, 200);
  assert.equal(redis.h.size, 1);
});

test('a forged or edited link unsubscribes nobody', async () => {
  const redis = fakeRedis();
  const forged = { u: encodeEmail('victim@example.com'), t: signEmail('me@example.com', SECRET), l: 'en' };
  const out = await handleUnsubscribe({ method: 'POST', query: forged }, { redis, secret: SECRET });
  assert.equal(out.status, 400);
  assert.match(out.body, /not valid/);
  assert.equal(redis.h.size, 0);
});

test('without the secret or storage it says so instead of pretending', async () => {
  const out = await handleUnsubscribe({ method: 'POST', query: linkFor('a@b.co', 'es') }, { redis: fakeRedis(), secret: '' });
  assert.equal(out.status, 503);
  assert.match(out.body, /baja/);
  const failing = { hset: async () => { throw new Error('down'); } };
  assert.equal((await handleUnsubscribe({ method: 'POST', query: linkFor('a@b.co') }, { redis: failing, secret: SECRET })).status, 500);
});

test('the export needs the secret and lists everyone unsubscribed', async () => {
  const redis = fakeRedis();
  await handleUnsubscribe({ method: 'POST', query: linkFor('b@x.com') }, { redis, secret: SECRET });
  await handleUnsubscribe({ method: 'POST', query: linkFor('a@x.com') }, { redis, secret: SECRET });
  const denied = await handleUnsubscribe({ method: 'GET', query: { export: '1' }, headers: { authorization: 'Bearer nope' } }, { redis, secret: SECRET });
  assert.equal(denied.status, 401);
  const none = await handleUnsubscribe({ method: 'GET', query: { export: '1' }, headers: {} }, { redis, secret: '' });
  assert.equal(none.status, 401);
  const ok = await handleUnsubscribe({ method: 'GET', query: { export: '1' }, headers: { authorization: `Bearer ${SECRET}` } }, { redis, secret: SECRET });
  assert.deepEqual(ok.body, { count: 2, emails: ['a@x.com', 'b@x.com'] });
});

test('the page escapes what it shows and falls back to English', async () => {
  const redis = fakeRedis();
  const email = '"<x>"@evil.com';
  const out = await handleUnsubscribe({ method: 'GET', query: { u: encodeEmail(email), t: signEmail(email, SECRET), l: 'xx' }, url: '/api/unsubscribe' }, { redis, secret: SECRET });
  assert.ok(!out.body.includes('<x>'));
  assert.match(out.body, /lang="en"/);
  assert.match(out.body, /Stop VerseRain emails/);
});
