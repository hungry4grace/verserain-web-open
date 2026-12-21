// Build the 聖經常見詞庫 (src/data/bibleWords.js) from the hand-written source
// list (scripts/word-bank/words.src.mjs) plus the open Bible data:
//   - Hebrew card text = the Strong's dictionary form (pointed) of the first H number
//   - heForms = the consonant-only spellings that really occur in WLC (prefixes removed)
//   - zhHans = OpenCC 繁→简 (zhHans in the source overrides)
//   - enForms = regular inflections + KJV forms (+ irregular forms from the source)
//   - rank = frequency in the original languages (OT Hebrew + NT Greek, each as a
//     share of its testament, so NT-only words like 恩典 still rank)
// and checks every word against the texts:
//   - alignment: in the verses where the Hebrew/Greek word occurs, how often the
//     和合本 has the Chinese and the KJV has the English
//   - duplicates within a language, and frequent original words not covered yet.
//
// Usage: WORD_BANK_DATA=… node scripts/word-bank/build.mjs [--write]
//   writes scripts/word-bank/out/report.json always; src/data/bibleWords.js with --write.
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import * as OpenCC from 'opencc-js';
import { cuvVerses, greekDict, greekWords, hebrewDict, hebrewWords, kjvVerses, stripGreek, stripHebrew } from './sources.mjs';
import { NAMES, WORDS } from './words.src.mjs';

const here = path.dirname(new URL(import.meta.url).pathname);
const toHans = OpenCC.Converter({ from: 'tw', to: 'cn' });

// ---------- verse keys ----------
const OSIS = ['Gen', 'Exod', 'Lev', 'Num', 'Deut', 'Josh', 'Judg', 'Ruth', '1Sam', '2Sam', '1Kgs', '2Kgs', '1Chr', '2Chr', 'Ezra', 'Neh', 'Esth', 'Job', 'Ps', 'Prov', 'Eccl', 'Song', 'Isa', 'Jer', 'Lam', 'Ezek', 'Dan', 'Hos', 'Joel', 'Amos', 'Obad', 'Jonah', 'Mic', 'Nah', 'Hab', 'Zeph', 'Hag', 'Zech', 'Mal'];
const osisBook = new Map(OSIS.map((b, i) => [b, i + 1]));
const keyOf = (b, c, v) => `${b}|${c}|${v}`;

// ---------- load ----------
const hd = hebrewDict();
const gd = greekDict();
const gByLemma = new Map();
for (const [k, v] of Object.entries(gd)) { const l = stripGreek(v.lemma); if (!gByLemma.has(l)) gByLemma.set(l, k); }

const hCount = new Map(); // H → count
const hVerses = new Map(); // H → Set(key)
const hForms = new Map(); // H → Map(form → count)
const hPos = new Map();
const formTotal = new Map(); // unpointed spelling → occurrences in WLC, whatever the word
let otTotal = 0;
for (const w of hebrewWords()) {
  const [bk, c, v] = w.ref.split('.');
  const key = keyOf(osisBook.get(bk), Number(c), Number(v));
  otTotal++;
  hCount.set(w.strongs, (hCount.get(w.strongs) || 0) + 1);
  if (!hVerses.has(w.strongs)) hVerses.set(w.strongs, new Set());
  hVerses.get(w.strongs).add(key);
  if (!hPos.has(w.strongs)) hPos.set(w.strongs, w.morph.slice(0, 2));
  const form = stripHebrew(w.surface).replace(/\s+/g, '');
  if (form) formTotal.set(form, (formTotal.get(form) || 0) + 1);
  if (form) {
    if (!hForms.has(w.strongs)) hForms.set(w.strongs, new Map());
    const m = hForms.get(w.strongs);
    m.set(form, (m.get(form) || 0) + 1);
  }
}
const gCount = new Map();
const gVerses = new Map();
const gPos = new Map();
let ntTotal = 0;
for (const w of greekWords()) {
  const k = gByLemma.get(stripGreek(w.lemma));
  ntTotal++;
  if (!k) continue;
  const book = 39 + Number(w.ref.slice(0, 2));
  const key = keyOf(book, Number(w.ref.slice(2, 4)), Number(w.ref.slice(4, 6)));
  gCount.set(k, (gCount.get(k) || 0) + 1);
  if (!gPos.has(k)) gPos.set(k, w.pos.trim());
  if (!gVerses.has(k)) gVerses.set(k, new Set());
  gVerses.get(k).add(key);
}
const cuv = new Map(cuvVerses().map((v) => [keyOf(v.book, v.chapter, v.verse), v.text]));
const kjv = new Map(kjvVerses().map((v) => [keyOf(v.book, v.chapter, v.verse), v.text]));
const cuvAll = [...cuv.values()].join('\n');
const kjvWords = new Map();
for (const t of kjv.values()) for (const w of t.toLowerCase().match(/[a-z]+(?:'[a-z]+)?/g) || []) kjvWords.set(w, (kjvWords.get(w) || 0) + 1);

// ---------- English forms ----------
const VOWEL = /[aeiou]/;
function regularForms(word, pos) {
  const w = word.toLowerCase();
  if (w.includes(' ')) return [w];
  const out = new Set([w]);
  const add = (x) => out.add(x);
  const sib = /(s|x|z|ch|sh)$/.test(w);
  const cy = /[^aeiou]y$/.test(w);
  if (pos === 'n') {
    add(sib ? w + 'es' : cy ? w.slice(0, -1) + 'ies' : w + 's');
  }
  if (pos === 'v') {
    add(sib ? w + 'es' : cy ? w.slice(0, -1) + 'ies' : w + 's');
    const stem = w.endsWith('e') ? w.slice(0, -1) : cy ? w.slice(0, -1) + 'i' : w;
    add(stem + 'ed'); add(stem + 'eth'); add(stem + 'est');
    add((w.endsWith('e') && !w.endsWith('ee') ? w.slice(0, -1) : w) + 'ing');
    // doubled consonant (sin → sinned, sinneth, sinning)
    if (/^[^aeiou]*[aeiou][^aeiouwxy]$/.test(w)) { const d = w + w.slice(-1); add(d + 'ed'); add(d + 'eth'); add(d + 'ing'); add(d + 'est'); }
  }
  if (pos === 'a' && VOWEL.test(w)) { /* adjectives: keep the base form only */ }
  return [...out];
}

// ---------- build entries ----------
function slug(s) { return s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''); }
const rows = [
  ...WORDS.map((r) => ({ r, cat: 'concept' })),
  ...NAMES.map((r) => ({ r, cat: 'name' })),
];
const entries = [];
const ids = new Set();
// For the frequency rank, each Strong's number counts once: for the first entry that
// lists it (the word it mainly means). Later entries that reuse it get no credit from it.
const owner = new Map();
rows.forEach(({ r }, i) => {
  for (const k of [...String(r[3] || '').split(','), ...String(r[4] || '').split(',')].map((x) => x.trim()).filter(Boolean)) if (!owner.has(k)) owner.set(k, i);
});
let rowIndex = -1;
for (const { r, cat } of rows) {
  rowIndex++;
  const [zhHant, en, pos, hList = '', gList = '', extra = {}] = r;
  const H = hList ? hList.split(',').map((s) => s.trim()).filter(Boolean) : [];
  const G = gList ? gList.split(',').map((s) => s.trim()).filter(Boolean) : [];
  let id = extra.id || slug(en) + (pos === 'v' && !/^to-/.test(slug(en)) ? '' : '');
  if (ids.has(id)) id = `${id}-${pos}`;
  if (ids.has(id)) throw new Error(`duplicate id ${id} (${zhHant} / ${en})`);
  ids.add(id);
  const hCnt = H.reduce((s, h) => s + (owner.get(h) === rowIndex ? hCount.get(h) || 0 : 0), 0);
  const gCnt = G.reduce((s, g) => s + (owner.get(g) === rowIndex ? gCount.get(g) || 0 : 0), 0);
  // Hebrew card text: explicit, else the dictionary form of the first H number.
  const he = extra.he || (H[0] && hd[H[0]] ? hd[H[0]].lemma : '');
  const heFormsMap = new Map();
  for (const h of H) for (const [f, n] of hForms.get(h) || []) heFormsMap.set(f, (heFormsMap.get(f) || 0) + n);
  if (extra.heForms) for (const f of extra.heForms) heFormsMap.set(stripHebrew(f), 1e6);
  // The card text counts as a spelling too, but only when it is not mostly another word
  // (עֵד "witness" is עד, which in WLC is nearly always עַד "until").
  if (he) {
    const f = stripHebrew(he).replace(/\s+/g, ' ');
    const own = heFormsMap.get(f) || 0;
    if (!H.length || f.includes(' ') || own / (formTotal.get(f) || 1) >= 0.6) heFormsMap.set(f, 1e6);
    else heFormsMap.delete(f);
  }
  // Unpointed Hebrew is ambiguous (בנו = "his son" or "they built"; אשר = "who" or
  // "blessed"): keep a spelling only where, in WLC, it is this word at least 60% of the
  // time. Hand-given forms (extra.heForms, the card text) are kept.
  const heForms = [...heFormsMap]
    .filter(([f, n]) => n >= 1e6 || n / (formTotal.get(f) || n) >= 0.6)
    .sort((a, b) => b[1] - a[1]).map(([f]) => f).filter((f) => f.length >= 2).slice(0, 16);
  const enForms = new Set();
  for (const e of [en, ...(extra.alt || [])]) {
    const base = e.toLowerCase();
    for (const f of regularForms(e, pos)) {
      const always = f === base || f.includes(' ') || /^(.*)(s|es|ies|ing)$/.test(f) && !/(eth|est)$/.test(f);
      if (always || kjvWords.has(f)) enForms.add(f);
    }
  }
  for (const f of extra.forms || []) enForms.add(f.toLowerCase());
  const enExact = extra.exact || [];
  const zhAlt = extra.zhAlt || [];
  entries.push({
    id, cat, pos,
    zhHant, zhHans: extra.zhHans || toHans(zhHant),
    zhAlt, zhAltHans: zhAlt.map((z) => toHans(z)),
    en, enForms: [...enForms], enExact,
    he, heForms,
    H, G,
    counts: { he: hCnt, gr: gCnt, zh: countSub(cuvAll, [zhHant, ...zhAlt]), en: [...enForms].reduce((s, f) => s + (kjvWords.get(f) || 0), 0) + enExact.length },
    score: hCnt / otTotal + gCnt / ntTotal,
    note: extra.note || '',
  });
}
function countSub(text, words) {
  let n = 0;
  for (const w of words) { if (!w) continue; let i = -1; while ((i = text.indexOf(w, i + 1)) !== -1) n++; }
  return n;
}

// ---------- checks ----------
function alignment(e) {
  const verses = new Set();
  for (const h of e.H) for (const k of hVerses.get(h) || []) verses.add(k);
  for (const g of e.G) for (const k of gVerses.get(g) || []) verses.add(k);
  if (!verses.size) return { n: 0, zh: null, en: null };
  let zh = 0, en = 0, n = 0;
  const enRe = new RegExp(`\\b(${e.enForms.map((f) => f.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})\\b`, 'i');
  for (const k of verses) {
    const c = cuv.get(k); const t = kjv.get(k);
    if (!c || !t) continue;
    n++;
    if ([e.zhHant, ...e.zhAlt].some((z) => c.includes(z))) zh++;
    if (enRe.test(t) || e.enExact.some((x) => new RegExp(`\\b${x}\\b`, 'i').test(t))) en++;
  }
  return { n, zh: n ? zh / n : null, en: n ? en / n : null };
}
const problems = [];
for (const e of entries) {
  e.align = alignment(e);
  const flags = [];
  if (!e.H.length && !e.G.length) flags.push('no-strongs');
  for (const h of e.H) if (!hd[h]) flags.push(`bad ${h}`);
  for (const g of e.G) if (!gd[g]) flags.push(`bad ${g}`);
  if (!e.he) flags.push('no-hebrew');
  if (e.counts.zh === 0) flags.push('zh-not-in-cuv');
  if (e.counts.en === 0) flags.push('en-not-in-kjv');
  if (e.align.n >= 5 && e.align.zh !== null && e.align.zh < 0.25) flags.push(`zh-align ${(e.align.zh * 100).toFixed(0)}%`);
  if (e.align.n >= 5 && e.align.en !== null && e.align.en < 0.25) flags.push(`en-align ${(e.align.en * 100).toFixed(0)}%`);
  e.flags = flags;
  if (flags.length) problems.push(`${e.zhHant}/${e.en}: ${flags.join(', ')}`);
}
function dupes(field) {
  const seen = new Map();
  const out = [];
  for (const e of entries) {
    const v = String(e[field] || '').toLowerCase();
    if (!v) continue;
    if (seen.has(v)) out.push(`${field} "${e[field]}": ${seen.get(v)} & ${e.id}`); else seen.set(v, e.id);
  }
  return out;
}
const dup = [...dupes('zhHant'), ...dupes('zhHans'), ...dupes('en'), ...dupes('he'), ...dupes('id')];
// Frequent content words in the originals not covered by any entry.
const coveredH = new Set(entries.flatMap((e) => e.H));
const coveredG = new Set(entries.flatMap((e) => e.G));
const gapsH = [...hCount].filter(([h, n]) => n >= 28 && !coveredH.has(h) && /^(Nc|V|A)/.test(hPos.get(h) || '')).sort((a, b) => b[1] - a[1]).map(([h, n]) => `${h} ${n} ${hd[h]?.lemma} ${(hd[h]?.kjv_def || '').slice(0, 50)}`);
const gapsG = [...gCount].filter(([g, n]) => n >= 14 && !coveredG.has(g) && /^(N-|V-|A-)/.test(gPos.get(g) || "")).sort((a, b) => b[1] - a[1]).map(([g, n]) => `${g} ${n} ${gd[g]?.lemma} ${(gd[g]?.kjv_def || '').slice(0, 50)}`);

entries.sort((a, b) => b.score - a.score);
entries.forEach((e, i) => { e.rank = i + 1; });

const outDir = path.join(here, 'out');
fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(path.join(outDir, 'report.json'), JSON.stringify({ total: entries.length, concepts: entries.filter((e) => e.cat === 'concept').length, names: entries.filter((e) => e.cat === 'name').length, problems, dup, gapsH, gapsG, entries }, null, 1));
console.log(`entries ${entries.length} (concepts ${entries.filter((e) => e.cat === 'concept').length}, names ${entries.filter((e) => e.cat === 'name').length})`);
console.log(`problems ${problems.length}, duplicates ${dup.length}, uncovered frequent Hebrew ${gapsH.length}, Greek ${gapsG.length}`);

if (process.argv.includes('--write')) {
  const slim = entries.map((e) => {
    const o = { id: e.id, rank: e.rank, cat: e.cat, pos: e.pos, zhHant: e.zhHant, zhHans: e.zhHans, en: e.en, enForms: e.enForms, he: e.he, heForms: e.heForms };
    if (e.enExact.length) o.enExact = e.enExact;
    if (e.zhAlt.length) { o.zhAlt = e.zhAlt; o.zhAltHans = e.zhAltHans; }
    return o;
  });
  const file = path.resolve(here, '../../src/data/bibleWords.js');
  fs.writeFileSync(file, `// 聖經常見詞庫 — GENERATED by scripts/word-bank/build.mjs from
// scripts/word-bank/words.src.mjs. Do not edit by hand; edit the source and rebuild.
//
// Each entry: id, rank (1 = most frequent in the Hebrew OT + Greek NT), cat
// ('concept' | 'name'), pos, zhHant/zhHans (和合本 wording), en (card text) +
// enForms (whole-word forms to find it in KJV/ESV/NIV), he (pointed dictionary
// form, card text) + heForms (consonant-only spellings found in WLC/Delitzsch).
export const BIBLE_WORDS = ${JSON.stringify(slim)};
`);
  console.log(`wrote ${file}`);
}
