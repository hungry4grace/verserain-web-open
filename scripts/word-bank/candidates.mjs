// List the most frequent content words of the Hebrew OT and Greek NT, with
// Strong's numbers and glosses, to guide writing scripts/word-bank/words.src.mjs.
// Usage: WORD_BANK_DATA=… node scripts/word-bank/candidates.mjs > candidates.tsv
import { greekDict, greekWords, hebrewDict, hebrewWords, stripGreek } from './sources.mjs';

const hd = hebrewDict();
const gd = greekDict();
const hCount = new Map();
const hPos = new Map();
for (const w of hebrewWords()) {
  hCount.set(w.strongs, (hCount.get(w.strongs) || 0) + 1);
  if (!hPos.has(w.strongs)) hPos.set(w.strongs, w.morph.slice(0, 2));
}
// Greek lemma → Strong's via the dictionary's lemma (accents removed).
const gByLemma = new Map();
for (const [k, v] of Object.entries(gd)) { const l = stripGreek(v.lemma); if (!gByLemma.has(l)) gByLemma.set(l, k); }
const gCount = new Map();
const gPos = new Map();
for (const w of greekWords()) {
  const k = gByLemma.get(stripGreek(w.lemma)) || `?${w.lemma}`;
  gCount.set(k, (gCount.get(k) || 0) + 1);
  if (!gPos.has(k)) gPos.set(k, w.pos.trim());
}
const rows = [];
for (const [k, n] of hCount) {
  const d = hd[k] || {};
  rows.push(['he', k, n, hPos.get(k), d.lemma || '', (d.kjv_def || '').slice(0, 70)]);
}
for (const [k, n] of gCount) {
  const d = gd[k] || {};
  rows.push(['gr', k, n, gPos.get(k), d.lemma || k, (d.kjv_def || '').slice(0, 70)]);
}
rows.sort((a, b) => b[2] - a[2]);
console.log(['lang', 'strongs', 'count', 'pos', 'lemma', 'kjv'].join('\t'));
for (const r of rows) console.log(r.join('\t'));
