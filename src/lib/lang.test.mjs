import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ANNOTATED_OPTIONS, CANTONESE_VERSION, baseLang, annotationOf, isSameContentLang } from './lang.js';

test('annotated Chinese options are 繁注/繁拼/簡拼', () => {
  assert.deepEqual(ANNOTATED_OPTIONS.map((o) => o.value), ['cuv-bpmf', 'cuv-pinyin', 'cuvs-pinyin']);
  assert.deepEqual(ANNOTATED_OPTIONS.map((o) => o.label), ['繁注', '繁拼', '简拼']);
});

test('annotated variants resolve to their base script; other languages untouched', () => {
  assert.equal(baseLang('cuv-bpmf'), 'cuv');
  assert.equal(baseLang('cuv-pinyin'), 'cuv');
  assert.equal(baseLang('cuvs-pinyin'), 'cuvs');
  assert.equal(baseLang('ja'), 'ja');
  assert.equal(baseLang('kjv'), 'kjv');
  assert.equal(annotationOf('cuv-bpmf'), 'bpmf');
  assert.equal(annotationOf('cuvs-pinyin'), 'pinyin');
  assert.equal(annotationOf('cuv'), null);
});

test('annotated variants share their base script for set filtering', () => {
  // A 繁體 set must be visible while reading 繁注/繁拼 (and vice versa).
  assert.equal(isSameContentLang('cuv', 'cuv-bpmf'), true);
  assert.equal(isSameContentLang('cuv-bpmf', 'cuv'), true);
  assert.equal(isSameContentLang('cuv-pinyin', 'cuv-bpmf'), true);
  assert.equal(isSameContentLang('cuvs', 'cuvs-pinyin'), true);
  assert.equal(isSameContentLang('cuvs-pinyin', 'cuvs'), true);
  // But 繁/簡 never cross, and other languages stay exact.
  assert.equal(isSameContentLang('cuvs', 'cuv-bpmf'), false);
  assert.equal(isSameContentLang('cuv', 'ja'), false);
  assert.equal(isSameContentLang('ja', 'ja'), true);
  // Missing set language keeps the historical 'cuv' default.
  assert.equal(isSameContentLang(undefined, 'cuv-pinyin'), true);
  assert.equal(isSameContentLang(undefined, 'ja'), false);
});

import { annotationOptionsFor } from './lang.js';
test('annotation switching stays inside the same base script', () => {
  assert.deepEqual(annotationOptionsFor('cuv-bpmf').map((o) => o.value), ['cuv-bpmf', 'cuv-pinyin', 'cuv']);
  assert.deepEqual(annotationOptionsFor('cuv').map((o) => o.value), ['cuv-bpmf', 'cuv-pinyin', 'cuv']);
  assert.deepEqual(annotationOptionsFor('cuvs-pinyin').map((o) => o.value), ['cuvs-pinyin', 'cuvs']);
  assert.deepEqual(annotationOptionsFor('ja'), []);
  assert.deepEqual(annotationOptionsFor('esv'), []);
});

test('繁體（粵語） is 繁體 text with no marks and no switch to Mandarin marks', () => {
  assert.equal(CANTONESE_VERSION, 'cuv-yue');
  assert.equal(baseLang('cuv-yue'), 'cuv');
  assert.equal(annotationOf('cuv-yue'), null);
  assert.ok(isSameContentLang('cuv', 'cuv-yue'));
  assert.ok(isSameContentLang(undefined, 'cuv-yue'));
  assert.ok(!isSameContentLang('cuvs', 'cuv-yue'));
  assert.deepEqual(annotationOptionsFor('cuv-yue'), []);
});
