import { test } from 'node:test';
import assert from 'node:assert/strict';
import { completesPassage, looksCutShort, recordingReadsPassage } from './passageComplete.js';

const V1 = '我的佳偶，你甚美麗！你甚美麗！你的眼在帕子內好像鴿子眼。你的頭髮如同山羊群臥在基列山旁。';
const V2 = '你的牙齒如新剪毛的一群母羊，洗淨上來，個個都有雙生，沒有一隻喪掉子的。';
const V3 = '你的唇好像一條朱紅線；你的嘴也秀美。你的兩太陽在帕子內，如同一塊石榴。';
const V4 = '你的頸項好像大衛建造收藏軍器的高臺，其上懸掛一千盾牌，都是勇士的籐牌。';

test('looksCutShort: ten verses or more, or very little text per verse', () => {
  assert.equal(looksCutShort(V1.repeat(6), '22|1:1-17'), true); // the old 9-verse cap
  assert.equal(looksCutShort(V1 + V2, '22|4:1-8'), true); // 2 of 8 verses stored
  assert.equal(looksCutShort(V1 + V2 + V3 + V4, '22|4:1-4'), false);
  assert.equal(looksCutShort(V1, '22|4:1'), false); // one verse
  assert.equal(looksCutShort(V1, '22|4'), false); // a whole chapter: no range to compare
  assert.equal(looksCutShort('For God so loved the world, that he gave his only begotten Son. For God sent not his Son into the world to condemn the world.', '43|3:16-17'), false);
  assert.equal(looksCutShort('For God so loved the world.', '43|3:16-19'), true);
});

test('completesPassage: the passage is the stored text and more', () => {
  const passage = V1 + V2 + V3 + V4;
  assert.equal(completesPassage(V1 + V2, passage), true); // stops early
  assert.equal(completesPassage(V1 + V2 + V4, passage), true); // a verse missing in the middle
  assert.equal(completesPassage(V1 + ' ' + V2, V1 + V2 + ' ' + V3), true); // spacing and punctuation don't matter
  assert.equal(completesPassage('〔新郎〕' + V1 + '〔新娘〕' + V2, passage), true); // labels older sets stored
  assert.equal(completesPassage(passage, passage), false); // nothing to add
  assert.equal(completesPassage(passage, passage + '。'), false);
  assert.equal(completesPassage(V2 + V3, passage), false); // starts elsewhere
  assert.equal(completesPassage('我的佳偶啊，你真美麗！你真美麗！你的眼在面紗後面好像鴿子的眼睛。', passage), false); // another translation
  assert.equal(completesPassage('', passage), false);
  assert.equal(completesPassage(V1, ''), false);
});

test('recordingReadsPassage: the pace tells which text was recorded', () => {
  const stored = '我'.repeat(290);
  const passage = '我'.repeat(427);
  const reading = (voiced, pauseEach = 0.45, pauses = 60) => {
    const ps = [];
    let t = 2;
    for (let i = 0; i < pauses; i += 1) { t += voiced / (pauses + 1); ps.push([t, t + pauseEach]); t += pauseEach; }
    return { v: 1, dur: t + voiced / (pauses + 1) + 1, speech: [2, t + voiced / (pauses + 1)], pauses: ps };
  };
  // 105 s of voice: 0.25 s a character for the whole passage, 0.36 for the stored part.
  assert.equal(recordingReadsPassage({ stored, passage, analysis: reading(105) }), true);
  // 66 s: the stored text at an ordinary pace; the passage would have to be raced through.
  assert.equal(recordingReadsPassage({ stored, passage, analysis: reading(66) }), false);
  // Only a duration known (no measurement yet).
  assert.equal(recordingReadsPassage({ stored, passage, voiceDur: 140 }), true);
  assert.equal(recordingReadsPassage({ stored, passage, voiceDur: 80 }), false);
  // Nothing to go by: the passage stands.
  assert.equal(recordingReadsPassage({ stored, passage }), true);
  // A script whose syllables can't be counted: no opinion, the passage stands.
  assert.equal(recordingReadsPassage({ stored: 'שיר השירים אשר לשלמה', passage: 'שיר השירים אשר לשלמה ישקני מנשיקות פיהו', analysis: reading(4, 0.2, 2) }), true);
});
