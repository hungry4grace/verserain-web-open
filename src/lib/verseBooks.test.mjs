// Run: node --test src/lib/verseBooks.test.mjs
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BIBLE_BOOKS } from '../bibleDictionary.js';
import { VERSE_BOOKS, bookByKey, chapterNarrationCard, chapterNarrationSource, bookForLegacySetId, bookName, bookSetId, bookVersionFor, isBookSetId, isFoldedIntoBook, parseBookSetId } from '../data/verseBooks.js';
import { getSetBackgroundUrl } from '../setBackgrounds.js';
import { setThumbUrl } from './setThumb.js';

const psalms = bookByKey('psalms');

test('chapter set ids: 和合本 plain, ESV with -esv (the bilingual twin)', () => {
  assert.equal(bookSetId(psalms, 23), 'psalm-023');
  assert.equal(bookSetId(psalms, 23, 'esv'), 'psalm-023-esv');
  assert.equal(bookSetId(psalms, 150, 'esv'), 'psalm-150-esv');
  assert.deepEqual(parseBookSetId('psalm-119-esv'), { book: psalms, chapter: 119, version: 'esv' });
  for (const bad of ['psalm-000', 'psalm-151', 'psalm-23', 'psalm-023-ja', 'psalms-1-41', 'custom-1', '', null]) assert.equal(isBookSetId(bad), false, String(bad));
});

test('the five books of the Psalter cover 1–150 exactly once', () => {
  const seen = psalms.sections.flatMap(s => Array.from({ length: s.to - s.from + 1 }, (_, i) => s.from + i));
  assert.deepEqual(seen, Array.from({ length: 150 }, (_, i) => i + 1));
});

test('English Bibles read the ESV sets; every other version 和合本', () => {
  for (const v of ['esv', 'kjv', 'niv']) assert.equal(bookVersionFor(v), 'esv');
  for (const v of ['cuv', 'cuvs', 'ja', 'he', 'yue', '']) assert.equal(bookVersionFor(v), 'cuv');
});

test('chapter sets and the older Psalm range sets leave the 經文組 list', () => {
  for (const id of ['psalm-001', 'psalm-150-esv', 'psalms-1-41', 'psalms-book-v-esv', 'psalms-90-106-niv']) assert.equal(isFoldedIntoBook(id), true, id);
  for (const id of ['psalm18-zh', 'custom-1792677313010', 'parasha-noach-full']) assert.equal(isFoldedIntoBook(id), false, id);
  assert.equal(bookForLegacySetId('psalms-42-72'), psalms);
  assert.equal(bookForLegacySetId('psalm-042'), null);
});

test("each book's cover is a real picture and draws a thumbnail", () => {
  for (const b of VERSE_BOOKS) {
    assert.ok(getSetBackgroundUrl(b.cover), b.cover);
    assert.match(setThumbUrl({ id: bookSetId(b, 1), background: b.cover }), /^\/set-backgrounds\/books\/.+-thumb\.webp$/);
  }
});

test('book names follow the reader', () => {
  assert.equal(bookName(psalms, BIBLE_BOOKS, 'zh'), '詩篇');
  assert.equal(bookName(psalms, BIBLE_BOOKS, 'cuvs'), '诗篇');
  assert.equal(bookName(psalms, BIBLE_BOOKS, 'en'), 'Psalms');
  assert.equal(bookName(psalms, BIBLE_BOOKS, 'ja'), '詩編');
  assert.equal(bookName(psalms, BIBLE_BOOKS, 'id'), 'Mazmur');
});

test('整篇朗讀 points each psalm at the range set its recording lives on', () => {
  assert.deepEqual(chapterNarrationSource('psalm-023-esv'), { setId: 'psalms-book-i-esv', reference: 'Psalm 23' });
  assert.deepEqual(chapterNarrationSource('psalm-041'), { setId: 'psalms-1-41', reference: '詩篇 41' });
  assert.deepEqual(chapterNarrationSource('psalm-042'), { setId: 'psalms-42-72', reference: '詩篇 42' });
  assert.deepEqual(chapterNarrationSource('psalm-150-esv'), { setId: 'psalms-book-v-esv', reference: 'Psalm 150' });
  for (const id of ['psalms-1-41', 'custom-1', null]) assert.equal(chapterNarrationSource(id), null);
  for (let n = 1; n <= 150; n++) assert.ok(chapterNarrationSource(bookSetId(psalms, n, 'esv')), String(n));
});

test('整篇朗讀 card: one whole-chapter card, audio from the range set, home on the chapter', () => {
  const chapter = { id: 'psalm-023-esv', title: 'Psalm 23', language: 'esv', background: 'custom:a_x', verses: [{ reference: 'Psalms 23:1', text: 'The LORD is my shepherd;' }, { reference: 'Psalms 23:2', text: 'He makes me lie down.' }] };
  const source = chapterNarrationSource(chapter.id);
  const card = chapterNarrationCard(chapter, source);
  assert.equal(card.verses.length, 1);
  assert.equal(card.verses[0].reference, 'Psalm 23');
  assert.equal(card.verses[0].text, 'The LORD is my shepherd; He makes me lie down.');
  assert.equal(card.voiceSetId, 'psalms-book-i-esv');
  assert.equal(card.homeSetId, 'psalm-023-esv');
  assert.equal(card.background, 'custom:a_x');
  assert.equal(card.forceOwnerLayer, true);
  assert.equal(chapterNarrationCard(chapter, source, { text: 'as recorded' }).verses[0].text, 'as recorded');
  assert.equal(chapterNarrationCard({ ...chapter, language: 'cuv', verses: [{ text: '甲。' }, { text: '乙。' }] }, source).verses[0].text, '甲。乙。');
});

test('箴言 and 雅歌: chapter sets, names and where Melody’s readings live', () => {
  const proverbs = bookByKey('proverbs');
  const song = bookByKey('song');
  assert.equal(bookSetId(proverbs, 31, 'esv'), 'proverbs-031-esv');
  assert.equal(bookSetId(song, 8), 'song-008');
  assert.deepEqual(parseBookSetId('song-002-esv'), { book: song, chapter: 2, version: 'esv' });
  for (const bad of ['proverbs-032', 'song-009', 'song-000']) assert.equal(isBookSetId(bad), false, bad);
  assert.equal(isFoldedIntoBook('proverbs-010'), true);
  assert.deepEqual(chapterNarrationSource('proverbs-031-esv'), { setId: 'proverbs-031-esv', reference: 'Proverbs 31' });
  assert.deepEqual(chapterNarrationSource('song-004-esv'), { setId: 'custom-1787731717733', reference: 'SS 4' });
  // No 和合本 readings yet: no 整篇朗讀 for those.
  assert.equal(chapterNarrationSource('proverbs-031'), null);
  assert.equal(chapterNarrationSource('song-004'), null);
  assert.equal(bookName(proverbs, BIBLE_BOOKS, 'zh'), '箴言');
  assert.equal(bookName(song, BIBLE_BOOKS, 'zh'), '雅歌');
  assert.equal(bookName(song, BIBLE_BOOKS, 'ja'), '雅歌');
});

test('創世記: 50 chapter sets, first on the shelf in Bible order, no 整篇朗讀 yet', () => {
  const genesis = bookByKey('genesis');
  assert.equal(VERSE_BOOKS[0], genesis);
  assert.deepEqual(VERSE_BOOKS.map(b => b.key), ['genesis', 'exodus', 'leviticus', 'numbers', 'deuteronomy', 'psalms', 'proverbs', 'song']);
  assert.equal(bookSetId(genesis, 1, 'esv'), 'genesis-001-esv');
  assert.equal(bookSetId(genesis, 50), 'genesis-050');
  assert.deepEqual(parseBookSetId('genesis-022-esv'), { book: genesis, chapter: 22, version: 'esv' });
  for (const bad of ['genesis-000', 'genesis-051', 'genesis-1', 'genesis-022-kjv']) assert.equal(isBookSetId(bad), false, bad);
  assert.equal(isFoldedIntoBook('genesis-001'), true);
  // The parasha sets stay in the 經文組 list: they are the Torah, not this book's chapters.
  for (const id of ['parasha-bereshit-full', 'parasha-noach-key']) assert.equal(isFoldedIntoBook(id), false, id);
  // Section-recorded Torah narrations are reached per verse (SECTION_NARRATIONS), not as a whole chapter.
  assert.equal(chapterNarrationSource('genesis-001-esv'), null);
  assert.equal(chapterNarrationSource('genesis-001'), null);
  assert.equal(bookName(genesis, BIBLE_BOOKS, 'zh'), '創世記');
  assert.equal(bookName(genesis, BIBLE_BOOKS, 'cuvs'), '创世记');
  assert.equal(bookName(genesis, BIBLE_BOOKS, 'en'), 'Genesis');
  assert.equal(bookName(genesis, BIBLE_BOOKS, 'ja'), '創世記');
  assert.equal(bookName(genesis, BIBLE_BOOKS, 'ko'), '창세기');
});

test('出埃及記: 40 chapter sets, second on the shelf in Bible order, no 整篇朗讀', () => {
  const exodus = bookByKey('exodus');
  assert.equal(VERSE_BOOKS[1], exodus);
  assert.equal(bookSetId(exodus, 1, 'esv'), 'exodus-001-esv');
  assert.equal(bookSetId(exodus, 40), 'exodus-040');
  assert.deepEqual(parseBookSetId('exodus-014-esv'), { book: exodus, chapter: 14, version: 'esv' });
  for (const bad of ['exodus-000', 'exodus-041', 'exodus-14', 'exodus-020-kjv']) assert.equal(isBookSetId(bad), false, bad);
  assert.equal(isFoldedIntoBook('exodus-020'), true);
  // Melody's Torah readings cover Exodus verse by verse (SECTION_NARRATIONS), not as a whole chapter.
  assert.equal(chapterNarrationSource('exodus-020-esv'), null);
  assert.equal(bookName(exodus, BIBLE_BOOKS, 'zh'), '出埃及記');
  assert.equal(bookName(exodus, BIBLE_BOOKS, 'cuvs'), '出埃及记');
  assert.equal(bookName(exodus, BIBLE_BOOKS, 'en'), 'Exodus');
  assert.equal(bookName(exodus, BIBLE_BOOKS, 'ja'), '出エジプト記');
  assert.equal(bookName(exodus, BIBLE_BOOKS, 'ko'), '출애굽기');
});

test('利未記: 27 chapter sets, third on the shelf in Bible order, no 整篇朗讀', () => {
  const lev = bookByKey('leviticus');
  assert.equal(VERSE_BOOKS[2], lev);
  assert.equal(bookSetId(lev, 1, 'esv'), 'leviticus-001-esv');
  assert.equal(bookSetId(lev, 27), 'leviticus-027');
  assert.deepEqual(parseBookSetId('leviticus-016-esv'), { book: lev, chapter: 16, version: 'esv' });
  for (const bad of ['leviticus-000', 'leviticus-028', 'leviticus-16', 'leviticus-020-kjv']) assert.equal(isBookSetId(bad), false, bad);
  assert.equal(isFoldedIntoBook('leviticus-019'), true);
  // Melody's Torah readings cover Leviticus verse by verse (SECTION_NARRATIONS), not as a whole chapter.
  assert.equal(chapterNarrationSource('leviticus-016-esv'), null);
  assert.equal(bookName(lev, BIBLE_BOOKS, 'zh'), '利未記');
  assert.equal(bookName(lev, BIBLE_BOOKS, 'cuvs'), '利未记');
  assert.equal(bookName(lev, BIBLE_BOOKS, 'en'), 'Leviticus');
  assert.equal(bookName(lev, BIBLE_BOOKS, 'ja'), 'レビ記');
  assert.equal(bookName(lev, BIBLE_BOOKS, 'ko'), '레위기');
});

test('民數記: 36 chapter sets, fourth on the shelf in Bible order, no 整篇朗讀', () => {
  const num = bookByKey('numbers');
  assert.equal(VERSE_BOOKS[3], num);
  assert.equal(bookSetId(num, 1, 'esv'), 'numbers-001-esv');
  assert.equal(bookSetId(num, 36), 'numbers-036');
  assert.deepEqual(parseBookSetId('numbers-021-esv'), { book: num, chapter: 21, version: 'esv' });
  for (const bad of ['numbers-000', 'numbers-037', 'numbers-16', 'numbers-020-kjv']) assert.equal(isBookSetId(bad), false, bad);
  assert.equal(isFoldedIntoBook('numbers-013'), true);
  // Melody's Torah readings cover Numbers verse by verse (SECTION_NARRATIONS), not as a whole chapter.
  assert.equal(chapterNarrationSource('numbers-021-esv'), null);
  assert.equal(chapterNarrationSource('numbers-021'), null);
  assert.equal(bookName(num, BIBLE_BOOKS, 'zh'), '民數記');
  assert.equal(bookName(num, BIBLE_BOOKS, 'cuvs'), '民数记');
  assert.equal(bookName(num, BIBLE_BOOKS, 'en'), 'Numbers');
  assert.equal(bookName(num, BIBLE_BOOKS, 'ja'), '民数記');
  assert.equal(bookName(num, BIBLE_BOOKS, 'ko'), '민수기');
});

test('申命記: 34 chapter sets, fifth on the shelf in Bible order, no 整篇朗讀', () => {
  const deut = bookByKey('deuteronomy');
  assert.equal(VERSE_BOOKS[4], deut);
  assert.equal(bookSetId(deut, 1, 'esv'), 'deuteronomy-001-esv');
  assert.equal(bookSetId(deut, 34), 'deuteronomy-034');
  assert.deepEqual(parseBookSetId('deuteronomy-034-esv'), { book: deut, chapter: 34, version: 'esv' });
  for (const bad of ['deuteronomy-000', 'deuteronomy-035', 'deuteronomy-6', 'deuteronomy-020-kjv']) assert.equal(isBookSetId(bad), false, bad);
  assert.equal(isFoldedIntoBook('deuteronomy-006'), true);
  // Melody's Torah readings cover Deuteronomy verse by verse (SECTION_NARRATIONS), not as a whole chapter.
  assert.equal(chapterNarrationSource('deuteronomy-034-esv'), null);
  assert.equal(chapterNarrationSource('deuteronomy-034'), null);
  assert.equal(bookName(deut, BIBLE_BOOKS, 'zh'), '申命記');
  assert.equal(bookName(deut, BIBLE_BOOKS, 'cuvs'), '申命记');
  assert.equal(bookName(deut, BIBLE_BOOKS, 'en'), 'Deuteronomy');
  assert.equal(bookName(deut, BIBLE_BOOKS, 'ja'), '申命記');
  assert.equal(bookName(deut, BIBLE_BOOKS, 'ko'), '신명기');
});
