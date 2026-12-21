#!/usr/bin/env node
// Build & publish the 經文書 (Bible Books) chapter sets — see src/data/verseBooks.js.
// One set per chapter, one verse per card, in 和合本 (CUNP) and ESV:
//
//   psalm-023        詩篇 第23篇   (cuv)   verses 「詩篇 23:1」…
//   psalm-023-esv    Psalm 23      (esv)   verses 「Psalm 23:1」…
//
// Verse text: bolls.life CUNP / ESV (the sources the app already uses).
// The 和合本 psalm heading (〔大衛的詩。〕 inside verse 1) moves to the set's
// description, so it never becomes a game tile.
//
// Re-running --publish keeps what was added in the app since — the set's own
// picture/music, title or description edits — and only refreshes the verses.
//
// Usage:
//   node scripts/build-verse-books.mjs                       dry run → .verse-books.json
//   node scripts/build-verse-books.mjs --book=psalms --only=23
//   node scripts/build-verse-books.mjs --publish             POST to PartyKit
//                                                            (as the trusted admin email)

import fs from 'node:fs';
import path from 'node:path';
import { VERSE_BOOKS, BOOK_VERSIONS, bookSetId } from '../src/data/verseBooks.js';

const HERE = path.dirname(new URL(import.meta.url).pathname);
const HOST = 'https://verserain-party.verserain.workers.dev/parties/main/global-auth-db';
const UA = { 'User-Agent': 'Mozilla/5.0 VerseRain build-verse-books', Origin: 'https://www.verserain.com' };
const arg = (name) => (process.argv.find(a => a.startsWith(`--${name}=`)) || '').split('=')[1] || null;
const PUBLISH = process.argv.includes('--publish');
const BOOK = arg('book');
const ONLY = arg('only') ? new Set(arg('only').split(',').map(Number)) : null;
const MAX_BYTES = 131072; // Durable Object per-value cap.

const SLUG = { cuv: 'CUNP', esv: 'ESV' };

// Where 和合本 prints two verses as one, the card names both: Ps 116:18-19
// and Deut 13:17-18 are single verses in CUV (so the cuv set has one card fewer than ESV).
const CUV_MERGED = { '19|116|18': '18-19', '5|13|17': '17-18' };

async function fetchJson(url, attempt = 0) {
  const res = await fetch(url, { headers: UA });
  if ((res.status === 429 || res.status >= 500) && attempt < 5) {
    await new Promise(r => setTimeout(r, 1000 * 2 ** attempt));
    return fetchJson(url, attempt + 1);
  }
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  await new Promise(r => setTimeout(r, 300));
  return res.json();
}

// 和合本 cleanup to the app's style (references/scripture-and-i18n.md).
function cleanCuv(raw) {
  let t = String(raw || '').replace(/<br\s*\/?>/gi, '').replace(/<[^>]+>/g, '');
  const heading = (t.match(/^\s*〔([^〕]*)〕/) || [])[1] || '';
  t = t.replace(/〔[^〕]*〕/g, '')
    .replace(/[「」『』]/g, '')
    .replace(/裏/g, '裡')
    .replace(/\s+/g, '')
    .trim();
  return { text: t, heading: heading.trim() };
}
function cleanEsv(raw) {
  return { text: String(raw || '').replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim(), heading: '' };
}

function titles(book, chapter, v) {
  // 創世記 is written in full: the one-character abbreviation (創) collides
  // with other books' prefixes when a reference is parsed back.
  if (book.key === 'genesis') {
    return v === 'esv'
      ? { title: `Genesis ${chapter}`, ref: `Genesis ${chapter}` }
      : { title: `創世記 第${chapter}章`, ref: `創世記 ${chapter}` };
  }
  // 出埃及記 is written in full for the same reason (the abbreviation 出 is a
  // prefix other references are matched against when a reference is parsed back).
  if (book.key === 'exodus') {
    return v === 'esv'
      ? { title: `Exodus ${chapter}`, ref: `Exodus ${chapter}` }
      : { title: `出埃及記 第${chapter}章`, ref: `出埃及記 ${chapter}` };
  }
  // 利未記 in full, same reason (利 is also a one-character abbreviation).
  if (book.key === 'leviticus') {
    return v === 'esv'
      ? { title: `Leviticus ${chapter}`, ref: `Leviticus ${chapter}` }
      : { title: `利未記 第${chapter}章`, ref: `利未記 ${chapter}` };
  }
  // 民數記 in full, same reason.
  if (book.key === 'numbers') {
    return v === 'esv'
      ? { title: `Numbers ${chapter}`, ref: `Numbers ${chapter}` }
      : { title: `民數記 第${chapter}章`, ref: `民數記 ${chapter}` };
  }
  // 申命記 in full, same reason.
  if (book.key === 'deuteronomy') {
    return v === 'esv'
      ? { title: `Deuteronomy ${chapter}`, ref: `Deuteronomy ${chapter}` }
      : { title: `申命記 第${chapter}章`, ref: `申命記 ${chapter}` };
  }
  if (book.key === 'psalms') {
    return v === 'esv'
      ? { title: `Psalm ${chapter}`, ref: `Psalm ${chapter}` }
      : { title: `詩篇 第${chapter}篇`, ref: `詩篇 ${chapter}` };
  }
  if (book.key === 'proverbs') {
    return v === 'esv'
      ? { title: `Proverbs ${chapter}`, ref: `Proverbs ${chapter}` }
      : { title: `箴言 第${chapter}章`, ref: `箴言 ${chapter}` };
  }
  if (book.key === 'song') {
    return v === 'esv'
      ? { title: `Song of Solomon ${chapter}`, ref: `Song of Solomon ${chapter}` }
      : { title: `雅歌 第${chapter}章`, ref: `雅歌 ${chapter}` };
  }
  throw new Error(`no titles for ${book.key}`);
}

async function buildSet(book, chapter, v) {
  const rows = await fetchJson(`https://bolls.life/get-text/${SLUG[v]}/${book.bookId}/${chapter}/`);
  const clean = v === 'esv' ? cleanEsv : cleanCuv;
  const id = bookSetId(book, chapter, v);
  const { title, ref } = titles(book, chapter, v);
  let heading = '';
  const verses = rows
    .slice()
    .sort((a, b) => a.verse - b.verse)
    .map((r) => {
      const c = clean(r.text);
      if (r.verse === 1 && c.heading) heading = c.heading;
      const num = (v === 'cuv' && CUV_MERGED[`${book.bookId}|${chapter}|${r.verse}`]) || r.verse;
      return { id: `${id}-${String(r.verse).padStart(3, '0')}`, reference: `${ref}:${num}`, title, text: c.text };
    })
    .filter(x => x.text);
  const set = {
    id,
    title,
    description: heading ? `<p>${heading}</p>` : '',
    language: v,
    isPublished: true,
    authorName: 'Verserain 官方',
    background: book.cover,
    verses,
  };
  return { set, expected: rows.length };
}

const books = VERSE_BOOKS.filter(b => !BOOK || b.key === BOOK);
const out = [];
const problems = [];
for (const book of books) {
  for (let ch = 1; ch <= book.chapters; ch++) {
    if (ONLY && !ONLY.has(ch)) continue;
    for (const v of BOOK_VERSIONS) {
      try {
        const { set, expected } = await buildSet(book, ch, v);
        const bytes = Buffer.byteLength(JSON.stringify(set), 'utf8');
        if (set.verses.length !== expected) problems.push(`${set.id}: ${set.verses.length}/${expected} verses`);
        if (!set.verses.length) problems.push(`${set.id}: empty`);
        if (bytes > MAX_BYTES) problems.push(`${set.id}: ${bytes} bytes`);
        if (v === 'cuv' && set.verses.some(x => /[「」〔〕\s裏]/.test(x.text))) problems.push(`${set.id}: unclean text`);
        out.push(set);
        console.log(`  ${set.id} — ${set.verses.length} verses, ${(bytes / 1024).toFixed(1)} KB${set.description ? ' · ' + set.description.replace(/<[^>]+>/g, '') : ''}`);
      } catch (e) {
        problems.push(`${book.key} ${ch} ${v}: ${e.message}`);
      }
    }
  }
}
// cuv and esv twins must have the same verse count (same English numbering).
const byId = new Map(out.map(s => [s.id, s]));
for (const s of out) {
  if (s.language !== 'cuv') continue;
  const twin = byId.get(`${s.id}-esv`);
  const merged = s.verses.filter(x => /:\d+-\d+$/.test(x.reference)).length;
  if (twin && twin.verses.length !== s.verses.length + merged) problems.push(`${s.id}: cuv ${s.verses.length} vs esv ${twin.verses.length} verses`);
}

const preview = path.join(HERE, '.verse-books.json');
fs.writeFileSync(preview, JSON.stringify(out, null, 1));
console.log(`\n${out.length} sets → ${preview}`);
if (problems.length) {
  console.error(`\n❌ ${problems.length} problem(s):`);
  for (const p of problems) console.error('  ' + p);
}

if (PUBLISH) {
  if (problems.length) { console.error('Refusing to publish with problems.'); process.exit(1); }
  for (let i = 0; i < out.length; i += 8) {
    const batch = out.slice(i, i + 8);
    const res = await fetch(`${HOST}/custom-sets/get?ids=${batch.map(s => s.id).join(',')}`, { headers: UA });
    const existing = new Map(((await res.json()).sets || []).map(s => [s.id, s]));
    for (const set of batch) {
      const prev = existing.get(set.id);
      // Keep what was set in the app since (picture, music, wording).
      const merged = prev
        ? { ...set, ...Object.fromEntries(['title', 'description', 'background', 'backgroundMime', 'bgMusic', 'bgMusicMime', 'bgMusicVolume'].filter(k => prev[k] !== undefined && prev[k] !== '').map(k => [k, prev[k]])), lastEditedAt: new Date().toISOString() }
        : { ...set, lastEditedAt: new Date().toISOString() };
      const r = await fetch(`${HOST}/custom-sets`, {
        method: 'POST',
        headers: { ...UA, 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...merged, adminEmail: 'hungry4grace@gmail.com', adminName: 'hungry@G' }),
      });
      if (!r.ok) { console.error(`  publish ${set.id}: ${r.status} ${await r.text()}`); process.exit(1); }
      console.log(`  published ${set.id}${prev ? ' (updated)' : ''}`);
    }
  }
  console.log('✅ published');
} else {
  console.log('Dry run — re-run with --publish after checking the preview JSON.');
}
