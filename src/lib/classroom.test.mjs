import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createClass, addStudent, addStudents, recordCompletion, classSummary, renameStudent, removeStudent } from './classroom.js';

test('createClass makes a 4-char code and empty roster', () => {
  const cls = createClass('幼兒班', { rand: () => 0, now: () => 42 });
  assert.equal(cls.name, '幼兒班');
  assert.equal(cls.code, 'AAAA');
  assert.deepEqual(cls.students, []);
  assert.equal(createClass('  '), null);
});

test('addStudent dedupes names and assigns avatars', () => {
  let cls = createClass('低年級', { now: () => 1 });
  cls = addStudents(cls, '小明\n小華，小明');
  assert.equal(cls.students.length, 2);
  assert.ok(cls.students[0].avatar);
});

test('recordCompletion counts a verse once and adds stars once', () => {
  let cls = addStudent(createClass('高年級', { now: () => 1 }), '小美');
  cls = recordCompletion(cls, '小美', '約翰福音 3:16');
  cls = recordCompletion(cls, '小美', '約翰福音 3:16');
  cls = recordCompletion(cls, '小美', '詩篇 23:1');
  assert.deepEqual(classSummary(cls), { students: 1, versesDone: 2, stars: 2 });
});

import { assignSet } from './classroom.js';
test('assignSet records the weekly set for the class', () => {
  const cls = assignSet(createClass('幼兒班', { now: () => 1 }), { setId: 'set-1', title: '天父愛我', version: 'cuv-bpmf' });
  assert.equal(cls.assignment.setId, 'set-1');
  assert.equal(cls.assignment.version, 'cuv-bpmf');
  assert.equal(assignSet(cls, {}), cls);
});

test('createClass stores the age level', () => {
  assert.equal(createClass('幼兒班', { level: 'preschool', now: () => 1 }).level, 'preschool');
  assert.equal(createClass('主日學', { now: () => 1 }).level, 'lower');
});

import { assignSetForLevel, assignmentForStudent, setStudentLevel, levelOfStudent } from './classroom.js';
test('mixed-age class: each level can have its own set, child gets their level set', () => {
  let cls = createClass('主日學', { level: 'lower', now: () => 1 });
  cls = addStudents(cls, '小幼', 'preschool');
  cls = addStudents(cls, '小高', 'upper');
  cls = assignSetForLevel(cls, 'preschool', { setId: 'easy', title: '天父愛我', version: 'cuv-bpmf' });
  cls = assignSetForLevel(cls, 'upper', { setId: 'hard', title: '登山寶訓', version: 'cuv' });
  assert.equal(assignmentForStudent(cls, '小幼').setId, 'easy');
  assert.equal(assignmentForStudent(cls, '小高').setId, 'hard');
  cls = setStudentLevel(cls, '小高', 'preschool');
  assert.equal(levelOfStudent(cls, '小高'), 'preschool');
  assert.equal(assignmentForStudent(cls, '小高').setId, 'easy');
});

import { buildJoinUrl, joinCodeFromSearch } from './classroom.js';
test('QR join link carries the class code and parses back', () => {
  const url = buildJoinUrl('WZT4AB', 'https://youngverserain-web.vercel.app');
  assert.equal(url, 'https://youngverserain-web.vercel.app/?join=WZT4AB#classroom');
  assert.equal(joinCodeFromSearch('?join=wzt4ab'), 'WZT4AB');
  assert.equal(joinCodeFromSearch(''), '');
  // Preview deployments sit behind Vercel login: students get the public site.
  assert.equal(buildJoinUrl('WZT4AB', 'https://verserain-web-git-claude-x-8ed766-hungry4grace-verserain.vercel.app'), 'https://www.verserain.com/?join=WZT4AB#classroom');
  assert.equal(buildJoinUrl('WZT4AB', 'http://localhost:5173'), 'http://localhost:5173/?join=WZT4AB#classroom');
});

import { isClaimedByOther, CLAIM_STALE_MS } from './classroom.js';
test('a name claimed by another tablet is taken until it goes stale', () => {
  const cls = { claims: { '小明': { deviceId: 'dev-A', at: 1000 } } };
  assert.equal(isClaimedByOther(cls, '小明', 'dev-B', 2000), true);
  assert.equal(isClaimedByOther(cls, '小明', 'dev-A', 2000), false);
  assert.equal(isClaimedByOther(cls, '小明', 'dev-B', 1000 + CLAIM_STALE_MS + 1), false);
  assert.equal(isClaimedByOther(cls, '小華', 'dev-B', 2000), false);
});

import { classVersionForStudent } from './classroom.js';
test('students inherit the class language; assignment version wins, else class version, else 繁注', () => {
  let cls = addStudents(createClass('主日學', { now: () => 1 }), '小明');
  assert.equal(classVersionForStudent(cls, '小明'), 'cuv-bpmf');
  cls = { ...cls, version: 'cuv-pinyin' };
  assert.equal(classVersionForStudent(cls, '小明'), 'cuv-pinyin');
  cls = assignSetForLevel(cls, 'lower', { setId: 's1', title: 'T', version: 'cuv-bpmf' });
  assert.equal(classVersionForStudent(cls, '小明'), 'cuv-bpmf');
});

import { setsForLanguage } from './classroom.js';
test('assignable verse sets follow the teacher current language', () => {
  const sets = [
    { id: 'zh1', language: 'cuv', title: '中文組' },
    { id: 'zh2', title: '無標記視為 cuv' },
    { id: 'ja1', language: 'ja', title: '日本語セット' },
    { id: 'en1', language: 'esv', title: 'ESV set' },
    { id: 'tw1', language: 'tw', title: '台語組' },
    { id: 'zh3', language: 'cuv-bpmf', title: '繁注時建立的組' },
    { id: 'zh4', language: 'cuvs-pinyin', title: '简拼时建立的组' },
  ];
  assert.deepEqual(setsForLanguage(sets, 'ja').map((s) => s.id), ['ja1']);
  assert.deepEqual(setsForLanguage(sets, 'cuv-bpmf').map((s) => s.id), ['zh1', 'zh2', 'zh3']);
  assert.deepEqual(setsForLanguage(sets, 'cuv').map((s) => s.id), ['zh1', 'zh2', 'zh3']);
  assert.deepEqual(setsForLanguage(sets, 'cuvs-pinyin').map((s) => s.id), ['zh4']);
  assert.deepEqual(setsForLanguage(sets, 'cuvs').map((s) => s.id), ['zh4']);
  assert.deepEqual(setsForLanguage(sets, 'esv').map((s) => s.id), ['en1']);
  assert.deepEqual(setsForLanguage(null, 'ja'), []);
});

import { setClassVersion, classVersionForStudent as cvfs2 } from './classroom.js';
test('setClassVersion switches class and every assignment together', () => {
  let cls = addStudents(createClass('主日學', { now: () => 1 }), '小明');
  cls = assignSetForLevel(cls, 'lower', { setId: 's1', title: 'T', version: 'cuv' });
  cls = { ...cls, version: 'cuv', assignment: { setId: 'old', title: 'O', version: 'cuv' } };
  const next = setClassVersion(cls, 'cuv-bpmf');
  assert.equal(next.version, 'cuv-bpmf');
  assert.equal(next.assignments.lower.version, 'cuv-bpmf');
  assert.equal(next.assignments.lower.setId, 's1');
  assert.equal(next.assignment.version, 'cuv-bpmf');
  assert.equal(cvfs2(next, '小明'), 'cuv-bpmf');
  assert.equal(setClassVersion(null, 'cuv'), null);
  assert.equal(setClassVersion(cls, ''), cls);
});

import { addStageForLevel, removeStageForLevel, moveStageForLevel, setPathOpenCount, pathForStudent, stageStatuses, unlockedStageCount, currentStageIndex, stagesOfAssignment } from './classroom.js';
test('stage path: add, dedupe, move, remove, legacy reads as one stage', () => {
  let cls = createClass('主日學', { now: () => 1 });
  cls = addStageForLevel(cls, 'lower', { setId: 's1', title: '第一組', version: 'cuv-bpmf' });
  cls = addStageForLevel(cls, 'lower', { setId: 's2', title: '第二組', version: 'cuv-bpmf' });
  cls = addStageForLevel(cls, 'lower', { setId: 's1', title: '重複', version: 'cuv-bpmf' });
  assert.deepEqual(pathForStudent(cls, 'nobody').stages.map((s) => s.setId), ['s1', 's2']);
  assert.equal(cls.assignments.lower.setId, 's1'); // first-stage mirror for old readers
  cls = moveStageForLevel(cls, 'lower', 1, -1);
  assert.deepEqual(cls.assignments.lower.stages.map((s) => s.setId), ['s2', 's1']);
  cls = removeStageForLevel(cls, 'lower', 0);
  assert.deepEqual(cls.assignments.lower.stages.map((s) => s.setId), ['s1']);
  cls = removeStageForLevel(cls, 'lower', 0);
  assert.equal(cls.assignments.lower, undefined);
  assert.deepEqual(stagesOfAssignment({ setId: 'x', title: '舊', version: 'cuv' }).map((s) => s.setId), ['x']);
  assert.deepEqual(stagesOfAssignment(null), []);
});

test('stage unlock: whole stage must be finished; openCount caps the path', () => {
  const path = { stages: [{ setId: 'a' }, { setId: 'b' }, { setId: 'c' }], openCount: 0 };
  const byId = new Map([['a', ['a1', 'a2']], ['b', ['b1']], ['c', ['c1']]]);
  let st = stageStatuses(path, ['a1'], byId);
  assert.deepEqual(st.map((s) => [s.doneCount, s.total, s.complete]), [[1, 2, false], [0, 1, false], [0, 1, false]]);
  assert.equal(unlockedStageCount(st, 0), 1);
  assert.equal(currentStageIndex(st, 0), 0);
  st = stageStatuses(path, ['a1', 'a2'], byId);
  assert.equal(unlockedStageCount(st, 0), 2);
  assert.equal(currentStageIndex(st, 0), 1);
  // Teacher cap: even with stage 1 done, nothing past the cap opens.
  assert.equal(unlockedStageCount(st, 1), 1);
  assert.equal(currentStageIndex(st, 1), -1);
  st = stageStatuses(path, ['a1', 'a2', 'b1', 'c1'], byId);
  assert.equal(unlockedStageCount(st, 0), 3);
  assert.equal(currentStageIndex(st, 0), -1);
  // Unresolvable set never completes, so the path cannot skip past it.
  st = stageStatuses(path, ['a1', 'a2'], new Map([['a', ['a1', 'a2']]]));
  assert.equal(st[1].complete, false);
  assert.equal(unlockedStageCount(st, 0), 2);
});

test('student tablet: class is over only when the server stamps a newer 下課', async () => {
  const { studentDeviceFor, isClassSessionEnded, getStudentDevice, setStudentDevice } = await import('./classroom.js');
  const device = studentDeviceFor({ code: 'ABCDEF', sessionEndedAt: 100, version: 'ja' }, 5);
  assert.deepEqual(device, { code: 'ABCDEF', endedMark: 100, version: 'ja', joinedAt: 5 });
  assert.equal(isClassSessionEnded(device, { code: 'ABCDEF', sessionEndedAt: 100 }), false);
  assert.equal(isClassSessionEnded(device, { code: 'ABCDEF', sessionEndedAt: 200 }), true);
  assert.equal(isClassSessionEnded(device, { code: 'OTHER1', sessionEndedAt: 200 }), false);
  const mem = new Map();
  const storage = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v), removeItem: (k) => mem.delete(k) };
  setStudentDevice(device, storage);
  assert.equal(getStudentDevice(storage).code, 'ABCDEF');
  setStudentDevice(null, storage);
  assert.equal(getStudentDevice(storage), null);
});

test('student tablet ends on its own 2 hours after joining', async () => {
  const { studentDeviceFor, isStudentDeviceExpired, STUDENT_DEVICE_TTL_MS, markClassJoined, isRecentlyJoined } = await import('./classroom.js');
  assert.equal(STUDENT_DEVICE_TTL_MS, 2 * 60 * 60 * 1000);
  const device = studentDeviceFor({ code: 'ABCDEF' }, 1000);
  assert.equal(device.joinedAt, 1000);
  assert.equal(isStudentDeviceExpired(device, 1000 + STUDENT_DEVICE_TTL_MS), false);
  assert.equal(isStudentDeviceExpired(device, 1001 + STUDENT_DEVICE_TTL_MS), true);
  assert.equal(isStudentDeviceExpired({ code: 'ABCDEF' }, 1e15), false);
  const mem = new Map();
  const storage = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v) };
  markClassJoined('ABCDEF', 1000, storage);
  assert.equal(isRecentlyJoined('ABCDEF', 2000, storage), true);
  assert.equal(isRecentlyJoined('ABCDEF', 1001 + STUDENT_DEVICE_TTL_MS, storage), false);
  assert.equal(isRecentlyJoined('OTHER1', 2000, storage), false);
});

test('a scanned class QR gives the class code', async () => {
  const { classCodeFromScan } = await import('./classroom.js');
  assert.equal(classCodeFromScan('https://www.verserain.com/?join=jujt24#classroom'), 'JUJT24');
  assert.equal(classCodeFromScan('jujt24'), 'JUJT24');
  assert.equal(classCodeFromScan('https://www.verserain.com/?ref=abc'), '');
  assert.equal(classCodeFromScan('hello world'), '');
});

import { getAnnotationPref, setAnnotationPref } from './classroom.js';
test('annotation preference is per class + child and survives a reload', () => {
  const mem = new Map();
  const storage = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v), removeItem: (k) => mem.delete(k) };
  assert.equal(getAnnotationPref('ABC123', '小明', storage), '');
  setAnnotationPref('ABC123', '小明', 'cuv-pinyin', storage);
  setAnnotationPref('ABC123', '小華', 'cuv', storage);
  setAnnotationPref('XYZ999', '小明', 'cuv-bpmf', storage);
  assert.equal(getAnnotationPref('ABC123', '小明', storage), 'cuv-pinyin');
  assert.equal(getAnnotationPref('ABC123', '小華', storage), 'cuv');
  assert.equal(getAnnotationPref('XYZ999', '小明', storage), 'cuv-bpmf');
  setAnnotationPref('ABC123', '小明', '', storage);
  assert.equal(getAnnotationPref('ABC123', '小明', storage), '');
});

test('renameStudent moves stars and claim, and remembers the name on the server', () => {
  let cls = addStudents(createClass('主日學', { rand: () => 0, now: () => 1 }), 'Vincnet\nWei');
  cls = recordCompletion(cls, 'Vincnet', '約翰福音 3:16');
  cls = { ...cls, claims: { Vincnet: { deviceId: 'ipad-1', at: 5 } } };
  const once = renameStudent(cls, 'Vincnet', ' Vincent ');
  assert.deepEqual(once.students.map((s) => s.name), ['Vincent', 'Wei']);
  assert.deepEqual(once.progress.Vincent.completed, ['約翰福音 3:16']);
  assert.equal(once.claims.Vincent.deviceId, 'ipad-1');
  assert.deepEqual(once.renames, { Vincent: 'Vincnet' });
  // Renamed twice before the save: the server still knows the first name.
  assert.deepEqual(renameStudent(once, 'Vincent', 'Vince').renames, { Vince: 'Vincnet' });
  // Back to the original name: nothing left to move.
  assert.deepEqual(renameStudent(once, 'Vincent', 'Vincnet').renames, {});
  // Taken or empty names are refused.
  assert.equal(renameStudent(once, 'Vincent', 'Wei'), once);
  assert.equal(renameStudent(once, 'Vincent', '  '), once);
});

test('removeStudent drops the child, their stars and claim', () => {
  let cls = addStudents(createClass('主日學', { rand: () => 0, now: () => 1 }), '小明\n小華');
  cls = recordCompletion(cls, '小明', '約翰福音 3:16');
  const out = removeStudent(cls, '小明');
  assert.deepEqual(out.students.map((s) => s.name), ['小華']);
  assert.equal(out.progress['小明'], undefined);
  assert.equal(removeStudent(out, '不存在'), out);
});
