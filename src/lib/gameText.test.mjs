import test from 'node:test';
import assert from 'node:assert/strict';
import { gameVerseText } from './gameText.js';

test('strips a 台語 psalm title ascription', () => {
  assert.equal(gameVerseText('〔大衛的詩，交與樂官〕耶和華啊，你已經鑒察我，認識我。'), '耶和華啊，你已經鑒察我，認識我。');
  assert.equal(gameVerseText('〔可拉後裔的詩，交互樂官。調是用女音。〕上帝是阮逃閃避的所在'), '上帝是阮逃閃避的所在');
});

test('strips 或作 variant notes mid-verse too', () => {
  assert.equal(gameVerseText('救我們脫離凶惡〔或作「脫離惡者」〕。'), '救我們脫離凶惡。');
});

test('strips every bracket block, including one in the middle', () => {
  assert.equal(gameVerseText('甲〔注一〕乙〔注二〕丙'), '甲乙丙');
});

test('leaves verses without brackets untouched, spaces included', () => {
  const t = '起初，上帝創造天地。';
  assert.equal(gameVerseText(t), t);
  // Phrase-break hint spaces must survive untouched.
  assert.equal(gameVerseText('我坐落去 我紿起來'), '我坐落去 我紿起來');
  assert.equal(gameVerseText(''), '');
  assert.equal(gameVerseText(null), '');
});
