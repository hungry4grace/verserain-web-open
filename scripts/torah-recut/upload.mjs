#!/usr/bin/env node
// Phase 2: upload the re-cut ESV Torah section clips (made and verified by
// cut_verify.py) as the author recording of each section, replacing the
// wrongly cut one. Same flow as scripts/upload-psalm-voices.mjs:
// /sets/verse-voice/chunk × N, then /sets/verse-voice/set with the pause
// analysis (src/lib/voiceAnalysis.js), credited to "Melody Hwang".
//
// usage: node scripts/torah-recut/upload.mjs <workdir> [--plan recut-plan.json] [--only name,name] [--publish]
//   default is a DRY RUN: it only checks and prints what it would do.
//
// Safety, per section:
//   - only clips that <workdir>/verify.json marks verified are sent;
//   - the bucket's current recording for the reference must still be the old
//     voiceId in the plan (oldVoiceId null = there must be none); if it is a
//     voiceId this script already uploaded (uploads.json), the section is done;
//     anything else → skipped and reported, never overwritten;
//   - after the upload, GET /sets/voice-latest must return the new voiceId with
//     a duration within 0.5 s of the clip.
// Nothing is deleted. Results go to <workdir>/uploads.json.
// The owner email is the default of scripts/upload-psalm-voices.mjs (--email to override).

import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { analyzePcm } from '../../src/lib/voiceAnalysis.js';

const HERE = path.dirname(new URL(import.meta.url).pathname);
const HOST = 'https://verserain-party.verserain.workers.dev/parties/main/global-auth-db';
const UA = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Safari/537.36';
const CHUNK = 100000;
const MAX_CHUNKS = 120;
const NARRATOR = 'Melody Hwang';

const argv = process.argv.slice(2);
const opt = (k) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : null; };
const work = argv[0];
const PUBLISH = argv.includes('--publish');
const planFile = opt('--plan') || 'recut-plan.json';
const only = opt('--only') ? new Set(opt('--only').split(',')) : null;
const psalmSrc = fs.readFileSync(path.join(HERE, '..', 'upload-psalm-voices.mjs'), 'utf8');
const EMAIL = opt('--email') || (/email: '([^']+)'/.exec(psalmSrc) || [])[1];
if (!work || !fs.existsSync(work) || !EMAIL) { console.error('usage: node upload.mjs <workdir> [--plan f] [--only a,b] [--publish]'); process.exit(1); }

const plan = JSON.parse(fs.readFileSync(path.join(HERE, planFile), 'utf8'));
const verify = JSON.parse(fs.readFileSync(path.join(work, 'verify.json'), 'utf8'));
const upPath = path.join(work, 'uploads.json');
const uploads = fs.existsSync(upPath) ? JSON.parse(fs.readFileSync(upPath, 'utf8')) : {};

async function req(p, init = {}) {
  for (let i = 0; ; i++) {
    try {
      const r = await fetch(HOST + p, { ...init, headers: { 'User-Agent': UA, ...(init.headers || {}) } });
      const data = await r.json().catch(() => ({}));
      if (r.ok) return data;
      if (r.status < 500 || i >= 3) throw Object.assign(new Error(data?.error || `HTTP ${r.status} ${p}`), { fatal: true });
    } catch (e) { if (e.fatal || i >= 3) throw e; }
    await new Promise((r) => setTimeout(r, 1500 * (i + 1)));
  }
}
const post = (p, body) => req(p, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
const latest = async (bucket) => (await req(`/sets/voice-latest?setId=${encodeURIComponent(bucket)}`)).latest || {};

function probeDur(f) {
  const r = spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f], { encoding: 'utf8' });
  return Number(r.stdout.trim());
}
function analyze(f) {
  const r = spawnSync('ffmpeg', ['-loglevel', 'error', '-i', f, '-ac', '1', '-ar', '16000', '-f', 'f32le', '-'], { maxBuffer: 1 << 30 });
  if (r.status !== 0 || !r.stdout?.length) throw new Error('ffmpeg could not decode for analysis');
  const b = r.stdout;
  return analyzePcm(new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length - (b.length % 4))), 16000);
}

let ok = 0, skipped = 0, failed = 0;
for (const p of plan) {
  if (only && !only.has(p.name)) continue;
  const tag = `${p.name} ${p.bucket} ${p.reference}`;
  try {
    const v = verify[p.name];
    if (!v?.verified) { console.log(`SKIP ${tag}: clip not verified (${v ? v.how : 'not built'})`); skipped++; continue; }
    const file = path.join(work, 'new', `${p.name}.mp3`);
    const dur = Math.round(probeDur(file) * 10) / 10;
    const cur = (await latest(p.bucket))[p.reference];
    const done = uploads[p.name]?.newVoiceId;
    if (cur && done && cur.voiceId === done) { console.log(`DONE ${tag}: already ${done}`); ok++; continue; }
    if ((cur?.voiceId || null) !== (p.oldVoiceId || null)) {
      console.log(`SKIP ${tag}: current recording is ${cur?.voiceId || 'none'}, expected ${p.oldVoiceId || 'none'}`); skipped++; continue;
    }
    if (p.oldVoiceId === null) {
      const set = (await req(`/custom-sets/get?ids=${encodeURIComponent(p.bucket.replace(/@.*/, ''))}`)).sets?.[0];
      if (!set?.verses?.some((x) => x.reference === p.reference)) { console.log(`SKIP ${tag}: the set has no entry with this reference`); skipped++; continue; }
    }
    const buf = fs.readFileSync(file);
    const base64 = buf.toString('base64');
    const total = Math.ceil(base64.length / CHUNK);
    if (total > MAX_CHUNKS) throw new Error(`too big: ${total} chunks`);
    const voiceAnalysis = analyze(file);
    if (!PUBLISH) { console.log(`DRY  ${tag}: would replace ${p.oldVoiceId || '(none)'} with ${dur}s clip (${total} chunks, ${voiceAnalysis.pauses.length} pauses)`); ok++; continue; }
    const voiceId = 'v_' + Math.random().toString(36).slice(2, 12).padEnd(10, '0');
    for (let i = 0; i < total; i++) {
      await post('/sets/verse-voice/chunk', { email: EMAIL, setId: p.bucket, voiceId, index: i, total, data: base64.slice(i * CHUNK, (i + 1) * CHUNK) });
    }
    const res = await post('/sets/verse-voice/set', { email: EMAIL, setId: p.bucket, reference: p.reference, voiceId, voiceMime: 'audio/mpeg', voiceDur: dur, recordedBy: NARRATOR, voiceAnalysis });
    const after = (await latest(p.bucket))[p.reference];
    const good = after?.voiceId === voiceId && Math.abs(Number(after.voiceDur) - dur) < 0.5;
    uploads[p.name] = { bucket: p.bucket, reference: p.reference, oldVoiceId: p.oldVoiceId, newVoiceId: voiceId, dur, stored: res.verseVoice?.voiceDur, latestVoiceId: after?.voiceId, latestDur: after?.voiceDur, checked: good, at: new Date().toISOString() };
    fs.writeFileSync(upPath, JSON.stringify(uploads, null, 1));
    if (!good) { console.log(`FAIL ${tag}: voice-latest says ${after?.voiceId} ${after?.voiceDur}s after uploading ${voiceId}`); failed++; continue; }
    console.log(`OK   ${tag}: ${p.oldVoiceId || '(none)'} → ${voiceId} (${dur}s)`);
    ok++;
  } catch (e) {
    console.log(`FAIL ${tag}: ${e.message}`); failed++;
    if (PUBLISH) break; // a rejected write: stop, don't work around it
  }
}
console.log(`\n${ok} ${PUBLISH ? 'uploaded/done' : 'ready (dry run)'}, ${skipped} skipped, ${failed} failed.`);
if (failed) process.exit(2);
