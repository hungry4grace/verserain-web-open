// Strong's 卡片的字典資料怎麼載（瑞爸 2026-12-07）：src/data/strongsLexicon.he.js（839 筆希伯來文）和
// .gr.js（924 筆希臘文）是兩個獨立的檔案，各約 70–85KB（gzip），第一次按到那一語言的紅點才下載，
// 之後同一個工作階段都用記憶體裡的那份。載入失敗回 null（卡片顯示「找不到」＋ BibleHub 連結），下次再試。

import { strongRef } from './wordStrong.js';

const LOADERS = {
  he: () => import('../data/strongsLexicon.he.js'),
  gr: () => import('../data/strongsLexicon.gr.js'),
};
const cache = {}; // lang → Promise<LEXICON | null>

// lang = 'he' | 'gr' → Promise<{ [number]: entry } | null>。loaders 可以注入（測試用）。
export function loadLexicon(lang, loaders = LOADERS) {
  const load = loaders[lang];
  if (!load) return Promise.resolve(null);
  if (!cache[lang]) {
    cache[lang] = load()
      .then((m) => m.LEXICON || null)
      .catch(() => { cache[lang] = null; return null; });
  }
  return cache[lang];
}

// strong = { he?, gr? }（詞的編號）→ Promise<{ ref, entry }>：ref 是 strongRef()，entry 是那一筆（找不到或載入失敗都是 null）。
export async function loadEntry(strong, loaders = LOADERS) {
  const ref = strongRef(strong);
  if (!ref) return { ref: null, entry: null };
  const lex = await loadLexicon(ref.lang, loaders);
  return { ref, entry: lex ? lex[ref.n] || null : null };
}

// ── 中文釋義（瑞爸 2026-12-10：卡片底下加上中文）─────────────────────────────
// src/data/strongsZh.he.js / .gr.js：每一筆的「釋義」「KJV 譯法」AI 翻成繁體中文（台灣用語、和合本譯名），
// 中文介面才載入、放在英文底下。簡體介面用 opencc-js 轉成簡體（跟 annotate.js 一樣晚載入）。
const ZH_LOADERS = {
  he: () => import('../data/strongsZh.he.js'),
  gr: () => import('../data/strongsZh.gr.js'),
};
const zhCache = {}; // lang → Promise<ZH | null>
let toHans = null; // Promise<(text) => text>

export function loadZhLexicon(lang, loaders = ZH_LOADERS) {
  const load = loaders[lang];
  if (!load) return Promise.resolve(null);
  if (!zhCache[lang]) {
    zhCache[lang] = load()
      .then((m) => m.ZH || null)
      .catch(() => { zhCache[lang] = null; return null; });
  }
  return zhCache[lang];
}

function hansConverter() {
  if (!toHans) {
    toHans = import('opencc-js')
      .then((occ) => occ.Converter({ from: 'tw', to: 'cn' }))
      .catch(() => { toHans = null; return (s) => s; });
  }
  return toHans;
}

// strong = { he?, gr? } → Promise<{ def, kjv } | null>。script 'hans' → 簡體。找不到或載入失敗回 null（卡片只顯示英文）。
export async function loadZhEntry(strong, { script = 'hant', loaders = ZH_LOADERS, convert = null } = {}) {
  const ref = strongRef(strong);
  if (!ref) return null;
  const zh = await loadZhLexicon(ref.lang, loaders);
  const e = zh ? zh[ref.n] : null;
  if (!e || (!e.def && !e.kjv)) return null;
  if (script !== 'hans') return { def: e.def || '', kjv: e.kjv || '' };
  const conv = convert || await hansConverter();
  return { def: conv(e.def || ''), kjv: conv(e.kjv || '') };
}

// 介面語言 → 卡片要不要加中文、用哪一種字：'zh'／'cuv' 繁體，'cuvs' 簡體，其他介面不加。
export function zhScriptForUi(uiLang) {
  if (uiLang === 'zh' || uiLang === 'cuv') return 'hant';
  if (uiLang === 'cuvs') return 'hans';
  return '';
}
