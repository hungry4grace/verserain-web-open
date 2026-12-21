// 聖經常見詞庫（src/data/bibleWords.js，約 300KB）只在需要時才下載：
// 第一次用到字卡遊戲（經文組頁面、挑戰選單）時載入，之後都用同一份。
// 中英希以外的語言（日、韓、西、印尼、馬來、德、法、葡萄牙、波斯、阿拉伯、土耳其、俄、印地、緬甸、越南文）另有詞表 src/data/bibleWords.<lang>.js，
// 用 loadBibleWords(lang) 時才下載，併進每個詞的 w[lang]。
import { useEffect, useState } from 'react';

let cached = null;
let loading = null;

const LANG_TABLES = {
  ja: () => import('../data/bibleWords.ja.js'),
  ko: () => import('../data/bibleWords.ko.js'),
  es: () => import('../data/bibleWords.es.js'),
  id: () => import('../data/bibleWords.id.js'),
  ms: () => import('../data/bibleWords.ms.js'),
  de: () => import('../data/bibleWords.de.js'),
  fr: () => import('../data/bibleWords.fr.js'),
  pt: () => import('../data/bibleWords.pt.js'),
  fa: () => import('../data/bibleWords.fa.js'),
  ar: () => import('../data/bibleWords.ar.js'),
  tr: () => import('../data/bibleWords.tr.js'),
  ru: () => import('../data/bibleWords.ru.js'),
  hi: () => import('../data/bibleWords.hi.js'),
  my: () => import('../data/bibleWords.my.js'),
  vi: () => import('../data/bibleWords.vi.js'),
  el: () => import('../data/bibleWords.el.js'), // 希臘文（Strong's 字典形式，2026-12-13）
};
const langLoading = {};

// Strong's 編號（src/data/bibleWords.strong.js，詞庫來源的 H／G 欄）跟詞庫一起載入、附在每個詞的
// w.strong = { he, gr }（字卡遊戲配對完以後，希伯來文牌的紅點連到 BibleHub，見 lib/wordStrong.js）。
// 這份載入失敗不影響詞庫：只是紅點不出現。
function loadBase() {
  if (cached) return Promise.resolve(cached);
  if (!loading) {
    loading = import('../data/bibleWords.js')
      .then((m) => {
        cached = m.BIBLE_WORDS;
        return import('../data/bibleWords.strong.js')
          .then((s) => { for (const w of cached) w.strong = s.WORD_STRONG[w.id] || null; })
          .catch(() => {});
      })
      // 希臘文詞表（第四語言，瑞爸 2026-12-13）跟詞庫一起載：中英希當主語言時第二語言就選得到它，
      // 對戰（duelBank）、經文組頁、多人頁都拿同一份，不用每個地方各自再載。載不到只是少了希臘文。
      .then(() => (cached ? import('../data/bibleWords.el.js').then((m) => { for (const w of cached) w.el = m.default[w.id]; }).catch(() => {}) : null))
      .then(() => cached)
      .catch(() => { loading = null; return null; });
  }
  return loading;
}

// 併進那個語言的詞表（只做一次）。
function loadLang(words, lang) {
  if (!LANG_TABLES[lang]) return Promise.resolve(words);
  if (!langLoading[lang]) {
    langLoading[lang] = LANG_TABLES[lang]()
      .then((m) => {
        const table = m.default || {};
        for (const w of words) if (table[w.id]) w[lang] = table[w.id];
        return true;
      })
      .catch(() => { langLoading[lang] = null; return false; });
  }
  return langLoading[lang].then((ok) => (ok ? words : null));
}

export function loadBibleWords(lang = '') {
  return loadBase().then((words) => (words && lang ? loadLang(words, lang) : words));
}

// 已載入就回傳詞庫，否則 null（載入完成後重新 render）。enabled=false 時不下載。
export function useBibleWords(enabled = true) {
  const [words, setWords] = useState(cached);
  useEffect(() => {
    if (!enabled || words) return undefined;
    let alive = true;
    loadBibleWords().then((w) => { if (alive && w) setWords(w); });
    return () => { alive = false; };
  }, [enabled, words]);
  return words;
}
