// Speech synthesis: voice picking and reading verses aloud — moved out of App.jsx (UI/UX 第 4 階段).
import { initialBibleVersion } from './routes.js';
import { toSpeechText } from './speechText.js';
import {
  voiceMatchesSavedKey, fixedVoiceForLang, shouldHintMissingVoice, isCantoneseLang, voiceFitsLang, voiceId,
  defaultVoiceCanRead, voiceStartTimeoutMs, watchdogAction, VOICE_START_TIMEOUT_MS, VOICE_FIRST_USE_TIMEOUT_MS,
} from './voicePicker.js';

// iPhone mutes the built-in speech voice while the ring/silent switch is on
// (recordings and background music, played through <audio>, still sound).
// The page can't change that without making the voice and the music cut each
// other off (navigator.audioSession "playback" is exclusive), so it only
// explains it.
// The first time this device speaks on an iPhone / iPad, the app explains the
// silent switch once (App.jsx registers the toast) in case the voice is still
// muted there.
const SILENT_HINT_KEY = 'verserain_silent_switch_hint';
let silentHint = null;
export function setSilentModeHint(fn) { silentHint = typeof fn === 'function' ? fn : null; }
function isIOSLike() {
  const ua = (typeof navigator !== 'undefined' && navigator.userAgent) || '';
  return /iPad|iPhone|iPod/.test(ua) || (/Macintosh/.test(ua) && (navigator.maxTouchPoints || 0) > 1);
}
export function noteSpeechStart() {
  if (!silentHint || !isIOSLike()) return;
  try {
    if (localStorage.getItem(SILENT_HINT_KEY)) return;
    localStorage.setItem(SILENT_HINT_KEY, '1');
  } catch { return; }
  const show = silentHint;
  setTimeout(() => show(), 1500);
}

// No voice for the language on this device (e.g. Arabic on a Mac without the
// Majed voice): the browser falls back to its default voice, which skips the
// text and reads only the digits. App.jsx registers a dialog explaining how
// to download the voice; shown at most once per language every few days.
let missingVoiceHint = null;
export function setMissingVoiceHint(fn) { missingVoiceHint = typeof fn === 'function' ? fn : null; }
export function noteMissingVoice(lang, voices, picked, override = null) {
  if (!missingVoiceHint) return;
  // 粵語 has its own hint ('yue' → 「粵語」), not 中文's.
  const prefix = isCantoneseLang(lang) ? 'yue' : String(lang || '').toLowerCase().split('-')[0];
  if (!prefix) return;
  const key = `verserain_missing_voice_${prefix}`;
  let lastShownAt = 0;
  try { lastShownAt = Number(localStorage.getItem(key)) || 0; } catch { /* storage off */ }
  if (!shouldHintMissingVoice({ voicesLoaded: (voices || []).length > 0, picked, override, lastShownAt })) return;
  try { localStorage.setItem(key, String(Date.now())); } catch { /* storage off */ }
  const show = missingVoiceHint;
  setTimeout(() => show(prefix), 600);
}

// Per-language fallback voice-name patterns. When the system has no voice
// tagged with the right BCP-47 lang prefix, we'd rather pick a voice whose
// NAME identifies the right language than let the OS auto-pick (which on
// iOS/macOS often falls through to a phonetically-wrong voice — e.g. the
// Arabic "Maged" voice for Persian text because both use Arabic script).
export const VOICE_NAME_FALLBACKS = {
  fa: [/soraya/i, /dariush/i, /persian/i, /farsi/i],
  ar: [/maged/i, /majed/i, /tarik/i, /laila/i, /arabic/i],
};
// Languages we must NEVER cross-pollinate from in an emergency fallback.
// Persian and Arabic share script but their phonetics are completely
// different — picking a voice from the wrong language sounds wrong to
// native ears of either side.
export const VOICE_LANG_BLOCKLIST = {
  fa: ['ar'], // never pick Arabic for Persian
  ar: ['fa'], // never pick Persian for Arabic (reverse case)
};

export function pickSpeechVoice(lang) {
  if (!('speechSynthesis' in window)) return null;
  // Skip any voice flagged as broken this session (see markSuspectVoice) —
  // a corrupted OS voice can wedge Chrome's whole TTS engine.
  const voices = window.speechSynthesis.getVoices().filter(v => !isSuspectVoice(v));
  const langPrefix = String(lang || '').toLowerCase().split('-')[0];
  const isAllowed = (v) => {
    const vp = String(v.lang || '').toLowerCase().split('-')[0];
    const block = VOICE_LANG_BLOCKLIST[langPrefix] || [];
    return !block.includes(vp);
  };

  // Fixed voices: 中文 Meijia / English Evan (Enhanced) win over any saved
  // picker selection. Other languages fall through to the normal pick below.
  const fixed = fixedVoiceForLang(voices, lang);
  if (fixed) return fixed;

  const byVersionRaw = localStorage.getItem('verseRain_voiceByVersion');
  let byVersion = {};
  try { byVersion = byVersionRaw ? JSON.parse(byVersionRaw) : {}; } catch (e) { byVersion = {}; }
  const activeVersion = initialBibleVersion();
  const savedVoiceKey = byVersion?.[activeVersion] || localStorage.getItem('verseRain_voiceName');
  if (savedVoiceKey) {
    // Match by stable voice identity (voiceURI). The picker now saves a
    // voiceId(); voiceMatchesSavedKey also accepts the legacy "name__lang"
    // form so previously-saved selections keep working. Using the unique
    // voiceURI is what fixes "picked a different same-named voice but the
    // sound never changed" on Android — name lookup always hit the first one.
    const exactByVersion = voices.find(v => voiceMatchesSavedKey(v, savedVoiceKey));
    // Only reuse the saved voice when its language matches the text being
    // spoken. The saved key is keyed to the app's ACTIVE version, but the
    // 雙語對調「朗讀第二語言」path calls this with the SECOND language's lang
    // while the active version is still the primary — without this guard we
    // handed e.g. a Chinese voice to Japanese text (iOS then read 日文 with a
    // 中文 voice, choppy). Normal playback is unaffected: there lang always
    // matches the active version's language, so this still returns the save.
    if (exactByVersion
        && voiceFitsLang(exactByVersion, lang)
        && isAllowed(exactByVersion)) return exactByVersion;
    // Legacy name-only save (`verseRain_voiceName`) could be stale state
    // from a different Bible version → validate before using.
    const byName = voices.find(v => v.name === savedVoiceKey);
    if (byName && voiceFitsLang(byName, lang) && isAllowed(byName)) {
      return byName;
    }
  }

  // Standard lang-prefix match.
  const exact = voices.find(v => v.lang?.toLowerCase() === String(lang).toLowerCase() && isAllowed(v));
  if (exact) return exact;
  const prefix = voices.find(v => voiceFitsLang(v, lang) && isAllowed(v));
  if (prefix) return prefix;

  // Name-based fallback for languages where the OS often lacks a properly-
  // tagged voice (e.g. Persian on desktop Chrome, or iOS variants that
  // mistag Persian voices). If the voice's NAME identifies the language
  // explicitly (e.g. "Soraya"), trust it — bypass the blocklist, because
  // the name is more reliable than a possibly-stale lang tag.
  const patterns = VOICE_NAME_FALLBACKS[langPrefix];
  if (patterns) {
    const byName = voices.find(v => patterns.some(p => p.test(v.name || '')));
    if (byName) return byName;
  }

  // Last resort: null — utterance.lang stays set, but we leave utterance.voice
  // unset rather than risk auto-fallback to a blocklisted voice. Speech may
  // be silent on systems that need an explicit voice, but at least it won't
  // mispronounce.
  return null;
}

// ─── Broken-voice watchdog ────────────────────────────────────────────────
// Chrome on macOS can wedge on a corrupted system voice: speak() reports
// speaking=true but 'start' never fires, and every later utterance hangs
// too (only a full browser restart recovers). If a *custom* voice hasn't
// fired 'start' within its window we cancel it, blacklist that voice for
// the session, and retry the same text with another voice (see
// retryWithDefaultVoice). A voice that has not spoken yet in this tab gets
// a longer window and one more try with the SAME voice first: macOS loads a
// voice the first time it is used, and a first-ever Greek utterance that
// lost the 1.2 s race used to be blacklisted for the whole session — every
// Greek verse after it was read by the English default voice ("Greek small
// letter gamma" …).
export { VOICE_START_TIMEOUT_MS, VOICE_FIRST_USE_TIMEOUT_MS };
const startedVoices = new Set(); // voiceId keys that produced a 'start' in this tab

export function hasVoiceStarted(voice) {
  return !!voice && startedVoices.has(voiceId(voice));
}
export function noteVoiceStarted(voice) {
  if (voice) startedVoices.add(voiceId(voice));
}

// Arms the watchdog for one queued utterance. `respeak()` queues the same
// voice again; `giveUp()` blacklists it and retries with another voice.
// `busyWhenQueued` (getter): something was already talking when this was queued, so a
// silent wait is just its turn in line — never cancel a waiting utterance
// (that is what deadlocks Chrome's macOS engine).
function armVoiceWatchdog({ utterance, started, ended, resolved, respeak, giveUp, busyWhenQueued }) {
  if (!utterance?.voice) return;
  const retriedSameVoice = !!utterance.__vrRespeak;
  const check = () => {
    if (started() || ended()) return;
    const synth = window.speechSynthesis;
    if (busyWhenQueued() && synth.speaking) { setTimeout(check, VOICE_START_TIMEOUT_MS); return; }
    if (resolved()) {
      // The flow has moved on but this never started: unwedge the engine, don't re-speak.
      markSuspectVoice(utterance.voice);
      synth.cancel();
      return;
    }
    if (watchdogAction({ voiceStartedBefore: hasVoiceStarted(utterance.voice), retriedSameVoice }) === 'respeak') {
      respeak();
      return;
    }
    giveUp();
  };
  const waitMs = retriedSameVoice ? VOICE_START_TIMEOUT_MS : voiceStartTimeoutMs(utterance.voice, startedVoices);
  setTimeout(check, waitMs + 50);
}

export function markSuspectVoice(voice) {
  try {
    if (voice?.voiceURI) sessionStorage.setItem('verseRain_suspect_voice', voice.voiceURI);
  } catch { /* storage unavailable */ }
}

export function isSuspectVoice(voice) {
  try {
    return !!voice?.voiceURI && sessionStorage.getItem('verseRain_suspect_voice') === voice.voiceURI;
  } catch { return false; }
}

// 長輩模式 reads a little slower. Set from App (elderMode); applies to every
// TTS utterance below (recorded human voices are untouched).
let SPEECH_RATE_SCALE = 1;
export function setSpeechRateScale(x) { SPEECH_RATE_SCALE = x > 0 ? x : 1; }
export function getSpeechRateScale() { return SPEECH_RATE_SCALE; }

// Cancel a stuck utterance and re-speak with another voice. Returns the
// retry utterance so callers can re-wire their own event handlers, or null
// when nothing on this device can read the text (the caller keeps its pacing).
export function retryWithDefaultVoice(stuckUtterance, text, rate, lang) {
  markSuspectVoice(stuckUtterance.voice);
  stuckUtterance.onend = null;
  stuckUtterance.onerror = null;
  window.speechSynthesis.cancel();
  // Another installed voice of the same language first; the browser's default
  // voice only when it can read the text's script — an English default voice
  // spells Greek letters one by one, so silence is kinder than that.
  const fallback = pickSpeechVoice(lang);
  if (!fallback && !defaultVoiceCanRead(text)) return null;
  const retry = new SpeechSynthesisUtterance(toSpeechText(text, lang));
  retry.lang = lang;
  retry.rate = rate * SPEECH_RATE_SCALE;
  retry.volume = 1;
  if (fallback) retry.voice = fallback;
  window.__speech_utterances = window.__speech_utterances || [];
  window.__speech_utterances.push(retry);
  setTimeout(() => { noteSpeechStart(); window.speechSynthesis.speak(retry); }, 100);
  return retry;
}

export function ensureSpeechVoices() {
  return new Promise(resolve => {
    if (!('speechSynthesis' in window)) {
      resolve([]);
      return;
    }
    const voices = window.speechSynthesis.getVoices();
    if (voices.length > 0) {
      resolve(voices);
      return;
    }
    const finish = () => resolve(window.speechSynthesis.getVoices());
    window.speechSynthesis.addEventListener?.('voiceschanged', finish, { once: true });
    setTimeout(finish, 900);
  });
}

export function estimateSpeechDuration(text, lang) {
  const value = String(text || '');
  const hasCjk = /[\u3400-\u9fff]/.test(value) || String(lang || '').startsWith('zh');
  const estimated = hasCjk ? value.length * 280 : value.length * 120;
  return Math.max(1800, Math.min(estimated + 2200, 30000));
}

// How long speakTextTimed waits for `end` before moving on anyway. The
// estimate is for normal speed; a slower voice (語速 0.5×, 長輩模式) takes
// longer, and cutting it short made the rain run ahead of the voice (the next
// phrase lit up while the last one was still being read) — so stretch it.
export function speechHoldCapMs(text, lang, effectiveRate = 1) {
  const r = Number(effectiveRate);
  const slow = Number.isFinite(r) && r > 0 && r < 1 ? 1 / Math.max(r, 0.1) : 1;
  return Math.round(estimateSpeechDuration(text, lang) * slow);
}

// hooks (小小手 read-along): { onStart(), onBoundary(charIndex), onEnd() } —
// the utterance's own events. charIndex is a UTF-16 offset into the SPOKEN
// string (toSpeechText(text, lang)), not into `text`.
export function speakTextTimed(text, rate = 1.0, lang = 'zh-TW', voiceOverride = null, hooks = null) {
  return new Promise(async resolve => {
    const hook = (name, arg) => { try { hooks?.[name]?.(arg); } catch { /* a read-along slip must never break speech */ } };
    const startedAt = Date.now();
    const minHoldMs = Math.min(estimateSpeechDuration(text, lang), 2200);
    if (!('speechSynthesis' in window)) {
      setTimeout(resolve, minHoldMs);
      return;
    }

    const loadedVoices = await ensureSpeechVoices();
    // An explicit voiceOverride (e.g. the 朗讀第二語言 picker) wins over the
    // per-version saved default; skip a suspect (session-blacklisted) override.
    const usableOverride = (voiceOverride && !isSuspectVoice(voiceOverride)) ? voiceOverride : null;
    const voice = usableOverride || pickSpeechVoice(lang);
    noteMissingVoice(lang, loadedVoices, voice, usableOverride);
    // No installed voice for this language and the device's default voice cannot
    // read its script → say nothing (the hint above says how to get the voice).
    const silent = !voice && !defaultVoiceCanRead(text);

    window.__speech_utterances = window.__speech_utterances || [];
    let resolved = false;
    let started = false;
    let ended = false;
    let current = null;
    const safeResolve = () => {
      if (resolved) return;
      const elapsed = Date.now() - startedAt;
      if (elapsed < minHoldMs) {
        setTimeout(safeResolve, minHoldMs - elapsed);
        return;
      }
      resolved = true;
      if (current) {
        current.onend = null;
        current.onerror = null;
        const idx = window.__speech_utterances.indexOf(current);
        if (idx !== -1) window.__speech_utterances.splice(idx, 1);
      }
      resolve();
    };
    const build = (withVoice) => {
      const u = new SpeechSynthesisUtterance(toSpeechText(text, lang));
      u.lang = lang;
      u.rate = rate * SPEECH_RATE_SCALE;
      u.volume = 1;
      if (withVoice) u.voice = withVoice;
      u.onstart = () => { started = true; noteVoiceStarted(withVoice); hook('onStart'); };
      if (hooks) u.onboundary = (ev) => hook('onBoundary', ev.charIndex);
      u.onend = () => { ended = true; hook('onEnd'); safeResolve(); };
      // Chrome may fire onerror immediately when audio is blocked.
      // Keep a human pace fallback instead of resolving instantly.
      u.onerror = () => {
        const fallbackMs = Math.min(estimateSpeechDuration(text, lang), 2800);
        setTimeout(safeResolve, fallbackMs);
      };
      window.__speech_utterances.push(u);
      return u;
    };
    let busyWhenQueued = false;
    const queue = (u, delay) => {
      current = u;
      setTimeout(() => {
        window.speechSynthesis.resume?.();
        noteSpeechStart();
        busyWhenQueued = !!(window.speechSynthesis.speaking || window.speechSynthesis.pending);
        window.speechSynthesis.speak(u);
      }, delay);
    };
    // Broken-voice watchdog: custom voice queued but 'start' never fired →
    // same voice once more (first use in this tab), else blacklist + another voice.
    const arm = () => armVoiceWatchdog({
      utterance: current,
      started: () => started,
      ended: () => ended,
      resolved: () => resolved,
      busyWhenQueued: () => busyWhenQueued,
      respeak: () => {
        window.speechSynthesis.cancel();
        const again = build(current.voice);
        again.__vrRespeak = true;
        queue(again, 100);
        arm();
      },
      giveUp: () => {
        const retry = retryWithDefaultVoice(current, text, rate, lang);
        if (!retry) { safeResolve(); return; }
        retry.onstart = () => { started = true; hook('onStart'); };
        if (hooks) retry.onboundary = (ev) => hook('onBoundary', ev.charIndex);
        retry.onend = () => { ended = true; hook('onEnd'); safeResolve(); };
        retry.onerror = () => setTimeout(safeResolve, 1500);
        current = retry;
      },
    });

    if (!silent) { queue(build(voice), 50); arm(); }
    // The pacing fallbacks never fire before the watchdog has had its say
    // (a first-use voice gets its long window, then one more normal one).
    const watchdogPatienceMs = voice
      ? voiceStartTimeoutMs(voice, startedVoices) + (hasVoiceStarted(voice) ? 0 : VOICE_START_TIMEOUT_MS) + 150
      : 0;
    setTimeout(safeResolve, Math.max(speechHoldCapMs(text, lang, rate * SPEECH_RATE_SCALE), watchdogPatienceMs));
    // If speech never starts, still wait a bit so blocks don't "speed-run".
    setTimeout(() => {
      if (!started && !ended) {
        setTimeout(safeResolve, Math.max(Math.min(estimateSpeechDuration(text, lang), 2200), watchdogPatienceMs - 600));
      }
    }, 600);
  });
}


export function stopSpeechIfActive() {
  if (!('speechSynthesis' in window)) return;
  if (window.speechSynthesis.speaking || window.speechSynthesis.pending) {
    window.speechSynthesis.cancel();
  }
}

export function speakText(text, rate = 1.0, lang = 'zh-TW') {
  return new Promise(async resolve => {
    if ('speechSynthesis' in window) {
      const loadedVoices = await ensureSpeechVoices();
      stopSpeechIfActive();

      // Use user's preferred voice if set
      // Voice key is stored as "name__lang" format (e.g. "Meijia (Enhanced)__zh-TW")
      let voice = null;
      try {
        voice = pickSpeechVoice(lang);
        noteMissingVoice(lang, loadedVoices, voice);
      } catch (e) { /* localStorage unavailable */ }
      // No installed voice for this language and the device's default voice
      // cannot read its script → say nothing rather than spell every letter.
      if (!voice && !defaultVoiceCanRead(text)) { resolve(); return; }

      window.__speech_utterances = window.__speech_utterances || [];
      let resolved = false;
      let started = false;
      let current = null;
      const safeResolve = () => {
        if (!resolved) {
          resolved = true;
          if (current) {
            current.onend = null;
            current.onerror = null;
            const idx = window.__speech_utterances.indexOf(current);
            if (idx !== -1) window.__speech_utterances.splice(idx, 1);
          }
          resolve();
        }
      };
      const build = (withVoice) => {
        const u = new SpeechSynthesisUtterance(toSpeechText(text, lang));
        u.lang = lang;
        u.rate = rate * SPEECH_RATE_SCALE;
        if (withVoice) u.voice = withVoice;
        u.onstart = () => { started = true; noteVoiceStarted(withVoice); };
        u.onend = safeResolve;
        u.onerror = safeResolve;
        // Chrome GC bug workaround: keep a global reference to the utterance
        // so the garbage collector doesn't reap it before the audio finishes.
        window.__speech_utterances.push(u);
        return u;
      };
      let busyWhenQueued = false;
      const queue = (u, delay) => {
        current = u;
        // Small delay to let iOS audio session settle after cancel(), then speak
        setTimeout(() => {
          noteSpeechStart();
          busyWhenQueued = !!(window.speechSynthesis.speaking || window.speechSynthesis.pending);
          window.speechSynthesis.speak(u);
        }, delay);
      };
      // Broken-voice watchdog: custom voice queued but 'start' never fired →
      // same voice once more (first use in this tab), else blacklist + another voice.
      const arm = () => armVoiceWatchdog({
        utterance: current,
        started: () => started,
        ended: () => resolved,
        resolved: () => resolved,
        busyWhenQueued: () => busyWhenQueued,
        respeak: () => {
          window.speechSynthesis.cancel();
          const again = build(current.voice);
          again.__vrRespeak = true;
          queue(again, 100);
          arm();
        },
        giveUp: () => {
          const retry = retryWithDefaultVoice(current, text, rate, lang);
          if (!retry) { safeResolve(); return; }
          retry.onstart = () => { started = true; };
          retry.onend = safeResolve;
          retry.onerror = safeResolve;
          current = retry;
        },
      });

      queue(build(voice), 50);
      arm();

      // Safety fallback — keep this generous so slower voices are not cut off early.
      const timeoutMs = Math.max(8000, Math.min(text.length * 500, 30000));
      setTimeout(safeResolve, timeoutMs);
    } else {
      resolve();
    }
  });
}
