#!/usr/bin/env node
// Replace the unpointed (modern-Hebrew paraphrase / HAC) verses of the
// non-parasha Hebrew topic sets with real pointed Scripture (OT → WLC,
// NT → Delitzsch DHNT), the same source the built-in sets use.
//
// Two modes, by set:
//  - own  (default): each verse's own reference drives the fetch; pointed
//    verses are left alone; verse counts and references never change.
//  - mirror: mutualized-economics-he is rebuilt verse-for-verse from its
//    Chinese twin (mutualized-economics) — its own references are partly
//    unparseable, one is mislabeled (Isa 38 → 58), and it is missing the
//    twin's last three verses.
//
// Only verses' text (mirror: also references/count) changes. Everything else
// — background, owner, title — is kept: the set is re-read from the server
// and written back whole.
//
// Usage:
//   node scripts/repoint-topic-hebrew.mjs              dry run → .topic-he-pointed.json
//   node scripts/repoint-topic-hebrew.mjs --publish

import fs from 'node:fs';
import path from 'node:path';
import { normalizeVerseReferenceKey } from '../src/lib/verseRef.js';
import { toShinkyodoVerse, toShinkaiVerse } from '../src/lib/jaVersification.js';
import { stripBollsMarkup } from '../src/lib/bibleTextMarkup.js';

const HERE = path.dirname(new URL(import.meta.url).pathname);
const HOST = 'https://verserain-party.verserain.workers.dev/parties/main/global-auth-db';
const PUBLISH = process.argv.includes('--publish');
const MAX_BYTES = 131072;
const HEADERS = {
  'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130 Safari/537.36',
  Origin: 'https://www.verserain.com',
  Referer: 'https://www.verserain.com/',
};
const OWNER = 'hungry4grace@gmail.com';

const OWN_SETS = [
  'custom-1788556838930',
  'dailyverses-covenant-cuv-traditional-he',
  'dailyverses-healing-cuv-traditional-he',
  'dailyverses-mercy-cuv-traditional-he',
  'dailyverses-pentecost-cuv-traditional-he',
  'dailyverses-praise-cuv-traditional-he',
  'dailyverses-word-of-god-cuv-traditional-he',
  'rain-verses-he',
  'topic-prayer-he',
];
const MIRROR = { he: 'mutualized-economics-he', cuv: 'mutualized-economics' };
// Hebrew book names for mirror mode (from the set's own references + the
// standard names for the three it was missing).
const BOOK_HE = {
  1: 'בראשית', 2: 'שמות', 3: 'ויקרא', 4: 'במדבר', 5: 'דברים', 19: 'תהילים', 20: 'משלי',
  23: 'ישעיהו', 39: 'מלאכי', 40: 'מתי', 42: 'לוקס', 43: 'יוחנן', 44: 'מעשי השליחים',
  46: 'קורינתים א', 47: 'קורינתים ב', 48: 'גלטים', 49: 'אפסים', 51: 'קולוסים',
  52: 'תסלוניקים א', 53: 'תסלוניקים ב', 54: 'טימותיאוס א', 55: 'טימותיאוס ב',
  59: 'יעקב', 60: 'פטרוס א', 61: 'פטרוס ב', 66: 'התגלות',
};

const sleep = (ms) => new Promise(r => setTimeout(r, ms));
async function fetchJson(url, attempt = 0, init = {}) {
  let res;
  try { res = await fetch(url, { ...init, headers: { ...HEADERS, ...(init.headers || {}) } }); }
  catch (e) { if (attempt < 5) { await sleep(1000 * 2 ** attempt); return fetchJson(url, attempt + 1, init); } throw e; }
  if ((res.status === 429 || res.status >= 500) && attempt < 5) { await sleep(1000 * 2 ** attempt); return fetchJson(url, attempt + 1, init); }
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return res.json();
}

const memo = new Map();
async function chapterVerses(book, chapter) {
  const slug = book <= 39 ? 'WLC' : 'DHNT';
  const key = `${slug}|${book}|${chapter}`;
  if (!memo.has(key)) {
    const rows = await fetchJson(`https://bolls.life/get-text/${slug}/${book}/${chapter}/`);
    await sleep(300);
    const map = {};
    for (const r of rows) map[r.verse] = stripBollsMarkup(r.text);
    memo.set(key, map);
  }
  return memo.get(key);
}

// 'book|ch:v' | 'book|ch:v-v' | 'book|ch:v,v' → pointed text. OT verse numbers
// are the app's standard (English) ones, mapped to Hebrew numbering first.
async function pointedText(key) {
  const m = String(key || '').match(/^(\d+)\|(\d+):([\d,]+(?:-[\d,]+)?)$/);
  if (!m) throw new Error(`can't read key ${key}`);
  const book = +m[1]; const ch = +m[2];
  const parts = [];
  for (const piece of m[3].split(',')) {
    const [a, b] = piece.split('-').map(Number);
    for (let v = a; v <= (b || a); v++) {
      // Delitzsch numbers 2 Cor 13 like 新改訳 (the blessing is 13:13).
      const [hc, hv] = book <= 39 ? toShinkyodoVerse(book, ch, v) : toShinkaiVerse(book, ch, v);
      const text = (await chapterVerses(book, hc))[hv];
      if (!text) throw new Error(`${book <= 39 ? 'WLC' : 'DHNT'} has no ${book} ${hc}:${hv}`);
      parts.push(text);
    }
  }
  return parts.join(' ');
}

const HEB = /[\u05D0-\u05EA]/u;
const POINT = /[\u05B0-\u05BC]/u;
const isUnpointed = (t) => HEB.test(t) && !POINT.test(t);

const list = await fetchJson(`${HOST}/custom-sets`);
const byId = new Map(list.map(s => [s.id, s]));
const out = [];
const problems = [];
const notes = [];
let replaced = 0;

for (const id of OWN_SETS) {
  const s = byId.get(id);
  if (!s) { problems.push(`${id}: not found`); continue; }
  const verses = [];
  for (let i = 0; i < s.verses.length; i++) {
    const v = s.verses[i];
    if (!isUnpointed(v.text || '')) { verses.push(v); continue; }
    const key = normalizeVerseReferenceKey(v.reference);
    try {
      const text = await pointedText(key);
      if (!POINT.test(text)) throw new Error('fetched text has no vowels');
      verses.push({ ...v, text });
      replaced++;
    } catch (e) { problems.push(`${id}[${i}] ${v.reference}: ${e.message}`); verses.push(v); }
  }
  const next = { ...s, verses };
  const bytes = Buffer.byteLength(JSON.stringify(next), 'utf8');
  if (bytes > MAX_BYTES) problems.push(`${id}: ${bytes} bytes > cap`);
  out.push(next);
  console.log(`  ${id}: ${verses.filter(v => POINT.test(v.text || '')).length}/${verses.length} pointed`);
}

// Mirror mode: rebuild verse-for-verse from the Chinese twin.
{
  const he = byId.get(MIRROR.he); const cuv = byId.get(MIRROR.cuv);
  if (he && cuv) {
    const verses = [];
    for (const cv of cuv.verses) {
      // 雅 alone prefix-matches 雅歌 in the app's reference parser; these are
      // all James (verified against the stored verse text).
      const ref = String(cv.reference || '').replace(/^雅([\s\d])/u, '雅各書$1');
      const key = normalizeVerseReferenceKey(ref);
      const m = String(key || '').match(/^(\d+)\|(\d+):([\d,]+(?:-[\d,]+)?)$/);
      if (!m) { problems.push(`${MIRROR.he}: can't read twin ref ${cv.reference}`); continue; }
      const text = await pointedText(key);
      if (!POINT.test(text)) throw new Error(`${cv.reference}: fetched text has no vowels`);
      const spec = m[3].replace(/^(\d+)-(\d+)$/, (x, a, b) => (a === b ? a : `${a}-${b}`));
      const reference = `${BOOK_HE[+m[1]] || cv.reference} ${m[2]}:${spec}`;
      verses.push({ id: `${MIRROR.he}-${String(verses.length + 1).padStart(3, '0')}`, reference, title: reference, text });
      replaced++;
    }
    const next = { ...he, verses };
    const bytes = Buffer.byteLength(JSON.stringify(next), 'utf8');
    if (bytes > MAX_BYTES) problems.push(`${MIRROR.he}: ${bytes} bytes > cap`);
    notes.push(`${MIRROR.he}: ${he.verses.length} → ${verses.length} verses (mirrored from ${MIRROR.cuv})`);
    out.push(next);
    console.log(`  ${MIRROR.he}: ${verses.length} verses (was ${he.verses.length})`);
  } else problems.push(`${MIRROR.he}: set or twin missing`);
}

// ── Reference fix: '雅 x:y' prefix-matches 雅歌 but every such verse is
// James (checked against the stored text) — rename to 雅各書 so pairing and
// lookups resolve to the right book. Reference/title only, texts untouched.
const AMBIG = /^雅([\s\d])/u;
for (const s of list) {
  const hits = (s.verses || []).filter(v => AMBIG.test(String(v.reference || '')));
  if (!hits.length) continue;
  const verses = s.verses.map(v => {
    if (!AMBIG.test(String(v.reference || ''))) return v;
    const reference = String(v.reference).replace(AMBIG, '雅各書$1');
    return { ...v, reference, title: v.title === v.reference ? reference : v.title };
  });
  out.push({ ...s, verses });
  notes.push(`${s.id}: ${hits.length} reference(s) 雅 → 雅各書`);
}

if (notes.length) { console.log(`\nNotes:`); notes.forEach(n => console.log('  ' + n)); }
if (problems.length) { console.error(`\n❌ ${problems.length} problem(s):`); problems.forEach(p => console.error('  ' + p)); }
fs.writeFileSync(path.join(HERE, '.topic-he-pointed.json'), JSON.stringify(out, null, 2));
console.log(`\n${replaced} verses replaced.`);

if (!PUBLISH) { console.log('Dry run — re-run with --publish.'); process.exit(problems.length ? 1 : 0); }
if (problems.length) { console.error('Refusing to publish with problems.'); process.exit(1); }

let done = 0;
for (const next of out) {
  const fresh = (await fetchJson(`${HOST}/custom-sets/get?ids=${encodeURIComponent(next.id)}`)).sets?.[0];
  if (!fresh) throw new Error(`${next.id} vanished`);
  if (JSON.stringify(fresh.verses.map(v => v.reference)) !== JSON.stringify(byId.get(next.id).verses.map(v => v.reference))) {
    console.error(`  skip ${next.id}: references changed on the server since the dry run`);
    continue;
  }
  const body = { ...fresh, verses: next.verses, adminEmail: OWNER };
  const res = await fetch(`${HOST}/custom-sets`, { method: 'POST', headers: { ...HEADERS, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) { console.error(`  ${next.id}: ${res.status} ${JSON.stringify(data)}`); process.exit(1); }
  done++; await sleep(200);
}
console.log(`✅ ${done}/${out.length} sets updated.`);
