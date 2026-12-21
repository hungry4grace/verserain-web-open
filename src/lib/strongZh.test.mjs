// Run: node --test src/lib/strongZh.test.mjs（npm run test:lib 會跑到）
// Strong's 卡片的中文釋義（src/data/strongsZh.he.js / .gr.js，瑞爸 2026-12-10）：字典的每一筆都要有中文、
// 有英文的欄位中文不能空、Strong's 編號一個都不能少；以及 loadZhEntry / zhScriptForUi。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadZhEntry, zhScriptForUi } from './strongLexicon.js';
import { LEXICON as HE } from '../data/strongsLexicon.he.js';
import { LEXICON as GR } from '../data/strongsLexicon.gr.js';
import { ZH as ZH_HE } from '../data/strongsZh.he.js';
import { ZH as ZH_GR } from '../data/strongsZh.gr.js';

const REF_RE = /\b[HG]\d{1,5}\b/g;
const refs = (s) => (String(s || '').match(REF_RE) || []).sort();
const CJK = /[一-鿿]/;

for (const [name, lex, zh] of [['he', HE, ZH_HE], ['gr', GR, ZH_GR]]) {
  test(`${name}: every dictionary entry has its Chinese, with the same Strong's numbers`, () => {
    assert.deepEqual(Object.keys(zh).sort(), Object.keys(lex).sort());
    for (const [n, e] of Object.entries(lex)) {
      const z = zh[n];
      for (const f of ['def', 'kjv']) {
        if (!e[f]) continue;
        assert.ok(z[f] && CJK.test(z[f]), `${name}${n}.${f} has no Chinese`);
        assert.deepEqual(refs(z[f]), refs(e[f]), `${name}${n}.${f} Strong's numbers`);
      }
    }
  });
}

test('zhScriptForUi: Chinese UI only', () => {
  assert.equal(zhScriptForUi('zh'), 'hant');
  assert.equal(zhScriptForUi('cuv'), 'hant');
  assert.equal(zhScriptForUi('cuvs'), 'hans');
  for (const l of ['en', 'ja', 'he', '']) assert.equal(zhScriptForUi(l), '');
});

test('loadZhEntry: picks the entry, converts to simplified, null when missing', async () => {
  const loaders = { he: async () => ({ ZH: { 4392: { def: '滿的', kjv: '充滿' } } }), gr: async () => ({ ZH: {} }) };
  assert.deepEqual(await loadZhEntry({ he: 4392 }, { loaders }), { def: '滿的', kjv: '充滿' });
  const convert = (s) => s.replace('滿', '满');
  assert.deepEqual(await loadZhEntry({ he: 4392 }, { loaders, script: 'hans', convert }), { def: '满的', kjv: '充满' });
  assert.equal(await loadZhEntry({ gr: 26 }, { loaders }), null);
  assert.equal(await loadZhEntry(null, { loaders }), null);
});
