// VerseRain keys verses by English (KJV) numbering. 新共同訳 follows the
// Hebrew text instead: many Psalm titles are numbered as verse 1 (or 1–2),
// and a few OT chapter breaks fall elsewhere (Joel 2:28 = ヨエル書 3:1,
// Malachi 4 = マラキ書 3:19-24, …). Map English numbers to 新共同訳 ones
// before asking bolls JPNICT for a verse.

// English Psalm numbers whose verses are one (or two) higher in 新共同訳.
const PSALM_PLUS_ONE = new Set([
  3, 4, 5, 6, 7, 8, 9, 12, 13, 18, 19, 20, 21, 22, 30, 31, 34, 36, 38, 39, 40,
  41, 42, 44, 45, 46, 47, 48, 49, 53, 55, 56, 57, 58, 59, 61, 62, 63, 64, 65,
  67, 68, 69, 70, 75, 76, 77, 80, 81, 83, 84, 85, 88, 89, 92, 102, 108, 140, 142,
]);
const PSALM_PLUS_TWO = new Set([51, 52, 54, 60]);

// [book, English chapter, first verse, last verse, 新共同訳 chapter, its first verse]
const SHIFTS = [
  [1, 31, 55, 55, 32, 1], [1, 32, 1, 32, 32, 2],
  [2, 8, 1, 4, 7, 26], [2, 8, 5, 32, 8, 1], [2, 22, 1, 1, 21, 37], [2, 22, 2, 31, 22, 1],
  [3, 6, 1, 7, 5, 20], [3, 6, 8, 30, 6, 1],
  [4, 16, 36, 50, 17, 1], [4, 17, 1, 13, 17, 16], [4, 29, 40, 40, 30, 1], [4, 30, 1, 16, 30, 2],
  [5, 12, 32, 32, 13, 1], [5, 13, 1, 18, 13, 2], [5, 22, 30, 30, 23, 1], [5, 23, 1, 25, 23, 2],
  [5, 29, 1, 1, 28, 69], [5, 29, 2, 29, 29, 1],
  [9, 21, 1, 15, 21, 2], [9, 23, 29, 29, 24, 1], [9, 24, 1, 22, 24, 2],
  [10, 18, 33, 33, 19, 1], [10, 19, 1, 43, 19, 2],
  [11, 4, 21, 34, 5, 1], [11, 5, 1, 18, 5, 15], [11, 22, 44, 53, 22, 45],
  [12, 11, 21, 21, 12, 1], [12, 12, 1, 21, 12, 2],
  [13, 6, 1, 15, 5, 27], [13, 6, 16, 81, 6, 1],
  [14, 2, 1, 1, 1, 18], [14, 2, 2, 18, 2, 1], [14, 14, 1, 1, 13, 23], [14, 14, 2, 15, 14, 1],
  [16, 4, 1, 6, 3, 33], [16, 4, 7, 23, 4, 1], [16, 9, 38, 38, 10, 1], [16, 10, 1, 39, 10, 2],
  [18, 41, 1, 8, 40, 25], [18, 41, 9, 34, 41, 1],
  [21, 5, 1, 1, 4, 17], [21, 5, 2, 20, 5, 1],
  [22, 6, 13, 13, 7, 1], [22, 7, 1, 13, 7, 2],
  [23, 9, 1, 1, 8, 23], [23, 9, 2, 21, 9, 1], [23, 64, 1, 1, 63, 19], [23, 64, 2, 12, 64, 1],
  [24, 9, 1, 1, 8, 23], [24, 9, 2, 26, 9, 1],
  [26, 20, 45, 49, 21, 1], [26, 21, 1, 32, 21, 6],
  [27, 4, 1, 3, 3, 31], [27, 4, 4, 37, 4, 1], [27, 5, 31, 31, 6, 1], [27, 6, 1, 28, 6, 2],
  [28, 1, 10, 11, 2, 1], [28, 2, 1, 23, 2, 3], [28, 11, 12, 12, 12, 1], [28, 12, 1, 14, 12, 2],
  [28, 13, 16, 16, 14, 1], [28, 14, 1, 9, 14, 2],
  [29, 2, 28, 32, 3, 1], [29, 3, 1, 21, 4, 1],
  [32, 1, 17, 17, 2, 1], [32, 2, 1, 10, 2, 2],
  [33, 5, 1, 1, 4, 14], [33, 5, 2, 15, 5, 1],
  [34, 1, 15, 15, 2, 1], [34, 2, 1, 13, 2, 2],
  [38, 1, 18, 21, 2, 1], [38, 2, 1, 13, 2, 5],
  [39, 4, 1, 6, 3, 19],
  // 2 Corinthians 13:12-13 are one verse in 新共同訳.
  [47, 13, 13, 13, 13, 12], [47, 13, 14, 14, 13, 13],
];

// English (book, chapter, verse) → 新共同訳 [chapter, verse].
export function toShinkyodoVerse(bookId, chapter, verse) {
  if (bookId === 19) {
    if (chapter === 13 && verse >= 5) return [13, 6]; // English 13:5-6 = 13:6
    if (PSALM_PLUS_TWO.has(chapter)) return [chapter, verse + 2];
    if (PSALM_PLUS_ONE.has(chapter)) return [chapter, verse + 1];
    return [chapter, verse];
  }
  for (const [b, c, from, to, nc, nv] of SHIFTS) {
    if (b === bookId && c === chapter && verse >= from && verse <= to) return [nc, nv + verse - from];
  }
  return [chapter, verse];
}

// 新改訳 第三版 (NJB) keeps the English numbering except the end of
// 2 Corinthians 13: like 新共同訳, verses 12-13 are one verse and the
// blessing 「主イエス・キリストの恵み…」 is 13:13.
export function toShinkaiVerse(bookId, chapter, verse) {
  if (bookId === 47 && chapter === 13 && (verse === 13 || verse === 14)) return [13, verse - 1];
  return [chapter, verse];
}
export function toShinkaiKey(key) {
  const m = String(key || '').match(/^(47)\|(13):(\d+)(?:-(\d+))?$/);
  if (!m) return key;
  const [, v1] = toShinkaiVerse(47, 13, Number(m[3]));
  if (!m[4]) return `47|13:${v1}`;
  const [, v2] = toShinkaiVerse(47, 13, Number(m[4]));
  return v1 === v2 ? `47|13:${v1}` : `47|13:${v1}-${v2}`;
}

// "19|46:1-3" → "19|46:2-4". Whole chapters, and ranges that would straddle
// a 新共同訳 chapter break, are returned unchanged.
export function toShinkyodoKey(key) {
  const m = String(key || '').match(/^(\d+)\|(\d+):(\d+)(?:-(\d+))?$/);
  if (!m) return key;
  const book = Number(m[1]); const chapter = Number(m[2]);
  const [c1, v1] = toShinkyodoVerse(book, chapter, Number(m[3]));
  if (!m[4]) return `${book}|${c1}:${v1}`;
  const [c2, v2] = toShinkyodoVerse(book, chapter, Number(m[4]));
  if (c1 !== c2) return key;
  return v1 === v2 ? `${book}|${c1}:${v1}` : `${book}|${c1}:${v1}-${v2}`;
}

// Japanese Bibles print the Psalm title inside verse 1: 新共同訳
// 「［賛歌。ダビデの詩。］主は羊飼い…」, 新改訳 「（ダビデの賛歌）主は私の羊飼い…」.
export const stripPsalmTitle = (text) => String(text || '').replace(/^\s*(［[^］]*］|（[^）]*）)\s*/, '');

// The Hebrew Bible (WLC, the Masoretic text) numbers the Old Testament exactly
// as 新共同訳 does — Psalm titles as verse 1, Joel 2:28 = 3:1, Malachi 4 =
// 3:19-24. Delitzsch's Hebrew New Testament numbers 2 Corinthians 13 like
// 新改訳 (the blessing is 13:13). Everything else matches the English keys.
// One exception, checked against bolls: its WLC keeps the English seam at
// 1 Samuel 23/24 (WLC 24:1 = English 24:1, unlike 新共同訳).
export function toHebrewBibleKey(key) {
  const [bookPart, chapterVerse = ''] = String(key || '').split('|');
  const book = Number(bookPart);
  if (book === 9 && /^2[34]:/.test(chapterVerse)) return key;
  if (book >= 1 && book <= 39) return toShinkyodoKey(key);
  return toShinkaiKey(key);
}
