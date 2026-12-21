// Public recording lists must not carry anyone's email (瑞爸 2026-12-01: the
// author-layer list showed his Gmail on every recording). The recorder, the
// commenters and the people who reacted are named by their opaque ownerId.
//
// Run: node --test src/party/server.voiceprivacy.test.mjs

import assert from 'node:assert';
import { test } from 'node:test';
import Server, { publicComment, publicReactions, publicVoiceMeta } from './server.js';

const BASE = 'https://x.partykit.dev/parties/main/global-auth-db';
const EMAIL = 'recorder@example.com';
const FAN = 'fan@example.com';

async function ownerIdOf(email) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(email));
  return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('').slice(0, 16);
}

function makeServer(initial = {}) {
  const map = new Map(Object.entries(initial));
  const storage = {
    async get(k) { return map.has(k) ? map.get(k) : undefined; },
    async put(k, v) { map.set(k, v); },
    async delete(k) { map.delete(k); },
    async list(opts) {
      const out = new Map();
      for (const [k, v] of map) if (!opts?.prefix || k.startsWith(opts.prefix)) out.set(k, v);
      return out;
    },
  };
  return new Server({ id: 'global-auth-db', storage, env: {} });
}
const get = (srv, path) => srv.onRequest(new Request(`${BASE}${path}`));
const post = (srv, path, body) => srv.onRequest(new Request(`${BASE}${path}`, {
  method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
}));
const noEmail = (value) => assert.ok(!JSON.stringify(value).includes('@example.com'), `email leaked: ${JSON.stringify(value)}`);

test('publicVoiceMeta drops byEmail and keeps everything else', () => {
  const meta = { reference: 'Psalm 133', voiceId: 'v_abc123', recordedBy: 'Melody Hwang', byEmail: EMAIL, byOwnerId: 'e7d4fd40a7ad04b7' };
  assert.deepEqual(publicVoiceMeta(meta), { reference: 'Psalm 133', voiceId: 'v_abc123', recordedBy: 'Melody Hwang', byOwnerId: 'e7d4fd40a7ad04b7' });
  assert.equal(publicVoiceMeta(null), null);
});

test('publicComment / publicReactions swap emails for ownerIds', async () => {
  const doc = { cid: 'c_1', author: FAN, authorName: 'Fan', text: 'Amen', reactions: [{ from: EMAIL, emoji: '❤️', at: 't' }] };
  const out = await publicComment(doc);
  noEmail(out);
  assert.equal(out.authorOwnerId, await ownerIdOf(FAN));
  assert.equal(out.authorName, 'Fan');
  assert.deepEqual(out.reactions, [{ emoji: '❤️', at: 't', fromOwnerId: await ownerIdOf(EMAIL) }]);
  assert.deepEqual(await publicReactions(undefined), []);
});

test('GET /sets/verse-voices: no byEmail, byOwnerId still there (backfilled for old rows)', async () => {
  const srv = makeServer({
    'set-verse-voice:s1:Psalm%20133': { reference: 'Psalm 133', voiceId: 'v_abc123', recordedBy: 'Melody Hwang', byEmail: EMAIL },
  });
  const res = await (await get(srv, '/sets/verse-voices?setId=s1')).json();
  noEmail(res);
  assert.equal(res.voices['Psalm 133'].voiceId, 'v_abc123');
  assert.equal(res.voices['Psalm 133'].byOwnerId, await ownerIdOf(EMAIL));
});

test('comments and likes on a recording: no emails, and the commenter can still be recognised', async () => {
  const target = await ownerIdOf(EMAIL);
  const srv = makeServer();
  const base = { setId: 's1', reference: 'Psalm 133', targetOwnerId: target };
  const created = await (await post(srv, '/sets/voice-comment/create', { ...base, email: FAN, name: 'Fan', type: 'text', text: 'Amen' })).json();
  noEmail(created);
  assert.equal(created.comment.authorOwnerId, await ownerIdOf(FAN));
  const reacted = await (await post(srv, '/sets/voice-comment/react', { ...base, email: EMAIL, cid: created.comment.cid, emoji: '🙏' })).json();
  noEmail(reacted);
  assert.equal(reacted.reactions[0].fromOwnerId, target);
  const liked = await (await post(srv, '/sets/voice-recording/react', { ...base, email: FAN, name: 'Fan', emoji: '❤️' })).json();
  noEmail(liked);
  const list = await (await get(srv, `/sets/voice-comments?setId=s1&reference=${encodeURIComponent('Psalm 133')}&targetOwnerId=${target}`)).json();
  noEmail(list);
  assert.equal(list.comments.length, 1);
  assert.equal(list.comments[0].authorOwnerId, await ownerIdOf(FAN));
  assert.equal(list.comments[0].reactions[0].fromOwnerId, target);
  assert.equal(list.recordingReactions[0].fromOwnerId, await ownerIdOf(FAN));
  // The comment's author may still delete it — the server keeps the email.
  const del = await (await post(srv, '/sets/voice-comment/delete', { ...base, email: FAN, cid: created.comment.cid })).json();
  assert.equal(del.success, true);
});
