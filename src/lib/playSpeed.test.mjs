// 語速 (reading speed) in the listening player: the 0.5× option, that it
// survives a reload, and that the computer voice gets enough time at 0.5×.
import test from 'node:test';
import assert from 'node:assert/strict';
import { PLAY_SPEED_OPTIONS, clampPlaySpeed, readPlaySpeed } from './bible.js';
import { estimateSpeechDuration, speechHoldCapMs } from './speech.js';

function withStorage(value, fn) {
  const prev = globalThis.localStorage;
  globalThis.localStorage = { getItem: (k) => (k === 'verseRainPlaySpeed' ? value : null) };
  try { return fn(); } finally { globalThis.localStorage = prev; }
}

test('0.5× is offered, slowest first', () => {
  assert.deepEqual(PLAY_SPEED_OPTIONS, [0.5, 0.75, 1, 1.25, 1.5]);
});

test('a saved 0.5× is read back after a reload', () => {
  assert.equal(withStorage('0.5', readPlaySpeed), 0.5);
  assert.equal(withStorage('0.75', readPlaySpeed), 0.75);
  assert.equal(withStorage('0.3', readPlaySpeed), 1);
  assert.equal(withStorage(null, readPlaySpeed), 1);
});

test('the player keeps 0.5× as given', () => {
  assert.equal(clampPlaySpeed(0.5), 0.5);
  assert.equal(clampPlaySpeed('0.5'), 0.5);
  assert.equal(clampPlaySpeed(0.4), 1);
});

test('a slow computer voice gets more time before the rain moves on', () => {
  const zh = '神愛世人，甚至將他的獨生子賜給他們，叫一切信他的，不至滅亡';
  // Normal speed or faster: unchanged.
  assert.equal(speechHoldCapMs(zh, 'zh-TW', 1), estimateSpeechDuration(zh, 'zh-TW'));
  assert.equal(speechHoldCapMs(zh, 'zh-TW', 1.5), estimateSpeechDuration(zh, 'zh-TW'));
  // Measured on Chrome/macOS (Eddy zh-TW): this phrase took 11.2 s at rate
  // 0.43 (= 0.86 × 0.5) and 11.6 s at 0.3655 (長輩模式 × 0.85) — longer than
  // the normal-speed estimate (10.3 s), so the next phrase used to light up
  // before the voice had finished.
  assert.ok(estimateSpeechDuration(zh, 'zh-TW') < 11163);
  assert.ok(speechHoldCapMs(zh, 'zh-TW', 0.86 * 0.5) > 11163 + 2000);
  assert.ok(speechHoldCapMs(zh, 'zh-TW', 0.86 * 0.5 * 0.85) > 11625 + 2000);
  // Garbage rates fall back to the plain estimate.
  assert.equal(speechHoldCapMs(zh, 'zh-TW', 0), estimateSpeechDuration(zh, 'zh-TW'));
  assert.equal(speechHoldCapMs(zh, 'zh-TW', NaN), estimateSpeechDuration(zh, 'zh-TW'));
});
