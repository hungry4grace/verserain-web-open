// 字卡遊戲排行榜（瑞爸 2026-11-27 裁示「字卡另開排行榜」）。
// 和經文排行榜（leaderboard:*）分開：每段經文／經文組一份，今天、30 天、歷史
// 三個榜，各人只留最高分。
// 全站「累積總分」排行榜（瑞爸 2026-12-03 裁示「字卡成績也算進總成績、排行榜看得到」）：
// 和經文挑戰（api/submit-score.js）同一套——破了自己在這段經文的字卡紀錄，就把多出來的分數
// 加進 leaderboard_sum:alltime／monthly／daily（依玩家名字，訪客也算）；沒破紀錄不加。
// 不算進「通過幾節」（leaderboard_clears），那是經文挑戰的。
// 累積點數／今日得分（瑞爸 2026-11-27 裁示「比照挑戰經文」）：登入的玩家由
// api/match-scores.js 記到帳號，ref 是 cardsRef(scope)，和經文挑戰的紀錄分開，
// 第一次全算、之後只算破自己字卡紀錄的部分；玩完一局也算當天的每日登入。
// 全站字卡排行榜（瑞爸 2026-12-03）：「一起玩」頁，每一種語言配對一份榜，累積點數＝
// 各段經文最高分的加總、另計玩過幾段；由 submitMatchScore 一起記（見 matchSumKeys），
// 讀在 api/match-global.js。
// scope：'v:<經文出處|…>'（挑戰這節）或 'set:<經文組 id>'（經文組的字卡遊戲）。
// pair：'<基準語言>-<配對語言>'，例如 'zh-he'，榜上顯示成「中↔希」。

export const MATCH_SCORE_MAX = 10000; // 6 組理論最高約 7500
export const MATCH_BOARD_SIZE = 50;
const DAY_TTL_SEC = 3 * 86400;
const MONTH_TTL_SEC = 40 * 86400;
const SCOPE_RE = /^(v|set):\S/;
const PAIR_RE = /^[a-z]{2,8}-[a-z]{2,8}$/;
// 和 get-scores 一樣：個人代碼（10 碼英數）不上榜。
const CODE_RE = /^(?=.*[a-z])(?=.*[A-Z])(?=.*[2-9])[A-HJ-NP-Za-km-z2-9]{10}$/;

export function matchBoardKeys(scope, now = new Date()) {
  const today = now.toISOString().slice(0, 10);
  const month = today.slice(0, 7);
  return {
    alltime: `match_lb:${scope}`,
    monthly: `match_lb:monthly:${month}:${scope}`,
    daily: `match_lb:daily:${today}:${scope}`,
    meta: `match_lb_meta:${scope}`,
  };
}

// 全站累積總分排行榜的鍵（和 api/submit-score.js、api/get-all-scores.js 同一組）。
export function sumBoardKeys(now = new Date()) {
  const today = now.toISOString().slice(0, 10);
  const month = today.slice(0, 7);
  return {
    alltime: 'leaderboard_sum:alltime',
    monthly: `leaderboard_sum:monthly:${month}`,
    daily: `leaderboard_sum:daily:${today}`,
  };
}

// 帳號點數紀錄（points:best）裡字卡遊戲用的 ref，不會和經文出處撞在一起。
export const cardsRef = (scope) => `cards:${scope}`;

export function normalizeScope(scope) {
  const s = typeof scope === 'string' ? scope.trim() : '';
  return s.length <= 600 && SCOPE_RE.test(s) ? s : null;
}

// 檢查上傳的成績；不合格回 { error }。
export function normalizeMatchSubmit(body) {
  const b = body || {};
  const name = typeof b.name === 'string' ? b.name.trim() : '';
  if (!name || name.length > 40) return { error: 'bad_name' };
  const score = Number(b.score);
  if (!Number.isInteger(score) || score <= 0 || score > MATCH_SCORE_MAX) return { error: 'bad_score' };
  const scope = normalizeScope(b.scope);
  if (!scope) return { error: 'bad_scope' };
  const pair = typeof b.pair === 'string' && PAIR_RE.test(b.pair) ? b.pair : '';
  return { name, score, scope, pair };
}

// 寫進三個榜（只在比自己舊紀錄高時才更新），回傳各榜是否刷新，以及寫入前
// 這個名字在歷史榜的紀錄（prevBest，帳號還沒有字卡紀錄時拿來當基準）。
// 有 pair 時同時記到全站字卡排行榜（瑞爸 2026-12-03）：累積點數＝這次比那個榜上
// 自己的舊紀錄多出來的分數（只有破紀錄才加），第一次在這段經文出現時「玩過幾段」+1。
// 每個榜刷新時，多出來的分數也加進對應的全站累積總分榜（sumBoardKeys）。
export async function submitMatchScore(redis, { name, score, scope, pair }, now = new Date()) {
  const keys = matchBoardKeys(scope, now);
  const sums = sumBoardKeys(now);
  const prevRaw = await redis.zscore(keys.alltime, name);
  const prevBest = prevRaw === null || prevRaw === undefined ? 0 : Math.max(0, Math.floor(Number(prevRaw) || 0));
  const one = async (key, ttl, sumKey) => {
    const cur = await redis.zscore(key, name);
    const had = cur !== null && cur !== undefined;
    if (had && Number(cur) >= score) return false;
    await redis.zadd(key, { score, member: name });
    if (ttl) await redis.expire(key, ttl);
    const delta = score - (had ? Math.max(0, Number(cur) || 0) : 0);
    if (delta > 0) await redis.zincrby(sumKey, delta, name);
    return true;
  };
  const sumKeys = normalizePair(pair) ? matchSumKeys(pair, now) : null;
  // 全站字卡排行榜各配對各記各的：同一個人在這段經文的「這個配對」最高分另存一份
  // （hash，欄位 <pair>|<名字>），不跟別的配對共用，加總才是對的。
  const sumOne = async (period, ttl) => {
    const bk = matchBestKey(scope, period, now);
    const field = `${pair}|${name}`;
    const prev = await redis.hget(bk, field);
    const base = prev === null || prev === undefined ? 0 : Math.max(0, Math.floor(Number(prev) || 0));
    if (score <= base) return;
    await redis.hset(bk, { [field]: score });
    await redis.zincrby(sumKeys[period].sum, score - base, name);
    if (base === 0) await redis.zincrby(sumKeys[period].n, 1, name);
    if (ttl) { await redis.expire(bk, ttl); await redis.expire(sumKeys[period].sum, ttl); await redis.expire(sumKeys[period].n, ttl); }
  };
  const [alltime, monthly, daily] = await Promise.all([
    one(keys.alltime, 0, sums.alltime),
    one(keys.monthly, MONTH_TTL_SEC, sums.monthly),
    one(keys.daily, DAY_TTL_SEC, sums.daily),
    ...(sumKeys ? [sumOne('alltime', 0), sumOne('monthly', MONTH_TTL_SEC), sumOne('daily', DAY_TTL_SEC)] : []),
  ]);
  // 語言對記最新一次的：榜上那個人的標籤跟著他最後一次刷新紀錄的玩法。
  if (pair && (alltime || monthly || daily)) await redis.hset(keys.meta, { [name]: pair });
  if (sumKeys) await redis.sadd(MATCH_PAIRS_KEY, pair);
  return { alltime, monthly, daily, prevBest };
}

// ── 全站字卡排行榜（「一起玩」頁，每一種語言配對一份榜；瑞爸 2026-12-03 裁示）──
// match_sum:<pair>／match_sum:monthly:<月>:<pair>／match_sum:daily:<日>:<pair>：累積點數；
// match_n:…：玩過幾段（第一次在某段經文／經文組上出現就 +1）；
// match_best:<scope>（月／日各有自己的）：每個人在這段經文、這個配對的最高分。
// 從上線開始累計，不回溯舊成績（瑞爸裁示）。
export const MATCH_SUM_SIZE = 50;
export const MATCH_PAIRS_KEY = 'match_pairs';
export function normalizePair(pair) {
  return typeof pair === 'string' && PAIR_RE.test(pair) ? pair : null;
}
export function matchSumKeys(pair, now = new Date()) {
  const today = now.toISOString().slice(0, 10);
  const month = today.slice(0, 7);
  return {
    alltime: { sum: `match_sum:${pair}`, n: `match_n:${pair}` },
    monthly: { sum: `match_sum:monthly:${month}:${pair}`, n: `match_n:monthly:${month}:${pair}` },
    daily: { sum: `match_sum:daily:${today}:${pair}`, n: `match_n:daily:${today}:${pair}` },
  };
}
// 這段經文、這個時間範圍的「每人每配對最高分」hash（欄位 <pair>|<名字>）。
export function matchBestKey(scope, period, now = new Date()) {
  if (period === 'alltime') return `match_best:${scope}`;
  const stamp = period === 'monthly' ? now.toISOString().slice(0, 7) : now.toISOString().slice(0, 10);
  return `match_best:${period}:${stamp}:${scope}`;
}

function pairs(elements) {
  const out = [];
  if (!elements || !elements.length) return out;
  if (typeof elements[0] === 'object') elements.forEach((el) => out.push([el.member, el.score]));
  else for (let i = 0; i < elements.length; i += 2) out.push([elements[i], elements[i + 1]]);
  return out;
}

// 讀某一種語言配對的三個榜：{ name, total, scopes }，個人代碼不上榜。
export async function readMatchGlobal(redis, pair, now = new Date()) {
  const p = normalizePair(pair);
  if (!p) return { alltime: [], monthly: [], daily: [] };
  const keys = matchSumKeys(p, now);
  const read = async (k) => {
    const els = await redis.zrange(k.sum, 0, MATCH_SUM_SIZE + 9, { rev: true, withScores: true });
    const rows = pairs(els || []).filter(([m]) => !CODE_RE.test(m)).map(([name, s]) => ({ name, total: Math.max(0, Math.floor(Number(s) || 0)), scopes: 0 }));
    if (!rows.length) return rows;
    const pl = redis.pipeline();
    rows.forEach((r) => pl.zscore(k.n, r.name));
    const ns = await pl.exec().catch(() => []);
    rows.forEach((r, i) => { r.scopes = Math.max(0, Math.floor(Number(ns[i]) || 0)); });
    return rows.slice(0, MATCH_SUM_SIZE);
  };
  const [alltime, monthly, daily] = await Promise.all([read(keys.alltime), read(keys.monthly), read(keys.daily)]);
  return { alltime, monthly, daily };
}

// 有人玩過的語言配對（榜的切換鈕用）。
export async function listMatchPairs(redis) {
  const list = await redis.smembers(MATCH_PAIRS_KEY);
  return [...new Set((list || []).filter((x) => PAIR_RE.test(x)))].sort();
}

export async function readMatchBoard(redis, scope, now = new Date()) {
  const keys = matchBoardKeys(scope, now);
  const metas = (await redis.hgetall(keys.meta)) || {};
  const top = (key) => redis.zrange(key, 0, MATCH_BOARD_SIZE + 9, { rev: true, withScores: true })
    .then((els) => pairs(els || []).filter(([m]) => !CODE_RE.test(m))
      .map(([name, s]) => ({ name, score: Number(s), mode: metas[name] || '' })).slice(0, MATCH_BOARD_SIZE));
  const [alltime, monthly, daily] = await Promise.all([top(keys.alltime), top(keys.monthly), top(keys.daily)]);
  return { alltime, monthly, daily };
}
