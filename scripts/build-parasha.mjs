#!/usr/bin/env node
// Build & publish the weekly Torah portions (妥拉 / Parashat HaShavua) as
// VerseRain verse sets. For each of the 54 portions it emits FOUR sets —
// full-text + key-verses, each in Traditional Chinese (CUNP) and Hebrew (WLC):
//
//   parasha-<key>-full      (cuv)   parasha-<key>-full-he   (he)
//   parasha-<key>-key       (cuv)   parasha-<key>-key-he    (he)
//
// The cuv id has no language suffix and the he id is `<cuvId>-he`, so the app's
// bilingual pairing (`<primaryId>-<secondaryVersion>`) resolves he as the
// Hebrew companion of each Chinese set.
//
// Verse text comes from bolls.life (same source the topic-set builders use):
//   cuv → CUNP,  he → WLC (pointed Masoretic text; all Torah books are id ≤ 39).
//
// NOTE: --publish REPLACES each stored set, dropping a background image or
// music added in the app since. To refresh only the Hebrew text of published
// sets, use scripts/repoint-parasha-hebrew.mjs instead (it keeps every other
// field and lines each Hebrew entry up with its Chinese twin verse by verse).
//
// Ranges in src/data/parashiyot.js use STANDARD (CUV) numbering. For each
// chapter we fetch the whole chapter and take verses by number; the OPEN end of
// a boundary chapter uses that version's own last verse, so only the two
// trimmed boundary verses rely on the stored number. Where Hebrew (HAC) numbers
// a seam differently (e.g. Gen 31:55 = Heb 32:1), the trimmed verse may be
// missing — every miss is reported so it can be reviewed before publishing.
//
// Usage:
//   node scripts/build-parasha.mjs                 dry run → .parasha.json
//   node scripts/build-parasha.mjs --only=bereshit  just one portion (dry run)
//   node scripts/build-parasha.mjs --kind=key       only the key-verse sets
//   node scripts/build-parasha.mjs --publish        POST all sets to PartyKit
//
// NOTE: bolls.life must be reachable from where this runs (it is blocked on
// some CI/sandbox egress policies). Run it locally or on a host that allows it.

import fs from 'node:fs';
import path from 'node:path';
import { stripBollsMarkup } from '../src/lib/bibleTextMarkup.js';
import { PARASHIYOT, TORAH_BOOK_ZH, TORAH_BOOK_HE, formatParashaRange, TORAH_BOOK_ZH_SHORT, PARASHA_ZH_TITLE } from '../src/data/parashiyot.js';

const HERE = path.dirname(new URL(import.meta.url).pathname);
const HOST = 'https://verserain-party.verserain.workers.dev/parties/main/global-auth-db';
const PUBLISH = process.argv.includes('--publish');
const ONLY = (process.argv.find(a => a.startsWith('--only=')) || '').split('=')[1] || null;
const KIND = (process.argv.find(a => a.startsWith('--kind=')) || '').split('=')[1] || null; // 'full' | 'key'
const MAX_BYTES = 131072; // Cloudflare Durable Object per-value cap (see party server).

// ── Language configs ───────────────────────────────────────────────────────
const LANGS = {
  cuv: { lang: 'cuv', slug: () => 'CUNP', books: TORAH_BOOK_ZH },
  he:  { lang: 'he',  slug: (book) => (book <= 39 ? 'WLC' : 'DHNT'), books: TORAH_BOOK_HE },
};

// ── Fetch helpers (memoized per slug|book|chapter) ─────────────────────────
const memo = new Map();
async function fetchJson(url, attempt = 0) {
  const res = await fetch(url);
  // bolls.life rate-limits bulk fetches with 429 — back off and retry.
  if ((res.status === 429 || res.status >= 500) && attempt < 5) {
    const wait = 1000 * 2 ** attempt; // 1s, 2s, 4s, 8s, 16s
    console.log(`    …${res.status} on ${url} — retrying in ${wait / 1000}s`);
    await new Promise(r => setTimeout(r, wait));
    return fetchJson(url, attempt + 1);
  }
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  await new Promise(r => setTimeout(r, 350)); // be gentle between requests
  return res.json();
}
function stripMarkup(t) {
  // {ס}/{ר} are Masoretic paragraph layout markers in bolls' Hebrew (HAC)
  // source, not words — strip them with the tags (matches bibleTextMarkup.js).
  return String(t || '').replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]+>/g, '')
    .replace(/\{[ספר]\}\s*/gu, '').replace(/\s+/g, ' ').trim();
}
async function chapterVerses(slug, book, chapter) {
  const key = `${slug}|${book}|${chapter}`;
  if (memo.has(key)) return memo.get(key);
  const rows = await fetchJson(`https://bolls.life/get-text/${slug}/${book}/${chapter}/`);
  const map = {};
  // WLC: keep the vowels, drop cantillation (same cleanup the app uses).
  for (const r of rows) map[r.verse] = slug === 'WLC' ? stripBollsMarkup(r.text) : stripMarkup(r.text);
  memo.set(key, map);
  return map;
}

// Chapters whose last 和合本 (CUNP) verse holds two English verses:
// `book|chapter` → the English last verse. 申 13:17 = English 13:17–18.
const CUNP_FOLDED_LAST = { '5|13': 18 };

// Group a portion into ONE entry per chapter: a whole chapter's text together,
// or just the covered range at the first/last (boundary) chapter — e.g. Bereshit
// (創 1:1–6:8) → chapters 1,2,3,4,5 whole + 6:1-8. Each version uses its own
// chapter lengths, so a CUV end-verse that overshoots the Hebrew (HAC) chapter
// (seam differences, e.g. Heb Exodus 20 = 23 verses) is clamped to that chapter.
async function fullVerseList(p, cfg) {
  const slug = cfg.slug(p.book);
  const out = [];
  for (let ch = p.range.startCh; ch <= p.range.endCh; ch++) {
    const map = await chapterVerses(slug, p.book, ch);
    const nums = Object.keys(map).map(Number).sort((a, b) => a - b);
    if (!nums.length) continue; // empty/failed chapter (a hard fetch error throws upstream)
    const last = nums[nums.length - 1];
    const from = ch === p.range.startCh ? Math.min(p.range.startV, last) : 1;
    const to = ch === p.range.endCh ? Math.min(p.range.endV, last) : last;
    const parts = [];
    for (let v = from; v <= to; v++) if (map[v]) parts.push(map[v]);
    // 和合本 prints a few chapter-final verse pairs as one verse; label the
    // entry with the English last verse so it names the whole chapter (and the
    // ESV reading and recordings keyed to it cover the last verse too).
    const folded = cfg.lang === 'cuv' && to === last ? CUNP_FOLDED_LAST[`${p.book}|${ch}`] : undefined;
    out.push({ chapter: ch, from, to: folded || to, text: parts.join(' ') });
  }
  return out;
}

// Masoretic-seam FALLBACKS for Hebrew (HAC) key verses. bolls' HAC numbers most
// books the CUV/Christian way, but a few (e.g. Deuteronomy 29, where Heb 28:69 =
// CUV 29:1) the Masoretic way. We prefer the CUV number and only fall back to
// the Masoretic equivalent when HAC has no such verse — so this self-corrects
// per book instead of assuming one scheme. `book|chapter|cuvV` → Hebrew verse,
// standard KJV↔BHS differences, listed for the seams our key verses can touch.
const HE_SEAM_FIXUP = {
  '1|32|26': 27, '1|32|28': 29, // Gen 32   (CUV 31:55 = Heb 32:1 → Heb +1)
  '3|6|13': 6,                   // Lev 6    (CUV 6:8  = Heb 6:1)
  '4|17|5': 20,                  // Num 17   (CUV 16:36 = Heb 17:1)
  '4|30|2': 3,                   // Num 30   (CUV 30:1 = Heb 30:2)
  '5|13|4': 5,                   // Deut 13  (CUV 12:32 = Heb 13:1)
  '5|29|29': 28,                 // Deut 29  (CUV 29:1 = Heb 28:69 → Heb -1)
};

async function keyVerseList(p, cfg) {
  const slug = cfg.slug(p.book);
  const out = [];
  for (const kv of p.keyVerses) {
    const map = await chapterVerses(slug, p.book, kv.c);
    let v = kv.v;
    if (cfg.lang === 'he' && map[v] === undefined) {
      const mapped = HE_SEAM_FIXUP[`${p.book}|${kv.c}|${kv.v}`];
      if (mapped !== undefined) v = mapped;
    }
    out.push({ chapter: kv.c, verse: v, text: map[v] });
  }
  return out;
}

// ── Build one set ──────────────────────────────────────────────────────────
function setTitle(p, langKey, kind) {
  const rangeZh = formatParashaRange(p, TORAH_BOOK_ZH_SHORT);
  if (langKey === 'he') {
    return kind === 'full'
      ? `פרשת ${p.he} (מלא)`
      : `פרשת ${p.he} (פסוקי מפתח)`;
  }
  // cuv — lead with the Chinese portion name, then transliteration + Hebrew.
  const zh = PARASHA_ZH_TITLE[p.key] || '';
  return kind === 'full'
    ? `妥拉 ${p.order}：${zh} ${p.translit} ${p.he}・${rangeZh}（全文）`
    : `妥拉 ${p.order}：${zh} ${p.translit} ${p.he}・${rangeZh}（金句）`;
}
function setDescription(p, langKey, kind) {
  const rangeZh = formatParashaRange(p, TORAH_BOOK_ZH_SHORT);
  if (langKey === 'he') {
    return kind === 'full'
      ? `פרשת השבוע ${p.he} — הטקסט המלא, עם תרגום לסינית מסורתית.`
      : `פרשת השבוע ${p.he} — פסוקי מפתח לשינון.`;
  }
  const zh = PARASHA_ZH_TITLE[p.key] || '';
  return kind === 'full'
    ? `每週妥拉段落「${zh} ${p.translit} ${p.he}」（${rangeZh}）全文，希伯來原文對照。`
    : `每週妥拉段落「${zh} ${p.translit} ${p.he}」（${rangeZh}）精選金句，適合背誦記念。`;
}

async function buildSet(p, langKey, kind) {
  const cfg = LANGS[langKey];
  const baseId = `parasha-${p.key}-${kind}`;
  const setId = langKey === 'cuv' ? baseId : `${baseId}-${langKey}`;
  const bookName = cfg.books[p.book];
  const list = kind === 'full' ? await fullVerseList(p, cfg) : await keyVerseList(p, cfg);

  const verses = [];
  const misses = [];
  list.forEach((row, i) => {
    // key rows carry a single `verse`; full rows carry a chapter `from`–`to` range.
    const refTail = row.verse !== undefined
      ? `${row.chapter}:${row.verse}`
      : (row.from === row.to ? `${row.chapter}:${row.from}` : `${row.chapter}:${row.from}-${row.to}`);
    const reference = `${bookName} ${refTail}`;
    if (!row.text) { misses.push(reference); return; }
    verses.push({
      id: `${setId}-${String(i + 1).padStart(3, '0')}`,
      reference,
      title: reference,
      text: row.text,
    });
  });

  const set = {
    id: setId,
    title: setTitle(p, langKey, kind),
    description: setDescription(p, langKey, kind),
    language: langKey,
    isPublished: true,
    authorName: 'Verserain 官方',
    verses,
  };
  return { set, misses, expected: list.length };
}

// ── Main ─────────────────────────────────────────────────────────────────
const portions = PARASHIYOT.filter(p => !ONLY || p.key === ONLY);
if (!portions.length) { console.error(`No portion matches --only=${ONLY}`); process.exit(1); }
const kinds = KIND ? [KIND] : ['full', 'key'];

const out = [];
const problems = [];  // block --publish (fetch failures, oversize, missing CUV verses)
const warnings = [];  // non-blocking (a Hebrew verse a seam left unresolved is just omitted)
for (const p of portions) {
  for (const kind of kinds) {
    for (const langKey of ['cuv', 'he']) {
      let built;
      try {
        built = await buildSet(p, langKey, kind);
      } catch (e) {
        problems.push(`${p.key}/${kind}/${langKey}: ${e.message}`);
        continue;
      }
      const { set, misses, expected } = built;
      const bytes = Buffer.byteLength(JSON.stringify(set), 'utf8');
      if (misses.length) {
        const msg = `${set.id}: missing ${misses.length}/${expected} verses → ${misses.slice(0, 6).join(', ')}${misses.length > 6 ? '…' : ''}`;
        (set.language === 'he' ? warnings : problems).push(msg);
      }
      if (bytes > MAX_BYTES) problems.push(`${set.id}: ${bytes} bytes > ${MAX_BYTES} cap`);
      out.push(set);
      console.log(`  ${set.id} — ${set.verses.length}/${expected} verses, ${(bytes / 1024).toFixed(1)} KB`);
    }
  }
}

if (warnings.length) {
  console.warn(`\n⚠️  ${warnings.length} non-blocking warning(s) (those verses are simply omitted):`);
  for (const w of warnings) console.warn('  ' + w);
}
if (problems.length) {
  console.error(`\n❌ ${problems.length} problem(s):`);
  for (const pr of problems) console.error('  ' + pr);
}

const preview = path.join(HERE, '.parasha.json');
fs.writeFileSync(preview, JSON.stringify(out, null, 2));
console.log(`\n${out.length} sets → ${preview}`);

if (PUBLISH) {
  if (problems.length) { console.error('Refusing to publish with problems. Review the warnings above first.'); process.exit(1); }
  const env = fs.readFileSync(path.join(HERE, '..', '.env.local'), 'utf8');
  const token = env.match(/^PARTYKIT_ADMIN_TOKEN=(.+)$/m)[1].trim();
  for (const set of out) {
    const res = await fetch(`${HOST}/custom-sets`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-admin-token': token },
      body: JSON.stringify({ ...set, adminEmail: 'hungry4grace@gmail.com', adminName: 'hungry@G' }),
    });
    const data = await res.json().catch(() => ({}));
    console.log(`  publish ${set.id}: ${res.status} ${JSON.stringify(data)}`);
    if (!res.ok) process.exit(1);
  }
  console.log('✅ Parasha sets published.');
} else {
  console.log('Dry run — re-run with --publish after checking the preview JSON.');
}
