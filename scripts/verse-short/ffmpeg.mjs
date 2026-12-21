// ffmpeg helpers: find the binary, read a file's duration, list its silences,
// and run a render. Uses $FFMPEG, else `ffmpeg` on PATH (brew install ffmpeg),
// else the binary bundled by `pip install imageio-ffmpeg`.
import { spawnSync, execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';

let cached = '';
export function ffmpegPath() {
  if (cached) return cached;
  const tryBin = (bin) => {
    try { execFileSync(bin, ['-hide_banner', '-version'], { stdio: 'ignore' }); return true; } catch { return false; }
  };
  if (process.env.FFMPEG && tryBin(process.env.FFMPEG)) return (cached = process.env.FFMPEG);
  if (tryBin('ffmpeg')) return (cached = 'ffmpeg');
  for (const py of ['python3', 'python']) {
    try {
      const p = execFileSync(py, ['-I', '-c', 'import imageio_ffmpeg as f; print(f.get_ffmpeg_exe())'], { encoding: 'utf8' }).trim();
      if (p && existsSync(p)) return (cached = p);
    } catch { /* not installed */ }
  }
  throw new Error('ffmpeg not found — install it (macOS: brew install ffmpeg) or set FFMPEG=/path/to/ffmpeg');
}

export function run(args, { quiet = true } = {}) {
  const r = spawnSync(ffmpegPath(), ['-hide_banner', '-y', ...args], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  if (r.status !== 0) throw new Error(`ffmpeg failed (${r.status}):\n${(r.stderr || '').split('\n').slice(-25).join('\n')}`);
  if (!quiet) process.stderr.write(r.stderr || '');
  return r.stderr || '';
}

export function duration(file) {
  const r = spawnSync(ffmpegPath(), ['-hide_banner', '-i', file], { encoding: 'utf8' });
  const m = /Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)/.exec(r.stderr || '');
  if (!m) throw new Error(`could not read the duration of ${file}`);
  return Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]);
}

// Loudness of the speech, to set the silence threshold relative to it
// (quiet home recordings vs. loud studio ones).
export function meanVolume(file) {
  const err = run(['-i', file, '-af', 'volumedetect', '-f', 'null', '-']);
  const mean = /mean_volume:\s*(-?[\d.]+) dB/.exec(err);
  const max = /max_volume:\s*(-?[\d.]+) dB/.exec(err);
  return { mean: mean ? Number(mean[1]) : -25, max: max ? Number(max[1]) : 0 };
}

export function silences(file, { noiseDb, minDur = 0.12 } = {}) {
  const err = run(['-i', file, '-af', `silencedetect=noise=${noiseDb}dB:d=${minDur}`, '-f', 'null', '-']);
  const out = [];
  let start = null;
  for (const line of err.split('\n')) {
    const s = /silence_start:\s*(-?[\d.]+)/.exec(line);
    if (s) start = Math.max(0, Number(s[1]));
    const e = /silence_end:\s*([\d.]+)/.exec(line);
    if (e && start !== null) { out.push({ start, end: Number(e[1]) }); start = null; }
  }
  if (start !== null) out.push({ start, end: duration(file) });
  return out;
}

// Width, height (as displayed, after any rotation tag) and frame rate.
export function videoInfo(file) {
  const r = spawnSync(ffmpegPath(), ['-hide_banner', '-i', file], { encoding: 'utf8' });
  const err = r.stderr || '';
  const m = /Stream #[^\n]*Video:[^\n]*?\b(\d{2,5})x(\d{2,5})\b[^\n]*/.exec(err);
  if (!m) throw new Error(`no video stream in ${file}`);
  let width = Number(m[1]);
  let height = Number(m[2]);
  const rot = /rotation of (-?[\d.]+) degrees/.exec(err);
  if (rot && Math.abs(Math.abs(Number(rot[1])) - 90) < 1) [width, height] = [height, width];
  const fps = /([\d.]+) fps/.exec(m[0]);
  return { width, height, fps: fps ? Number(fps[1]) : 30, duration: duration(file) };
}
