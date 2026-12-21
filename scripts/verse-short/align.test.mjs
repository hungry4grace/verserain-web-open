import { test } from 'node:test';
import assert from 'node:assert/strict';
import { syllables, alignUnits, alignChapter, alignPhrases, pageTimes, speechRegion } from './align.mjs';

// Build a fake recording: pieces of speech whose length follows the text,
// separated by pauses; returns silences + true boundaries.
function fakeReading(texts, { secPerSyl = 0.22, gap = 0.7, lead = 0.5, tail = 0.8, jitter = [] } = {}) {
  const silences = [{ start: 0, end: lead }];
  const spans = [];
  let t = lead;
  texts.forEach((txt, i) => {
    const d = syllables(txt) * secPerSyl * (1 + (jitter[i] || 0));
    spans.push({ start: t, end: t + d });
    t += d;
    if (i < texts.length - 1) { silences.push({ start: t, end: t + gap }); t += gap; }
  });
  silences.push({ start: t, end: t + tail });
  return { silences, duration: t + tail, spans };
}

test('syllables: English vowel groups, CJK per character', () => {
  assert.equal(syllables('The Song of Songs'), 4);
  assert.equal(syllables('kisses'), 2);
  assert.ok(syllables('Let him kiss me with the kisses of his mouth!') >= 10);
  assert.equal(syllables('所羅門的歌'), 5);
});

test('speechRegion trims leading and trailing silence', () => {
  assert.deepEqual(speechRegion([{ start: 0, end: 0.5 }, { start: 9, end: 10 }], 10), { start: 0.5, end: 9 });
});

test('alignChapter finds every verse boundary even when the reader speeds up and slows down', () => {
  const verses = ['The Song of Songs, which is Solomon’s.', 'Let him kiss me with the kisses of his mouth! For your love is better than wine;', 'your anointing oils are fragrant; your name is oil poured out; therefore virgins love you.', 'Draw me after you; let us run.', 'I am very dark, but lovely, O daughters of Jerusalem.'];
  const fake = fakeReading(verses, { jitter: [0.3, -0.25, 0.2, 0.4, -0.2] });
  // Extra short pauses inside verses (commas) must not be taken as verse ends.
  fake.silences.push({ start: fake.spans[1].start + 1.2, end: fake.spans[1].start + 1.35 });
  fake.silences.sort((a, b) => a.start - b.start);
  const { units } = alignChapter({ silences: fake.silences, duration: fake.duration, verses });
  assert.equal(units.length, verses.length);
  units.forEach((u, i) => {
    assert.ok(Math.abs(u.start - fake.spans[i].start) < 0.05, `verse ${i + 1} start ${u.start} vs ${fake.spans[i].start}`);
    assert.ok(Math.abs(u.end - fake.spans[i].end) < 0.05, `verse ${i + 1} end ${u.end} vs ${fake.spans[i].end}`);
  });
});

test('alignChapter skips a spoken chapter announcement', () => {
  const verses = ['The Song of Songs, which is Solomon’s.', 'Let him kiss me with the kisses of his mouth! For your love is better than wine;', 'Draw me after you; let us run.'];
  const fake = fakeReading(['Song of Solomon, chapter one.', ...verses], { gap: 0.9 });
  const r = alignChapter({ silences: fake.silences, duration: fake.duration, verses, introText: 'Song of Solomon, chapter one.' });
  assert.ok(r.intro, 'intro detected');
  assert.ok(Math.abs(r.units[0].start - fake.spans[1].start) < 0.05);
  assert.ok(Math.abs(r.units[2].end - fake.spans[3].end) < 0.05);
});

test('alignPhrases uses the short pauses inside a verse, and estimates where there is none', () => {
  const phrases = ['Let him kiss me', 'with the kisses of his mouth!', 'For your love', 'is better than wine;'];
  const fake = fakeReading(phrases, { gap: 0.25, lead: 0, tail: 0 });
  // Reader runs phrases 3 and 4 together: drop that pause.
  const silences = fake.silences.filter((s, i) => i !== 3);
  const spans = alignPhrases({ from: fake.spans[0].start, to: fake.spans[3].end, phrases, silences });
  assert.equal(spans.length, 4);
  assert.ok(Math.abs(spans[1].end - fake.spans[1].end) < 0.05);
  assert.ok(Math.abs(spans[2].start - fake.spans[2].start) < 0.05);
  assert.equal(spans[2].onPause, false, 'no pause between phrases 3 and 4 → estimated');
  assert.ok(spans[2].end > spans[2].start && spans[3].start >= spans[2].end);
});

test('pageTimes: a page never changes before its last phrase has been read', () => {
  const pages = [
    { phrases: [{ start: 1, end: 2 }, { start: 2.2, end: 4 }] },
    { phrases: [{ start: 5, end: 6 }] },
    { phrases: [{ start: 6.02, end: 7 }] }, // reader runs straight on
  ];
  const t = pageTimes(pages, { endAt: 9 });
  assert.ok(t[0].changeAt >= 4 && t[0].changeAt <= 5);
  assert.equal(t[0].changeAt, 4.3);
  assert.ok(t[1].changeAt >= 6, 'even with no gap, waits for the last phrase to end');
  assert.equal(t[1].showFrom, t[0].changeAt);
  assert.ok(t[2].changeAt >= 7);
});

test('alignUnits returns contiguous, ordered spans for any input', () => {
  const r = alignUnits({ from: 0, to: 10, weights: [1, 1, 1, 1], pauses: [] });
  assert.equal(r.units.length, 4);
  for (let i = 1; i < 4; i += 1) assert.ok(r.units[i].start >= r.units[i - 1].end);
  assert.equal(r.units[3].end, 10);
});
