// Read-aloud preferences of the listening player (朗讀設定).
//
// 「讀經文出處」 — say the chapter and verse before each verse. It is ON by
// default, so nothing is stored until the listener turns it off ('0'); an
// absent or unreadable key means "on". The storage is a parameter so the tests
// run under `node --test` with a fake storage.

export const READ_REFERENCE_KEY = 'verseRainReadReference';

function safeStorage() {
  try { return globalThis.localStorage; } catch { return null; }
}

export function readReferenceEnabled(storage = safeStorage()) {
  try { return storage?.getItem(READ_REFERENCE_KEY) !== '0'; } catch { return true; }
}

export function writeReferenceEnabled(on, storage = safeStorage()) {
  try { storage?.setItem(READ_REFERENCE_KEY, on ? '1' : '0'); } catch { /* the in-memory choice still works */ }
}

// The player announces the reference only at the top of a fresh verse: not
// when the reading resumes mid-verse, not when a language swap restarts the
// verse, and not when the listener turned 「讀經文出處」 off.
export function shouldAnnounceReference({ resumeAt = 0, quickStart = false, readReference = true } = {}) {
  return readReference === true && !(Number(resumeAt) > 0) && !quickStart;
}

// '1×', '0.75×' — the chip shows the speed without a trailing '.00'.
export function speedLabel(speed) {
  const n = Number(speed);
  return `${Number.isFinite(n) ? n : 1}×`;
}
