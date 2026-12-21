// Reading-contest invitations: the link people share, where a contest stands
// (starts in N days / N days left / ended), and its dates in Taipei time.
// Pure — used by the app and by the link-preview card (api/contest-card.js).

const DAY_MS = 24 * 3600 * 1000;
const CODE_RE = /^[A-HJ-NP-Za-km-z2-9]{10}$/;
export const CONTEST_PARAM_RE = /^rc_[a-z0-9]{8,20}$/;

// https://www.verserain.com/cc?id=rc_…&ref=<inviter code>&lang=…
export function contestInviteUrl({ origin = 'https://www.verserain.com', id, ref, lang } = {}) {
  const u = new URL('/cc', origin);
  u.searchParams.set('id', String(id || ''));
  if (ref && CODE_RE.test(ref)) u.searchParams.set('ref', ref);
  if (lang && lang !== 'zh') u.searchParams.set('lang', lang);
  return u.toString();
}

// { phase: 'upcoming' | 'open' | 'ended', days } — days until the start
// (upcoming) or until the end (open), rounded up.
export function contestPhase(contest, now = Date.now()) {
  const t = typeof now === 'number' ? now : new Date(now).getTime();
  const starts = new Date(contest?.startsAt).getTime();
  const ends = new Date(contest?.endsAt).getTime();
  if (!contest || contest.status === 'closed' || !(t <= ends)) return { phase: 'ended', days: 0 };
  if (t < starts) return { phase: 'upcoming', days: Math.max(1, Math.ceil((starts - t) / DAY_MS)) };
  return { phase: 'open', days: Math.max(1, Math.ceil((ends - t) / DAY_MS)) };
}

// "2026/10/20 08:00" in Taipei time (where the contests run).
export function taipeiDateTime(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const p = new Date(d.getTime() + 8 * 3600 * 1000).toISOString();
  return `${p.slice(0, 4)}/${p.slice(5, 7)}/${p.slice(8, 10)} ${p.slice(11, 16)}`;
}
export function contestDateRange(contest) {
  return `${taipeiDateTime(contest?.startsAt)} ～ ${taipeiDateTime(contest?.endsAt)}`;
}
