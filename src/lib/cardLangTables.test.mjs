// node --test src/lib/*.test.mjs
// 字卡遊戲的其他語言詞表（src/data/bibleWords.<lang>.js）：id 都對得到詞庫、文字不空不長、
// 夠多詞可以湊 6 組，同一個表裡重複的卡片文字不多；文字是那個語言的文字（不混別的字母），
// 每個語言都有名稱、朗讀語音和下載詞表的入口。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { BIBLE_WORDS } from '../data/bibleWords.js';
import { EXTRA_CARD_LANGS } from './passageWords.js';
import { getSpeechLangForVersion } from './speechLang.js';
import { langName } from './matchDuel.js';

const ids = new Set(BIBLE_WORDS.map((w) => w.id));
const fillIds = BIBLE_WORDS.filter((w) => w.rank <= 400 && w.cat !== 'name').map((w) => w.id);

// 每個語言的卡片文字該用的字母（允許空白、連字號、撇號等）
const SCRIPT = {
  ja: /[\u3040-\u30ff\u4e00-\u9fff]/,
  ko: /[\uac00-\ud7af]/,
  fa: /^[\u0600-\u06ff\u200c\s]+$/,
  ar: /^[\u0600-\u06ff\s]+$/,
  ru: /^[А-Яа-яЁё\s-]+$/,
  hi: /^[\u0900-\u097f\s-]+$/,
  my: /^[\u1000-\u109f]+$/,
  vi: /^[A-Za-zÀ-ỹĐđ\s-]+$/,
  tr: /^[A-Za-zÇçĞğİıÖöŞşÜüÂâÎîÛû\s-]+$/,
  el: /^[\u0370-\u03ff\u1f00-\u1fff\s'’·-]+$/,
};
// 詞表比較短的語言（譯本找不到對應的詞留空）：補位用的常見詞最多缺幾個
const FILL_MISSING_MAX = 5;

for (const lang of EXTRA_CARD_LANGS) {
  test(`${lang} word table`, async () => {
    const table = (await import(`../data/bibleWords.${lang}.js`)).default;
    const entries = Object.entries(table);
    assert.ok(entries.length >= 800, `${lang}: only ${entries.length} words`);
    for (const [id, text] of entries) {
      assert.ok(ids.has(id), `${lang}: unknown id ${id}`);
      assert.equal(typeof text, 'string');
      assert.ok(text.trim() && text.length <= 30, `${lang}: bad text for ${id}: ${text}`);
      assert.equal(text, text.normalize('NFC'), `${lang}: ${id} is not NFC`);
      assert.ok(!/[\u200d\ufeff]/.test(text), `${lang}: ${id} has a zero-width joiner`);
      if (SCRIPT[lang]) assert.ok(SCRIPT[lang].test(text), `${lang}: ${id} has letters from another script: ${text}`);
    }
    // 補位用的常見詞（rank ≤ 400）幾乎都要有
    const missing = fillIds.filter((id) => !table[id]);
    assert.ok(missing.length <= FILL_MISSING_MAX, `${lang}: fill words missing ${missing.join(', ')}`);
    // 重複的卡片文字（遊戲會自動避開，但太多會讓詞變少）
    const seen = new Map();
    for (const [, text] of entries) { const k = text.trim().toLowerCase(); seen.set(k, (seen.get(k) || 0) + 1); }
    const dupes = [...seen.values()].filter((n) => n > 1).length;
    assert.ok(dupes <= 60, `${lang}: ${dupes} duplicated card texts`);
  });
}

test('every card language has a name, a speech language of its own and a table loader', () => {
  const t = (zh) => zh;
  const loaders = readFileSync(new URL('./useBibleWords.js', import.meta.url), 'utf8');
  for (const lang of EXTRA_CARD_LANGS) {
    assert.notEqual(langName(lang, t), lang, `${lang}: no name`);
    assert.ok(getSpeechLangForVersion(lang).toLowerCase().startsWith(lang), `${lang}: speech ${getSpeechLangForVersion(lang)}`);
    assert.ok(loaders.includes(`${lang}: () => import('../data/bibleWords.${lang}.js')`), `${lang}: no loader`);
  }
});
