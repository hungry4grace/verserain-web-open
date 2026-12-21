// node --test src/lib/*.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parallelZhTexts } from './parallelZh.js';

test('fetches the 和合本 text of each reference once, whatever the language of the reference', async () => {
  const asked = [];
  const fetchText = async (key, version) => { asked.push(`${version}:${key}`); return key === '43|3:16' ? '神愛世人' : key === '19|23:1' ? '耶和華是我的牧者' : null; };
  const verses = [{ reference: 'ヨハネによる福音書 3:16' }, { reference: 'Juan 3:16' }, { reference: '시편 23:1' }, { reference: 'Mazmur 99:99' }, { reference: '' }];
  const texts = await parallelZhTexts(verses, { fetchText });
  assert.deepEqual(texts.sort(), ['神愛世人', '耶和華是我的牧者'].sort());
  assert.equal(asked.filter((a) => a === 'cuv:43|3:16').length, 1);
  assert.ok(asked.every((a) => a.startsWith('cuv:')));
});

test('uses the verse\'s own refKey when its reference is a full name it cannot read (daily verse)', async () => {
  const asked = [];
  const fetchText = async (key) => { asked.push(key); return key === '43|6:27' ? '不要為那必壞的食物勞力' : null; };
  const texts = await parallelZhTexts([{ reference: 'यूहन्ना रचित सुसमाचार 6:27', refKey: '43|6:27' }], { fetchText });
  assert.deepEqual(texts, ['不要為那必壞的食物勞力']);
  assert.deepEqual(asked, ['43|6:27']);
});

test('caps how many passages it fetches', async () => {
  let n = 0;
  const verses = Array.from({ length: 10 }, (_, i) => ({ reference: `John 1:${i + 1}` }));
  await parallelZhTexts(verses, { fetchText: async () => { n += 1; return 'x'; }, max: 4 });
  assert.equal(n, 4);
});
