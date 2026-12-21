// node --test src/lib/*.test.mjs
// 使用手冊：简体版要和繁中內容同步，每一段都有中英文，截圖檔都在。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { MANUAL_LANGS, MANUAL_SECTIONS, MANUAL_TITLE, MANUAL_INTRO, manualEnStrings, manualLangFor } from './manualContent.js';
import { MANUAL_HANS } from './manualHans.js';
import { buildHansMap } from '../../scripts/manual/build-hans.mjs';

test('简体 strings are in sync with the 繁中 manual (run scripts/manual/build-hans.mjs)', () => {
  assert.deepEqual(MANUAL_HANS, buildHansMap());
});

test('every text has both Chinese and English', () => {
  const check = (x, where) => { assert.ok(x.zh && x.en, `missing zh/en at ${where}`); };
  check(MANUAL_TITLE, 'title'); check(MANUAL_INTRO, 'intro');
  const ids = new Set();
  for (const s of MANUAL_SECTIONS) {
    assert.ok(!ids.has(s.id), `duplicate id ${s.id}`); ids.add(s.id);
    check(s.title, s.id);
    for (const b of s.blocks) {
      for (const k of ['p', 'h3', 'tip', 'caption']) if (b[k]) check(b[k], `${s.id}.${k}`);
      (b.list || []).forEach((x, i) => check(x, `${s.id}.list[${i}]`));
    }
  }
  // 園子的「完整規則」連到這一段
  assert.ok(ids.has('manual-score'));
});

test('every screenshot and video exists for both languages', () => {
  for (const s of MANUAL_SECTIONS) {
    for (const b of s.blocks) {
      for (const name of b.shots || []) {
        for (const l of ['zh', 'en']) assert.ok(fs.existsSync(new URL(`../../public/manual/shots/${l}/${name}.jpg`, import.meta.url)), `${l}/${name}.jpg`);
      }
      if (b.video) assert.ok(fs.existsSync(new URL(`../../public${b.video}`, import.meta.url)), b.video);
    }
  }
});

test('each UI language reads its own manual; unknown ones read English', () => {
  assert.equal(manualLangFor('zh'), 'zh');
  assert.equal(manualLangFor('cuvs'), 'hans');
  assert.equal(manualLangFor('en'), 'en');
  for (const l of MANUAL_LANGS) assert.equal(manualLangFor(l), l);
  assert.equal(manualLangFor('xx'), 'en');
});

// 每種語言的譯文：英文原文一句都不能少、不能多；**粗體** 和 `程式碼` 的記號數量要一樣。
const count = (s, mark) => s.split(mark).length - 1;
for (const lang of MANUAL_LANGS) {
  test(`${lang} manual translation covers every sentence`, async () => {
    const table = (await import(`./manualI18n/${lang}.js`)).default;
    const en = manualEnStrings();
    assert.deepEqual(Object.keys(table).sort(), [...new Set(en)].sort());
    for (const key of en) {
      const v = table[key];
      assert.ok(typeof v === 'string' && v.trim(), `${lang}: empty for ${key.slice(0, 40)}`);
      assert.equal(count(v, '**'), count(key, '**'), `${lang}: bold marks in ${key.slice(0, 40)}`);
      assert.equal(count(v, '`'), count(key, '`'), `${lang}: code marks in ${key.slice(0, 40)}`);
    }
  });
}
