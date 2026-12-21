// Run: node --test src/lib/narrationClips.test.mjs
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { bookNarrationSpot, clipAnalysis, clipBounds, clipRecordings, loadChapterClips, loadVerseClips, sectionFor, sectionNarrationSpot, spanClip, verseSpan } from './narrationClips.js';
import { cleanVoiceAnalysis } from './voiceAnalysis.js';

const verses = [{ reference: 'Psalm 23:1' }, { reference: 'Psalm 23:2' }, { reference: 'Psalm 23:3' }];
const rec = { voiceId: 'v_abc123', voiceMime: 'audio/mpeg', recordedBy: 'Melody Hwang', voiceDur: 48, voiceAnalysis: { v: 3, pauses: [] } };
const entry = { voiceId: 'v_abc123', cuts: [6.05, 9.76, 15.18, 22.03], an: [[0.25, 2.94, 1.6, 2.03], [0.27, 5.25, 2.63, 3.1], [0.59, 5.87]] };

test('each verse is its stretch of the chapter recording', () => {
  const out = clipRecordings(verses, rec, 'psalms-book-i-esv', entry);
  assert.deepEqual(Object.keys(out), ['Psalm 23:1', 'Psalm 23:2', 'Psalm 23:3']);
  assert.deepEqual(out['Psalm 23:2'].clip, { start: 9.76, end: 15.18 });
  assert.equal(out['Psalm 23:2'].voiceDur, 5.42);
  assert.equal(out['Psalm 23:2'].voiceBucket, 'psalms-book-i-esv');
  assert.equal(out['Psalm 23:2'].recordedBy, 'Melody Hwang');
  assert.equal(out['Psalm 23:2'].voiceAnalysis, null, 'without a version the measurement is not used');
  const measured = clipRecordings(verses, rec, 'b', entry, 1);
  assert.deepEqual(measured['Psalm 23:1'].voiceAnalysis, { v: 1, dur: 3.71, speech: [0.25, 2.94], pauses: [[1.6, 2.03]] });
  assert.deepEqual(cleanVoiceAnalysis(measured['Psalm 23:2'].voiceAnalysis), measured['Psalm 23:2'].voiceAnalysis, 'passes the player’s own check');
  assert.deepEqual(measured['Psalm 23:3'].voiceAnalysis.pauses, []);
});

test('times measured on another recording, or the wrong verse count, give nothing', () => {
  assert.deepEqual(clipRecordings(verses, { ...rec, voiceId: 'v_new999' }, 'b', entry), {});
  assert.deepEqual(clipRecordings(verses.slice(0, 2), rec, 'b', entry), {});
  assert.deepEqual(clipRecordings(verses, null, 'b', entry), {});
  assert.deepEqual(clipRecordings(verses, rec, 'b', null), {});
});

test('clipBounds rejects broken times', () => {
  assert.equal(clipBounds([1, 1.1], 0), null);
  assert.equal(clipBounds([1, 'x'], 0), null);
  assert.equal(clipBounds([1, 2], 1), null);
  assert.deepEqual(clipBounds([1, 2.5], 0), { start: 1, end: 2.5 });
});

test('loadChapterClips: ESV psalm chapter reads the times file and the range set’s recording', async () => {
  const asked = [];
  const fetchImpl = async (url) => { asked.push(url); return { ok: true, json: async () => ({ v: 1, chapters: { 23: entry } }) }; };
  const getVoices = async (bucket) => { asked.push(bucket); return { voices: { 'Psalm 23': rec } }; };
  const out = await loadChapterClips({ setId: 'psalm-023-esv', verses, version: 'esv', getVoices, fetchImpl });
  assert.equal(Object.keys(out).length, 3);
  assert.deepEqual(asked.sort(), ['/narration/psalms-esv.json', 'psalms-book-i-esv']);
  // 和合本 chapters and other sets have no times file.
  assert.deepEqual(await loadChapterClips({ setId: 'psalm-023', verses, version: 'cuv', getVoices, fetchImpl }), {});
  assert.deepEqual(await loadChapterClips({ setId: 'custom-1', verses, version: 'esv', getVoices, fetchImpl }), {});
});

test('clipAnalysis rejects malformed measurements', () => {
  assert.equal(clipAnalysis([0.2], 3, 1), null);
  assert.equal(clipAnalysis([0.2, 2, 1], 3, 1), null);
  assert.equal(clipAnalysis(null, 3, 1), null);
  assert.equal(clipAnalysis([0.2, 2], 3, 0), null);
});

test('loadChapterClips: 雅歌 reads its own times file and the Song of Songs set', async () => {
  const asked = [];
  const fetchImpl = async (url) => { asked.push(url); return { ok: true, json: async () => ({ v: 1, analysis: 1, chapters: { 2: { voiceId: 'v_abc123', cuts: [1, 3, 5, 7] } } }) }; };
  const getVoices = async (bucket) => { asked.push(bucket); return { voices: { 'SS 2': rec } }; };
  const out = await loadChapterClips({ setId: 'song-002-esv', verses, version: 'esv', getVoices, fetchImpl });
  assert.equal(Object.keys(out).length, 3);
  assert.ok(asked.includes('/narration/song-esv.json') && asked.includes('custom-1787731717733'));
});

test('bookNarrationSpot: a Psalms/Proverbs/Song verse in ESV, from a Chinese or English reference', () => {
  const a = bookNarrationSpot('詩篇 133:3', 'esv');
  assert.equal(a.book.key, 'psalms');
  assert.deepEqual([a.chapter, a.from, a.to, a.chapterSetId], [133, 3, 3, 'psalm-133-esv']);
  assert.deepEqual(bookNarrationSpot('Proverbs 3:5-6', 'esv').chapterSetId, 'proverbs-003-esv');
  assert.equal(bookNarrationSpot('雅歌 2:4', 'esv').chapterSetId, 'song-002-esv');
  // Not read by anyone in that version, not a narrated book, or not a verse.
  assert.equal(bookNarrationSpot('詩篇 133:3', 'cuv'), null);
  assert.equal(bookNarrationSpot('Psalms 133:3', 'niv'), null);
  assert.equal(bookNarrationSpot('John 3:16', 'esv'), null);
  assert.equal(bookNarrationSpot('詩篇 23', 'esv'), null);
  assert.equal(bookNarrationSpot('', 'esv'), null);
});

test('spanClip: one verse, or a run of verses joined into one clip', () => {
  const one = spanClip(entry, 2, 2, 1);
  assert.deepEqual(one.clip, { start: 9.76, end: 15.18 });
  assert.deepEqual(one.voiceAnalysis, { v: 1, dur: 5.42, speech: [0.27, 5.25], pauses: [[2.63, 3.1]] });
  const run = spanClip(entry, 1, 2, 1);
  assert.deepEqual(run.clip, { start: 6.05, end: 15.18 });
  // verse 2 starts 3.71 s into the run; the gap between the verses is a pause.
  assert.deepEqual(run.voiceAnalysis, { v: 1, dur: 9.13, speech: [0.25, 8.96], pauses: [[1.6, 2.03], [2.94, 3.98], [6.34, 6.81]] });
  assert.deepEqual(cleanVoiceAnalysis(run.voiceAnalysis), run.voiceAnalysis, 'passes the player’s own check');
  assert.equal(spanClip(entry, 1, 3, 0).voiceAnalysis, null, 'no version, no measurement');
  assert.equal(spanClip(entry, 3, 4, 1), null, 'past the last verse');
  assert.equal(spanClip(entry, 0, 1, 1), null);
});

test('loadVerseClips: 今天的經文 in a narrated book gets the stretch of Melody’s chapter recording', async () => {
  const asked = [];
  const times = { v: 1, analysis: 1, chapters: { 3: { voiceId: 'v_pr3', cuts: [2, 6, 10.5, 14, 19] , an: [[0.2, 3.8], [0.3, 4.2], [0.1, 3.3], [0.2, 4.6]] } } };
  const fetchImpl = async (url) => { asked.push(url); return { ok: true, json: async () => times }; };
  const prRec = { voiceId: 'v_pr3', voiceMime: 'audio/mpeg', recordedBy: 'Melody Hwang', byOwnerId: 'e7d4' };
  const getVoices = async (bucket) => { asked.push(bucket); return { voices: { 'Proverbs 3': prRec } }; };
  const out = await loadVerseClips({
    verses: [{ reference: '箴言 3:2' }, { reference: 'Proverbs 3:3-4' }, { reference: 'John 3:16' }],
    version: 'esv', getVoices, fetchImpl,
  });
  assert.deepEqual(Object.keys(out).sort(), ['Proverbs 3:3-4', '箴言 3:2']);
  assert.deepEqual(out['箴言 3:2'].clip, { start: 6, end: 10.5 });
  assert.equal(out['箴言 3:2'].voiceBucket, 'proverbs-003-esv');
  assert.equal(out['箴言 3:2'].recordedBy, 'Melody Hwang');
  assert.equal(out['箴言 3:2'].narration, true);
  assert.deepEqual(out['Proverbs 3:3-4'].clip, { start: 10.5, end: 19 });
  assert.equal(out['Proverbs 3:3-4'].voiceDur, 8.5);
  assert.ok(asked.includes('/narration/proverbs-esv.json'));
  // Chinese reading, or a recording the times were not measured on → nothing.
  assert.deepEqual(await loadVerseClips({ verses: [{ reference: '箴言 3:2' }], version: 'cuv', getVoices, fetchImpl }), {});
  const other = async () => ({ voices: { 'Proverbs 3': { ...prRec, voiceId: 'v_new' } } });
  assert.deepEqual(await loadVerseClips({ verses: [{ reference: '箴言 3:2' }], version: 'esv', getVoices: other, fetchImpl }), {});
});

test('verseSpan / sectionNarrationSpot: Torah verses in ESV find the Torah catalog', () => {
  assert.deepEqual(verseSpan('創世記 1:3'), { bookId: 1, chapter: 1, from: 3, to: 3 });
  assert.deepEqual(verseSpan('Deuteronomy 6:4-5'), { bookId: 5, chapter: 6, from: 4, to: 5 });
  assert.equal(verseSpan('創世記 1'), null);
  const spot = sectionNarrationSpot('申命記 6:4-5', 'esv');
  assert.equal(spot.catalog.url, '/narration/torah-esv.json');
  assert.equal(sectionNarrationSpot('申命記 6:4', 'cuv'), null);
  assert.equal(sectionNarrationSpot('John 3:16', 'esv'), null);
});

test('sectionFor: the section holding every verse asked for', () => {
  const times = { v: 1, sections: [{ bk: 1, c: 6, f: 1, t: 8 }, { bk: 1, c: 6, f: 9, t: 22 }] };
  assert.equal(sectionFor(times, verseSpan('Genesis 6:9')).f, 9);
  assert.equal(sectionFor(times, verseSpan('Genesis 6:8')).f, 1);
  assert.equal(sectionFor(times, verseSpan('Genesis 6:8-9')), null, 'across two recordings');
  assert.equal(sectionFor(times, verseSpan('Genesis 7:1')), null);
});

test('loadVerseClips: a Torah verse plays its stretch of Melody’s section recording', async () => {
  const torah = { v: 1, analysis: 1, sections: [
    { bk: 1, c: 6, f: 9, t: 12, b: 'parasha-noach-full@esv', r: '創世記 6:9-22', voiceId: 'v_noach1', cuts: [3, 9, 14, 20, 27], an: [[0.2, 5.5], [0.1, 4.6], [0.3, 5.7], [0.2, 6.5]] },
  ] };
  const fetchImpl = async (url) => ({ ok: url === '/narration/torah-esv.json', json: async () => torah });
  const rec = { voiceId: 'v_noach1', voiceMime: 'audio/mp4', recordedBy: 'Melody Hwang', byOwnerId: 'e7d4' };
  const asked = [];
  const getVoices = async (bucket) => { asked.push(bucket); return { voices: { '創世記 6:9-22': rec } }; };
  const out = await loadVerseClips({ verses: [{ reference: '創世記 6:10' }, { reference: 'Genesis 6:11-12' }, { reference: '創世記 6:8' }], version: 'esv', getVoices, fetchImpl });
  assert.deepEqual(Object.keys(out).sort(), ['Genesis 6:11-12', '創世記 6:10']);
  assert.deepEqual(out['創世記 6:10'].clip, { start: 9, end: 14 });
  assert.equal(out['創世記 6:10'].voiceBucket, 'parasha-noach-full@esv');
  assert.equal(out['創世記 6:10'].voiceMime, 'audio/mp4');
  assert.deepEqual(out['Genesis 6:11-12'].clip, { start: 14, end: 27 });
  assert.deepEqual(asked, ['parasha-noach-full@esv'], 'one look-up per recording');
  // A verse whose cut failed the listening check stays with the computer voice.
  torah.sections[0].x = [11];
  const checked = await loadVerseClips({ verses: [{ reference: '創世記 6:10' }, { reference: '創世記 6:11' }, { reference: 'Genesis 6:10-11' }], version: 'esv', getVoices, fetchImpl });
  assert.deepEqual(Object.keys(checked), ['創世記 6:10']);
  delete torah.sections[0].x;
  // The recording was replaced since the times were measured → nothing.
  const replaced = async () => ({ voices: { '創世記 6:9-22': { ...rec, voiceId: 'v_new' } } });
  assert.deepEqual(await loadVerseClips({ verses: [{ reference: '創世記 6:10' }], version: 'esv', getVoices: replaced, fetchImpl }), {});
});
