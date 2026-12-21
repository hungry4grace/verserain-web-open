// Published sets go out without the publisher's / last editor's email: the
// publisher is named by the opaque ownerId instead. Backups (admin token)
// still get the full record.
import assert from 'node:assert';
import Server, { publicSetView } from './server.js';
import { voiceOwnerId } from '../setVoiceApi.js';

const BASE = 'https://x.partykit.dev/parties/main/global-auth-db';
function makeServer(initial = {}, env = {}) {
  const map = new Map(Object.entries(initial));
  const storage = {
    async get(k) { return map.has(k) ? map.get(k) : undefined; },
    async put(k, v) { map.set(k, v); },
    async delete(k) { map.delete(k); },
    async list({ prefix = '' } = {}) { return new Map(Array.from(map.entries()).filter(([k]) => k.startsWith(prefix))); },
  };
  return { srv: new Server({ id: 'global-auth-db', storage, env }), map };
}
const SET = { id: 'custom-1', title: '光', authorName: '瑞爸', ownerEmail: 'Owner@Example.com', adminEmail: 'editor@example.com', email: 'script@example.com', background: 'custom:a_abcdefgh', verses: [] };

let passed = 0;
async function test(name, fn) {
  try { await fn(); passed++; console.log('  ✓', name); }
  catch (e) { console.error('  ✗', name, '\n    ', e.message); process.exitCode = 1; }
}
const noEmail = (body) => assert.doesNotMatch(JSON.stringify(body), /@example\.com/i);

console.log('published sets hide emails:');
await test('the ownerId is the same one the app computes for its own account', async () => {
  const v = await publicSetView(SET);
  assert.strictEqual(v.ownerId, await voiceOwnerId('owner@example.com'));
  assert.strictEqual(v.ownerEmail, undefined);
  assert.strictEqual(v.adminEmail, undefined);
  assert.strictEqual(v.title, '光');
  assert.strictEqual(v.background, 'custom:a_abcdefgh');
});
await test('the public list, the by-id route and a shared set carry no email', async () => {
  const { srv } = makeServer({ 'verseset:custom-1': SET, 'verseset:legacy': { id: 'legacy', verses: [] } });
  const list = await (await srv.onRequest(new Request(`${BASE}/custom-sets`))).json();
  assert.strictEqual(list.length, 2); noEmail(list);
  assert.ok(list.find((s) => s.id === 'custom-1').ownerId);
  assert.strictEqual(list.find((s) => s.id === 'legacy').ownerId, undefined);
  const got = await (await srv.onRequest(new Request(`${BASE}/custom-sets/get?ids=custom-1`))).json();
  noEmail(got); assert.strictEqual(got.sets[0].id, 'custom-1');
  await srv.onRequest(new Request(`${BASE}/share-set`, { method: 'POST', body: JSON.stringify({ set: SET }) }));
  const shared = await (await srv.onRequest(new Request(`${BASE}/share-set?id=custom-1`))).json();
  noEmail(shared); assert.strictEqual(shared.set.title, '光');
});
await test('a shared copy is stored without the emails too', async () => {
  const { srv, map } = makeServer();
  await srv.onRequest(new Request(`${BASE}/share-set`, { method: 'POST', body: JSON.stringify({ set: SET }) }));
  noEmail(map.get('shared:custom-1'));
});
await test('the admin-token backup still gets the full record', async () => {
  const { srv } = makeServer({ 'verseset:custom-1': SET }, { ADMIN_TOKEN: 'tok' });
  const list = await (await srv.onRequest(new Request(`${BASE}/custom-sets`, { headers: { 'x-admin-token': 'tok' } }))).json();
  assert.strictEqual(list[0].ownerEmail, 'Owner@Example.com');
});
await test('editing keeps the owner: a re-publish without ownerEmail stays bound to the account', async () => {
  const { srv, map } = makeServer({ 'verseset:custom-1': SET, 'user:owner@example.com': { name: '瑞爸' } });
  const { ownerEmail, adminEmail, ...fromList } = SET; void ownerEmail; void adminEmail;
  const r = await srv.onRequest(new Request(`${BASE}/custom-sets`, { method: 'POST', body: JSON.stringify({ ...fromList, title: '光2', adminEmail: 'owner@example.com', adminName: '瑞爸' }) }));
  assert.strictEqual(r.status, 200, await r.clone().text());
  assert.strictEqual(map.get('verseset:custom-1').ownerEmail, 'Owner@Example.com');
  assert.strictEqual(map.get('verseset:custom-1').title, '光2');
});
console.log(`\n${passed} passed`);
