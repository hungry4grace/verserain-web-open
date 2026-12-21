// UI translation dictionaries, one chunk per language, loaded on demand.
// Chinese (the t() keys) and English (t()'s second argument) need none, so
// most visitors download no dictionary at all; everyone else downloads only
// their own language instead of all 18. The JSON files are generated from
// src/uiDicts.js + src/i18nFillins.js by scripts/build-i18n.mjs.
const LOADERS = import.meta.glob('../i18n/generated/*.json', { import: 'default' });
const loaded = new Map();
const pending = new Map();

// UI language → dictionary file ('cuvs' is Simplified Chinese → zhcn).
export function dictLangFor(uiLang) {
  if (!uiLang || uiLang === 'zh' || uiLang === 'en') return '';
  return uiLang === 'cuvs' ? 'zhcn' : uiLang;
}

// The dictionary if it is already here, else null (t() then falls back the
// same way it does for an untranslated string).
export function getLoadedDict(uiLang) {
  return loaded.get(dictLangFor(uiLang)) || null;
}

export function loadUiDict(uiLang) {
  const lang = dictLangFor(uiLang);
  if (!lang) return Promise.resolve(null);
  if (loaded.has(lang)) return Promise.resolve(loaded.get(lang));
  if (pending.has(lang)) return pending.get(lang);
  const load = LOADERS[`../i18n/generated/${lang}.json`];
  if (!load) return Promise.resolve(null);
  const p = load()
    .then((dict) => { loaded.set(lang, dict || {}); return dict; })
    .catch(() => null)
    .finally(() => pending.delete(lang));
  pending.set(lang, p);
  return p;
}
