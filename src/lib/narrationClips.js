// 經文書: a whole-chapter recording heard verse by verse.
//
// Melody Hwang read each psalm in one take (one recording per psalm, kept on
// the older range sets). scripts/narration-cuts/ worked out where each verse
// starts in that recording; public/narration/<book>-<version>.json keeps the
// times. A chapter set's verse then plays its own stretch of the same file —
// nothing re-uploaded, nothing copied.
//
// File shape: { v: 1, analysis: <ANALYSIS_VERSION>, chapters: { "<n>": {
//   voiceId, cuts: [t0, t1, …, tEnd], an: [[speechStart, speechEnd, pauseStart, pauseEnd, …], …] } } }
// — verse k (0-based) runs from cuts[k] to cuts[k + 1], in seconds; an[k] is
// that clip measured by voiceAnalysis.analyzePcm (times from the clip's
// start), so the read-along follows Melody's real pauses. voiceId
// pins the recording the times were measured on: a replaced recording drops
// back to its usual behaviour until the times are measured again.

import { BOOK_VERSIONS, VERSE_BOOKS, bookSetId, chapterNarrationSource, parseBookSetId } from '../data/verseBooks.js';
import { voiceBucketFor } from './sets.js';
import { normalizeVerseReferenceKey } from './verseRef.js';

// an[k] → the clip's voiceAnalysis ({ v, dur, speech, pauses }), or null.
export function clipAnalysis(flat, dur, version) {
  if (!Array.isArray(flat) || flat.length < 2 || flat.length % 2 || !version) return null;
  const pauses = [];
  for (let i = 2; i < flat.length; i += 2) pauses.push([flat[i], flat[i + 1]]);
  return { v: version, dur: Math.round(dur * 100) / 100, speech: [flat[0], flat[1]], pauses };
}

// Verse k's stretch of the chapter recording, or null when the times don't fit.
export function clipBounds(cuts, k) {
  if (!Array.isArray(cuts) || k < 0 || k + 1 >= cuts.length) return null;
  const start = Number(cuts[k]);
  const end = Number(cuts[k + 1]);
  if (!Number.isFinite(start) || !Number.isFinite(end) || end - start < 0.3) return null;
  return { start, end };
}

// { [verse reference]: recording } — each verse a clip of the chapter's one
// recording. Empty when the times were measured on another recording or don't
// match the chapter's verse count.
export function clipRecordings(verses, rec, bucket, entry, analysisVersion = 0) {
  const out = {};
  if (!rec?.voiceId || !entry || entry.voiceId !== rec.voiceId) return out;
  if (!Array.isArray(verses) || entry.cuts?.length !== verses.length + 1) return out;
  verses.forEach((verse, k) => {
    const clip = clipBounds(entry.cuts, k);
    if (!verse?.reference || !clip) return;
    out[verse.reference] = {
      ...rec,
      voiceBucket: bucket,
      clip,
      voiceDur: Math.round((clip.end - clip.start) * 100) / 100,
      // This stretch's own measurement — the recording's stored one is of the
      // whole chapter.
      voiceAnalysis: clipAnalysis(entry.an?.[k], clip.end - clip.start, analysisVersion),
    };
  });
  return out;
}

const fileCache = new Map();
const loadTimes = (url, fetchImpl) => {
  if (!fileCache.has(url)) {
    fileCache.set(url, fetchImpl(url).then(r => (r.ok ? r.json() : null)).catch(() => null));
  }
  return fileCache.get(url);
};

// The clips for a 經文書 chapter set read in `version`, or {}.
// getVoices(bucket) → { voices } (setVoiceApi.getAll).
export async function loadChapterClips({ setId, verses, version, getVoices, fetchImpl = globalThis.fetch }) {
  const parsed = parseBookSetId(setId);
  const url = parsed?.book.clipTimes?.[parsed.version];
  const source = chapterNarrationSource(setId);
  if (!url || !source || !fetchImpl) return {};
  const bucket = voiceBucketFor(source.setId, version);
  const [times, res] = await Promise.all([
    loadTimes(url, fetchImpl),
    Promise.resolve(getVoices(bucket)).catch(() => null),
  ]);
  const entry = times?.v === 1 ? times.chapters?.[String(parsed.chapter)] : null;
  return clipRecordings(verses, res?.voices?.[source.reference], bucket, entry, Number(times?.analysis) || 0);
}

// ── Any verse of a narrated book, from anywhere ──────────────────────────
// 今天的經文, a single-verse card, or a set read through 語言切換 can land on a
// verse Melody already read (Psalms, Proverbs, Song of Songs in ESV). The
// chapter set's clips only reach readers who opened that chapter, so these
// helpers find the stretch of the chapter recording for any reference.

// { bookId, chapter, from, to } for one verse or a run of verses in one
// chapter ("創世記 1:3", "Genesis 1:3-5"); null for anything else.
export function verseSpan(reference) {
  const m = /^(\d+)\|(\d+):(\d+)(?:-(\d+))?$/.exec(normalizeVerseReferenceKey(reference || ''));
  if (!m) return null;
  const [bookId, chapter, from] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const to = m[4] ? Number(m[4]) : from;
  return chapter >= 1 && from >= 1 && to >= from ? { bookId, chapter, from, to } : null;
}

// { book, chapter, from, to, chapterSetId } when `reference` is one verse (or
// a run of verses in one chapter) of a book with clip times for `version`.
export function bookNarrationSpot(reference, version) {
  const span = verseSpan(reference);
  if (!span || !version) return null;
  const book = VERSE_BOOKS.find(b => b.bookId === span.bookId);
  if (!book?.clipTimes?.[version] || !BOOK_VERSIONS.includes(version)) return null;
  const { chapter, from, to } = span;
  if (chapter > book.chapters) return null;
  return { book, chapter, from, to, chapterSetId: bookSetId(book, chapter, version) };
}

// Readings recorded in sections rather than per chapter set: Melody Hwang's
// ESV Torah, one recording per part of a chapter that a weekly portion reads
// (on the 妥拉 sets, bucket `parasha-<key>-full@esv`). The times file lists
// every section: { bk: book, c: chapter, f: first verse, t: last verse,
// b: bucket, r: reference, voiceId, cuts, an } (scripts/narration-cuts).
export const SECTION_NARRATIONS = [
  { version: 'esv', books: [1, 2, 3, 4, 5], url: '/narration/torah-esv.json' },
];

// The catalog entry reading `reference` in `version`, else null.
export function sectionNarrationSpot(reference, version) {
  const span = verseSpan(reference);
  if (!span || !version) return null;
  const catalog = SECTION_NARRATIONS.find(c => c.version === version && c.books.includes(span.bookId));
  return catalog ? { catalog, ...span } : null;
}

// The section of `times` holding all of span's verses, else null.
export function sectionFor(times, span) {
  if (times?.v !== 1 || !Array.isArray(times.sections) || !span) return null;
  return times.sections.find(s => s.bk === span.bookId && s.c === span.chapter && s.f <= span.from && span.to <= s.t) || null;
}

// Verses from..to (1-based) of a chapter's times entry as one clip, with the
// verses' own measurements joined into one analysis (the gap between two
// verses becomes a pause). null when the times don't reach that far.
export function spanClip(entry, from, to, analysisVersion = 0) {
  const cuts = entry?.cuts;
  if (!Array.isArray(cuts) || from < 1 || to < from || to >= cuts.length) return null;
  const clip = clipBounds([cuts[from - 1], cuts[to]], 0);
  if (!clip) return null;
  const dur = clip.end - clip.start;
  if (from === to) return { clip, voiceAnalysis: clipAnalysis(entry.an?.[from - 1], dur, analysisVersion) };
  const pauses = [];
  let speech = null;
  let prevEnd = null;
  for (let k = from - 1; k < to; k += 1) {
    const flat = entry.an?.[k];
    if (!Array.isArray(flat) || flat.length < 2 || flat.length % 2) return { clip, voiceAnalysis: null };
    const off = Number(cuts[k]) - clip.start;
    if (prevEnd !== null) pauses.push([prevEnd, flat[0] + off]);
    for (let i = 2; i < flat.length; i += 2) pauses.push([flat[i] + off, flat[i + 1] + off]);
    speech = speech ? [speech[0], flat[1] + off] : [flat[0] + off, flat[1] + off];
    prevEnd = flat[1] + off;
  }
  const r2 = (x) => Math.round(x * 100) / 100;
  return {
    clip,
    voiceAnalysis: analysisVersion
      ? { v: analysisVersion, dur: r2(dur), speech: speech.map(r2), pauses: pauses.map(p => p.map(r2)) }
      : null,
  };
}

// { [verse.reference]: recording } — every verse in `verses` that a narrated
// book covers, read in `version`, as its stretch of the chapter recording.
// `getVoices(bucket)` → { voices } (setVoiceApi.getAll). `narration: true`
// marks these so the player can list them as their own voice choice.
export async function loadVerseClips({ verses, version, getVoices, fetchImpl = globalThis.fetch }) {
  const out = {};
  if (!Array.isArray(verses) || !fetchImpl) return out;
  const voiceCache = new Map();
  const voicesOf = (bucket) => {
    if (!voiceCache.has(bucket)) voiceCache.set(bucket, Promise.resolve(getVoices(bucket)).catch(() => null));
    return voiceCache.get(bucket);
  };
  await Promise.all(verses.map(async (verse) => {
    const spot = bookNarrationSpot(verse?.reference, version);
    const source = spot && chapterNarrationSource(spot.chapterSetId);
    if (!source) {
      const sec = sectionNarrationSpot(verse?.reference, version);
      if (!sec) return;
      const times = await loadTimes(sec.catalog.url, fetchImpl);
      const entry = sectionFor(times, sec);
      if (!entry?.b || !entry.r) return;
      // `x`: verses whose cut didn't pass the listening check — computer voice.
      if (Array.isArray(entry.x) && entry.x.some(v => v >= sec.from && v <= sec.to)) return;
      const res = await voicesOf(entry.b);
      const rec = res?.voices?.[entry.r];
      if (!rec?.voiceId || entry.voiceId !== rec.voiceId) return;
      const span = spanClip(entry, sec.from - entry.f + 1, sec.to - entry.f + 1, Number(times?.analysis) || 0);
      if (!span) return;
      out[verse.reference] = {
        ...rec,
        voiceBucket: entry.b,
        clip: span.clip,
        voiceDur: Math.round((span.clip.end - span.clip.start) * 100) / 100,
        voiceAnalysis: span.voiceAnalysis,
        narration: true,
      };
      return;
    }
    const bucket = voiceBucketFor(source.setId, version);
    const [times, res] = await Promise.all([loadTimes(spot.book.clipTimes[version], fetchImpl), voicesOf(bucket)]);
    const rec = res?.voices?.[source.reference];
    const entry = times?.v === 1 ? times.chapters?.[String(spot.chapter)] : null;
    if (!rec?.voiceId || !entry || entry.voiceId !== rec.voiceId) return;
    const span = spanClip(entry, spot.from, spot.to, Number(times?.analysis) || 0);
    if (!span) return;
    out[verse.reference] = {
      ...rec,
      voiceBucket: bucket,
      clip: span.clip,
      voiceDur: Math.round((span.clip.end - span.clip.start) * 100) / 100,
      voiceAnalysis: span.voiceAnalysis,
      narration: true,
    };
  }));
  return out;
}
