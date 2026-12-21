// Language pickers hide versions that have no Bible text yet (Khmer), but
// keep the reader's current choice listed so the select is never blank.
import test from 'node:test';
import assert from 'node:assert/strict';
import { BIBLE_LANGUAGE_OPTIONS, HIDDEN_BIBLE_VERSIONS, pickableVersionOptions } from './bible.js';

test('Khmer is hidden from the Bible version pickers', () => {
  assert.ok(HIDDEN_BIBLE_VERSIONS.includes('km'));
  assert.ok(!pickableVersionOptions('cuv').some((o) => o.value === 'km'));
  assert.ok(!pickableVersionOptions().some((o) => o.value === 'km'));
});

test('every other version stays listed, in the same order', () => {
  const visible = BIBLE_LANGUAGE_OPTIONS.filter((o) => !HIDDEN_BIBLE_VERSIONS.includes(o.value));
  assert.deepEqual(pickableVersionOptions('cuv'), visible);
});

test('someone already reading in Khmer still sees it in the picker', () => {
  assert.ok(pickableVersionOptions('km').some((o) => o.value === 'km'));
  assert.ok(pickableVersionOptions('', 'km').some((o) => o.value === 'km'));
});

test('the label lookup list still knows Khmer', () => {
  assert.equal(BIBLE_LANGUAGE_OPTIONS.find((o) => o.value === 'km')?.label, 'ភាសាខ្មែរ');
});
