// Link-preview wording for weekly Torah (妥拉) listen shares.
//
// Parasha sets are published once, with Chinese text, and the player shows
// each passage in the reader's Bible version. A share card built straight
// from the stored set would therefore greet an Indonesian (or English, …)
// recipient in Chinese; these helpers give /lc the title, reference and verse
// text in the version the link was sent in.
import { PARASHA_BY_KEY, isParashaSetId } from '../../src/lib/parasha.js';
import { parashaTitle } from '../../src/data/parashiyot.js';
import { formatVerseReferenceForDisplay } from '../../src/lib/verseDisplay.js';
import { fetchPassageForVersion, getEnglishReferenceFromKey, isEnglishBibleVersion } from '../../src/lib/bible.js';
import { normalizeVerseReferenceKey } from '../../src/lib/verseRef.js';

const isChinese = (v) => !v || v === 'cuv' || v === 'cuvs';

// True when the card should follow `version` instead of the set's stored text.
export function shouldLocalizeParashaCard(setId, setLanguage, version) {
  if (!isParashaSetId(setId) || !version) return false;
  return version !== (setLanguage || 'cuv');
}

// { title, reference } in the reader's version, or null when not a parasha set.
export function localizeParashaCard({ setId, version, verse }) {
  const m = /^parasha-(.+?)-(full|key)(?:-he)?$/.exec(String(setId || ''));
  const p = m ? PARASHA_BY_KEY[m[1]] : null;
  if (!p) return null;
  const nameLang = isEnglishBibleVersion(version) ? 'en' : (isChinese(version) ? 'zh' : version);
  const name = parashaTitle(m[1], nameLang);
  const title = `${p.order}. ${name && name !== p.translit ? `${name} ` : ''}${p.translit}`;
  const reference = verse ? formatVerseReferenceForDisplay(String(verse), version) : '';
  return { title, reference };
}

// The verse's text in `version`, or '' when it can't be fetched in time (the
// card then falls back to its generic line rather than showing Chinese).
export async function fetchParashaVerseText(verse, version, { origin, timeoutMs = 3000, fetchImpl = fetch } = {}) {
  const key = normalizeVerseReferenceKey(String(verse || ''));
  if (!key || !version) return '';
  const work = (async () => {
    // ESV / NIV go through this site's own API routes, which the shared
    // browser helper calls by relative URL — spell the origin out here.
    if ((version === 'esv' || version === 'niv') && origin) {
      const englishRef = getEnglishReferenceFromKey(key);
      if (!englishRef) return '';
      const url = version === 'esv'
        ? `${origin}/api/esv-passage?q=${encodeURIComponent(englishRef)}`
        : `${origin}/api/niv-passage?reference=${encodeURIComponent(englishRef)}`;
      const res = await fetchImpl(url);
      if (!res.ok) return '';
      const d = await res.json().catch(() => ({}));
      return String(d.text || '');
    }
    return String((await fetchPassageForVersion(key, version)) || '');
  })().catch(() => '');
  let timer;
  const timeout = new Promise((resolve) => { timer = setTimeout(() => resolve(''), timeoutMs); });
  try {
    return (await Promise.race([work, timeout])).replace(/\s+/g, ' ').trim();
  } finally {
    clearTimeout(timer);
  }
}
