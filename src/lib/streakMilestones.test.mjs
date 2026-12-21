import test from 'node:test';
import assert from 'node:assert/strict';
import { STREAK_MILESTONES, reachedMilestone, nextMilestone, pendingCelebration, loadCelebrated, saveCelebrated, resetCelebrationIfBroken } from './streakMilestones.js';

function fakeStorage() {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)) };
}

test('reachedMilestone walks the ladder, null below day 3', () => {
  assert.equal(reachedMilestone(0), null);
  assert.equal(reachedMilestone(2), null);
  assert.equal(reachedMilestone(3).emoji, '🌸');
  assert.equal(reachedMilestone(6).emoji, '🌸');
  assert.equal(reachedMilestone(7).emoji, '🍎');
  assert.equal(reachedMilestone(29).emoji, '🌲');
  assert.equal(reachedMilestone(30).emoji, '🌈');
  assert.equal(reachedMilestone(365).emoji, '🌈');
});

test('nextMilestone points ahead, null after 30', () => {
  assert.equal(nextMilestone(1).days, 3);
  assert.equal(nextMilestone(3).days, 7);
  assert.equal(nextMilestone(30), null);
  assert.equal(nextMilestone(31), null);
});

test('pendingCelebration fires ONE card with the highest earned badge', () => {
  // A 74-day veteran meeting the feature: one celebration, the rainbow tree.
  assert.equal(pendingCelebration(74, 0).days, 30);
  // After it, nothing new until the streak genuinely crosses something.
  assert.equal(pendingCelebration(74, 30), null);
  // A growing streak still gets each new milestone once.
  assert.equal(pendingCelebration(3, 0).days, 3);
  assert.equal(pendingCelebration(7, 3).days, 7);
  assert.equal(pendingCelebration(8, 7), null);
  assert.equal(pendingCelebration(31, 30), null);
  assert.equal(pendingCelebration(2, 0), null);
});

test('celebration counter survives storage loss and resets on a broken run', () => {
  const s = fakeStorage();
  assert.equal(loadCelebrated(s), 0);
  saveCelebrated(s, 7);
  assert.equal(loadCelebrated(s), 7);
  resetCelebrationIfBroken(s, 8);
  assert.equal(loadCelebrated(s), 7); // still growing — keep
  resetCelebrationIfBroken(s, 2);
  assert.equal(loadCelebrated(s), 0); // run broken — start over
  // A broken storage must not throw.
  const bad = { getItem() { throw new Error('off'); }, setItem() { throw new Error('off'); } };
  assert.equal(loadCelebrated(bad), 0);
  saveCelebrated(bad, 3); // no throw
});

test('milestones are strictly increasing days with emoji and both labels', () => {
  let prev = 0;
  for (const ms of STREAK_MILESTONES) {
    assert.ok(ms.days > prev);
    assert.ok(ms.emoji && ms.zh && ms.en);
    prev = ms.days;
  }
});

test('a lower streak on the celebration day is loading data, not a broken run', () => {
  const s = fakeStorage();
  saveCelebrated(s, 30, '2026-11-02');
  resetCelebrationIfBroken(s, 1, '2026-11-02');
  assert.equal(loadCelebrated(s), 30); // same day — keep
  assert.equal(pendingCelebration(74, loadCelebrated(s)), null);
  resetCelebrationIfBroken(s, 1, '2026-11-05');
  assert.equal(loadCelebrated(s), 0); // a later day — genuinely broken
});
