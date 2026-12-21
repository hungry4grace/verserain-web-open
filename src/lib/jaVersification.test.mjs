import test from 'node:test';
import assert from 'node:assert/strict';
import { toShinkyodoVerse, toShinkyodoKey, stripPsalmTitle } from './jaVersification.js';

test('Psalm titles push 新共同訳 verse numbers up', () => {
  assert.deepEqual(toShinkyodoVerse(19, 46, 1), [46, 2]);
  assert.deepEqual(toShinkyodoVerse(19, 51, 10), [51, 12]);
  assert.deepEqual(toShinkyodoVerse(19, 23, 1), [23, 1]);
  assert.deepEqual(toShinkyodoVerse(19, 13, 6), [13, 6]);
});

test('OT chapter breaks that follow the Hebrew', () => {
  assert.deepEqual(toShinkyodoVerse(29, 2, 28), [3, 1]);
  assert.deepEqual(toShinkyodoVerse(39, 4, 5), [3, 23]);
  assert.deepEqual(toShinkyodoVerse(33, 5, 7), [5, 6]);
  assert.deepEqual(toShinkyodoVerse(43, 3, 16), [3, 16]);
});

test('keys: ranges map, ranges across a chapter break stay as they are', () => {
  assert.equal(toShinkyodoKey('19|46:1-3'), '19|46:2-4');
  assert.equal(toShinkyodoKey('19|34:18'), '19|34:19');
  assert.equal(toShinkyodoKey('19|13:5-6'), '19|13:6');
  assert.equal(toShinkyodoKey('29|2:32-3:1'), '29|2:32-3:1');
  assert.equal(toShinkyodoKey('19|23'), '19|23');
});

test('stripPsalmTitle drops the bracketed heading only', () => {
  assert.equal(stripPsalmTitle('［賛歌。ダビデの詩。］主は羊飼い、わたしには何も欠けることがない。'), '主は羊飼い、わたしには何も欠けることがない。');
  assert.equal(stripPsalmTitle('主はわたしの岩'), '主はわたしの岩');
  // 新改訳 uses round brackets.
  assert.equal(stripPsalmTitle('（ダビデの賛歌）主は私の羊飼い。'), '主は私の羊飼い。');
});

import { toHebrewBibleKey } from './jaVersification.js';

test('Hebrew Bible keys: WLC numbers the OT the Masoretic way', () => {
  // Checked against bolls WLC: Ps 46:2 is "God is our refuge", Gen 32:1 is
  // Laban rising early (English 31:55), Ex 8:1 is "say to Aaron" (English 8:5).
  assert.equal(toHebrewBibleKey('19|46:1'), '19|46:2');
  assert.equal(toHebrewBibleKey('1|31:55'), '1|32:1');
  assert.equal(toHebrewBibleKey('2|8:5'), '2|8:1');
  assert.equal(toHebrewBibleKey('39|4:2'), '39|3:20');
  assert.equal(toHebrewBibleKey('19|23:1-3'), '19|23:1-3');
  // bolls' WLC keeps the English seam at 1 Samuel 23/24.
  assert.equal(toHebrewBibleKey('9|23:29'), '9|23:29');
  assert.equal(toHebrewBibleKey('9|24:1'), '9|24:1');
});

test('Hebrew Bible keys: Delitzsch NT only differs at 2 Corinthians 13', () => {
  assert.equal(toHebrewBibleKey('43|3:16'), '43|3:16');
  assert.equal(toHebrewBibleKey('47|13:14'), '47|13:13');
});
