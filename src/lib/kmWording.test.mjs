// បញ្ចោទ means "to accuse / prosecute" — the bulk machine pass used it for
// 挑戰 (challenge). It must not come back in any Khmer UI string.
import test from 'node:test';
import assert from 'node:assert/strict';
import { km } from '../i18nFillins.js';

test('no Khmer UI string says "accuse" (បញ្ចោទ)', () => {
  const bad = Object.entries(km).filter(([, v]) => String(v).includes('បញ្ចោទ')).map(([k]) => k);
  assert.deepEqual(bad, []);
});

test('挑戰 reads as "challenge / compete" (ប្រកួតប្រជែង)', () => {
  assert.equal(km['挑戰'], 'ប្រកួតប្រជែង');
  // The start button only says "Start": the window title already says challenge,
  // and the long form wrapped onto three lines mid-word on a phone.
  assert.equal(km['開始挑戰'], 'ចាប់ផ្តើម');
});
