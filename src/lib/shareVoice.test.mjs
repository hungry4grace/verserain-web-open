// 分享連結帶上聲音。Run: node --test src/lib/shareVoice.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rememberSetVoice, voiceShareParams } from './shareVoice.js';

const WEI = 'a1b2c3d4e5f60718';
const MELODY = '0f1e2d3c4b5a6978';

test('rememberSetVoice：記下錄音者，個人錄音才記 voiceId', () => {
  let s = rememberSetVoice({}, 'parasha-bereshit-full', { ownerId: WEI, voiceId: 'v_abc12345', personal: true });
  assert.deepEqual(s, { 'parasha-bereshit-full': { ownerId: WEI, voiceId: 'v_abc12345' } });
  s = rememberSetVoice(s, 'psalms', { ownerId: MELODY, voiceId: null, personal: false }); // 作者
  assert.deepEqual(s.psalms, { ownerId: MELODY, voiceId: null });
  s = rememberSetVoice(s, 'x', { ownerId: MELODY, voiceId: 'v_abc12345', personal: false });
  assert.equal(s.x.voiceId, null);
});

test('rememberSetVoice：電腦語音、格式不對、沒有 setId', () => {
  const s = { a: { ownerId: WEI, voiceId: null } };
  assert.deepEqual(rememberSetVoice(s, 'a', { ownerId: null }), {});
  assert.equal(rememberSetVoice(s, 'b', { ownerId: null }), s);
  assert.equal(rememberSetVoice(s, 'a', { ownerId: WEI, personal: false }), s); // 沒變
  assert.deepEqual(rememberSetVoice(s, 'a', { ownerId: 'not-hex' }), {});
  assert.equal(rememberSetVoice(s, '', { ownerId: WEI }), s);
  assert.deepEqual(rememberSetVoice(null, 'a', null), {});
});

test('voiceShareParams', () => {
  assert.deepEqual(voiceShareParams({ ownerId: WEI, voiceId: 'v_abc12345' }), { vo: WEI, vv: 'v_abc12345' });
  assert.deepEqual(voiceShareParams({ ownerId: MELODY, voiceId: null }), { vo: MELODY });
  assert.deepEqual(voiceShareParams({ ownerId: WEI, voiceId: 'bad' }), { vo: WEI });
  assert.deepEqual(voiceShareParams(null), {});
  assert.deepEqual(voiceShareParams({ ownerId: 'xyz' }), {});
});
