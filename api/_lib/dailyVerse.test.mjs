// node --test api/_lib/*.test.mjs
// 每日經文: dailyverses.net archive parsing, and the 1st-of-the-month morning
// (new month not published yet → last month's latest verse, not a 404).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildDailyVersesUrl, parseArchive, pickEntry, lookupDailyVerse } from './dailyVerse.js';

function day(y, m, d, ref, text) {
  return `<div class="b2"><h2><a href="/tc/${y}/${m}/${d}">${y}年${m}月${d}日</a></h2><div class="imageverse">`
    + `<a href="/tc/${y}/${m}/${d}"><img src="/x.jpg" alt="${ref}"></a><span class="v2">${text}</span>`
    + `<div class="vr"><a href="/tc/${y}/${m}/${d}" class="vc">${ref}</a> <a href="/tc/t" class="t">t</a></div></div></div>`;
}
const OCTOBER = '<html><body>'
  + day(2026, 10, 31, '申 命 記 31:8', '耶 和 華 必 在 你 前 面 行 ； 他 必 與 你 同 在 。')
  + day(2026, 10, 30, '箴 言 3:5-6', '你 要 專 心 仰 賴 耶 和 華 ， 不 可 倚 靠 自 己 的 聰 明 。')
  + '<footer></footer></body></html>';
const EMPTY_NOVEMBER = '<html><body><h1>11月 2026</h1><div class="b2"><h2><a href="/tc">每日聖經金句</a></h2></div></body></html>';

function fakeFetch(pages) {
  const calls = [];
  const impl = async (url) => {
    calls.push(url);
    const html = pages[url];
    return html === undefined
      ? { ok: false, status: 404, text: async () => '' }
      : { ok: true, status: 200, text: async () => html };
  };
  return { impl, calls };
}

test('parseArchive reads date, reference and text, joining Chinese characters', () => {
  const entries = parseArchive(OCTOBER, 2026, 10);
  assert.equal(entries.length, 2);
  const oct31 = entries.find(e => e.date === '2026-10-31');
  assert.equal(oct31.reference, '申命記 31:8');
  assert.match(oct31.text, /^耶和華必在你前面行；\s?他必與你同在。$/);
  assert.equal(oct31.sourceUrl, 'https://dailyverses.net/tc/2026/10/31');
});

test('pickEntry: exact day, else the latest day before it, else null', () => {
  const entries = parseArchive(OCTOBER, 2026, 10);
  assert.deepEqual(pickEntry(entries, '2026-10-30').entry.reference, '箴言 3:5-6');
  assert.equal(pickEntry(entries, '2026-10-30').exact, true);
  assert.equal(pickEntry(entries, '2026-11-01').entry.date, '2026-10-31');
  assert.equal(pickEntry(entries, '2026-11-01').exact, false);
  assert.equal(pickEntry(entries, '2026-10-01'), null);
  assert.equal(pickEntry([], '2026-10-01'), null);
});

test('mid-month: one archive request, exact day', async () => {
  const { impl, calls } = fakeFetch({ 'https://dailyverses.net/tc/2026/10': OCTOBER });
  const r = await lookupDailyVerse(new Date('2026-10-31T00:00:00Z'), 'cuv', impl);
  assert.equal(r.status, 200);
  assert.equal(r.exact, true);
  assert.equal(r.entry.reference, '申命記 31:8');
  assert.equal(calls.length, 1);
});

test('1st of the month before it is published: last month\'s latest verse', async () => {
  const { impl, calls } = fakeFetch({
    'https://dailyverses.net/tc/2026/11': EMPTY_NOVEMBER,
    'https://dailyverses.net/tc/2026/10': OCTOBER,
  });
  const r = await lookupDailyVerse(new Date('2026-11-01T00:00:00Z'), 'cuv', impl);
  assert.equal(r.status, 200);
  assert.equal(r.exact, false);
  assert.equal(r.entry.date, '2026-10-31');
  assert.equal(r.entry.reference, '申命記 31:8');
  assert.equal(r.archiveUrl, 'https://dailyverses.net/tc/2026/10');
  assert.deepEqual(calls, ['https://dailyverses.net/tc/2026/11', 'https://dailyverses.net/tc/2026/10']);
});

test('new month archive missing entirely (404) still falls back; January goes to last December', async () => {
  const dec = OCTOBER.replaceAll('/2026/10/', '/2025/12/');
  const { impl } = fakeFetch({ [buildDailyVersesUrl(new Date('2025-12-01T00:00:00Z'), 'esv')]: dec });
  const r = await lookupDailyVerse(new Date('2026-01-01T00:00:00Z'), 'esv', impl);
  assert.equal(r.status, 200);
  assert.equal(r.entry.date, '2025-12-31');
});

test('nothing in either month → 404 with no entry', async () => {
  const { impl } = fakeFetch({ 'https://dailyverses.net/tc/2026/11': EMPTY_NOVEMBER });
  const r = await lookupDailyVerse(new Date('2026-11-01T00:00:00Z'), 'cuv', impl);
  assert.equal(r.status, 404);
  assert.equal(r.entry, undefined);
});

test('English verse with small-caps LORD is read whole, LORD in capitals', () => {
  const html = '<div class="b2"><h2><a href="/2026/10/31/esv">Saturday, October 31, 2026</a></h2>'
    + '<span class="v2">It is the L<span style="font-variant:all-small-caps">ord</span> who goes before you.<br> Do not fear or be dismayed.</span>'
    + '<div class="vr"><a href="/2026/10/31/esv" class="vc">Deuteronomy 31:8</a> <a href="/fear/esv" class="t">fear</a></div></div><footer></footer>';
  const [entry] = parseArchive(html, 2026, 10);
  assert.equal(entry.reference, 'Deuteronomy 31:8');
  assert.equal(entry.text, 'It is the LORD who goes before you. Do not fear or be dismayed.');
});

test('archive URLs per version are unchanged', () => {
  const d = new Date('2026-11-01T00:00:00Z');
  assert.equal(buildDailyVersesUrl(d, 'cuv'), 'https://dailyverses.net/tc/2026/11');
  assert.equal(buildDailyVersesUrl(d, 'cuvs'), 'https://dailyverses.net/tc/2026/11/cuvs');
  assert.equal(buildDailyVersesUrl(d, 'esv'), 'https://dailyverses.net/2026/11/esv');
  assert.equal(buildDailyVersesUrl(d, 'niv'), 'https://dailyverses.net/2026/11');
});
