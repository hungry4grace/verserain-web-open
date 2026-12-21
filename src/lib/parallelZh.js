// 字卡遊戲的其他語言（日、韓、西、印尼、馬來文）：找詞用同一段經文的和合本。
// 依出處（verseRefKey → '43|3:16'）抓 cuv 經文，用 bible.js 的快取存在裝置上；
// 一次最多抓 PARALLEL_MAX_VERSES 段、3 個同時。抓不到的就略過。
import { fetchPassageForVersion, getCachedBibleVerse, setCachedBibleVerse } from './bible.js';
import { verseRefKey } from './verseRef.js';

export const PARALLEL_MAX_VERSES = 40;
const KEY_RE = /^\d+\|\d+(?::\d+(?:-\d+)?)?$/;

// v.refKey（'43|6:27'）優先：每日經文的出處是 bolls.life 的全名（印地文「यूहन्ना रचित
// सुसमाचार 6:27」），verseRefKey 讀不懂，字卡就找不到詞；每日經文自己帶著出處代碼。
export async function parallelZhTexts(verses, { fetchText = fetchPassageForVersion, max = PARALLEL_MAX_VERSES } = {}) {
  const keyOf = (v) => (KEY_RE.test(v?.refKey || '') ? v.refKey : verseRefKey(v?.reference || ''));
  const keys = [...new Set((verses || []).map(keyOf).filter((k) => KEY_RE.test(k)))].slice(0, max);
  const out = [];
  let next = 0;
  const worker = async () => {
    while (next < keys.length) {
      const key = keys[next];
      next += 1;
      let text = getCachedBibleVerse('cuv', key);
      if (!text) {
        try { text = await fetchText(key, 'cuv'); } catch { text = null; }
        if (text) setCachedBibleVerse('cuv', key, text);
      }
      if (text) out.push(text);
    }
  };
  await Promise.all([worker(), worker(), worker()]);
  return out;
}
