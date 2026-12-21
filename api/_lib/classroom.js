// Classroom sync store (YoungVerseRain pilot). One Redis hash holds every
// class by its join code: yvr:classes  HASH  code → JSON class record.
// A teacher creates a class once; every student iPad joins with the code and
// downloads the same roster + per-level assignments, and verse completions
// post back here so the teacher sees progress from any device.
// Every function takes the Upstash client so logic is testable with a stub.
import { recordCompletion } from '../../src/lib/classroom.js';

export const CLASSES_KEY = 'yvr:classes';
// No 0/O/1/I/L so a code read aloud in a classroom is unambiguous.
export const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const MAX_STUDENTS = 60;

export function makeJoinCode(rand = Math.random) {
  let code = '';
  for (let i = 0; i < 6; i += 1) code += CODE_ALPHABET[Math.floor(rand() * CODE_ALPHABET.length)];
  return code;
}

function cleanStudents(students) {
  const seen = new Set();
  const out = [];
  for (const s of Array.isArray(students) ? students : []) {
    const name = String(s?.name || '').trim().slice(0, 30);
    if (!name || seen.has(name)) continue;
    seen.add(name);
    out.push({ name, avatar: String(s?.avatar || '⭐').slice(0, 8), level: String(s?.level || 'lower').slice(0, 20) });
    if (out.length >= MAX_STUDENTS) break;
  }
  return out;
}

const MAX_STAGES = 12;

function cleanStage(stage) {
  if (!stage?.setId) return null;
  return {
    setId: String(stage.setId).slice(0, 120),
    title: String(stage.title || '').slice(0, 120),
    version: String(stage.version || 'cuv').slice(0, 30),
  };
}

function cleanAssignments(assignments) {
  const out = {};
  for (const [level, a] of Object.entries(assignments || {})) {
    if (!a?.setId) continue;
    const cleaned = {
      setId: String(a.setId).slice(0, 120),
      title: String(a.title || '').slice(0, 120),
      version: String(a.version || 'cuv').slice(0, 30),
      assignedAt: Number(a.assignedAt) || Date.now(),
    };
    // Stage path: keep the ordered stages (first one mirrors setId/title)
    // and the teacher's open cap (0 = whole path may unlock by progress).
    if (Array.isArray(a.stages)) {
      const stages = a.stages.map(cleanStage).filter(Boolean).slice(0, MAX_STAGES);
      if (stages.length) cleaned.stages = stages;
    }
    if (Number(a.openCount) > 0) cleaned.openCount = Math.min(MAX_STAGES, Math.floor(Number(a.openCount)));
    out[String(level).slice(0, 20)] = cleaned;
  }
  return out;
}

export function cleanClassRecord(input, { code, now = Date.now } = {}) {
  if (!input) return null;
  const name = String(input.name || '').trim().slice(0, 60);
  if (!name || !code) return null;
  return {
    code,
    name,
    // Multi-teacher: every logged-in user is a teacher and owns their
    // classes. Students join by code alone; only the owner may edit.
    owner: String(input.owner || '').trim().toLowerCase().slice(0, 120),
    version: String(input.version || 'cuv-bpmf').slice(0, 30),
    level: String(input.level || 'lower').slice(0, 20),
    students: cleanStudents(input.students),
    assignments: cleanAssignments(input.assignments),
    assignment: input.assignment?.setId ? cleanAssignments({ legacy: input.assignment }).legacy : null,
    progress: (input.progress && typeof input.progress === 'object') ? input.progress : {},
    claims: (input.claims && typeof input.claims === 'object') ? input.claims : {},
    // Set when the teacher presses 下課: every student tablet that joined
    // before this moment signs out and forgets the class.
    sessionEndedAt: Number(input.sessionEndedAt) || 0,
    createdAt: Number(input.createdAt) || now(),
    updatedAt: now(),
  };
}

export async function createClassRecord(redis, input, { rand = Math.random, now = Date.now } = {}) {
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const code = makeJoinCode(rand);
    const existing = await redis.hget(CLASSES_KEY, code);
    if (existing) continue;
    const record = cleanClassRecord(input, { code, now });
    if (!record) return null;
    await redis.hset(CLASSES_KEY, { [code]: JSON.stringify(record) });
    return record;
  }
  return null;
}

export async function getClassRecord(redis, code) {
  const key = String(code || '').trim().toUpperCase();
  if (!key) return null;
  const raw = await redis.hget(CLASSES_KEY, key);
  if (!raw) return null;
  try { return typeof raw === 'string' ? JSON.parse(raw) : raw; } catch { return null; }
}

export async function listClassesByOwner(redis, owner) {
  const want = String(owner || '').trim().toLowerCase();
  if (!want) return [];
  const all = await redis.hgetall(CLASSES_KEY);
  const out = [];
  for (const raw of Object.values(all || {})) {
    try {
      const record = typeof raw === 'string' ? JSON.parse(raw) : raw;
      if (record && record.owner === want && !record.deletedAt) out.push(record);
    } catch { /* skip corrupt entry */ }
  }
  return out.sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
}

// Teacher edits (roster / assignments). Progress is server-owned: whatever
// the teacher's tablet has cached must never wipe completions other iPads
// already reported, so progress from the client payload is ignored here.
// When the class has an owner, only that teacher may save edits.
export async function saveClassRecord(redis, input, { now = Date.now, teacher = '' } = {}) {
  const code = String(input?.code || '').trim().toUpperCase();
  const current = await getClassRecord(redis, code);
  if (!current || current.deletedAt) return null;
  if (current.owner && String(teacher || '').trim().toLowerCase() !== current.owner) return 'forbidden';
  const next = cleanClassRecord({ ...input, owner: current.owner, progress: current.progress, sessionEndedAt: current.sessionEndedAt }, { code, now });
  if (!next) return null;
  next.createdAt = current.createdAt;
  // A renamed child keeps their stars: the tablet sends { new name: old name }.
  const renames = (input.renames && typeof input.renames === 'object') ? input.renames : {};
  const inRoster = (name) => next.students.some((s) => s.name === name);
  for (const [to, from] of Object.entries(renames)) {
    if (!inRoster(to) || inRoster(from) || !next.progress[from] || next.progress[to]) continue;
    next.progress = { ...next.progress, [to]: next.progress[from] };
    delete next.progress[from];
  }
  await redis.hset(CLASSES_KEY, { [code]: JSON.stringify(next) });
  return next;
}

export async function recordClassProgress(redis, code, student, verseRef, { now = Date.now } = {}) {
  const current = await getClassRecord(redis, code);
  if (!current || current.deletedAt) return null;
  const name = String(student || '').trim();
  if (!current.students.some((s) => s.name === name)) return current;
  const next = recordCompletion({ ...current }, name, String(verseRef || '').slice(0, 120), 1);
  next.updatedAt = now();
  await redis.hset(CLASSES_KEY, { [current.code]: JSON.stringify(next) });
  return next;
}

export async function claimStudent(redis, code, student, deviceId, { now = Date.now } = {}) {
  const current = await getClassRecord(redis, code);
  if (!current || current.deletedAt) return null;
  const name = String(student || '').trim();
  if (!current.students.some((s) => s.name === name)) return current;
  const existing = current.claims?.[name];
  const STALE = 90 * 60 * 1000;
  if (existing && existing.deviceId !== deviceId && now() - (existing.at || 0) < STALE) {
    return { ...current, claimDenied: name };
  }
  const next = { ...current, claims: { ...(current.claims || {}), [name]: { deviceId: String(deviceId || ''), at: now() } }, updatedAt: now() };
  await redis.hset(CLASSES_KEY, { [current.code]: JSON.stringify(next) });
  return next;
}

export async function releaseStudent(redis, code, student, deviceId, { now = Date.now } = {}) {
  const current = await getClassRecord(redis, code);
  if (!current) return null;
  const name = String(student || '').trim();
  const claims = { ...(current.claims || {}) };
  if (claims[name] && (!deviceId || claims[name].deviceId === deviceId)) delete claims[name];
  const next = { ...current, claims, updatedAt: now() };
  await redis.hset(CLASSES_KEY, { [current.code]: JSON.stringify(next) });
  return next;
}

// 下課: the teacher ends the class. Student tablets poll the class and sign
// out once sessionEndedAt is newer than when they joined; every name is
// freed for the next class.
export async function endClassSession(redis, code, teacher, { now = Date.now } = {}) {
  const current = await getClassRecord(redis, code);
  if (!current) return null;
  if (current.owner && String(teacher || '').trim().toLowerCase() !== current.owner) return 'forbidden';
  const next = { ...current, claims: {}, sessionEndedAt: now(), updatedAt: now() };
  await redis.hset(CLASSES_KEY, { [current.code]: JSON.stringify(next) });
  try { await redis.del(presenceKey(current.code)); } catch { /* best effort */ }
  return next;
}

// 刪除班級 (owner only). Soft delete: the record stays in Redis with
// deletedAt so an admin can still recover the children's stars, but the
// teacher's list, joining, claiming, progress and saves all treat it as gone.
// sessionEndedAt makes tablets still in the class sign out on their next
// check-in, exactly like 下課.
export async function deleteClassRecord(redis, code, teacher, { now = Date.now } = {}) {
  const current = await getClassRecord(redis, code);
  if (!current || current.deletedAt) return null;
  if (current.owner && String(teacher || '').trim().toLowerCase() !== current.owner) return 'forbidden';
  const next = { ...current, claims: {}, sessionEndedAt: now(), deletedAt: now(), updatedAt: now() };
  await redis.hset(CLASSES_KEY, { [current.code]: JSON.stringify(next) });
  try { await redis.del(presenceKey(current.code)); } catch { /* best effort */ }
  return next;
}

// Who is in class right now: every student tablet checks in each ~20s
// (yvr:presence:CODE  HASH  deviceId → {name, at}); a tablet silent for a
// minute counts as gone. The teacher's 上課中 / 已下課 light reads this.
export const PRESENCE_WINDOW_MS = 60 * 1000;
export const presenceKey = (code) => `yvr:presence:${String(code || '').trim().toUpperCase()}`;

// A tablet that joined before the latest 下課 (since < sessionEndedAt) is on
// its way out: answer with the class so it signs out, but don't count it.
export async function heartbeatPresence(redis, code, deviceId, name, since, { now = Date.now } = {}) {
  const current = await getClassRecord(redis, code);
  if (!current) return null;
  const id = String(deviceId || '').trim().slice(0, 80);
  if (id && (Number(current.sessionEndedAt) || 0) <= (Number(since) || 0)) {
    const studentName = current.students.some((s) => s.name === String(name || '').trim()) ? String(name).trim() : '';
    await redis.hset(presenceKey(current.code), { [id]: JSON.stringify({ name: studentName, at: now() }) });
    try { await redis.expire(presenceKey(current.code), 6 * 3600); } catch { /* best effort */ }
  }
  return current;
}

export async function listPresence(redis, code, { now = Date.now } = {}) {
  const all = await redis.hgetall(presenceKey(code));
  const out = [];
  for (const raw of Object.values(all || {})) {
    try {
      const entry = typeof raw === 'string' ? JSON.parse(raw) : raw;
      if (entry && now() - (Number(entry.at) || 0) <= PRESENCE_WINDOW_MS) out.push({ name: String(entry.name || ''), at: Number(entry.at) || 0 });
    } catch { /* skip corrupt entry */ }
  }
  return out.sort((a, b) => a.name.localeCompare(b.name));
}
