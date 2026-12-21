import test from 'node:test';
import assert from 'node:assert/strict';
import { uiLangAction } from './useUiLangSync.js';

test('a newer language on the account is applied here', () => {
  assert.equal(uiLangAction({ local: 'en', localAt: 0, remote: 'zh', remoteAt: 500 }), 'apply');
  assert.equal(uiLangAction({ local: 'en', localAt: 100, remote: 'zh', remoteAt: 500 }), 'apply');
});

test('a language chosen here after the account’s is pushed up', () => {
  assert.equal(uiLangAction({ local: 'zh', localAt: 900, remote: 'en', remoteAt: 500 }), 'push');
  assert.equal(uiLangAction({ local: 'zh', localAt: 900, remote: '', remoteAt: 0 }), 'push');
});

test('an old choice with no timestamp is never pushed over other devices', () => {
  assert.equal(uiLangAction({ local: 'en', localAt: 0, remote: '', remoteAt: 0 }), null);
});

test('nothing to do when they agree or the account has a bad value', () => {
  assert.equal(uiLangAction({ local: 'zh', localAt: 100, remote: 'zh', remoteAt: 500 }), null);
  assert.equal(uiLangAction({ local: 'zh', localAt: 0, remote: 'xx', remoteAt: 500 }), null);
});
