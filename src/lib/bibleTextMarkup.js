// bolls.life embeds translator markup inside the verse text. Stripping it
// wrongly is not cosmetic: an earlier version of this logic removed only the
// TAGS and left their contents, which is how src/verses_kjv.js came to ship
// verses reading "What man376 is he that feareth3373 the LORD3068" — the
// numbers are Strong's Concordance references that were never meant to be seen.
//
// Imported by both src/App.jsx (runtime secondary-language fetch) and
// scripts/build-inherit-land.mjs (data generation), so the two can't drift.

// 〔…〕 in a verse is the publisher talking, not Scripture: a psalm's title
// (〔大衛的詩，交與伶長。〕), who is speaking in the Song of Songs (〔新娘〕), a
// translator's note (〔或作「脫離惡者」〕, 〔原文作「弟兄」〕). None of it is
// shown or read — a reader skips it, and it throws the read-along off.
//
// One kind of 〔…〕 IS text: a sentence some manuscripts carry, printed in
// brackets at the END of a verse — the doxology of the Lord's Prayer in the
// Japanese 新改訳 (〔国と力と栄えは、とこしえにあなたのものだからです。アーメン。〕).
// A bracket that closes the text and is a sentence of its own stays; so does
// a text that is nothing but one bracket (never return an empty verse).
const BRACKET = /〔[^〔〕]*〕/gu;
const NOTE_OPENER = /^(?:或[作译譯]|原文|就是|意思|有古卷|「)/u;
export function stripBracketNotes(text) {
  const raw = String(text || '');
  if (!/[〔〕﹝﹞]/u.test(raw)) return raw;
  // The 台語 source writes some titles with the small bracket ﹝ … and drops
  // the opening one altogether on a few ("大衛的詩。〕耶和華啊…").
  let src = raw.replace(/﹝/gu, '〔').replace(/﹞/gu, '〕');
  const close = src.indexOf('〕');
  if (close >= 0 && !src.slice(0, close).includes('〔')) src = `〔${src}`;
  const out = src.replace(BRACKET, (block, at) => {
    const inner = block.slice(1, -1).trim();
    const before = src.slice(0, at);
    const closesText = !src.slice(at + block.length).trim();
    const sentence = /[。！？.!?」』”"]$/u.test(inner) && !NOTE_OPENER.test(inner);
    if (closesText && sentence) return block;
    // 徒 28:29 is nothing but 有古卷在此有〔…〕: the bracket is the verse.
    if (closesText && /有古卷[^〔〕。]*$/u.test(before)) return block;
    // Scripture's own aside about the name just given — 比拉王〔比拉就是瑣珥〕
    // (創 14:8) — unlike a translator's 〔就是亞哈謝〕, it names its subject.
    const aside = /^([^，。；：「」]{1,6})就是[^「」]+$/u.exec(inner);
    if (aside && before.slice(-(aside[1].length + 3)).includes(aside[1])) return block;
    return '';
  });
  return out.trim() ? out.replace(/^\s+/u, '') : raw;
}

// ─── Pointed Hebrew (WLC) ────────────────────────────────────────────────
// The Westminster Leningrad Codex carries vowel points (niqqud) AND the
// cantillation accents used to chant the text in synagogue. The vowels help a
// reader pronounce the words; the accents only crowd them. Keep the vowels,
// drop the accents — but first turn the one accent that matters for reading
// into structure: the athnach (U+0591) marks the main pause of the verse, the
// same caesura HAC encoded as a run of spaces, so it becomes the double space
// the Hebrew phrase splitter reads as a clause break.
//
// WLC also prints both readings where the written text (ketiv) and the read
// text (qere) differ: "[הֹוצֵא כ] (הַיְצֵ֣א ק)". Show only the word that is
// read aloud.
//
// Unaccented text (HAC, Delitzsch) passes through except for the meteg.
const HE_ACCENT = /[\u0591-\u05AF]/u;
export function plainPointedHebrew(text) {
  // A vowel typed twice in the source (Delitzsch's חֶֶרֶב) shows as a smudge.
  let s = String(text || '').replace(/\u05BD/gu, '').replace(/([\u05B0-\u05BB])\1/gu, '$1');
  if (!HE_ACCENT.test(s)) return s;
  return s
    .replace(/\[[^[\]]*\s\u05DB\]\s*/gu, '')
    // WLC's paragraph markers are a bare פ / ס standing alone ("יִיעָֽפוּ׃  פ").
    // Every real word in WLC is pointed, so an unpointed lone letter is layout.
    .replace(/(^|\s)[\u05E4\u05E1](?=\s|$)/gu, '$1')
    .replace(/\(([^()]*?)\s\u05E7\)/gu, '$1')
    .replace(/[\s\u00a0]+/gu, ' ')
    .replace(/\u0591(\S*) /gu, '\u0591$1  ')
    .replace(/[\u0591-\u05AF\u05C4\u05C5\u05C6]/gu, '')
    .replace(/ ?\u05C0 ?/gu, ' ')
    .replace(/ +\u05C3/gu, '\u05C3')
    // WLC writes holam male as letter + holam + bare vav (מִזְמֹור); readers
    // and fonts expect the dot on the vav (מִזְמוֹר). A vav with its own
    // vowel or dagesh is a consonant and is left alone.
    .replace(/\u05B9\u05D5(?![\u05B0-\u05C2\u05C7])/gu, '\u05D5\u05B9')
    .trim();
}

export function stripBollsMarkup(text) {
  const marked = plainPointedHebrew(text)
    .replace(/<br\s*\/?>/gi, ' ')
    // Contents-and-all: <S>3068</S> is a reference number, not a word.
    .replace(/<S>\s*\d+\s*<\/S>/gi, '')
    // Morphology tags after the number (SBLGNT: <m>V-AAI-3S</m>) are grammar
    // codes, not words — the generic tag strip below would keep their text.
    .replace(/<m>\s*[^<]*<\/m>/gi, '')
    .replace(/<sup>[\s\S]*?<\/sup>/gi, '')
    // Every other tag keeps its contents. <i> in CUV wraps words the
    // translators supplied; those are part of the verse and must stay.
    .replace(/<[^>]+>/g, '')
    // KJV carries translator notes appended AFTER the verse:
    //   "…shall inherit the earth. dwell: Heb. lodge in goodness"
    // Match on the marker rather than the colon, so real mid-verse colons
    // ("for our iniquities: the chastisement of our peace") survive.
    .replace(/\s+\S+:\s+(?:Heb\.|Gr\.|Chal\.|or,)[\s\S]*$/u, '')
    // Masoretic paragraph markers ({ס} setumah, {פ} petuhah, {ר} petuhah in
    // HAC's own encoding — bolls uses ר where the scroll uses פ) are layout
    // signals in the Hebrew source, not words — never render them.
    .replace(/\{[ספר]\}\s*/gu, '');
  // 〔…〕: notes, speaker labels, psalm titles.
  return stripBracketNotes(marked)
    .replace(/\s+([,.;:?!])/g, '$1')
    // Runs of 2+ whitespace are STRUCTURE, not sloppy formatting. bolls' Hebrew
    // text (HAC) encodes the Masoretic caesura as a run of non-breaking spaces:
    //   "כז··סור מרע ועשה־טוב····ושכן לעולם"
    //   "ד שמע ישראל··יהוה אלהינו יהוה אחד"   ← the Shema, split where tradition does
    // Collapsing that to a single space — which this function used to do — threw
    // away the only clause division Hebrew ships with. Preserved here as a
    // double space: invisible in HTML (which collapses whitespace when
    // rendering) but detectable by the phrase splitter.
    .replace(/[\s ]{2,}/g, '  ')
    .replace(/[\s ]/g, ' ')
    .trim();
}

// ─── Hebrew verse numerals ────────────────────────────────────────────────
// bolls prefixes every Hebrew verse with its number written in Hebrew letters,
// separated by the same gap it uses for the caesura:
//   "א··בני אם־תקח אמרי····ומצותי תצפן אתך"
// Left alone, those letters render as if they were scripture — a lone א sitting
// in the middle of Proverbs 2.
//
// They CANNOT be identified by shape: כה (25) is also "thus", לא (31) is "not",
// לו (36) is "to him" — all ordinary words, and all three really do open a verse
// somewhere in Psalm 119. Removal is only safe because the caller knows which
// verse it just fetched: we match ONE exact expected numeral, and only when the
// structural gap follows it.
const ONES = ['', 'א', 'ב', 'ג', 'ד', 'ה', 'ו', 'ז', 'ח', 'ט'];
const TENS = ['', 'י', 'כ', 'ל', 'מ', 'נ', 'ס', 'ע', 'פ', 'צ'];
const HUNDREDS = ['', 'ק', 'ר', 'ש', 'ת'];

export function hebrewVerseNumeral(n) {
  const num = Number(n);
  if (!Number.isInteger(num) || num < 1 || num > 499) return '';
  const out = HUNDREDS[Math.floor(num / 100)] || '';
  const rest = num % 100;
  // 15 and 16 are written טו / טז, never יה / יו — those spell the divine name.
  if (rest === 15) return out + 'טו';
  if (rest === 16) return out + 'טז';
  return out + (TENS[Math.floor(rest / 10)] || '') + (ONES[rest % 10] || '');
}

// Stored Hebrew sets (e.g. the published parasha texts) carry EVERY verse's
// numeral inline — "ט אלה תולדת נח … י ויולד נח … יא ותשחת" — because they
// were generated from whole-chapter payloads, so a leading-only strip can
// never clean them. When the caller knows the verse range the text covers,
// walk it in order: the marker for verse n is the first standalone token
// equal to that verse's numeral at or after the previous marker. Searching
// sequentially (and only within a verse-sized window) keeps genuine words
// that happen to look like numerals — a real לא ("not") inside verse 9 is
// never touched while hunting for verse 10's י.
// Also drops the {ס}/{פ} paragraph markers stored texts still carry.
export function stripHebrewVerseMarkers(text, startVerse, endVerse) {
  let out = String(text || '').replace(/\{[ספ]\}\s*/gu, '');
  const start = Number(startVerse);
  if (!out || !Number.isInteger(start) || start < 1) return out;
  const end = Number.isInteger(Number(endVerse)) && Number(endVerse) >= start
    ? Math.min(Number(endVerse), start + 80)
    : start;
  let pos = 0;
  for (let v = start; v <= end; v += 1) {
    const numeral = hebrewVerseNumeral(v);
    if (!numeral) continue;
    const window = out.slice(pos, pos + 400);
    const m = new RegExp(`(^|\\s)${numeral}(?=\\s|$)`, 'u').exec(window);
    if (!m) continue;
    const at = pos + m.index + m[1].length;
    // Remove the token plus ONE following space; other spacing (including
    // the double-space caesura) is structure and stays.
    out = out.slice(0, at) + out.slice(at + numeral.length + (out[at + numeral.length] === ' ' ? 1 : 0));
    pos = at;
  }
  return out;
}

export function stripLeadingVerseNumeral(text, verseNumber, { loose = false } = {}) {
  const numeral = hebrewVerseNumeral(verseNumber);
  if (!numeral) return String(text || '');
  // The trailing gap is what proves it is a marker and not the first word.
  // `loose` is only for bolls' chapter endpoint (get-text): it separates the
  // marker with a single ordinary space ("ט אלה תולדת נח"), unlike the
  // single-verse endpoint's non-breaking-space gap. There the caller holds
  // the verse object itself, so the prefix is known to be the marker — a
  // genuine opening word identical to the numeral would arrive doubled
  // (marker + word), and stripping one copy stays correct.
  return String(text || '').replace(new RegExp(`^${numeral}\\s${loose ? '+' : '{2,}'}`, 'u'), '');
}

// Hebrew stored for a whole passage (the parasha sets) keeps every verse's
// letter-number: "ט אלה תולדת נח … י ויולד נח …". The first one sits at the
// very start; the rest can't be told apart from real words — 「לא」 is 31,
// 「עד」 74 — so a caller that sees this shape fetches the passage verse by
// verse instead of guessing which words to drop.
export function startsWithVerseNumeral(text, verseNumber) {
  const numeral = hebrewVerseNumeral(verseNumber);
  return Boolean(numeral) && new RegExp(`^${numeral}\\s`, 'u').test(String(text || '').trim());
}

// "1|6:9-22" (normalizeVerseReferenceKey) → { from: 9, to: 22 }; a single
// verse gives from === to; a whole chapter or anything else gives null.
export function verseSpanFromKey(normalizedKey) {
  const m = /\|\d+:(\d+)(?:-(\d+))?$/.exec(String(normalizedKey || ''));
  if (!m) return null;
  const from = Number(m[1]);
  const to = m[2] ? Number(m[2]) : from;
  return to >= from ? { from, to } : null;
}
