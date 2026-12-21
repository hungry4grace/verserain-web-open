// Measure each verse clip of every section with the app's own analyzePcm.
// usage (in this dir): node add_analysis_sec.mjs <repo>/public/narration/torah-esv.json
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { ANALYSIS_VERSION, analyzePcm } from '../../../src/lib/voiceAnalysis.js';
const file = process.argv[2];
const times = JSON.parse(fs.readFileSync(file, 'utf8'));
const inv = JSON.parse(fs.readFileSync('inventory.json', 'utf8'));
const idOf = (e) => inv.find(s => s.bucket === e.b && s.reference === e.r).id;
const RATE = 44100;
for (const e of times.sections) {
  const raw = execFileSync('ffmpeg', ['-loglevel', 'error', '-i', `sec/${idOf(e)}.mp3`, '-f', 'f32le', '-ac', '1', '-ar', String(RATE), '-'], { maxBuffer: 1 << 30 });
  const pcm = new Float32Array(raw.buffer, raw.byteOffset, raw.byteLength / 4);
  e.an = e.cuts.slice(0, -1).map((start, k) => {
    const a = analyzePcm(pcm.subarray(Math.round(start * RATE), Math.round(e.cuts[k + 1] * RATE)), RATE);
    return [...a.speech, ...a.pauses.flat()];
  });
}
times.analysis = ANALYSIS_VERSION;
fs.writeFileSync(file, JSON.stringify(times));
console.log(times.sections.length, 'sections measured;', (fs.statSync(file).size / 1024).toFixed(0), 'KB');
