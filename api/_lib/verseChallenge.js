// 經文雨／九宮格的挑戰（統一結算頁第二階段，瑞爸 2026-12-20）：和字卡挑戰（wordCardChallenge.js）同一套。
// 接受挑戰的人（B）在同一節、同一種模式超越了分享連結的人（A，連結的 ref），就通知 A——
// 🔔 收件匣一則、手機推播一則，附「再戰一次」（同一節、同一模式、同一難度，反過來挑戰 B）。
//
// 經文雨和九宮格分開比（瑞爸 2026-12-20）：原本的排行榜（leaderboard:<經文>）每人只記一個最高分、不分模式，
// 所以另外記每種模式的最高分 vc_best:<square|rain>:<經文>（api/submit-score.js 每次送分數時 recordVerseBest）。
// 分數都從伺服器讀，不信網址或用戶端給的數字；B 一定要登入（名字用帳號上的）；A 的名字用 player_mapping 從代碼查。
// 同一個人對同一個挑戰者、同一節、同一模式，只有刷新自己的最高分才再通知；每個挑戰者一天最多收 DAILY_CAP 則。
import { CODE_RE, DAILY_CAP } from './wordCardChallenge.js';
import { readVerseChallengeQuery, verseChallengePath } from './verseChallengeLink.js';

const SEEN_TTL_SEC = 180 * 86400;
const NOTIFY_LIST_SIZE = 50;
const REF_RE = /^[^\n]{1,120}$/;

const toScore = (v) => (v === null || v === undefined ? 0 : Math.max(0, Math.floor(Number(v) || 0)));

// 模式字串（square_solo-dx2-f3、rain_solo、rain…）→ 'square' | 'rain'；其他模式（遮字、語音）不比。
export function modeKind(mode) {
  const m = String(mode || '');
  if (m.startsWith('square')) return 'square';
  if (m.startsWith('rain')) return 'rain';
  return '';
}

export const verseBestKey = (kind, verseRef) => `vc_best:${kind}:${verseRef}`;

// submit-score 每次都呼叫：記下這個人在這一節、這種模式的最高分（只會往上）。
export async function recordVerseBest(redis, { name, verseRef, mode, score }) {
  const kind = modeKind(mode);
  const s = toScore(score);
  if (!kind || !name || !REF_RE.test(String(verseRef || '')) || s <= 0) return false;
  await redis.zadd(verseBestKey(kind, verseRef), { gt: true }, { score: s, member: String(name) });
  return true;
}

// 某人在這一節、這種模式的最高分。這個功能上線前的成績沒有分模式記：排行榜上那一筆的模式
// （leaderboard_meta）就是這種模式時，用排行榜的分數。
export async function verseBest(redis, { name, verseRef, kind }) {
  const own = await redis.zscore(verseBestKey(kind, verseRef), String(name));
  if (own !== null && own !== undefined) return toScore(own);
  const meta = await redis.hget(`leaderboard_meta:${verseRef}`, String(name));
  if (modeKind(meta) !== kind) return 0;
  return toScore(await redis.zscore(`leaderboard:${verseRef}`, String(name)));
}

// 挑戰者 A 的名字和這一節、這種模式的最高分。不認得的代碼回 { name: null, best: 0 }。
export async function readVerseChallenger(redis, { code, verseRef, mode }) {
  const kind = modeKind(mode);
  if (!CODE_RE.test(String(code || '')) || !kind || !REF_RE.test(String(verseRef || ''))) return { name: null, best: 0 };
  const name = await redis.hget('player_mapping', code);
  if (!name) return { name: null, best: 0 };
  return { name: String(name), best: await verseBest(redis, { name: String(name), verseRef, kind }) };
}

// 推播只有中文和英文兩種：連結是用中文分享的就中文，其他英文。
export function verseBeatMessage({ lang, beaterName, score, best, kind }) {
  const zh = !lang || lang === 'zh' || lang === 'cuvs';
  const game = zh ? (kind === 'square' ? '九宮格' : '經文雨') : (kind === 'square' ? 'Square' : 'Verse Rain');
  return zh
    ? `${beaterName} 接受了你的${game}挑戰，拿到 ${score} 分，超越你的 ${best} 分！再戰一次？`
    : `${beaterName} took your ${game} challenge and scored ${score}, beating your ${best}! Rematch?`;
}

// B 玩完一局、成績已經送出後呼叫。
// input：{ email, sessionKey, toCode, fromCode, verseRef, mode, set, level, version, lang }
// deps：{ sessionCheck({ email, sessionKey }) → { valid, playerName }, push(code, msg), now }
// 回傳 { beaten, notified, name, best, score }，或 { error }。
export async function reportVerseBeat(redis, input, { sessionCheck, push = async () => {}, now = new Date() } = {}) {
  const b = input || {};
  const kind = modeKind(b.mode);
  const verseRef = String(b.verseRef || '');
  const toCode = String(b.toCode || '');
  if (!kind || !REF_RE.test(verseRef) || !CODE_RE.test(toCode)) return { error: 'bad_request' };
  const link = readVerseChallengeQuery({ set: b.set, mode: kind, level: b.level, version: b.version, lang: b.lang });
  if (!link.set) return { error: 'bad_request' };
  const email = String(b.email || '').trim().toLowerCase();
  const sessionKey = String(b.sessionKey || '').trim();
  if (!email || !sessionKey) return { error: 'login_required' };
  let check;
  try { check = await sessionCheck({ email, sessionKey }); } catch { return { error: 'verify_unavailable' }; }
  const beaterName = String((check && check.valid && check.playerName) || '').trim();
  if (!beaterName) return { error: 'session_invalid' };

  const { name, best } = await readVerseChallenger(redis, { code: toCode, verseRef, mode: kind });
  if (!name) return { beaten: false, notified: false, name: null, best: 0, score: 0 };
  const score = await verseBest(redis, { name: beaterName, verseRef, kind });
  const out = { beaten: false, notified: false, name, best, score };
  if (name === beaterName) return { ...out, self: true };
  if (best <= 0 || score <= best) return out;
  out.beaten = true;

  // 只有刷新自己的最高分才再通知同一個挑戰者。
  const seenKey = `vc_beat:${toCode}`;
  const field = `${beaterName}|${kind}|${verseRef}`;
  if (toScore(await redis.hget(seenKey, field)) >= score) return out;
  const capKey = `vc_beat_n:${toCode}:${now.toISOString().slice(0, 10)}`;
  const n = await redis.incr(capKey);
  if (n === 1) await redis.expire(capKey, 2 * 86400);
  if (n > DAILY_CAP) return out;
  await redis.hset(seenKey, { [field]: score });
  await redis.expire(seenKey, SEEN_TTL_SEC);

  // 「再戰一次」反過來挑戰 B：B 的代碼要真的是 B 的（player_mapping 對得上），不然就不帶 ref。
  const fromCode = String(b.fromCode || '');
  const ref = CODE_RE.test(fromCode) && String((await redis.hget('player_mapping', fromCode)) || '') === beaterName ? fromCode : '';
  const url = verseChallengePath({ ...link, ref, lang: '' });
  const key = `gamification:notify:${toCode}`;
  await redis.lpush(key, JSON.stringify({
    kind: 'vc_beat', game: kind, fromCode: ref, fromName: beaterName, score, best,
    title: verseRef.slice(0, 60), url, at: now.toISOString(),
  }));
  await redis.ltrim(key, 0, NOTIFY_LIST_SIZE - 1);
  const body = verseBeatMessage({ lang: link.lang, beaterName, score, best, kind });
  try {
    await push(toCode, { title: '🏆 VerseRain', body, url: `https://www.verserain.com${url}`, tag: `verserain-vcbeat-${ref || beaterName}` });
  } catch { /* 推播是盡力而為，收件匣已經有了 */ }
  out.notified = true;
  return out;
}
