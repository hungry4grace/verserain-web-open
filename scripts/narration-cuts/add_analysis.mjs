// Measure each verse clip's voice start/end and pauses with the app's own
// analyzePcm, and store them in the times file, so the read-along hand follows
// the real pauses instead of an estimate.
// usage (in the cut work dir): node <repo>/scripts/narration-cuts/add_analysis.mjs <repo>/public/narration/psalms-esv.json
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { ANALYSIS_VERSION, analyzePcm } from '../../src/lib/voiceAnalysis.js';

const file = process.argv[2];
const times = JSON.parse(fs.readFileSync(file, 'utf8'));
const RATE = 44100;
for (const [n, entry] of Object.entries(times.chapters)) {
  const mp3 = `${process.env.FILE || "ps"}${String(n).padStart(3, "0")}.mp3`;
  const raw = execFileSync('ffmpeg', ['-loglevel', 'error', '-i', mp3, '-f', 'f32le', '-ac', '1', '-ar', String(RATE), '-'], { maxBuffer: 1 << 30 });
  const pcm = new Float32Array(raw.buffer, raw.byteOffset, raw.byteLength / 4);
  entry.an = entry.cuts.slice(0, -1).map((start, k) => {
    const a = analyzePcm(pcm.subarray(Math.round(start * RATE), Math.round(entry.cuts[k + 1] * RATE)), RATE);
    return [...a.speech, ...a.pauses.flat()];
  });
}
times.analysis = ANALYSIS_VERSION;
fs.writeFileSync(file, JSON.stringify(times));
console.log(Object.keys(times.chapters).length, 'chapters measured;', (fs.statSync(file).size / 1024).toFixed(0), 'KB');
