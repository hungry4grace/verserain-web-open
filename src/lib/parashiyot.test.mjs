import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PARASHIYOT, formatParashaRange, PARASHA_ZH_TITLE, PARASHA_TITLE_I18N, parashaTitle } from '../data/parashiyot.js';

// UI languages besides Traditional Chinese that must each have a title.
const TITLE_LANGS = ['en', 'cuvs', 'fa', 'ar', 'he', 'ja', 'ko', 'es', 'tr', 'de', 'my', 'vi', 'id', 'ms', 'pt', 'fr', 'ru', 'hi', 'km'];

// Expected portion counts per book of the Torah (annual cycle, 54 total).
const BOOK_COUNTS = { 1: 12, 2: 11, 3: 10, 4: 10, 5: 11 };

test('there are exactly 54 portions, order 1..54, unique keys', () => {
  assert.equal(PARASHIYOT.length, 54);
  PARASHIYOT.forEach((p, i) => assert.equal(p.order, i + 1, `order at index ${i}`));
  const keys = new Set(PARASHIYOT.map(p => p.key));
  assert.equal(keys.size, 54, 'keys must be unique');
});

test('portion counts per book match the annual cycle', () => {
  const counts = {};
  for (const p of PARASHIYOT) counts[p.book] = (counts[p.book] || 0) + 1;
  assert.deepEqual(counts, BOOK_COUNTS);
});

test('every portion has the required fields', () => {
  for (const p of PARASHIYOT) {
    assert.ok(p.key && /^[a-z-]+$/.test(p.key), `${p.key}: valid key`);
    assert.ok(p.he && /[֐-׿]/.test(p.he), `${p.key}: Hebrew name present`);
    assert.ok(p.translit, `${p.key}: transliteration present`);
    assert.ok(p.book >= 1 && p.book <= 5, `${p.key}: book 1..5`);
    const { startCh, startV, endCh, endV } = p.range;
    assert.ok([startCh, startV, endCh, endV].every(Number.isInteger), `${p.key}: integer range`);
    assert.ok(startCh < endCh || (startCh === endCh && startV <= endV), `${p.key}: range not inverted`);
    assert.ok(Array.isArray(p.keyVerses) && p.keyVerses.length >= 3, `${p.key}: >=3 key verses`);
  }
});

test('the cycle begins at Genesis 1:1 and ends at Deuteronomy 34:12', () => {
  const first = PARASHIYOT[0];
  assert.deepEqual([first.book, first.range.startCh, first.range.startV], [1, 1, 1]);
  const last = PARASHIYOT[53];
  assert.deepEqual([last.book, last.range.endCh, last.range.endV], [5, 34, 12]);
});

test('portions tile the Torah contiguously (no gaps or overlaps)', () => {
  // Each portion must start exactly where the previous one ended + 1 verse.
  // This needs no per-chapter verse counts: it only checks the sequence is
  // adjacent — same chapter (+1 verse), next chapter (verse 1), or next book
  // (chapter 1, verse 1). Catches any transcription gap/overlap in the chain.
  for (let i = 1; i < PARASHIYOT.length; i++) {
    const prev = PARASHIYOT[i - 1];
    const next = PARASHIYOT[i];
    const sameChapter = next.book === prev.book && next.range.startCh === prev.range.endCh
      && next.range.startV === prev.range.endV + 1;
    const nextChapter = next.book === prev.book && next.range.startCh === prev.range.endCh + 1
      && next.range.startV === 1;
    const nextBook = next.book === prev.book + 1 && next.range.startCh === 1 && next.range.startV === 1;
    assert.ok(sameChapter || nextChapter || nextBook,
      `${prev.key} (ends ${prev.range.endCh}:${prev.range.endV}) → ${next.key} (starts ${next.range.startCh}:${next.range.startV}) not contiguous`);
  }
});

test('every key verse lies within its portion range', () => {
  for (const p of PARASHIYOT) {
    const { startCh, startV, endCh, endV } = p.range;
    for (const kv of p.keyVerses) {
      const afterStart = kv.c > startCh || (kv.c === startCh && kv.v >= startV);
      const beforeEnd = kv.c < endCh || (kv.c === endCh && kv.v <= endV);
      assert.ok(afterStart && beforeEnd, `${p.key}: key verse ${kv.c}:${kv.v} outside range`);
    }
  }
});

test('every portion has a non-empty Chinese name', () => {
  for (const p of PARASHIYOT) {
    assert.ok(PARASHA_ZH_TITLE[p.key] && PARASHA_ZH_TITLE[p.key].trim(), `${p.key}: zh title`);
  }
  // No stray keys that don't map to a portion.
  const keys = new Set(PARASHIYOT.map(p => p.key));
  for (const k of Object.keys(PARASHA_ZH_TITLE)) assert.ok(keys.has(k), `${k}: unknown portion key`);
});

test('every portion has a title in all 18 non-Chinese UI languages', () => {
  const keys = new Set(PARASHIYOT.map(p => p.key));
  for (const p of PARASHIYOT) {
    const row = PARASHA_TITLE_I18N[p.key];
    assert.ok(row, `${p.key}: has an i18n title row`);
    for (const lang of TITLE_LANGS) {
      assert.ok(row[lang] && String(row[lang]).trim(), `${p.key}: ${lang} title`);
    }
  }
  // No stray keys that don't map to a portion.
  for (const k of Object.keys(PARASHA_TITLE_I18N)) assert.ok(keys.has(k), `${k}: unknown portion key`);
});

test('parashaTitle falls back from language → English → Chinese', () => {
  assert.equal(parashaTitle('bereshit', 'zh'), '起初');
  assert.equal(parashaTitle('bereshit', 'cuv'), '起初');
  assert.equal(parashaTitle('bereshit', 'en'), 'In the Beginning');
  assert.equal(parashaTitle('bereshit', 'ko'), PARASHA_TITLE_I18N.bereshit.ko);
  // Unknown language → English fallback.
  assert.equal(parashaTitle('bereshit', 'xx'), 'In the Beginning');
  // Unknown portion → empty string, never throws.
  assert.equal(parashaTitle('nope', 'en'), '');
});

test('formatParashaRange renders readable labels', () => {
  assert.equal(formatParashaRange(PARASHIYOT[0]), '創 1:1–6:8');
  const vayelech = PARASHIYOT.find(p => p.key === 'vayelech');
  assert.equal(formatParashaRange(vayelech), '申 31:1–30');
});
