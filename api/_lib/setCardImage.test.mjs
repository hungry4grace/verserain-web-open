// Run: node --test api/_lib/setCardImage.test.mjs
import assert from 'node:assert/strict';
import { test } from 'node:test';
import fs from 'node:fs';
import sharp from 'sharp';
import { CARD_HEIGHT, CARD_WIDTH, THUMB_SIZE, cardBackgroundToken, cardImageUrl, cardSourceUrl, renderCard, renderThumb, taipeiDayOfMonth } from './setCardImage.js';
import listenCard from '../listen-card.js';

const O = { origin: 'https://www.verserain.com', partyBase: 'https://party.example/g' };
const NOV22_TPE = new Date('2026-11-21T20:00:00Z'); // 04:00 on the 22nd in Taipei

test('the day follows Taiwan time', () => {
  assert.equal(taipeiDayOfMonth(NOV22_TPE), 22);
});

test('each kind of background names its own picture', () => {
  assert.equal(cardBackgroundToken({ background: 'custom:a_plfftsdqp0x0' }), 'custom:a_plfftsdqp0x0');
  assert.equal(cardBackgroundToken({ background: 'preset:cross' }), 'preset:cross');
  assert.equal(cardBackgroundToken({ background: 'preset:waves' }), 'preset:waves'); // video theme → its poster
  // none / unknown → the daily-verse picture of the day
  assert.equal(cardBackgroundToken({}, NOV22_TPE), 'day:22');
  assert.equal(cardBackgroundToken({ background: 'preset:gone' }, NOV22_TPE), 'day:22');
  assert.equal(cardBackgroundToken({ background: 'custom:../../x' }, NOV22_TPE), 'day:22');
});

test('og:image URL: an uploaded picture is fetched from the set it was uploaded under', () => {
  const u = new URL(cardImageUrl({ id: 'copy-1', voiceSetId: 'custom-9', background: 'custom:a_abcdefgh' }, { origin: O.origin }));
  assert.equal(u.pathname, '/api/set-card-image');
  assert.equal(u.searchParams.get('bg'), 'custom:a_abcdefgh');
  assert.equal(u.searchParams.get('set'), 'custom-9');
  assert.equal(new URL(cardImageUrl({ id: 'x' }, { origin: O.origin, now: NOV22_TPE })).searchParams.get('bg'), 'day:22');
});

test('the endpoint only fetches pictures it can name itself (no open proxy)', () => {
  assert.equal(cardSourceUrl({ set: 'custom-1', bg: 'custom:a_abcdefgh' }, O), 'https://party.example/g/sets/asset-file?setId=custom-1&assetId=a_abcdefgh');
  assert.equal(cardSourceUrl({ bg: 'preset:cross' }, O), 'https://www.verserain.com/set-backgrounds/cross.svg');
  assert.equal(cardSourceUrl({ bg: 'preset:waves' }, O), 'https://www.verserain.com/backgrounds/waves-poster.jpg');
  assert.equal(cardSourceUrl({ bg: 'day:07' }, O), 'https://www.verserain.com/dailyverse/day-07.svg');
  for (const bad of [{ bg: 'https://evil.example/x.png' }, { bg: 'day:32' }, { bg: 'day:7' }, { bg: 'preset:nope' },
    { set: 'a/b', bg: 'custom:a_abcdefgh' }, { set: 'custom-1', bg: 'custom:zz' }, {}]) {
    assert.equal(cardSourceUrl(bad, O), null, JSON.stringify(bad));
  }
});

test('a tall phone picture and a vector theme both become a 1200×630 JPEG', async () => {
  const tall = await sharp({ create: { width: 900, height: 1800, channels: 3, background: '#d97706' } }).webp().toBuffer();
  for (const input of [tall, fs.readFileSync(new URL('../../public/dailyverse/day-01.svg', import.meta.url)), fs.readFileSync(new URL('../../public/set-backgrounds/cross.svg', import.meta.url))]) {
    const out = await renderCard(sharp, input);
    const meta = await sharp(out).metadata();
    assert.equal(meta.format, 'jpeg');
    assert.equal(meta.width, CARD_WIDTH);
    assert.equal(meta.height, CARD_HEIGHT);
  }
  // the whole tall picture sits in the middle: the centre pixel is the picture's own colour
  const { data, info } = await sharp(await renderCard(sharp, tall)).raw().toBuffer({ resolveWithObject: true });
  const at = (x, y) => Array.from(data.slice((y * info.width + x) * 3, (y * info.width + x) * 3 + 3));
  const [r, g, b] = at(600, 315);
  assert.ok(Math.abs(r - 0xd9) < 12 && Math.abs(g - 0x77) < 12 && Math.abs(b - 0x06) < 12, String([r, g, b]));
  // the sides are the darkened blur, not the bright picture
  assert.ok(at(20, 315)[0] < r - 30);
});

// /lc with a stubbed party server: the card's og:image follows the set.
async function lc(query, sets) {
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (url) => {
    const u = new URL(url);
    const id = u.searchParams.get('id') || u.searchParams.get('ids');
    if (u.pathname.endsWith('/share-set')) return sets.shared?.[id] ? new Response(JSON.stringify({ success: true, set: sets.shared[id] })) : new Response('{}', { status: 404 });
    if (u.pathname.endsWith('/custom-sets/get')) return new Response(JSON.stringify({ sets: sets.published?.[id] ? [sets.published[id]] : [] }));
    return new Response('', { status: 404 });
  };
  let html = '';
  const res = { setHeader() {}, status() { return this; }, send(b) { html = b; } };
  try { await listenCard({ query, headers: { host: 'www.verserain.com' }, url: '/lc' }, res); } finally { globalThis.fetch = realFetch; }
  return html.match(/<meta property="og:image" content="([^"]+)"/)[1].replace(/&amp;/g, '&');
}

test('/lc: shared set with an uploaded picture, a published set with a theme, an unknown set', async () => {
  const sets = {
    shared: { 'custom-1': { id: 'custom-1', title: '光', background: 'custom:a_abcdefgh', verses: [{ reference: '詩 119:130', text: '你的言語一解開就發出亮光' }] } },
    published: { 'topic-x': { id: 'topic-x', title: '平安', background: 'preset:cross', verses: [] } },
  };
  const a = new URL(await lc({ set: 'custom-1', i: '0' }, sets));
  assert.equal(a.searchParams.get('bg'), 'custom:a_abcdefgh');
  assert.equal(a.searchParams.get('set'), 'custom-1');
  assert.equal(new URL(await lc({ set: 'topic-x' }, sets)).searchParams.get('bg'), 'preset:cross');
  assert.equal(await lc({ set: 'nowhere' }, sets), 'https://www.verserain.com/og-verserain.png');
  // shared before the picture was added: the published set's current picture wins
  const later = { shared: { 'custom-2': { id: 'custom-2', title: '天國經濟', verses: [] } }, published: { 'custom-2': { id: 'custom-2', title: '天國經濟', background: 'custom:a_51n81rf03oon', verses: [] } } };
  assert.equal(new URL(await lc({ set: 'custom-2' }, later)).searchParams.get('bg'), 'custom:a_51n81rf03oon');
  // a set with no background: today's daily-verse picture
  assert.match(new URL(await lc({ set: 'plain' }, { shared: { plain: { id: 'plain', title: 'x', verses: [] } } })).searchParams.get('bg'), /^day:\d{2}$/);
});

test('list thumbnail: a small square WebP from a tall picture or a vector theme', async () => {
  const tall = await sharp({ create: { width: 900, height: 1800, channels: 3, background: '#16a34a' } }).webp().toBuffer();
  for (const input of [tall, fs.readFileSync(new URL('../../public/set-backgrounds/cross.svg', import.meta.url))]) {
    const out = await renderThumb(sharp, input);
    const meta = await sharp(out).metadata();
    assert.equal(meta.format, 'webp');
    assert.equal(meta.width, THUMB_SIZE);
    assert.equal(meta.height, THUMB_SIZE);
    assert.ok(out.length < 30000, String(out.length));
  }
});
