#!/usr/bin/env node
// Re-fetch every Japanese verse set as 新共同訳 (bolls.life slug JPNICT) and
// rename its references to 新共同訳 book names (「ヨハネの福音書 3:16」 →
// 「ヨハネによる福音書 3:16」). VerseRain used to mix 新改訳 第三版 (bolls NJB)
// and 新共同訳 text.
//
//   node scripts/ja-shinkyodo.mjs --local              rewrite src/verses_ja.js and
//        the Japanese 箴言 chapters in src/verses_proverbs.js
//   node scripts/ja-shinkyodo.mjs --server             dry run: preview the
//        published Japanese sets → scripts/.ja-shinkyodo-server.json
//   node scripts/ja-shinkyodo.mjs --server --publish   write them back
//        (needs PARTYKIT_ADMIN_TOKEN in .env.local, or ADMIN_TOKEN in the env)
//
// A verse that cannot be parsed or fetched keeps its old reference and text
// and is listed at the end, so nothing is ever blanked.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { normalizeVerseReferenceKey, asciifyDigits } from '../src/lib/verseRef.js';
import { stripBollsMarkup, stripLeadingVerseNumeral } from '../src/lib/bibleTextMarkup.js';
import { JA_SHINKYODO_FULL } from '../src/lib/jaBookNames.js';
import { toShinkyodoVerse, stripPsalmTitle } from '../src/lib/jaVersification.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const HOST = 'https://verserain-party.verserain.workers.dev/parties/main/global-auth-db';
const SLUG = 'JPNICT';
const args = new Set(process.argv.slice(2));
const problems = [];

// ── bolls.life, one request per chapter ─────────────────────────────────────
const chapterCache = new Map();
async function getChapter(bookId, chapter) {
  const key = `${bookId}/${chapter}`;
  if (!chapterCache.has(key)) {
    chapterCache.set(key, (async () => {
      for (let attempt = 0; attempt < 3; attempt += 1) {
        try {
          const res = await fetch(`https://bolls.life/get-text/${SLUG}/${bookId}/${chapter}/`);
          if (res.ok) {
            const rows = await res.json();
            const byVerse = new Map();
            for (const row of Array.isArray(rows) ? rows : []) {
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

// "10, 23" / "26-28" / "1-3,5" → [10, 23] / [26, 27, 28] / [1, 2, 3, 5]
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

// One verse object → { reference, text } in 新共同訳, or null (keep as is).
async function convert(verse, where) {
  const oldRef = String(verse.reference || '');
  const key = normalizeVerseReferenceKey(oldRef);
  const m = key.match(/^(\d+)\|(\d+)(?::([\d,\- ]+))?$/);
  if (!m) { problems.push(`${where}: cannot parse 「${oldRef}」`); return null; }
  const bookId = Number(m[1]); const chapter = Number(m[2]);
  const name = JA_SHINKYODO_FULL[bookId];
  let texts;
  if (m[3]) {
    const verses = verseList(m[3]);
    if (!verses) { problems.push(`${where}: odd verse list in 「${oldRef}」`); return null; }
    // The reference stays in English numbering (VerseRain's key); fetch the
    // same verses by their 新共同訳 numbers.
    const seen = new Set(); const missing = [];
    texts = [];
    for (const v of verses) {
      const [c, n] = toShinkyodoVerse(bookId, chapter, v);
      if (seen.has(`${c}:${n}`)) continue;
      seen.add(`${c}:${n}`);
      const t = (await getChapter(bookId, c)).get(n);
      if (t) texts.push(t); else missing.push(c === chapter ? n : `${c}:${n}`);
    }
    // 新共同訳 omits a few verses (e.g. Mt 17:21); skip those.
    if (missing.length && texts.length) problems.push(`${where}: 「${oldRef}」 — 新共同訳 has no verse ${missing.join(', ')} (skipped)`);
  } else {
    const chapterText = await getChapter(bookId, chapter);
    texts = [...chapterText.keys()].sort((a, b) => a - b).map((v) => chapterText.get(v));
  }
  if (!texts.length) { problems.push(`${where}: no ${SLUG} text for 「${oldRef}」`); return null; }
  if (bookId === 19) texts[0] = stripPsalmTitle(texts[0]);
  if (!texts[0]) texts.shift();
  if (!texts.length) { problems.push(`${where}: 「${oldRef}」 is only a Psalm title in ${SLUG}`); return null; }
  // Keep the chapter:verse part exactly as written; only the book name changes.
  const numeric = asciifyDigits(oldRef).match(/\d+\s*[:：]\s*[\d,\-–\s]+$/) || asciifyDigits(oldRef).match(/\d+\s*$/);
  const reference = `${name} ${numeric ? numeric[0].trim() : `${chapter}${m[3] ? `:${m[3]}` : ''}`}`;
  return { reference, text: texts.join(' ') };
}

// 新改訳-style names that also appear in titles/descriptions → 新共同訳.
const NAME_RENAMES = [
  ['マタイの福音書', 'マタイによる福音書'], ['マルコの福音書', 'マルコによる福音書'],
  ['ルカの福音書', 'ルカによる福音書'], ['ヨハネの福音書', 'ヨハネによる福音書'],
  ['使徒の働き', '使徒言行録'], ['ローマ人への手紙', 'ローマの信徒への手紙'],
  ['ガラテヤ人への手紙', 'ガラテヤの信徒への手紙'], ['エペソ人への手紙', 'エフェソの信徒への手紙'],
  ['ピリピ人への手紙', 'フィリピの信徒への手紙'], ['コロサイ人への手紙', 'コロサイの信徒への手紙'],
  ['ヘブル人への手紙', 'ヘブライ人への手紙'], ['ピレモンへの手紙', 'フィレモンへの手紙'],
  ['伝道者の書', 'コヘレトの言葉'], ['ゼパニヤ書', 'ゼファニヤ書'], ['詩篇', '詩編'],
];
const renameNames = (s) => NAME_RENAMES.reduce((acc, [a, b]) => acc.split(a).join(b), String(s || ''));

// ── --local: src/verses_ja.js ───────────────────────────────────────────────
async function runLocal() {
  await convertFile('verses_ja.js', 'VERSE_SETS_JA', { rename: true });
  // The Japanese 箴言 chapters live in the shared Proverbs file (other
  // languages too), so only that block's names are touched there.
  await convertFile('verses_proverbs.js', 'VERSE_SETS_PROVERBS_JA', { rename: false });
}

async function convertFile(fileName, exportName, { rename }) {
  const file = path.join(HERE, '..', 'src', fileName);
  const VERSE_SETS_JA = (await import(`${file}?t=${Date.now()}`))[exportName];
  let src = fs.readFileSync(file, 'utf8');
  // Start at this export: a shared file (Proverbs) has the same references
  // (「箴言 1」) in its Chinese block too.
  let cursor = Math.max(0, src.indexOf(`export const ${exportName}`)); let changed = 0; let total = 0;
  // Sets are written as `reference: "…"`, `"reference": "…"` (JSON-style) or
  // with a `…` template literal; find whichever spelling this verse uses.
  const findLit = (key, value, from) => {
    let best = null;
    for (const k of [`${key}: `, `"${key}": `]) {
      for (const v of [JSON.stringify(value), `\`${value}\``]) {
        const at = src.indexOf(k + v, from);
        if (at >= 0 && (!best || at < best.at)) best = { at, lit: k + v, keyPart: k };
      }
    }
    return best;
  };
  for (const set of VERSE_SETS_JA) {
    for (const verse of set.verses || []) {
      total += 1;
      const ref = findLit('reference', verse.reference, cursor);
      if (!ref) { problems.push(`${set.id}: 「${verse.reference}」 not found in file`); continue; }
      const { at, lit: refLit } = ref;
      const text = findLit('text', verse.text, at);
      const nextRef = Math.min(...['reference: ', '"reference": '].map((k) => {
        const i = src.indexOf(k, at + refLit.length);
        return i < 0 ? Infinity : i;
      }));
      if (!text || text.at > nextRef) { problems.push(`${set.id}: text of 「${verse.reference}」 not found`); cursor = at + refLit.length; continue; }
      const { at: textAt, lit: textLit } = text;
      const next = await convert(verse, set.id);
      if (!next) { cursor = textAt + textLit.length; continue; }
      const newRefLit = ref.keyPart + JSON.stringify(next.reference);
      const newTextLit = text.keyPart + JSON.stringify(next.text);
      src = src.slice(0, at) + newRefLit + src.slice(at + refLit.length, textAt) + newTextLit + src.slice(textAt + textLit.length);
      cursor = at + newRefLit.length + (textAt - at - refLit.length) + newTextLit.length;
      changed += 1;
    }
  }
  if (rename) src = renameNames(src);
  fs.writeFileSync(file, src);
  console.log(`${fileName} ${exportName}: ${changed}/${total} verses re-fetched as 新共同訳`);
}

// ── --server: published sets ────────────────────────────────────────────────
const KANA = /[぀-ヿ]/;
const isJapaneseSet = (set) => set?.language === 'ja'
  || (Array.isArray(set?.verses) && set.verses.length > 0
    && set.verses.filter((v) => KANA.test(String(v?.text || ''))).length >= Math.ceil(set.verses.length / 2));

async function runServer() {
  const res = await fetch(`${HOST}/custom-sets`);
  if (!res.ok) throw new Error(`GET custom-sets: ${res.status}`);
  const all = await res.json();
  const jaSets = all.filter(isJapaneseSet);
  console.log(`${all.length} published sets, ${jaSets.length} Japanese`);
  const out = [];
  for (const set of jaSets) {
    const verses = [];
    let changed = 0;
    for (const verse of set.verses || []) {
      const next = await convert(verse, set.id);
      if (next) { verses.push({ ...verse, ...next }); changed += 1; } else verses.push(verse);
    }
    out.push({ ...set, title: renameNames(set.title), verses });
    console.log(`  ${set.id} 「${set.title}」 ${changed}/${(set.verses || []).length}`);
  }
  const preview = path.join(HERE, '.ja-shinkyodo-server.json');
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
    // The server keeps the set's original author and owner on admin edits.
    const r = await fetch(`${HOST}/custom-sets`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-admin-token': token },
      body: JSON.stringify(set),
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
