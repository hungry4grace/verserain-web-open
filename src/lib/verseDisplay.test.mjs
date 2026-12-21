// Run: node --test src/lib/verseDisplay.test.mjs
import assert from 'node:assert';
import { test } from 'node:test';
import { formatVerseReferenceForSpeech, localizeOfficialTopicSetTitle } from './verseDisplay.js';

test('annotated Chinese variants speak references as Chinese, not raw numbers', () => {
  // Regression: cuv-pinyin fell into the "other language" branch and TTS read
  // "馬太福音 6:9-14" as 太6點9之14 in the student Listen player.
  for (const v of ['cuv', 'cuv-bpmf', 'cuv-pinyin']) {
    assert.equal(formatVerseReferenceForSpeech('馬太福音 6:9-14', v), '馬太福音第六章第九至十四節');
  }
  assert.equal(formatVerseReferenceForSpeech('馬太福音 6:9-14', 'cuvs-pinyin'), '馬太福音第六章第九至十四節');
  assert.equal(formatVerseReferenceForSpeech('約翰福音 3:16', 'cuv-pinyin'), '約翰福音第三章第十六節');
  assert.equal(formatVerseReferenceForSpeech('詩篇 23:1-6', 'cuv-bpmf'), '詩篇第二十三篇第一至六節');
});

test('other languages keep their own spoken reference forms', () => {
  assert.equal(formatVerseReferenceForSpeech('Matthew 6:9-14', 'esv'), 'Matthew chapter 6, verses 9 to 14');
  assert.equal(formatVerseReferenceForSpeech('マタイ 6:9-14', 'ja'), 'マタイ 第6章 9から 14節');
});

test('generated topic titles are localized; renamed ones are kept as saved', () => {
  const godsWord = { id: 'dailyverses-word-of-god-cuv', title: "Topic: God's word" };
  assert.equal(localizeOfficialTopicSetTitle(godsWord, 'cuv').title, '主題: 神的話');
  assert.equal(localizeOfficialTopicSetTitle(godsWord, 'ja').title, 'テーマ: 神の言葉');
  assert.equal(localizeOfficialTopicSetTitle({ ...godsWord, title: '主題：神的話' }, 'ja').title, 'テーマ: 神の言葉');
  assert.equal(localizeOfficialTopicSetTitle({ ...godsWord, title: '神的話' }, 'cuv').title, '主題: 神的話');
  assert.equal(localizeOfficialTopicSetTitle({ id: 'dailyverses-word-of-god-esv-cuv', title: '主題: 神的話 (ESV)' }, 'cuv').title, '主題: 神的話 (ESV)');
  // Regression: the owner renamed the set and saved it, but every reload
  // showed 主題: 神的話 again.
  const renamed = { ...godsWord, title: '神的話語與應許' };
  assert.equal(localizeOfficialTopicSetTitle(renamed, 'cuv'), renamed);
  const praise = { id: 'custom-1', title: 'Praise songs for kids' };
  assert.equal(localizeOfficialTopicSetTitle(praise, 'esv'), praise);
});
