// 字卡挑戰的回應（瑞爸 2026-12-20）：接受挑戰的人（B）超越了分享連結的人（A，連結的 ref）
// 在這段經文的字卡分數，就通知 A——🔔 收件匣一則、手機推播一則，附「再戰一次」：同一段經文、
// 同樣兩種語言，而且是反過來挑戰 B 的連結（ref＝B），A 贏回來 B 也會收到通知，一來一往。
//
// 分數都從字卡排行榜（match_lb:<scope>，api/_lib/matchBoard.js）讀，不信網址或用戶端給的數字。
// B 一定要登入（PartyKit /session-check 確認，名字用帳號上的）；A 的名字用 player_mapping 從代碼查。
// 同一個人對同一個挑戰者、同一段經文，只有刷新自己的最高分才再通知；每個挑戰者一天最多收 DAILY_CAP 則。
import { matchBoardKeys, normalizeScope } from './matchBoard.js';
import { readWordCardQuery } from './wordCardLink.js';

export const CODE_RE = /^[A-HJ-NP-Za-km-z2-9]{10}$/;
export const DAILY_CAP = 20;
const SEEN_TTL_SEC = 180 * 86400;
const NOTIFY_LIST_SIZE = 50;

const toScore = (v) => (v === null || v === undefined ? 0 : Math.max(0, Math.floor(Number(v) || 0)));

// 挑戰者 A 在這段經文字卡排行榜（歷史榜）上的名字和最高分。不認得的代碼回 { name: null, best: 0 }。
export async function readChallenger(redis, { code, scope }) {
  const sc = normalizeScope(scope);
  if (!CODE_RE.test(String(code || '')) || !sc) return { name: null, best: 0 };
  const name = await redis.hget('player_mapping', code);
  if (!name) return { name: null, best: 0 };
  const best = toScore(await redis.zscore(matchBoardKeys(sc).alltime, String(name)));
  return { name: String(name), best };
}

// 「再戰一次」的連結：同一段經文、同樣兩種語言，ref 換成剛剛超越的人。
export function rematchPath({ set, pair, version, ref }) {
  const p = new URLSearchParams({ cards: set });
  if (pair) p.set('pair', pair);
  if (version) p.set('version', version);
  if (ref) p.set('ref', ref);
  return `/?${p.toString()}`;
}

// 推播只有中文和英文兩種（和其他通知一樣短）：連結是用中文分享的就中文，其他英文。
export function beatMessage({ lang, beaterName, score, best }) {
  const zh = !lang || lang === 'zh' || lang === 'cuvs';
  return zh
    ? `${beaterName} 接受了你的字卡挑戰，拿到 ${score} 分，超越你的 ${best} 分！再戰一次？`
    : `${beaterName} took your Word Cards challenge and scored ${score}, beating your ${best}! Rematch?`;
}

// B 玩完一局、成績已經上榜後呼叫。
// input：{ email, sessionKey, toCode, fromCode, scope, set, pair, version, title, lang }
// deps：{ sessionCheck({ email, sessionKey }) → { valid, playerName }, push(code, msg), now }
// 回傳 { beaten, notified, name, best, score }，或 { error }。
export async function reportChallengeBeat(redis, input, { sessionCheck, push = async () => {}, now = new Date() } = {}) {
  const b = input || {};
  const scope = normalizeScope(b.scope);
  const toCode = String(b.toCode || '');
  if (!scope || !CODE_RE.test(toCode)) return { error: 'bad_request' };
  const link = readWordCardQuery({ set: b.set, pair: b.pair, version: b.version, lang: b.lang });
  if (!link.set) return { error: 'bad_request' };
  const email = String(b.email || '').trim().toLowerCase();
  const sessionKey = String(b.sessionKey || '').trim();
  if (!email || !sessionKey) return { error: 'login_required' };
  let check;
  try { check = await sessionCheck({ email, sessionKey }); } catch { return { error: 'verify_unavailable' }; }
  const beaterName = String((check && check.valid && check.playerName) || '').trim();
  if (!beaterName) return { error: 'session_invalid' };

  const { name, best } = await readChallenger(redis, { code: toCode, scope });
  if (!name) return { beaten: false, notified: false, name: null, best: 0, score: 0 };
  const score = toScore(await redis.zscore(matchBoardKeys(scope).alltime, beaterName));
  const out = { beaten: false, notified: false, name, best, score };
  if (name === beaterName) return { ...out, self: true };
  if (best <= 0 || score <= best) return out;
  out.beaten = true;

  // 只有刷新自己的最高分才再通知同一個挑戰者。
  const seenKey = `wc_beat:${toCode}`;
  const field = `${beaterName}|${scope}`;
  if (toScore(await redis.hget(seenKey, field)) >= score) return out;
  const capKey = `wc_beat_n:${toCode}:${now.toISOString().slice(0, 10)}`;
  const n = await redis.incr(capKey);
  if (n === 1) await redis.expire(capKey, 2 * 86400);
  if (n > DAILY_CAP) return out;
  await redis.hset(seenKey, { [field]: score });
  await redis.expire(seenKey, SEEN_TTL_SEC);

  // 「再戰一次」反過來挑戰 B：B 的代碼要真的是 B 的（player_mapping 對得上），不然就不帶 ref。
  const fromCode = String(b.fromCode || '');
  const ref = CODE_RE.test(fromCode) && String((await redis.hget('player_mapping', fromCode)) || '') === beaterName ? fromCode : '';
  const pair = link.pair || (b.pair === 'el' ? 'el' : ''); // 希臘文的牌（2026-12-13）不在 WORD_LANGS 裡
  const url = rematchPath({ set: link.set, pair, version: link.version, ref });
  const key = `gamification:notify:${toCode}`;
  await redis.lpush(key, JSON.stringify({
    kind: 'wc_beat', fromCode: ref, fromName: beaterName, score, best,
    title: String(b.title || '').slice(0, 60), url, at: now.toISOString(),
  }));
  await redis.ltrim(key, 0, NOTIFY_LIST_SIZE - 1);
  const body = beatMessage({ lang: link.lang, beaterName, score, best });
  try {
    await push(toCode, { title: '🏆 VerseRain', body, url: `https://www.verserain.com${url}`, tag: `verserain-wcbeat-${ref || beaterName}` });
  } catch { /* 推播是盡力而為，收件匣已經有了 */ }
  out.notified = true;
  return out;
}
