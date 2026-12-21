// 字卡遊戲：從「這一段經文」找出聖經常見詞庫（src/data/bibleWords.js）裡的詞，
// 再抽出一局 6 組。純函式，畫面在 src/game/FlashcardSeqGame.jsx。
//
// 主語言（卡片的一邊）跟著目前的聖經版本：和合本系列 → 中文（cuvs 系列用简体），
// KJV／ESV／NIV → 英文，希伯來文版本 → 希伯來文。
// 第二語言是中文、英文、希伯來文裡不等於主語言的那兩個。
//
// 中英希以外（瑞爸 2026-11-27：日、韓、西、印尼、馬來文，接著德、法、葡萄牙文；2026-12-01 波斯、
// 阿拉伯、土耳其、俄、印地、緬甸、越南文）：主語言是玩家自己的語言，
// 卡片文字來自各語言的詞表 src/data/bibleWords.<lang>.js（用到才下載，併進詞庫的
// w[lang]）；找詞不分析那個語言，而是用同一段經文的和合本（src/lib/parallelZh.js）。
// 第二語言可以選英文、中文或希伯來文。邀人對戰仍只有中英希（希臘文另計，見下）。
//
// 希臘文（瑞爸 2026-12-13 計劃書回覆 4A）：中英希以外的「第四個語言」。做法跟上面那些語言一樣——
// 牌面是詞表 src/data/bibleWords.el.js（Strong's 字典的原文詞形，用到才下載，併進 w.el），找詞不看
// 希臘文經文，而是用同一段的和合本。跟其他語言不同的是：主語言是中／英／希時，第二語言也選得到希臘文
// （pairLangsFor）；聖經版本是希臘文時主語言就是希臘文（cardBaseForVersion('el')，找詞用和合本）。
// 沒有希臘文字的詞（耶和華這類 51 個）在希臘文那一側自動略過。
//
// 找詞的方式：
//   中文 — 用詞庫的字（含和合本的其他譯法）在經文裡「長的先比」，已被長詞用掉的字不再
//          算給短詞，所以「日子」不會也算成「子」。
//   英文 — 整字比對 enForms（love/loved/loveth…），LORD、GOD 這種全大寫的另外比
//          （= 耶和華），片語（Holy Spirit）用整段比對。
//   希伯來文 — 去掉母音點後比對 heForms（WLC 實際出現的寫法），可以帶 ו ה ב כ ל מ ש 字首。
//
// Tests: node --test src/lib/passageWords.test.mjs

export const MATCH_PAIRS = 6;
export const WORD_LANGS = ['zh', 'en', 'he'];

const ZH_VERSIONS = ['cuv', 'cuvs', 'cuv-bpmf', 'cuv-pinyin', 'cuvs-pinyin', 'cuv-yue'];
const EN_VERSIONS = ['kjv', 'esv', 'niv'];

// 有詞表的其他語言，以及哪些聖經版本用它們。
// 2026-12-01 加上波斯、阿拉伯、土耳其、俄、印地、緬甸、越南文（高棉文沒有聖經經文，不做）。
export const EXTRA_CARD_LANGS = ['ja', 'ko', 'es', 'id', 'ms', 'de', 'fr', 'pt', 'fa', 'ar', 'tr', 'ru', 'hi', 'my', 'vi', 'el'];
const EXTRA_VERSIONS = {
  ja: 'ja', 'ja-njb': 'ja', ko: 'ko', es: 'es', id: 'id', ms: 'ms', de: 'de', fr: 'fr', pt: 'pt',
  fa: 'fa', ar: 'ar', tr: 'tr', ru: 'ru', hi: 'hi', my: 'my', vi: 'vi',
  el: 'el', // 希臘文聖經版本（2026-12-13）
};
export const isExtraCardLang = (lang) => EXTRA_CARD_LANGS.includes(lang);
// 由右到左的卡片文字（希伯來文以外）。
export const RTL_CARD_LANGS = ['he', 'fa', 'ar'];
export const isRtlCardLang = (lang) => RTL_CARD_LANGS.includes(lang);

// 台語漢字本：卡片用中文（和合本的詞），找詞也用同一段的和合本——台語漢字的用字
// 和和合本不一樣（上帝／神…），直接在台語經文裡找會漏掉很多詞。
const PARALLEL_ZH_VERSIONS = ['tw', 'el'];
export const usesParallelZh = (version) => PARALLEL_ZH_VERSIONS.includes(String(version || ''));

// 字卡的主語言（含其他語言）；邀人對戰用的 baseLangForVersion 只有中英希。
// 希臘文版本雖然也用和合本找詞（usesParallelZh），牌面還是希臘文（2026-12-13）。
export function cardBaseForVersion(version) {
  if (usesParallelZh(version) && String(version || '') !== 'el') return 'zh';
  return baseLangForVersion(version) || EXTRA_VERSIONS[String(version || '')] || null;
}

export function baseLangForVersion(version) {
  const v = String(version || '');
  if (ZH_VERSIONS.includes(v)) return 'zh';
  if (EN_VERSIONS.includes(v)) return 'en';
  if (v === 'he') return 'he';
  return null;
}

// 中文卡片用简体還是繁體：跟聖經版本走（简体中文版本 → 简体）。
export function zhScriptForVersion(version) {
  return String(version || '').startsWith('cuvs') ? 'hans' : 'hant';
}

// 第二語言可以選哪些：中英希互配，另外都選得到希臘文（瑞爸 2026-12-13）；主語言是希臘文時配中英希；
// 其他語言（日、韓、西…）一樣只配中英希。
export function pairLangsFor(base) {
  if (isExtraCardLang(base) && base !== 'el') return ['en', 'zh', 'he'];
  return [...WORD_LANGS, 'el'].filter((l) => l !== base);
}

// 卡片上的文字。
export function wordText(word, lang, zhScript = 'hant') {
  if (!word) return '';
  if (lang === 'zh') return zhScript === 'hans' ? word.zhHans : word.zhHant;
  if (lang === 'en') return word.en;
  if (lang === 'he') return word.he;
  if (isExtraCardLang(lang)) return word[lang] || '';
  return '';
}

// 希伯來文去母音點／重音符號；maqaf（־）當空白。
export function plainHebrew(s) {
  return String(s || '').normalize('NFD').replace(/[֑-ׇ]/g, (c) => (c === '־' ? ' ' : '')).normalize('NFC');
}

const HE_PREFIX = new Set(['ו', 'ה', 'ב', 'כ', 'ל', 'מ', 'ש']);

// 每個詞庫 × 語言只建一次索引。
const indexCache = new WeakMap();
function indexFor(words, lang, zhScript) {
  let byKey = indexCache.get(words);
  if (!byKey) { byKey = new Map(); indexCache.set(words, byKey); }
  const key = `${lang}:${zhScript}`;
  if (byKey.has(key)) return byKey.get(key);
  const idx = { forms: new Map(), phrases: [], exact: new Map(), ordered: [] };
  const add = (map, form, w) => { if (form && !map.has(form)) map.set(form, w); };
  if (lang === 'zh') {
    const hans = zhScript === 'hans';
    // 主要寫法優先，其他譯法只在沒被別的詞占用時才算。
    for (const w of words) add(idx.forms, hans ? w.zhHans : w.zhHant, w);
    // 其他譯法只收兩個字以上的：單字（得、甚、獨）到處都有，會找到不相干的詞。
    for (const w of words) for (const a of (hans ? w.zhAltHans : w.zhAlt) || []) if (a.length >= 2) add(idx.forms, a, w);
    idx.ordered = [...idx.forms.keys()].sort((a, b) => b.length - a.length);
  } else if (lang === 'en') {
    for (const w of words) {
      for (const f of w.enForms || []) {
        if (f.includes(' ')) idx.phrases.push([f, w]);
        else add(idx.forms, f, w);
      }
      for (const x of w.enExact || []) add(idx.exact, x, w);
    }
  } else if (lang === 'he') {
    for (const w of words) {
      for (const f of w.heForms || []) {
        const p = plainHebrew(f).trim();
        if (p.includes(' ')) idx.phrases.push([p, w]);
        else add(idx.forms, p, w);
      }
    }
  }
  byKey.set(key, idx);
  return idx;
}

function findZh(text, idx, found) {
  const used = new Array(text.length).fill(false);
  for (const form of idx.ordered) {
    let at = text.indexOf(form);
    while (at !== -1) {
      let free = true;
      for (let k = at; k < at + form.length; k += 1) if (used[k]) { free = false; break; }
      if (free) {
        for (let k = at; k < at + form.length; k += 1) used[k] = true;
        found.add(idx.forms.get(form));
      }
      at = text.indexOf(form, at + 1);
    }
  }
}

function findEn(text, idx, found) {
  const lower = text.toLowerCase();
  for (const [phrase, w] of idx.phrases) {
    if (new RegExp(`\\b${phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`).test(lower)) found.add(w);
  }
  for (const tok of text.match(/[A-Za-z]+(?:'[A-Za-z]+)?/g) || []) {
    const bare = tok.replace(/'s$/i, '');
    if (idx.exact.has(bare)) { found.add(idx.exact.get(bare)); continue; }
    const w = idx.forms.get(bare.toLowerCase());
    if (w) found.add(w);
  }
}

function findHe(text, idx, found) {
  const plain = plainHebrew(text).replace(/[^א-ת ]+/g, ' ').replace(/\s+/g, ' ').trim();
  const padded = ` ${plain} `;
  for (const [phrase, w] of idx.phrases) if (padded.includes(` ${phrase} `)) found.add(w);
  for (const tok of plain.split(' ')) {
    if (!tok) continue;
    let w = idx.forms.get(tok);
    // 字首（and/the/in/like/to/from/that）最多兩個。
    if (!w && tok.length > 2 && HE_PREFIX.has(tok[0])) w = idx.forms.get(tok.slice(1));
    if (!w && tok.length > 3 && HE_PREFIX.has(tok[0]) && HE_PREFIX.has(tok[1])) w = idx.forms.get(tok.slice(2));
    if (w) found.add(w);
  }
}

// 這段經文裡出現的詞庫詞（依排名排序）。verses: [{ text }] 或字串陣列。
export function passageWordPool(words, verses, base, zhScript = 'hant') {
  if (!Array.isArray(words) || !words.length || !WORD_LANGS.includes(base)) return [];
  const idx = indexFor(words, base, zhScript);
  const found = new Set();
  for (const v of Array.isArray(verses) ? verses : []) {
    const text = String(typeof v === 'string' ? v : v?.text || '');
    if (!text) continue;
    if (base === 'zh') findZh(text.replace(/\s+/g, ''), idx, found);
    else if (base === 'en') findEn(text, idx, found);
    else findHe(text, idx, found);
  }
  return [...found].sort((a, b) => a.rank - b.rank);
}

// 比對用的卡片文字：同一局裡兩張卡不能長得一樣（希伯來文的「靈」和「風」都是 רוּחַ）。
function sameKey(word, lang, zhScript) {
  const s = wordText(word, lang, zhScript);
  if (lang === 'he') return plainHebrew(s).replace(/\s+/g, '');
  return lang === 'zh' ? s : String(s || '').trim().toLowerCase();
}

// 依序挑詞、跳過卡片文字撞到的。（字卡遊戲的新玩法照程度分級選詞時也用：flashcardSeq.js）
export function pickDistinct(ordered, base, pair, zhScript, max) {
  const usedBase = new Set();
  const usedPair = new Set();
  const out = [];
  for (const w of ordered) {
    const b = sameKey(w, base, zhScript);
    const p = sameKey(w, pair, zhScript);
    if (!b || !p || usedBase.has(b) || usedPair.has(p)) continue;
    usedBase.add(b); usedPair.add(p);
    out.push(w);
    if (out.length >= max) break;
  }
  return out;
}

// 這段經文能玩幾組（扣掉卡片撞字的）。≥ MATCH_PAIRS 才顯示字卡遊戲。
export function distinctPairCount(pool, base, pair, zhScript = 'hant') {
  return pickDistinct(pool, base, pair, zhScript, Infinity).length;
}

export function matchAvailable(pool, base, pair, zhScript = 'hant') {
  return !!base && distinctPairCount(pool, base, pair, zhScript) >= MATCH_PAIRS;
}

// 主語言下，第二語言有哪些能湊滿 6 組（fill＝不夠時拿來補的常見詞，見 fillerWords）。
export function playablePairLangs(pool, base, zhScript = 'hant', fill = []) {
  if (!base) return [];
  const all = fill?.length ? [...pool, ...fill] : pool;
  return pairLangsFor(base).filter((l) => matchAvailable(all, base, l, zhScript));
}

// 一局字卡的詞怎麼湊（App.jsx 的 wordCardsFor 用這個；純函式，好測）。
// parallel＝主語言的詞是從同一段的和合本（上網抓 bolls.life）找來的：中英希以外的語言、台語漢字本。
// 經文的詞不夠 6 組時用常見詞補（fillerWords）。parallel 的語言就算一個經文詞都沒抓到
// （bolls.life 連不上、被限流）也照樣用常見詞補滿 6 組開局（瑞爸 2026-12-03：「抓不到就先用
// 常見詞墊底，照樣能玩」——以前這裡回 null，玩家看到「暫時沒辦法玩字卡遊戲」）。
// 中英希的經文詞來自本機文字，不會「抓不到」，挑戰視窗（withFill）維持舊規則：這段經文
// 一個詞都沒有就不給選。回傳 { pool, fill, filled, langs }（filled＝要靠補的才湊得到 6 組的
// 第二語言）或 null＝不能玩。
export function resolveWordCards(words, { base, zhScript = 'hant', pool = [], withFill = false, parallel = false } = {}) {
  if (!base) return null;
  const list = Array.isArray(pool) ? pool : [];
  const own = playablePairLangs(list, base, zhScript);
  const useFill = withFill || parallel;
  const fill = useFill && (parallel || list.length) ? fillerWords(words, list, base) : [];
  const langs = fill.length ? playablePairLangs(list, base, zhScript, fill) : own;
  return langs.length ? { pool: list, fill, filled: langs.filter((l) => !own.includes(l)), langs } : null;
}

// 一節經文通常只有兩三個常見詞，湊不滿 6 組：用詞庫裡最常見的 400 個詞（不含人名、
// 地名）補。這段經文自己的詞不算在內。
export const FILL_MAX_RANK = 400;
// lang（其他語言時）：只拿那個語言詞表裡有的詞。
export function fillerWords(words, pool = [], lang = '') {
  const have = new Set((pool || []).map((w) => w.id));
  const hasText = isExtraCardLang(lang) ? (w) => !!w[lang] : () => true;
  return (Array.isArray(words) ? words : []).filter((w) => w && w.rank <= FILL_MAX_RANK && w.cat !== 'name' && !have.has(w.id) && hasText(w));
}

// 其他語言的「這段經文的詞」：在同一段的和合本裡找（zhTexts），只留那個語言詞表裡有的。
export function extraCardPool(words, zhTexts, lang) {
  if (!isExtraCardLang(lang)) return [];
  return passageWordPool(words, zhTexts, 'zh', 'hant').filter((w) => !!w[lang]);
}

// 一局的 6 個詞：隨機抽，但最常見的 150 個詞（說、來、人…）比重低一點，讓字卡多一些
// 有意思的詞。每次玩的詞和組合都不一樣。
// 經文的詞不夠 6 組時，經文的詞全部上桌，剩下的從 fill 隨機補（每局補的都不一樣）。
export function pickRound(pool, base, pair, rng = Math.random, zhScript = 'hant', pairs = MATCH_PAIRS, fill = []) {
  const keyed = pool.map((w) => {
    const weight = w.rank <= 150 ? 0.35 : 1;
    const u = Math.max(Number.EPSILON, rng());
    return { w, k: Math.log(u) / weight }; // 加權隨機排序（越大越前面）
  });
  keyed.sort((a, b) => b.k - a.k);
  const picked = pickDistinct(keyed.map((x) => x.w), base, pair, zhScript, pairs);
  if (picked.length >= pairs || !fill?.length) return picked;
  const extra = [...fill];
  for (let i = extra.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [extra[i], extra[j]] = [extra[j], extra[i]];
  }
  return pickDistinct([...picked, ...extra], base, pair, zhScript, pairs);
}
