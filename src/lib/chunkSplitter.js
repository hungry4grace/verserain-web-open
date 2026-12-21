// Game-only finer chunking on top of the canonical phrase split.
//
// splitVersePhrases() stays the single source of truth for reading,
// bilingual alignment and voice. This module only decides how finely the
// GAME cuts each canonical phrase into tap-blocks. Every new verse starts
// at F0 (canonical phrases); only repeats of that same verse fragment
// further, per-verse (see the mastery store at the bottom).
//
// Levels:
//   F0 clause      — canonical phrases, unchanged
//   F1 sub-clause  — ~6 visible chars CJK / ~5 words Latin
//   F2 word-group  — ~4 visible chars CJK / ~3 words Latin
//   F3 near-word   — 2–3 visible chars CJK / 2+ words Latin, guarded
//
// Guards at every level: protected biblical names are never split,
// Hebrew maqqef groups stay joined, Korean clause endings stay intact,
// and any unsafe finer cut falls back to the coarser chunk.

import segmentScripture from '../../contrib/semantic-scripture-segmenter/src/index.js';
import {
  splitVersePhrases, splitKoreanClauses, splitHebrewClauses,
  cleanPhraseBlock, hasReadablePhraseContent, isKoreanText, isHebrewText, isChineseHanText,
} from './phraseSplitter.js';

export const CHUNK_LEVELS = [0, 1, 2, 3];

// The square board is always 2x2, and neither square nor rain mode uses
// decoy (fake) blocks any more: difficulty IS the fragmentation level.
export const SQUARE_GRID_SIZE = 2;
export const SQUARE_GRID_CELLS = SQUARE_GRID_SIZE * SQUARE_GRID_SIZE;
export function decoyCount() { return 0; }
export const MAX_CHUNK_LEVEL = 3;

export function clampChunkLevel(level) {
  const n = Number.parseInt(level, 10);
  if (!Number.isFinite(n)) return 0;
  return Math.min(MAX_CHUNK_LEVEL, Math.max(0, n));
}

const TRAILING_PUNCT = /[,，、。；;:：.?!！？]+$/u;
const hasKana = (s) => /[぀-ヿ]/u.test(String(s || ''));
const isJapaneseText = (s) => hasKana(s);

// Common protected names: an F3 char-group cut must never land inside one.
const PROTECTED_CJK = [
  '耶和華', '耶穌基督', '耶穌', '基督', '聖靈', '亞伯拉罕', '以色列', '耶路撒冷',
  '摩西', '大衛', '所羅門', '彼得', '保羅', '約翰', '馬利亞', '猶太', '撒但',
];

// Whole Chinese words that must stay inside one block. Intl.Segmenter
// knows most of them （罪人， 計謀， 律法…); rare biblical words like 褻慢
// it splits into single characters, so this list both re-merges its
// tokens and guards the no-Intl fallback's character cuts.
const CJK_WORDS = [
  ...PROTECTED_CJK,
  '褻慢', '褻瀆', '罪人', '惡人', '義人', '計謀', '道路', '座位', '律法', '思想',
  '降臨', '甘霖', '滋潤', '田地', '草地', '肉身', '恩典', '真理', '榮光', '牧者',
  '缺乏', '躺臥', '安歇', '水邊', '有福', '喜愛', '晝夜', '不從', '不站', '不坐',
  '審判', '智慧', '公義', '慈愛', '憐憫', '拯救', '應許', '子孫', '後裔', '百姓',
  '先知', '祭司', '君王', '國度', '寶座', '聖殿', '會幕', '獻祭', '燔祭', '平安祭',
  'ひとり子',
];

// A chunk must not end on one of these: they lean on the next word.
const DANGLING_END = new Set(Array.from('的地得了著過所而與及或並就'));

// Word tokens from the platform segmenter (ICU), re-merged over CJK_WORDS.
// Returns null where Intl.Segmenter is unavailable or cannot segment, so
// callers fall back to the older length-based paths.
const segmenterCache = new Map();
function wordTokens(text, locale) {
  try {
    if (typeof Intl === 'undefined' || typeof Intl.Segmenter !== 'function') return null;
    if (!segmenterCache.has(locale)) {
      try { segmenterCache.set(locale, new Intl.Segmenter(locale, { granularity: 'word' })); }
      catch { segmenterCache.set(locale, null); }
    }
    const seg = segmenterCache.get(locale);
    if (!seg) return null;
    let tokens = [...seg.segment(String(text || ''))]
      .filter((part) => part.isWordLike)
      .map((part) => part.segment.trim())
      .filter(Boolean);
    if (tokens.length <= 1) return null;
    // Re-merge neighbours that together form a listed word （褻+慢→褻慢）.
    const merged = [];
    for (const token of tokens) {
      const prev = merged[merged.length - 1];
      if (prev && CJK_WORDS.includes(prev + token)) merged[merged.length - 1] = prev + token;
      else merged.push(token);
    }
    tokens = merged;
    return tokens.length > 1 ? tokens : null;
  } catch { return null; }
}

// Group whole words toward a target visible length; a word is never split
// and a chunk never ends on a dangling particle （的/地/得… lean forward).
function groupWords(tokens, target) {
  const out = [];
  let buf = [];
  const flush = () => { if (buf.length) { out.push(buf.join('')); buf = []; } };
  for (const token of tokens) {
    buf.push(token);
    const len = visibleLength(buf.join(''));
    const endsDangling = DANGLING_END.has(Array.from(token).pop());
    if (len >= target && !endsDangling) flush();
  }
  flush();
  // Note: a chunk may start with 的 (e.g. 的道路, 的律法) — that is a
  // natural unit. Only chunk ENDINGS must not dangle, and a chunk that is
  // a lone dangling particle folds into the previous chunk.
  const folded = [];
  for (const chunk of out) {
    const prev = folded[folded.length - 1];
    if (prev && visibleLength(chunk) === 1 && DANGLING_END.has(chunk)) folded[folded.length - 1] = prev + chunk;
    else folded.push(chunk);
  }
  return cleanChunks(folded);
}

export function visibleLength(value) {
  return Array.from(String(value || '')).filter((c) => /[\p{L}\p{N}]/u.test(c)).length;
}

function cleanChunks(list) {
  return (list || [])
    .map((p) => cleanPhraseBlock(String(p || '').replace(TRAILING_PUNCT, '')))
    .filter((p) => p && hasReadablePhraseContent(p));
}

// Chinese: segment into WORDS first (Intl.Segmenter + CJK_WORDS), then
// group whole words — a word like 罪人 or 褻慢 is never cut in half. Only
// where word segmentation is unavailable do we fall back to re-running
// the semantic segmenter with a smaller card target.
function chineseChunks(phrase, level) {
  const tokens = wordTokens(phrase, 'zh-Hant');
  if (tokens) {
    const grouped = groupWords(tokens, { 1: 6, 2: 4, 3: 2 }[level] || 6);
    if (grouped.length) return grouped;
  }
  const targets = { 1: [6, 8], 2: [4, 6], 3: [4, 5] };
  const [targetLength, maximumLength] = targets[level] || targets[1];
  try {
    const result = segmentScripture(phrase, { targetLength, maximumLength });
    if (!result || result.healthState === 'NEEDS_REPAIR' || !result.fragments?.length) return [phrase];
    let out = cleanChunks(result.fragments);
    if (!out.length) return [phrase];
    if (level >= 3) out = out.flatMap((chunk) => cjkNearWord(chunk, 3));
    return out.length ? out : [phrase];
  } catch {
    return [phrase];
  }
}

// F3 fallback for CJK scripts (no word segmenter): group characters but
// never cut inside a listed word or protected name — a cut that would
// land inside one extends to the end of that word instead.
function cjkNearWord(chunk, size = 3) {
  if (visibleLength(chunk) <= size) return [chunk];
  if (PROTECTED_CJK.some((name) => chunk.includes(name))) return [chunk];
  const chars = Array.from(chunk);
  // Character spans [start, end) of every listed word occurrence.
  const spans = [];
  for (const word of CJK_WORDS) {
    const w = Array.from(word);
    for (let i = 0; i + w.length <= chars.length; i++) {
      if (w.every((c, j) => chars[i + j] === c)) spans.push([i, i + w.length]);
    }
  }
  const insideSpan = (pos) => spans.find(([a, b]) => a < pos && pos < b);
  const out = [];
  let start = 0;
  let pos = 0;
  while (pos < chars.length) {
    pos += 1;
    if (pos - start >= size && pos < chars.length) {
      const span = insideSpan(pos);
      if (span) pos = span[1]; // extend past the word instead of cutting it
      if (pos - start >= size || span) {
        // Do not strand a single trailing character in the next chunk.
        if (chars.length - pos === 1) pos = chars.length;
        out.push(chars.slice(start, pos).join(''));
        start = pos;
      }
    }
  }
  if (start < chars.length) out.push(chars.slice(start).join(''));
  return cleanChunks(out).length ? cleanChunks(out) : [chunk];
}

function japaneseChunks(phrase, level) {
  const tokens = wordTokens(phrase, 'ja');
  if (tokens) {
    const grouped = groupWords(tokens, { 1: 7, 2: 5, 3: 3 }[level] || 7);
    if (grouped.length) return grouped;
  }
  const size = { 1: 7, 2: 5, 3: 3 }[level] || 7;
  if (visibleLength(phrase) <= size) return [phrase];
  if (level >= 3) return cjkNearWord(phrase, 3);
  const chars = Array.from(phrase);
  const out = [];
  let buf = '';
  for (const ch of chars) {
    buf += ch;
    if (visibleLength(buf) >= size) { out.push(buf); buf = ''; }
  }
  if (buf) {
    if (visibleLength(buf) === 1 && out.length) out[out.length - 1] += buf;
    else out.push(buf);
  }
  return cleanChunks(out).length ? cleanChunks(out) : [phrase];
}

// Latin and other space-delimited scripts: group whole words. A word is
// never split, so contractions, hyphenated words and numbers stay intact.
//
// Every block holds at least two words (a lone word is too fine to be a
// useful memory cue): a leftover single word joins the block before it, and
// only a phrase that is itself one word stays one block. Function words that
// lean on what follows (the, your, in, shall …) never end a block: they open
// the next block, or take the next word along when the block would be left
// with a single word.
const LATIN_TARGET = { 1: 5, 2: 3, 3: 2 };
// Vietnamese separates syllables, not words, with spaces.
const VIETNAMESE_TARGET = { 1: 7, 2: 5, 3: 3 };
const isVietnameseText = (s) => /[ăâđêôơưạảấầẩẫậắằẳẵặẹẻẽếềểễệỉịọỏốồổỗộớờởỡợụủứừửữựỳỵỷỹ]/iu.test(String(s || ''));
const LEANING_WORDS = new Set([
  // English (incl. KJV)
  'a', 'an', 'the', 'my', 'thy', 'thine', 'your', 'his', 'her', 'our', 'their', 'its', 'mine',
  'of', 'to', 'in', 'into', 'unto', 'with', 'by', 'for', 'from', 'on', 'upon', 'at', 'as', 'than',
  'through', 'over', 'under', 'about', 'after', 'before', 'against', 'among', 'within', 'without',
  'and', 'but', 'or', 'nor', 'that', 'which', 'who', 'whom', 'whose', 'whosoever', 'if', 'when',
  // (have / hath stay out: in Scripture they are as often the main verb —
  // "have everlasting life".)
  'is', 'are', 'was', 'were', 'be', 'am', 'art', 'shall', 'shalt',
  'will', 'wilt', 'should', 'would', 'may', 'might', 'can', 'could', 'must', 'let', 'do', 'doth', 'did',
  // Spanish / Portuguese
  'el', 'la', 'los', 'las', 'un', 'una', 'de', 'del', 'al', 'en', 'y', 'e', 'que', 'por', 'para',
  'con', 'mi', 'tu', 'su', 'sus', 'mis', 'tus', 'o', 'os', 'as', 'um', 'uma', 'do', 'da', 'dos',
  'das', 'em', 'no', 'na', 'nos', 'nas', 'com', 'meu', 'teu', 'seu', 'ha', 'han', 'he', 'es', 'son',
  // French
  'le', 'les', 'une', 'du', 'des', 'à', 'au', 'aux', 'et', 'qui', 'pour', 'par', 'avec',
  'mon', 'ton', 'son', 'ma', 'ta', 'sa', 'mes', 'tes', 'ses', 'ne',
  // German
  'der', 'die', 'das', 'den', 'dem', 'ein', 'eine', 'einen', 'und', 'zu', 'mit', 'von', 'auf',
  'für', 'dein', 'mein', 'sein', 'deine', 'meine', 'seine',
  // Indonesian / Malay
  'yang', 'dan', 'di', 'ke', 'dari', 'untuk', 'dengan', 'akan',
  // Russian
  'в', 'и', 'на', 'с', 'к', 'по', 'не', 'от', 'для', 'о', 'во', 'со',
]);
const bareWord = (w) => String(w || '').toLowerCase().replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '');

export function groupLatinWords(words, target) {
  if (words.length <= Math.max(2, target)) return [words];
  const out = [];
  let buf = [];
  for (let i = 0; i < words.length; i++) {
    buf.push(words[i]);
    const remaining = words.length - i - 1;
    if (buf.length < target || remaining === 1) continue; // never strand one word
    if (remaining > 0 && LEANING_WORDS.has(bareWord(words[i]))) {
      // A leaning word starts the next block when two words stay behind
      // ("Trust in | the LORD"); otherwise it takes the next word along.
      // A run of them ("lean not | unto thine") moves over together.
      let cut = buf.length - 1;
      while (cut - 1 >= 2 && LEANING_WORDS.has(bareWord(buf[cut - 1]))) cut -= 1;
      if (cut >= 2) {
        out.push(buf.slice(0, cut));
        buf = buf.slice(cut);
        continue;
      }
      if (buf.length < target + 2) continue;
    }
    out.push(buf);
    buf = [];
  }
  if (buf.length) {
    if (buf.length === 1 && out.length) out[out.length - 1].push(...buf);
    else out.push(buf);
  }
  return out;
}

function latinChunks(phrase, level) {
  const words = String(phrase || '').split(/\s+/).filter(Boolean);
  const target = (isVietnameseText(phrase) ? VIETNAMESE_TARGET : LATIN_TARGET)[level] || LATIN_TARGET[1];
  const out = cleanChunks(groupLatinWords(words, target).map((group) => group.join(' ')));
  return out.length ? out : [phrase];
}

function koreanChunks(phrase, level) {
  const params = { 1: { minChars: 6, maxChars: 20 }, 2: { minChars: 5, maxChars: 14 }, 3: { minChars: 4, maxChars: 10 } }[level];
  const out = cleanChunks(splitKoreanClauses(phrase, params));
  return out.length ? out : [phrase];
}

function hebrewChunks(phrase, level) {
  const params = { 1: { target: 18, max: 30 }, 2: { target: 12, max: 22 }, 3: { target: 8, max: 16 } }[level];
  const out = cleanChunks(splitHebrewClauses(phrase, params));
  return out.length ? out : [phrase];
}

export function splitPhraseIntoChunks(phrase, level) {
  const lv = clampChunkLevel(level);
  const source = cleanPhraseBlock(phrase);
  if (!source || lv === 0) return source ? [source] : [];
  let out;
  if (isKoreanText(source)) out = koreanChunks(source, lv);
  else if (isHebrewText(source)) out = hebrewChunks(source, lv);
  else if (isChineseHanText(source)) out = chineseChunks(source, lv);
  else if (isJapaneseText(source)) out = japaneseChunks(source, lv);
  else if (/[\p{Script=Han}぀-ヿ]/u.test(source)) out = cjkNearWord(source, lv === 3 ? 3 : lv === 2 ? 4 : 6);
  else out = latinChunks(source, lv);
  // A finer level must never produce fewer, larger chunks than the phrase.
  return out && out.length ? out : [source];
}

// Chunks for a whole verse, each tagged with its canonical phrase index so
// the post-verse review can map a missed chunk back to readable Scripture.
export function chunksWithPhraseMap(text, level) {
  const phrases = splitVersePhrases(text);
  const chunks = [];
  phrases.forEach((phrase, phraseIndex) => {
    for (const chunkText of splitPhraseIntoChunks(phrase, level)) {
      chunks.push({ text: chunkText, phraseIndex });
    }
  });
  return { phrases, chunks };
}

export function splitIntoChunks(text, level) {
  return chunksWithPhraseMap(text, level).chunks.map((c) => c.text);
}

// Score/time helpers so finer fragmentation does not inflate totals: the
// verse base is fixed by its canonical phrases and shared across chunks.
export const CHUNK_LEVEL_MULTIPLIER = [1.0, 1.15, 1.3, 1.5];
export function chunkLevelMultiplier(level) {
  return CHUNK_LEVEL_MULTIPLIER[clampChunkLevel(level)] || 1;
}
export function scoreForChunk(chunkText, phraseText) {
  const total = Math.max(1, visibleLength(phraseText));
  const share = visibleLength(chunkText) / total;
  return Math.max(10, Math.round(100 * share));
}

// ─── Per-verse mastery (adaptive level) ─────────────────────────────
// Every NEW verse starts at F0. Only repeats of that same verse move:
// simply passing promotes — a completed verse with fewer than three
// errors goes one level finer. A failed attempt demotes. Best cleared
// level is remembered.

const MASTERY_KEY = 'verserain_chunkMastery_v1';

export function masteryStorageKey(student = '') {
  return student ? `${MASTERY_KEY}:${student}` : MASTERY_KEY;
}

export function loadMastery(storage, student = '') {
  try {
    const raw = storage?.getItem(masteryStorageKey(student));
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch { return {}; }
}

function saveMastery(storage, student, map) {
  try { storage?.setItem(masteryStorageKey(student), JSON.stringify(map)); } catch { /* best-effort */ }
}

export function verseChunkLevel(storage, refKey, student = '') {
  if (!refKey) return 0;
  const entry = loadMastery(storage, student)[refKey];
  return clampChunkLevel(entry?.level ?? 0);
}

export function verseBestChunkLevel(storage, refKey, student = '') {
  if (!refKey) return 0;
  const entry = loadMastery(storage, student)[refKey];
  return clampChunkLevel(entry?.bestLevel ?? 0);
}

// Highest level this verse was passed flawlessly (no errors, no hints).
export function verseBestFlawlessLevel(storage, refKey, student = '') {
  if (!refKey) return -1;
  const entry = loadMastery(storage, student)[refKey];
  return typeof entry?.bestFlawlessLevel === 'number' ? entry.bestFlawlessLevel : -1;
}

// Gold star: passed the finest level (3) flawlessly at least once —
// either by chunk difficulty or by mask depth 3 (masked recall).
export function verseHasGoldStar(storage, refKey, student = '') {
  if (!refKey) return false;
  const entry = loadMastery(storage, student)[refKey];
  return verseBestFlawlessLevel(storage, refKey, student) >= MAX_CHUNK_LEVEL || !!entry?.goldStar;
}

// ─── Masked recall （遮字背誦） progression, stored beside chunk mastery ──
// New verses start at the depth chosen in the challenge modal (default 0);
// passing with fewer than three errors deepens the mask next time, a
// failure shallows it. Depth-3 flawless also earns the gold star.
export function verseMaskLevel(storage, refKey, student = '') {
  if (!refKey) return 0;
  const entry = loadMastery(storage, student)[refKey];
  return clampChunkLevel(entry?.maskLevel ?? 0);
}

export function recordMaskAttempt(storage, refKey, student, attempt) {
  if (!refKey) return { maskLevel: 0, promoted: false, demoted: false, goldStar: false };
  const map = loadMastery(storage, student);
  const prev = map[refKey] || { level: 0, bestLevel: 0, cleanStreak: 0 };
  const depth = clampChunkLevel(attempt.depth ?? prev.maskLevel ?? 0);
  const errors = attempt.errorCount ?? attempt.missedCount ?? 0;
  let next = depth;
  let promoted = false;
  let demoted = false;
  if (!attempt.success || attempt.health <= 0) {
    next = Math.max(0, depth - 1);
    demoted = next < depth;
  } else if (errors < 3) {
    next = Math.min(MAX_CHUNK_LEVEL, depth + 1);
    promoted = next > depth;
  }
  const goldStar = !!prev.goldStar || (attempt.success && attempt.flawless && depth >= MAX_CHUNK_LEVEL);
  map[refKey] = { ...prev, maskLevel: next, goldStar };
  saveMastery(storage, student, map);
  return { maskLevel: next, promoted, demoted, goldStar };
}

// Record one finished attempt. Returns { level, bestLevel, promoted, demoted }.
export function recordVerseAttempt(storage, refKey, student, attempt) {
  if (!refKey) return { level: 0, bestLevel: 0, promoted: false, demoted: false };
  const map = loadMastery(storage, student);
  const prev = map[refKey] || { level: 0, bestLevel: 0, cleanStreak: 0 };
  const level = clampChunkLevel(attempt.level ?? prev.level ?? 0);
  let next = level;
  // Errors are wrong taps in total; fall back to the missed-phrase count.
  const errors = attempt.errorCount ?? attempt.missedCount ?? 0;
  let promoted = false;
  let demoted = false;

  if (!attempt.success || attempt.health <= 0) {
    next = Math.max(0, level - 1);
    demoted = next < level;
  } else if (errors < 3) {
    // Simply passing this level advances to the next, finer one.
    next = Math.min(MAX_CHUNK_LEVEL, level + 1);
    promoted = next > level;
  }
  // Passing with three or more errors stays at the same level.

  const bestLevel = attempt.success ? Math.max(prev.bestLevel || 0, level) : (prev.bestLevel || 0);
  const bestFlawlessLevel = attempt.success && attempt.flawless
    ? Math.max(typeof prev.bestFlawlessLevel === 'number' ? prev.bestFlawlessLevel : -1, level)
    : (typeof prev.bestFlawlessLevel === 'number' ? prev.bestFlawlessLevel : -1);
  map[refKey] = { level: next, bestLevel, bestFlawlessLevel, cleanStreak: 0 };
  saveMastery(storage, student, map);
  return { level: next, bestLevel, promoted, demoted };
}
