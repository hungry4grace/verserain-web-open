// Game text prep — the tap-the-phrases game should only ever ask the player
// for Scripture itself. 台語 (verses_tw.js) psalm texts carry their title
// ascription inside the text — 〔大衛的詩，交與樂官〕 — and 〔或作…〕 variant
// notes appear in some verses. Tapping those as if they were verse phrases
// confuses players, first-timers worst of all, so the game strips every
// 〔…〕 block before splitting the verse into tiles. The reader and the
// result screens keep showing the full text.
// All 118 brackets in verses_tw.js sit hard against the surrounding text
// (no spaces), so plain removal can never disturb the intentional
// phrase-break spaces.
export function gameVerseText(text) {
  return String(text || '').replace(/〔[^〕]*〕/g, '');
}
