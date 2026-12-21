// Find, in a screen recording of VerseRain's listen player, the moment each
// phrase appears and each page flip. In yellow ink the phrase being read is
// pale yellow (#fef9c3) and the ones already read are yellow (#fde047):
//   • a new phrase → the previous one turns yellow at once (yellow count
//     steps up) and the new one fades in pale (pale count rises a little later);
//   • a page flip → the yellow count falls, then the new page's first phrase
//     fades in pale.
// Counting these two colours keeps the moving background (waves, rain) out.
import { spawn } from 'node:child_process';
import { ffmpegPath, videoInfo } from './ffmpeg.mjs';

export function isYellow(r, g, b) {
  return r > 200 && g > 180 && b < 140 && (r + g) / 2 - b > 90;
}
export function isPale(r, g, b) {
  return r > 220 && g > 215 && b >= 140 && (r + g) / 2 - b > 35;
}

// Yellow and pale pixel counts per frame of the phrase area (by default the
// top 20 % — top bar and heading — and the bottom 15 % — controls — are left out).
export function inkCounts(file, { fps = 30, width = 360, top = 0.2, bottom = 0.15 } = {}) {
  const info = videoInfo(file);
  const keep = Math.max(0.1, 1 - top - bottom);
  const height = Math.max(2, Math.round((width * info.height * keep) / info.width / 2) * 2);
  const vf = `setpts=PTS-STARTPTS,fps=${fps}:start_time=0,crop=iw:ih*${keep.toFixed(4)}:0:ih*${top.toFixed(4)},scale=${width}:${height}`;
  const frameBytes = width * height * 3;
  return new Promise((resolve, reject) => {
    const p = spawn(ffmpegPath(), ['-hide_banner', '-loglevel', 'error', '-i', file, '-vf', vf, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], { stdio: ['ignore', 'pipe', 'pipe'] });
    const yellow = [];
    const pale = [];
    let buf = Buffer.alloc(0);
    let err = '';
    p.stderr.on('data', (d) => { err += d; });
    p.stdout.on('data', (chunk) => {
      buf = buf.length ? Buffer.concat([buf, chunk]) : chunk;
      let off = 0;
      while (buf.length - off >= frameBytes) {
        let y = 0;
        let q = 0;
        for (let i = off, end = off + frameBytes; i < end; i += 3) {
          if (isYellow(buf[i], buf[i + 1], buf[i + 2])) y += 1;
          else if (isPale(buf[i], buf[i + 1], buf[i + 2])) q += 1;
        }
        yellow.push(y);
        pale.push(q);
        off += frameBytes;
      }
      buf = buf.subarray(off);
    });
    p.on('close', (code) => (code === 0 ? resolve({ yellow, pale, fps, info }) : reject(new Error(`ffmpeg failed reading ${file}:\n${err}`))));
  });
}

function median(list) {
  if (!list.length) return 0;
  const s = [...list].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)];
}

// One colour's count → its rises and falls: [{ t, step, size }] where t is
// when the change starts, step the change, size the count before it.
export function changes(counts, fps, { win = 0.3, minStep = 0 } = {}) {
  const n = counts.length;
  // 5-frame median against compression flicker.
  const s = counts.map((_, i) => median(counts.slice(Math.max(0, i - 2), i + 3)));
  const w = Math.max(2, Math.round(win * fps));
  const pre = new Float64Array(n + 1);
  for (let i = 0; i < n; i += 1) pre[i + 1] = pre[i] + s[i];
  const mean = (a, b) => (pre[b] - pre[a]) / Math.max(1, b - a);
  const d = new Float64Array(n);
  for (let t = w; t <= n - w; t += 1) d[t] = mean(t, t + w) - mean(t - w, t);
  const peaks = [];
  for (let t = w; t <= n - w; t += 1) {
    const v = d[t];
    if (v === 0) continue;
    let isPeak = true;
    for (let k = Math.max(w, t - w); k <= Math.min(n - w, t + w) && isPeak; k += 1) {
      if (k !== t && Math.sign(d[k]) === Math.sign(v) && (Math.abs(d[k]) > Math.abs(v) || (Math.abs(d[k]) === Math.abs(v) && k < t))) isPeak = false;
    }
    if (isPeak) peaks.push(t);
  }
  // Threshold: above the frame-to-frame noise, and not tiny next to a
  // typical phrase (the 75th-percentile change).
  const jitter = median(counts.slice(1).map((c, i) => Math.abs(c - counts[i])));
  const mags = peaks.map(t => Math.abs(d[t])).filter(m => m > 4 * jitter + 4).sort((a, b) => a - b);
  const typical = mags.length ? mags[Math.floor(mags.length * 0.75)] : 0;
  const thr = Math.max(minStep, 4 * jitter + 6, 0.15 * typical);
  const out = [];
  for (const t of peaks) {
    if (Math.abs(d[t]) < thr) continue;
    // Levels just around the change (a flip and the next fade-in are close).
    const before = mean(Math.max(0, t - w), Math.max(1, t - Math.floor(w / 2)));
    const after = mean(Math.min(n - 1, t + Math.floor(w / 2)), Math.min(n, t + w));
    const step = after - before;
    // Onset: walk back to where the change was 8 % done.
    const mark = before + 0.08 * step;
    let on = t;
    while (on > Math.max(0, t - 2 * w) && (step > 0 ? s[on - 1] > mark : s[on - 1] < mark)) on -= 1;
    out.push({ t: on / fps, step, size: before });
  }
  return out;
}

// { yellow, pale } counts → { reveals: [{ t, newPage, step }], end, fadeDelay }.
// New text on screen (yellow + pale rises) is a new phrase. A fade-in is seen
// late, so its time comes from what happens at once in the same moment: the
// previous phrase turning yellow (yellow rises) or the page flipping (yellow
// falls). The very first phrase has neither, so it is moved back by the
// delay measured after the flips. Ink going away for good is the player stopping.
export function findEvents({ yellow, pale }, fps, { win = 0.3, minShare = 0.3, flipRatio = 0.35, from = 0, to = Infinity } = {}) {
  const inRange = (e) => e.t >= from && e.t <= to;
  const total = yellow.map((y, i) => y + pale[i]);
  const all = changes(total, fps, { win }).filter(inRange);
  const ups = all.filter(e => e.step > 0);
  const typical = ups.length ? [...ups].sort((a, b) => a.step - b.step)[Math.floor(ups.length / 2)].step : 0;
  const rises = ups.filter(e => e.step >= minShare * typical);
  const falls = all.filter(e => e.step < 0 && -e.step > flipRatio * Math.max(e.size, 1));
  const ys = changes(yellow, fps, { win }).filter(inRange)
    .filter(e => e.step > 0 || -e.step > flipRatio * Math.max(e.size, 1));
  const used = new Set();
  const reveals = [];
  const delays = [];
  let first = null;
  for (const r of rises) {
    let k = -1;
    ys.forEach((y, i) => { if (!used.has(i) && y.t >= r.t - 0.7 && y.t <= r.t + 0.1) k = i; });
    if (k >= 0) {
      used.add(k);
      reveals.push({ t: ys[k].t, newPage: ys[k].step < 0, step: r.step });
      // After a flip the screen is empty, so the new phrase's rise shows how
      // late a fade-in is seen.
      if (ys[k].step < 0) delays.push(r.t - ys[k].t);
    } else if (!reveals.length && !first) first = r;
  }
  const fadeDelay = delays.length ? [...delays].sort((a, b) => a - b)[Math.floor(delays.length / 2)] : 0.3;
  if (first) reveals.unshift({ t: Math.max(0, first.t - fadeDelay), newPage: true, step: first.step });
  if (reveals.length) reveals[0].newPage = true;
  const lastT = reveals.length ? reveals[reveals.length - 1].t : Infinity;
  const stop = falls.find(f => f.t > lastT + 0.2 && !rises.some(r => r.t > f.t));
  return { reveals, end: stop ? stop.t : null, fadeDelay };
}
