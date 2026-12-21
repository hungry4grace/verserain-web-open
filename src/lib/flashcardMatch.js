// 字卡遊戲（翻牌配對）的核心邏輯：純函式，畫面在 src/game/FlashcardSeqGame.jsx。
// 一局固定 6 組（12 張牌，直式 3 欄 × 4 列）。每組 = 詞庫裡的一個詞
// （src/data/bibleWords.js），出兩張牌：一張主語言、一張第二語言。主語言的牌在上面兩行、
// 第二語言的在下面兩行，各自洗牌後蓋著；
// 翻兩張，同一個詞的一主一配 → 配對成功；沒配到 → 前一張蓋回去、後翻的那張留著繼續配
// （瑞爸 2026-12-02）。詞從「這一段經文」挑（src/lib/passageWords.js）。
//
// Tests: node --test src/lib/flashcardMatch.test.mjs
import { wordText } from './passageWords.js';

// 洗牌（Fisher–Yates）。rng 可注入，測試用。
export function shuffle(arr, rng = Math.random) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// 蓋著的牌背面寫的語言名（瑞爸 2026-12-02）：用該語言自己的名稱（中文、English、日本語…），
// 不跟著介面語言翻譯——同一桌的兩種語言一眼就看得出不同（介面翻譯的「中文／英文」只差一個字，
// 縮小後更難分），也順便預告翻開來是哪一種文字。牌的 lang 來自 buildDeck：
// WORD_LANGS（zh en he）＋ EXTRA_CARD_LANGS（passageWords.js）。
export const CARD_LANG_TAG = {
  zh: '中文', en: 'English', he: 'עברית', ja: '日本語', ko: '한국어',
  es: 'Español', id: 'Bahasa Indonesia', ms: 'Bahasa Melayu', de: 'Deutsch', fr: 'Français',
  pt: 'Português', fa: 'فارسی', ar: 'العربية', tr: 'Türkçe', ru: 'Русский',
  hi: 'हिन्दी', my: 'မြန်မာ', vi: 'Tiếng Việt',
  el: 'Ελληνικά',
};
// 沒列到的語言之後新增卻忘了補：直接顯示代碼，不會變空白（測試會擋下來）。
export function cardLangTag(code) {
  return CARD_LANG_TAG[code] || String(code || '');
}

// 組牌：每個詞兩張（side 'base' 主語言、'pair' 第二語言）。主語言的牌全部排在前面、
// 第二語言的排在後面，兩邊各自洗牌——3 欄 × 4 列時，上面兩行都是主語言、下面兩行
// 都是第二語言，比較容易對（瑞爸 2026-11-27）。
// 回傳 [{ key: 詞的 id, side, text, lang }]。
export function buildDeck(words, base, pair, rng = Math.random, zhScript = 'hant') {
  const list = words || [];
  const baseCards = list.map((w) => ({ key: w.id, side: 'base', text: wordText(w, base, zhScript), lang: base }));
  const pairCards = list.map((w) => ({ key: w.id, side: 'pair', text: wordText(w, pair, zhScript), lang: pair }));
  return [...shuffle(baseCards, rng), ...shuffle(pairCards, rng)];
}

// 兩張翻開的牌是否配對（同一個詞、一主一配）。
export function isMatch(a, b) {
  return !!a && !!b && a.key === b.key && a.side !== b.side;
}

// 提示（瑞爸 2026-11-27）：翻開一張還沒配對的牌時，按「提示」幫忙翻開它的另一半，
// 但時間加 10 秒。回傳那張牌的 index；不能用提示（沒翻牌、已翻兩張、牌已配對）時回傳 -1。
export const HINT_PENALTY_MS = 10000;
export function hintTarget(deck, flipped, matched = []) {
  if (!Array.isArray(deck) || !Array.isArray(flipped) || flipped.length !== 1) return -1;
  const open = flipped[0];
  if (matched.includes(open) || !deck[open]) return -1;
  return deck.findIndex((c, j) => j !== open && !matched.includes(j) && isMatch(deck[open], c));
}

// ── 回味時刻的複習（瑞爸 2026-12-13）────────────────────────────────────
// 全部配對完成後，點任何一張牌：先唸這張，它的配對（同一個詞、另一邊的牌）跳一下、接著唸，
// 讓玩家把兩種語言的關係再看一次、再聽一次。cards 是整副牌（單人版＝上半接下半），
// i 是點下去那張的位置。
// 回傳 { tapped, mate, mateIndex, speak }：speak＝要依序朗讀的牌（點的先、配對的後）。
// speakOn 傳 false（朗讀關掉、或這台裝置不能唸）時 speak 是空的——畫面照樣跳一下。
// 沒有那張牌、或找不到它的配對，回傳 null（呼叫的那邊就什麼都不做）。
export function reviewPair(cards, i, speakOn = true) {
  const tapped = cards?.[i];
  if (!tapped) return null;
  const mateIndex = cards.findIndex((c, k) => k !== i && isMatch(tapped, c));
  if (mateIndex < 0) return null;
  const mate = cards[mateIndex];
  return { tapped, mate, mateIndex, speak: speakOn ? [tapped, mate] : [] };
}
// 一張牌的身分：同一組的兩張 key 相同，要加上 side 才分得出是哪一邊（畫面用它找要跳的那張）。
export function reviewId(card) {
  return `${card?.side}:${card?.key}`;
}
// 動畫時間（flashcardMatch.css 的 mg-hop／mg-press）。關掉朗讀時，配對的牌點下去等一下下就跳。
export const REVIEW_HOP_MS = 700;
export const REVIEW_PRESS_MS = 350;
export const REVIEW_SILENT_HOP_DELAY_MS = 350;

// 這一局要不要算希伯來文倍率：主語言或第二語言任一邊是希伯來文就算。
export function scoringLang(pair, base) {
  return (pair === 'he' || base === 'he') ? 'he' : pair;
}

// ── 計分（瑞爸 2026-11-24 裁示 1A/2A/3A/4A/5A）────────────────────────
// 總分 = 基礎分(含連擊) × 準確率 × 難度倍率 + 時間獎金 + 完美獎勵，
// 與九宮格同一計分家族（過程分×倍率＋時間獎金＋flawless）。
// 每對基礎 300（1A）；時間獎金每快 1 秒 +50（2A）；希伯來文 ×1.2（3A）；
// 連擊每連一對 +10% 封頂 ×2（4A）；目標時間按組數「平方」——記憶負荷
// 超線性，12 組難度是 6 組的 4 倍（5A）：15/60/135/240 秒。

export const PAIR_BASE = 300;
export const TIME_BONUS_PER_SEC = 50;
export const FLAWLESS_BONUS = 500;
export const LANG_MULT = { he: 1.2, en: 1 };
export const DIFFICULTY_MULT = { 3: 1, 6: 1.5, 9: 2, 12: 2.5 }; // 現在固定 6 組 → ×1.5

// 目標時間（秒）：pairs² × 5/3，湊成整數表。3→15、6→60、9→135、12→240。
export function targetSeconds(pairs) {
  const exact = (Number(pairs) ** 2) * 5 / 3;
  return { 3: 15, 6: 60, 9: 135, 12: 240 }[Number(pairs)] || Math.round(exact);
}

export function difficultyMultiplier(pairs, lang) {
  return (DIFFICULTY_MULT[Number(pairs)] || 1) * (LANG_MULT[lang] || 1);
}

// 準確率 0–1：正確翻牌 ÷ 總翻牌（翻錯稀釋，不倒扣）。
// 沒配到時前一張蓋回去、後翻的那張留著繼續配（瑞爸 2026-12-02），所以一次「翻錯」
// 只多翻 1 張牌（留著的那張會再拿去配），分母是 2×pairs + mistakes。
export function accuracy(pairs, mistakes) {
  const hits = 2 * Number(pairs);
  const missFlips = Math.max(0, Number(mistakes) || 0);
  return hits / (hits + missFlips);
}

// 連擊倍率：第 1 對 ×1.0、每多連一對 +0.1，封頂 ×2.0。
export function streakMultiplier(streak) {
  return Math.min(2, 1 + 0.1 * Math.max(0, Number(streak) - 1));
}

// 時間獎金：比目標每快 0.1 秒 +5（＝每秒 +50），慢了不罰（0）。
// 瑞爸 2026-12-09：計時精準到十分之一秒，更刺激。
export function fasterTenths(pairs, ms) {
  return Math.max(0, Math.floor((targetSeconds(pairs) * 1000 - (Number(ms) || 0)) / 100));
}
export function timeBonus(pairs, ms) {
  return fasterTenths(pairs, ms) * (TIME_BONUS_PER_SEC / 10);
}

// 結算：baseWithStreak = 遊戲中即時累計的基礎分（每對 300×當時連擊倍率）。
export function computeScore({ pairs, lang, ms, mistakes, baseWithStreak }) {
  const acc = accuracy(pairs, mistakes);
  const mult = difficultyMultiplier(pairs, lang);
  const tb = timeBonus(pairs, ms);
  const flawless = (Number(mistakes) || 0) === 0 ? FLAWLESS_BONUS : 0;
  const total = Math.round(baseWithStreak * acc * mult) + tb + flawless;
  return { total, acc, mult, tb, flawless };
}

// 測試輔助：零失誤全連的理想基礎分 = 300 × Σ streakMultiplier(1..pairs)。
export function baseScoreForRun(pairs) {
  let sum = 0;
  for (let s = 1; s <= Number(pairs); s += 1) sum += PAIR_BASE * streakMultiplier(s);
  return sum;
}

// ── 音效（WebAudio 現場合成，不載入音檔）──────────────────────────────
let ac = null;
function ctx() {
  if (typeof window === 'undefined') return null;
  if (!ac) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ac = new AC();
  }
  if (ac.state === 'suspended') ac.resume().catch(() => {});
  return ac;
}
function tone(freq, at, dur, vol, type = 'sine') {
  const c = ctx();
  if (!c) return;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.value = freq;
  g.gain.setValueAtTime(0.0001, c.currentTime + at);
  g.gain.exponentialRampToValueAtTime(vol, c.currentTime + at + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + at + dur);
  o.connect(g).connect(c.destination);
  o.start(c.currentTime + at);
  o.stop(c.currentTime + at + dur + 0.05);
}
// 配對成功：輕快的「叮咚」。
export function playMatchSound() { tone(880, 0, 0.12, 0.18, 'triangle'); tone(1318.5, 0.09, 0.22, 0.16, 'triangle'); }
// 翻錯：低低的「噗」，不嚇人。
export function playMissSound() { tone(196, 0, 0.16, 0.12, 'sine'); }
// 全部完成：小號勝利琶音。
export function playWinSound() {
  [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, i * 0.12, 0.3, 0.16, 'triangle'));
}

// 最佳成績（本機）：{ms, mistakes, score}。依「經文範圍（經文組 id 或單節出處）＋主語言＋
// 第二語言」分開記。loadBestFor/saveBestFor 把 storage 包在函式裡，組件 render 不直接碰
// window.localStorage（react-hooks/purity）；時間同理用 nowMs()。
export function bestKey(scope, base, pair) {
  return `vr_wordcards_best_${scope}_${base}>${pair}`;
}
export function loadBest(storage, scope, base, pair) {
  try {
    const raw = storage?.getItem(bestKey(scope, base, pair));
    const v = raw ? JSON.parse(raw) : null;
    return v && Number.isFinite(v.score) ? v : null;
  } catch { return null; }
}
export function saveBest(storage, scope, base, pair, rec) {
  try { storage?.setItem(bestKey(scope, base, pair), JSON.stringify(rec)); } catch { /* 無儲存就跳過 */ }
}
function defaultStorage() {
  try { return (typeof globalThis !== 'undefined' && globalThis.localStorage) || null; } catch { return null; }
}
export function loadBestFor(scope, base, pair) { return loadBest(defaultStorage(), scope, base, pair); }
export function saveBestFor(scope, base, pair, rec) { saveBest(defaultStorage(), scope, base, pair, rec); }
export function nowMs() { return Date.now(); }

// 分:秒.十分之一秒（無條件捨去到 0.1 秒，跟時間獎金對得起來）：5400 → '0:05.4'。
export function formatMs(ms) {
  const tenths = Math.floor(Math.max(0, Number(ms) || 0) / 100);
  const s = Math.floor(tenths / 10);
  const m = Math.floor(s / 60);
  return `${m}:${String(s % 60).padStart(2, '0')}.${tenths % 10}`;
}

// ── 最後一對自動翻開（瑞爸 2026-11-26 裁示：只剩兩組時配對成功，最後一組直接翻開——
//    不必再選，速度更快、分數更高）────────────────────────────────────────
// 還沒配對的牌的 index（依牌堆順序）。matched = 已配對的牌 index。
export function unmatchedIndexes(deck, matched) {
  const done = new Set(matched || []);
  return (deck || []).map((_, i) => i).filter((i) => !done.has(i));
}

// 玩家配對成功後，剩下的是不是「剛好一對」＝該自動翻開。
export function isLastPairLeft(deck, matched) {
  const rest = unmatchedIndexes(deck, matched);
  return rest.length === 2 && isMatch(deck[rest[0]], deck[rest[1]]);
}

// 自動翻開前等一下下：讓剛配好的一對先翻好，最後一對再跟著翻開。
export const AUTO_REVEAL_MS = 450;

// ── 慶祝特效（瑞爸 2026-11-26 裁示）─────────────────────────────────────
// 與九宮格過關同一套 canvas-confetti：全部配完（最後一對自動翻開）放「歡呼火花」，
// 破紀錄（新高）放煙火。confetti 由 UI 注入（FlashcardSeqGame.jsx），這裡是純邏輯、
// node 測試跑得動；傳進來不是函式就安靜跳過，不影響遊戲。
// 綵紙顏色不寫在這裡（CLEAN_FILES：色碼只放 CSS）——由 UI 從 flashcardMatch.css 的
// --fc-spark-1…4 讀出來傳進 colors；空陣列就套件用預設色。
// 綵紙畫布的層級：字卡配對面板 z-index 1900，綵紙要疊在面板上方。
export const CHEER_Z_INDEX = 2100;

// 歡呼火花：牌桌中央往上一束綵紙。回傳 true＝有放。
export function cheerBurst(confetti, colors = [], origin = { x: 0.5, y: 0.6 }) {
  if (typeof confetti !== 'function') return false;
  try {
    confetti({
      particleCount: 40, spread: 80, startVelocity: 30, ticks: 130, origin, zIndex: CHEER_Z_INDEX,
      ...(colors.length ? { colors } : {}),
    });
    return true;
  } catch { return false; }
}

// 煙火（破紀錄）：左右兩側連發 duration 毫秒、每 10 畫格放一聲煙火音——
// 與 App.jsx 的 triggerFireworks 同一套參數。排程（預設 requestAnimationFrame）、
// 時鐘都可注入，測試用假的。回傳「提前收掉」的函式（卸載、重跑時呼叫）。
export function fireworks(confetti, sound, colors = [], opts = {}) {
  const {
    duration = 2000,
    now = () => Date.now(),
    schedule = (fn) => requestAnimationFrame(fn),
    cancel = (id) => cancelAnimationFrame(id),
  } = opts;
  if (typeof confetti !== 'function') return () => {};
  const tint = colors.length ? { colors } : {};
  const end = now() + duration;
  let tick = 0;
  let id = null;
  let stopped = false;
  const frame = () => {
    if (stopped) return;
    if (tick % 10 === 0 && typeof sound === 'function') {
      try { sound(); } catch { /* 音效失敗不影響畫面 */ }
    }
    tick += 1;
    confetti({ particleCount: 5, angle: 60, spread: 55, origin: { x: 0 }, zIndex: CHEER_Z_INDEX, ...tint });
    confetti({ particleCount: 5, angle: 120, spread: 55, origin: { x: 1 }, zIndex: CHEER_Z_INDEX, ...tint });
    if (now() < end) id = schedule(frame);
    else id = null;
  };
  id = schedule(frame);
  return () => { stopped = true; if (id !== null) cancel(id); };
}
