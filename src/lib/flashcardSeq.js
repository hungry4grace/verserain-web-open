// 字卡遊戲「先看牌、再限時配對」（自己玩的新玩法，瑞爸 2026-12-03 定案）：純函式，
// 畫面在 src/game/FlashcardSeqGame.jsx。
//
// 一局 6 組。一開始第二語言的 6 張牌全部攤開讓玩家先看（不計時）；按「開始」後，
// 主語言的牌一張一張翻開，每翻開一張，玩家從攤開的牌裡點出它的配對——
// 點對＝配對成功；點錯＝扣一顆心並扣分，可以繼續點到對為止。
// 三顆心只是顯示用的（瑞爸 2026-12-03）：扣完照樣玩到底，之後再點錯一樣扣分。
// 分數（瑞爸 2026-12-03）：起始 5000（依程度 5000／6000／7000，見 LEVELS），每過 1 秒 −100，
// 每點錯 1 次 −1000，最低 0 分。
// 提示＝直接配對這一張、時間 +10 秒（瑞爸 2026-11-27 的裁示），也就是 −1000 分。
// 「找人比賽」（對戰）這一次維持舊玩法（flashcardMatch.js），沒有改。
//
// Tests: node --test src/lib/flashcardSeq.test.mjs
import { wordText, MATCH_PAIRS, pickDistinct } from './passageWords.js';
import { shuffle, formatMs } from './flashcardMatch.js';

export const SEQ_PAIRS = MATCH_PAIRS;

export const START_SCORE = 5000;
export const SCORE_PER_SEC = 100;
export const MISS_COST = 1000;
export const HEARTS = 3;
export const HINT_PENALTY_MS = 10000;
// 配對成功後，下一張主語言的牌隔多久翻開（讓玩家看一下剛配好的一對）。
export const NEXT_OPEN_MS = 700;
// 點錯的那張牌搖多久；搖的期間同一張牌連點不算再錯一次。
export const WRONG_SHAKE_MS = 500;

// 發牌：主語言的牌（上面的，依翻開順序）和第二語言的牌（下面的，攤開的順序），兩邊各自洗牌。
// 回傳 { top, bottom }，每張牌 { key: 詞的 id, side, text, lang, strong }（strong＝詞的 Strong's 編號或 null）。
export function buildSeqBoard(words, base, pair, rng = Math.random, zhScript = 'hant') {
  const list = words || [];
  // strong：這個詞的 Strong's 編號（{ he, gr }，useBibleWords.js 附上的）——希伯來文牌配對完以後
  // 右下角的紅點要連 BibleHub（FlashcardSeqGame.jsx），兩邊的牌都帶著。
  const top = shuffle(list, rng).map((w) => ({ key: w.id, side: 'base', text: wordText(w, base, zhScript), lang: base, strong: w.strong || null }));
  const bottom = shuffle(list, rng).map((w) => ({ key: w.id, side: 'pair', text: wordText(w, pair, zhScript), lang: pair, strong: w.strong || null }));
  return { top, bottom };
}

// 現在是不是「有一張主語言的牌翻開著、還沒配對」：翻開了 openN 張、配好 matchedPairs 組。
export function awaitingAnswer(openN, matchedPairs) {
  return Number(openN) >= 1 && Number(matchedPairs) === Number(openN) - 1;
}

// 分數：ms 是從按「開始」到配完的總時間（含提示的罰秒）。
// 收據要分開列「時間」和「提示」，所以把提示的罰秒從時間裡扣回來各自算；
// 罰秒是整 10 秒，拆開算跟合起來算一樣。總分最低 0 分（floored＝被 0 分截斷過）。
// tenths＝實際被扣分的「十分之一秒」數（每滿 0.1 秒扣 10 分＝每秒 100，見 formatClock）。
// 瑞爸 2026-12-09：計時精準到十分之一秒，更刺激。
export function seqScore({ ms, misses = 0, hints = 0, level = 0 }) {
  const start = startScoreFor(level);
  const hintCount = Math.max(0, Number(hints) || 0);
  const hintCost = Math.round(hintCount * (HINT_PENALTY_MS / 1000) * SCORE_PER_SEC);
  const playMs = Math.max(0, (Number(ms) || 0) - hintCount * HINT_PENALTY_MS);
  const tenths = Math.floor(playMs / 100);
  const timeCost = tenths * (SCORE_PER_SEC / 10);
  const missCost = Math.max(0, Number(misses) || 0) * MISS_COST;
  const raw = start - timeCost - hintCost - missCost;
  return { total: Math.max(0, raw), start, playMs, tenths, timeCost, hintCost, missCost, floored: raw < 0 };
}

// 這個遊戲的時鐘：精準到十分之一秒，只顯示「已經扣分的時間」（無條件捨去）。
// 四捨五入的話，畫面出現 0:06.8、分數卻只扣了 670（6.7 秒），看起來像算錯。
export function formatClock(ms) {
  return formatMs(ms);
}

// 剩幾顆心：3 顆，每點錯 1 次少 1 顆，最少 0 顆。
export function heartsLeft(misses) {
  return Math.max(0, HEARTS - Math.max(0, Number(misses) || 0));
}

// ── 程度（瑞爸 2026-12-03）：簡易／中等／困難 ─────────────────────────
// 難易的依據是詞庫每個詞的常見度排名（rank：1＝全本聖經最常出現，所有語言共用同一份）：
// 簡易＝前 150 名、中等＝151–400 名、困難＝401 名以後。分數起點 5000／6000／7000。
// 升級（瑞爸 2026-12-03 改）：同一級「連續兩局」全對（沒點錯、沒用提示；時間不算）才升一級；
// 只要有錯就留在原級，全對的次數從頭算。不再降級——升上去的程度就一直留著。
// 每個經文組、每種語言配對各記一個程度（本機）。
export const LEVELS = [
  { tier: 0, start: 5000, maxRank: 150 },
  { tier: 1, start: 6000, maxRank: 400 },
  { tier: 2, start: 7000, maxRank: Infinity },
];
export const PERFECT_STREAK_TO_RISE = 2;

export function levelForRank(rank) {
  const r = Number(rank);
  if (!Number.isFinite(r) || r <= 0) return 1; // 沒有排名的詞當中等
  return r <= LEVELS[0].maxRank ? 0 : r <= LEVELS[1].maxRank ? 1 : 2;
}

export function clampLevel(level) {
  return Math.max(0, Math.min(LEVELS.length - 1, Math.floor(Number(level) || 0)));
}

export function startScoreFor(level) {
  return LEVELS[clampLevel(level)].start;
}

// 照程度發一局的詞：先挑這一級的詞（經文自己的優先，再來是補的常見詞），兩邊各自洗牌；
// 這一級不夠 6 個時，依序跟相鄰的級借——困難 → 中等 → 簡易；中等 → 簡易 → 困難；簡易 → 中等 → 困難
// （只玩一節經文時某一級的詞常常不夠）。卡片文字撞到的照舊跳過（pickDistinct）。
export function pickRoundForLevel(pool, fill, base, pair, rng = Math.random, zhScript = 'hant', pairs = SEQ_PAIRS, level = 0) {
  const lv = clampLevel(level);
  const order = lv === 2 ? [2, 1, 0] : lv === 1 ? [1, 0, 2] : [0, 1, 2];
  const seen = new Set();
  const candidates = [];
  const take = (list, tier) => {
    const rows = (Array.isArray(list) ? list : []).filter((w) => w && !seen.has(w.id) && levelForRank(w.rank) === tier);
    for (const w of shuffle(rows, rng)) { seen.add(w.id); candidates.push(w); }
  };
  for (const tier of order) { take(pool, tier); take(fill, tier); }
  return pickDistinct(candidates, base, pair, zhScript, pairs);
}

// 一局結束後的程度。perfectStreak＝在這一級之前已經連續幾局全對；perfect＝這一局全對（沒點錯、沒用提示）。
// change：'up'（升一級）、'half'（全對一次，再全對一次就升級）、'top'（全對但已經在最高級）、
// 'stay'（有錯，留在原級、全對次數歸零）。不會降級。
export function nextLevel(level, perfectStreak, perfect) {
  const lv = clampLevel(level);
  if (!perfect) return { level: lv, perfect: 0, change: 'stay' };
  if (lv >= LEVELS.length - 1) return { level: lv, perfect: 0, change: 'top' };
  const run = Math.max(0, Math.floor(Number(perfectStreak) || 0)) + 1;
  if (run >= PERFECT_STREAK_TO_RISE) return { level: lv + 1, perfect: 0, change: 'up' };
  return { level: lv, perfect: run, change: 'half' };
}

// ── 排行榜與本機最高分 ──────────────────────────────────────────────
// 排行榜重新起算（瑞爸 2026-12-03 裁示）：舊玩法的分數（滿分可到 6000 多）不跟新玩法
// （簡易 5000 起跳、困難 7000）放在一起比。做法是在範圍後面加一代的標記——伺服器一個範圍一組榜，
// 新標記就是新的榜，舊成績留在伺服器上但不會顯示。
export const SEQ_BOARD_TAG = '#2';
export function seqBoardScope(scope) {
  return `${scope}${SEQ_BOARD_TAG}`;
}

// 本機最高分也換新的鍵，不跟舊玩法的紀錄混在一起。{ ms, mistakes, score }
export function seqBestKey(scope, base, pair) {
  return `vr_wordcards_seq_best_${scope}_${base}>${pair}`;
}
export function loadSeqBest(storage, scope, base, pair) {
  try {
    const raw = storage?.getItem(seqBestKey(scope, base, pair));
    const v = raw ? JSON.parse(raw) : null;
    return v && Number.isFinite(v.score) ? v : null;
  } catch { return null; }
}
export function saveSeqBest(storage, scope, base, pair, rec) {
  try { storage?.setItem(seqBestKey(scope, base, pair), JSON.stringify(rec)); } catch { /* 無儲存就跳過 */ }
}
function defaultStorage() {
  try { return (typeof globalThis !== 'undefined' && globalThis.localStorage) || null; } catch { return null; }
}
export function loadSeqBestFor(scope, base, pair) { return loadSeqBest(defaultStorage(), scope, base, pair); }
export function saveSeqBestFor(scope, base, pair, rec) { saveSeqBest(defaultStorage(), scope, base, pair, rec); }

// ── 錯的詞下一局再出現（瑞爸 2026-12-03：「這一回合玩錯的字，務必在下一回合重複出現，才有加強記憶」）──
// 這一局點錯（翻開的那張主語言牌沒配對成功）或用提示配的詞，當下就記下來（本機，依「經文範圍＋主語言＋
// 第二語言」分開記；中途離開也記得）。下一局發牌時這些詞先上桌，剩下的照程度補滿；發牌後清掉，
// 這一局又錯的再記一次。
export function retryKey(scope, base, pair) {
  return `vr_wordcards_seq_retry_${scope}_${base}>${pair}`;
}
export function loadRetry(storage, scope, base, pair) {
  try {
    const v = JSON.parse(storage?.getItem(retryKey(scope, base, pair)) || '[]');
    return Array.isArray(v) ? v.filter((id) => typeof id === 'string' && id).slice(0, SEQ_PAIRS) : [];
  } catch { return []; }
}
export function saveRetry(storage, scope, base, pair, ids) {
  const list = [...new Set((Array.isArray(ids) ? ids : []).filter((id) => typeof id === 'string' && id))].slice(0, SEQ_PAIRS);
  try {
    if (list.length) storage?.setItem(retryKey(scope, base, pair), JSON.stringify(list));
    else storage?.removeItem(retryKey(scope, base, pair));
  } catch { /* 無儲存就跳過 */ }
  return list;
}
export function addRetry(storage, scope, base, pair, id) {
  return saveRetry(storage, scope, base, pair, [...loadRetry(storage, scope, base, pair), id]);
}
// 這一局的詞：要再練的詞（retryIds，在這段經文的詞或補位詞裡找得到的）先放，再接照程度選好的 round；
// 卡片文字撞到的照舊跳過，最多 pairs 個。
export function roundWithRetry(round, retryIds, pool, fill, base, pair, zhScript = 'hant', pairs = SEQ_PAIRS) {
  const byId = new Map();
  for (const w of [...(Array.isArray(pool) ? pool : []), ...(Array.isArray(fill) ? fill : [])]) if (w && w.id && !byId.has(w.id)) byId.set(w.id, w);
  const again = (Array.isArray(retryIds) ? retryIds : []).map((id) => byId.get(id)).filter(Boolean);
  if (!again.length) return Array.isArray(round) ? round : [];
  const seen = new Set();
  const ordered = [...again, ...(Array.isArray(round) ? round : [])].filter((w) => w && !seen.has(w.id) && seen.add(w.id));
  return pickDistinct(ordered, base, pair, zhScript, pairs);
}
export function loadRetryFor(scope, base, pair) { return loadRetry(defaultStorage(), scope, base, pair); }
export function saveRetryFor(scope, base, pair, ids) { return saveRetry(defaultStorage(), scope, base, pair, ids); }
export function addRetryFor(scope, base, pair, id) { return addRetry(defaultStorage(), scope, base, pair, id); }

// 程度（本機）：{ level, perfect（這一級連續全對幾局）}，依「經文範圍＋主語言＋第二語言」分開記，跟最高分一樣。
export function levelKey(scope, base, pair) {
  return `vr_wordcards_seq_level_${scope}_${base}>${pair}`;
}
// 舊的紀錄是 { level, streak（連續沒全對幾局）}：程度照留，streak 意思不同就不沿用，全對次數從 0 算。
export function parseLevel(v) {
  const run = Math.max(0, Math.floor(Number((v && v.perfect) || 0)));
  return { level: clampLevel(v && v.level), perfect: Math.min(run, PERFECT_STREAK_TO_RISE - 1) };
}
export function loadLevel(storage, scope, base, pair) {
  try {
    const raw = storage?.getItem(levelKey(scope, base, pair));
    return parseLevel(raw ? JSON.parse(raw) : null);
  } catch { return { level: 0, perfect: 0 }; }
}
export function saveLevel(storage, scope, base, pair, rec) {
  const v = parseLevel(rec);
  try { storage?.setItem(levelKey(scope, base, pair), JSON.stringify(v)); } catch { /* 無儲存就跳過 */ }
}
export function loadLevelFor(scope, base, pair) { return loadLevel(defaultStorage(), scope, base, pair); }
export function saveLevelFor(scope, base, pair, rec) { saveLevel(defaultStorage(), scope, base, pair, rec); }

// 園子的樹右下角（瑞爸 2026-12-03 裁示）：這棵樹所屬經文組的字卡程度。同一組各種語言配對取最高的那個
// （3A）；還沒玩過＝簡易（0）。沒有經文組的樹（從今日經文種下的）回 null → 不顯示（2C）。
// 鍵是 vr_wordcards_seq_level_set:<id>_<主語言>><第二語言>；主語言、第二語言的代碼不含底線，所以後綴
// 不含底線才算同一組——不然 set:foo_ 會誤吃到 set:foo_bar_zh>en。
export function bestLevelForSet(storage, setId) {
  if (!setId) return null;
  const prefix = `vr_wordcards_seq_level_set:${setId}_`;
  let best = 0;
  try {
    const n = storage?.length || 0;
    for (let i = 0; i < n; i += 1) {
      const k = storage.key(i);
      if (!k || !k.startsWith(prefix)) continue;
      if (!/^[^_>\s]+>[^_>\s]+$/.test(k.slice(prefix.length))) continue;
      try { best = Math.max(best, clampLevel(JSON.parse(storage.getItem(k))?.level)); } catch { /* 壞資料跳過 */ }
    }
  } catch { /* 無儲存就當簡易 */ }
  return best;
}

// ── 從園子的樹玩字卡（瑞爸 2026-12-03：「我玩了這一節經文的字卡遊戲，已經達到中等，可是這棵樹還是綠色」）──
// 以前從樹點「挑戰這節經文」→ 字卡，範圍是單節 v:<出處>，程度記在那一節，樹（看所屬經文組的程度）不會變。
// 現在這種遊戲帶 levelScope＝所屬經文組（set:<id>）：程度讀寫都用它，排行榜範圍不變（還是 v:<出處>#2）。
export function levelScopeFor(game) {
  return (game && game.levelScope) || (game && game.scope) || '';
}
// 經文組還沒有這種語言的程度紀錄、但這一節以前玩過 → 把那一節的程度搬過來一次（只搬一次、不覆蓋），
// 玩家已經達到的程度不會因為換了記法而不見。
export function adoptVerseLevel(storage, verseScope, setScope, base, pair) {
  if (!storage || !setScope || !verseScope || setScope === verseScope) return false;
  try {
    const sk = levelKey(setScope, base, pair);
    if (storage.getItem(sk)) return false;
    const raw = storage.getItem(levelKey(verseScope, base, pair));
    if (!raw) return false;
    storage.setItem(sk, JSON.stringify(parseLevel(JSON.parse(raw))));
    return true;
  } catch { return false; }
}
export function loadLevelAdopting(storage, verseScope, setScope, base, pair) {
  adoptVerseLevel(storage, verseScope, setScope, base, pair);
  return loadLevel(storage, setScope, base, pair);
}
// 從分享連結進來（瑞爸 2026-12-10）：一律從簡易開始——連結不帶程度，但程度記在這台裝置上，
// 同一台裝置換帳號或自己點自己的連結，原本會直接接著打困難。
// startEasy：這一局開始時用的程度（從連結進來＝簡易，否則＝本機記的）。
export function startLevelFor(startEasy, stored) {
  return startEasy ? { level: 0, perfect: 0 } : parseLevel(stored);
}
// 結算後要不要寫回本機：不會降級，所以從簡易重打、還沒追上本機原本的程度時不寫（本機的程度不動）；
// 追上了（同一級以上）才寫。平常的局 before 就是本機的程度，after 只升不降，所以一定寫。
export function shouldSaveLevel(stored, after) {
  return clampLevel(after && after.level) >= parseLevel(stored).level;
}
export function loadLevelAdoptingFor(verseScope, setScope, base, pair) { return loadLevelAdopting(defaultStorage(), verseScope, setScope, base, pair); }
