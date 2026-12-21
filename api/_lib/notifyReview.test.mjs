// "等你審核" notices carry the reviewed thing's current status.
// Run: node --test api/_lib/notifyReview.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { withReviewStatus } from './notifyReview.js';

const counting = (table) => {
  const calls = [];
  return { calls, fn: async (id) => { calls.push(id); return table[id] || null; } };
};

test('each review notice gets the current status of what it is about', async () => {
  const place = counting({ pl_a: { status: 'approved' }, pl_b: { status: 'pending' } });
  const pool = counting({ cp_a: { status: 'rejected', cashAppeal: { status: 'verified' } } });
  const contest = counting({ ct_a: { status: 'closed' } });
  const items = [
    { kind: 'place_submitted', placeId: 'pl_a', name: '白い家' },
    { kind: 'place_submitted', placeId: 'pl_a', name: '白い家', resubmitted: true },
    { kind: 'place_submitted', placeId: 'pl_b' },
    { kind: 'place_submitted', placeId: 'pl_gone' },
    { kind: 'pool_submitted', poolId: 'cp_a' },
    { kind: 'pool_submitted', poolId: 'cp_a', cash: true },
    { kind: 'contest_submitted', contestId: 'ct_a' },
  ];
  const out = await withReviewStatus(items, { place: place.fn, pool: pool.fn, contest: contest.fn });
  assert.deepEqual(out.map((it) => it.reviewStatus), ['approved', 'approved', 'pending', 'gone', 'rejected', 'verified', 'closed']);
  assert.equal(out[0].name, '白い家');
  // One lookup per thing, however many notices name it.
  assert.deepEqual(place.calls.sort(), ['pl_a', 'pl_b', 'pl_gone']);
  assert.deepEqual(pool.calls, ['cp_a']);
});

test('other notices are left alone, and no lookups run when there are none', async () => {
  const items = [{ kind: 'milestone', milestone: 10 }, { kind: 'place_approved', placeId: 'pl_a' }];
  let called = false;
  const lookups = { place: async () => { called = true; return null; } };
  const out = await withReviewStatus(items, lookups);
  assert.equal(out, items);
  assert.equal(called, false);
});

test('a failed lookup returns the notices untouched', async () => {
  const items = [{ kind: 'place_submitted', placeId: 'pl_a' }];
  const out = await withReviewStatus(items, { place: async () => { throw new Error('redis down'); } });
  assert.equal(out, items);
  assert.equal(out[0].reviewStatus, undefined);
});
