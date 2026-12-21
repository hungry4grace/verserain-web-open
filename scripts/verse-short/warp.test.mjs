import { test } from 'node:test';
import assert from 'node:assert/strict';
import { segment, planWarp, setptsExpr, mapTime } from './warp.mjs';

test('segment: warp within limits, hold when the recording is too short, cut when too long', () => {
  assert.equal(segment(0, 2, 0, 3).kind, 'warp');
  assert.equal(segment(0, 2, 0, 3).slope, 1.5);
  const h = segment(0, 1, 0, 5, { maxSlow: 3 });
  assert.equal(h.kind, 'hold');
  assert.equal(h.slope, 3);
  const c = segment(0, 10, 0, 2, { maxFast: 3 });
  assert.equal(c.kind, 'cut');
  assert.ok(c.cap < 2);
});

const reveals = [{ t: 1, newPage: true }, { t: 2.5, newPage: false }, { t: 4, newPage: true }, { t: 5.2, newPage: false }];
const phrases = [{ start: 2, end: 3.6 }, { start: 3.8, end: 5.9 }, { start: 5.95, end: 7.5 }, { start: 7.9, end: 9 }];

test('planWarp: each phrase shows `lead` before it is heard; a page never flips before its last phrase ends', () => {
  const plan = planWarp({ reveals, phrases, recStart: 0, recEnd: 7, audioFrom: 1, outEnd: 9.5, lead: 0.1 });
  assert.ok(Math.abs(plan.revealAt[0] - 0.9) < 1e-9);
  assert.ok(Math.abs(plan.revealAt[1] - 2.7) < 1e-9);
  // Phrase 3 starts a page 0.05 s after phrase 2 ends: the flip waits for the end.
  assert.ok(plan.revealAt[2] >= 5.9 - 1 + 0.05 - 1e-9);
  plan.pages.forEach(p => assert.ok(p.changeAt >= p.lastPhraseEnds, JSON.stringify(p)));
  // The recording's reveal moments land on those times.
  reveals.forEach((r, i) => assert.ok(Math.abs(mapTime(plan.segments, r.t) - plan.revealAt[i]) < 1e-9));
  assert.equal(plan.segments[0].outFrom, 0);
  assert.equal(plan.outEnd, 9.5);
});

test('planWarp: mapping is monotonic and setptsExpr names every segment', () => {
  const plan = planWarp({ reveals, phrases, recStart: 0, recEnd: 7, audioFrom: 1, outEnd: 9.5 });
  let prev = -1;
  for (let T = 0; T < 7; T += 0.01) {
    const o = mapTime(plan.segments, T);
    assert.ok(o >= prev - 1e-9, `T=${T}`);
    prev = o;
  }
  const expr = setptsExpr(plan.segments);
  assert.equal((expr.match(/gte\(T,/g) || []).length, plan.segments.length);
  assert.ok(!/NaN|Infinity/.test(expr));
});

test('planWarp rejects a phrase count mismatch', () => {
  assert.throws(() => planWarp({ reveals, phrases: phrases.slice(1), recStart: 0, recEnd: 7, audioFrom: 0, outEnd: 9 }));
});
