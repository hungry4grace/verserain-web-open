// Someone opens a friend's listening link (/lc) without an account. They can
// listen freely; this module keeps what's needed to invite them to sign in
// at the right moments without nagging:
//   • the verses they listened to today — credited once they sign in the
//     same (Taipei) day, exactly as if they had been signed in;
//   • that they came from a listening link (signup source, 30 days);
//   • how often they've been asked (once per shared set; after 3 "later"s,
//     not again for 7 days).
// Pure functions take/return plain state; the small wrappers read/write
// localStorage.

const DAY_MS = 24 * 3600 * 1000;
export const LISTEN_POINTS = 100; // per verse heard to the end (api/listen-credit.js)
export const LISTEN_DAILY_MAX = 20;
export const FIRST_CHECKIN = 1000; // day 1 of the daily check-in (lib/dailyPoints.js)

export const taipeiDay = (now = Date.now()) => new Date(now + 8 * 3600 * 1000).toISOString().slice(0, 10);

// Roughly what today's listening would have earned on an account: the day's
// check-in plus 100 a verse (20 at most).
export function estimateListenPoints(count) {
  const n = Math.max(0, Math.min(LISTEN_DAILY_MAX, Number(count) || 0));
  return n > 0 ? FIRST_CHECKIN + LISTEN_POINTS * n : 0;
}

// ── Verses listened to as a guest ────────────────────────────────────────
export function addListen(state, ref, now = Date.now()) {
  const day = taipeiDay(now);
  const refs = state && state.day === day && Array.isArray(state.refs) ? state.refs : [];
  if (!ref || refs.includes(ref)) return { day, refs };
  return { day, refs: [...refs, ref].slice(0, 50) };
}
export function listensToday(state, now = Date.now()) {
  return state && state.day === taipeiDay(now) && Array.isArray(state.refs) ? state.refs : [];
}

// ── Asking to sign in ────────────────────────────────────────────────────
// state: { dismissals, remindAt, nudged: [linkId], explained: [linkId] }
export const NUDGE_AFTER_VERSES = 3;
export const NUDGE_AFTER_MS = 3 * 60 * 1000;
export function nudgeAllowed(state, linkId, now = Date.now()) {
  const s = state || {};
  if (s.remindAt && now < s.remindAt) return false;
  return !(s.nudged || []).includes(linkId);
}
export function nudgeDue({ verses, listeningMs }) {
  return verses >= NUDGE_AFTER_VERSES || listeningMs >= NUDGE_AFTER_MS;
}
export function markNudged(state, linkId) {
  const s = state || {};
  return { ...s, nudged: [...new Set([...(s.nudged || []), linkId])].slice(-50) };
}
// "Later": the third one in a row snoozes every prompt for a week.
export function markLater(state, now = Date.now()) {
  const s = state || {};
  const dismissals = (s.dismissals || 0) + 1;
  return dismissals >= 3 ? { ...s, dismissals: 0, remindAt: now + 7 * DAY_MS } : { ...s, dismissals };
}
export function explainAllowed(state, linkId, now = Date.now()) {
  const s = state || {};
  if (s.remindAt && now < s.remindAt) return false;
  return !(s.explained || []).includes(linkId);
}
export function markExplained(state, linkId) {
  const s = state || {};
  return { ...s, explained: [...new Set([...(s.explained || []), linkId])].slice(-50) };
}

// ── Came from a listening link (for the signup source) ───────────────────
export function linkSourceFrom(mark, now = Date.now()) {
  return mark && Number.isFinite(mark.at) && now - mark.at < 30 * DAY_MS ? 'listen-link' : undefined;
}

// ── localStorage wrappers ────────────────────────────────────────────────
const LISTENS_KEY = 'verserain_guest_listens';
const NUDGE_KEY = 'verserain_join_nudge';
const LINK_KEY = 'verserain_listen_link';
const read = (k) => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch { return null; } };
const write = (k, v) => { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch { /* storage blocked */ } };

export const recordGuestListen = (ref) => write(LISTENS_KEY, addListen(read(LISTENS_KEY), ref));
export const guestListensToday = () => listensToday(read(LISTENS_KEY));
export const clearGuestListens = () => write(LISTENS_KEY, null);
export const readNudgeState = () => read(NUDGE_KEY) || {};
export const saveNudgeState = (s) => write(NUDGE_KEY, s);
export const markListenLink = (setId, ref) => write(LINK_KEY, { setId: String(setId || '').slice(0, 80), ref: ref || '', at: Date.now() });
export const listenLinkSource = () => linkSourceFrom(read(LINK_KEY));
