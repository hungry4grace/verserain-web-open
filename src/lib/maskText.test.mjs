// Run: node --test src/lib/maskText.test.mjs
import assert from 'node:assert';
import { test } from 'node:test';
import { maskChunk, clampMaskDepth, maskDepthMultiplier } from './maskText.js';

test('depth 0 keeps the first two and last two characters', () => {
  assert.strictEqual(maskChunk('耶和華的律法', 0), '耶和●●律法');
  assert.strictEqual(maskChunk('住在至高者隱密處的', 0), '住在●●●●●處的');
});

test('depth 1 keeps only the first two characters', () => {
  assert.strictEqual(maskChunk('耶和華的律法', 1), '耶和●●●●');
  assert.strictEqual(maskChunk('住在至高者隱密處的', 1), '住在●●●●●●●');
});

test('depth 2 shows only the first and last characters', () => {
  assert.strictEqual(maskChunk('耶和華的律法', 2), '耶●●●●法');
  assert.strictEqual(maskChunk('住在至高者隱密處的', 2), '住●●●●●●●的');
  // Short chunks never come out fully revealed.
  assert.strictEqual(maskChunk('罪人', 2), '罪●');
  assert.ok(!maskChunk('我是葡萄樹', 2).includes('萄'), maskChunk('我是葡萄樹', 2));
});

test('depth 3 keeps one anchor character, no length', () => {
  assert.strictEqual(maskChunk('耶和華的律法', 3), '耶●●');
  assert.strictEqual(maskChunk('罪人', 3), '罪●●');
  assert.strictEqual(maskChunk('我是葡萄樹你是枝子', 3), '我●●');
  assert.strictEqual(maskChunk('Trust in the LORD with all thine heart', 3), 'T ●●');
  for (const text of ['耶和華的律法', '不站罪人的道路', '我是葡萄樹']) {
    assert.ok(/[\p{L}\p{N}]/u.test(maskChunk(text, 3)), `depth 3 shows a character: ${text}`);
  }
});

test('Latin masking keeps words uncut', () => {
  assert.strictEqual(maskChunk('Trust in the LORD', 0), 'Tr●●● ●● ●●● ●●RD');
  assert.strictEqual(maskChunk('Trust in the LORD', 1), 'Tr●●● ●● ●●● ●●●●');
  assert.strictEqual(maskChunk('Trust in the LORD', 2), 'T●●●● ●● ●●● ●●●D');
});

test('Hebrew masks from the first logical characters', () => {
  const m = maskChunk('שמע ישראל', 1);
  assert.ok(m.startsWith('שמ'), m);
  assert.ok(!m.includes('ראל'), m);
});

test('masking never returns the original at depth >= 1 and clamps input', () => {
  for (const d of [1, 2, 3, 99]) assert.notStrictEqual(maskChunk('我是葡萄樹', d), '我是葡萄樹');
  assert.strictEqual(clampMaskDepth(-1), 0);
  assert.strictEqual(clampMaskDepth(9), 3);
  assert.strictEqual(maskDepthMultiplier(3), 1.6);
  assert.strictEqual(maskChunk('', 2), '');
});
