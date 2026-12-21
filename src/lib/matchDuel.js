// 字卡遊戲「找人一起比賽」的資料邏輯（邀人對戰的遊戲模式 match_solo）。
// 純函式；畫面在 src/game/FlashcardSeqGame.jsx（duel prop）與
// src/pages/MultiplayerPage.jsx（房主選第二語言、回合數）。
//
// 運作方式：房主只把「設定」放進房間的 campaignQueue——每一版一個項目：這段經文的
// 詞（詞庫 id）、第二語言、版數、洗牌種子。每個玩家在自己的裝置上，用同一個種子、
// 自己的聖經版本當主語言（和合本 → 中文、KJV/ESV/NIV → 英文、希伯來文 → 希伯來文；
// 其他版本 → 中文），各自產生同一副牌：同樣的詞、同樣的位置，只是文字換成自己的語言。
// 分數沿用現有 *_solo 的 PLAYER_PROGRESS／PLAYER_FINISHED_VERSE／PLAYER_FINISHED_ALL
// 回報；多人伺服器不用改（它把 campaignQueue 原樣轉送）。
//
// Tests: node --test src/lib/matchDuel.test.mjs
import { shuffle } from './flashcardMatch.js';
import { buildSeqBoard } from './flashcardSeq.js';
import { MATCH_PAIRS, WORD_LANGS, baseLangForVersion, plainHebrew, wordText, zhScriptForVersion } from './passageWords.js';

export const MATCH_DUEL_MODE = 'match_solo';
// 一場比賽可選的回合數（每回合重新洗牌，總分排名）。
export const DUEL_BOARD_OPTIONS = [1, 2, 3, 5];
// 第二語言可以選的：中英希，加上希臘文（瑞爸 2026-12-13；牌面是 Strong's 字典形式 w.el）。
// 主語言（base）還是只有中英希：希臘文版本的玩家在對戰裡主語言用中文。
export const DUEL_LANGS = [...WORD_LANGS, 'el'];

// 我的主語言：跟著我的聖經版本；字卡不支援的版本用中文。
export function duelBaseFor(version) {
  return baseLangForVersion(version) || 'zh';
}

// 我實際的第二語言：房主選的那個；剛好等於我的主語言時換一個（同一種語言配不成對）。
export function duelPairLang(lang, base = 'zh') {
  if (!DUEL_LANGS.includes(lang) || !WORD_LANGS.includes(base)) return '';
  if (lang !== base) return lang;
  return base === 'zh' ? 'en' : 'zh';
}

// 字卡的語言名稱（挑戰視窗、字卡遊戲、排行榜共用）。每個都寫成 t('…', '…')，
// check:i18n 才看得到、才會要求每種介面語言都有翻譯。
export function langName(code, t) {
  switch (code) {
    case 'zh': return t('中文', 'Chinese');
    case 'en': return t('英文', 'English');
    case 'he': return t('希伯來文', 'Hebrew');
    case 'ja': return t('日文', 'Japanese');
    case 'ko': return t('韓文', 'Korean');
    case 'es': return t('西班牙文', 'Spanish');
    case 'id': return t('印尼文', 'Indonesian');
    case 'ms': return t('馬來文', 'Malay');
    case 'de': return t('德文', 'German');
    case 'fr': return t('法文', 'French');
    case 'pt': return t('葡萄牙文', 'Portuguese');
    case 'fa': return t('波斯文', 'Persian');
    case 'ar': return t('阿拉伯文', 'Arabic');
    case 'tr': return t('土耳其文', 'Turkish');
    case 'ru': return t('俄文', 'Russian');
    case 'hi': return t('印地文', 'Hindi');
    case 'my': return t('緬甸文', 'Burmese');
    case 'vi': return t('越南文', 'Vietnamese');
    case 'el': return t('希臘文', 'Greek');
    default: return String(code || '');
  }
}
export const cardLangName = langName;

// 兩個詞「相撞」＝三種語言裡任何一種卡片文字相同。相撞的詞不能同時上桌：用那個
// 語言的玩家會看到兩張一樣的牌，卻只有一張配得成。
function cardKeys(w) {
  return [wordText(w, 'zh', 'hant'), wordText(w, 'zh', 'hans'), String(w.en || '').toLowerCase(), plainHebrew(w.he).replace(/\s+/g, ''), String(w.el || '').toLowerCase()];
}
function collides(a, b) {
  const ka = cardKeys(a);
  const kb = cardKeys(b);
  return ka.some((x, i) => x && x === kb[i]) || (ka[0] && ka[0] === kb[1]) || (ka[1] && ka[1] === kb[0]);
}

// 把詞分成「相撞組」（遞移閉包）。一組最多出一個詞，所以組數＝最多能出幾組，
// 而且每個主語言的人都一樣。
export function duelGroups(pool) {
  const words = (Array.isArray(pool) ? pool : []).filter(Boolean);
  const parent = words.map((_, i) => i);
  const find = (i) => { while (parent[i] !== i) i = parent[i]; return i; };
  for (let i = 0; i < words.length; i += 1) {
    for (let j = i + 1; j < words.length; j += 1) {
      if (collides(words[i], words[j])) parent[find(i)] = find(j);
    }
  }
  const groups = new Map();
  words.forEach((w, i) => {
    const r = find(i);
    if (!groups.has(r)) groups.set(r, []);
    groups.get(r).push(w);
  });
  return [...groups.values()];
}

export function duelCapacity(pool) {
  return duelGroups(pool).length;
}

// 選這一回合的 6 個詞：每個相撞組最多一個，順序由種子決定。同樣的種子 → 同樣的詞。
// fill＝經文的詞不夠 6 組時拿來補的常見詞：經文的詞一定先上桌，不夠的才從 fill 補。
export function pickDuelWords(pool, rng, pairs = MATCH_PAIRS, fill = []) {
  const list = (Array.isArray(pool) ? pool : []).filter(Boolean);
  const extra = (Array.isArray(fill) ? fill : []).filter(Boolean);
  const rank = new Map([...shuffle(list, rng), ...shuffle(extra, rng)].map((w, i) => [w, i]));
  const byRank = (a, b) => rank.get(a) - rank.get(b);
  return duelGroups([...list, ...extra])
    .map((g) => g.slice().sort(byRank)[0])
    .sort(byRank)
    .slice(0, pairs);
}

// 可重現的亂數（mulberry32）：同樣的種子洗出同樣的牌。
export function seededRng(seed) {
  let a = (Number(seed) || 0) >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let x = a;
    x = Math.imul(x ^ (x >>> 15), x | 1);
    x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

// 經文的詞不夠 6 組時，從 fill 抽幾個詞一起放進房間（不放整份詞庫，房間訊息才不會太大）。
export const DUEL_FILL = 40;

// 房主：整場的設定（每一回合一個項目，自帶這段經文的詞 id，玩家端不需要經文就能產生牌）。
// 經文的詞不夠 6 組 → 用 fill（fillerWords）補：pool 先放經文的詞、再放補的詞，
// match.core＝經文的詞有幾個。補了還不夠或語言不合法 → 空陣列。
export function buildDuelSetup({ title, pool, lang, boards, seed, fill = [] }) {
  const s = (Number(seed) || 0) >>> 0;
  // 希臘文當第二語言：那局的詞一定要有希臘文字（耶和華這類沒有的不上桌）。
  const ok = (w) => lang !== 'el' || !!w.el;
  const list = (Array.isArray(pool) ? pool : []).filter(Boolean).filter(ok);
  const extra = duelCapacity(list) < MATCH_PAIRS && fill?.length ? shuffle(fill.filter(Boolean).filter(ok), seededRng(s ^ 0x5bd1e995)).slice(0, DUEL_FILL) : [];
  if (!DUEL_LANGS.includes(lang) || duelCapacity([...list, ...extra]) < MATCH_PAIRS) return [];
  const n = Math.max(1, Math.min(DUEL_BOARD_OPTIONS[DUEL_BOARD_OPTIONS.length - 1], Number(boards) || 1));
  const name = String(title || '');
  const ids = [...list, ...extra].map((w) => w.id);
  const out = [];
  for (let i = 0; i < n; i += 1) {
    const match = { title: name, lang, pairs: MATCH_PAIRS, boards: n, seed: s, board: i, pool: ids };
    if (extra.length) match.core = list.length;
    out.push({ reference: name, text: '', title: name, match });
  }
  return out;
}

// campaignQueue 的項目 → 這一版「我」的牌（主語言＝我的聖經版本）。
// words = 詞庫（BIBLE_WORDS）。不是比賽項目、或資料不全時回 null。
export function duelRoundFromEntry(entry, version, words) {
  const m = entry?.match;
  if (!m || !Array.isArray(m.pool) || !m.pool.length || !Array.isArray(words) || !words.length) return null;
  const base = duelBaseFor(version);
  const pair = duelPairLang(m.lang, base);
  if (!pair) return null;
  const byId = new Map(words.map((w) => [w.id, w]));
  const coreN = Number.isInteger(m.core) ? m.core : m.pool.length;
  const pool = m.pool.slice(0, coreN).map((id) => byId.get(id)).filter(Boolean);
  const fill = m.pool.slice(coreN).map((id) => byId.get(id)).filter(Boolean);
  // 每一回合用不同的種子（同一段經文、不同的詞和排法）。
  const rng = seededRng(((Number(m.seed) || 0) >>> 0) + (Number(m.board) || 0) * 7919);
  const picked = pickDuelWords(pool, rng, MATCH_PAIRS, fill);
  if (picked.length < MATCH_PAIRS) return null;
  const zhScript = zhScriptForVersion(version);
  // 牌用新玩法（瑞爸 2026-12-21）：上面主語言一張一張翻開、下面第二語言攤開（lib/flashcardSeq.js）。
  // 同一個種子 → 每個人上下兩半的詞和順序都一樣，只是文字換成自己的語言。
  return { title: String(m.title || ''), base, pair, zhScript, board: buildSeqBoard(picked, base, pair, rng, zhScript) };
}

// 說明文字，例「字卡遊戲 · 中文 ↔ 英文 · 3 版」。
export function describeDuel({ base, pair, boards }, t) {
  return [
    t('字卡遊戲', 'Word Cards'),
    `${langName(base, t)} ↔ ${langName(pair, t)}`,
    t('{n} 回合', '{n} rounds').replace('{n}', boards),
  ].join(' · ');
}
export function describeDuelRounds(entries, version, words, t) {
  const m = entries?.[0]?.match;
  if (!m) return '';
  const base = duelBaseFor(version);
  return describeDuel({ base, pair: duelPairLang(m.lang, base), boards: entries.length }, t);
}

// 回合標籤：第 1/3 回合。
export function duelRoundLabel(index, total, t) {
  return t('第 {a}/{b} 回合', 'Round {a}/{b}').replace('{a}', index + 1).replace('{b}', total);
}
