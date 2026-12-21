// 歡迎回來 — old VerseRain players invited back by email land with
// ?utm_campaign=comeback2026. The address bar is cleaned of extra params soon
// after load, so the visit is remembered here on first render; the 今日 page
// then shows a welcome-back card until the player closes it.
//
// Tests: node --test src/lib/comeback.test.mjs

export const COMEBACK_CAMPAIGN = 'comeback2026';
const KEY = 'verserain_comeback';

// Call once on first render with location.search. Returns whether the card
// should show: a visit from the email link turns it on (unless it was closed
// before), and it stays on for later visits until closed.
export function noteComebackVisit(search, storage = globalThis.localStorage) {
  try {
    const state = storage?.getItem(KEY) || '';
    if (state === 'dismissed') return false;
    const campaign = new URLSearchParams(search || '').get('utm_campaign');
    if (campaign === COMEBACK_CAMPAIGN) {
      storage?.setItem(KEY, 'shown');
      return true;
    }
    return state === 'shown';
  } catch {
    // Storage off: still greet the visit that came from the link.
    try { return new URLSearchParams(search || '').get('utm_campaign') === COMEBACK_CAMPAIGN; } catch { return false; }
  }
}

export function dismissComebackBanner(storage = globalThis.localStorage) {
  try { storage?.setItem(KEY, 'dismissed'); } catch { /* storage off */ }
}
