// A custom set's entry is a reference ("歌 1:1-17") plus the text the editor
// fetched for it. For a long time that fetch stopped after 9 verses and left
// out any verse whose request failed, so many sets store only the first part
// of the passage their reference names. A reader then records the passage
// from their Bible — all of it — and the listen player spreads the few stored
// phrases over the whole recording: text and pointing hand far behind the
// voice. These helpers let the player notice and read the whole passage.
import { syllables } from './voiceAlign.js';
import { stripBracketNotes, verseSpanFromKey } from './bibleTextMarkup.js';

const HAN = /[㐀-鿿぀-ヿ]/;
// (〔…〕 notes, labels and titles are no longer fetched; older stored text has them.)
const lettersOf = (text) => [...stripBracketNotes(text)].filter(ch => /[\p{L}\p{N}]/u.test(ch)).join('').toLowerCase();

// Is the stored text short for the verses its reference names? Only then is
// the passage worth fetching: ten verses or more (the old cap), or very few
// letters per verse (verses dropped along the way).
export function looksCutShort(text, normalizedKey) {
  const span = verseSpanFromKey(normalizedKey);
  if (!span || span.to === span.from) return false;
  const verses = span.to - span.from + 1;
  if (verses >= 10) return true;
  const letters = lettersOf(text);
  if (!letters) return false;
  return letters.length / verses < (HAN.test(letters) ? 14 : 35);
}

// The fetched passage is the stored text plus more: it begins the same way,
// everything stored appears in it in order, and it is clearly longer. A
// different translation or a text the author rewrote does not qualify.
export function completesPassage(stored, passage) {
  const a = lettersOf(stored);
  const b = lettersOf(passage);
  if (a.length < 8 || b.length < a.length * 1.1) return false;
  const head = Math.min(12, a.length);
  if (b.slice(0, head) !== a.slice(0, head)) return false;
  let j = 0;
  for (let i = 0; i < b.length && j < a.length; i += 1) if (b[i] === a[j]) j += 1;
  return j === a.length;
}

// Which of the two was recorded? A reader who followed the app's screen read
// the stored (shorter) text; one who read from a Bible read the passage. The
// pace each would mean settles it — whichever is nearer to how people read
// aloud. Without a recording, or in a script syllables() can't count, the
// passage stands.
const TYPICAL_PACE = 0.23; // seconds of voice per syllable
export function recordingReadsPassage({ stored, passage, analysis, voiceDur }) {
  let voiced = 0;
  if (analysis?.speech) {
    voiced = analysis.speech[1] - analysis.speech[0];
    for (const [s, e] of analysis.pauses || []) voiced -= e - s;
  } else if (voiceDur > 0) {
    voiced = voiceDur * 0.8;
  }
  if (!(voiced > 0)) return true;
  const countable = (text) => { const n = syllables(stripBracketNotes(text)); return n >= lettersOf(text).length * 0.2 ? n : 0; };
  const a = countable(stored);
  const b = countable(passage);
  if (!a || !b) return true;
  const off = (n) => Math.abs(Math.log(voiced / n / TYPICAL_PACE));
  return off(b) <= off(a);
}
