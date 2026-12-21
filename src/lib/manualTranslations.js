// 使用手冊的其他語言翻譯：src/lib/manualI18n/<lang>.js（英文原文 → 譯文），用到才下載。
import { MANUAL_LANGS } from './manualContent.js';

const LOADERS = {
  he: () => import('./manualI18n/he.js'),
  fa: () => import('./manualI18n/fa.js'),
  ar: () => import('./manualI18n/ar.js'),
  ja: () => import('./manualI18n/ja.js'),
  ko: () => import('./manualI18n/ko.js'),
  es: () => import('./manualI18n/es.js'),
  tr: () => import('./manualI18n/tr.js'),
  de: () => import('./manualI18n/de.js'),
  my: () => import('./manualI18n/my.js'),
  vi: () => import('./manualI18n/vi.js'),
  id: () => import('./manualI18n/id.js'),
  ms: () => import('./manualI18n/ms.js'),
  pt: () => import('./manualI18n/pt.js'),
  fr: () => import('./manualI18n/fr.js'),
  ru: () => import('./manualI18n/ru.js'),
  hi: () => import('./manualI18n/hi.js'),
  km: () => import('./manualI18n/km.js'),
};
const cache = {};

export function loadManualTranslation(lang) {
  if (!MANUAL_LANGS.includes(lang) || !LOADERS[lang]) return Promise.resolve(null);
  if (!cache[lang]) {
    cache[lang] = LOADERS[lang]().then((m) => m.default || {}).catch(() => { cache[lang] = null; return null; });
  }
  return cache[lang];
}
