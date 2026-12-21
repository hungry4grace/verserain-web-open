import test from 'node:test';
import assert from 'node:assert/strict';
import { rankOf, replayLabel, scoreMultiplier, verseModeName } from './resultScreen.js';

test('rankOf finds my name on the board, 1-based', () => {
  const list = [{ name: '恩典', score: 2980 }, { name: '大衛', score: 2674 }, { name: '小明', score: 2410 }];
  assert.equal(rankOf(list, '大衛'), 2);
  assert.equal(rankOf(list, ' 恩典 '), 1);
});

test('rankOf is 0 when there is no name, no board, or I am not on it', () => {
  assert.equal(rankOf([{ name: 'a' }], ''), 0);
  assert.equal(rankOf(null, 'a'), 0);
  assert.equal(rankOf([{ name: 'a' }, null], 'b'), 0);
});

test('scoreMultiplier rounds total ÷ (base + bonus) to one decimal', () => {
  assert.equal(scoreMultiplier(2674, 1381, 402), 1.5);
  assert.equal(scoreMultiplier(1960, 1400, 0), 1.4);
});

test('scoreMultiplier is 0 without a bonus or with bad numbers', () => {
  assert.equal(scoreMultiplier(1783, 1381, 402), 0);
  assert.equal(scoreMultiplier(100, 0, 0), 0);
  assert.equal(scoreMultiplier(0, 100, 0), 0);
});

test('verseModeName names each verse game mode', () => {
  const t = (zh) => zh;
  assert.equal(verseModeName('square_solo-dx2-f3', t), '九宮格');
  assert.equal(verseModeName('square', t), '九宮格');
  assert.equal(verseModeName('rain_solo', t), '經文雨');
  assert.equal(verseModeName('', t), '經文雨');
  assert.equal(verseModeName('mask_solo-m2', t), '遮字背誦');
  assert.equal(verseModeName('voice_solo', t), '語音模式');
  assert.equal(verseModeName('blind', t), '語音模式');
});

test('replayLabel names the next goal, first match wins', () => {
  const t = (zh) => zh;
  assert.equal(replayLabel(t, { failed: true, challenger: '小明', record: true }), '再試一次');
  assert.equal(replayLabel(t, { challenger: '小明', levelUpTo: '困難', record: true }), '再戰 小明');
  assert.equal(replayLabel(t, { levelUpTo: '困難', record: true, best: 4200 }), '再一局升困難');
  assert.equal(replayLabel(t, { record: true, best: 4200 }), '挑戰更高分');
  assert.equal(replayLabel(t, { best: 4200 }), '挑戰最高分 4200');
  assert.equal(replayLabel(t, {}), '再玩一次');
});
