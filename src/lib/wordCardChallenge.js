// 字卡挑戰的前端呼叫（伺服器：api/word-card-challenge.js、api/_lib/wordCardChallenge.js）。
// 從別人分享的連結（ref＝挑戰者的代碼）進來：開局時查挑戰者在這段經文的最高分；
// 玩完、成績上榜後，超越了就請伺服器通知挑戰者（伺服器自己再對一次排行榜）。

// 挑戰者 { name, best }；查不到回 { name: null, best: 0 }。
export function fetchChallenger({ code, scope }) {
  const q = new URLSearchParams({ code, scope });
  return fetch(`/api/word-card-challenge?${q}`)
    .then((r) => (r.ok ? r.json() : null))
    .then((d) => ({ name: d?.name ? String(d.name) : null, best: Math.max(0, Number(d?.best) || 0) }))
    .catch(() => ({ name: null, best: 0 }));
}

// { beaten, notified, name, best, score } 或 null（連不上）。
export function reportChallengeBeat(body) {
  return fetch('/api/word-card-challenge', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
}

// 這一局要不要請伺服器通知：有挑戰對象、他有分數、這一局超越了。
export const beatsChallenge = (challenge, score) => !!challenge?.name && challenge.best > 0 && Number(score) > challenge.best;

// 收件匣「再戰一次」的連結只接受站內的字卡連結。
export const isRematchPath = (url) => typeof url === 'string' && /^\/\?cards=[^\s/?#&]/.test(url);
