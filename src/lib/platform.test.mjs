// In-app browser detection (Google blocks OAuth inside them).
// Run: node --test src/lib/platform.test.mjs
import assert from 'node:assert';
import { test } from 'node:test';
import { inAppBrowserName } from './platform.js';

test('in-app browsers are recognised; real browsers are not', () => {
  assert.strictEqual(inAppBrowserName('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Safari Line/14.17.0'), 'line');
  assert.strictEqual(inAppBrowserName('Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/120.0 Mobile Safari/537.36 Line/14.1.2/IAB'), 'line');
  assert.strictEqual(inAppBrowserName('Mozilla/5.0 (iPhone) Mobile/15E148 [FBAN/FBIOS;FBAV/440.0]'), 'facebook');
  assert.strictEqual(inAppBrowserName('Mozilla/5.0 (iPhone) Mobile/15E148 Instagram 330.0.0'), 'instagram');
  assert.strictEqual(inAppBrowserName('Mozilla/5.0 (iPhone) Mobile/15E148 MicroMessenger/8.0.50'), 'wechat');
  assert.strictEqual(inAppBrowserName('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1'), null);
  assert.strictEqual(inAppBrowserName('Mozilla/5.0 (Macintosh) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0 Safari/537.36'), null);
  assert.strictEqual(inAppBrowserName('Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/128.0 Mobile Safari/537.36'), null);
});
