// 使用者回報問題／許願。Run: node --test api/_lib/feedback.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizeSubmission, senderKey, checkRate, saveFeedback, listFeedback, getShot, markFeedback, feedbackAuth,
  PER_SENDER_PER_DAY, MAX_SHOT_CHARS,
} from './feedback.js';

function fakeRedis() {
  const kv = new Map(); const z = [];
  return {
    kv,
    async get(k) { return kv.has(k) ? structuredClone(kv.get(k)) : null; },
    async set(k, v) { kv.set(k, structuredClone(v)); return 'OK'; },
    async incr(k) { const n = (kv.get(k) || 0) + 1; kv.set(k, n); return n; },
    async expire() { return 1; },
    async zadd(_k, { score, member }) { z.push({ score, member }); z.sort((a, b) => a.score - b.score); return 1; },
    async zrange() { return z.map((x) => x.member); },
  };
}
const PNG = 'data:image/png;base64,iVBORw0KGgo=';
const NOW = Date.UTC(2026, 10, 27, 3);
let n = 0;
const ids = () => `fb_test${String(++n).padStart(4, '0')}`;

test('normalizeSubmission：必填、長度、類型', () => {
  assert.equal(normalizeSubmission({ kind: 'x', text: 'hello world' }).error, 'kind_invalid');
  assert.equal(normalizeSubmission({ kind: 'bug', text: 'hi' }).error, 'text_too_short');
  assert.equal(normalizeSubmission({ kind: 'bug', text: 'a'.repeat(2001) }).error, 'text_too_long');
  assert.equal(normalizeSubmission({ kind: 'bug', text: 'hello world', shots: [PNG, PNG, PNG, PNG] }).error, 'too_many_shots');
  assert.equal(normalizeSubmission({ kind: 'bug', text: 'hello world', shots: ['data:text/html;base64,AAAA'] }).error, 'shot_invalid');
  assert.equal(normalizeSubmission({ kind: 'bug', text: 'hello world', shots: [`data:image/png;base64,${'A'.repeat(MAX_SHOT_CHARS)}`] }).error, 'shot_too_large');
  const ok = normalizeSubmission({ kind: 'wish', text: '  希望可以加上夜間模式  ', contact: 'A@B.com', shots: [PNG],
    meta: { playerName: 'Wei', personalCode: 'jWKCcvBsy5', uiLang: 'zh', appVersion: '6.0.6', page: '#garden', viewport: '390x844' } }, NOW, () => 'fb_abc123');
  assert.equal(ok.item.text, '希望可以加上夜間模式');
  assert.equal(ok.item.contact, 'a@b.com');
  assert.equal(ok.item.shots, 1);
  assert.equal(ok.item.status, 'new');
  assert.equal(ok.item.personalCode, 'jWKCcvBsy5');
  assert.equal(normalizeSubmission({ kind: 'bug', text: 'hello world', contact: 'not an email', meta: { personalCode: 'bad' } }).item.contact, '');
});

test('senderKey：裝置 id 優先，其次 IP', () => {
  assert.equal(senderKey({ meta: { deviceId: 'abcdef123456' } }, '1.2.3.4'), 'd:abcdef123456');
  assert.equal(senderKey({}, '1.2.3.4, 10.0.0.1'), 'ip:1.2.3.4');
  assert.equal(senderKey({}, ''), 'anon');
});

test('checkRate：每人每天上限', async () => {
  const r = fakeRedis();
  for (let i = 0; i < PER_SENDER_PER_DAY; i++) assert.equal(await checkRate(r, 'd:x', NOW), null);
  assert.equal(await checkRate(r, 'd:x', NOW), 'rate_limited');
  assert.equal(await checkRate(r, 'd:y', NOW), null);
  assert.equal(await checkRate(r, 'd:x', NOW + 86400000), null); // 隔天重新算
});

test('存、列、截圖、標記', async () => {
  const r = fakeRedis();
  const a = normalizeSubmission({ kind: 'bug', text: '第一則回報內容' , shots: [PNG] }, NOW, ids);
  const b = normalizeSubmission({ kind: 'wish', text: '第二則許願內容' }, NOW + 1000, ids);
  await saveFeedback(r, a.item, a.shots);
  await saveFeedback(r, b.item, b.shots);
  assert.deepEqual((await listFeedback(r, { status: 'new' })).map((x) => x.id), [a.item.id, b.item.id]);
  const shot = await getShot(r, a.item.id, 0);
  assert.equal(shot.mime, 'image/png');
  assert.equal(await getShot(r, a.item.id, 1), null);
  assert.equal(await getShot(r, '../etc', 0), null);
  assert.deepEqual(await markFeedback(r, [a.item.id, 'fb_nope000', 'bad id'], { status: 'triaged', issue: 12 }), { updated: 1 });
  assert.deepEqual((await listFeedback(r, { status: 'new' })).map((x) => x.id), [b.item.id]);
  assert.equal((await listFeedback(r, { status: 'triaged' }))[0].issue, 12);
  assert.equal((await markFeedback(r, [b.item.id], { status: 'done' })).error, 'status_invalid');
  assert.equal((await markFeedback(r, [b.item.id], { issue: -1 })).error, 'issue_invalid');
});

test('feedbackAuth：沒設定就拒絕，token 要完全相符', () => {
  const req = (t) => ({ headers: t ? { 'x-feedback-token': t } : {} });
  assert.equal(feedbackAuth(req('x'), {}).status, 503);
  assert.equal(feedbackAuth(req(''), { FEEDBACK_TOKEN: 'sekret' }).status, 401);
  assert.equal(feedbackAuth(req('wrong!'), { FEEDBACK_TOKEN: 'sekret' }).status, 401);
  assert.equal(feedbackAuth(req('sekret'), { FEEDBACK_TOKEN: 'sekret' }), null);
});

test('canReadFeedback：feedback token 或管理員（email ＋ ADMIN_TOKEN）', async () => {
  const { canReadFeedback } = await import('./feedback.js');
  const env = { FEEDBACK_TOKEN: 'fbtok', ADMIN_TOKEN: 'admtok', ADMIN_EMAILS: 'admin@example.com' };
  const req = (h) => ({ headers: h });
  assert.equal(canReadFeedback(req({ 'x-feedback-token': 'fbtok' }), '', env), null);
  assert.equal(canReadFeedback(req({ 'x-admin-token': 'admtok' }), 'admin@example.com', env), null);
  assert.equal(canReadFeedback(req({ 'x-admin-token': 'wrong' }), 'admin@example.com', env).status, 401);
  assert.equal(canReadFeedback(req({ 'x-admin-token': 'admtok' }), 'someone@example.com', env).status, 403);
  assert.equal(canReadFeedback(req({}), '', env).status, 401);
  assert.equal(canReadFeedback(req({}), '', {}).status, 503);
});

test('canReadFeedback：ADMIN_TOKEN 沒設定時，只有管理員 email 不夠', async () => {
  const { canReadFeedback } = await import('./feedback.js');
  const r = canReadFeedback({ headers: {} }, 'admin@example.com', { FEEDBACK_TOKEN: 'fbtok', ADMIN_EMAILS: 'admin@example.com' });
  assert.equal(r.status, 401);
});
