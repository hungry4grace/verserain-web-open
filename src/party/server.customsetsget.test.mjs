// GET /custom-sets/get?ids= — a few published sets by id, so a page needing
// only those doesn't download the whole /custom-sets list.

import assert from 'node:assert';
import Server from './server.js';

const BASE = 'https://x.partykit.dev/parties/main/global-auth-db';

function makeServer(initial = {}) {
  const map = new Map(Object.entries(initial));
  const storage = {
    async get(k) { return map.has(k) ? map.get(k) : undefined; },
    async put(k, v) { map.set(k, v); },
    async delete(k) { map.delete(k); },
    async list({ prefix = '' } = {}) {
      return new Map(Array.from(map.entries()).filter(([k]) => k.startsWith(prefix)));
    },
  };
  return new Server({ id: 'global-auth-db', storage, env: {} });
}
const get = (srv, q) => srv.onRequest(new Request(`${BASE}/custom-sets/get${q}`));

let passed = 0;
async function test(name, fn) {
  try { await fn(); passed++; console.log('  ✓', name); }
  catch (e) { console.error('  ✗', name, '\n    ', e.message); process.exitCode = 1; }
}

const srv = makeServer({
  'verseset:parasha-noach-full': { id: 'parasha-noach-full', verses: [{ reference: '創世記 6:9' }] },
  'verseset:parasha-noach-key': { id: 'parasha-noach-key', verses: [] },
  'verseset:other': { id: 'other', verses: [] },
});

console.log('/custom-sets/get:');
await test('returns just the asked-for sets and skips unknown ids', async () => {
  const r = await get(srv, '?ids=parasha-noach-full,parasha-noach-key,parasha-missing');
  assert.strictEqual(r.status, 200);
  const data = await r.json();
  assert.deepStrictEqual(data.sets.map((s) => s.id), ['parasha-noach-full', 'parasha-noach-key']);
  assert.strictEqual(data.sets[0].verses.length, 1);
});
await test('rejects no ids, more than 8, and odd characters', async () => {
  assert.strictEqual((await get(srv, '')).status, 400);
  assert.strictEqual((await get(srv, `?ids=${Array.from({ length: 9 }, (_, i) => `s${i}`).join(',')}`)).status, 400);
  assert.strictEqual((await get(srv, '?ids=a:b')).status, 400);
});
await test('the full list route is unchanged', async () => {
  const r = await srv.onRequest(new Request(`${BASE}/custom-sets`));
  assert.strictEqual((await r.json()).length, 3);
});

console.log(`\n${passed} passed`);
