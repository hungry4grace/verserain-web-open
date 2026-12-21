// voiceBucketFor / communityVoiceBucketsFor — which store a recording lives in.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PERSONAL_LOOSE_SET_ID, voiceBucketFor, legacyVoiceBucketFor, communityVoiceBucketsFor } from './sets.js';

test('real sets keep their own bucket', () => {
  assert.equal(voiceBucketFor('gospel-of-john', 'cuv'), 'gospel-of-john');
  assert.equal(voiceBucketFor('gospel-of-john', 'esv'), 'gospel-of-john');
});

test('shared buckets are tagged by reading language', () => {
  assert.equal(voiceBucketFor(PERSONAL_LOOSE_SET_ID, 'cuv'), PERSONAL_LOOSE_SET_ID);
  // English versions are split per version: Grace's NIV Torah (legacy @en)
  // and Melody's ESV Torah (@esv) must never play over each other's text.
  assert.equal(voiceBucketFor(PERSONAL_LOOSE_SET_ID, 'esv'), `${PERSONAL_LOOSE_SET_ID}@esv`);
  assert.equal(voiceBucketFor(PERSONAL_LOOSE_SET_ID, 'niv'), `${PERSONAL_LOOSE_SET_ID}@en`);
  assert.equal(voiceBucketFor(PERSONAL_LOOSE_SET_ID, 'kjv'), `${PERSONAL_LOOSE_SET_ID}@kjv`);
  assert.equal(voiceBucketFor('rain-verses', 'cuv-bpmf'), 'rain-verses'); // 注音 shares the Mandarin bucket
  assert.equal(voiceBucketFor('rain-verses', 'ja'), 'rain-verses@ja');
});

test('community buckets: ephemeral wrappers read the loose bucket, real sets read their own', () => {
  // 今天的經文 (daily-<date>) has no author layer — its community voices are
  // everyone's public loose recordings, in the language being read.
  assert.deepEqual(communityVoiceBucketsFor('daily-2026-11-05', 'cuv'), [PERSONAL_LOOSE_SET_ID]);
  assert.deepEqual(communityVoiceBucketsFor('daily-2026-11-05', 'esv'),
    [`${PERSONAL_LOOSE_SET_ID}@esv`, PERSONAL_LOOSE_SET_ID]); // + the pre-tagging legacy bucket
  // single-<ref> share wrappers behave the same.
  assert.deepEqual(communityVoiceBucketsFor('single-約翰福音 3:16', 'cuv'), [PERSONAL_LOOSE_SET_ID]);
  // Real sets: the player's own voiceSetId already carries the community layer.
  assert.deepEqual(communityVoiceBucketsFor('gospel-of-john', 'cuv'), []);
  assert.deepEqual(communityVoiceBucketsFor(null, 'cuv'), []);
});

test('legacy bucket is appended only when it differs', () => {
  // English readings once recorded into the untagged bucket.
  const en = communityVoiceBucketsFor('daily-2026-11-05', 'esv');
  assert.ok(en.includes(PERSONAL_LOOSE_SET_ID));
  assert.equal(en.length, 2); // [@esv, legacy untagged]
  assert.deepEqual(legacyVoiceBucketFor(PERSONAL_LOOSE_SET_ID, 'cuv'), null); // zh IS the legacy id
});
