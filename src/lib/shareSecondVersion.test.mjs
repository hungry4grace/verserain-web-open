import test from 'node:test';
import assert from 'node:assert/strict';
import { SECOND_VERSION_STORAGE_KEY, secondVersionFromLink, shareSecondVersionParam } from './bible.js';

const store = (value) => ({ getItem: (k) => (k === SECOND_VERSION_STORAGE_KEY ? value : null) });

test('share links carry the sender\'s second language', () => {
  assert.deepEqual(shareSecondVersionParam(store('cuv')), { version2: 'cuv' });
  assert.deepEqual(shareSecondVersionParam(store('kjv')), { version2: 'kjv' });
  // '' is a real choice (沒有第二語言) — the link says so explicitly.
  assert.deepEqual(shareSecondVersionParam(store('')), { version2: 'none' });
  // Never chosen → the App's own default.
  assert.deepEqual(shareSecondVersionParam(store(null)), { version2: 'kjv' });
  // Storage that throws (private mode) still yields a usable param.
  assert.deepEqual(shareSecondVersionParam({ getItem() { throw new Error('off'); } }), { version2: 'kjv' });
});

test('an opened link sets the second language only to known values', () => {
  assert.equal(secondVersionFromLink(null), undefined);
  assert.equal(secondVersionFromLink(undefined), undefined);
  assert.equal(secondVersionFromLink('none'), '');
  assert.equal(secondVersionFromLink('cuv'), 'cuv');
  assert.equal(secondVersionFromLink('cuv-pinyin'), 'cuv-pinyin');
  assert.equal(secondVersionFromLink('ar'), 'ar');
  assert.equal(secondVersionFromLink('xx'), undefined);
  assert.equal(secondVersionFromLink('<script>'), undefined);
});
