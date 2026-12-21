// 每日經文: every language reads the same verse each day.
//
// dailyverses.net (via /api/daily-verse) picks one verse a day for all its
// languages, but it only serves Chinese and English. Other languages used to
// pick from their own verse set by date — so Japanese and Chinese readers got
// different verses on the same day. Now they take that day's reference from
// the Chinese feed and read the verse in their own Bible.
import { BIBLE_BOOKS, getBookFullName } from '../bibleDictionary.js';
import { JA_SHINKAI_FULL, JA_SHINKYODO_FULL } from './jaBookNames.js';
import { getBollsSlug } from './bible.js';
import { baseLang } from './lang.js';
import { normalizeVerseReferenceKey } from './verseRef.js';

const SERVED = new Set(['kjv', 'esv', 'niv', 'cuv', 'cuvs']);

// Which /api/daily-verse version to ask for, and whether the answer still has
// to be turned into the reader's own Bible.
export function dailyVerseSourceVersion(version) {
  const base = baseLang(version);
  if (SERVED.has(base)) return { source: base, needsLocalize: false };
  return { source: 'cuv', needsLocalize: true };
}

// "43|3:16" → the reference as that language's verse sets write it
// (ヨハネによる福音書 3:16, 요한복음 3:16 …), so it reads aloud with the
// language's own book name.
export function referenceForVersion(key, version) {
  const [bookPart, chapterVerse] = String(key || '').split('|');
  const id = parseInt(bookPart, 10);
  if (!id || !chapterVerse) return '';
  let name = '';
  if (version === 'ja') name = JA_SHINKYODO_FULL[id];
  else if (version === 'ja-njb') name = JA_SHINKAI_FULL[id];
  else {
    const book = BIBLE_BOOKS.find((b) => b.id === id);
    name = book ? getBookFullName(book, version) : '';
  }
  return name ? `${name} ${chapterVerse}` : '';
}

// The verse in `verses` that is the same passage as `key`, or null.
export function findVerseByKey(verses, key) {
  if (!key) return null;
  return (verses || []).find((v) => v?.text && normalizeVerseReferenceKey(v.reference) === key) || null;
}

// The book's full name in the reader's own Bible, from bolls.life's book list
// for that translation (one small request per translation per session).
// Only some languages have full names in BIBLE_BOOKS; for the rest this is
// what turns 합 / Hab into 하박국 / Habacuc. null when unavailable.
const bookListCache = new Map(); // slug → Promise<[{ bookid, name }]>
export async function bollsBookName(version, bookId, fetchImpl = globalThis.fetch) {
  const slug = getBollsSlug(version, bookId);
  if (!slug || !fetchImpl) return null;
  if (!bookListCache.has(slug)) {
    bookListCache.set(slug, fetchImpl(`https://bolls.life/get-books/${slug}/`)
      .then((res) => (res.ok ? res.json() : []))
      .catch(() => []));
  }
  const books = await bookListCache.get(slug);
  const name = Array.isArray(books) ? books.find((b) => Number(b.bookid) === Number(bookId))?.name : null;
  if (!name) bookListCache.delete(slug); // try again next time
  return name ? String(name).trim() : null;
}

// The reference for `key` in the reader's language: Japanese from the 新共同訳
// table, others from their Bible's book list, else BIBLE_BOOKS.
export async function localReference(key, version, fetchImpl) {
  if (version === 'ja' || version === 'ja-njb') return referenceForVersion(key, version);
  const [bookPart, chapterVerse] = String(key || '').split('|');
  const name = chapterVerse ? await bollsBookName(version, parseInt(bookPart, 10), fetchImpl) : null;
  return name ? `${name} ${chapterVerse}` : referenceForVersion(key, version);
}
