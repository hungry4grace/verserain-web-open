// 字卡遊戲排行榜的前端呼叫（伺服器：api/match-scores.js）。
// 排行榜和經文排行榜分開；有登入（email + sessionKey）時，伺服器也把成績記到
// 累積點數／今日得分（比照挑戰經文：只算破自己字卡紀錄的部分）。
// 回傳伺服器的 JSON（{ points } 裡有這次加了幾分、每日登入），失敗回 null。

const EMPTY = { alltime: [], monthly: [], daily: [] };

export function postMatchScore({ name, score, scope, pair, email, sessionKey }) {
  return fetch('/api/match-scores', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, score, scope, pair, ...(email && sessionKey ? { email, sessionKey } : {}) }),
  }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
}

export function fetchMatchBoard(scope) {
  return fetch(`/api/match-scores?scope=${encodeURIComponent(scope)}`)
    .then((r) => (r.ok ? r.json() : EMPTY))
    .then((d) => ({
      alltime: Array.isArray(d?.alltime) ? d.alltime : [],
      monthly: Array.isArray(d?.monthly) ? d.monthly : [],
      daily: Array.isArray(d?.daily) ? d.daily : [],
    }))
    .catch(() => EMPTY);
}

// 只有一般經文和經文組的字卡遊戲有排行榜（比賽 'duel' 沒有）。
export const hasMatchBoard = (scope) => typeof scope === 'string' && /^(v|set):\S/.test(scope);

// 全站字卡排行榜（伺服器：api/match-global.js）。沒給 pair → 有人玩過的語言配對；
// 有 pair → 那個配對的三個榜 { alltime, monthly, daily }，每列 { name, total, scopes }。
// 失敗回空，不丟例外。
export function fetchMatchGlobal(pair) {
  const url = pair ? `/api/match-global?pair=${encodeURIComponent(pair)}` : '/api/match-global';
  return fetch(url)
    .then((r) => (r.ok ? r.json() : null))
    .then((d) => {
      if (!pair) return { pairs: Array.isArray(d?.pairs) ? d.pairs : [] };
      const board = (k) => (Array.isArray(d?.[k]) ? d[k] : []);
      return { alltime: board('alltime'), monthly: board('monthly'), daily: board('daily') };
    })
    .catch(() => (pair ? EMPTY : { pairs: [] }));
}
