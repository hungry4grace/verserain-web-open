// A set's recordings for one reading language live in a tagged bucket
// (`custom-1@yue` for 繁體（粵語）, `parasha-…@ja`). The set owner manages the
// recordings in every bucket of their set — owner checks look up the set by
// its own id, without the tag.
//
// Run: node --test src/party/server.voicebucket.test.mjs

import assert from 'node:assert';
import { test } from 'node:test';
import Server, { setDocIdForVoiceBucket } from './server.js';

const BASE = 'https://x.partykit.dev/parties/main/global-auth-db';
const OWNER = 'owner@example.com';
const RECORDER = 'recorder@example.com';
const STRANGER = 'stranger@example.com';
const REF = '約翰福音 3:16';

function makeServer() {
  const refKey = encodeURIComponent(REF);
  const map = new Map([
    ['verseset:custom-1', { id: 'custom-1', ownerEmail: OWNER, verses: [] }],
    [`set-verse-voice:custom-1@yue:${refKey}`, { reference: REF, voiceId: 'v_yue0001', byEmail: RECORDER }],
    [`set-verse-voice:custom-1:${refKey}`, { reference: REF, voiceId: 'v_zh00001', byEmail: RECORDER }],
  ]);
  const storage = {
    async get(k) { return map.get(k); },
    async put(k, v) { map.set(k, v); },
    async delete(k) { map.delete(k); },
    async list({ prefix = '' } = {}) { return new Map([...map].filter(([k]) => k.startsWith(prefix))); },
  };
  return { srv: new Server({ id: 'global-auth-db', storage, env: {} }), map, refKey };
}
const post = (srv, path, body) => srv.onRequest(new Request(`${BASE}${path}`, {
  method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
}));
const setVoice = (srv, email, setId) => post(srv, '/sets/verse-voice/set', { email, setId, reference: REF, voiceId: 'v_new0001', recordedBy: 'x' });
const delVoice = (srv, email, setId) => post(srv, '/sets/verse-voice/delete', { email, setId, reference: REF });

test('the bucket tag is not part of the set id', () => {
  assert.equal(setDocIdForVoiceBucket('custom-1@yue'), 'custom-1');
  assert.equal(setDocIdForVoiceBucket('parasha-noach-full@ja'), 'parasha-noach-full');
  assert.equal(setDocIdForVoiceBucket('custom-1'), 'custom-1');
});

test('the set owner may replace a recording in the Cantonese bucket; a stranger may not', async () => {
  const { srv, map, refKey } = makeServer();
  assert.equal((await setVoice(srv, STRANGER, 'custom-1@yue')).status, 403);
  assert.equal((await setVoice(srv, OWNER, 'custom-1@yue')).status, 200);
  assert.equal(map.get(`set-verse-voice:custom-1@yue:${refKey}`).voiceId, 'v_new0001');
  // The Mandarin recording is a separate one and stays untouched.
  assert.equal(map.get(`set-verse-voice:custom-1:${refKey}`).voiceId, 'v_zh00001');
});

test('the set owner may delete a recording in the Cantonese bucket; a stranger may not', async () => {
  const { srv, map, refKey } = makeServer();
  assert.equal((await delVoice(srv, STRANGER, 'custom-1@yue')).status, 403);
  const res = await delVoice(srv, OWNER, 'custom-1@yue');
  assert.equal(res.status, 200);
  assert.equal((await res.json()).deleted, true);
  assert.equal(map.has(`set-verse-voice:custom-1@yue:${refKey}`), false);
  assert.equal(map.has(`set-verse-voice:custom-1:${refKey}`), true);
});

test('untagged buckets work as before', async () => {
  const { srv } = makeServer();
  assert.equal((await delVoice(srv, STRANGER, 'custom-1')).status, 403);
  assert.equal((await delVoice(srv, OWNER, 'custom-1')).status, 200);
});
