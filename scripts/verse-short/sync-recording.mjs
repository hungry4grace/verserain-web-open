#!/usr/bin/env node
// sync-recording.mjs — a screen recording of VerseRain's listen player + a
// reading of the same passage → a vertical YouTube Short in which every
// phrase appears as the reader starts it and every page stays until its last
// phrase has been read. See .claude/skills/VerseSetShort/SKILL.md.
//
//   node scripts/verse-short/sync-recording.mjs --video player.mov --audio reading.wav --out short.mp4 [--dry]
//   tuning: --noise-db -38   --lead 0.1 (s a phrase shows before it is heard)   --tail 1.5 (s after the last word)
//           --intro auto|none  --intro-sec 2.2   --from / --to <s> (part of the recording to use)
//           --area 0.2,0.15 (top,bottom share of the screen to ignore when finding phrases)
//           --crop 0,0 (px cut off the recording's top,bottom, e.g. a phone status bar)
//           --text verses.json (check the phrase count against the text; then use syllables)
//           --size native (keep the recording's shape instead of 1080×1920)
//           --max-slow 3 --max-fast 3 --preset medium --work <dir>
import { mkdirSync, readFileSync, writeFileSync, existsSync, rmSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { alignChapter, pausesWithin, speechRegion, syllables } from './align.mjs';
import { inkCounts, findEvents } from './detect.mjs';
import { planWarp, setptsExpr } from './warp.mjs';
import { duration, meanVolume, run, silences as detectSilences } from './ffmpeg.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const W = 1080;
const H = 1920;
const FPS = 30;

function parseArgs(argv) {
  const a = {};
  for (let i = 0; i < argv.length; i += 1) {
    const k = argv[i];
    if (!k.startsWith('--')) continue;
    const key = k.slice(2);
    const next = argv[i + 1];
    if (next === undefined || next.startsWith('--')) a[key] = true;
    else { a[key] = next; i += 1; }
  }
  return a;
}
const args = parseArgs(process.argv.slice(2));
const die = (msg) => { console.error(`✗ ${msg}`); process.exit(1); };
const num = (k, d) => (args[k] === undefined ? d : Number(args[k]));
const pair = (k, d) => (args[k] ? String(args[k]).split(',').map(Number) : d);
const f2 = (x) => x.toFixed(2);

const video = args.video ? path.resolve(String(args.video)) : die('give --video <screen recording>');
const audio = args.audio ? path.resolve(String(args.audio)) : die('give --audio <reading>');
for (const f of [video, audio]) if (!existsSync(f)) die(`no such file: ${f}`);
const work = path.resolve(String(args.work || path.join(process.cwd(), 'verse-short-work')));
mkdirSync(work, { recursive: true });

// ── 1. The recording: when does each phrase appear? ──────────────────────
const [areaTop, areaBottom] = pair('area', [0.2, 0.15]);
const ink = await inkCounts(video, { fps: FPS, top: areaTop, bottom: areaBottom });
const { info } = ink;
const recFrom = num('from', 0);
const recTo = Math.min(num('to', Infinity), info.duration);
const ev = findEvents(ink, FPS, { from: recFrom, to: recTo });
const reveals = ev.reveals;
if (reveals.length < 2) die(`found ${reveals.length} phrase(s) in the recording — is the player using yellow text (黃色字)? Try --area 0.1,0.1`);
const pageCount = reveals.filter(r => r.newPage).length;
console.log(`✓ recording ${info.width}×${info.height}, ${f2(info.duration)} s: ${reveals.length} phrases on ${pageCount} pages${ev.end !== null ? `, player stops at ${f2(ev.end)} s` : ''}`);

// How long each phrase should take to say: the time the app gave it (its
// own pace follows the phrase's length); for the last one, scale its size on
// screen by the others' time per pixel. With --text, syllables instead.
const durs = reveals.slice(0, -1).map((r, i) => reveals[i + 1].t - r.t);
const perInk = durs.map((d, i) => (reveals[i].step > 0 ? d / reveals[i].step : NaN)).filter(Number.isFinite).sort((a, b) => a - b);
const medDur = [...durs].sort((a, b) => a - b)[Math.floor(durs.length / 2)] || 1;
const last = reveals[reveals.length - 1];
const lastW = perInk.length && last.step > 0 ? perInk[Math.floor(perInk.length / 2)] * last.step : medDur;
let weights = [...durs, lastW].map(d => Math.max(0.2, d));
let texts = null;
if (args.text) {
  const { splitVersePhrases } = await import(path.join(here, '../../src/lib/phraseSplitter.js'));
  const j = JSON.parse(readFileSync(String(args.text), 'utf8'));
  const list = (j.verses || []).flatMap(v => splitVersePhrases(v.text, { semantic: false }));
  if (list.length === reveals.length) { texts = list; weights = list.map(t => syllables(t)); console.log('✓ phrase count matches the text — using syllables'); } else console.warn(`⚠ the text has ${list.length} phrases but the recording shows ${reveals.length} — using the recording's timing`);
}

// ── 2. The reading: when does the reader start and finish each phrase? ────
const audioDur = duration(audio);
const vol = meanVolume(audio);
const noiseDb = args['noise-db'] !== undefined ? Number(args['noise-db']) : Math.max(-55, Math.min(-28, Math.round(vol.mean - 16)));
const coarse = detectSilences(audio, { noiseDb, minDur: 0.2 });
const fine = detectSilences(audio, { noiseDb, minDur: 0.12 });
const pages = [];
reveals.forEach((r, i) => { if (r.newPage) pages.push([]); pages[pages.length - 1].push(i); });
// A spoken "Song of Solomon, chapter 1" before the first phrase: sized as
// --intro-sec seconds of speech in the weights' unit.
let introWeight = 0;
if (args.intro !== 'none') {
  const sp = speechRegion(coarse, audioDur);
  const voiced = (sp.end - sp.start) - pausesWithin(fine, sp.start, sp.end).reduce((a, p) => a + p.len, 0);
  const introSec = num('intro-sec', 2.2);
  if (voiced > introSec * 2) introWeight = weights.reduce((a, b) => a + b, 0) * introSec / (voiced - introSec);
}
// Every phrase boundary at once: the reader's pauses are matched to all of
// them together, so one phrase read faster or slower does not shift the rest.
const chapter = alignChapter({ silences: fine, duration: audioDur, verses: weights.map(() => ''), weights, introWeight, minPause: 0.12 });
const phrases = chapter.units;

// ── 3. Retime ─────────────────────────────────────────────────────────────
const lead = num('lead', 0.1);
const tail = num('tail', 1.5);
const audioFrom = Math.max(0, (chapter.intro ? chapter.intro.start : chapter.region.start) - 0.4);
const outEnd = Math.min(audioDur - audioFrom + tail, phrases[phrases.length - 1].end - audioFrom + tail);
const firstAt = Math.max(0, phrases[0].start - audioFrom - lead);
const recStart = Math.max(recFrom, reveals[0].t - firstAt);
const lastOut = outEnd - Math.max(0, phrases[phrases.length - 1].start - audioFrom - lead);
const recEnd = Math.min(ev.end ?? recTo, recTo, last.t + lastOut);
const plan = planWarp({ reveals, phrases, recStart, recEnd, audioFrom, outEnd, lead, maxSlow: num('max-slow', 3), maxFast: num('max-fast', 3) });

const timeline = {
  video, audio, out: { width: W, height: H, fps: FPS, duration: +f2(plan.outEnd) },
  audioFrom: +f2(audioFrom), noiseDb, intro: chapter.intro && { start: +f2(chapter.intro.start), end: +f2(chapter.intro.end) },
  phrases: reveals.map((r, i) => ({
    page: pages.findIndex(pg => pg.includes(i)) + 1,
    text: texts ? texts[i] : undefined,
    recording: +f2(r.t),
    heard: [+f2(phrases[i].start - audioFrom), +f2(phrases[i].end - audioFrom)],
    shown: +f2(plan.revealAt[i]),
    speed: +plan.segments[i + 1].speed.toFixed(2),
    note: plan.segments[i + 1].kind === 'warp' ? undefined : plan.segments[i + 1].kind,
    endsOnPause: phrases[i].onPause,
  })),
  pages: plan.pages.map((p, i) => ({ page: i + 1, phrases: `${p.first + 1}–${p.last + 1}`, showFrom: +f2(p.showFrom), lastPhraseEnds: +f2(p.lastPhraseEnds), changeAt: +f2(p.changeAt) })),
  segments: plan.segments.map(s => ({ rec: [+s.recFrom.toFixed(3), +s.recTo.toFixed(3)], out: [+s.outFrom.toFixed(3), +s.outTo.toFixed(3)], speed: +s.speed.toFixed(3), kind: s.kind })),
};
writeFileSync(path.join(work, 'timeline.json'), JSON.stringify(timeline, null, 2));

console.log(`✓ reading: ${chapter.intro ? `intro ${f2(chapter.intro.start)}–${f2(chapter.intro.end)} s, ` : ''}phrases ${f2(phrases[0].start)}–${f2(phrases[phrases.length - 1].end)} s (silence < ${noiseDb} dB)`);
console.log('  page  phrase  recording   heard (video clock)   speed');
timeline.phrases.forEach((p, i) => {
  const flag = [p.note === 'hold' ? '⚠ held (recording too short here)' : '', p.note === 'cut' ? '⚠ cut (recording too long here)' : '', p.endsOnPause ? '' : '· no pause at the end, estimated'].filter(Boolean).join(' ');
  console.log(`  ${String(p.page).padStart(4)}  ${String(i + 1).padStart(6)}  ${f2(p.recording).padStart(9)}   ${f2(p.heard[0]).padStart(7)} – ${f2(p.heard[1]).padStart(7)}   ${p.speed.toFixed(2).padStart(5)}× ${flag}`);
});
const bad = plan.pages.filter(p => p.changeAt < p.lastPhraseEnds);
if (bad.length) console.warn(`⚠ ${bad.length} page(s) flip before their last phrase ends — check the alignment`);
const slowFast = timeline.phrases.filter(p => p.speed < 0.5 || p.speed > 2).length;
if (slowFast) console.warn(`⚠ ${slowFast} phrase(s) needed a speed beyond ½×–2× — recording with the reader's own voice in the app keeps speeds near 1×`);
if (plan.outEnd > 180) console.warn(`⚠ ${plan.outEnd.toFixed(0)} s is longer than a YouTube Short (3 min)`);

// Contact sheet: each phrase just after it appears, in order, 10 per row.
const sheetDir = path.join(work, 'events');
rmSync(sheetDir, { recursive: true, force: true });
mkdirSync(sheetDir, { recursive: true });
reveals.forEach((r, i) => run(['-ss', f2(Math.min(info.duration - 0.05, r.t + 0.55)), '-i', video, '-frames:v', '1', '-vf', 'scale=160:-2', path.join(sheetDir, `${String(i + 1).padStart(3, '0')}.png`)]));
run(['-framerate', '1', '-i', path.join(sheetDir, '%03d.png'), '-vf', `tile=10x${Math.ceil(reveals.length / 10)}:padding=4:color=black`, '-frames:v', '1', path.join(work, 'events.jpg')]);
console.log(`✓ ${path.join(work, 'timeline.json')} · ${path.join(work, 'events.jpg')} (each phrase as it appears)`);
if (args.dry) process.exit(0);

// ── 4. Render ─────────────────────────────────────────────────────────────
const [cropTop, cropBottom] = pair('crop', [0, 0]);
const srcW = info.width;
const srcH = info.height - cropTop - cropBottom;
const crop = cropTop || cropBottom ? `crop=iw:ih-${cropTop + cropBottom}:0:${cropTop},` : '';
// Close to 9:16 → scale; --size native → 1080 wide at the recording's own
// shape; otherwise fit it in front of a blurred copy of itself.
const fit = args.size === 'native'
  ? `scale=${W}:-2:flags=lanczos,setsar=1[v]`
  : Math.abs(srcW / srcH - W / H) < 0.03
  ? `scale=${W}:${H}:flags=lanczos,setsar=1[v]`
  : `split[a][b];[a]scale=${W}:${H}:force_original_aspect_ratio=increase,crop=${W}:${H},boxblur=30:2,eq=brightness=-0.12[bg];[b]scale=${W}:${H}:force_original_aspect_ratio=decrease:flags=lanczos[fg];[bg][fg]overlay=(W-w)/2:(H-h)/2,setsar=1[v]`;
const total = f2(plan.outEnd);
const filter = `[0:v]setpts=PTS-STARTPTS,trim=start=${recStart.toFixed(3)}:end=${(recEnd + 0.05).toFixed(3)},setpts='(${setptsExpr(plan.segments)})/TB',fps=${FPS}:start_time=0,tpad=stop_mode=clone:stop_duration=5,${crop}${fit};`
  + `[1:a]loudnorm=I=-16:TP=-1.5:LRA=11,aresample=48000,afade=t=out:st=${f2(Math.max(0, plan.outEnd - 1.2))}:d=1.2,apad[a]`;
const out = path.resolve(String(args.out || path.join(work, 'short.mp4')));
run(['-i', video, '-ss', f2(audioFrom), '-i', audio, '-filter_complex', filter, '-map', '[v]', '-map', '[a]', '-t', total,
  '-c:v', 'libx264', '-preset', String(args.preset || 'medium'), '-crf', '18', '-pix_fmt', 'yuv420p', '-r', String(FPS),
  '-c:a', 'aac', '-b:a', '192k', '-ac', '2', '-movflags', '+faststart', out]);
console.log(`✓ ${out} (${total} s)`);
