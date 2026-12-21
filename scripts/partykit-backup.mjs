#!/usr/bin/env node
// Emergency backup of everything the LIVE PartyKit server will still hand out
// without a new deploy. PartyKit's hosted platform stopped accepting deploys
// on 16 Oct 2026 and deletes the project and its room data on 23 Oct 2026, so
// an export endpoint can no longer be added — this script only uses the
// routes that are already running.
//
//   node scripts/partykit-backup.mjs            (run from verserain-web/)
//
// Needs PARTYKIT_ADMIN_TOKEN (or ADMIN_TOKEN) in .env.local — the same token
// the set-publishing scripts use. Writes backup/partykit-<timestamp>/.
//
// What it CAN save:
//   users.json            every account (email, name, codes, inviter, dates) — no passwords
//   custom-sets.json      every published verse set
//   push.json, apns.json  web-push / iOS notification subscriptions
//   all-gardens.json      the map's per-player summary
//   gardens.json          { playerName: garden } — memorisation progress
//   voices/<setId>.json   author + public contributor recordings' metadata
//   audio/<voiceId>.json  the audio of each of those recordings (base64)
//   assets/<n>.json       published sets' pictures / music and the map
//                         places' photos (base64)
// What it CANNOT save (needs each user's own login, or PartyKit's help):
//   password hashes and sessions, private sets, favourites, private
//   recordings, voice comments, inbox.
import fs from 'node:fs';
import path from 'node:path';

const HERE = path.dirname(new URL(import.meta.url).pathname);
const ROOT = path.join(HERE, '..');
const BASE = (process.env.PARTY_BASE || 'https://verserain-party.hungry4grace.partykit.dev/parties/main/global-auth-db').replace(/\/+$/, '');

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
if (!TOKEN) {
  console.error('No PARTYKIT_ADMIN_TOKEN / ADMIN_TOKEN in the environment or .env.local — admin exports will be skipped.');
}

const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
const OUT = path.join(ROOT, 'backup', `partykit-${stamp}`);
fs.mkdirSync(path.join(OUT, 'voices'), { recursive: true });
fs.mkdirSync(path.join(OUT, 'audio'), { recursive: true });
fs.mkdirSync(path.join(OUT, 'assets'), { recursive: true });
const save = (name, data) => fs.writeFileSync(path.join(OUT, name), JSON.stringify(data, null, 1));

async function get(p, { admin = false, tries = 3 } = {}) {
  for (let i = 0; i < tries; i += 1) {
    try {
      const res = await fetch(`${BASE}${p}`, { headers: admin && TOKEN ? { 'x-admin-token': TOKEN } : {} });
      if (res.status === 404) return null;
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.json();
    } catch (e) {
      if (i === tries - 1) { console.warn(`  ! ${p}: ${e.message}`); return null; }
      await new Promise(r => setTimeout(r, 800 * (i + 1)));
    }
  }
  return null;
}

// Run fn over items, `n` at a time.
async function pool(items, n, fn) {
  let i = 0;
  const workers = Array.from({ length: n }, async () => {
    while (i < items.length) { const item = items[i++]; await fn(item); }
  });
  await Promise.all(workers);
}

// Every set id a recording could live under: published sets, the built-in
// sets in src/verses*.js, and the language-tagged buckets (v5.0.40+).
function builtInSetIds() {
  const ids = new Set();
  for (const f of fs.readdirSync(path.join(ROOT, 'src')).filter(f => /^verses.*\.js$/.test(f))) {
    const s = fs.readFileSync(path.join(ROOT, 'src', f), 'utf8');
    for (const m of s.matchAll(/\bid:\s*["']([A-Za-z0-9_@-]+)["']\s*,(?![^\n]*reference)/g)) ids.add(m[1]);
  }
  return ids;
}
const LANGS = ['en', 'ja', 'ko', 'tw', 'he', 'fa', 'ar', 'es', 'tr', 'de', 'my', 'vi', 'id', 'ms', 'pt', 'fr', 'ru', 'hi', 'km', 'zh'];

const summary = {};
console.log(`Backing up ${BASE} → ${OUT}`);

console.log('• users');
const users = await get('/export-users', { admin: true });
save('users.json', users || []);
summary.users = Array.isArray(users) ? users.length : 0;

console.log('• published sets');
// Admin token: the backup keeps each set's owner email (public reads omit it).
const sets = await get('/custom-sets', { admin: true });
save('custom-sets.json', sets || []);
summary.publishedSets = Array.isArray(sets) ? sets.length : 0;

console.log('• push subscriptions / iOS tokens / garden summary');
save('push.json', (await get('/push-subscriptions', { admin: true })) || null);
save('apns.json', (await get('/apns-tokens', { admin: true })) || null);
const allGardens = (await get('/all-gardens')) || null;
save('all-gardens.json', allGardens);

console.log('• gardens');
const names = new Set([...Object.keys(allGardens?.fruitsMap || {}), ...Object.keys(allGardens?.statsMap || {}), ...(Array.isArray(users) ? users.map(u => u && u.name).filter(Boolean) : [])]);
const gardens = {};
await pool([...names], 6, async (name) => {
  const r = await get(`/garden?player=${encodeURIComponent(name)}`, { tries: 2 });
  if (r && r.gardenData) gardens[name] = r.gardenData;
});
save('gardens.json', gardens);
summary.gardens = Object.keys(gardens).length;

const setIds = new Set([...(Array.isArray(sets) ? sets.map(s => s && s.id).filter(Boolean) : []), ...builtInSetIds(), '__personal_verses__']);
for (const id of [...setIds]) {
  if (id === '__personal_verses__' || id === 'rain-verses' || id.startsWith('parasha-')) for (const l of LANGS) setIds.add(`${id}@${l}`);
}
console.log(`• recordings across ${setIds.size} possible set buckets`);
const voiceIds = new Map(); // voiceId → setId (bucket its audio lives in)
let setsWithVoices = 0;
await pool([...setIds], 6, async (setId) => {
  const q = `setId=${encodeURIComponent(setId)}`;
  const owner = await get(`/sets/verse-voices?${q}`);
  const contrib = await get(`/sets/voice-contributors?${q}`);
  const contributors = (contrib && contrib.contributors) || [];
  const people = {};
  for (const c of contributors) {
    const r = await get(`/sets/user-verse-voices?${q}&owner=${encodeURIComponent(c.ownerId)}`);
    people[c.ownerId] = { recordedBy: c.recordedBy || '', voices: (r && r.voices) || {} };
  }
  const ownerVoices = (owner && owner.voices) || {};
  if (!Object.keys(ownerVoices).length && !contributors.length) return;
  setsWithVoices += 1;
  for (const m of Object.values(ownerVoices)) if (m && m.voiceId) voiceIds.set(m.voiceId, setId);
  for (const p of Object.values(people)) for (const m of Object.values(p.voices)) if (m && m.voiceId) voiceIds.set(m.voiceId, setId);
  fs.writeFileSync(path.join(OUT, 'voices', `${encodeURIComponent(setId)}.json`), JSON.stringify({ setId, owner: ownerVoices, contributors: people }, null, 1));
});
summary.setsWithRecordings = setsWithVoices;

console.log(`• audio for ${voiceIds.size} recordings`);
let audioOk = 0;
await pool([...voiceIds.entries()], 4, async ([voiceId, setId]) => {
  const file = path.join(OUT, 'audio', `${voiceId}.json`);
  if (fs.existsSync(file)) { audioOk += 1; return; }
  const r = await get(`/sets/voice?setId=${encodeURIComponent(setId)}&voiceId=${encodeURIComponent(voiceId)}`);
  if (r && r.data) { fs.writeFileSync(file, JSON.stringify({ setId, voiceId, data: r.data })); audioOk += 1; }
});
summary.recordings = voiceIds.size;
summary.audioSaved = audioOk;

// Pictures / music uploaded for published sets ('custom:<assetId>') and the
// photos of the map's places (their records live on Vercel, the photo bytes
// here under setId 'place:<id>').
const assets = [];
for (const s of Array.isArray(sets) ? sets : []) {
  for (const [field, kind] of [['background', 'image'], ['bgMusic', 'music']]) {
    const v = String((s && s[field]) || '');
    if (v.startsWith('custom:')) assets.push({ setId: s.id, assetId: v.slice('custom:'.length), kind });
  }
}
try {
  const res = await fetch('https://www.verserain.com/api/places');
  const places = res.ok ? ((await res.json()).places || []) : [];
  for (const p of places) if (p && p.id && p.photoAssetId) assets.push({ setId: `place:${p.id}`, assetId: p.photoAssetId, kind: 'image' });
} catch (e) { console.warn(`  ! places: ${e.message}`); }
console.log(`• pictures / music / place photos (${assets.length})`);
let assetOk = 0, assetSeq = 0;
await pool(assets, 4, async (a) => {
  const r = await get(`/sets/asset?setId=${encodeURIComponent(a.setId)}&assetId=${encodeURIComponent(a.assetId)}`);
  if (r && r.data) { fs.writeFileSync(path.join(OUT, 'assets', `${String(++assetSeq).padStart(5, '0')}.json`), JSON.stringify({ ...a, data: r.data })); assetOk += 1; }
});
summary.assets = assets.length;
summary.assetsSaved = assetOk;

save('SUMMARY.json', { base: BASE, at: new Date().toISOString(), ...summary });
console.log('\nDone:', summary);
console.log(`Saved in ${OUT}`);
