// Run: node --test src/lib/setThumb.test.mjs
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { setThumbUrl } from './setThumb.js';
import { cardSourceUrl } from '../../api/_lib/setCardImage.js';

const params = (u) => Object.fromEntries(new URL(u, 'https://www.verserain.com').searchParams);

test('an uploaded picture: fetched from the set it was uploaded under', () => {
  assert.deepEqual(params(setThumbUrl({ id: 'custom-1', background: 'custom:a_plfftsdqp0x0' })), { bg: 'custom:a_plfftsdqp0x0', set: 'custom-1', size: 't192' });
  assert.equal(params(setThumbUrl({ id: 'copy', voiceSetId: 'custom-9', background: 'custom:a_abcdefgh' })).set, 'custom-9');
});

test('a theme picture (still or video poster)', () => {
  assert.deepEqual(params(setThumbUrl({ id: 'x', background: 'preset:cross' })), { bg: 'preset:cross', size: 't192' });
  assert.equal(params(setThumbUrl({ background: 'preset:waves' })).bg, 'preset:waves');
});

test('no picture → no thumbnail (the row keeps its icon)', () => {
  for (const s of [{}, { background: '' }, { background: 'preset:gone' }, { background: 'custom:bad' }, null]) assert.equal(setThumbUrl(s), null);
});

test('every thumbnail URL is one the image endpoint accepts', () => {
  const O = { origin: 'https://www.verserain.com', partyBase: 'https://p.example' };
  for (const s of [{ id: 'custom-1', background: 'custom:a_plfftsdqp0x0' }, { background: 'preset:cross' }, { background: 'preset:altar-fire' }]) {
    assert.ok(cardSourceUrl(params(setThumbUrl(s)), O), JSON.stringify(s));
  }
});
