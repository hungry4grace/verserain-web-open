// Verse-set constants shared by App and the set player — moved out of App.jsx (UI/UX 第 4 階段).
import { isEnglishBibleVersion } from './speechLang.js';
import { baseLang } from './lang.js';

// Loose verses (random / daily / search / shared single verse) have no
// originating set to file a personal recording under. They all share this one
// reserved per-user bucket — a private "single-verse collection" keyed by
// verse reference — so the 🎙️ record button is always available (once signed
// in) and a loose recording persists & replays wherever that verse reappears.
export const PERSONAL_LOOSE_SET_ID = '__personal_verses__';

// Recordings are stored per (bucket, verse reference). Most sets exist once per
// language, so their id already says which language a recording is in. A few
// buckets are shared by every reading language, though: the loose bucket, the
// "rain-verses" set (same id in several language files) and the weekly parasha
// sets (one Chinese set whose text follows the version selector). Without a
// language tag a reading made in Chinese there would play for — and be listed
// to — someone reading in Japanese or English, and vice versa (Japanese and 台語
// even share the Chinese reference strings, so they collide verse for verse).

// The spoken language of a recording made while reading `version`. Mandarin
// (cuv/cuvs) was the app's only language when these buckets were created, so it
// keeps the original, untagged bucket ids. 繁注 / 繁拼 / 簡拼 (cuv-bpmf,
// cuv-pinyin, cuvs-pinyin) are the same Mandarin text with pronunciation marks
// on top, so they share the Mandarin bucket too.
// English versions are split PER VERSION (2026-11-05): Grace's NIV Torah
// reading and Melody's ESV Torah reading must not play over each other's
// text. ESV and KJV get fresh @esv / @kjv buckets; NIV keeps the legacy @en
// bucket — it already holds Grace's NIV Torah readings, so no data has to
// move (and NIV readers never see Melody's migrated-out @esv recordings).
export function voiceLanguageForVersion(version) {
  if (!version) return 'zh';
  // 繁體（粵語） reads the 繁體 text in Cantonese: its own bucket.
  if (version === 'cuv-yue') return 'yue';
  const base = baseLang(version);
  if (base === 'cuv' || base === 'cuvs') return 'zh';
  if (version === 'esv') return 'esv';
  if (version === 'kjv') return 'kjv';
  if (isEnglishBibleVersion(version)) return 'en'; // niv — legacy @en bucket
  return String(version);
}

const isParashaSetId = (id) => String(id).startsWith('parasha-');
// Spoken languages that read another language's sets (繁體（粵語） reads the
// 繁體 sets in Cantonese): every one of their buckets is tagged, so their
// recordings and the Mandarin ones never mix, in any set.
const OWN_BUCKET_LANGS = new Set(['yue']);
const isSharedVoiceBucket = (id) => id === PERSONAL_LOOSE_SET_ID || id === 'rain-verses' || isParashaSetId(id);

// The bucket recordings of `bucketId` live in for someone reading `version`.
// `setLanguage` is the set's own text language (parasha sets carry it; a
// Hebrew-original parasha set read in Hebrew keeps its plain bucket).
export function voiceBucketFor(bucketId, version, setLanguage) {
  if (!bucketId) return null;
  const lang = voiceLanguageForVersion(version);
  if (OWN_BUCKET_LANGS.has(lang)) return `${bucketId}@${lang}`;
  if (!isSharedVoiceBucket(bucketId)) return bucketId;
  const native = isParashaSetId(bucketId) ? voiceLanguageForVersion(setLanguage || 'cuv') : 'zh';
  return lang === native ? bucketId : `${bucketId}@${lang}`;
}

// Before buckets were tagged, a non-Chinese reader's own recordings in the
// loose / rain-verses buckets went to the plain id. Return that legacy bucket
// (or null) so the reader still finds them; pair it with
// isLegacyVoiceRefForLanguage to drop the Chinese recordings that share it.
// Parasha references are always the Chinese ones, so there is no telling whose
// language a legacy parasha recording is in — those stay with Chinese.
export function legacyVoiceBucketFor(bucketId, version, setLanguage) {
  const scoped = voiceBucketFor(bucketId, version, setLanguage);
  if (!bucketId || scoped === bucketId || isParashaSetId(bucketId)) return null;
  // The untagged bucket is Mandarin's, never an older Cantonese one.
  if (OWN_BUCKET_LANGS.has(voiceLanguageForVersion(version))) return null;
  return bucketId;
}

// A legacy recording keyed by a Chinese-looking reference ("創世記 1:26") was
// most likely made in Chinese — Japanese and 台語 use the same book names, so
// only references spelled some other way are kept for those readers.
export function isLegacyVoiceRefForLanguage(reference) {
  return !/^[㐀-鿿]+\s*\d/.test(String(reference || '').trim());
}

// Which buckets hold the PUBLIC community recordings for an ephemeral wrapper
// (今天的經文 `daily-<date>`, shared `single-<ref>`): such wrappers have no set
// author, and their recordings all live in the loose personal bucket — tagged
// by the reading language, so a 中文 recording never plays over an English
// verse. The player reads /sets/voice-latest from these buckets so EVERYONE's
// public recording of the verse can surface, not just the listener's own or a
// share link's. Real sets return [] — their own voiceSetId already carries the
// community layer via the author + contributor index.
export function communityVoiceBucketsFor(bucketId, version) {
  if (!bucketId || !/^(single|daily)-/.test(String(bucketId))) return [];
  const scoped = voiceBucketFor(PERSONAL_LOOSE_SET_ID, version);
  const out = [scoped];
  const legacy = legacyVoiceBucketFor(PERSONAL_LOOSE_SET_ID, version);
  if (legacy && legacy !== scoped) out.push(legacy);
  return out;
}
