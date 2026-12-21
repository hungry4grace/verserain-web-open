import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseScriptureQuery, setTitleNamesChapter } from './bible.js';

test('parseScriptureQuery: a reference, with or without the space', () => {
  assert.deepEqual(parseScriptureQuery('詩篇 37'), { bookId: 19, chapter: 37, verses: null });
  assert.deepEqual(parseScriptureQuery('詩篇37'), { bookId: 19, chapter: 37, verses: null });
  assert.deepEqual(parseScriptureQuery('Psalm37'), { bookId: 19, chapter: 37, verses: null });
  assert.deepEqual(parseScriptureQuery('詩篇 37:4'), { bookId: 19, chapter: 37, verses: '4' });
  assert.equal(parseScriptureQuery('醫治'), null);
  assert.equal(parseScriptureQuery(''), null);
});

test('setTitleNamesChapter: only a title that names the chapter', () => {
  const q = parseScriptureQuery('詩篇 37');
  const yes = ['承受地土——詩篇 37 篇的啟示', 'Das Land erben — Offenbarung aus Psalm 37', 'Psalms 37 (KJV)', '詩篇37',
    '詩 37:4 默想', '詩篇第37篇', '詩篇第三十七篇', '詩篇 30-40'];
  const no = ['承受美地為業', '詩篇 137', '詩篇119:137-144', '詩篇 119:37', '頌讚之歌 詩篇40篇', '箴言 37',
    '妥拉 37：Shelach・民 13:1–15:41（全文）', '詩篇 38-40', ''];
  for (const title of yes) assert.equal(setTitleNamesChapter(title, q), true, title);
  for (const title of no) assert.equal(setTitleNamesChapter(title, q), false, title);
});

test('setTitleNamesChapter: the longest book name in front decides', () => {
  const john = parseScriptureQuery('John 3');
  const firstJohn = parseScriptureQuery('1 John 3');
  assert.equal(setTitleNamesChapter('John 3', john), true);
  assert.equal(setTitleNamesChapter('Gospel of John 3:16', john), true);
  assert.equal(setTitleNamesChapter('約翰福音第三章', john), true);
  assert.equal(setTitleNamesChapter('1 John 3', john), false);
  assert.equal(setTitleNamesChapter('約翰一書 3', john), false);
  assert.equal(setTitleNamesChapter('1 John 3', firstJohn), true);
  assert.equal(setTitleNamesChapter('約翰一書 3', firstJohn), true);
  assert.equal(setTitleNamesChapter('John 3', firstJohn), false);
  // ranges in the title: chapters, or chapter:verse to chapter:verse
  const ps37 = parseScriptureQuery('詩篇 37');
  assert.equal(setTitleNamesChapter('詩篇 36-38 靈修', ps37), true);
  assert.equal(setTitleNamesChapter('Psalms 107-150 (KJV)', parseScriptureQuery('Psalm 120')), true);
  assert.equal(setTitleNamesChapter('詩篇 37:1-11 默想', ps37), true);
  assert.equal(setTitleNamesChapter('詩篇 3:1-37', ps37), false); // verses 1–37 of chapter 3
  assert.equal(setTitleNamesChapter('妥拉 9：Vayeshev・創 37:1–40:23（全文）', parseScriptureQuery('創世記 5')), false);
  assert.equal(setTitleNamesChapter('妥拉 9：Vayeshev・創 37:1–40:23（全文）', parseScriptureQuery('創世記 38')), true);
});
