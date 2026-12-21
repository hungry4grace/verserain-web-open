// Weekly 妥拉 (Parashat HaShavua) rotation helpers. Resolves "this week's Torah
// portion" from the Diaspora reading schedule (src/data/parashaSchedule.js,
// generated from a hebcal CSV) and maps a portion key to its published set ids.

import { PARASHIYOT, parashaTitle, formatParashaRange } from '../data/parashiyot.js';
import { PARASHA_SCHEDULE } from '../data/parashaSchedule.js';
import { BIBLE_BOOKS } from '../bibleDictionary.js';

const BY_KEY = Object.fromEntries(PARASHIYOT.map(p => [p.key, p]));

function isoLocal(d) {
  const z = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`;
}

// The Torah portion is read on Shabbat (Saturday); "this week's" portion is the
// one of the coming Saturday (same day if today is Saturday).
export function comingShabbatIso(date = new Date()) {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() + ((6 - d.getDay() + 7) % 7));
  return isoLocal(d);
}

// Resolve the parasha(s) for the week of `date`. Returns
//   { shabbat, keys:[key…], portions:[parasha…], isDouble }  or null.
// Falls back to the next scheduled Shabbat on/after the target so festival
// weeks with no weekly reading (e.g. Shavuot) roll forward sensibly.
export function getCurrentParasha(date = new Date(), sched = PARASHA_SCHEDULE) {
  const target = comingShabbatIso(date);
  const dates = Object.keys(sched).sort();
  const hit = sched[target] ? target : dates.find(d => d >= target);
  if (!hit || !sched[hit]) return null;
  const keys = String(sched[hit]).split('+');
  const portions = keys.map(k => BY_KEY[k]).filter(Boolean);
  if (!portions.length) return null;
  return { shabbat: hit, keys, portions, isDouble: portions.length > 1 };
}

// Every scheduled week, oldest first: [{ shabbat, keys, portions, isDouble }].
// Festival weeks with no weekly reading aren't in the schedule, so "the week
// before / after" steps over them.
export function parashaWeeks(sched = PARASHA_SCHEDULE) {
  return Object.keys(sched).sort().map((shabbat) => {
    const keys = String(sched[shabbat]).split('+');
    const portions = keys.map(k => BY_KEY[k]).filter(Boolean);
    return { shabbat, keys, portions, isDouble: portions.length > 1 };
  });
}

// Index (into parashaWeeks) of the week getCurrentParasha picks for `date`;
// -1 past the end of the schedule.
export function weekIndexForDate(date = new Date(), weeks = parashaWeeks()) {
  const target = comingShabbatIso(date);
  return weeks.findIndex(w => w.shabbat >= target);
}

// Index of the week reading portion `key` that is nearest to `date` (a shared
// ?parasha= link); -1 when the portion isn't in the schedule.
export function weekIndexForKey(key, date = new Date(), weeks = parashaWeeks()) {
  const target = Date.parse(`${comingShabbatIso(date)}T00:00:00Z`);
  let best = -1;
  let bestGap = Infinity;
  weeks.forEach((w, i) => {
    if (!w.keys.includes(key)) return;
    const gap = Math.abs(Date.parse(`${w.shabbat}T00:00:00Z`) - target);
    if (gap < bestGap) { best = i; bestGap = gap; }
  });
  return best;
}

// The four published set ids for a portion key (see scripts/build-parasha.mjs).
export function parashaSetIds(key) {
  return {
    full: `parasha-${key}-full`,
    fullHe: `parasha-${key}-full-he`,
    keyVerses: `parasha-${key}-key`,
    keyVersesHe: `parasha-${key}-key-he`,
  };
}

// Parasha sets are published once (Chinese text) and the player shows each
// verse in whatever Bible version the reader has picked, so they belong to
// every language rather than to the one their text is stored in.
export function isParashaSetId(id) {
  return typeof id === 'string' && id.startsWith('parasha-');
}

export { BY_KEY as PARASHA_BY_KEY };

// Torah book names for a range label, in the UI language. Chinese and English
// keep their full names; other languages use the short form from the shared
// Bible book dictionary so the range follows the language too.
export function torahBookMap(lang = 'zh') {
  const map = {};
  for (const id of [1, 2, 3, 4, 5]) {
    const b = BIBLE_BOOKS.find(x => x.id === id);
    if (!b) continue;
    if (lang === 'zh') map[id] = b.names[0];
    else if (lang === 'cuvs') map[id] = (b.cn && b.cn[0]) || b.names[0];
    else if (lang === 'en') map[id] = b.names[2];
    else map[id] = b[lang === 'id' ? 'idn' : lang === 'ms' ? 'msy' : lang] || b.names[2];
  }
  return map;
}

// A localized display title for a parasha set id (parasha-<key>-full|key),
// built from the portion data so it follows the UI language WITHOUT
// re-publishing the sets. Returns null for a non-parasha id. `t` supplies the
// 全文 / 金句 labels. Example: "2. 挪亞 Noach נֹחַ・創世記 6:9–11:32（全文）".
export function parashaSetTitle(setId, lang = 'zh', t = (zh) => zh) {
  const m = /^parasha-(.+?)-(full|key)(?:-he)?$/.exec(String(setId || ''));
  if (!m) return null;
  const p = BY_KEY[m[1]];
  if (!p) return null;
  const name = parashaTitle(m[1], lang);
  const range = formatParashaRange(p, torahBookMap(lang));
  const kind = m[2] === 'full' ? t('全文', 'Full text') : t('金句', 'Key verses');
  const namePart = name ? `${name} ` : '';
  return `${p.order}. ${namePart}${p.translit} ${p.he}・${range}（${kind}）`;
}
