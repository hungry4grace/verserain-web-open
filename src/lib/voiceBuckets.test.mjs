import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PERSONAL_LOOSE_SET_ID, voiceLanguageForVersion, voiceBucketFor,
  legacyVoiceBucketFor, isLegacyVoiceRefForLanguage,
} from './sets.js';

test('voice language groups versions by spoken language', () => {
  assert.equal(voiceLanguageForVersion('cuv'), 'zh');
  assert.equal(voiceLanguageForVersion('cuvs'), 'zh');
  assert.equal(voiceLanguageForVersion(undefined), 'zh');
  // 繁注 / 繁拼 / 簡拼 are Mandarin with pronunciation marks — same recordings.
  assert.equal(voiceLanguageForVersion('cuv-bpmf'), 'zh');
  assert.equal(voiceLanguageForVersion('cuv-pinyin'), 'zh');
  assert.equal(voiceLanguageForVersion('cuvs-pinyin'), 'zh');
  // English versions are split PER VERSION (2026-11-05): Grace's NIV Torah
  // and Melody's ESV Torah must never play over each other's text.
  assert.equal(voiceLanguageForVersion('esv'), 'esv');
  assert.equal(voiceLanguageForVersion('kjv'), 'kjv');
  assert.equal(voiceLanguageForVersion('niv'), 'en'); // legacy @en = the NIV bucket
  assert.equal(voiceLanguageForVersion('ja'), 'ja');
  assert.equal(voiceLanguageForVersion('tw'), 'tw');
});

test('繁體（粵語） recordings keep to their own shared buckets', () => {
  assert.equal(voiceLanguageForVersion('cuv-yue'), 'yue');
  assert.equal(voiceBucketFor(PERSONAL_LOOSE_SET_ID, 'cuv-yue'), `${PERSONAL_LOOSE_SET_ID}@yue`);
  assert.equal(voiceBucketFor('rain-verses', 'cuv-yue'), 'rain-verses@yue');
  assert.equal(voiceBucketFor('parasha-noach-full', 'cuv-yue', 'cuv'), 'parasha-noach-full@yue');
  // Every set: Cantonese recordings never mix with the Mandarin ones.
  assert.equal(voiceBucketFor('custom-1', 'cuv-yue'), 'custom-1@yue');
  assert.equal(voiceBucketFor('custom-1', 'cuv-yue', 'cuv-yue'), 'custom-1@yue');
  assert.equal(voiceBucketFor('custom-1', 'cuv'), 'custom-1');
  assert.equal(voiceBucketFor('custom-1', 'cuv-bpmf'), 'custom-1');
  assert.equal(voiceBucketFor(null, 'cuv-yue'), null);
  // The untagged bucket is Mandarin's: never offered to a Cantonese reader.
  assert.equal(legacyVoiceBucketFor('custom-1', 'cuv-yue'), null);
  assert.equal(legacyVoiceBucketFor('rain-verses', 'cuv-yue'), null);
  assert.equal(legacyVoiceBucketFor(PERSONAL_LOOSE_SET_ID, 'cuv-yue'), null);
});

test('Chinese readers keep the original buckets', () => {
  assert.equal(voiceBucketFor('parasha-noach-full', 'cuv', 'cuv'), 'parasha-noach-full');
  assert.equal(voiceBucketFor('parasha-noach-full', 'cuvs', 'cuv'), 'parasha-noach-full');
  assert.equal(voiceBucketFor('parasha-noach-full', 'cuv-bpmf', 'cuv'), 'parasha-noach-full');
  assert.equal(voiceBucketFor('parasha-noach-full', 'cuv-pinyin', 'cuv'), 'parasha-noach-full');
  assert.equal(voiceBucketFor('parasha-noach-full', 'cuvs-pinyin', 'cuv'), 'parasha-noach-full');
  assert.equal(voiceBucketFor(PERSONAL_LOOSE_SET_ID, 'cuv-pinyin'), PERSONAL_LOOSE_SET_ID);
  assert.equal(voiceBucketFor('rain-verses', 'cuv-bpmf'), 'rain-verses');
  assert.equal(legacyVoiceBucketFor('parasha-noach-full', 'cuv-bpmf', 'cuv'), null);
  assert.equal(voiceBucketFor(PERSONAL_LOOSE_SET_ID, 'cuv'), PERSONAL_LOOSE_SET_ID);
  assert.equal(voiceBucketFor('rain-verses', 'cuv'), 'rain-verses');
});

test('other languages get their own bucket for shared sets', () => {
  // English per version: the SAME shared set reads three separate buckets.
  assert.equal(voiceBucketFor('parasha-noach-full', 'esv', 'cuv'), 'parasha-noach-full@esv');
  assert.equal(voiceBucketFor('parasha-noach-full', 'niv'), 'parasha-noach-full@en');
  assert.equal(voiceBucketFor('parasha-noach-full', 'kjv'), 'parasha-noach-full@kjv');
  assert.equal(voiceBucketFor('parasha-noach-full', 'ja', 'cuv'), 'parasha-noach-full@ja');
  assert.equal(voiceBucketFor(PERSONAL_LOOSE_SET_ID, 'tw'), `${PERSONAL_LOOSE_SET_ID}@tw`);
  assert.equal(voiceBucketFor('rain-verses', 'kjv'), 'rain-verses@kjv');
});

test('a Hebrew parasha set read in Hebrew keeps its bucket', () => {
  assert.equal(voiceBucketFor('parasha-noach-full-he', 'he', 'he'), 'parasha-noach-full-he');
  assert.equal(voiceBucketFor('parasha-noach-full-he', 'cuv', 'he'), 'parasha-noach-full-he@zh');
});

test('per-language sets are untouched', () => {
  assert.equal(voiceBucketFor('gospel-of-john-ja', 'ja'), 'gospel-of-john-ja');
  assert.equal(voiceBucketFor('abc123', 'esv'), 'abc123');
  assert.equal(voiceBucketFor(null, 'esv'), null);
});

test('legacy buckets: loose and rain-verses only, never for Chinese or parasha', () => {
  // The pre-split English recordings now live in @esv (migrated); @en is retired.
  assert.equal(legacyVoiceBucketFor(PERSONAL_LOOSE_SET_ID, 'esv'), PERSONAL_LOOSE_SET_ID);
  assert.equal(legacyVoiceBucketFor('rain-verses', 'ja'), 'rain-verses');
  assert.equal(legacyVoiceBucketFor(PERSONAL_LOOSE_SET_ID, 'cuv'), null);
  assert.equal(legacyVoiceBucketFor('parasha-noach-full', 'esv', 'cuv'), null);
  assert.equal(legacyVoiceBucketFor('gospel-of-john-ja', 'ja'), null);
});

test('legacy references spelled in Chinese are left to Chinese readers', () => {
  assert.equal(isLegacyVoiceRefForLanguage('創世記 1:26-28'), false);
  assert.equal(isLegacyVoiceRefForLanguage('約翰福音 3:16'), false);
  assert.equal(isLegacyVoiceRefForLanguage('John 3:16'), true);
  assert.equal(isLegacyVoiceRefForLanguage('ヨハネによる福音書 3:16'), true);
  assert.equal(isLegacyVoiceRefForLanguage('창세기 1:26-28'), true);
});
