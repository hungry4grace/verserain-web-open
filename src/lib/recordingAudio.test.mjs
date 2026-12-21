import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { playRecording, resetRecordingStream, prefetchRecording, prefetchedRecording, resetPrefetch } from './recordingAudio.js';

// A fake Audio whose play() fails for the srcs listed in `fail` (src → error name).
const makeAudio = (fail = {}) => {
  const made = [];
  class FakeAudio {
    constructor(src) { this.src = src; made.push(this); }
    play() {
      const name = Object.keys(fail).find((k) => this.src.startsWith(k));
      if (!name) return Promise.resolve();
      const e = new Error('nope');
      e.name = fail[name];
      return Promise.reject(e);
    }
  }
  return { FakeAudio, made };
};

const makeApi = (data = 'QUJD') => {
  const calls = [];
  return {
    calls,
    fileUrl: (setId, voiceId, mime) => `file:${setId}/${voiceId}/${mime}`,
    getAudio: async (setId, voiceId) => { calls.push([setId, voiceId]); return data ? { data } : null; },
  };
};

beforeEach(() => { resetRecordingStream(); resetPrefetch(); });

test('streams the file and never downloads the base64 copy', async () => {
  const { FakeAudio, made } = makeAudio();
  const api = makeApi();
  const cache = new Map();
  const started = [];
  const audio = await playRecording({ setId: 's1', voiceId: 'v1', mime: 'audio/mp4', cache, start: (a) => started.push(a), api, AudioCtor: FakeAudio });
  assert.equal(audio.src, 'file:s1/v1/audio/mp4');
  assert.deepEqual(started, made);
  assert.equal(api.calls.length, 0);
  assert.equal(cache.size, 0);
});

test('falls back to the data URL when the file fails, caches it, and stops trying files', async () => {
  const { FakeAudio, made } = makeAudio({ 'file:': 'NotSupportedError' });
  const api = makeApi();
  const cache = new Map();
  const audio = await playRecording({ setId: 's1', voiceId: 'v1', mime: 'audio/mp4', cache, api, AudioCtor: FakeAudio });
  assert.equal(audio.src, 'data:audio/mp4;base64,QUJD');
  assert.equal(made.length, 2);
  assert.equal(cache.get('v1'), 'data:audio/mp4;base64,QUJD');
  // Next recording goes straight to the base64 download.
  const next = await playRecording({ setId: 's1', voiceId: 'v2', cache, api, AudioCtor: FakeAudio });
  assert.equal(next.src, 'data:audio/webm;base64,QUJD');
  assert.equal(made.length, 3);
});

test('blocked autoplay returns null without falling back', async () => {
  const { FakeAudio } = makeAudio({ 'file:': 'NotAllowedError' });
  const api = makeApi();
  const audio = await playRecording({ setId: 's1', voiceId: 'v1', cache: new Map(), api, AudioCtor: FakeAudio });
  assert.equal(audio, null);
  assert.equal(api.calls.length, 0);
  // Streaming is still on for the next one.
  const { FakeAudio: Ok } = makeAudio();
  const next = await playRecording({ setId: 's1', voiceId: 'v2', api, AudioCtor: Ok });
  assert.equal(next.src, 'file:s1/v2/undefined');
});

test('a cached data URL plays without any request; missing audio returns null', async () => {
  const { FakeAudio } = makeAudio({ 'file:': 'NotSupportedError' });
  const api = makeApi(null);
  const cache = new Map([['v1', 'data:audio/webm;base64,Zm9v']]);
  const audio = await playRecording({ setId: 's1', voiceId: 'v1', cache, api, AudioCtor: FakeAudio });
  assert.equal(audio.src, 'data:audio/webm;base64,Zm9v');
  assert.equal(await playRecording({ setId: 's1', voiceId: 'v9', cache, api, AudioCtor: FakeAudio }), null);
  assert.equal(await playRecording({ setId: '', voiceId: 'v1', api, AudioCtor: FakeAudio }), null);
});

const fakeURL = () => {
  let n = 0;
  const revoked = [];
  return { revoked, createObjectURL: () => `blob:${++n}`, revokeObjectURL: (u) => revoked.push(u) };
};
const okFetch = (calls) => async (url) => { calls.push(url); return { ok: true, blob: async () => ({ url }) }; };

test('prefetch: downloads once and hands back a blob URL', async () => {
  const calls = [];
  const URLImpl = fakeURL();
  prefetchRecording('f1', { fetchImpl: okFetch(calls), URLImpl });
  prefetchRecording('f1', { fetchImpl: okFetch(calls), URLImpl });
  assert.equal(await prefetchedRecording('f1'), 'blob:1');
  assert.equal(await prefetchedRecording('f1'), 'blob:1');
  assert.deepEqual(calls, ['f1']);
  assert.equal(await prefetchedRecording('never'), null);
});

test('prefetch: a failed download is forgotten; a slow one is waited for only so long', async () => {
  const URLImpl = fakeURL();
  prefetchRecording('bad', { fetchImpl: async () => ({ ok: false, status: 404 }), URLImpl });
  assert.equal(await prefetchedRecording('bad'), null);
  assert.equal(await prefetchedRecording('bad'), null);
  prefetchRecording('slow', { fetchImpl: () => new Promise(() => {}), URLImpl });
  assert.equal(await prefetchedRecording('slow', 20), null);
});

test('prefetch: keeps the 6 most recently used and frees the rest', async () => {
  const URLImpl = fakeURL();
  const fetchImpl = okFetch([]);
  for (let i = 1; i <= 6; i += 1) prefetchRecording(`u${i}`, { fetchImpl, URLImpl });
  for (let i = 1; i <= 6; i += 1) await prefetchedRecording(`u${i}`);
  await prefetchedRecording('u1'); // used again → newest
  prefetchRecording('u7', { fetchImpl, URLImpl });
  assert.deepEqual(URLImpl.revoked, ['blob:2']);
  assert.equal(await prefetchedRecording('u1'), 'blob:1');
  assert.equal(await prefetchedRecording('u2'), null);
});
