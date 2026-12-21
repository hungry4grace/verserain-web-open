// Build src/data/strongsLexicon.he.js and src/data/strongsLexicon.gr.js — the Strong's
// dictionary entry behind every Strong's number the 聖經常見詞庫 uses — for the 字卡遊戲's
// Strong's card (tap the red dot on a Hebrew / English card → the card shows the entry, no
// need to leave the page; 瑞爸 2026-12-07 chose open data over scraping BibleHub).
//
// Sources (open; fetched by scripts/word-bank/fetch-sources.sh into WORD_BANK_DATA):
//   strongs-hebrew.js / strongs-greek.js   openscriptures/strongs — James Strong's dictionary
//                                          (1890 / 1894, public domain; JSON © Open Scriptures, CC-BY-SA)
//   wlc/*.xml, sblgnt/*.txt                 openscriptures/morphhb, morphgnt/sblgnt — morphology, only to
//                                          count the part of speech of each Strong's number (Strong has no POS field)
// What the card shows (the same fields as BibleHub's "Lexical Summary", minus the NASB line, which
// only BibleHub has): lemma (原文詞形), transliteration (音譯), pronunciation (發音, Hebrew only),
// part of speech (詞性), derivation (字源), Strong's definition (釋義), KJV renderings (KJV 譯法).
//
// Usage: WORD_BANK_DATA=… node scripts/word-bank/strongs-lexicon.mjs [--write]
//   prints a report always; --write also (re)writes the two data files.
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { greekDict, greekWords, hebrewDict, hebrewWords, stripGreek } from './sources.mjs';
import { WORD_STRONG } from '../../src/data/bibleWords.strong.js';

const here = path.dirname(new URL(import.meta.url).pathname);
const outDir = path.resolve(here, '../../src/data');
const write = process.argv.includes('--write');

const HE_POS = { V: 'Verb', N: 'Noun', A: 'Adjective', D: 'Adverb', C: 'Conjunction', P: 'Preposition', R: 'Pronoun', T: 'Article', S: 'Suffix', M: 'Particle' };
const GR_POS = { V: 'Verb', N: 'Noun', A: 'Adjective', D: 'Adverb', C: 'Conjunction', P: 'Preposition', R: 'Pronoun', T: 'Article', I: 'Interjection', X: 'Particle', M: 'Particle' };

// needed Strong's numbers, per language: the word bank's numbers plus every number those entries
// mention in their derivation (level 1), so the cross-reference buttons on the card (H7592 → that entry)
// almost always resolve inside the app instead of showing 找不到.
const need = { he: new Set(), gr: new Set() };
for (const s of Object.values(WORD_STRONG)) { if (s.he) need.he.add(Number(s.he)); if (s.gr) need.gr.add(Number(s.gr)); }
const REF_RE = /\b([HG])(\d{1,5})\b/g;
const refsOf = (text) => { const out = { H: new Set(), G: new Set() }; let m; REF_RE.lastIndex = 0; while ((m = REF_RE.exec(String(text || '')))) out[m[1]].add(Number(m[2])); return out; };
{
  const hd0 = hebrewDict(); const gd0 = greekDict();
  const level1 = { he: new Set(), gr: new Set() };
  // A Hebrew entry's derivation cites H numbers, a Greek entry's cites G numbers and often the Hebrew word it came from
  // ("of Hebrew origin (H03091)"): take every reference, in both languages, when the dictionary has that entry.
  for (const n of need.he) { const r = refsOf(hd0[`H${n}`]?.derivation); for (const k of r.H) if (hd0[`H${k}`]) level1.he.add(k); for (const k of r.G) if (gd0[`G${k}`]) level1.gr.add(k); }
  for (const n of need.gr) { const r = refsOf(gd0[`G${n}`]?.derivation); for (const k of r.H) if (hd0[`H${k}`]) level1.he.add(k); for (const k of r.G) if (gd0[`G${k}`]) level1.gr.add(k); }
  const before = need.he.size + need.gr.size;
  for (const k of level1.he) need.he.add(k);
  for (const k of level1.gr) need.gr.add(k);
  console.log(`bank numbers ${before} · + cross-references from their derivations ${need.he.size + need.gr.size - before} → he ${need.he.size} · gr ${need.gr.size}`);
}

// Strong's own notation for the KJV line: X = idiom, + = phrase (the JSON spells them [idiom] / [phrase]).
const kjvClean = (s) => String(s || '').replace(/\[idiom\]\s*/g, 'X ').replace(/\[phrase\]\s*/g, '+ ').replace(/\s+/g, ' ').trim().replace(/\.$/, '').trim();
const derivClean = (s) => String(s || '').replace(/\s+/g, ' ').trim().replace(/;\s*$/, '').trim();
// A few Greek entries (G1122, G1848, G2048, G2537, G5184) carry their definition inside the derivation
// after the "; " ("of uncertain affinity; lonesome, i.e. waste"): split it out so the card has both rows.
const splitDeriv = (e) => {
  if (e.def) return e;
  const semi = /^(.+?);\s+(.+)$/.exec(e.derivation);
  if (semi) return { ...e, derivation: semi[1].trim(), def: semi[2].trim() };
  const dot = /^(.+?)\.\s+([a-z].+)$/.exec(e.derivation);
  if (dot) return { ...e, derivation: dot[1].trim(), def: dot[2].trim() };
  return e;
};

// ---------- part of speech, counted from the morphology ----------
function hebrewPosCounts() {
  const counts = new Map(); // number → Map(letter → n)
  for (const w of hebrewWords()) {
    const n = Number(String(w.strongs).replace(/^H/, ''));
    const letter = String(w.morph || '').charAt(0);
    if (!n || !letter) continue;
    if (!counts.has(n)) counts.set(n, new Map());
    const m = counts.get(n);
    m.set(letter, (m.get(letter) || 0) + 1);
  }
  return counts;
}
function greekPosCounts() {
  const byLemma = new Map(); // normalized lemma → Strong key (first wins, as build.mjs does)
  for (const [k, v] of Object.entries(greekDict())) { const l = stripGreek(v.lemma); if (!byLemma.has(l)) byLemma.set(l, k); }
  const counts = new Map();
  for (const w of greekWords()) {
    const key = byLemma.get(stripGreek(w.lemma));
    if (!key) continue;
    const n = Number(String(key).replace(/^G/, ''));
    const letter = String(w.pos || '').charAt(0);
    if (!n || !letter) continue;
    if (!counts.has(n)) counts.set(n, new Map());
    const m = counts.get(n);
    m.set(letter, (m.get(letter) || 0) + 1);
  }
  return counts;
}
const topPos = (m, labels) => {
  if (!m) return null;
  const best = [...m.entries()].sort((a, b) => b[1] - a[1])[0];
  return best && labels[best[0]] ? labels[best[0]] : null;
};
// Fallback when the morphology has no occurrence under this number (the openscriptures Greek
// dictionary sometimes headings a word with an inflected form — G39 is listed as ἅγιον, while
// SBLGNT lemmatizes every form under ἅγιος, G40): take the part of speech of the word-bank rows
// that list this number (n noun · v verb · a adjective · name proper noun).
const BANK_POS = { n: 'Noun', v: 'Verb', a: 'Adjective', name: 'Proper noun' };
const bankPos = (lang, n, bank) => {
  const counts = new Map();
  for (const w of bank) { if ((WORD_STRONG[w.id] || {})[lang] === n && BANK_POS[w.pos]) counts.set(BANK_POS[w.pos], (counts.get(BANK_POS[w.pos]) || 0) + 1); }
  return [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] || null;
};

// ---------- entries ----------
const hd = hebrewDict();
const gd = greekDict();
const hePos = hebrewPosCounts();
const grPos = greekPosCounts();
const { BIBLE_WORDS } = await import('../../src/data/bibleWords.js');

const problems = [];
const warnings = [];
const he = {};
let heNoPos = 0;
for (const n of [...need.he].sort((a, b) => a - b)) {
  const d = hd[`H${n}`];
  if (!d) { problems.push(`H${n}: not in the Hebrew dictionary`); continue; }
  const pos = topPos(hePos.get(n), HE_POS) || bankPos('he', n, BIBLE_WORDS);
  if (!pos) heNoPos += 1;
  he[n] = {
    lemma: String(d.lemma || '').trim(), xlit: String(d.xlit || '').trim(), pron: String(d.pron || '').trim(),
    pos, derivation: derivClean(d.derivation), def: String(d.strongs_def || '').trim(), kjv: kjvClean(d.kjv_def),
  };
  if (!he[n].lemma) problems.push(`H${n}: empty lemma`);
  for (const k of ['def', 'kjv']) if (!he[n][k]) warnings.push(`H${n}: empty ${k} (the card hides that row)`);
}
const gr = {};
let grNoPos = 0;
for (const n of [...need.gr].sort((a, b) => a - b)) {
  const d = gd[`G${n}`];
  if (!d) { problems.push(`G${n}: not in the Greek dictionary`); continue; }
  const pos = topPos(grPos.get(n), GR_POS) || bankPos('gr', n, BIBLE_WORDS);
  if (!pos) grNoPos += 1;
  gr[n] = splitDeriv({
    lemma: String(d.lemma || '').trim(), xlit: String(d.translit || '').trim(),
    pos, derivation: derivClean(d.derivation), def: String(d.strongs_def || '').trim(), kjv: kjvClean(d.kjv_def),
  });
  if (!gr[n].lemma) problems.push(`G${n}: empty lemma`);
  for (const k of ['def', 'kjv']) if (!gr[n][k]) warnings.push(`G${n}: empty ${k} (the card hides that row)`);
}

const header = (lang, name, year) => `// Strong's ${name} dictionary entries (${name === 'Hebrew' ? 'H' : 'G'} numbers the 聖經常見詞庫 uses, plus the entries their derivations cite) —
// GENERATED by scripts/word-bank/strongs-lexicon.mjs from openscriptures/strongs
// (James Strong, ${year}, public domain; JSON © Open Scriptures, CC-BY-SA). Do not edit by hand.
//
// LEXICON[<number>] = { lemma 原文詞形, xlit 音譯,${lang === 'he' ? ' pron 發音,' : ''} pos 詞性 (counted from the
// ${name === 'Hebrew' ? 'WLC' : 'SBLGNT'} morphology), derivation 字源, def Strong's definition 釋義, kjv KJV 譯法
// (X = idiom, + = phrase, Strong's own notation) }. Shown by the 字卡遊戲 Strong's card (src/game/StrongCard.jsx).
export const LEXICON = `;
const srcOf = (lang, obj) => header(lang, lang === 'he' ? 'Hebrew' : 'Greek', lang === 'he' ? 1894 : 1890) + `${JSON.stringify(obj)};\n`;

console.log(`needed: he ${need.he.size} · gr ${need.gr.size}`);
console.log(`entries: he ${Object.keys(he).length} (no pos ${heNoPos}) · gr ${Object.keys(gr).length} (no pos ${grNoPos})`);
const heSrc = srcOf('he', he); const grSrc = srcOf('gr', gr);
console.log(`bytes: he ${heSrc.length} · gr ${grSrc.length}`);
const noPos = (o) => Object.entries(o).filter(([, e]) => !e.pos).map(([n]) => n);
if (heNoPos) console.log('hebrew without pos:', noPos(he).slice(0, 30).join(','));
if (grNoPos) console.log('greek without pos:', noPos(gr).slice(0, 30).join(','));
if (problems.length) { console.log('PROBLEMS:'); for (const p of problems) console.log('  ' + p); process.exit(1); }
if (warnings.length) { console.log(`warnings (${warnings.length}):`); for (const w of warnings) console.log('  ' + w); }
if (write) {
  fs.writeFileSync(path.join(outDir, 'strongsLexicon.he.js'), heSrc);
  fs.writeFileSync(path.join(outDir, 'strongsLexicon.gr.js'), grSrc);
  console.log(`wrote ${path.relative(process.cwd(), outDir)}/strongsLexicon.he.js and .gr.js`);
} else console.log('(dry run — pass --write to write the two files)');
