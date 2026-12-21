// Retime a screen recording to a reading: the stretch of recording between
// two phrase reveals is played faster or slower so that each phrase appears
// as the reader starts it. Pure functions; ffmpeg applies the result with one
// setpts expression (frames squeezed together are dropped and gaps are filled
// with the last frame by the fps filter that follows).

// A recording stretch [recFrom, recTo] shown during [outFrom, outTo].
// Speed changes stay within maxSlow / maxFast; past that the stretch is played
// at the limit and then its last frame is held ('hold'), or its end is cut ('cut').
export function segment(recFrom, recTo, outFrom, outTo, { maxSlow = 3, maxFast = 3 } = {}) {
  const recLen = Math.max(0, recTo - recFrom);
  const outLen = Math.max(0, outTo - outFrom);
  let slope = recLen > 1e-6 ? outLen / recLen : 0;
  let cap = outLen;
  let kind = 'warp';
  if (recLen <= 1e-6) { slope = 0; kind = 'hold'; } else if (slope > maxSlow) { slope = maxSlow; kind = 'hold'; } else if (slope < 1 / maxFast) {
    slope = 1 / maxFast;
    cap = Math.max(0, outLen - 1 / 60);
    kind = 'cut';
  }
  return { recFrom, recTo, outFrom, outTo, speed: outLen > 0 ? recLen / outLen : 0, slope, cap, kind };
}

// reveals[i].t (recording) ↔ phrases[i] (audio). Output time 0 is audio time
// audioFrom; the recording before the first reveal (from recStart) fills the
// time before the first phrase, the recording after the last reveal (to
// recEnd) the time until outEnd.
// A phrase appears `lead` s before it is heard. A page flip — a reveal with
// newPage — never comes before the last phrase of the page has been read:
// at least pageGap s after it ends.
export function planWarp({ reveals, phrases, recStart, recEnd, audioFrom, outEnd, lead = 0.1, pageGap = 0.05, maxSlow = 3, maxFast = 3 }) {
  if (reveals.length !== phrases.length) throw new Error(`${reveals.length} reveals for ${phrases.length} phrases`);
  const out = (t) => t - audioFrom;
  const o = phrases.map((p) => out(p.start) - lead);
  for (let i = 0; i < o.length; i += 1) {
    if (i > 0 && reveals[i].newPage) o[i] = Math.max(o[i], out(phrases[i - 1].end) + pageGap);
    if (i > 0) o[i] = Math.max(o[i], o[i - 1] + 0.1);
    else o[i] = Math.max(o[i], 0);
  }
  const marks = [{ rec: recStart, out: 0 }, ...reveals.map((r, i) => ({ rec: r.t, out: o[i] })), { rec: recEnd, out: Math.max(outEnd, o[o.length - 1] + 0.1) }];
  const segments = [];
  for (let i = 0; i < marks.length - 1; i += 1) segments.push(segment(marks[i].rec, marks[i + 1].rec, marks[i].out, marks[i + 1].out, { maxSlow, maxFast }));
  const pages = [];
  reveals.forEach((r, i) => {
    if (r.newPage) pages.push({ first: i, showFrom: o[i] });
    const pg = pages[pages.length - 1];
    pg.last = i;
    pg.lastPhraseEnds = out(phrases[i].end);
    pg.changeAt = i + 1 < reveals.length ? o[i + 1] : marks[marks.length - 1].out;
  });
  return { segments, revealAt: o, pages, outEnd: marks[marks.length - 1].out };
}

const n4 = (x) => (Math.round(x * 10000) / 10000).toString();
// setpts expression (seconds; divide by TB) mapping recording time T to output time.
export function setptsExpr(segments) {
  return segments.map((s, i) => {
    const hi = i === segments.length - 1 ? s.recTo + 3600 : s.recTo;
    const body = s.slope === 0 ? n4(s.outFrom) : `${n4(s.outFrom)}+min((T-${n4(s.recFrom)})*${n4(s.slope)},${n4(s.cap)})`;
    return `gte(T,${n4(s.recFrom)})*lt(T,${n4(hi)})*(${body})`;
  }).join('+');
}

// Same mapping in JS (for tests and checks).
export function mapTime(segments, T) {
  for (let i = 0; i < segments.length; i += 1) {
    const s = segments[i];
    const hi = i === segments.length - 1 ? Infinity : s.recTo;
    if (T >= s.recFrom && T < hi) return s.slope === 0 ? s.outFrom : s.outFrom + Math.min((T - s.recFrom) * s.slope, s.cap);
  }
  return null;
}
