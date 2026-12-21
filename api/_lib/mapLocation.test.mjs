import { test } from 'node:test';
import assert from 'node:assert/strict';
import { placeForRecord, resolveMapLocation } from './mapLocation.js';

const okinawa = { 'x-vercel-ip-latitude': '26.2124', 'x-vercel-ip-longitude': '127.6809', 'x-vercel-ip-city': 'Naha%20Shi', 'x-vercel-ip-country': 'JP' };

test('coordinates from the browser win', () => {
  assert.deepEqual(resolveMapLocation({ lat: 25.03, lng: 121.56, city: '台北', country: 'Taiwan' }, okinawa), { lat: 25.03, lng: 121.56, country: 'Taiwan', city: '台北' });
});

test('no browser coordinates: Vercel IP headers place the player', () => {
  assert.deepEqual(resolveMapLocation({ name: 'Ken' }, okinawa), { lat: 26.2124, lng: 127.6809, country: 'JP', city: 'Naha Shi' });
  // The account's own city/country text still wins over the header's.
  assert.equal(resolveMapLocation({ city: '沖縄', lat: 'NaN' }, okinawa).city, '沖縄');
});

test('nothing usable: null (the API answers 400)', () => {
  assert.equal(resolveMapLocation({}, {}), null);
  assert.equal(resolveMapLocation({ lat: 300, lng: 10 }, {}), null);
});

test('a pinned spot is rounded to ~1 km and outlasts later IP guesses', () => {
  const naha = { lat: 26.21236, lng: 127.68094, city: '那覇市', country: 'Japan' };
  const tokyo = { lat: 35.6895, lng: 139.6917, city: 'Tokyo', country: 'JP' };
  const pinned = placeForRecord(null, naha, { pin: true });
  assert.deepEqual(pinned, { lat: 26.21, lng: 127.68, city: '那覇市', country: 'Japan', pinned: '1' });
  // Later automatic submits (any device) keep the pin…
  const stored = { ...pinned, lat: '26.2100', lng: '127.6800' };
  assert.deepEqual(placeForRecord(stored, tokyo, {}), { lat: 26.21, lng: 127.68, city: '那覇市', country: 'Japan', pinned: '1' });
  // …until the player switches back to automatic.
  assert.deepEqual(placeForRecord(stored, tokyo, { unpin: true }), { ...tokyo, pinned: '' });
  // Never pinned: the IP guess as before.
  assert.deepEqual(placeForRecord({ lat: '1', lng: '2' }, tokyo, {}), { ...tokyo, pinned: '' });
});
