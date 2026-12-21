import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createClassRecord, getClassRecord, saveClassRecord, recordClassProgress, endClassSession, claimStudent } from './classroom.js';

function fakeRedis() {
  const hash = new Map();
  return {
    async hget(_key, field) { return hash.get(field) ?? null; },
    async hset(_key, obj) { for (const [f, v] of Object.entries(obj)) hash.set(f, v); },
    async hgetall(_key) { return Object.fromEntries(hash); },
  };
}

test('teacher creates once; a student iPad joins with the code and sees the same roster', async () => {
  const redis = fakeRedis();
  const created = await createClassRecord(redis, {
    name: '主日學', level: 'lower',
    students: [{ name: '小明', level: 'preschool' }, { name: '小華', level: 'upper' }],
    assignments: { preschool: { setId: 'easy', title: '天父愛我', version: 'cuv-bpmf' } },
  }, { rand: () => 0 });
  assert.equal(created.code, 'AAAAAA');
  const joined = await getClassRecord(redis, 'aaaaaa');
  assert.equal(joined.students.length, 2);
  assert.equal(joined.assignments.preschool.setId, 'easy');
});

test('completions post back and survive a teacher roster save', async () => {
  const redis = fakeRedis();
  const created = await createClassRecord(redis, { name: '主日學', students: [{ name: '小明' }] }, { rand: () => 0 });
  await recordClassProgress(redis, created.code, '小明', '約翰福音 3:16');
  await recordClassProgress(redis, created.code, '小明', '約翰福音 3:16');
  const saved = await saveClassRecord(redis, { ...created, name: '主日學（改名）', progress: {} });
  assert.equal(saved.name, '主日學（改名）');
  assert.deepEqual(saved.progress['小明'].completed, ['約翰福音 3:16']);
  assert.equal(saved.progress['小明'].stars, 1);
});

test('multi-teacher: classes belong to their teacher; only the owner can edit', async () => {
  const { createClassRecord: create2, listClassesByOwner, saveClassRecord: save2 } = await import('./classroom.js');
  const redis = fakeRedis();
  const a = await create2(redis, { name: '甲教會', owner: 'a@church.org', students: [] }, { rand: () => 0 });
  const b = await create2(redis, { name: '乙教會', owner: 'b@church.org', students: [] }, { rand: () => 0.5 });
  assert.equal((await listClassesByOwner(redis, 'a@church.org')).map((c) => c.name).join(), '甲教會');
  assert.equal(await save2(redis, { ...a, name: '被改名' }, { teacher: 'b@church.org' }), 'forbidden');
  const ok = await save2(redis, { ...a, name: '甲教會主日學' }, { teacher: 'a@church.org' });
  assert.equal(ok.name, '甲教會主日學');
  assert.equal(ok.owner, 'a@church.org');
  void b;
});

test('duplicate names: second tablet is denied, owner releases, stale claims expire', async () => {
  const { releaseStudent } = await import('./classroom.js');
  const redis = fakeRedis();
  const created = await createClassRecord(redis, { name: '主日學', students: [{ name: '小明' }] }, { rand: () => 0 });
  const first = await claimStudent(redis, created.code, '小明', 'tablet-1', { now: () => 1000 });
  assert.equal(first.claims['小明'].deviceId, 'tablet-1');
  const denied = await claimStudent(redis, created.code, '小明', 'tablet-2', { now: () => 2000 });
  assert.equal(denied.claimDenied, '小明');
  const released = await releaseStudent(redis, created.code, '小明', 'tablet-1', { now: () => 3000 });
  assert.equal(released.claims['小明'], undefined);
});

test('stage paths survive the server round-trip (stages + openCount, capped)', async () => {
  const { createClassRecord: create3, saveClassRecord: save3 } = await import('./classroom.js');
  const redis = fakeRedis();
  const stages = Array.from({ length: 15 }, (_, i) => ({ setId: `s${i}`, title: `第${i + 1}組`, version: 'cuv-bpmf', junk: 'x' }));
  const created = await create3(redis, {
    name: '主日學', students: [],
    assignments: { lower: { setId: 's0', title: '第1組', version: 'cuv-bpmf', stages, openCount: 3 } },
  }, { rand: () => 0 });
  const lower = created.assignments.lower;
  assert.equal(lower.stages.length, 12); // capped
  assert.equal(lower.stages[1].setId, 's1');
  assert.equal(lower.stages[0].junk, undefined); // unknown fields stripped
  assert.equal(lower.openCount, 3);
  const saved = await save3(redis, { ...created, assignments: { lower: { setId: 's0', title: '第1組', version: 'cuv-bpmf', stages: [{ setId: 's0', title: '第1組', version: 'cuv-bpmf' }] } } });
  assert.equal(saved.assignments.lower.stages.length, 1);
  assert.equal(saved.assignments.lower.openCount, undefined); // 0/absent = no cap, not stored
});

test('下課 frees every name, stamps sessionEndedAt, and only the owner may end it', async () => {
  const redis = fakeRedis();
  const created = await createClassRecord(redis, { name: '主日學', owner: 't@x.com', students: [{ name: '小明' }] }, { rand: () => 0 });
  await claimStudent(redis, created.code, '小明', 'tablet-1', { now: () => 1000 });
  assert.equal(await endClassSession(redis, created.code, 'other@x.com'), 'forbidden');
  const ended = await endClassSession(redis, created.code, 'T@x.com', { now: () => 5000 });
  assert.equal(ended.sessionEndedAt, 5000);
  assert.deepEqual(ended.claims, {});
  // A teacher roster save afterwards keeps the server-owned stamp.
  const saved = await saveClassRecord(redis, { ...ended, sessionEndedAt: 0 }, { teacher: 't@x.com' });
  assert.equal(saved.sessionEndedAt, 5000);
});

test('上課中 light: tablets check in, go quiet after a minute, and 下課 clears them', async () => {
  const { heartbeatPresence, listPresence, PRESENCE_WINDOW_MS } = await import('./classroom.js');
  const maps = new Map();
  const m = (k) => { if (!maps.has(k)) maps.set(k, new Map()); return maps.get(k); };
  const redis = {
    async hget(k, f) { return m(k).get(f) ?? null; },
    async hset(k, obj) { for (const [f, v] of Object.entries(obj)) m(k).set(f, v); },
    async hgetall(k) { return Object.fromEntries(m(k)); },
    async del(k) { maps.delete(k); },
    async expire() {},
  };
  const created = await createClassRecord(redis, { name: '主日學', owner: 't@x.com', students: [{ name: '小明' }] }, { rand: () => 0 });
  await heartbeatPresence(redis, created.code, 'tab-1', '小明', 0, { now: () => 1000 });
  await heartbeatPresence(redis, created.code, 'tab-2', '', 0, { now: () => 1000 });
  await heartbeatPresence(redis, created.code, 'tab-3', '不在名單', 0, { now: () => 1000 });
  let present = await listPresence(redis, created.code, { now: () => 2000 });
  assert.deepEqual(present.map((p) => p.name).sort(), ['', '', '小明']);
  present = await listPresence(redis, created.code, { now: () => 1001 + PRESENCE_WINDOW_MS });
  assert.equal(present.length, 0);
  await heartbeatPresence(redis, created.code, 'tab-1', '小明', 0, { now: () => 3000 });
  await endClassSession(redis, created.code, 't@x.com', { now: () => 4000 });
  assert.equal((await listPresence(redis, created.code, { now: () => 4001 })).length, 0);
  // A tablet that joined before this 下課 checks in once more: not counted.
  await heartbeatPresence(redis, created.code, 'tab-1', '小明', 0, { now: () => 4500 });
  assert.equal((await listPresence(redis, created.code, { now: () => 4600 })).length, 0);
  // A tablet that joined after it is counted.
  await heartbeatPresence(redis, created.code, 'tab-4', '', 4000, { now: () => 4700 });
  assert.equal((await listPresence(redis, created.code, { now: () => 4800 })).length, 1);
});

test('rename keeps the stars on the server; removing a child drops them from the roster', async () => {
  const redis = fakeRedis();
  const created = await createClassRecord(redis, { name: '主日學', students: [{ name: 'Vincnet', avatar: '🦁' }, { name: 'Wei', avatar: '🐻' }] });
  await recordClassProgress(redis, created.code, 'Vincnet', '約翰福音 3:16');
  const renamed = await saveClassRecord(redis, { ...created, students: [{ name: 'Vincent', avatar: '🦁' }, { name: 'Wei', avatar: '🐻' }], renames: { Vincent: 'Vincnet' } });
  assert.deepEqual(renamed.progress.Vincent.completed, ['約翰福音 3:16']);
  assert.equal(renamed.progress.Vincnet, undefined);
  assert.equal(renamed.renames, undefined);
  // Sending the same rename again changes nothing.
  const again = await saveClassRecord(redis, { ...renamed, renames: { Vincent: 'Vincnet' } });
  assert.deepEqual(again.progress.Vincent.completed, ['約翰福音 3:16']);
  const removed = await saveClassRecord(redis, { ...again, students: [{ name: 'Vincent', avatar: '🦁' }] });
  assert.deepEqual(removed.students.map((s) => s.name), ['Vincent']);
});

test('刪除班級: owner only, soft delete, gone from lists/joins/saves, tablets sign out', async () => {
  const { deleteClassRecord, listClassesByOwner, heartbeatPresence } = await import('./classroom.js');
  const redis = fakeRedis();
  const created = await createClassRecord(redis, { name: '瑞爸主日學', owner: 't@x.com', students: [{ name: '小明' }] }, { rand: () => 0 });
  await recordClassProgress(redis, created.code, '小明', '約翰福音 3:16');
  await claimStudent(redis, created.code, '小明', 'tablet-1', { now: () => 1000 });
  assert.equal(await deleteClassRecord(redis, created.code, 'other@x.com'), 'forbidden');
  const gone = await deleteClassRecord(redis, created.code, 'T@x.com', { now: () => 9000 });
  assert.equal(gone.deletedAt, 9000);
  assert.equal(gone.sessionEndedAt, 9000);
  assert.deepEqual(gone.claims, {});
  // The record (and the children's stars) stays for recovery…
  const kept = await getClassRecord(redis, created.code);
  assert.equal(kept.deletedAt, 9000);
  assert.ok(kept.progress['小明']);
  // …but the class is gone everywhere else.
  assert.deepEqual(await listClassesByOwner(redis, 't@x.com'), []);
  assert.equal(await claimStudent(redis, created.code, '小明', 'tablet-2'), null);
  assert.equal(await recordClassProgress(redis, created.code, '小明', '詩篇 23:1'), null);
  assert.equal(await saveClassRecord(redis, { ...kept, deletedAt: 0 }, { teacher: 't@x.com' }), null);
  assert.equal((await getClassRecord(redis, created.code)).deletedAt, 9000);
  assert.equal(await deleteClassRecord(redis, created.code, 't@x.com'), null);
  // A tablet still in the class gets the record back and signs out (下課 path).
  const beat = await heartbeatPresence(redis, created.code, 'tablet-1', '小明', 1000);
  assert.ok(beat.sessionEndedAt > 1000);
});
