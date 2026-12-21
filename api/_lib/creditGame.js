import { partyFetch } from './party.js';
import { recordScore } from './points.js';
import { recordCheckin } from './dailyPoints.js';

// Credit a finished game to the account ledger (累積點數 / 今日得分) once
// PartyKit confirms { email, sessionKey }. Shared by the verse challenges
// (api/submit-score.js, source 'challenge') and 字卡遊戲
// (api/match-scores.js, source 'cards', verseRef 'cards:<scope>').
// Only the improvement over that ref's best counts (api/_lib/points.js), and
// the day's first finished game pays the 每日登入 bonus. A bad or missing
// session never blocks the leaderboard write; it just earns no points.
// `sessionCheck` is for tests; it defaults to PartyKit's /session-check.
export async function creditAccount(redis, { email, sessionKey, playerName, verseRef, score, fallbackBest, source = 'challenge', now = new Date(), sessionCheck } = {}) {
  const em = String(email || '').trim().toLowerCase();
  const key = String(sessionKey || '').trim();
  if (!em || !key) return null;
  let check;
  try {
    check = await (sessionCheck || ((body) => partyFetch('/session-check', body)))({ email: em, sessionKey: key });
  } catch {
    return { error: 'verify_unavailable' };
  }
  if (!check || !check.valid) return { error: 'session_invalid' };
  const r = await recordScore(redis, { email: em, playerName: check.playerName || playerName, verseRef, score, now, fallbackBest, source });
  let checkin = null;
  if (Number(score) > 0) {
    try { checkin = await recordCheckin(redis, { email: em, now }); } catch { checkin = null; }
  }
  return { delta: r.delta, earnedPoints: checkin ? checkin.earnedPoints : r.earnedPoints, todayPoints: r.todayPoints + (checkin ? checkin.amount : 0), checkin };
}
