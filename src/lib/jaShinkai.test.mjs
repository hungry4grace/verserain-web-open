// The second Japanese Bible: 'ja-njb' = 新改訳 第三版 (bolls NJB).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formatVerseReferenceForDisplay, formatVerseReferenceForSpeech, localizeOfficialTopicSetTitle } from './verseDisplay.js';
import { BIBLE_LANGUAGE_OPTIONS, getBollsSlug, getVoiceLangForVersion, isJapaneseVersion, isTextLikelyForVersion } from './bible.js';
import { uiLangForVersion } from './routes.js';
import { isSameContentLang } from './lang.js';

test('both Japanese Bibles are in the picker, named by translation', () => {
  const ja = BIBLE_LANGUAGE_OPTIONS.filter((o) => isJapaneseVersion(o.value)).map((o) => o.label);
  assert.deepEqual(ja, ['日本語（新共同訳）', '日本語（新改訳 第三版）']);
});

test('新改訳 is Japanese for the UI and voice, its own Bible for the text', () => {
  assert.equal(uiLangForVersion('ja-njb'), 'ja');
  assert.equal(getVoiceLangForVersion('ja-njb'), 'ja-JP');
  assert.equal(getBollsSlug('ja-njb', 43), 'NJB');
  assert.equal(getBollsSlug('ja', 43), 'JPNICT');
  assert.equal(isTextLikelyForVersion('神は、実に、そのひとり子をお与えになったほどに', 'ja-njb'), true);
  // Its verse sets are separate from the 新共同訳 ones.
  assert.equal(isSameContentLang('ja', 'ja-njb'), false);
  assert.equal(isSameContentLang('ja-njb', 'ja-njb'), true);
});

test('新改訳 references use 新改訳 book names, whatever language they arrive in', () => {
  assert.equal(formatVerseReferenceForDisplay('ヨハネによる福音書 3:16', 'ja-njb'), 'ヨハネの福音書 3:16');
  assert.equal(formatVerseReferenceForDisplay('John 3:16', 'ja-njb'), 'ヨハネの福音書 3:16');
  assert.equal(formatVerseReferenceForDisplay('約翰福音 3:16', 'ja-njb'), 'ヨハネの福音書 3:16');
  assert.equal(formatVerseReferenceForDisplay('詩編 23', 'ja-njb'), '詩篇 23');
  assert.equal(formatVerseReferenceForSpeech('マタイの福音書 6:9-14', 'ja-njb'), 'マタイの福音書 第6章 9から 14節');
});

test('official topic titles are Japanese for 新改訳 too', () => {
  const t = localizeOfficialTopicSetTitle({ id: 'dailyverses-covenant-ja-njb', title: 'テーマ：契約' }, 'ja-njb');
  assert.match(t.title, /^テーマ: /);
});

test('新改訳 numbers the blessing of 2 Corinthians 13 as 13:13', async () => {
  const { toShinkaiVerse, toShinkaiKey } = await import('./jaVersification.js');
  assert.deepEqual(toShinkaiVerse(47, 13, 14), [13, 13]);
  assert.deepEqual(toShinkaiVerse(47, 13, 12), [13, 12]);
  assert.deepEqual(toShinkaiVerse(43, 3, 16), [3, 16]);
  assert.equal(toShinkaiKey('47|13:14'), '47|13:13');
  assert.equal(toShinkaiKey('47|13:11-14'), '47|13:11-13');
  assert.equal(toShinkaiKey('19|46:1'), '19|46:1');
});
