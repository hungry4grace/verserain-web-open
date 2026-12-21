// 繁注 / 繁拼 / 简拼 (cuv-bpmf / cuv-pinyin / cuvs-pinyin) read their base
// script: 简拼 shows 简体 references and looks up the 简体 (CUNPS) text.
// Run: node --test src/lib/annotatedVersions.test.mjs
import assert from 'node:assert';
import { test } from 'node:test';
import { formatVerseReferenceForDisplay } from './verseDisplay.js';
import { getBollsSlug, isTextLikelyForVersion } from './bible.js';
import { getBookFullName, BIBLE_BOOKS } from '../bibleDictionary.js';
import { baseLang } from './lang.js';

test('简拼 shows 简体 book names; 繁拼 keeps 繁體', () => {
  assert.strictEqual(formatVerseReferenceForDisplay('創世記 12:1-20', 'cuvs-pinyin'), '创世记 12:1-20');
  assert.strictEqual(formatVerseReferenceForDisplay('創 12:1-20', 'cuvs-pinyin'), '创世记 12:1-20');
  assert.strictEqual(formatVerseReferenceForDisplay('創 12:1-20', 'cuvs'), '创世记 12:1-20');
  assert.strictEqual(formatVerseReferenceForDisplay('創 12:1-20', 'cuv-pinyin'), '創世記 12:1-20');
  assert.strictEqual(getBookFullName(BIBLE_BOOKS[0], 'cuvs-pinyin'), '创世记');
});

test('annotated versions look up their base script text', () => {
  assert.strictEqual(getBollsSlug(baseLang('cuvs-pinyin'), 1), 'CUNPS');
  assert.strictEqual(getBollsSlug(baseLang('cuv-bpmf'), 1), 'CUNP');
  assert.strictEqual(isTextLikelyForVersion('起初神创造天地', 'cuvs-pinyin'), true);
  assert.strictEqual(isTextLikelyForVersion('In the beginning', 'cuvs-pinyin'), false);
});
