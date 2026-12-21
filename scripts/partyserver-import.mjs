#!/usr/bin/env node
// Load a PartyKit backup (scripts/partykit-backup.mjs) into the new server on
// our own Cloudflare account (src/party/worker.js).
//
//   node scripts/partyserver-import.mjs <new-base> [backup-dir] [--dry]
//
//   <new-base>   e.g. https://verserain-party.<you>.workers.dev/parties/main/global-auth-db
//   backup-dir   defaults to the newest backup/partykit-* folder
//   --dry        only count what would be sent
//
// The server side (/admin/import) is OFF unless the MIGRATION_IMPORT secret is
// "on", needs the admin token, only accepts the record types below, never
// overwrites an existing key and never stores a password or session. Run it,
// then delete the secret:  npx wrangler@4 secret delete MIGRATION_IMPORT
//
// What goes in:
//   users.json         → user:<email>            (no password: Google sign-in,
//                                                  or 忘記密碼 sets a new one)
//   custom-sets.json   → verseset:<id>
//   voices/*.json      → set-verse-voice:<set>:<ref>       (author layer)
//                        user-verse-voice:<owner>:<set>:<ref>  (+ voice index)
//   audio/*.json       → set-voice:<set>:<voiceId>:<i>     (≤100 KB chunks)
//   push.json          → push:<endpoint>
//   apns.json          → apns:<token>
// and, through the server's ordinary endpoints (no import switch needed):
//   gardens.json       → POST /save-garden, which MERGES with any progress
//                        already made on the new server (higher stage wins)
//   assets/*.json      → POST /sets/asset/chunk (set pictures / music, map
//                        place photos)
import fs from 'node:fs';
import path from 'node:path';

const HERE = path.dirname(new URL(import.meta.url).pathname);
const ROOT = path.join(HERE, '..');
const args = process.argv.slice(2);
const DRY = args.includes('--dry');
const [BASE_ARG, DIR_ARG] = args.filter(a => !a.startsWith('--'));
if (!BASE_ARG) {
  console.error('Usage: node scripts/partyserver-import.mjs <new-base-url> [backup-dir] [--dry]');
  process.exit(1);
}
const BASE = BASE_ARG.replace(/\/+$/, '');

function adminToken() {
  if (process.env.PARTYKIT_ADMIN_TOKEN || process.env.ADMIN_TOKEN) return process.env.PARTYKIT_ADMIN_TOKEN || process.env.ADMIN_TOKEN;
  try {
    const env = fs.readFileSync(path.join(ROOT, '.env.local'), 'utf8');
    const m = env.match(/^(?:PARTYKIT_ADMIN_TOKEN|ADMIN_TOKEN)=(.+)$/m);
    if (m) return m[1].trim().replace(/^["']|["']$/g, '');
  } catch { /* no .env.local */ }
  return '';
}
const TOKEN = adminToken();
if (!TOKEN && !DRY) { console.error('No PARTYKIT_ADMIN_TOKEN / ADMIN_TOKEN found.'); process.exit(1); }

function newestBackup() {
  const dir = path.join(ROOT, 'backup');
  const all = fs.existsSync(dir) ? fs.readdirSync(dir).filter(d => d.startsWith('partykit-')).sort() : [];
  if (!all.length) { console.error('No backup/partykit-* folder found.'); process.exit(1); }
  return path.join(dir, all[all.length - 1]);
}
const DIR = DIR_ARG ? path.resolve(DIR_ARG) : newestBackup();
const read = (f) => { try { return JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8')); } catch { return null; } };
const refKey = (ref) => encodeURIComponent(String(ref).trim().slice(0, 60));

const entries = [];
const reindex = [];
const counts = { users: 0, sets: 0, authorVoices: 0, contributorVoices: 0, audioChunks: 0, push: 0, apns: 0 };

for (const u of read('users.json') || []) {
  if (!u || !u.email) continue;
  const email = String(u.email).toLowerCase();
  const rec = { email, name: u.name || 'Player', isPremium: !!u.isPremium, verified: u.verified !== false, createdAt: u.createdAt || null };
  for (const k of ['invitedBy', 'invitedByVia', 'invitedAt', 'signupSource', 'personalCode', 'oauthProvider']) if (u[k]) rec[k] = u[k];
  entries.push([`user:${email}`, rec]); counts.users += 1;
}
for (const s of read('custom-sets.json') || []) {
  if (!s || !s.id) continue;
  entries.push([`verseset:${s.id}`, s]); counts.sets += 1;
}
const voicesDir = path.join(DIR, 'voices');
for (const f of fs.existsSync(voicesDir) ? fs.readdirSync(voicesDir) : []) {
  const v = JSON.parse(fs.readFileSync(path.join(voicesDir, f), 'utf8'));
  const setId = v.setId;
  for (const [ref, meta] of Object.entries(v.owner || {})) {
    entries.push([`set-verse-voice:${setId}:${refKey(meta.reference || ref)}`, meta]); counts.authorVoices += 1;
  }
  for (const [ownerId, person] of Object.entries(v.contributors || {})) {
    const voices = Object.entries((person && person.voices) || {});
    for (const [ref, meta] of voices) {
      entries.push([`user-verse-voice:${ownerId}:${setId}:${refKey(meta.reference || ref)}`, meta]); counts.contributorVoices += 1;
    }
    if (voices.length) reindex.push({ setId, ownerId, recordedBy: person.recordedBy || '' });
  }
}
const audioDir = path.join(DIR, 'audio');
const CHUNK = 100000;
for (const f of fs.existsSync(audioDir) ? fs.readdirSync(audioDir) : []) {
  const a = JSON.parse(fs.readFileSync(path.join(audioDir, f), 'utf8'));
  if (!a.setId || !a.voiceId || !a.data) continue;
  for (let i = 0, n = 0; i < a.data.length; i += CHUNK, n += 1) {
    entries.push([`set-voice:${a.setId}:${a.voiceId}:${n}`, a.data.slice(i, i + CHUNK)]); counts.audioChunks += 1;
  }
}
for (const p of ((read('push.json') || {}).subscriptions) || []) {
  const endpoint = p && p.subscription && p.subscription.endpoint;
  if (endpoint) { entries.push([`push:${endpoint}`, p]); counts.push += 1; }
}
for (const t of ((read('apns.json') || {}).tokens) || []) {
  if (t && t.token) { entries.push([`apns:${t.token}`, t]); counts.apns += 1; }
}

const gardens = Object.entries(read('gardens.json') || {});
const assetsDir = path.join(DIR, 'assets');
const assets = fs.existsSync(assetsDir) ? fs.readdirSync(assetsDir).sort().map(f => JSON.parse(fs.readFileSync(path.join(assetsDir, f), 'utf8'))) : [];
counts.gardens = gardens.length;
counts.assets = assets.length;

console.log(`Backup: ${DIR}`);
console.log('Records:', counts, `→ ${entries.length} keys, ${reindex.length} voice-index rebuilds`);
if (DRY) process.exit(0);

async function postJson(p, body) {
  for (let i = 0; i < 3; i += 1) {
    try {
      const res = await fetch(`${BASE}${p}`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-admin-token': TOKEN }, body: JSON.stringify(body) });
      if (res.ok) return true;
      if (res.status < 500) return false;
    } catch { /* retry */ }
    await new Promise(r => setTimeout(r, 1000 * (i + 1)));
  }
  return false;
}

// Batches: ≤200 keys and ≤4 MB per request.
async function send(body) {
  for (let i = 0; i < 4; i += 1) {
    try {
      const res = await fetch(`${BASE}/admin/import`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-admin-token': TOKEN }, body: JSON.stringify(body) });
      const data = await res.json().catch(() => ({}));
      if (res.status === 404) throw new Error('import is off — set the MIGRATION_IMPORT secret to "on" and deploy');
      if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
      return data;
    } catch (e) {
      if (i === 3 || /import is off/.test(e.message)) throw e;
      await new Promise(r => setTimeout(r, 1500 * (i + 1)));
    }
  }
  return null;
}
let batch = [], size = 0, written = 0, skipped = 0, sent = 0;
const flush = async () => {
  if (!batch.length) return;
  const r = await send({ entries: batch });
  written += r.written || 0; skipped += r.skipped || 0; sent += batch.length;
  process.stdout.write(`\r  ${sent}/${entries.length} keys sent (${written} written, ${skipped} already there)`);
  batch = []; size = 0;
};
for (const e of entries) {
  const s = JSON.stringify(e).length;
  if (batch.length >= 200 || size + s > 4_000_000) await flush();
  batch.push(e); size += s;
}
await flush();
for (let i = 0; i < reindex.length; i += 200) await send({ entries: [], reindexVoices: reindex.slice(i, i + 200) });
let gardensOk = 0;
for (const [playerName, gardenData] of gardens) if (await postJson('/save-garden', { playerName, gardenData })) gardensOk += 1;
let assetsOk = 0;
const ASSET_CHUNK = 110000; // the server's per-chunk limit
for (const a of assets) {
  if (!a.setId || !a.assetId || !a.data) continue;
  const total = Math.ceil(a.data.length / ASSET_CHUNK);
  let ok = true;
  for (let i = 0; i < total && ok; i += 1) {
    ok = await postJson('/sets/asset/chunk', { email: 'migration@verserain.com', setId: a.setId, assetId: a.assetId, kind: a.kind || 'image', index: i, total, data: a.data.slice(i * ASSET_CHUNK, (i + 1) * ASSET_CHUNK) });
  }
  if (ok) assetsOk += 1;
}
console.log(`\nDone: ${written} written, ${skipped} skipped, ${reindex.length} voice indexes rebuilt, ${gardensOk}/${gardens.length} gardens merged, ${assetsOk}/${assets.length} pictures/music.`);
console.log('Now turn the import off:  npx wrangler@4 secret delete MIGRATION_IMPORT');
