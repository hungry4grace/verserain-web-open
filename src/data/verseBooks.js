// 經文書 Bible Books — a book of the Bible laid out chapter by chapter, each
// chapter its own published verse set (one verse per card), with its own
// picture and music. Sets are built and published by
// scripts/build-verse-books.mjs; the 經文書 page (src/pages/VerseBooksPage.jsx)
// lists them.
//
// Set ids: `<prefix>-<NNN>` for 和合本 (cuv), `<prefix>-<NNN>-esv` for ESV —
// the app pairs `<id>-<version>` as the bilingual companion of `<id>`.

export const VERSE_BOOKS = [
  {
    // In Bible order: 創世記 comes first on the shelf. No 整篇朗讀 yet: Melody's
    // ESV Torah readings are section-recorded (parasha sets), which the player
    // reaches verse by verse through SECTION_NARRATIONS (src/lib/narrationClips.js).
    key: 'genesis',
    bookId: 1,
    prefix: 'genesis',
    chapters: 50,
    cover: 'preset:book-genesis',
    legacySetIds: [],
  },
  {
    // 出埃及記 follows 創世記 on the shelf (Bible order). Its ESV chapters are
    // section-recorded too (Melody's Torah readings, reached verse by verse
    // through SECTION_NARRATIONS in src/lib/narrationClips.js), so there is no
    // whole-chapter 整篇朗讀 entry.
    key: 'exodus',
    bookId: 2,
    prefix: 'exodus',
    chapters: 40,
    cover: 'preset:book-exodus',
    legacySetIds: [],
  },
  {
    // 利未記 follows 出埃及記 on the shelf (Bible order). Also section-recorded
    // verse by verse (Melody's Torah readings), so no whole-chapter 整篇朗讀 entry.
    key: 'leviticus',
    bookId: 3,
    prefix: 'leviticus',
    chapters: 27,
    cover: 'preset:book-leviticus',
    legacySetIds: [],
  },
  {
    // 民數記 follows 利未記 on the shelf (Bible order). Also section-recorded
    // verse by verse (Melody's Torah readings), so no whole-chapter 整篇朗讀 entry.
    key: 'numbers',
    bookId: 4,
    prefix: 'numbers',
    chapters: 36,
    cover: 'preset:book-numbers',
    legacySetIds: [],
  },
  {
    // 申命記 follows 民數記 on the shelf (Bible order). Same as the rest of the
    // Torah: section-recorded verse by verse (Melody's Torah readings), so no
    // whole-chapter 整篇朗讀 entry.
    key: 'deuteronomy',
    bookId: 5,
    prefix: 'deuteronomy',
    chapters: 34,
    cover: 'preset:book-deuteronomy',
    legacySetIds: [],
  },
  {
    key: 'psalms',
    bookId: 19,
    prefix: 'psalm',
    chapters: 150,
    // Until a chapter has its own picture, it shows the book's cover
    // (public/set-backgrounds/books/<key>.jpg, preset `book-<key>`).
    cover: 'preset:book-psalms',
    // The five books of the Psalter.
    sections: [
      { n: 1, from: 1, to: 41 },
      { n: 2, from: 42, to: 72 },
      { n: 3, from: 73, to: 89 },
      { n: 4, from: 90, to: 106 },
      { n: 5, from: 107, to: 150 },
    ],
    // The earlier range sets (one whole psalm per card). Kept — share links,
    // scores and class assignments still point at them — but folded out of
    // the 經文組 list; their page points readers here.
    legacySetIds: [
      'psalms-1-41', 'psalms-42-72', 'psalms-73-89', 'psalms-90-106', 'psalms-107-150',
      'psalms-book-i-esv', 'psalms-book-ii-esv', 'psalms-book-iii-esv', 'psalms-book-iv-esv', 'psalms-book-v-esv',
      ...['1-41', '42-72', '73-89', '90-106', '107-150'].flatMap(r => [`psalms-${r}-kjv`, `psalms-${r}-niv`]),
    ],
    // Whole-chapter readings already recorded on those range sets — one
    // recording per psalm (Melody Hwang's ESV, 瑞爸's 和合本). A chapter's
    // 整篇朗讀 plays them from there: same audio, nothing copied. `setIds`
    // follow `sections` (one range set per book of the Psalter).
    // Where each verse starts in those ESV recordings (src/lib/narrationClips.js),
    // so a chapter's verses are heard in Melody's voice one by one.
    clipTimes: { esv: '/narration/psalms-esv.json' },
    narration: {
      cuv: { setIds: ['psalms-1-41', 'psalms-42-72', 'psalms-73-89', 'psalms-90-106', 'psalms-107-150'], reference: (n) => `詩篇 ${n}` },
      esv: { setIds: ['psalms-book-i-esv', 'psalms-book-ii-esv', 'psalms-book-iii-esv', 'psalms-book-iv-esv', 'psalms-book-v-esv'], reference: (n) => `Psalm ${n}` },
    },
  },
  {
    key: 'proverbs',
    bookId: 20,
    prefix: 'proverbs',
    chapters: 31,
    cover: 'preset:book-proverbs',
    legacySetIds: [],
    clipTimes: { esv: '/narration/proverbs-esv.json' },
    // Melody Hwang's ESV readings live on the chapter sets themselves.
    narration: {
      esv: { setId: (n) => `proverbs-${String(n).padStart(3, '0')}-esv`, reference: (n) => `Proverbs ${n}` },
    },
  },
  {
    key: 'song',
    bookId: 22,
    prefix: 'song',
    chapters: 8,
    cover: 'preset:book-song',
    legacySetIds: [],
    clipTimes: { esv: '/narration/song-esv.json' },
    // Melody Hwang's ESV readings, on 瑞爸's "Song of Songs (narrated by
    // Melody Hwang)" set.
    narration: {
      esv: { setId: () => 'custom-1787731717733', reference: (n) => `SS ${n}` },
    },
  },
];

// The two versions books are published in.
export const BOOK_VERSIONS = ['cuv', 'esv'];

const BOOK_SET_RX = new RegExp(`^(${VERSE_BOOKS.map(b => b.prefix).join('|')})-(\\d{3})(?:-(esv))?$`);

export function bookByKey(key) {
  return VERSE_BOOKS.find(b => b.key === key) || null;
}

// The version a reader sees a book in: ESV for the English Bibles, 和合本 otherwise.
export function bookVersionFor(version) {
  return ['esv', 'kjv', 'niv', 'en'].includes(String(version || '')) ? 'esv' : 'cuv';
}

export function bookSetId(book, chapter, bookVersion = 'cuv') {
  const id = `${book.prefix}-${String(chapter).padStart(3, '0')}`;
  return bookVersion === 'esv' ? `${id}-esv` : id;
}

// { book, chapter, version } for a book set id, else null.
export function parseBookSetId(id) {
  const m = String(id || '').match(BOOK_SET_RX);
  if (!m) return null;
  const book = VERSE_BOOKS.find(b => b.prefix === m[1]);
  const chapter = Number(m[2]);
  if (!book || chapter < 1 || chapter > book.chapters) return null;
  return { book, chapter, version: m[3] || 'cuv' };
}

export const isBookSetId = (id) => parseBookSetId(id) !== null;

const LEGACY = new Map(VERSE_BOOKS.flatMap(b => b.legacySetIds.map(id => [id, b])));
// The book an older range set (詩篇 1-41 …) was folded into, else null.
export const bookForLegacySetId = (id) => LEGACY.get(String(id || '')) || null;

// Hidden from the 經文組 list (still found by search, favorites and links).
export const isFoldedIntoBook = (id) => isBookSetId(id) || LEGACY.has(String(id || ''));

// The book's name in the reader's language, from the app's Bible-book table.
export function bookName(book, bibleBooks, uiLang = 'zh') {
  const b = (bibleBooks || []).find(x => x.id === book.bookId);
  if (!b) return book.key;
  const lang = String(uiLang || 'zh');
  if (lang === 'zh') return b.names[0];
  if (lang === 'cuvs' || lang === 'zhcn') return b.cn?.[0] || b.names[0];
  if (lang === 'ja') return { 1: '創世記', 2: '出エジプト記', 3: 'レビ記', 4: '民数記', 5: '申命記', 19: '詩編', 20: '箴言', 22: '雅歌' }[book.bookId] || b.names[0];
  if (lang === 'ko') return { 1: '창세기', 2: '출애굽기', 3: '레위기', 4: '민수기', 5: '신명기', 19: '시편', 20: '잠언', 22: '아가' }[book.bookId] || b.names[2];
  const local = { id: b.idn, ms: b.msy, pt: b.pt, fr: b.fr, ru: b.ru, hi: b.hi, km: b.km }[lang];
  return local || b.names[2];
}

// Where a chapter set's whole-chapter recording lives: { setId, reference }
// in an older range set, or null when the book has none for this version.
export function chapterNarrationSource(id) {
  const parsed = parseBookSetId(id);
  const narration = parsed?.book.narration?.[parsed.version];
  if (!narration) return null;
  // `setIds` follow the book's sections (Psalms' range sets); `setId(n)` names
  // the set for chapter n directly.
  const section = (parsed.book.sections || []).findIndex(s => parsed.chapter >= s.from && parsed.chapter <= s.to);
  const setId = narration.setId ? narration.setId(parsed.chapter) : narration.setIds?.[section];
  return setId ? { setId, reference: narration.reference(parsed.chapter) } : null;
}

// The listening-player card for a chapter's 整篇朗讀: the whole chapter as one
// card whose reference matches the recording. Text comes from the range set
// the reader recorded from (`sourceVerse`) when the app has it, else the
// chapter's own verses. `homeSetId` keeps exit, share, favourite and the
// chapter's own picture/music on the chapter; `voiceSetId` finds the audio.
export function chapterNarrationCard(chapterSet, source, sourceVerse) {
  const joiner = chapterSet.language === 'esv' ? ' ' : '';
  const text = sourceVerse?.text || (chapterSet.verses || []).map(v => v.text).join(joiner);
  const verse = { id: `${chapterSet.id}-whole`, reference: source.reference, title: chapterSet.title, text };
  return {
    id: chapterSet.id,
    homeSetId: chapterSet.id,
    voiceSetId: source.setId,
    title: chapterSet.title,
    language: chapterSet.language,
    verses: [verse],
    startVerse: verse,
    playOrder: 'sequential',
    background: chapterSet.background || '',
    backgroundMime: chapterSet.backgroundMime || '',
    bgMusic: chapterSet.bgMusic || '',
    bgMusicMime: chapterSet.bgMusicMime || '',
    // Play the recording this button is named after, not whoever else
    // recorded the same psalm last.
    forceOwnerLayer: true,
  };
}
