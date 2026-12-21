// 「今天誰在讀」— one summary for the Today page, from two sources fetched in
// parallel:
//   /api/get-player-map — players with map activity in the last 24 h, and
//                         who is in a live room right now
//   /api/get-reading-today — unique listeners (聽完經文) recorded today
// The card shows the larger of the two as the "reading with you" number:
// each source is a lower bound of the real union, so the max never
// double-counts a person who is in both. If one source fails the other
// still answers; if both fail the caller hides the card. Names on the player
// map are public already (the map page shows them), so listing a friend's
// chosen name here adds no new exposure.
const CACHE_TTL_MS = 5 * 60 * 1000;
let cache = { at: 0, data: null };
// Tests (and a forced refresh) can drop the memo.
export function resetWhoIsReadingCache() { cache = { at: 0, data: null }; }

async function fetchMapPlayers(fetchImpl) {
  const res = await fetchImpl('/api/get-player-map');
  if (!res.ok) throw new Error(`who-is-reading map ${res.status}`);
  const players = await res.json();
  if (!Array.isArray(players)) throw new Error('who-is-reading: map payload is not a list');
  return players;
}

export async function fetchWhoIsReading({ fetchImpl = globalThis.fetch, friends = [], now = Date.now } = {}) {
  if (cache.data && now() - cache.at < CACHE_TTL_MS) return cache.data;
  const [mapRes, listenRes] = await Promise.allSettled([
    fetchMapPlayers(fetchImpl),
    fetchImpl('/api/get-reading-today').then((r) => (r.ok ? r.json() : { listensToday: 0 })),
  ]);
  const players = mapRes.status === 'fulfilled' ? mapRes.value : null;
  const listensToday = listenRes.status === 'fulfilled' ? Number(listenRes.value.listensToday) || 0 : 0;
  if (!players && !listensToday) throw new Error('who-is-reading: both sources failed');
  const dayAgo = now() - 24 * 60 * 60 * 1000;
  const active = (players || []).filter((p) => p && (p.updatedAt || 0) > dayAgo);
  const friendSet = new Set((friends || []).map((f) => String(f || '').trim()).filter(Boolean));
  const data = {
    total24h: Math.max(active.length, listensToday),
    liveNow: active.filter((p) => p.roomId).length,
    friends: [...new Set(active.map((p) => p.name).filter((n) => friendSet.has(n)))],
  };
  cache = { at: now(), data };
  return data;
}
