// 聖經常見詞庫 — shape and uniqueness checks for the generated word bank.
// Run: node --test src/data/bibleWords.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BIBLE_WORDS } from './bibleWords.js';

test('1000 words: concepts plus names, ranked 1…n', () => {
  assert.equal(BIBLE_WORDS.length, 1000);
  assert.ok(BIBLE_WORDS.filter((w) => w.cat === 'name').length >= 100);
  BIBLE_WORDS.forEach((w, i) => assert.equal(w.rank, i + 1));
});

test('every word has Chinese (繁/简), English and pointed Hebrew', () => {
  for (const w of BIBLE_WORDS) {
    assert.ok(/^[a-z0-9-]+$/.test(w.id), w.id);
    assert.ok(w.zhHant && w.zhHans, w.id);
    assert.ok(w.en && w.enForms.length, w.id);
    assert.ok(/[א-ת]/.test(w.he), `${w.id} Hebrew`);
    assert.ok(w.heForms.every((f) => !/[֑-ׇ]/.test(f)), `${w.id} heForms are unpointed`);
  }
});

test('no two words share an id, a Chinese form or an English card text', () => {
  for (const key of ['id', 'zhHant', 'zhHans']) {
    const seen = new Set();
    for (const w of BIBLE_WORDS) { assert.ok(!seen.has(w[key]), `${key} ${w[key]}`); seen.add(w[key]); }
  }
  const en = new Set();
  for (const w of BIBLE_WORDS) { const k = w.en.toLowerCase(); assert.ok(!en.has(k), `en ${w.en}`); en.add(k); }
});

test('the words the game was asked for are there', () => {
  const zh = new Set(BIBLE_WORDS.map((w) => w.zhHant));
  for (const z of ['愛', '聖潔', '耶和華', '耶穌', '彌賽亞']) assert.ok(zh.has(z), z);
  const love = BIBLE_WORDS.find((w) => w.zhHant === '愛');
  assert.equal(love.en, 'love');
  assert.ok(love.enForms.includes('loved'));
});
