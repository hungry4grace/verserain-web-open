// Masking for the 遮字背誦 (masked recall) mode: hide a chunk's text at
// four depths so the player must recall it instead of recognise it.
// Every depth keeps real letter cues — recall is never pure guessing:
//   0 入門 — first two and last two characters visible
//   1 一般 — first two characters visible
//   2 進階 — only the first and last characters visible
//   3 高手 — one anchor character (the first), fixed ●●, no length leaks
// A word is never cut: depth 0 keeps the whole first word. Digits stay
// visible at depths 0-2 (references and counts are anchors, not memory).

export const MASK_DEPTHS = [0, 1, 2, 3];
export const MASK_MULTIPLIER = [1.0, 1.2, 1.4, 1.6];

export function clampMaskDepth(depth) {
  const n = Number.parseInt(depth, 10);
  if (!Number.isFinite(n)) return 0;
  return Math.min(3, Math.max(0, n));
}

export function maskDepthMultiplier(depth) {
  return MASK_MULTIPLIER[clampMaskDepth(depth)] || 1;
}

const DOT = '●';
const isCjk = (s) => /[㐀-鿿぀-ヿ가-힯]/u.test(String(s || ''));
const visibleChars = (s) => Array.from(String(s || '')).filter((c) => /[\p{L}\p{N}]/u.test(c));

// First word of a CJK string: use the platform word segmenter when it is
// there, else the first two characters (most CJK words are 1-2 chars).
function firstCjkWord(text) {
  try {
    if (typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function') {
      const seg = new Intl.Segmenter('zh-Hant', { granularity: 'word' });
      for (const part of seg.segment(text)) if (part.isWordLike) return part.segment;
    }
  } catch { /* fall through */ }
  return Array.from(text).slice(0, 2).join('');
}

function dotsFor(chars, { keepDigits = false } = {}) {
  return chars.map((c) => (keepDigits && /[0-9]/.test(c) ? c : DOT)).join('');
}

const keepChar = (c) => /[0-9]/.test(c);

// Depth 0: first two and last two characters stay (short chunks keep
// only the first two, so nothing is ever fully revealed by this rule).
function firstTwoLastTwoMask(chars) {
  if (chars.length <= 4) return chars.slice(0, 2).join('') + dotsFor(chars.slice(2), { keepDigits: true });
  return chars.slice(0, 2).join('') + dotsFor(chars.slice(2, -2), { keepDigits: true }) + chars.slice(-2).join('');
}

// Depth 1: first two characters stay.
function firstTwoMask(chars) {
  return chars.slice(0, 2).join('') + dotsFor(chars.slice(2), { keepDigits: true });
}

// Depth 2: first and last characters stay, the middle is dotted. Short
// chunks (<=3) keep only the first, so nothing is ever fully revealed.
function firstLastMask(chars) {
  if (chars.length <= 3) return (chars[0] || '') + dotsFor(chars.slice(1), { keepDigits: true });
  return chars[0] + dotsFor(chars.slice(1, -1), { keepDigits: true }) + chars[chars.length - 1];
}

export function maskChunk(text, depth) {
  const d = clampMaskDepth(depth);
  const source = String(text || '').trim();
  if (!source) return source;

  const chars = visibleChars(source);
  if (!chars.length) return source;
  if (d >= 3) {
    // At least one anchor character per block, never the length.
    if (isCjk(source)) return chars[0] + DOT.repeat(2);
    const firstWord = source.split(/\s+/).filter(Boolean)[0] || '';
    const fw = visibleChars(firstWord);
    return (fw[0] || '') + ' ' + DOT.repeat(2);
  }
  if (isCjk(source)) {
    if (d === 0) return firstTwoLastTwoMask(chars);
    if (d === 1) return firstTwoMask(chars);
    return firstLastMask(chars); // d === 2
  }

  // Latin / space-delimited scripts: mask inside each word so spaces and
  // word boundaries stay readable.
  const words = source.split(/\s+/).filter(Boolean);
  if (d === 0) {
    if (words.length === 1) return firstTwoLastTwoMask(chars);
    return words.map((w, i) => {
      const wc = visibleChars(w);
      if (!wc.length) return w;
      if (i === 0) return wc.slice(0, 2).join('') + dotsFor(wc.slice(2), { keepDigits: true });
      if (i === words.length - 1) return dotsFor(wc.slice(0, -2), { keepDigits: true }) + wc.slice(-2).join('');
      return dotsFor(wc, { keepDigits: true });
    }).join(' ');
  }
  if (d === 1) {
    return words.map((w, i) => {
      const wc = visibleChars(w);
      if (!wc.length) return w;
      return i === 0 ? firstTwoMask(wc) : dotsFor(wc, { keepDigits: true });
    }).join(' ');
  }
  // d === 2: first letter of the first word, last letter of the last word.
  if (words.length === 1) return firstLastMask(chars);
  return words.map((w, i) => {
    const wc = visibleChars(w);
    if (!wc.length) return w;
    if (i === 0) return wc[0] + dotsFor(wc.slice(1), { keepDigits: true });
    if (i === words.length - 1) return dotsFor(wc.slice(0, -1), { keepDigits: true }) + wc[wc.length - 1];
    return dotsFor(wc, { keepDigits: true });
  }).join(' ');
}
