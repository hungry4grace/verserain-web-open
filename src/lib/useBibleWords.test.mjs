// loadBibleWords()（src/lib/useBibleWords.js）：詞庫載入後，每個詞都帶著 Strong's 編號和希臘文字典形式。
// node --test src/lib/useBibleWords.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';

import { loadBibleWords } from './useBibleWords.js';

test('載入詞庫：w.strong（H／G 編號）和 w.el（希臘文牌面）都附上；沒有希臘文的詞沒有 el', async () => {
  const words = await loadBibleWords();
  assert.ok(Array.isArray(words) && words.length >= 1000);
  const say = words.find((w) => w.id === 'say');
  assert.equal(say.el, 'λέγω');
  assert.deepEqual(say.strong, { he: 559, gr: 3004 });
  assert.equal(words.find((w) => w.id === 'jehovah').el, undefined);
  // 中英希當主語言、要選希臘文當第二語言的呼叫（loadBibleWords('el')）回同一份
  const again = await loadBibleWords('el');
  assert.equal(again, words);
  assert.equal(again.find((w) => w.id === 'god').el, 'θεός');
  // 再載一次別的語言，el 還在
  await loadBibleWords('ja');
  assert.equal(words.find((w) => w.id === 'god').el, 'θεός');
});
