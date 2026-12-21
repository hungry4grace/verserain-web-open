import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  addListen, listensToday, estimateListenPoints, taipeiDay,
  nudgeAllowed, nudgeDue, markNudged, markLater, explainAllowed, markExplained, linkSourceFrom,
} from './guestListens.js';

const T0 = Date.UTC(2026, 9, 7, 2, 0, 0); // 10:00 in Taipei
const H = 3600 * 1000;

test('estimateListenPoints: day-1 check-in + 100 a verse, at most 20 verses', () => {
  assert.equal(estimateListenPoints(0), 0);
  assert.equal(estimateListenPoints(3), 1300);
  assert.equal(estimateListenPoints(20), 3000);
  assert.equal(estimateListenPoints(35), 3000);
});

test('guest listens: unique per day, gone the next Taipei day', () => {
  let s = addListen(null, 'John3:16', T0);
  s = addListen(s, 'John3:16', T0 + H);
  s = addListen(s, 'Ps23:1', T0 + 2 * H);
  assert.deepEqual(listensToday(s, T0 + 3 * H), ['John3:16', 'Ps23:1']);
  assert.equal(s.day, taipeiDay(T0));
  // 16:00 UTC = midnight in Taipei: a new day.
  assert.deepEqual(listensToday(s, Date.UTC(2026, 9, 7, 16, 0, 1)), []);
  assert.deepEqual(addListen(s, 'Gen1:1', Date.UTC(2026, 9, 8, 1)).refs, ['Gen1:1']);
});

test('nudge: once per shared set, after 3 verses or 3 minutes', () => {
  assert.equal(nudgeDue({ verses: 2, listeningMs: 60000 }), false);
  assert.equal(nudgeDue({ verses: 3, listeningMs: 0 }), true);
  assert.equal(nudgeDue({ verses: 0, listeningMs: 180000 }), true);
  let s = {};
  assert.equal(nudgeAllowed(s, 'set-a', T0), true);
  s = markNudged(s, 'set-a');
  assert.equal(nudgeAllowed(s, 'set-a', T0), false);
  assert.equal(nudgeAllowed(s, 'set-b', T0), true);
});

test('three "later"s in a row: no prompts for 7 days', () => {
  let s = {};
  s = markLater(s, T0);
  s = markLater(s, T0);
  assert.equal(nudgeAllowed(s, 'x', T0), true);
  s = markLater(s, T0);
  assert.equal(nudgeAllowed(s, 'x', T0 + 6 * 24 * H), false);
  assert.equal(explainAllowed(s, 'x', T0 + 6 * 24 * H), false);
  assert.equal(nudgeAllowed(s, 'x', T0 + 7 * 24 * H + 1), true);
  assert.equal(s.dismissals, 0);
});

test('the why-join sheet: once per shared set', () => {
  let s = {};
  assert.equal(explainAllowed(s, 'set-a', T0), true);
  s = markExplained(s, 'set-a');
  assert.equal(explainAllowed(s, 'set-a', T0), false);
  assert.equal(explainAllowed(s, 'set-b', T0), true);
});

test('signup source: a listening link opened within 30 days', () => {
  assert.equal(linkSourceFrom({ at: T0 }, T0 + 29 * 24 * H), 'listen-link');
  assert.equal(linkSourceFrom({ at: T0 }, T0 + 31 * 24 * H), undefined);
  assert.equal(linkSourceFrom(null, T0), undefined);
});
