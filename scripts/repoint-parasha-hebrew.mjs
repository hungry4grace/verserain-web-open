#!/usr/bin/env node
// Swap the Hebrew text of the published weekly Torah sets (parasha-*-he) from
// HAC (no vowels) to WLC (pointed: niqqud kept, cantillation removed — the
// same cleanup the app applies, see plainPointedHebrew in bibleTextMarkup.js).
//
// Only `verses[i].text` (and, at four Masoretic chapter seams, the reference)
// changes. Everything else on the stored set — background image, music,
// owner, title — is kept, because the set is re-read from the server and
// written back whole (POST /custom-sets replaces the stored document).
//
// Which verses: each Hebrew entry takes the verse range of its Chinese twin
// (parasha-<key>-<kind>, same index), which uses the app's standard (English /
// CUV) numbering. Each verse is mapped to Hebrew numbering (toHebrewBibleKey's
// table) before reading WLC, so the Hebrew line says exactly what the Chinese
// line under it says — including at seams like 申 22:30 = Heb 23:1, where HAC
// had silently dropped or shifted verses.
//
// Usage:
//   node scripts/repoint-parasha-hebrew.mjs                dry run → .parasha-he-pointed.json
//   node scripts/repoint-parasha-hebrew.mjs --only=vayelech
//   node scripts/repoint-parasha-hebrew.mjs --publish      write back to the server

import fs from 'node:fs';
import path from 'node:path';
import { normalizeVerseReferenceKey } from '../src/lib/verseRef.js';
import { toShinkyodoVerse } from '../src/lib/jaVersification.js';
import { stripBollsMarkup } from '../src/lib/bibleTextMarkup.js';

const HERE = path.dirname(new URL(import.meta.url).pathname);
const HOST = 'https://verserain-party.verserain.workers.dev/parties/main/global-auth-db';
const PUBLISH = process.argv.includes('--publish');
const ONLY = (process.argv.find(a => a.startsWith('--only=')) || '').split('=')[1] || null;
const MAX_BYTES = 131072;
// Cloudflare rejects requests without a browser UA (error 1010).
const HEADERS = {
  'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130 Safari/537.36',
  Origin: 'https://www.verserain.com',
  Referer: 'https://www.verserain.com/',
};
const OWNER = 'hungry4grace@gmail.com';

const sleep = (ms) => new Promise(r => setTimeout(r, ms));
async function fetchJson(url, attempt = 0, init = {}) {
  let res;
  try { res = await fetch(url, { ...init, headers: { ...HEADERS, ...(init.headers || {}) } }); }
  catch (e) { if (attempt < 5) { await sleep(1000 * 2 ** attempt); return fetchJson(url, attempt + 1, init); } throw e; }
  if ((res.status === 429 || res.status >= 500) && attempt < 5) {
    await sleep(1000 * 2 ** attempt);
    return fetchJson(url, attempt + 1, init);
  }
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return res.json();
}

const memo = new Map();
async function wlcChapter(book, chapter) {
  const key = `${book}|${chapter}`;
  if (!memo.has(key)) {
    const rows = await fetchJson(`https://bolls.life/get-text/WLC/${book}/${chapter}/`);
    await sleep(300);
    const map = {};
    for (const r of rows) map[r.verse] = stripBollsMarkup(r.text);
    memo.set(key, map);
  }
  return memo.get(key);
}

const cunpMemo = new Map();
async function cunpLastVerse(book, chapter) {
  const key = `${book}|${chapter}`;
  if (!cunpMemo.has(key)) {
    const rows = await fetchJson(`https://bolls.life/get-text/CUNP/${book}/${chapter}/`);
    await sleep(300);
    cunpMemo.set(key, Math.max(...rows.map(r => r.verse)));
  }
  return cunpMemo.get(key);
}
const extendedNotes = [];
let used = []; // Hebrew [chapter, verse] read for the current set

const HEB = /[\u05D0-\u05EA]/u;
const POINT = /[\u05B0-\u05BC]/u;
const words = (t) => String(t || '').split(/[\s\u05BE]+/u).filter(w => HEB.test(w)).length;

async function getSets(ids) {
  const out = [];
  for (let i = 0; i < ids.length; i += 8) {
    const data = await fetchJson(`${HOST}/custom-sets/get?ids=${ids.slice(i, i + 8).map(encodeURIComponent).join(',')}`);
    out.push(...(data.sets || []));
  }
  return out;
}

// One Hebrew entry rebuilt from its Chinese twin's range.
async function pointedEntry(heVerse, cuvVerse) {
  const key = normalizeVerseReferenceKey(cuvVerse.reference);
  const m = String(key || '').match(/^(\d+)\|(\d+):(\d+)(?:-(\d+))?$/);
  if (!m) throw new Error(`can't read reference ${cuvVerse.reference}`);
  const book = +m[1]; const ch = +m[2]; const from = +m[3]; const to = +(m[4] || m[3]);
  const parts = [];
  for (let v = from; v <= to; v++) {
    const [hc, hv] = toShinkyodoVerse(book, ch, v);
    const text = (await wlcChapter(book, hc))[hv];
    if (!text) throw new Error(`WLC has no ${book} ${hc}:${hv} (= ${ch}:${v})`);
    parts.push(text); used.push([hc, hv]);
  }
  // 和合本 sometimes prints two verses as one at a chapter's end (申 13:17 holds
  // English 13:17–18). When this entry runs to the end of its 和合本 chapter,
  // also take any Hebrew verses left before the next chapter starts, so the
  // Hebrew line isn't missing the sentence the Chinese line has.
  let extra = 0;
  if (m[4] && to === (await cunpLastVerse(book, ch))) {
    const [hc, hv] = toShinkyodoVerse(book, ch, to);
    const [nc, nv] = toShinkyodoVerse(book, ch + 1, 1);
    const map = await wlcChapter(book, hc);
    for (let v = hv + 1; map[v] && !(nc === hc && nv === v); v++) { parts.push(map[v]); used.push([hc, v]); extra++; }
  }
  if (extra) extendedNotes.push(`${cuvVerse.reference}: +${extra} Hebrew verse(s) 和合本 folds into its last verse`);
  // Keep the Hebrew book name; take the numbers from the Chinese twin.
  const heKey = normalizeVerseReferenceKey(heVerse.reference);
  const bookName = String(heVerse.reference).replace(/\s+\d+:\d+(?:-\d+)?\s*$/, '');
  const reference = heKey === key ? heVerse.reference : `${bookName} ${ch}:${from === to ? from : `${from}-${to}`}`;
  return {
    ...heVerse,
    reference,
    title: heVerse.title === heVerse.reference ? reference : heVerse.title,
    text: parts.join(' '),
  };
}

const list = await fetchJson(`${HOST}/custom-sets`);
const heIds = list
  .filter(s => /^parasha-.+-he$/.test(s.id) && s.language === 'he')
  .map(s => s.id)
  .filter(id => !ONLY || id.startsWith(`parasha-${ONLY}-`))
  .sort();
console.log(`${heIds.length} Hebrew parasha sets`);

const byId = new Map(list.map(s => [s.id, s]));
const out = [];
const problems = [];
const notes = [];
for (const id of heIds) {
  const he = byId.get(id);
  const cuv = byId.get(id.replace(/-he$/, ''));
  if (!cuv || (cuv.verses || []).length !== (he.verses || []).length) {
    problems.push(`${id}: Chinese twin missing or a different length`);
    continue;
  }
  try {
    const verses = [];
    used = [];
    for (let i = 0; i < he.verses.length; i++) {
      const nv = await pointedEntry(he.verses[i], cuv.verses[i]);
      const before = words(he.verses[i].text); const after = words(nv.text);
      if (nv.reference !== he.verses[i].reference) notes.push(`${id}[${i}] ${he.verses[i].reference} → ${nv.reference}`);
      if (before && Math.abs(after - before) / before > 0.06) notes.push(`${id}[${i}] ${nv.reference}: ${before} → ${after} words`);
      if (!POINT.test(nv.text)) problems.push(`${id}[${i}]: still no vowels`);
      verses.push(nv);
    }
    // Full text: the Hebrew verses read must run without a gap or repeat.
    if (id.includes('-full-')) {
      const seen = new Set(used.map(([c, v]) => `${c}:${v}`));
      if (seen.size !== used.length) problems.push(`${id}: a Hebrew verse is used twice`);
      const byCh = {};
      for (const [c, v] of used) (byCh[c] ||= []).push(v);
      for (const [c, vs] of Object.entries(byCh)) {
        const lo = Math.min(...vs); const hi = Math.max(...vs);
        if (hi - lo + 1 !== new Set(vs).size) problems.push(`${id}: gap in Hebrew chapter ${c} (${lo}-${hi})`);
      }
    }
    const next = { ...he, verses };
    const bytes = Buffer.byteLength(JSON.stringify(next), 'utf8');
    if (bytes > MAX_BYTES) problems.push(`${id}: ${bytes} bytes > cap`);
    out.push(next);
    console.log(`  ${id}: ${verses.length} entries, ${(bytes / 1024).toFixed(1)} KB`);
  } catch (e) {
    problems.push(`${id}: ${e.message}`);
  }
}

if (notes.length) { console.log(`\nNotes (${notes.length}):`); notes.forEach(n => console.log('  ' + n)); }
if (extendedNotes.length) { console.log(`\nFolded verses (${extendedNotes.length}):`); [...new Set(extendedNotes)].forEach(n => console.log('  ' + n)); }
if (problems.length) { console.error(`\n❌ ${problems.length} problem(s):`); problems.forEach(p => console.error('  ' + p)); }
fs.writeFileSync(path.join(HERE, '.parasha-he-pointed.json'), JSON.stringify(out, null, 2));

if (!PUBLISH) { console.log('\nDry run — re-run with --publish.'); process.exit(problems.length ? 1 : 0); }
if (problems.length) { console.error('Refusing to publish with problems.'); process.exit(1); }

// Write back: re-read each set right before writing so nothing edited since
// the dry run (a new background, a title fix) is thrown away.
let done = 0;
for (const next of out) {
  const [fresh] = await getSets([next.id]);
  if (!fresh) throw new Error(`${next.id} vanished`);
  const sameVerses = JSON.stringify((fresh.verses || []).map(v => v.reference)) === JSON.stringify(byId.get(next.id).verses.map(v => v.reference));
  if (!sameVerses) { console.error(`  skip ${next.id}: changed on the server since the dry run`); continue; }
  const body = { ...fresh, verses: next.verses, adminEmail: OWNER };
  const res = await fetch(`${HOST}/custom-sets`, { method: 'POST', headers: { ...HEADERS, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) { console.error(`  ${next.id}: ${res.status} ${JSON.stringify(data)}`); process.exit(1); }
  done++;
  await sleep(200);
}
console.log(`✅ ${done}/${out.length} sets updated.`);
