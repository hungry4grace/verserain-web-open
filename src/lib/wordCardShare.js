// 分享字卡遊戲（瑞爸 2026-12-09）：對方點開連結，就是同一段經文、同樣兩種語言，牌已經發好。
//   分享出去  /wc?set=<id>&pair=he&version=cuv[&score=4300]&lang=…&ref=…  （api/word-card-link.js：LINE 預覽）
//   App 裡    /?cards=<id>&pair=he&version=cuv&lang=…&ref=…
// 經文組的局：<id> 就是經文組 id。單節的局（挑戰視窗、聆聽、園子）：把那一節存成一個只給連結用的
// 小經文組，id 是 cards-<雜湊>，同一節同一個版本永遠是同一個 id。
// 牌仍照各人自己的程度發，不是同一副牌。
//
// Tests: node --test src/lib/wordCardShare.test.mjs
import { WORD_LANGS, cardBaseForVersion } from './passageWords.js';

const VERSE_SET_PREFIX = 'cards-';
const ID_RE = /^[^\s/?#&]{1,120}$/;

// 兩個 32 位元 FNV-1a 接起來 → 16 位十六進位。只是拿來當 id，不是安全用途。
function hash16(text) {
  const run = (seed) => {
    let h = seed;
    for (let i = 0; i < text.length; i += 1) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193) >>> 0;
    return h.toString(16).padStart(8, '0');
  };
  return run(0x811c9dc5) + run(0x1234567);
}

// 這一局要存到 /share-set 的經文組。findSet(id)：找完整的經文組（有標題、背景）。
export function wordCardShareSet(game, findSet = () => null) {
  const scope = String(game?.scope || '');
  if (scope.startsWith('set:')) {
    const id = scope.slice(4);
    return findSet(id) || { id, title: game.title || '', language: game.textVersion || '', verses: game.verses || [] };
  }
  const verses = (game?.verses || []).map((v) => ({
    reference: v.reference, text: v.text, ...(v.refKey ? { refKey: v.refKey } : {}),
  }));
  if (!verses.length) return null;
  const id = VERSE_SET_PREFIX + hash16(JSON.stringify([game.textVersion || '', verses]));
  return { id, title: game.title || verses[0].reference || '', language: game.textVersion || '', verses };
}

// 排行榜的範圍：和分享的人玩的那一局同一個，兩個人才會在同一張榜上。
export function scopeForSharedSet(set) {
  return String(set.id).startsWith(VERSE_SET_PREFIX)
    ? 'v:' + (set.verses || []).map((v) => v.reference).join('|')
    : 'set:' + set.id;
}

// 每次分享一個新的網址（瑞爸 2026-12-20）：LINE 依網址快取連結預覽卡，同一局、同一個分數分享兩次網址
// 完全一樣，就會一直看到第一次抓的舊預覽（例如改成「大衛 拿了…」之後還是「我拿了…」）。
// 加一個分享時間 t，每次都是新網址；伺服器和 App 都不看它。
export const shareStamp = (now = Date.now()) => Math.floor(now / 1000).toString(36);

// 分享時不附自己的成績（瑞爸 2026-12-10：分享視窗的「分享我的成績」關掉）：把 score 拿掉，
// 對方的預覽就變成「一起來玩字卡遊戲！」。
export function shareUrlWithoutScore(url) {
  try {
    const u = new URL(url);
    u.searchParams.delete('score');
    return u.toString();
  } catch {
    return url;
  }
}

// 網址 → { setId, pair, version[, ref, lang] }；不是字卡連結回 null。看不懂的語言、版本當作沒給。
// ref：分享的人的個人代碼（字卡挑戰：超越他就通知他，lib/wordCardChallenge.js）；lang：分享時的介面語言。
const CODE_RE = /^[A-HJ-NP-Za-km-z2-9]{10}$/;
export function parseWordCardLink(search) {
  const p = new URLSearchParams(search || '');
  const setId = p.get('cards') || '';
  if (!ID_RE.test(setId)) return null;
  const pair = p.get('pair') || '';
  const version = p.get('version') || '';
  const ref = p.get('ref') || '';
  const lang = p.get('lang') || '';
  return {
    setId, pair: WORD_LANGS.includes(pair) || pair === 'el' ? pair : '', version: cardBaseForVersion(version) ? version : '',
    ...(CODE_RE.test(ref) ? { ref } : {}), ...(/^[a-z]{2,5}$/.test(lang) ? { lang } : {}),
  };
}

// 接受挑戰要先登入（瑞爸 2026-12-20：沒登入就玩，沒留下紀錄）。LINE 登入會整頁跳走、回來時網址只剩 /，
// 所以把還沒打開的連結記在 sessionStorage（同一個分頁才有），登入回來接著發牌。
const PENDING_KEY = 'verserain_pending_card_link';

// 網址有字卡連結 → 記下來並回傳；沒有 → 看看有沒有登入前記下的。
export function takeWordCardLink(search, storage) {
  const fromUrl = parseWordCardLink(search);
  try {
    if (fromUrl) storage?.setItem(PENDING_KEY, String(search));
    return fromUrl || parseWordCardLink(storage?.getItem(PENDING_KEY) || '');
  } catch {
    return fromUrl;
  }
}

export function forgetWordCardLink(storage) {
  try { storage?.removeItem(PENDING_KEY); } catch { /* ignore */ }
}

// 先用公開的經文組（作者最新的內容），沒有再用分享時存的那一份。都沒有回 null（太大的內建經文組
// 存不進 /share-set，App 再到自己的經文組裡找）。
export async function fetchSharedCardSet(id, { host, timeoutMs = 6000, fetchJson = (u) => fetch(u, { signal: AbortSignal.timeout(timeoutMs) }).then((r) => (r.ok ? r.json() : null)) }) {
  const q = encodeURIComponent(id);
  const get = (url, pick) => Promise.resolve().then(() => fetchJson(url)).then(pick).catch(() => null);
  const [published, shared] = await Promise.all([
    id.startsWith(VERSE_SET_PREFIX) ? null : get(`${host}/custom-sets/get?ids=${q}`, (d) => d?.sets?.[0]),
    get(`${host}/share-set?id=${q}`, (d) => d?.set),
  ]);
  return [published, shared].find((s) => s?.id === id && s.verses?.length) || null;
}
