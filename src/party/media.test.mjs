// /sets/voice-file + /sets/asset-file: real audio bytes with byte ranges.
// Run: node --test src/party/media.test.mjs
import assert from 'node:assert';
import { test } from 'node:test';
import Server from './server.js';
import { parseRange, sniffMime, chunksToBytes } from './media.js';

const BASE = 'https://x.partykit.dev/parties/main/global-auth-db';
function makeServer(initial = {}) {
  const map = new Map(Object.entries(initial));
  const storage = {
    async get(k) { return map.get(k); }, async put(k, v) { map.set(k, v); }, async delete(k) { map.delete(k); },
    async list(opts) { const out = new Map(); for (const [k, v] of map) if (!opts?.prefix || k.startsWith(opts.prefix)) out.set(k, v); return out; },
  };
  return new Server({ id: 'global-auth-db', storage, env: {} });
}
// A fake "mp4" (ftyp at byte 4) of 300 bytes, split into 3 base64 chunks
// stored out of order and past index 9 to check the numeric sort.
const bytes = new Uint8Array(300).map((_, i) => i % 251);
bytes.set([0, 0, 0, 24, ...'ftyp'.split('').map((c) => c.charCodeAt(0))], 0);
const b64 = Buffer.from(bytes).toString('base64');
const parts = [b64.slice(0, 100), b64.slice(100, 200), b64.slice(200)];
const stored = {
  'set-voice:set1:v_abcdef1:10': parts[2], 'set-voice:set1:v_abcdef1:2': parts[0], 'set-voice:set1:v_abcdef1:9': parts[1],
  'set-asset:set1:a_music01:0': b64,
};

test('parseRange / sniffMime / chunksToBytes', () => {
  assert.deepStrictEqual(parseRange('bytes=0-99', 300), { start: 0, end: 99 });
  assert.deepStrictEqual(parseRange('bytes=250-', 300), { start: 250, end: 299 });
  assert.deepStrictEqual(parseRange('bytes=-50', 300), { start: 250, end: 299 });
  assert.deepStrictEqual(parseRange('bytes=0-9999', 300), { start: 0, end: 299 });
  assert.strictEqual(parseRange('bytes=400-', 300), 'invalid');
  assert.strictEqual(parseRange(null, 300), null);
  assert.strictEqual(sniffMime(bytes), 'audio/mp4');
  assert.strictEqual(sniffMime(new Uint8Array([0x1a, 0x45, 0xdf, 0xa3])), 'audio/webm');
  assert.strictEqual(sniffMime(new Uint8Array([1, 2, 3, 4]), 'audio/aac;codecs=x'), 'audio/aac');
  assert.strictEqual(sniffMime(new Uint8Array([1, 2, 3, 4]), 'text/html'), 'application/octet-stream');
  assert.deepStrictEqual(Array.from(chunksToBytes(new Map(Object.entries(stored).filter(([k]) => k.startsWith('set-voice'))))), Array.from(bytes));
});

test('GET /sets/voice-file serves the whole recording, cacheable, as audio', async () => {
  const srv = makeServer(stored);
  const res = await srv.onRequest(new Request(`${BASE}/sets/voice-file?setId=set1&voiceId=v_abcdef1`));
  assert.strictEqual(res.status, 200);
  assert.strictEqual(res.headers.get('Content-Type'), 'audio/mp4');
  assert.strictEqual(res.headers.get('Accept-Ranges'), 'bytes');
  assert.match(res.headers.get('Cache-Control'), /immutable/);
  assert.deepStrictEqual(new Uint8Array(await res.arrayBuffer()), bytes);
});

test('Range requests get 206 with the right slice; bad ranges 416; unknown ids 404/400', async () => {
  const srv = makeServer(stored);
  const r = await srv.onRequest(new Request(`${BASE}/sets/voice-file?setId=set1&voiceId=v_abcdef1`, { headers: { Range: 'bytes=0-99' } }));
  assert.strictEqual(r.status, 206);
  assert.strictEqual(r.headers.get('Content-Range'), 'bytes 0-99/300');
  assert.deepStrictEqual(new Uint8Array(await r.arrayBuffer()), bytes.slice(0, 100));
  const tail = await srv.onRequest(new Request(`${BASE}/sets/voice-file?setId=set1&voiceId=v_abcdef1`, { headers: { Range: 'bytes=290-' } }));
  assert.strictEqual(tail.status, 206);
  assert.strictEqual((await tail.arrayBuffer()).byteLength, 10);
  const bad = await srv.onRequest(new Request(`${BASE}/sets/voice-file?setId=set1&voiceId=v_abcdef1`, { headers: { Range: 'bytes=500-' } }));
  assert.strictEqual(bad.status, 416);
  assert.strictEqual((await srv.onRequest(new Request(`${BASE}/sets/voice-file?setId=set1&voiceId=v_nothere1`))).status, 404);
  assert.strictEqual((await srv.onRequest(new Request(`${BASE}/sets/voice-file?setId=set1&voiceId=../x`))).status, 400);
});

test('GET /sets/asset-file serves background music the same way', async () => {
  const srv = makeServer(stored);
  const res = await srv.onRequest(new Request(`${BASE}/sets/asset-file?setId=set1&assetId=a_music01&mime=audio/mpeg`));
  assert.strictEqual(res.status, 200);
  assert.strictEqual(res.headers.get('Content-Type'), 'audio/mp4'); // bytes win over the hint
  assert.strictEqual((await res.arrayBuffer()).byteLength, 300);
  // The old JSON route still answers for older apps.
  const old = await srv.onRequest(new Request(`${BASE}/sets/voice?setId=set1&voiceId=v_abcdef1`));
  assert.strictEqual(JSON.parse(await old.text()).data, b64);
});
