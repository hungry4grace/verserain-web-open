// node --test api/_lib/uiPrefs.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readUiPrefs, saveUiPrefs } from './uiPrefs.js';

function stubRedis() {
  const h = new Map();
  return {
    h,
    async hgetall(k) { return h.has(k) ? { ...h.get(k) } : null; },
    async hset(k, o) { h.set(k, { ...(h.get(k) || {}), ...o }); },
  };
}
const ok = async () => ({ valid: true });
const me = { email: ' D@X.com ', sessionKey: 'k' };

test('save then read the account’s app language', async () => {
  const r = stubRedis();
  assert.deepEqual(await readUiPrefs(r, me, { sessionCheck: ok }), { uiLang: '', at: 0 });
  assert.deepEqual(await saveUiPrefs(r, { ...me, uiLang: 'zh' }, { sessionCheck: ok, now: 1000 }), { uiLang: 'zh', at: 1000 });
  assert.deepEqual(r.h.get('ui_prefs:d@x.com'), { uiLang: 'zh', at: 1000 });
  assert.deepEqual(await readUiPrefs(r, me, { sessionCheck: ok }), { uiLang: 'zh', at: 1000 });
});

test('needs a valid session and a language code', async () => {
  const r = stubRedis();
  assert.deepEqual(await readUiPrefs(r, { email: 'd@x.com' }, { sessionCheck: ok }), { error: 'login_required' });
  assert.deepEqual(await saveUiPrefs(r, { ...me, uiLang: 'zh' }, { sessionCheck: async () => ({ valid: false }) }), { error: 'session_invalid' });
  assert.deepEqual(await saveUiPrefs(r, { ...me, uiLang: 'zh' }, { sessionCheck: async () => { throw new Error('x'); } }), { error: 'verify_unavailable' });
  assert.deepEqual(await saveUiPrefs(r, { ...me, uiLang: '<b>' }, { sessionCheck: ok }), { error: 'bad_request' });
  assert.equal(r.h.size, 0);
});
