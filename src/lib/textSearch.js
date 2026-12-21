// Word-by-word text search: every word typed must appear somewhere in the
// item, in any order and with anything in between — so "jesus king" finds
// "Jesus is King of the nations". Spaces are dropped on both sides, which
// keeps Chinese working ("利未 記" finds "利未記").

const squash = (s) => String(s || '').toLowerCase().replace(/\s+/g, '');

// The query split into lowercased words; [] when nothing was typed.
export function searchWords(query) {
  return String(query || '').trim().toLowerCase().split(/\s+/).filter(Boolean).map(squash);
}

// True when every word appears across the given fields (taken together).
export function matchesAllWords(words, ...fields) {
  if (!words || !words.length) return false;
  const hay = squash(fields.filter(Boolean).join(' '));
  return words.every((w) => hay.includes(w));
}
