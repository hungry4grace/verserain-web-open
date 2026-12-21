import { test } from 'node:test';
import assert from 'node:assert/strict';
import { comingShabbatIso, getCurrentParasha, isParashaSetId, parashaSetIds, parashaWeeks, weekIndexForDate, weekIndexForKey } from './parasha.js';

// Dates built with explicit local y/m/d (month 0-indexed) to avoid TZ drift.
const d = (y, m, day) => new Date(y, m - 1, day);

test('comingShabbatIso returns the same day on a Saturday', () => {
  assert.equal(comingShabbatIso(d(2026, 10, 17)), '2026-10-17'); // a Saturday
});

test('comingShabbatIso rolls forward to the next Saturday midweek', () => {
  assert.equal(comingShabbatIso(d(2026, 10, 18)), '2026-10-24'); // Sun → next Sat
  assert.equal(comingShabbatIso(d(2026, 10, 23)), '2026-10-24'); // Fri → next day
});

test('getCurrentParasha resolves a single portion for its week', () => {
  const r = getCurrentParasha(d(2026, 10, 17));
  assert.equal(r.shabbat, '2026-10-17');
  assert.deepEqual(r.keys, ['noach']);
  assert.equal(r.isDouble, false);
  assert.equal(r.portions[0].translit, 'Noach');
});

test('getCurrentParasha resolves a double portion', () => {
  const r = getCurrentParasha(d(2027, 7, 14)); // week of Shabbat 2027-07-17
  assert.equal(r.shabbat, '2027-07-17');
  assert.deepEqual(r.keys, ['chukat', 'balak']);
  assert.equal(r.isDouble, true);
  assert.equal(r.portions.length, 2);
});

test('getCurrentParasha rolls past a festival week with no reading', () => {
  // 2027-06-12 (Shavuot week) has no weekly reading → next Shabbat is Naso.
  const r = getCurrentParasha(d(2027, 6, 9));
  assert.equal(r.shabbat, '2027-06-19');
  assert.deepEqual(r.keys, ['naso']);
});

test('getCurrentParasha returns null past the end of the schedule', () => {
  assert.equal(getCurrentParasha(d(2040, 1, 1)), null);
});

test('parashaSetIds builds the four published ids', () => {
  assert.deepEqual(parashaSetIds('bereshit'), {
    full: 'parasha-bereshit-full',
    fullHe: 'parasha-bereshit-full-he',
    keyVerses: 'parasha-bereshit-key',
    keyVersesHe: 'parasha-bereshit-key-he',
  });
});

test('isParashaSetId recognises the published parasha sets only', () => {
  assert.equal(isParashaSetId('parasha-noach-full'), true);
  assert.equal(isParashaSetId('parasha-noach-key-he'), true);
  assert.equal(isParashaSetId('rain-verses'), false);
  assert.equal(isParashaSetId(undefined), false);
});

test('parashaWeeks lists every scheduled week in order, double portions included', () => {
  const weeks = parashaWeeks();
  assert.equal(weeks[0].shabbat, '2026-09-19');
  assert.ok(weeks.every((w, i) => i === 0 || weeks[i - 1].shabbat < w.shabbat));
  const dbl = weeks.find(w => w.shabbat === '2027-07-17');
  assert.deepEqual(dbl.keys, ['chukat', 'balak']);
  assert.equal(dbl.isDouble, true);
  assert.equal(dbl.portions.length, 2);
});

test('weekIndexForDate agrees with getCurrentParasha, skipping festival weeks', () => {
  const weeks = parashaWeeks();
  for (const day of [d(2026, 10, 17), d(2026, 10, 25), d(2026, 9, 27), d(2027, 4, 20)]) {
    assert.equal(weeks[weekIndexForDate(day)].shabbat, getCurrentParasha(day).shabbat);
  }
  // 2026-09-26 and 10-03 are festival Shabbatot → the next scheduled week.
  assert.equal(weeks[weekIndexForDate(d(2026, 9, 27))].shabbat, '2026-10-10');
  assert.equal(weekIndexForDate(d(2032, 1, 1)), -1);
});

test('weekIndexForKey picks the week of that portion nearest to today', () => {
  const weeks = parashaWeeks();
  assert.equal(weeks[weekIndexForKey('noach', d(2026, 10, 25))].shabbat, '2026-10-17');
  assert.equal(weeks[weekIndexForKey('noach', d(2027, 9, 1))].shabbat, '2027-11-06');
  assert.equal(weeks[weekIndexForKey('balak', d(2027, 7, 1))].shabbat, '2027-07-17');
  assert.equal(weekIndexForKey('vezot-haberakhah'), -1);
  assert.equal(weekIndexForKey('nope'), -1);
});
