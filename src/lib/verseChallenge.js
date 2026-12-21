// 經文雨／九宮格的挑戰連結（統一結算頁第二階段，瑞爸 2026-12-20）——和字卡挑戰同一套：
//   分享出去  /vc?set=<id>&mode=square|rain&level=3&version=cuv[&score=2674]&lang=…&ref=…&t=…
//             （api/verse-challenge-link.js：LINE 預覽卡）
//   App 裡    /?vchal=<id>&mode=…&level=…&version=…&lang=…&ref=…
// <id> 是那一節存成的小經文組（cards-<雜湊>，lib/wordCardShare.js 的 wordCardShareSet）。
// 對方打開：先登入，再直接進同一節、同一模式、同一難度；超越了伺服器就通知分享的人（api/_lib/verseChallenge.js）。
// 經文雨和九宮格分開比；遮字、語音模式沒有挑戰連結（分享一般邀請連結）。
//
// Tests: node --test src/lib/verseChallenge.test.mjs
import { wordCardShareSet } from './wordCardShare.js';

const ID_RE = /^[^\s/?#&]{1,120}$/;
const CODE_RE = /^[A-HJ-NP-Za-km-z2-9]{10}$/;
const VERSION_RE = /^[a-z0-9][a-z0-9_-]{0,23}$/i;
const PENDING_KEY = 'verserain_pending_verse_challenge';

// playMode → 'square' | 'rain'；其他模式（遮字、語音）回 ''＝沒有挑戰連結。
export function challengeKind(playMode) {
  const m = String(playMode || '');
  if (m.startsWith('square')) return 'square';
  if (m.startsWith('rain')) return 'rain';
  return '';
}

// 'square' | 'rain' → 開局用的 playMode。
export const playModeForKind = (kind) => (kind === 'square' ? 'square_solo' : 'rain_solo');

// 這一節要存到 /share-set 的小經文組（同一節、同一個版本永遠是同一個 id）。
export function verseChallengeSet(verse, version) {
  if (!verse?.reference || !verse?.text) return null;
  return wordCardShareSet({ scope: `v:${verse.reference}`, title: verse.reference, verses: [verse], textVersion: version || '' });
}

// 分享連結的參數（給 buildPublicShareUrl('/vc', …)）。
export function verseChallengeParams({ set, kind, level = 0, version, score = 0, ref }) {
  return {
    set: set.id, mode: kind, level: Math.max(0, Math.min(3, Number(level) || 0)), version,
    ...(score > 0 ? { score } : {}), ...(CODE_RE.test(String(ref || '')) ? { ref } : {}),
  };
}

// 網址 → { setId, kind, level, version[, ref, lang] }；不是經文挑戰連結回 null。
export function parseVerseChallengeLink(search) {
  const p = new URLSearchParams(search || '');
  const setId = p.get('vchal') || '';
  const kind = p.get('mode') || '';
  if (!ID_RE.test(setId) || !['square', 'rain'].includes(kind)) return null;
  const level = p.get('level') || '';
  const version = p.get('version') || '';
  const ref = p.get('ref') || '';
  const lang = p.get('lang') || '';
  return {
    setId, kind, level: /^[0-3]$/.test(level) ? Number(level) : 0, version: VERSION_RE.test(version) ? version : '',
    ...(CODE_RE.test(ref) ? { ref } : {}), ...(/^[a-z]{2,5}$/.test(lang) ? { lang } : {}),
  };
}

// 接受挑戰要先登入：LINE 登入會整頁跳走、回來時網址只剩 /，所以把還沒打開的連結記在 sessionStorage。
export function takeVerseChallengeLink(search, storage) {
  const fromUrl = parseVerseChallengeLink(search);
  try {
    if (fromUrl) storage?.setItem(PENDING_KEY, String(search));
    return fromUrl || parseVerseChallengeLink(storage?.getItem(PENDING_KEY) || '');
  } catch {
    return fromUrl;
  }
}

export function forgetVerseChallengeLink(storage) {
  try { storage?.removeItem(PENDING_KEY); } catch { /* ignore */ }
}

// 挑戰者 { name, best }（這一節、這種模式）；查不到回 { name: null, best: 0 }。
export function fetchVerseChallenger({ code, verseRef, kind }) {
  const q = new URLSearchParams({ code, verseRef, mode: kind });
  return fetch(`/api/verse-challenge?${q}`)
    .then((r) => (r.ok ? r.json() : null))
    .then((d) => ({ name: d?.name ? String(d.name) : null, best: Math.max(0, Number(d?.best) || 0) }))
    .catch(() => ({ name: null, best: 0 }));
}

// { beaten, notified, name, best, score } 或 null（連不上）。
export function reportVerseBeat(body) {
  return fetch('/api/verse-challenge', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
}

// 這一局算不算這個挑戰：同一節、同一種模式。
export const matchesVerseChallenge = (challenge, verseRef, playMode) => !!challenge?.name
  && challenge.verseRef === verseRef && challenge.kind === challengeKind(playMode);

// 收件匣「再戰一次」的連結只接受站內的經文挑戰連結。
export const isVerseRematchPath = (url) => typeof url === 'string' && /^\/\?vchal=[^\s/?#&]+&mode=(square|rain)\b/.test(url);
