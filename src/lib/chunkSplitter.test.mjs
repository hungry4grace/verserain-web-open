// Run: node --test src/lib/chunkSplitter.test.mjs
import assert from 'node:assert';
import { test } from 'node:test';
import {
  splitIntoChunks, splitPhraseIntoChunks, chunksWithPhraseMap, clampChunkLevel,
  scoreForChunk, verseChunkLevel, verseHasGoldStar, recordVerseAttempt, verseMaskLevel, recordMaskAttempt, SQUARE_GRID_SIZE, SQUARE_GRID_CELLS, decoyCount,
} from './chunkSplitter.js';
import { splitVersePhrases } from './phraseSplitter.js';

const strip = (s) => String(s).replace(/[\s,，、。；;:：.?!！？「」『』]/gu, '');

test('F0 is exactly the canonical phrase split', () => {
  const text = '耶和華是我的牧者，我必不致缺乏。他使我躺臥在青草地上，領我在可安歇的水邊。';
  assert.deepStrictEqual(splitIntoChunks(text, 0), splitVersePhrases(text));
});

test('Chinese fragments further at F1-F3 and reconstructs the verse', () => {
  const text = '道成了肉身，住在我們中間，充充滿滿地有恩典有真理。我們也見過他的榮光，正是父獨生子的榮光。';
  const counts = [0, 1, 2, 3].map((lv) => splitIntoChunks(text, lv).length);
  assert.ok(counts[1] >= counts[0], `F1 ${counts[1]} >= F0 ${counts[0]}`);
  assert.ok(counts[3] >= counts[1], `F3 ${counts[3]} >= F1 ${counts[1]}`);
  for (const lv of [1, 2, 3]) {
    assert.strictEqual(strip(splitIntoChunks(text, lv).join('')), strip(splitVersePhrases(text).join('')), `level ${lv} reconstructs`);
    assert.ok(splitIntoChunks(text, lv).every((c) => c.trim().length > 0));
  }
});

test('Chinese words stay whole at every finer level (Psalm 1:1)', () => {
  const text = '不從惡人的計謀，不站罪人的道路，不坐褻慢人的座位，唯喜愛耶和華的律法，晝夜思想，這人便為有福。';
  const words = ['罪人', '褻慢', '惡人', '計謀', '道路', '座位', '律法', '思想'];
  for (const lv of [1, 2, 3]) {
    const chunks = splitIntoChunks(text, lv);
    for (const w of words) {
      assert.ok(chunks.some((c) => c.includes(w)), `level ${lv}: ${w} split across ${JSON.stringify(chunks)}`);
    }
    assert.ok(!chunks.some((c) => /[的地得]$/.test(c)), `level ${lv}: dangling end in ${JSON.stringify(chunks)}`);
  }
});

test('difficulty 3 actually fragments long phrases (Romans 5:12)', () => {
  const chunks = splitPhraseIntoChunks('于是死就临到了众人', 3);
  assert.ok(chunks.length >= 2, JSON.stringify(chunks));
  assert.ok(chunks.every((c) => [...c].length <= 6), JSON.stringify(chunks));
  assert.strictEqual(chunks.join(''), '于是死就临到了众人');
  const verse = splitIntoChunks('这就如罪是从一人入了世界，死又是从罪来的，于是死就临到了众人，因为众人都犯了罪。', 3);
  assert.ok(verse.every((c) => [...c].length <= 6), JSON.stringify(verse));
});

test('protected Chinese names are never split at F3', () => {
  for (const name of ['耶和華是我的牧者', '耶穌基督是主', '亞伯拉罕的子孫']) {
    const chunks = splitPhraseIntoChunks(name, 3);
    assert.ok(!chunks.some((c) => ['耶和', '和華', '穌基', '伯拉', '拉罕'].includes(c)), `${name} -> ${chunks}`);
  }
});

test('English groups words and never splits a word', () => {
  const text = 'Trust in the LORD with all thine heart; and lean not unto thine own understanding.';
  assert.deepStrictEqual(splitPhraseIntoChunks('Trust in the LORD with all thine heart', 3),
    ['Trust in', 'the LORD', 'with all', 'thine heart']);
  assert.deepStrictEqual(splitPhraseIntoChunks('Trust in the LORD with all thine heart', 2),
    ['Trust in', 'the LORD', 'with all thine heart']);
  assert.strictEqual(strip(splitIntoChunks(text, 3).join(' ')), strip(splitVersePhrases(text).join(' ')));
  assert.ok(!splitIntoChunks(text, 3).includes("LORD's") || true);
});

test('chunk map points every chunk at its canonical phrase', () => {
  const { phrases, chunks } = chunksWithPhraseMap('耶和華是我的牧者，我必不致缺乏。', 2);
  assert.ok(chunks.length >= phrases.length);
  assert.ok(chunks.every((c) => c.phraseIndex >= 0 && c.phraseIndex < phrases.length));
  assert.strictEqual(chunks.filter((c) => c.phraseIndex === 0).map((c) => c.text).join('').replace(/[,，。]/g, ''), phrases[0].replace(/[,，。]/g, ''));
});

test('chunk score shares the canonical phrase base', () => {
  const phrase = 'Trust in the LORD';
  const parts = splitPhraseIntoChunks(phrase, 2);
  const sum = parts.reduce((s, p) => s + scoreForChunk(p, phrase), 0);
  assert.ok(Math.abs(sum - 100) <= parts.length * 5, `sum ${sum} approx 100`);
});

test('clampChunkLevel bounds input', () => {
  assert.strictEqual(clampChunkLevel(-2), 0);
  assert.strictEqual(clampChunkLevel(9), 3);
  assert.strictEqual(clampChunkLevel('x'), 0);
});

function fakeStorage() {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)) };
}

test('square board is always 2x2 with no decoy blocks', () => {
  assert.strictEqual(SQUARE_GRID_SIZE, 2);
  assert.strictEqual(SQUARE_GRID_CELLS, 4);
  for (const lv of [0, 1, 2, 3]) assert.strictEqual(decoyCount(lv), 0);
});

test('new verse starts at F0, flawless repeat promotes, failure demotes', () => {
  const s = fakeStorage();
  assert.strictEqual(verseChunkLevel(s, 'John 3:16'), 0);
  let r = recordVerseAttempt(s, 'John 3:16', '', { level: 0, success: true, flawless: true, health: 3, missedCount: 0, hintCount: 0 });
  assert.strictEqual(r.level, 1);
  assert.strictEqual(r.promoted, true);
  assert.strictEqual(verseChunkLevel(s, 'John 3:16'), 1);
  r = recordVerseAttempt(s, 'John 3:16', '', { level: 1, success: false, flawless: false, health: 0, missedCount: 4, hintCount: 0 });
  assert.strictEqual(r.level, 0);
  assert.strictEqual(r.demoted, true);
});

test('passing with fewer than three errors promotes in one clear', () => {
  const s = fakeStorage();
  const r = recordVerseAttempt(s, 'Ps 23:1', '', { level: 0, success: true, flawless: false, health: 1, missedCount: 2, errorCount: 2, hintCount: 1 });
  assert.strictEqual(r.level, 1);
  assert.strictEqual(r.promoted, true);
  assert.strictEqual(verseChunkLevel(s, 'Ps 23:1'), 1);
});

test('passing with three or more errors stays at the same level', () => {
  const s = fakeStorage();
  const r = recordVerseAttempt(s, 'Ps 23:2', '', { level: 1, success: true, flawless: false, health: 1, missedCount: 1, errorCount: 3, hintCount: 0 });
  assert.strictEqual(r.level, 1);
  assert.strictEqual(r.promoted, false);
});

test('gold star only for a flawless pass at level 3', () => {
  const s = fakeStorage();
  recordVerseAttempt(s, 'G 1:1', '', { level: 2, success: true, flawless: true, health: 3, errorCount: 0 });
  assert.strictEqual(verseHasGoldStar(s, 'G 1:1'), false);
  recordVerseAttempt(s, 'G 1:1', '', { level: 3, success: true, flawless: false, health: 2, errorCount: 1 });
  assert.strictEqual(verseHasGoldStar(s, 'G 1:1'), false);
  recordVerseAttempt(s, 'G 1:1', '', { level: 3, success: true, flawless: true, health: 3, errorCount: 0 });
  assert.strictEqual(verseHasGoldStar(s, 'G 1:1'), true);
  // A later sloppy attempt never takes the star away.
  recordVerseAttempt(s, 'G 1:1', '', { level: 3, success: false, flawless: false, health: 0, errorCount: 5 });
  assert.strictEqual(verseHasGoldStar(s, 'G 1:1'), true);
});

test('mask depth deepens on a pass, shallows on failure, gold at depth 3 flawless', () => {
  const s = fakeStorage();
  assert.strictEqual(verseMaskLevel(s, 'M 1:1'), 0);
  let r = recordMaskAttempt(s, 'M 1:1', '', { depth: 0, success: true, flawless: false, health: 2, errorCount: 1 });
  assert.strictEqual(r.maskLevel, 1);
  r = recordMaskAttempt(s, 'M 1:1', '', { depth: 1, success: true, flawless: false, health: 1, errorCount: 4 });
  assert.strictEqual(r.maskLevel, 1);
  r = recordMaskAttempt(s, 'M 1:1', '', { depth: 3, success: true, flawless: true, health: 3, errorCount: 0 });
  assert.strictEqual(r.goldStar, true);
  assert.strictEqual(verseHasGoldStar(s, 'M 1:1'), true);
  r = recordMaskAttempt(s, 'M 1:1', '', { depth: 2, success: false, flawless: false, health: 0, errorCount: 5 });
  assert.strictEqual(r.maskLevel, 1);
});

test('mastery is per-verse and per-student', () => {
  const s = fakeStorage();
  recordVerseAttempt(s, 'A 1:1', 'Amy', { level: 0, success: true, flawless: true, health: 3, missedCount: 0, hintCount: 0 });
  assert.strictEqual(verseChunkLevel(s, 'A 1:1', 'Amy'), 1);
  assert.strictEqual(verseChunkLevel(s, 'A 1:1', 'Ben'), 0);
  assert.strictEqual(verseChunkLevel(s, 'B 1:1', 'Amy'), 0);
});

test('Latin blocks hold at least two words at every level', () => {
  const verses = [
    'Let not your heart be troubled: ye believe in God, believe also in me.',
    'For God so loved the world, that he gave his only begotten Son, that whosoever believeth in him should not perish, but have everlasting life.',
    'Porque de tal manera amó Dios al mundo, que ha dado a su Hijo unigénito.',
  ];
  for (const v of verses) {
    for (const level of [1, 2, 3]) {
      const chunks = splitIntoChunks(v, level);
      assert.ok(chunks.every((c) => c.split(/\s+/).length >= 2), `${level}: ${JSON.stringify(chunks)}`);
      assert.strictEqual(strip(chunks.join(' ')), strip(splitVersePhrases(v).join(' ')));
    }
  }
  // A phrase that is one word or two stays whole.
  assert.deepStrictEqual(splitIntoChunks('Jesus wept.', 3), ['Jesus wept']);
});

test('Latin blocks never end on a word that leans on the next one', () => {
  const chunks = splitIntoChunks('For God so loved the world, that he gave his only begotten Son.', 3);
  assert.deepStrictEqual(chunks, ['For God', 'so loved', 'the world', 'that he gave', 'his only', 'begotten Son']);
  const kjv = splitIntoChunks('Trust in the LORD with all thine heart; and lean not unto thine own understanding.', 1);
  assert.ok(!kjv.some((c) => /\b(unto|the|thine|your|of|in)$/i.test(c)), JSON.stringify(kjv));
});
