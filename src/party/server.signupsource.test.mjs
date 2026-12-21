// A sign-up that came through a friend's listening link (/lc) is stamped with
// signupSource, so the owner can see how many accounts those links bring in.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import Server from './server.js';
import { cleanSignupSource, TOUCH_KINDS } from './referral.js';

const BASE = 'https://x.partykit.dev/parties/main/global-auth-db';
function makeServer() {
  const map = new Map();
  const storage = {
    map,
    async get(k) { return map.has(k) ? map.get(k) : undefined; },
    async put(k, v) { map.set(k, v); },
    async delete(k) { map.delete(k); },
    async list() { return map; },
  };
  const srv = new Server({ id: 'global-auth-db', storage });
  srv.sendEmail = async () => ({ ok: true });
  return { srv, storage };
}
const req = (p, b) => new Request(`${BASE}${p}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) });

test('cleanSignupSource accepts only known sources; listen is a touch kind', () => {
  assert.equal(cleanSignupSource('listen-link'), 'listen-link');
  assert.equal(cleanSignupSource('<script>'), null);
  assert.equal(cleanSignupSource(undefined), null);
  assert.ok(TOUCH_KINDS.includes('listen'));
  assert.ok(TOUCH_KINDS.includes('contest'));
});

test('register stamps signupSource from a listening link', async () => {
  const { srv, storage } = makeServer();
  await srv.onRequest(req('/register', { email: 'l@x.com', password: 'pw', nickname: 'L', source: 'listen-link' }));
  assert.equal(storage.map.get('user:l@x.com').signupSource, 'listen-link');
  await srv.onRequest(req('/register', { email: 'm@x.com', password: 'pw', nickname: 'M', source: 'bogus' }));
  assert.equal(storage.map.get('user:m@x.com').signupSource, undefined);
});
