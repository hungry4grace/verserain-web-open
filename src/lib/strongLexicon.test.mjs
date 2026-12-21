// Run: node --test src/lib/strongLexicon.test.mjs（npm run test:lib 會跑到）
// Strong's 卡片的字典資料（src/data/strongsLexicon.he.js / .gr.js，scripts/word-bank/strongs-lexicon.mjs 產生）：
// 詞庫用到的每一個 Strong's 編號都要有那一筆、形狀要對，抽樣核對幾筆，以及載入器 loadLexicon / loadEntry。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadEntry, loadLexicon } from './strongLexicon.js';
import { WORD_STRONG } from '../data/bibleWords.strong.js';
import { LEXICON as HE } from '../data/strongsLexicon.he.js';
import { LEXICON as GR } from '../data/strongsLexicon.gr.js';

const KNOWN_POS = new Set(['Noun', 'Verb', 'Adjective', 'Adverb', 'Conjunction', 'Preposition', 'Pronoun', 'Article', 'Interjection', 'Particle', 'Suffix', 'Proper noun']);
const KEYS_HE = ['lemma', 'xlit', 'pron', 'pos', 'derivation', 'def', 'kjv'];
const KEYS_GR = ['lemma', 'xlit', 'pos', 'derivation', 'def', 'kjv'];

function checkEntry(id, e, keys) {
  assert.ok(e, `${id} missing`);
  assert.deepEqual(Object.keys(e), keys, `${id} keys`);
  assert.ok(e.lemma, `${id} lemma`);
  assert.ok(KNOWN_POS.has(e.pos), `${id} pos ${e.pos}`);
  assert.ok(e.def || e.kjv, `${id} has neither definition nor KJV`);
  for (const k of Object.keys(e)) assert.equal(typeof e[k], 'string', `${id}.${k}`); // pron is absent for Greek
  // Strong's own notation, not the JSON markers
  assert.ok(!/\[(idiom|phrase)\]/.test(e.kjv), `${id} kjv still has [idiom]/[phrase]`);
}

const REF_RE = /\b([HG])(\d{1,5})\b/g;
// 詞庫的編號，和這些詞的字源裡提到的編號（卡片上可以點過去的那些；希臘文的字源也會提到希伯來文 H03091，反之亦然）
const bankNeed = (lang) => new Set(Object.values(WORD_STRONG).map((s) => s[lang]).filter(Boolean));
const bankHe = bankNeed('he');
const bankGr = bankNeed('gr');
const refsFrom = (LEX, bank) => {
  const out = { H: new Set(), G: new Set() };
  for (const n of bank) { let m; REF_RE.lastIndex = 0; while ((m = REF_RE.exec(LEX[n]?.derivation || ''))) out[m[1]].add(Number(m[2])); }
  return out;
};
const r1 = refsFrom(HE, bankHe);
const r2 = refsFrom(GR, bankGr);
const refsH = new Set([...r1.H, ...r2.H]);
const refsG = new Set([...r1.G, ...r2.G]);

test('strongsLexicon：詞庫用到的每一個希伯來文編號都有那一筆；多出來的只有字源裡提到的編號', () => {
  const keys = new Set(Object.keys(HE).map(Number));
  for (const n of bankHe) { assert.ok(keys.has(n), `H${n} missing`); checkEntry(`H${n}`, HE[n], KEYS_HE); }
  assert.ok(keys.size > bankHe.size, 'the cross-references from the derivations are included too');
  for (const k of keys) assert.ok(bankHe.has(k) || refsH.has(k), `H${k} is neither a word-bank number nor cited by one`);
  // 字源提到的編號幾乎都有收進來（字典本身缺的那一兩筆除外，卡片會顯示找不到＋BibleHub 連結）
  const missing = [...refsH].filter((n) => !keys.has(n));
  assert.ok(missing.length <= 5, `cited but not included: ${missing.map((n) => `H${n}`).join(',')}`);
});

test('strongsLexicon：詞庫用到的每一個希臘文編號都有那一筆；多出來的只有字源裡提到的編號', () => {
  const keys = new Set(Object.keys(GR).map(Number));
  for (const n of bankGr) { assert.ok(keys.has(n), `G${n} missing`); checkEntry(`G${n}`, GR[n], KEYS_GR); }
  for (const k of keys) assert.ok(bankGr.has(k) || refsG.has(k), `G${k} is neither a word-bank number nor cited by one`);
  const missing = [...refsG].filter((n) => !keys.has(n));
  assert.ok(missing.length <= 5, `cited but not included: ${missing.map((n) => `G${n}`).join(',')}`);
});

test("strongsLexicon：抽樣核對幾筆（和 Strong's 字典／BibleHub 的 Lexical Summary 一致）", () => {
  assert.equal(HE[1].lemma, 'אָב'); // 父
  assert.equal(HE[1].xlit, 'ʼâb');
  assert.equal(HE[1].pron, 'awb');
  assert.equal(HE[1].pos, 'Noun');
  assert.equal(HE[1].derivation, 'a primitive word');
  assert.equal(HE[1].def, 'father, in a literal and immediate, or figurative and remote application');
  assert.ok(HE[1].kjv.startsWith('chief, (fore-) father(-less), X patrimony, principal'), HE[1].kjv); // [idiom] → X
  assert.equal(HE[935].lemma, 'בּוֹא'); // 來
  assert.equal(HE[935].pos, 'Verb');
  assert.equal(HE[935].pron, 'bo');
  assert.ok(HE[935].kjv.includes('+ besiege'), HE[935].kjv); // [phrase] → +
  assert.equal(HE[7585].lemma, 'שְׁאוֹל'); // 陰間
  assert.ok(HE[7585].derivation.includes('H7592'), HE[7585].derivation); // 字源裡的別筆編號留著（卡片上可以點）
  assert.equal(HE[3068].lemma, 'יְהֹוָה'); // 耶和華
  assert.equal(GR[2424].lemma, 'Ἰησοῦς'); // 耶穌（新約才有的詞：只有希臘文那一筆）
  assert.equal(GR[2424].pos, 'Noun');
  assert.equal(GR[2424].kjv, 'Jesus');
  assert.equal(GR[1577].lemma, 'ἐκκλησία'); // 教會
  assert.equal(GR[4102].lemma, 'πίστις'); // 信心
  assert.equal(GR[39].pos, 'Noun'); // ἅγιον：SBLGNT 把所有形態歸在 ἅγιος（G40）底下，詞性用詞庫那一列的詞性補
  assert.equal(GR[2048].def.startsWith('lonesome'), true, GR[2048].def); // 定義原本藏在字源裡，已拆出來
  assert.equal(GR[2048].derivation, 'of uncertain affinity');
  assert.equal(GR[3372].kjv, ''); // 字典缺 KJV 這一行：留空、卡片不顯示那一列
});

test('loadLexicon / loadEntry：希伯來文、希臘文各載一份，快取；找不到回 null；載入失敗回 null 而且下次再試', async () => {
  const a = await loadLexicon('he');
  const b = await loadLexicon('he');
  assert.ok(a && a[935], 'he lexicon loaded');
  assert.equal(a, b, 'same object the second time (cached)');
  const g = await loadLexicon('gr');
  assert.ok(g && g[2424], 'gr lexicon loaded');
  assert.equal(await loadLexicon('xx'), null, 'unknown language');
  const e1 = await loadEntry({ he: 935, gr: 4398 });
  assert.equal(e1.ref.id, 'H935');
  assert.equal(e1.entry.lemma, 'בּוֹא');
  const e2 = await loadEntry({ gr: 2424 });
  assert.equal(e2.ref.id, 'G2424');
  assert.equal(e2.entry.lemma, 'Ἰησοῦς');
  assert.deepEqual(await loadEntry(null), { ref: null, entry: null });
  // 注入的載入器：失敗一次 → null，下一次再試（沒有把失敗快取起來）。用一份新的模組（query string），
  // 快取是模組層級的，上面剛載過的希伯來文那份會擋住。
  const fresh = await import('./strongLexicon.js?retry=1');
  let calls = 0;
  const failing = { he: () => { calls += 1; return calls === 1 ? Promise.reject(new Error('offline')) : Promise.resolve({ LEXICON: { 935: { lemma: 'x' } } }); } };
  const c1 = await fresh.loadLexicon('he', failing);
  assert.equal(c1, null, 'first call fails → null');
  const c2 = await fresh.loadLexicon('he', failing);
  assert.equal(c2?.[935]?.lemma, 'x', 'second call retries and succeeds');
  assert.equal(calls, 2);
  const missing = await loadEntry({ he: 999999 });
  assert.equal(missing.ref.id, 'H999999');
  assert.equal(missing.entry, null, 'number not in the subset → entry null');
});
