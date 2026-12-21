// Sign-up verification: the app is told when the code mail could not be sent,
// a code can be re-sent (once a minute), wrong guesses are capped, and there is
// no master code.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import Server, { VERIFY_MAX_ATTEMPTS } from './server.js';

const BASE = 'https://x.partykit.dev/parties/main/global-auth-db';
function makeServer({ mailOk = true } = {}) {
  const map = new Map();
  const storage = {
    map,
    async get(k) { return map.has(k) ? map.get(k) : undefined; },
    async put(k, v) { map.set(k, v); },
    async delete(k) { map.delete(k); },
    async list() { return map; },
  };
  const srv = new Server({ id: 'global-auth-db', storage });
  const sent = [];
  srv.sendEmail = async (to, subject, html) => { sent.push({ to, html }); return mailOk ? { success: true } : { success: false, error: 'domain not verified' }; };
  return { srv, storage, sent };
}
const req = (p, b) => new Request(`${BASE}${p}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) });
const call = async (srv, p, b) => { const r = await srv.onRequest(req(p, b)); return { status: r.status, body: await r.json() }; };

test('register says whether the code mail went out', async () => {
  const ok = makeServer();
  const a = await call(ok.srv, '/register', { email: 'a@x.com', password: 'pw1234' });
  assert.equal(a.status, 200);
  assert.equal(a.body.emailSent, true);
  const bad = makeServer({ mailOk: false });
  const b = await call(bad.srv, '/register', { email: 'b@x.com', password: 'pw1234' });
  assert.equal(b.status, 200);
  assert.equal(b.body.emailSent, false);
  assert.ok(bad.storage.map.get('user:b@x.com'), 'the account is still created');
});

test('signing up again with an unverified address leads to the code screen', async () => {
  const { srv } = makeServer();
  await call(srv, '/register', { email: 'c@x.com', password: 'pw1234' });
  const again = await call(srv, '/register', { email: 'c@x.com', password: 'other' });
  assert.equal(again.status, 409);
  assert.equal(again.body.requiresVerification, true);
});

test('the old master code no longer verifies an account', async () => {
  const { srv, storage } = makeServer();
  await call(srv, '/register', { email: 'd@x.com', password: 'pw1234' });
  if (storage.map.get('user:d@x.com').verificationCode === '888888') storage.map.get('user:d@x.com').verificationCode = '123456';
  const r = await call(srv, '/verify-email', { email: 'd@x.com', code: '888888' });
  assert.equal(r.status, 401);
  assert.equal(storage.map.get('user:d@x.com').verified, false);
});

test('wrong codes are capped; a resent code works and resets the count', async () => {
  const { srv, storage, sent } = makeServer();
  await call(srv, '/register', { email: 'e@x.com', password: 'pw1234' });
  const real = storage.map.get('user:e@x.com').verificationCode;
  const wrong = real === '000000' ? '000001' : '000000';
  for (let i = 0; i < VERIFY_MAX_ATTEMPTS; i += 1) {
    const r = await call(srv, '/verify-email', { email: 'e@x.com', code: wrong });
    assert.equal(r.status, 401);
  }
  const spent = await call(srv, '/verify-email', { email: 'e@x.com', code: real });
  assert.equal(spent.status, 401, 'even the right code is refused once the guesses are used up');
  assert.equal(spent.body.codeExpired, true);

  // Too soon to resend: the code was mailed moments ago.
  const tooSoon = await call(srv, '/resend-verification', { email: 'e@x.com' });
  assert.equal(tooSoon.status, 429);
  storage.map.get('user:e@x.com').verificationSentAt = new Date(Date.now() - 61 * 1000).toISOString();
  const resent = await call(srv, '/resend-verification', { email: 'e@x.com' });
  assert.equal(resent.status, 200);
  assert.equal(resent.body.emailSent, true);
  const fresh = storage.map.get('user:e@x.com').verificationCode;
  assert.ok(sent.at(-1).html.includes(fresh));
  const ok = await call(srv, '/verify-email', { email: 'e@x.com', code: fresh });
  assert.equal(ok.status, 200);
  assert.equal(ok.body.success, true);
  assert.equal(storage.map.get('user:e@x.com').verified, true);
});

test('resend reports a mail failure and refuses verified or unknown accounts', async () => {
  const { srv, storage } = makeServer({ mailOk: false });
  await call(srv, '/register', { email: 'f@x.com', password: 'pw1234' });
  storage.map.get('user:f@x.com').verificationSentAt = new Date(0).toISOString();
  const r = await call(srv, '/resend-verification', { email: 'f@x.com' });
  assert.equal(r.status, 502);
  assert.equal(r.body.emailSent, false);
  storage.map.get('user:f@x.com').verified = true;
  assert.equal((await call(srv, '/resend-verification', { email: 'f@x.com' })).status, 409);
  assert.equal((await call(srv, '/resend-verification', { email: 'nobody@x.com' })).status, 404);
});
