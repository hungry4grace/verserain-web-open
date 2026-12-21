// Run: node --test src/lib/comeback.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { COMEBACK_CAMPAIGN, dismissComebackBanner, noteComebackVisit } from './comeback.js';

const memory = () => {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)) };
};
const fromEmail = `?utm_source=email&utm_campaign=${COMEBACK_CAMPAIGN}`;

test('a visit from the email link shows the card, and later visits keep it', () => {
  const s = memory();
  assert.equal(noteComebackVisit('', s), false);
  assert.equal(noteComebackVisit(fromEmail, s), true);
  assert.equal(noteComebackVisit('', s), true);
});

test('closing it keeps it closed, even from the link again', () => {
  const s = memory();
  noteComebackVisit(fromEmail, s);
  dismissComebackBanner(s);
  assert.equal(noteComebackVisit('', s), false);
  assert.equal(noteComebackVisit(fromEmail, s), false);
});

test('another campaign or none does nothing', () => {
  const s = memory();
  assert.equal(noteComebackVisit('?utm_campaign=other', s), false);
  assert.equal(noteComebackVisit('?ref=ABC', s), false);
});

test('without storage the link visit is still greeted', () => {
  const broken = { getItem: () => { throw new Error('off'); }, setItem: () => { throw new Error('off'); } };
  assert.equal(noteComebackVisit(fromEmail, broken), true);
  assert.equal(noteComebackVisit('', broken), false);
  dismissComebackBanner(broken);
});
