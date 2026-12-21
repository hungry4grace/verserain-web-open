#!/usr/bin/env node
// voice-align-check.mjs — how the listen player will line a recording up with
// its phrases: the same measurement (src/lib/voiceAnalysis.js) and alignment
// (src/lib/voiceAlign.js) the app runs, on a local audio file. For checking
// a reader's recording by ear against the printed times.
//
//   node scripts/voice-align-check.mjs --audio "Bible_19_Psalms_23.wav" --text "The LORD is my shepherd; I shall not want. …" --ref "Psalm 23"
//   node scripts/voice-align-check.mjs --audio reading.m4a --text-file psalm23.txt --ref "Psalm 23" [--bilingual] [--old]
//
// --bilingual  split on punctuation only (as the player does with a second language)
// --old        also print when the previous version showed each phrase
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { analyzePcm } from '../src/lib/voiceAnalysis.js';
import { alignReading, boundaryStrengths, phraseShowTime } from '../src/lib/voiceAlign.js';
import { splitVersePhrases } from '../src/lib/phraseSplitter.js';
import { ffmpegPath } from './verse-short/ffmpeg.mjs';

const args = {};
const argv = process.argv.slice(2);
for (let i = 0; i < argv.length; i += 1) {
  if (!argv[i].startsWith('--')) continue;
  const next = argv[i + 1];
  if (next === undefined || next.startsWith('--')) args[argv[i].slice(2)] = true;
  else { args[argv[i].slice(2)] = next; i += 1; }
}
if (!args.audio || !(args.text || args['text-file'])) {
  console.error('usage: --audio <file> --text "<passage>" | --text-file <file>  [--ref "Psalm 23"] [--bilingual] [--old]');
  process.exit(1);
}
const text = String(args.text || readFileSync(String(args['text-file']), 'utf8')).replace(/\s+/g, ' ').trim();
const r = spawnSync(ffmpegPath(), ['-loglevel', 'error', '-i', String(args.audio), '-ac', '1', '-ar', '16000', '-f', 'f32le', '-'], { maxBuffer: 1024 * 1024 * 1024 });
if (r.status !== 0) { console.error(String(r.stderr)); process.exit(1); }
const b = r.stdout;
const analysis = analyzePcm(new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length - (b.length % 4))), 16000);
const phrases = splitVersePhrases(text, { semantic: !args.bilingual });
const res = alignReading({ analysis, phrases, strengths: boundaryStrengths(text, phrases), introText: String(args.ref || '') });

const f = (x) => x.toFixed(2).padStart(7);
console.log(`recording ${analysis.dur} s · voice ${analysis.speech[0]}–${analysis.speech[1]} s · ${analysis.pauses.length} pauses`);
console.log(res.intro ? `read before the text (reference / heading): ${res.intro.start.toFixed(2)}–${res.intro.end.toFixed(2)} s` : 'no reference read before the text');
// The previous player: phrase i at (characters before it ÷ all characters) × duration + 0.2 s.
const totalChars = phrases.reduce((a, p) => a + p.length, 0) || 1;
let acc = 0;
const old = phrases.map((p) => { const t = analysis.dur * acc / totalChars + 0.2; acc += p.length; return t; });
console.log(`\n  #     heard           shown${args.old ? '     before' : ''}   phrase`);
res.units.forEach((u, i) => {
  const shown = phraseShowTime(res.units, i);
  console.log(`${String(i + 1).padStart(3)}  ${f(u.start)} –${f(u.end)} ${f(shown)}${args.old ? ` ${f(old[i])}` : ''}   ${phrases[i]}${u.onPause ? '' : '   (no pause after it — estimated)'}`);
});
