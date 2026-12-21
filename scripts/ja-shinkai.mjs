#!/usr/bin/env node
// Copy every 新共同訳 Japanese verse set as a 新改訳 第三版 set (version
// 'ja-njb', bolls.life slug NJB). The copy keeps the topics and verses, takes
// the NJB text, and renames the books to 新改訳 names (「ヨハネによる福音書」
// → 「ヨハネの福音書」). NJB follows the English verse numbering, so the
// reference numbers stay as they are.
//
//   node scripts/ja-shinkai.mjs --local              write src/verses_ja_njb.js
//        (from src/verses_ja.js and the Japanese 箴言 in src/verses_proverbs.js)
//   node scripts/ja-shinkai.mjs --server             dry run: copy the published
//        新共同訳 sets → scripts/.ja-shinkai-server.json
//   node scripts/ja-shinkai.mjs --server --publish   publish the copies as new
//        sets (same author and owner; needs PARTYKIT_ADMIN_TOKEN in .env.local)
//   … --server --only=<新共同訳 set id> [--publish]   just that set, replacing
//        its existing 新改訳 copy (to re-convert one set after a fix)
//
// A verse NJB can't supply keeps its 新共同訳 text and is listed at the end.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { normalizeVerseReferenceKey, asciifyDigits } from '../src/lib/verseRef.js';
import { stripBollsMarkup, stripLeadingVerseNumeral } from '../src/lib/bibleTextMarkup.js';
import { JA_SHINKAI_FULL } from '../src/lib/jaBookNames.js';
import { stripPsalmTitle, toShinkaiVerse } from '../src/lib/jaVersification.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const HOST = 'https://verserain-party.verserain.workers.dev/parties/main/global-auth-db';
const SLUG = 'NJB';
const VERSION = 'ja-njb';
const args = new Set(process.argv.slice(2));
const problems = [];

const chapterCache = new Map();
async function getChapter(bookId, chapter) {
  const key = `${bookId}/${chapter}`;
  if (!chapterCache.has(key)) {
    chapterCache.set(key, (async () => {
      for (let attempt = 0; attempt < 3; attempt += 1) {
        try {
          const res = await fetch(`https://bolls.life/get-text/${SLUG}/${bookId}/${chapter}/`);
          if (res.ok) {
            const byVerse = new Map();
            for (const row of await res.json()) {
              const text = stripLeadingVerseNumeral(stripBollsMarkup(row.text), row.verse, { loose: true }).trim();
              if (text) byVerse.set(Number(row.verse), text);
            }
            return byVerse;
          }
        } catch { /* retry */ }
        await new Promise((r) => setTimeout(r, 800 * (attempt + 1)));
      }
      return new Map();
    })());
  }
  return chapterCache.get(key);
}

// "10, 23" / "26-28" → [10, 23] / [26, 27, 28]
function verseList(spec) {
  const out = [];
  for (const part of String(spec || '').split(',').map((p) => p.trim()).filter(Boolean)) {
    const m = part.match(/^(\d+)(?:-(\d+))?$/);
    if (!m) return null;
    const a = Number(m[1]); const b = m[2] ? Number(m[2]) : a;
    if (b < a || b - a > 200) return null;
    for (let v = a; v <= b; v += 1) out.push(v);
  }
  return out;
}

// 新共同訳 names that also appear in titles / descriptions → 新改訳.
const NAME_RENAMES = [
  ['マタイによる福音書', 'マタイの福音書'], ['マルコによる福音書', 'マルコの福音書'],
  ['ルカによる福音書', 'ルカの福音書'], ['ヨハネによる福音書', 'ヨハネの福音書'],
  ['使徒言行録', '使徒の働き'], ['ローマの信徒への手紙', 'ローマ人への手紙'],
  ['ガラテヤの信徒への手紙', 'ガラテヤ人への手紙'], ['エフェソの信徒への手紙', 'エペソ人への手紙'],
  ['フィリピの信徒への手紙', 'ピリピ人への手紙'], ['コロサイの信徒への手紙', 'コロサイ人への手紙'],
  ['ヘブライ人への手紙', 'ヘブル人への手紙'], ['フィレモンへの手紙', 'ピレモンへの手紙'],
  ['コヘレトの言葉', '伝道者の書'], ['ゼファニヤ書', 'ゼパニヤ書'], ['詩編', '詩篇'],
];
const renameNames = (s) => NAME_RENAMES.reduce((acc, [a, b]) => acc.split(a).join(b), String(s ?? ''));

// 'fathers-love-ja' → 'fathers-love-ja-njb'; any other id gets the suffix.
const njbId = (id) => (String(id).endsWith('-ja') ? `${id}-njb` : `${id}-${VERSION}`);

// One verse → the same verse in 新改訳 第三版.
async function convertVerse(verse, where) {
  const oldRef = String(verse.reference || '');
  const key = normalizeVerseReferenceKey(oldRef);
  const m = key.match(/^(\d+)\|(\d+)(?::([\d,\- ]+))?$/);
  const out = { ...verse, title: renameNames(verse.title) };
  if (verse.id) out.id = njbId(verse.id);
  if (!m) { problems.push(`${where}: cannot parse 「${oldRef}」 — kept 新共同訳 text`); return out; }
  const bookId = Number(m[1]); const chapter = Number(m[2]);
  const chapterText = await getChapter(bookId, chapter);
  let texts;
  if (m[3]) {
    // NJB numbers 2 Corinthians 13:13-14 as 13:12-13 (toShinkaiVerse).
    const verses = verseList(m[3]);
    const seen = new Set();
    const wanted = (verses || []).map((v) => toShinkaiVerse(bookId, chapter, v)[1]).filter((v) => !seen.has(v) && seen.add(v));
    texts = verses ? wanted.filter((v) => chapterText.has(v)).map((v) => chapterText.get(v)) : [];
    const missing = verses ? wanted.filter((v) => !chapterText.has(v)) : [];
    if (texts.length && missing.length) problems.push(`${where}: 「${oldRef}」 — NJB has no verse ${missing.join(', ')} (skipped)`);
  } else {
    texts = [...chapterText.keys()].sort((a, b) => a - b).map((v) => chapterText.get(v));
  }
  const numeric = asciifyDigits(oldRef).match(/\d+\s*[:：]\s*[\d,\-–\s]+$/) || asciifyDigits(oldRef).match(/\d+\s*$/);
  out.reference = `${JA_SHINKAI_FULL[bookId]} ${numeric ? numeric[0].trim() : `${chapter}${m[3] ? `:${m[3]}` : ''}`}`;
  if (bookId === 19 && texts.length) texts[0] = stripPsalmTitle(texts[0]); // 「（ダビデの賛歌）主は私の羊飼い」
  if (!texts.length || !texts[0]) { problems.push(`${where}: no ${SLUG} text for 「${oldRef}」 — kept 新共同訳 text`); return out; }
  out.text = texts.join(' ');
  return out;
}

async function convertSet(set) {
  const verses = [];
  for (const v of set.verses || []) verses.push(await convertVerse(v, set.id));
  return {
    ...set,
    id: njbId(set.id),
    language: VERSION,
    title: renameNames(set.title),
    ...(set.description !== undefined ? { description: renameNames(set.description) } : {}),
    verses,
  };
}

async function runLocal() {
  const src = path.join(HERE, '..', 'src');
  const { VERSE_SETS_JA } = await import(path.join(src, 'verses_ja.js'));
  const { VERSE_SETS_PROVERBS_JA } = await import(path.join(src, 'verses_proverbs.js'));
  const sets = []; for (const s of VERSE_SETS_JA) sets.push(await convertSet(s));
  const proverbs = []; for (const s of VERSE_SETS_PROVERBS_JA) proverbs.push(await convertSet(s));
  const body = `// 新改訳 第三版 (2003, bolls.life NJB) — the second Japanese Bible, version
// 'ja-njb'. Generated from the 新共同訳 sets by scripts/ja-shinkai.mjs; re-run
// it (node scripts/ja-shinkai.mjs --local) after changing src/verses_ja.js.

export const VERSE_SETS_JA_NJB = ${JSON.stringify(sets, null, 2)};

export const VERSE_SETS_PROVERBS_JA_NJB = ${JSON.stringify(proverbs, null, 2)};
`;
  fs.writeFileSync(path.join(src, 'verses_ja_njb.js'), body);
  const n = (list) => list.reduce((a, s) => a + s.verses.length, 0);
  console.log(`verses_ja_njb.js: ${sets.length} sets (${n(sets)} verses) + ${proverbs.length} Proverbs set (${n(proverbs)} chapters)`);
}

const KANA = /[぀-ヿ]/;
const isShinkyodoSet = (set) => (set?.language === 'ja')
  || (!set?.language && Array.isArray(set?.verses) && set.verses.length > 0
    && set.verses.filter((v) => KANA.test(String(v?.text || ''))).length >= Math.ceil(set.verses.length / 2));

async function runServer() {
  const res = await fetch(`${HOST}/custom-sets`);
  if (!res.ok) throw new Error(`GET custom-sets: ${res.status}`);
  const all = await res.json();
  const have = new Set(all.map((s) => s.id));
  const only = [...args].find((a) => a.startsWith('--only='))?.slice('--only='.length);
  const source = all.filter(isShinkyodoSet).filter((s) => !only || s.id === only);
  console.log(`${all.length} published sets, ${source.length} 新共同訳${only ? ` (only ${only})` : ''}`);
  const out = [];
  for (const set of source) {
    const copy = await convertSet(set);
    // An existing copy is only replaced when that one set is asked for.
    if (have.has(copy.id) && !only) { console.log(`  ${set.id}: ${copy.id} already exists — skipped`); continue; }
    out.push(copy);
    console.log(`  ${set.id} → ${copy.id} 「${copy.title}」 ${copy.verses.length} verses`);
  }
  const preview = path.join(HERE, '.ja-shinkai-server.json');
  fs.writeFileSync(preview, JSON.stringify(out, null, 2));
  console.log(`preview → ${preview}`);
  if (!args.has('--publish')) { console.log('Dry run — re-run with --publish after checking the preview.'); return; }
  let token = process.env.ADMIN_TOKEN || process.env.PARTYKIT_ADMIN_TOKEN || '';
  if (!token) {
    const env = fs.readFileSync(path.join(HERE, '..', '.env.local'), 'utf8');
    token = (env.match(/^PARTYKIT_ADMIN_TOKEN=(.+)$/m) || env.match(/^ADMIN_TOKEN=(.+)$/m) || [])[1]?.trim() || '';
  }
  if (!token) throw new Error('No admin token (PARTYKIT_ADMIN_TOKEN in .env.local)');
  for (const set of out) {
    // adminEmail = the original owner, so the copy is bound to them too.
    const r = await fetch(`${HOST}/custom-sets`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-admin-token': token },
      body: JSON.stringify({ ...set, adminEmail: set.ownerEmail || '' }),
    });
    console.log(`  publish ${set.id}: ${r.status}`);
    if (!r.ok) process.exit(1);
  }
}

if (args.has('--local')) await runLocal();
if (args.has('--server')) await runServer();
if (!args.has('--local') && !args.has('--server')) console.log('Use --local and/or --server (see the header).');
if (problems.length) {
  console.log(`\n${problems.length} note(s):`);
  for (const p of problems) console.log(`  - ${p}`);
}
