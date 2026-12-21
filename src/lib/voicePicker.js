// Pure helpers for the TTS voice picker.
//
// Two bugs this fixes (reported on Android, where the OS exposes several voices
// that share the same display name):
//   1. The list showed duplicate entries ("Chinese Hong Kong" twice) because we
//      keyed/labelled options by name (or name__lang), which isn't unique.
//   2. Selecting a different same-named voice didn't change the sound, because
//      voice lookup matched by name and always returned the FIRST match.
//
// Fix: identify each voice by its stable per-voice `voiceURI` (unique per voice
// object), dedupe by it, and match by it. We keep name__lang as a fallback for
// backward compatibility with previously-saved selections.

// Stable identity for a voice. Prefer voiceURI (unique); fall back to name__lang.
export function voiceId(v) {
  if (!v) return '';
  if (v.voiceURI) return `uri:${v.voiceURI}`;
  return `nl:${v.name || ''}__${v.lang || ''}`;
}

// Does a saved key refer to this voice? Accepts both the new voiceId form and
// the legacy `name__lang` form so old saved selections keep working.
export function voiceMatchesSavedKey(v, savedKey) {
  if (!v || !savedKey) return false;
  if (voiceId(v) === savedKey) return true;
  // Legacy: saved as "name__lang" (no prefix).
  if (savedKey === `${v.name || ''}__${v.lang || ''}`) return true;
  return false;
}

// Deduplicate a voice list by stable identity, preserving order. Some platforms
// list the exact same voice twice; this collapses them.
export function dedupeVoices(voices) {
  const seen = new Set();
  const out = [];
  for (const v of voices || []) {
    const id = voiceId(v);
    if (seen.has(id)) continue;
    seen.add(id);
    out.push(v);
  }
  return out;
}

// Build display options for a deduped list. When two DISTINCT voices still share
// the same display name (different voiceURI but identical name), disambiguate by
// appending a short suffix derived from the locale / uri tail so the user can
// tell them apart and pick reliably.
export function buildVoiceOptions(voices, { cloudLabel = '' } = {}) {
  const deduped = dedupeVoices(voices);
  const nameCounts = {};
  for (const v of deduped) nameCounts[v.name] = (nameCounts[v.name] || 0) + 1;
  const usedLabels = {};

  return deduped.map((v) => {
    let label = v.name || '(unnamed)';
    if (nameCounts[v.name] > 1) {
      // Disambiguate same-named distinct voices.
      const tail = (v.lang || '') ||
        (v.voiceURI ? v.voiceURI.split(/[.\/]/).pop() : '');
      if (tail) label = `${label} (${tail})`;
      // If even that collides, add a counter.
      if (usedLabels[label]) {
        usedLabels[label] += 1;
        label = `${label} #${usedLabels[label]}`;
      } else {
        usedLabels[label] = 1;
      }
    }
    if (cloudLabel && v.localService === false) label = `${label} ${cloudLabel}`;
    return { id: voiceId(v), label, voice: v };
  });
}

// Cantonese (繁體（粵語）, zh-HK; Android also tags yue / yue-HK). Mandarin
// voices share the "zh" prefix, so a plain prefix match would read the
// Cantonese text with a 國語 voice.
export function isCantoneseLang(lang) {
  return /^(yue|zh[-_](hant[-_])?(hk|mo))(?![a-z])/i.test(String(lang || ''));
}

// Does voice speak lang? Same language prefix, except Cantonese, which needs
// a Cantonese voice.
export function voiceFitsLang(voice, lang) {
  const voiceLang = String(voice?.lang || '').toLowerCase();
  if (isCantoneseLang(lang)) return isCantoneseLang(voiceLang);
  return voiceLang.startsWith(String(lang || '').toLowerCase().split('-')[0]);
}

// Fixed TTS voices (ported from YoungVerseRain): Chinese is always Meijia,
// English is always Evan (Enhanced). Other languages return null here and
// keep the normal language-prefix pick (the most common/default voice).
// Returns null when the device has no such voice so callers fall back
// instead of going silent.
export function fixedVoiceForLang(voices, lang) {
  if (isCantoneseLang(lang)) return null; // Meijia is Mandarin
  const prefix = String(lang || '').toLowerCase().split('-')[0];
  const list = voices || [];
  if (prefix === 'zh') {
    return list.find((v) => v.name === 'Meijia')
      || list.find((v) => String(v.name || '').startsWith('Meijia'))
      || null;
  }
  if (prefix === 'en') {
    return list.find((v) => v.name === 'Evan (Enhanced)')
      || list.find((v) => /evan/i.test(v.name || '') && /enhanced/i.test(v.name || ''))
      || list.find((v) => String(v.name || '').startsWith('Evan'))
      || null;
  }
  return null;
}

// 「這台裝置沒有…語音」: hint when the voice list is loaded, nothing was
// forced, and no voice fits the language (the browser then reads with its
// default voice — e.g. English skipping Arabic letters and reading only the
// digits). At most once per language every MISSING_VOICE_HINT_EVERY_MS.
export const MISSING_VOICE_HINT_EVERY_MS = 3 * 24 * 60 * 60 * 1000;
export function shouldHintMissingVoice({ voicesLoaded, picked, override, lastShownAt = 0, now = Date.now() }) {
  if (!voicesLoaded || picked || override) return false;
  return !(Number(lastShownAt) > 0 && now - Number(lastShownAt) < MISSING_VOICE_HINT_EVERY_MS);
}

// ─── Can the device's default voice read this text? ──────────────────────
// Used when no installed voice fits the language (or the picked voice turned
// out broken and we fall back to the browser's default voice): that voice
// speaks the device/browser language (≈ navigator.language). A voice that
// doesn't know the script spells every letter — an English voice reads
// «Οὕτως γὰρ ἠγάπησεν» as "Greek small letter omicron…". Saying nothing (plus
// the missing-voice hint) is kinder than that.
const TEXT_SCRIPTS = [
  ['han', /[\u3400-\u9fff\uf900-\ufaff]/],
  ['kana', /[\u3040-\u30ff\u31f0-\u31ff]/],
  ['hangul', /[\uac00-\ud7af\u1100-\u11ff]/],
  ['latin', /[A-Za-z\u00c0-\u024f\u1e00-\u1eff]/],
  ['cyrillic', /[\u0400-\u052f]/],
  ['greek', /[\u0370-\u03ff\u1f00-\u1fff]/],
  ['hebrew', /[\u0590-\u05ff]/],
  ['arabic', /[\u0600-\u06ff\u0750-\u077f\u08a0-\u08ff\ufb50-\ufdff\ufe70-\ufefc]/],
  ['devanagari', /[\u0900-\u097f]/],
  ['thai', /[\u0e00-\u0e7f]/],
  ['khmer', /[\u1780-\u17ff]/],
  ['myanmar', /[\u1000-\u109f]/],
  ['armenian', /[\u0530-\u058f]/],
  ['georgian', /[\u10a0-\u10ff]/],
];

export function textScripts(text) {
  const value = String(text || '');
  const found = new Set();
  for (const [name, re] of TEXT_SCRIPTS) if (re.test(value)) found.add(name);
  return found;
}

// Scripts a voice of the given device language can read; unlisted → Latin only.
const LANGUAGE_SCRIPTS = {
  zh: ['han', 'latin'], yue: ['han', 'latin'],
  ja: ['han', 'kana', 'latin'],
  ko: ['hangul', 'latin'],
  el: ['greek', 'latin'],
  he: ['hebrew', 'latin'],
  ar: ['arabic', 'latin'], fa: ['arabic', 'latin'], ur: ['arabic', 'latin'],
  hi: ['devanagari', 'latin'],
  th: ['thai', 'latin'], km: ['khmer', 'latin'], my: ['myanmar', 'latin'],
  ru: ['cyrillic', 'latin'], uk: ['cyrillic', 'latin'], bg: ['cyrillic', 'latin'],
  sr: ['cyrillic', 'latin'], mk: ['cyrillic', 'latin'],
  hy: ['armenian', 'latin'], ka: ['georgian', 'latin'],
};

export function defaultVoiceCanRead(text, deviceLang = (typeof navigator !== 'undefined' ? navigator.language : 'en')) {
  const scripts = textScripts(text);
  if (!scripts.size) return true; // digits and punctuation only
  const base = String(deviceLang || '').toLowerCase().split(/[-_]/)[0];
  const readable = LANGUAGE_SCRIPTS[base] || ['latin'];
  return [...scripts].every((s) => readable.includes(s));
}

// ─── Broken-voice watchdog timing ─────────────────────────────────────────
// A voice that has not spoken yet in this tab may still be loading: macOS
// loads a voice the first time it is used, and the very first utterance of a
// tab also wakes the audio engine. 1.2 s was enough for the Chinese/English
// voices every device already had in cache, but a first-ever Greek utterance
// lost the race, got blacklisted for the session, and every Greek verse after
// it was read by the English default voice ("Greek small letter gamma" …).
export const VOICE_START_TIMEOUT_MS = 1200;
export const VOICE_FIRST_USE_TIMEOUT_MS = 3000;

export function voiceStartTimeoutMs(voice, startedVoices) {
  return (startedVoices && startedVoices.has(voiceId(voice))) ? VOICE_START_TIMEOUT_MS : VOICE_FIRST_USE_TIMEOUT_MS;
}

// What the watchdog does when a custom-voice utterance never started.
export function watchdogAction({ voiceStartedBefore, retriedSameVoice }) {
  if (!voiceStartedBefore && !retriedSameVoice) return 'respeak'; // may still be loading: one more try with the SAME voice
  return 'fallback'; // really broken: blacklist it, another voice or the default
}
