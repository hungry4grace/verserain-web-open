// 希臘文聖經（版本 'el'，瑞爸 2026-12-13「1A 2A 3B 4A 5B」）。
//
// 文本：新約＝SBL 希臘文新約 SBLGNT（2010；可免費散布、要註明出處），舊約＝Swete 的七十士譯本
// （1909–1930；Greek Source Bible 的轉錄，CC0）。發音用裝置內建的現代希臘語聲音
// （speechLang.js：el → el-GR），不做真人錄音。
//
// - 新約：bolls.life 的 SBLGNT，跟希伯來文同一個來源。每個詞後面帶 Strong's 編號和詞性標記
//   （ἠγάπησεν<S>25</S><m>V-AAI-3S</m>），cleanGreekBollsText 把標記拿掉。
// - 舊約：public/greek-ot/01.json … 39.json（scripts/greek-ot/build.py 產生，不靠任何外站），
//   章節用英文（＝和合本）編號；和合本有、七十士譯本沒有對到的節（例如創 32:2）回 null。
//
// 回傳形狀跟 fetchVerseFromBolls 一樣：一段文字。整章用 '؛ ' 隔開每一節（splitVersePhrases
// 認得這個分隔），指定節數用空格接起來。
// Tests: node --test src/lib/greekBible.test.mjs

import { stripBollsMarkup } from './bibleTextMarkup.js';

export const GREEK_VERSION = 'el';
export const GREEK_NT_SLUG = 'SBLGNT';
export const GREEK_OT_DIR = '/greek-ot';
export const GREEK_FIRST_NT_BOOK = 40;

// 希臘文聖經的書卷名（希臘文聖經的慣用標題）與縮寫，順序＝英文書卷編號 1–66。
export const GREEK_BOOK_NAMES = [
  'Γένεσις', 'Ἔξοδος', 'Λευϊτικόν', 'Ἀριθμοί', 'Δευτερονόμιον', 'Ἰησοῦς Ναυή', 'Κριταί', 'Ῥούθ',
  'Βασιλειῶν Α′', 'Βασιλειῶν Β′', 'Βασιλειῶν Γ′', 'Βασιλειῶν Δ′', 'Παραλειπομένων Α′', 'Παραλειπομένων Β′',
  'Ἔσδρας', 'Νεεμίας', 'Ἐσθήρ', 'Ἰώβ', 'Ψαλμοί', 'Παροιμίαι', 'Ἐκκλησιαστής', 'ᾎσμα ᾈσμάτων',
  'Ἠσαΐας', 'Ἰερεμίας', 'Θρῆνοι', 'Ἰεζεκιήλ', 'Δανιήλ', 'Ὡσηέ', 'Ἰωήλ', 'Ἀμώς', 'Ὀβδίου', 'Ἰωνᾶς',
  'Μιχίας', 'Ναούμ', 'Ἀμβακούμ', 'Σοφονίας', 'Ἀγγαῖος', 'Ζαχαρίας', 'Μαλαχίας',
  'Κατὰ Ματθαῖον', 'Κατὰ Μᾶρκον', 'Κατὰ Λουκᾶν', 'Κατὰ Ἰωάννην', 'Πράξεις Ἀποστόλων', 'Πρὸς Ῥωμαίους',
  'Πρὸς Κορινθίους Α′', 'Πρὸς Κορινθίους Β′', 'Πρὸς Γαλάτας', 'Πρὸς Ἐφεσίους', 'Πρὸς Φιλιππησίους',
  'Πρὸς Κολοσσαεῖς', 'Πρὸς Θεσσαλονικεῖς Α′', 'Πρὸς Θεσσαλονικεῖς Β′', 'Πρὸς Τιμόθεον Α′', 'Πρὸς Τιμόθεον Β′',
  'Πρὸς Τίτον', 'Πρὸς Φιλήμονα', 'Πρὸς Ἑβραίους', 'Ἰακώβου', 'Πέτρου Α′', 'Πέτρου Β′',
  'Ἰωάννου Α′', 'Ἰωάννου Β′', 'Ἰωάννου Γ′', 'Ἰούδα', 'Ἀποκάλυψις Ἰωάννου',
];
export const GREEK_BOOK_ABBRS = [
  'Γεν.', 'Ἐξ.', 'Λευ.', 'Ἀριθ.', 'Δευτ.', 'Ἰησ. Ν.', 'Κριτ.', 'Ῥούθ',
  'Βασ. Α′', 'Βασ. Β′', 'Βασ. Γ′', 'Βασ. Δ′', 'Παραλ. Α′', 'Παραλ. Β′',
  'Ἔσδρ.', 'Νεεμ.', 'Ἐσθ.', 'Ἰώβ', 'Ψαλμ.', 'Παροιμ.', 'Ἐκκλ.', 'ᾎσμ.',
  'Ἠσ.', 'Ἰερεμ.', 'Θρὴν.', 'Ἰεζ.', 'Δαν.', 'Ὡσ.', 'Ἰωήλ', 'Ἀμ.', 'Ὀβδ.', 'Ἰων.',
  'Μιχ.', 'Ναούμ', 'Ἀμβ.', 'Σοφ.', 'Ἀγγ.', 'Ζαχ.', 'Μαλ.',
  'Ματθ.', 'Μᾶρκ.', 'Λουκ.', 'Ἰωάν.', 'Πράξ.', 'Ῥωμ.',
  'Ἡ Κορ.', 'Β΄ Κορ.', 'Γαλ.', 'Ἐφ.', 'Φιλιπ.',
  'Κολ.', 'Ἡ Θεσ.', 'Β΄ Θεσ.', 'Ἡ Τιμ.', 'Β΄ Τιμ.',
  'Τίτ.', 'Φιλημ.', 'Ἑβρ.', 'Ἰακ.', 'Ἡ Πέτρ.', 'Β΄ Πέτρ.',
  'Ἡ Ἰωάν.', 'Β΄ Ἰωάν.', 'Γ΄ Ἰωάν.', 'Ἰούδ.', 'Ἀποκ.',
];

// 書卷名／縮寫；不在 1–66 的編號回 ''。
export function greekBookName(bookId, { abbr = false } = {}) {
  const n = Number(bookId);
  const table = abbr ? GREEK_BOOK_ABBRS : GREEK_BOOK_NAMES;
  return Number.isInteger(n) && n >= 1 && n <= table.length ? table[n - 1] : '';
}

// 希臘文的書卷名／縮寫 → 書卷編號（出處像「Κατὰ Ἰωάννην 3:16」「Ματθ. 19:14」）。
// 比對前拿掉重音、氣息符號、撇號、句點、空格，詞尾 ς 當 σ；找不到回 null。
export function greekLookupKey(s) {
  return String(s || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f\u1fbd-\u1ffc\u2032']/g, '')
    .toLowerCase()
    .replace(/ς/g, 'σ')
    .replace(/[.\s·]+/g, '');
}
const GREEK_BOOK_LOOKUP = new Map();
for (let i = 1; i <= GREEK_BOOK_NAMES.length; i++) {
  GREEK_BOOK_LOOKUP.set(greekLookupKey(GREEK_BOOK_NAMES[i - 1]), i);
  GREEK_BOOK_LOOKUP.set(greekLookupKey(GREEK_BOOK_ABBRS[i - 1]), i);
}
export function greekBookIdFor(name) {
  return GREEK_BOOK_LOOKUP.get(greekLookupKey(name)) || null;
}

// "43|3:16"／"43|3:16-18"／"43|3:16,18"／"43|3"（整章）→ { bookId, chapter, verses }；
// verses 是要的節號（已排序、去重），整章是 null。看不懂的回 null。
export function parseGreekKey(normalizedKey) {
  const [bookPart, chapterVerse] = String(normalizedKey || '').split('|');
  const bookId = parseInt(bookPart, 10);
  if (!Number.isInteger(bookId) || bookId < 1 || bookId > 66 || !chapterVerse) return null;
  const colonIdx = chapterVerse.indexOf(':');
  const chapter = parseInt(colonIdx < 0 ? chapterVerse : chapterVerse.slice(0, colonIdx), 10);
  if (!Number.isInteger(chapter) || chapter < 1) return null;
  if (colonIdx < 0) return { bookId, chapter, verses: null };
  const verses = [];
  for (const part of chapterVerse.slice(colonIdx + 1).split(',')) {
    const r = part.trim().match(/^(\d+)\s*-\s*(\d+)$/);
    if (r) {
      for (let v = +r[1]; v <= +r[2]; v++) verses.push(v);
    } else {
      const v = parseInt(part, 10);
      if (Number.isInteger(v)) verses.push(v);
    }
  }
  if (!verses.length) return null;
  return { bookId, chapter, verses: [...new Set(verses)].sort((a, b) => a - b) };
}

// bolls 的 SBLGNT：拿掉 Strong's 編號、詞性標記、編輯記號（<sup>[*]</sup>），只留經文。
export function cleanGreekBollsText(text) {
  return stripBollsMarkup(String(text || ''))
    // SBLGNT's editorial signs (⸀ obelus before a word the editors doubt, ⸂ ⸃ brackets).
    .replace(/[\u2E00-\u2E7F]/g, '')
    .replace(/\s+([,.;:?!])/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

const otBooks = new Map(); // bookId → Promise<{ "章:節": 經文 } | null>
const ntChapters = new Map(); // "bookId|chapter" → Promise<{ 節: 經文 } | null>

function jsonResponse(res) {
  return res && res.ok ? res.json() : null;
}

// 舊約一卷書（public/greek-ot/<編號>.json）；失敗回 null，下一次會再試。
export function loadGreekOtBook(bookId, { fetchImpl = globalThis.fetch, otDir = GREEK_OT_DIR } = {}) {
  const key = Number(bookId);
  if (!otBooks.has(key)) {
    const p = (fetchImpl ? fetchImpl(`${otDir}/${String(key).padStart(2, '0')}.json`).then(jsonResponse) : Promise.resolve(null))
      .catch(() => null)
      .then((data) => {
        if (!data || typeof data !== 'object') { otBooks.delete(key); return null; }
        return data;
      });
    otBooks.set(key, p);
  }
  return otBooks.get(key);
}

// 新約一章（bolls SBLGNT 的 get-text）；失敗回 null，下一次會再試。
export function loadGreekNtChapter(bookId, chapter, { fetchImpl = globalThis.fetch } = {}) {
  const key = `${bookId}|${chapter}`;
  if (!ntChapters.has(key)) {
    const url = `https://bolls.life/get-text/${GREEK_NT_SLUG}/${bookId}/${chapter}/`;
    const p = (fetchImpl ? fetchImpl(url).then(jsonResponse) : Promise.resolve(null))
      .then((rows) => {
        if (!Array.isArray(rows) || !rows.length) { ntChapters.delete(key); return null; }
        const out = {};
        for (const r of rows) {
          const text = cleanGreekBollsText(r?.text);
          if (text && Number.isInteger(Number(r.verse))) out[Number(r.verse)] = text;
        }
        return out;
      })
      .catch(() => { ntChapters.delete(key); return null; });
    ntChapters.set(key, p);
  }
  return ntChapters.get(key);
}

function chapterVerses(table, chapter) {
  const out = [];
  for (const k of Object.keys(table)) {
    const [c, v] = k.split(':');
    if (Number(c) === chapter && /^\d+$/.test(v)) out.push(Number(v));
  }
  return out.sort((a, b) => a - b);
}

// 這一段的希臘文經文：整章（'؛ ' 隔開每一節）或指定的節（空格接起來）；找不到回 null。
// fetchVerseFromBolls／fetchPassageForVersion 遇到版本 'el' 都交給這裡（沒有 9 節的上限）。
export async function fetchGreekPassage(normalizedKey, opts = {}) {
  const p = parseGreekKey(normalizedKey);
  if (!p) return null;
  let lookup;
  let nums = p.verses;
  if (p.bookId < GREEK_FIRST_NT_BOOK) {
    const book = await loadGreekOtBook(p.bookId, opts);
    if (!book) return null;
    lookup = (v) => book[`${p.chapter}:${v}`] || null;
    if (!nums) nums = chapterVerses(book, p.chapter);
  } else {
    const chap = await loadGreekNtChapter(p.bookId, p.chapter, opts);
    if (!chap) return null;
    lookup = (v) => chap[v] || null;
    if (!nums) nums = Object.keys(chap).map(Number).sort((a, b) => a - b);
  }
  const texts = nums.map(lookup).filter(Boolean);
  return texts.length ? texts.join(p.verses ? ' ' : '؛ ') : null;
}
