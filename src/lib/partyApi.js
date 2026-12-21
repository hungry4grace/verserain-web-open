// PartyKit host, set ownership and fetch retry helpers — moved out of App.jsx (UI/UX 第 4 階段).

export const PARTY_HOST = "https://verserain-party.verserain.workers.dev/parties/main/global-auth-db";

// ── Who owns a verse set ─────────────────────────────────────────────────────
// Names this account has used before (kept locally on every rename; the
// server keeps its own copy in user.previousNames).
export const myPreviousNames = () => {
  try { const a = JSON.parse(localStorage.getItem('verserain_prev_names') || '[]'); return Array.isArray(a) ? a : []; } catch { return []; }
};
export const rememberPreviousName = (name) => {
  const n = String(name || '').trim();
  if (!n) return;
  const list = myPreviousNames().filter(x => String(x).toLowerCase() !== n.toLowerCase());
  list.push(n);
  try { localStorage.setItem('verserain_prev_names', JSON.stringify(list.slice(-20))); } catch { /* storage off */ }
};
// Strict "this set is mine": bound to my email, or authored under my current
// or any earlier name (or not attributed at all). Used where the author
// name is (re)written, so a rename never turns my set into someone else's
// and a name-prefix guess never renames someone else's.
// Published sets name their publisher by an opaque ownerId (sha256(email)
// prefix, see voiceOwnerId) instead of the email; the app sets its own id
// here once the signed-in email is known.
let myOwnerId = null;
export const setMyOwnerId = (id) => { myOwnerId = id || null; };
// Bound to my account: by email on my own local copies, by ownerId on sets
// that came from the server.
export const ownedByMyAccount = (s, currentEmail) => {
  if (!s) return false;
  const email = String(currentEmail || '').trim().toLowerCase();
  if (email && s.ownerEmail && String(s.ownerEmail).trim().toLowerCase() === email) return true;
  return !!(email && myOwnerId && s.ownerId && s.ownerId === myOwnerId);
};
export const isMySet = (s, currentPlayerName, currentEmail) => {
  if (!s) return false;
  if (ownedByMyAccount(s, currentEmail)) return true;
  if (!s.authorName || s.authorName === 'Anonymous') return true;
  const author = String(s.authorName).trim().toLowerCase();
  if (currentPlayerName && author === String(currentPlayerName).trim().toLowerCase()) return true;
  return myPreviousNames().some(n => String(n).trim().toLowerCase() === author);
};
export const isOwnedByCurrentUser = (s, currentPlayerName, currentEmail) => {
  if (!s) return false;
  if (isMySet(s, currentPlayerName, currentEmail)) return true;
  const emailLocal = String(currentEmail || '').split('@')[0].toLowerCase();
  if (!emailLocal) return false;
  const author = String(s.authorName).toLowerCase();
  // Match common variants like "hungry", "hungry@G", "hungry@y" all sharing
  // the email-local prefix "hungry4grace" → use a sensible truncation.
  const shortLocal = emailLocal.slice(0, 6);
  return shortLocal.length >= 3 && author.startsWith(shortLocal);
};

export async function fetchRetry(url, opts = {}, { retries = 2, delay = 1500 } = {}) {
  for (let i = 0; i <= retries; i++) {
    try {
      const res = await fetch(url, opts);
      if (res.ok || res.status < 500) return res;
      if (i < retries) await new Promise(r => setTimeout(r, delay * (i + 1)));
    } catch (err) {
      if (i === retries) throw err;
      await new Promise(r => setTimeout(r, delay * (i + 1)));
    }
  }
}

// A few published sets by id (≤8) without downloading the whole /custom-sets
// list. null when the server lacks the route (older worker) or fails.
export async function fetchPublishedSets(ids) {
  try {
    const res = await fetch(`${PARTY_HOST}/custom-sets/get?ids=${ids.map(encodeURIComponent).join(',')}`);
    if (!res.ok) return null;
    const data = await res.json();
    return Array.isArray(data?.sets) ? data.sets : null;
  } catch {
    return null;
  }
}
