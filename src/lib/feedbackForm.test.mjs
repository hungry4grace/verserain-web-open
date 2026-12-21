// 「回報問題／許願」送出內容。Run: node --test src/lib/feedbackForm.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildFeedbackPayload, feedbackDeviceId, feedbackErrorText } from './feedbackForm.js';

const mem = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)) }; };

test('feedbackDeviceId：產生一次就固定下來', () => {
  const s = mem();
  const a = feedbackDeviceId(s, () => 0.123456789);
  assert.match(a, /^dev_[a-z0-9]{8,}$/);
  assert.equal(feedbackDeviceId(s, () => 0.9), a);
  assert.equal(feedbackDeviceId({ getItem() { throw new Error('blocked'); } }), '');
});

test('buildFeedbackPayload', () => {
  const p = buildFeedbackPayload({ kind: 'wish', text: '  想要夜間模式  ', contact: ' a@b.com ', shots: ['1', '2', '3', '4'], meta: { page: '#garden' } });
  assert.equal(p.action, 'submit');
  assert.equal(p.kind, 'wish');
  assert.equal(p.text, '想要夜間模式');
  assert.equal(p.contact, 'a@b.com');
  assert.equal(p.shots.length, 3);
  assert.equal(p.meta.page, '#garden');
  assert.equal(buildFeedbackPayload({ kind: 'x', text: 'hi' }).kind, 'bug');
});

test('feedbackErrorText', () => {
  const t = (zh) => zh;
  assert.match(feedbackErrorText('rate_limited', t), /明天/);
  assert.match(feedbackErrorText('shot_invalid', t), /截圖/);
  assert.match(feedbackErrorText('whatever', t), /稍後/);
});
