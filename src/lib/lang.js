// VerseRain annotated Chinese variants. Three extra picker options on top of
// the existing Bible versions (繁注 / 繁拼 / 簡拼, ported from YoungVerseRain /
// 創意華文): they load the base Chinese script and render 注音/拼音 on top.
//   cuv-bpmf         cuv  + bopomofo
//   cuv-pinyin       cuv  + pinyin
//   cuvs-pinyin      cuvs + pinyin
export const ANNOTATED_OPTIONS = [
  { value: 'cuv-bpmf', label: '繁注' },
  { value: 'cuv-pinyin', label: '繁拼' },
  { value: 'cuvs-pinyin', label: '简拼' },
];
export function baseLang(v) {
  const s = String(v || 'cuv');
  if (s.startsWith('cuvs')) return 'cuvs';
  if (s.startsWith('cuv')) return 'cuv';
  return s;
}
export function annotationOf(v) {
  const s = String(v || '');
  if (s.endsWith('-bpmf')) return 'bpmf';
  if (s.endsWith('-pinyin')) return 'pinyin';
  return null;
}
export function isAnnotated(v) { return annotationOf(v) !== null; }
// 繁體（粵語）: the same 和合本 text as 繁體, read aloud and recited in
// Cantonese (zh-HK) — how most Cantonese-speaking churches read the Bible.
// Sets, verse text and book names are 繁體's; only the voice differs.
export const CANTONESE_VERSION = 'cuv-yue';
export function isCantoneseVersion(v) { return v === CANTONESE_VERSION; }
// The annotation choices a reader may switch between WITHOUT changing
// language: same base script, different pronunciation scaffolding. A child
// in a 繁注 class can drop to plain 繁體 (or try 拼音) on their own; the
// class language itself stays the teacher's. Non-Chinese bases have none.
export function annotationOptionsFor(version) {
  // Switching marks would also switch a Cantonese reader to Mandarin.
  if (isCantoneseVersion(version)) return [];
  const b = baseLang(version);
  if (b === 'cuv') {
    return [
      { value: 'cuv-bpmf', zh: '注音', en: 'Zhuyin' },
      { value: 'cuv-pinyin', zh: '拼音', en: 'Pinyin' },
      { value: 'cuv', zh: '無標注', en: 'No marks' },
    ];
  }
  if (b === 'cuvs') {
    return [
      { value: 'cuvs-pinyin', zh: '拼音', en: 'Pinyin' },
      { value: 'cuvs', zh: '無標注', en: 'No marks' },
    ];
  }
  return [];
}
// Content-language match for verse-set filtering: an annotated variant IS
// its base script plus pronunciation marks, so a set stored as 'cuv' belongs
// to a 繁注/繁拼 reader and a set stored while 繁注 was active ('cuv-bpmf')
// belongs to a 繁體 reader. Missing language defaults to 'cuv', the same
// default the set filters have always used.
export function isSameContentLang(setLang, version) {
  return baseLang(setLang || 'cuv') === baseLang(version);
}
