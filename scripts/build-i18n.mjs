#!/usr/bin/env node
// Split the UI translation dictionaries into one file per language so the app
// only downloads the language it shows (src/lib/uiDictStore.js loads them on
// demand). The sources stay src/uiDicts.js + src/i18nFillins.js — edit those
// as before; this runs automatically before `npm run dev` / `npm run build`.
import { mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = resolve(ROOT, 'src/i18n/generated');
const { getUiDicts } = await import(pathToFileURL(resolve(ROOT, 'src/uiDicts.js')).href);
const dicts = getUiDicts();

mkdirSync(OUT, { recursive: true });
for (const f of readdirSync(OUT)) if (f.endsWith('.json')) rmSync(resolve(OUT, f));
let total = 0;
for (const [lang, dict] of Object.entries(dicts)) {
  const json = JSON.stringify(dict);
  writeFileSync(resolve(OUT, `${lang}.json`), json);
  total += json.length;
}
console.log(`build-i18n: ${Object.keys(dicts).length} languages → src/i18n/generated (${Math.round(total / 1024)} KB)`);
