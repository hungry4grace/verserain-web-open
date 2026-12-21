import { isSameContentLang } from './lang.js';

// Classroom mode for shared Sunday-school tablets (澎湖浸信會 pilot).
// The tablet belongs to the classroom, not to a child: a teacher opens a
// class with a code, children tap their own name, and progress is recorded
// against the class so any tablet can pick up where another left off.
// This module is the pure core; ClassroomPage persists it to localStorage.
export const AVATARS = ['🦁', '🐰', '🐻', '🦊', '🐼', '🐨', '🦉', '🐳', '🦋', '🌻', '⭐', '🍎'];
const CODE_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

export function makeClassCode(rand = Math.random) {
  let code = '';
  for (let i = 0; i < 4; i += 1) code += CODE_CHARS[Math.floor(rand() * CODE_CHARS.length)];
  return code;
}

// Three levels for kids' and adult classes alike. The values are the old
// age-based codes, kept so saved classes, students and assignments still
// match; the screen shows levelLabel() (ClassroomPage), translated.
export const CLASS_LEVELS = [
  { value: 'preschool', label: '初級班' },
  { value: 'lower', label: '成長班' },
  { value: 'upper', label: '進深班' },
];

export function createClass(name, { rand = Math.random, now = Date.now, level = 'lower' } = {}) {
  const trimmed = String(name || '').trim();
  if (!trimmed) return null;
  return { id: `cls-${now()}`, name: trimmed, code: makeClassCode(rand), level, owner: '', version: 'cuv-bpmf', students: [], progress: {}, createdAt: now() };
}

export function addStudent(cls, name, avatar, level) {
  const trimmed = String(name || '').trim();
  if (!cls || !trimmed) return cls;
  if (cls.students.some((s) => s.name === trimmed)) return cls;
  const idx = cls.students.length % AVATARS.length;
  const student = { name: trimmed, avatar: avatar || AVATARS[idx], level: level || cls.level || 'lower' };
  return { ...cls, students: [...cls.students, student] };
}

export function setStudentLevel(cls, name, level) {
  if (!cls) return cls;
  return { ...cls, students: cls.students.map((s) => (s.name === name ? { ...s, level } : s)) };
}

// Rename keeps the child's stars and name claim. The server ignores progress
// sent by a tablet, so `renames` ({ new name: name on the server }) tells it
// to move them too; the page drops it once the save went through.
export function renameStudent(cls, oldName, newName) {
  const name = String(newName || '').trim().slice(0, 30);
  if (!cls || !name || name === oldName) return cls;
  if (!cls.students.some((s) => s.name === oldName) || cls.students.some((s) => s.name === name)) return cls;
  const moveKey = (obj) => {
    if (!obj || !(oldName in obj)) return obj;
    const { [oldName]: value, ...rest } = obj;
    return { ...rest, [name]: value };
  };
  const renames = { ...(cls.renames || {}) };
  const original = renames[oldName] || oldName;
  delete renames[oldName];
  if (original !== name) renames[name] = original;
  return {
    ...cls,
    students: cls.students.map((s) => (s.name === oldName ? { ...s, name } : s)),
    progress: moveKey(cls.progress),
    claims: moveKey(cls.claims),
    renames,
  };
}

export function removeStudent(cls, name) {
  if (!cls || !cls.students.some((s) => s.name === name)) return cls;
  const drop = (obj) => {
    if (!obj || !(name in obj)) return obj;
    const rest = { ...obj };
    delete rest[name];
    return rest;
  };
  return { ...cls, students: cls.students.filter((s) => s.name !== name), progress: drop(cls.progress), claims: drop(cls.claims), renames: drop(cls.renames) };
}

export function studentOf(cls, name) {
  return cls?.students.find((s) => s.name === name) || null;
}

export function levelOfStudent(cls, name) {
  return studentOf(cls, name)?.level || cls?.level || 'lower';
}

export function addStudents(cls, namesText, level) {
  let out = cls;
  for (const n of String(namesText || '').split(/[\n,，、]/)) out = addStudent(out, n, undefined, level);
  return out;
}

export function recordCompletion(cls, studentName, verseRef, stars = 1) {
  if (!cls || !studentName || !verseRef) return cls;
  const prev = cls.progress?.[studentName] || { completed: [], stars: 0 };
  const completed = prev.completed.includes(verseRef) ? prev.completed : [...prev.completed, verseRef];
  const entry = { completed, stars: prev.stars + (completed === prev.completed ? 0 : stars) };
  return { ...cls, progress: { ...cls.progress, [studentName]: entry } };
}

export function assignSet(cls, { setId, title, version } = {}) {
  if (!cls || !setId) return cls;
  return { ...cls, assignment: { setId, title: title || '', version: version || 'cuv', assignedAt: Date.now() } };
}

// Mixed-age class: one assignment per age level. The legacy single
// `assignment` still works as the fallback for any level without its own.
export function assignSetForLevel(cls, level, { setId, title, version } = {}) {
  if (!cls || !level || !setId) return cls;
  const entry = { setId, title: title || '', version: version || 'cuv', assignedAt: Date.now() };
  entry.stages = [{ setId: entry.setId, title: entry.title, version: entry.version }];
  return { ...cls, assignments: { ...(cls.assignments || {}), [level]: entry } };
}

// ── Stage paths （階段序列） ─────────────────────────────────────────────
// A level's assignment is a path of verse sets: finishing every verse of
// one stage unlocks the next. The legacy single-set shape (no `stages`)
// reads as a one-stage path, and every staged entry mirrors its first
// stage into setId/title so older readers keep working.
export const MAX_STAGES = 12;

export function stagesOfAssignment(assignment) {
  if (!assignment) return [];
  if (Array.isArray(assignment.stages) && assignment.stages.length) {
    return assignment.stages.filter((s) => s?.setId);
  }
  if (assignment.setId) return [{ setId: assignment.setId, title: assignment.title || '', version: assignment.version || 'cuv' }];
  return [];
}

export function pathForLevel(cls, level) {
  const assignment = assignmentForLevel(cls, level);
  if (!assignment) return null;
  return { stages: stagesOfAssignment(assignment), openCount: Number(assignment.openCount) || 0, version: assignment.version || cls?.version || 'cuv' };
}

export function pathForStudent(cls, name) {
  return cls ? pathForLevel(cls, levelOfStudent(cls, name)) : null;
}

function withStages(cls, level, stages, openCount) {
  const assignments = { ...(cls.assignments || {}) };
  if (!stages.length) {
    delete assignments[level];
    return { ...cls, assignments };
  }
  const first = stages[0];
  assignments[level] = {
    setId: first.setId,
    title: first.title || '',
    version: first.version || cls.version || 'cuv',
    assignedAt: Date.now(),
    stages,
    openCount: openCount || 0,
  };
  return { ...cls, assignments };
}

export function addStageForLevel(cls, level, { setId, title, version } = {}) {
  if (!cls || !level || !setId) return cls;
  const path = pathForLevel(cls, level);
  const stages = path ? [...path.stages] : [];
  if (stages.length >= MAX_STAGES || stages.some((s) => s.setId === setId)) return cls;
  stages.push({ setId, title: title || '', version: version || cls.version || 'cuv' });
  return withStages(cls, level, stages, path?.openCount || 0);
}

export function removeStageForLevel(cls, level, index) {
  if (!cls || !level) return cls;
  const path = pathForLevel(cls, level);
  if (!path || index < 0 || index >= path.stages.length) return cls;
  const stages = path.stages.filter((_, i) => i !== index);
  return withStages(cls, level, stages, path.openCount);
}

export function moveStageForLevel(cls, level, index, dir) {
  if (!cls || !level) return cls;
  const path = pathForLevel(cls, level);
  if (!path) return cls;
  const j = index + (dir < 0 ? -1 : 1);
  if (index < 0 || j < 0 || index >= path.stages.length || j >= path.stages.length) return cls;
  const stages = [...path.stages];
  [stages[index], stages[j]] = [stages[j], stages[index]];
  return withStages(cls, level, stages, path.openCount);
}

export function setPathOpenCount(cls, level, openCount) {
  if (!cls || !level) return cls;
  const path = pathForLevel(cls, level);
  if (!path) return cls;
  return withStages(cls, level, [...path.stages], Math.max(0, Math.min(MAX_STAGES, Number(openCount) || 0)));
}

// Per-stage completion against a student's completed verse refs.
// versesBySetId maps setId → verse refs (strings or {reference} objects).
// A stage whose set cannot be resolved (deleted set, no verses) never
// counts as complete, so an empty stage cannot auto-unlock the path.
export function stageStatuses(path, completedRefs, versesBySetId) {
  const done = new Set(completedRefs || []);
  const refsOf = (setId) => {
    const raw = versesBySetId?.get ? versesBySetId.get(setId) : versesBySetId?.[setId];
    return (raw || []).map((v) => (typeof v === 'string' ? v : v?.reference)).filter(Boolean);
  };
  return (path?.stages || []).map((stage) => {
    const refs = refsOf(stage.setId);
    const doneCount = refs.filter((r) => done.has(r)).length;
    return { ...stage, total: refs.length, doneCount, complete: refs.length > 0 && doneCount === refs.length };
  });
}

// How many stages are unlocked: every stage up to and including the first
// incomplete one, capped by the teacher's openCount (0 = no cap).
export function unlockedStageCount(statuses, openCount = 0) {
  const list = statuses || [];
  const firstIncomplete = list.findIndex((s) => !s.complete);
  const byProgress = firstIncomplete === -1 ? list.length : firstIncomplete + 1;
  const cap = openCount > 0 ? openCount : list.length;
  return Math.min(byProgress, cap, list.length);
}

export function currentStageIndex(statuses, openCount = 0) {
  const unlocked = unlockedStageCount(statuses, openCount);
  const idx = (statuses || []).findIndex((s) => !s.complete);
  return idx !== -1 && idx < unlocked ? idx : -1;
}

export function assignmentForLevel(cls, level) {
  if (!cls) return null;
  return cls.assignments?.[level] || cls.assignment || null;
}

export function assignmentForStudent(cls, name) {
  return assignmentForLevel(cls, levelOfStudent(cls, name));
}

// Verse sets a teacher may assign: only the ones in the language the
// teacher is currently using, so a Japanese class is not offered hundreds
// of Chinese sets. Set `language` stores the version code it was made in
// (missing means cuv, matching App's activeVerseSets); annotated Chinese
// versions (cuv-bpmf / cuv-pinyin / cuvs-pinyin) count as their base script.
export function setsForLanguage(sets, version) {
  return (sets || []).filter((s) => isSameContentLang(s?.language, version || 'cuv'));
}

// Change the whole class's language in one move: the class version plus
// every per-level assignment (and the legacy single assignment) switch
// together, so students get the new language without re-assigning sets.
export function setClassVersion(cls, version) {
  if (!cls || !version) return cls;
  const withVersion = (a) => (a ? {
    ...a,
    version,
    stages: Array.isArray(a.stages) ? a.stages.map((s) => ({ ...s, version })) : a.stages,
  } : a);
  const assignments = {};
  for (const [level, a] of Object.entries(cls.assignments || {})) {
    assignments[level] = withVersion(a);
  }
  return {
    ...cls,
    version,
    assignments,
    assignment: withVersion(cls.assignment) || cls.assignment,
  };
}

// The language every student in this class gets on entry: the per-level
// assignment's version when there is one, else the class version the
// teacher set (their own language choice when they made the class).
export function classVersionForStudent(cls, name) {
  return assignmentForStudent(cls, name)?.version || cls?.version || 'cuv-bpmf';
}

export function classSummary(cls) {
  if (!cls) return { students: 0, versesDone: 0, stars: 0 };
  const entries = Object.values(cls.progress || {});
  return {
    students: cls.students.length,
    versesDone: entries.reduce((n, e) => n + e.completed.length, 0),
    stars: entries.reduce((n, e) => n + e.stars, 0),
  };
}

const STORE_KEY = 'yvr_classrooms_v1';
const ACTIVE_KEY = 'yvr_active_student';

export function loadClassrooms(storage = globalThis.localStorage) {
  try {
    const list = JSON.parse(storage?.getItem(STORE_KEY) || '[]');
    return Array.isArray(list) ? list : [];
  } catch { return []; }
}

export function saveClassrooms(list, storage = globalThis.localStorage) {
  try { storage?.setItem(STORE_KEY, JSON.stringify(list || [])); } catch { /* full/blocked */ }
}

const ACTIVE_CLASS_KEY = 'yvr_active_class';
export function setActiveClass(id, storage = globalThis.localStorage) {
  try {
    if (id) storage?.setItem(ACTIVE_CLASS_KEY, id);
    else storage?.removeItem(ACTIVE_CLASS_KEY);
  } catch { /* ignore */ }
}
export function getActiveClass(storage = globalThis.localStorage) {
  try { return storage?.getItem(ACTIVE_CLASS_KEY) || ''; } catch { return ''; }
}

export function setActiveStudent(name, storage = globalThis.localStorage) {
  try {
    if (name) storage?.setItem(ACTIVE_KEY, name);
    else storage?.removeItem(ACTIVE_KEY);
  } catch { /* ignore */ }
}

export function getActiveStudent(storage = globalThis.localStorage) {
  try { return storage?.getItem(ACTIVE_KEY) || ''; } catch { return ''; }
}

// Per-child annotation preference: the class language is the teacher's, but
// the pronunciation scaffolding （注音/拼音/無） is the child's own choice and
// follows them across tablets on this device. Keyed by class code + name;
// App only honours it when its base script matches the class language.
const ANNOTATION_PREF_KEY = 'yvr_annotation_pref';
export function getAnnotationPref(code, name, storage = globalThis.localStorage) {
  try {
    const map = JSON.parse(storage?.getItem(ANNOTATION_PREF_KEY) || '{}');
    return map[`${code || ''}|${name || ''}`] || '';
  } catch { return ''; }
}
export function setAnnotationPref(code, name, version, storage = globalThis.localStorage) {
  try {
    const map = JSON.parse(storage?.getItem(ANNOTATION_PREF_KEY) || '{}');
    if (version) map[`${code || ''}|${name || ''}`] = version;
    else delete map[`${code || ''}|${name || ''}`];
    storage?.setItem(ANNOTATION_PREF_KEY, JSON.stringify(map));
  } catch { /* ignore */ }
}

// QR / link joining: the teacher shows a QR code, student tablets scan it
// and land on /?join=CODE#classroom, which auto-joins (see ClassroomPage).
export const PENDING_JOIN_KEY = 'yvr_pending_join';
// A teacher on a Vercel preview deployment (…-hungry4grace-verserain.vercel.app)
// would hand students a link behind Vercel's login wall, so preview origins
// fall back to the public site.
export const PUBLIC_JOIN_ORIGIN = 'https://www.verserain.com';
export function joinOrigin(origin) {
  return /-hungry4grace-verserain\.vercel\.app$/i.test(String(origin || '')) ? PUBLIC_JOIN_ORIGIN : origin;
}
export function buildJoinUrl(code, origin) {
  return `${joinOrigin(origin)}/?join=${encodeURIComponent(String(code || ''))}#classroom`;
}
// Drop ?join= once it is read, so a reload (or the tablet after 下課) does
// not silently re-join the class.
export function stripJoinParam(win = globalThis.window) {
  try {
    const url = new URL(win.location.href);
    if (!url.searchParams.has('join')) return;
    url.searchParams.delete('join');
    win.history.replaceState(win.history.state, '', `${url.pathname}${url.search}${url.hash}`);
  } catch { /* ignore */ }
}
export function joinCodeFromSearch(search) {
  try {
    const code = new URLSearchParams(String(search || '')).get('join');
    return code ? code.trim().toUpperCase() : '';
  } catch { return ''; }
}

// The class code from a scanned QR: our join link (/?join=CODE#classroom)
// or a bare 6-character code.
export function classCodeFromScan(raw) {
  const text = String(raw || '').trim();
  try {
    const code = joinCodeFromSearch(new URL(text).search);
    if (code) return code;
  } catch { /* not a URL */ }
  return /^[A-Za-z0-9]{6}$/.test(text) ? text.toUpperCase() : '';
}

// Duplicate-name guard: when a child taps their name, that name is claimed
// by this tablet (server-side, see api/_lib/classroom.js). Other tablets
// see it as 使用中 and cannot pick it until it is released or goes stale.
export const CLAIM_STALE_MS = 90 * 60 * 1000;
const DEVICE_KEY = 'yvr_device_id';
export function getDeviceId(storage = globalThis.localStorage, rand = Math.random) {
  try {
    let id = storage?.getItem(DEVICE_KEY);
    if (!id) {
      id = `dev-${Math.floor(rand() * 1e9).toString(36)}${Date.now().toString(36)}`;
      storage?.setItem(DEVICE_KEY, id);
    }
    return id;
  } catch { return 'dev-unknown'; }
}
export function claimOf(cls, name) {
  return cls?.claims?.[name] || null;
}
export function isClaimedByOther(cls, name, myDeviceId, now = Date.now()) {
  const claim = claimOf(cls, name);
  if (!claim || claim.deviceId === myDeviceId) return false;
  return now - (claim.at || 0) < CLAIM_STALE_MS;
}

// Student tablet: a device that joined a class by QR / class code shows only
// the name picker, in the class language, until the teacher presses 下課.
// endedMark is the class's sessionEndedAt when this tablet joined (server
// time, so tablet clocks don't matter); a newer one means class is over.
const STUDENT_DEVICE_KEY = 'yvr_student_device';
export function getStudentDevice(storage = globalThis.localStorage) {
  try {
    const d = JSON.parse(storage?.getItem(STUDENT_DEVICE_KEY) || 'null');
    return d && d.code ? d : null;
  } catch { return null; }
}
export function setStudentDevice(device, storage = globalThis.localStorage) {
  try {
    if (device?.code) storage?.setItem(STUDENT_DEVICE_KEY, JSON.stringify(device));
    else storage?.removeItem(STUDENT_DEVICE_KEY);
  } catch { /* ignore */ }
}
export function studentDeviceFor(remoteClass, now = Date.now()) {
  if (!remoteClass?.code) return null;
  return { code: remoteClass.code, endedMark: Number(remoteClass.sessionEndedAt) || 0, version: remoteClass.version || '', joinedAt: now };
}

// A teacher may leave without pressing 下課: a student tablet ends its class
// on its own 2 hours after joining (this tablet's own clock both times).
export const STUDENT_DEVICE_TTL_MS = 2 * 60 * 60 * 1000;
export function isStudentDeviceExpired(device, now = Date.now()) {
  if (!device?.joinedAt) return false;
  return now - Number(device.joinedAt) > STUDENT_DEVICE_TTL_MS;
}

// When this device joined each class (code → time), so 「這台裝置加入過的
// 班級」 only offers classes joined within the same 2 hours.
const JOINED_AT_KEY = 'yvr_joined_at';
export function markClassJoined(code, now = Date.now(), storage = globalThis.localStorage) {
  if (!code) return;
  try {
    const map = JSON.parse(storage?.getItem(JOINED_AT_KEY) || '{}') || {};
    map[code] = now;
    storage?.setItem(JOINED_AT_KEY, JSON.stringify(map));
  } catch { /* ignore */ }
}
export function isRecentlyJoined(code, now = Date.now(), storage = globalThis.localStorage) {
  try {
    const at = Number((JSON.parse(storage?.getItem(JOINED_AT_KEY) || '{}') || {})[code]) || 0;
    return at > 0 && now - at <= STUDENT_DEVICE_TTL_MS;
  } catch { return false; }
}
export function isClassSessionEnded(device, remoteClass) {
  if (!device?.code || !remoteClass || remoteClass.code !== device.code) return false;
  return (Number(remoteClass.sessionEndedAt) || 0) > (Number(device.endedMark) || 0);
}
