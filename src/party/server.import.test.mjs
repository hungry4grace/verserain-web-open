// One-time PartyKit → PartyServer import: off by default, admin only, only the
// backup's record types, never over an existing key, never a password.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import Server from './server.js';

const BASE = 'https://x.workers.dev/parties/main/global-auth-db';
function makeServer(env) {
  const map = new Map();
  const storage = {
    map,
    async get(k) { return map.has(k) ? map.get(k) : undefined; },
    async put(k, v) { if (typeof k === 'object') { for (const [kk, vv] of Object.entries(k)) map.set(kk, vv); } else map.set(k, v); },
    async delete(k) { map.delete(k); },
    async list({ prefix = '' } = {}) { return new Map([...map].filter(([k]) => k.startsWith(prefix))); },
  };
  const srv = new Server({ id: 'global-auth-db', storage, env });
  return { srv, map };
}
const imp = async (srv, body, token = 'tok') => {
  const r = await srv.onRequest(new Request(`${BASE}/admin/import`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-admin-token': token }, body: JSON.stringify(body) }));
  return { status: r.status, body: await r.json().catch(() => null) };
};

test('the import is off unless MIGRATION_IMPORT is "on"', async () => {
  const { srv, map } = makeServer({ ADMIN_TOKEN: 'tok' });
  const r = await imp(srv, { entries: [['verseset:a', { id: 'a' }]] });
  assert.equal(r.status, 404);
  assert.equal(map.size, 0);
});

test('the import needs the admin token', async () => {
  const { srv, map } = makeServer({ ADMIN_TOKEN: 'tok', MIGRATION_IMPORT: 'on' });
  const r = await imp(srv, { entries: [['verseset:a', { id: 'a' }]] }, 'wrong');
  assert.equal(r.status, 401);
  assert.equal(map.size, 0);
});

test('only backup record types, never over existing keys, never a password', async () => {
  const { srv, map } = makeServer({ ADMIN_TOKEN: 'tok', MIGRATION_IMPORT: 'on' });
  map.set('verseset:kept', { id: 'kept', title: 'new server copy' });
  const r = await imp(srv, { entries: [
    ['verseset:a', { id: 'a' }],
    ['verseset:kept', { id: 'kept', title: 'old copy' }],
    ['user:x@y.com', { email: 'x@y.com', password: 'hash', sessions: [{ key: 's' }], sessionKey: 'k', verificationCode: '1', personalCode: 'ABCDEFGHJK' }],
    ['reset:abc', { email: 'x@y.com' }],
    ['garden:x', { anything: 1 }],
    ['set-voice:s:v_abcdef1:0', 'QUJD'],
  ] });
  assert.equal(r.status, 200);
  assert.deepEqual(r.body, { success: true, written: 3, skipped: 3 });
  assert.equal(map.get('verseset:kept').title, 'new server copy');
  const u = map.get('user:x@y.com');
  assert.equal(u.personalCode, 'ABCDEFGHJK');
  for (const k of ['password', 'sessions', 'sessionKey', 'verificationCode']) assert.equal(k in u, false, `${k} dropped`);
  assert.equal(map.has('reset:abc'), false);
  assert.equal(map.has('garden:x'), false);
});

test('contributor recordings get their voice index rebuilt', async () => {
  const { srv, map } = makeServer({ ADMIN_TOKEN: 'tok', MIGRATION_IMPORT: 'on' });
  const meta = { reference: 'John 1:1', voiceId: 'v_abcdef1', public: true, recordedBy: 'G', at: '2026-01-01T00:00:00Z' };
  await imp(srv, { entries: [['user-verse-voice:owner1:set1:John%201%3A1', meta]], reindexVoices: [{ setId: 'set1', ownerId: 'owner1', recordedBy: 'G' }] });
  const idx = map.get('set-voice-index:set1');
  assert.ok(idx && idx.owner1, 'index entry for the contributor');
});

// Full restore (Sunil re-opened PartyKit deploys until 30 Oct): every record
// type from /admin/export, merged into what the new server already holds.
function makeSortedServer(room) {
  const map = new Map();
  const storage = {
    map,
    async get(k) { return map.has(k) ? map.get(k) : undefined; },
    async put(k, v) { map.set(k, v); },
    async delete(k) { map.delete(k); },
    async list({ prefix = '', start = '', limit = Infinity } = {}) {
      const keys = [...map.keys()].filter(k => k.startsWith(prefix) && k >= start).sort().slice(0, limit);
      return new Map(keys.map(k => [k, map.get(k)]));
    },
  };
  const srv = new Server({ id: 'global-auth-db', storage, ...room });
  return { srv, map };
}

test('export pages through every key, admin only, and never on the new server', async () => {
  const { srv, map } = makeSortedServer({ env: { ADMIN_TOKEN: 'tok' } });
  for (let i = 0; i < 650; i++) map.set(`k:${String(i).padStart(4, '0')}`, { i });
  map.set('user:a@b.com', { email: 'a@b.com', password: 'pbkdf2$1$x$y' });
  const get = async (q, token = 'tok', s = srv) => {
    const r = await s.onRequest(new Request(`${BASE}/admin/export${q}`, { headers: { 'x-admin-token': token } }));
    return { status: r.status, body: await r.json().catch(() => null) };
  };
  assert.equal((await get('', 'wrong')).status, 401);
  const seen = [];
  let after = '';
  for (let guard = 0; guard < 10; guard++) {
    const r = await get(after ? `?after=${encodeURIComponent(after)}` : '');
    assert.equal(r.status, 200);
    seen.push(...r.body.entries.map(([k]) => k));
    if (!r.body.next) break;
    after = r.body.next;
  }
  assert.equal(seen.length, 651);
  assert.equal(new Set(seen).size, 651);
  const ps = makeSortedServer({ env: { ADMIN_TOKEN: 'tok' }, partyserver: true });
  assert.equal((await get('', 'tok', ps.srv)).status, 404);
});

test('restore fills what the first import left out; the new server wins', async () => {
  const { srv, map } = makeSortedServer({ env: { ADMIN_TOKEN: 'tok', MIGRATION_IMPORT: 'on' } });
  // Imported without a password; one device signed in since (Google).
  map.set('user:a@b.com', { email: 'a@b.com', name: 'New name', sessionKeys: [{ key: 'new', createdAt: '2026-10-18T00:00:00Z' }] });
  // Reset the password on the new server already: keep it.
  map.set('user:c@d.com', { email: 'c@d.com', password: 'pbkdf2$1$new$new' });
  map.set('favorites:a@b.com', { userEmail: 'a@b.com', setIds: ['s2'] });
  map.set('views:s1', 3);
  map.set('verseset:s1', { id: 's1', title: 'edited on new' });
  map.set('private-sets:A:p1::part:0', 'new-p1');
  const body = { restore: true, entries: [
    ['user:a@b.com', { email: 'a@b.com', name: 'Old name', password: 'pbkdf2$1$old$old', personalCode: 'XYZ', sessionKeys: [{ key: 'old', createdAt: '2026-09-01T00:00:00Z' }] }],
    ['user:c@d.com', { email: 'c@d.com', password: 'pbkdf2$1$old$old' }],
    ['user:e@f.com', { email: 'e@f.com', password: 'pbkdf2$1$e$e' }],
    ['favorites:a@b.com', { userEmail: 'a@b.com', setIds: ['s1', 's2'] }],
    ['views:s1', 40],
    ['verseset:s1', { id: 's1', title: 'old' }],
    ['private-sets:A:p1::part:0', 'old-p1-0'], ['private-sets:A:p1::part:1', 'old-p1-1'],
    ['private-sets:A:p2::part:0', 'old-p2'],
    ['voice-comment:s1::x::o::c1', { text: 'hi' }],
    ['reset:abc', { email: 'a@b.com' }],
    ['touch-ip:abc', 1],
    ['garden:A', { 'John 3:16': { stage: 3 } }],
  ] };
  const r = await imp(srv, body);
  assert.equal(r.status, 200);
  assert.deepEqual(r.body, { success: true, written: 3, merged: 3, skipped: 7 });
  const a = map.get('user:a@b.com');
  assert.equal(a.password, 'pbkdf2$1$old$old', 'old password back');
  assert.equal(a.name, 'New name');
  assert.equal(a.personalCode, 'XYZ');
  assert.deepEqual(a.sessionKeys.map(k => k.key), ['new', 'old'], 'old devices stay signed in');
  assert.equal(map.get('user:c@d.com').password, 'pbkdf2$1$new$new');
  assert.equal(map.get('user:e@f.com').password, 'pbkdf2$1$e$e');
  assert.deepEqual(map.get('favorites:a@b.com').setIds, ['s2', 's1']);
  assert.equal(map.get('views:s1'), 40);
  assert.equal(map.get('verseset:s1').title, 'edited on new');
  assert.equal(map.get('private-sets:A:p1::part:0'), 'new-p1');
  assert.equal(map.has('private-sets:A:p1::part:1'), false, 'a set the new server has keeps its own chunks');
  assert.equal(map.get('private-sets:A:p2::part:0'), 'old-p2');
  assert.equal(map.has('voice-comment:s1::x::o::c1'), true);
  for (const k of ['reset:abc', 'touch-ip:abc', 'garden:A']) assert.equal(map.has(k), false, `${k} not restored`);
  const again = await imp(srv, body);
  assert.deepEqual(again.body, { success: true, written: 0, merged: 0, skipped: 13 }, 'running it twice changes nothing');
});
