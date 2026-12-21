// Client for the classroom sync endpoint (api/classroom.js). Every call
// resolves to null on any failure (offline, sync not configured) so the
// classroom keeps working in local-only mode on that tablet.
async function call(path, options) {
  try {
    const res = await fetch(path, options);
    if (!res.ok) return null;
    const data = await res.json();
    return data?.class || null;
  } catch { return null; }
}

export function fetchRemoteClass(code) {
  if (!code) return Promise.resolve(null);
  return call(`/api/classroom?code=${encodeURIComponent(code)}`);
}

export function createRemoteClass(payload) {
  return call('/api/classroom', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'create', ...payload, teacher: payload?.teacher || payload?.owner || '' }),
  });
}

export async function fetchMyClasses(email) {
  if (!email) return [];
  try {
    const res = await fetch(`/api/classroom?owner=${encodeURIComponent(email)}`);
    if (!res.ok) return [];
    const data = await res.json();
    return Array.isArray(data?.classes) ? data.classes : [];
  } catch { return []; }
}

export function saveRemoteClass(cls, teacher = '') {
  if (!cls?.code) return Promise.resolve(null);
  return call('/api/classroom', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'save', class: cls, teacher: teacher || cls.owner || '' }),
  });
}

export function postRemoteProgress(code, student, verseRef) {
  if (!code || !student || !verseRef) return Promise.resolve(null);
  return call('/api/classroom', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'progress', code, student, verseRef }),
  });
}

export function claimRemoteStudent(code, student, deviceId) {
  if (!code || !student) return Promise.resolve(null);
  return call('/api/classroom', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'claim', code, student, deviceId }),
  });
}

export function releaseRemoteStudent(code, student, deviceId) {
  if (!code || !student) return Promise.resolve(null);
  return call('/api/classroom', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'release', code, student, deviceId }),
  });
}

export function endRemoteSession(code, teacher) {
  if (!code) return Promise.resolve(null);
  return call('/api/classroom', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'endSession', code, teacher }),
  });
}

// 刪除班級 (teacher only) → 'ok' | 'forbidden' | 'not-found' | 'failed'.
// 'not-found' means it is already gone on the server, so the tablet may
// drop it too; on 'forbidden' / 'failed' the class stays.
export async function deleteRemoteClass(code, teacher) {
  if (!code) return 'failed';
  try {
    const res = await fetch('/api/classroom', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'delete', code, teacher }),
    });
    if (res.ok) return 'ok';
    if (res.status === 403) return 'forbidden';
    if (res.status === 404) return 'not-found';
    return 'failed';
  } catch { return 'failed'; }
}

// Student tablet check-in: tells the teacher's 上課中 light this tablet is
// here (and which name it picked); answers with the class like a fetch.
export function heartbeatRemote(code, deviceId, student, since) {
  if (!code) return Promise.resolve(null);
  return call('/api/classroom', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'heartbeat', code, deviceId, student: student || '', since: since || 0 }),
  });
}

export async function fetchPresence(code) {
  if (!code) return null;
  try {
    const res = await fetch(`/api/classroom?code=${encodeURIComponent(code)}&presence=1`);
    if (!res.ok) return null;
    const data = await res.json();
    return Array.isArray(data?.presence) ? data.presence : null;
  } catch { return null; }
}
