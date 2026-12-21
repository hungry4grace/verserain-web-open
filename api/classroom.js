// Classroom sync endpoint (YoungVerseRain pilot).
//   GET  /api/classroom?code=XXXXXX        → { class } (any iPad joins)
//   POST /api/classroom { action:'create', name, level, students, assignments } → { class }
//   POST /api/classroom { action:'save', class }   → teacher roster/assignment edits
//   POST /api/classroom { action:'progress', code, student, verseRef } → completion
//   POST /api/classroom { action:'endSession', code, teacher } → 下課: student tablets sign out
//   POST /api/classroom { action:'delete', code, teacher } → 刪除班級 (soft; tablets sign out)
//   POST /api/classroom { action:'heartbeat', code, deviceId, name, since } → student tablet check-in
//   GET  /api/classroom?code=XXXXXX&presence=1 → { presence: [{ name, at }] } (上課中 light)
// Without Redis configured it answers 503 so clients stay in local-only mode.
import { Redis } from '@upstash/redis';
import { createClassRecord, getClassRecord, saveClassRecord, recordClassProgress, listClassesByOwner, claimStudent, releaseStudent, endClassSession, deleteClassRecord, heartbeatPresence, listPresence } from './_lib/classroom.js';

function cleanEnv(value) {
  // Values pasted (or piped) from a quoted .env line keep their quotes, and
  // the quoted URL is invalid — strip one pair of surrounding quotes.
  return String(value || '').trim().replace(/^['"]|['"]$/g, '');
}

function redisClient() {
  const url = cleanEnv(process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL);
  const token = cleanEnv(process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN);
  if (!url || !token) return null;
  return new Redis({ url, token });
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.status(200).end();

  let redis = null;
  try { redis = redisClient(); } catch { redis = null; }
  if (!redis) return res.status(503).json({ error: 'sync-unavailable' });

  try {
    if (req.method === 'GET') {
      // A teacher's own classes (multi-teacher: each church sees only theirs).
      if (req.query?.owner) {
        const classes = await listClassesByOwner(redis, req.query.owner);
        return res.status(200).json({ classes });
      }
      if (req.query?.presence && req.query?.code) {
        return res.status(200).json({ presence: await listPresence(redis, req.query.code) });
      }
      const record = await getClassRecord(redis, req.query?.code);
      if (!record || record.deletedAt) return res.status(404).json({ error: 'class-not-found' });
      return res.status(200).json({ class: record });
    }
    if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
    if (body.action === 'create') {
      const record = await createClassRecord(redis, { ...body, owner: String(body.teacher || '').trim().toLowerCase() });
      if (!record) return res.status(400).json({ error: 'invalid-class' });
      return res.status(200).json({ class: record });
    }
    if (body.action === 'save') {
      const record = await saveClassRecord(redis, body.class, { teacher: body.teacher });
      if (record === 'forbidden') return res.status(403).json({ error: 'not-your-class' });
      if (!record) return res.status(404).json({ error: 'class-not-found' });
      return res.status(200).json({ class: record });
    }
    if (body.action === 'progress') {
      const record = await recordClassProgress(redis, body.code, body.student, body.verseRef);
      if (!record) return res.status(404).json({ error: 'class-not-found' });
      return res.status(200).json({ class: record });
    }
    if (body.action === 'claim') {
      const record = await claimStudent(redis, body.code, body.student, body.deviceId);
      if (!record) return res.status(404).json({ error: 'class-not-found' });
      if (record.claimDenied) return res.status(409).json({ error: 'name-taken', class: record });
      return res.status(200).json({ class: record });
    }
    if (body.action === 'release') {
      const record = await releaseStudent(redis, body.code, body.student, body.deviceId);
      if (!record) return res.status(404).json({ error: 'class-not-found' });
      return res.status(200).json({ class: record });
    }
    if (body.action === 'heartbeat') {
      const record = await heartbeatPresence(redis, body.code, body.deviceId, body.student, body.since);
      if (!record) return res.status(404).json({ error: 'class-not-found' });
      return res.status(200).json({ class: record });
    }
    if (body.action === 'endSession') {
      const record = await endClassSession(redis, body.code, body.teacher);
      if (record === 'forbidden') return res.status(403).json({ error: 'not-your-class' });
      if (!record) return res.status(404).json({ error: 'class-not-found' });
      return res.status(200).json({ class: record });
    }
    if (body.action === 'delete') {
      const record = await deleteClassRecord(redis, body.code, body.teacher);
      if (record === 'forbidden') return res.status(403).json({ error: 'not-your-class' });
      if (!record) return res.status(404).json({ error: 'class-not-found' });
      return res.status(200).json({ deleted: true });
    }
    return res.status(400).json({ error: 'unknown-action' });
  } catch {
    return res.status(500).json({ error: 'classroom-failed' });
  }
}
