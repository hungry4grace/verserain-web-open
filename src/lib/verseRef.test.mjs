// Tests the shared Bible-reference normalization used by both the frontend
// (garden lookups, verse-set icons) and the backend (contest completion/score).
import assert from 'node:assert';
import { verseRefKey } from './verseRef.js';

let passed = 0;
async function test(name, fn) {
  try { await fn(); passed++; console.log('  ✓', name); }
  catch (e) { console.error('  ✗', name, '\n    ', e.message); process.exitCode = 1; }
}

console.log('verseRefKey — cross-language/spelling normalization:');

await test('Revelation: "啓" (U+5553) variant spelling matches the canonical "啟" (U+555F)', () => {
  // 「啓」is a common variant codepoint for 「啟」— visually near-identical, same
  // word, but a different character, so a naive lookup misses it. Regression
  // for a user who typed 「啓示錄 13:8」/「啓 13:8」and got "could not match".
  assert.strictEqual(verseRefKey('啓示錄 13:8'), verseRefKey('啟示錄 13:8'));
  assert.strictEqual(verseRefKey('啓 13:8'), verseRefKey('啟 13:8'));
  assert.strictEqual(verseRefKey('啓示錄 13:8'), '66|13:8');
});

await test('Revelation: traditional/simplified/English all agree', () => {
  const k = verseRefKey('Revelation 13:8');
  assert.strictEqual(verseRefKey('啟示錄 13:8'), k);
  assert.strictEqual(verseRefKey('启示录 13:8'), k);
  assert.strictEqual(verseRefKey('Rev 13:8'), k);
});

await test('Japanese: 新共同訳 and older 新改訳 book names give the same key', () => {
  assert.strictEqual(verseRefKey('マタイによる福音書 6:33'), '40|6:33');
  assert.strictEqual(verseRefKey('マタイの福音書 6:33'), '40|6:33');
  assert.strictEqual(verseRefKey('詩編 23:1'), verseRefKey('詩篇 23:1'));
  assert.strictEqual(verseRefKey('コリントの信徒への手紙一 13:4'), '46|13:4');
  assert.strictEqual(verseRefKey('一コリ 13:4'), '46|13:4');
  assert.strictEqual(verseRefKey('Ⅱ歴代 7:14'), '14|7:14');
  assert.strictEqual(verseRefKey('代下 7:14'), '14|7:14');
});

await test('Japanese: loose spellings from published sets (ペテロ第一, 列王下, コリント人への第二の手紙 …)', () => {
  assert.strictEqual(verseRefKey('ペテロ第一 2:24'), '60|2:24');
  assert.strictEqual(verseRefKey('列王下 20:5'), '12|20:5');
  assert.strictEqual(verseRefKey('コリント人への第二の手紙 13:14'), '47|13:14');
  assert.strictEqual(verseRefKey('テサロニケ人への第一の手紙 5:24'), '52|5:24');
  assert.strictEqual(verseRefKey('Ⅰペテロ 2:24'), '60|2:24');
  assert.strictEqual(verseRefKey('ダニエル 2:23'), '27|2:23');
  assert.strictEqual(verseRefKey('ヨハネの手紙第一 4:8'), '62|4:8');
  assert.strictEqual(verseRefKey('ヨハネ 3:16'), '43|3:16');
});

console.log(`\n${passed} assertions passed.`);
