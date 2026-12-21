// The 54 weekly Torah portions (妥拉 / Parashat HaShavua), in the traditional
// annual-cycle order. This is the single source of truth for the parasha verse
// sets (scripts/build-parasha.mjs) and the weekly rotation (src/lib/parasha.js).
//
// Verse ranges use STANDARD (Christian / CUV) chapter:verse numbering, because
// the primary language of the generated sets is Traditional Chinese (CUNP) and
// CUV uses standard numbering. At a handful of well-known seams the Masoretic
// (Hebrew / HAC) numbering differs by one or more verses (e.g. Genesis 31:55 =
// Hebrew 32:1; Exodus 7:26–29 = 8:1–4; Exodus 20 has 26 vs 23 verses; Leviticus
// 5 has 19 vs 26; Numbers 29/30; Deuteronomy 28/29). build-parasha.mjs fetches
// Hebrew with these numbers and WARNS on any verse the HAC chapter does not
// return, so seam mismatches surface in the dry-run for review before publish.
//
// `book` is the standard 1-66 book id (Genesis=1 … Deuteronomy=5).
// `range` is inclusive, within that single book. `keyVerses` are a DRAFT set of
// representative verses for the "memorize" set — pending David's review.

export const PARASHIYOT = [
  // ── Genesis / 創世記 (book 1) — 12 portions ──────────────────────────────
  { order: 1,  key: 'bereshit',     he: 'בְּרֵאשִׁית',     translit: 'Bereshit',     book: 1, range: { startCh: 1,  startV: 1,  endCh: 6,  endV: 8 },
    keyVerses: [{ c: 1, v: 1 }, { c: 1, v: 27 }, { c: 1, v: 31 }, { c: 2, v: 3 }, { c: 3, v: 15 }] },
  { order: 2,  key: 'noach',        he: 'נֹחַ',           translit: 'Noach',        book: 1, range: { startCh: 6,  startV: 9,  endCh: 11, endV: 32 },
    keyVerses: [{ c: 6, v: 9 }, { c: 8, v: 22 }, { c: 9, v: 13 }, { c: 9, v: 16 }] },
  { order: 3,  key: 'lech-lecha',   he: 'לֶךְ-לְךָ',       translit: 'Lech-Lecha',   book: 1, range: { startCh: 12, startV: 1,  endCh: 17, endV: 27 },
    keyVerses: [{ c: 12, v: 1 }, { c: 12, v: 2 }, { c: 12, v: 3 }, { c: 15, v: 6 }, { c: 17, v: 7 }] },
  { order: 4,  key: 'vayera',       he: 'וַיֵּרָא',         translit: 'Vayera',       book: 1, range: { startCh: 18, startV: 1,  endCh: 22, endV: 24 },
    keyVerses: [{ c: 18, v: 14 }, { c: 21, v: 1 }, { c: 22, v: 8 }, { c: 22, v: 14 }, { c: 22, v: 18 }] },
  { order: 5,  key: 'chayei-sarah', he: 'חַיֵּי שָׂרָה',    translit: 'Chayei Sarah', book: 1, range: { startCh: 23, startV: 1,  endCh: 25, endV: 18 },
    keyVerses: [{ c: 24, v: 27 }, { c: 24, v: 40 }, { c: 25, v: 8 }] },
  { order: 6,  key: 'toldot',       he: 'תּוֹלְדֹת',        translit: 'Toldot',       book: 1, range: { startCh: 25, startV: 19, endCh: 28, endV: 9 },
    keyVerses: [{ c: 25, v: 23 }, { c: 26, v: 3 }, { c: 26, v: 4 }, { c: 27, v: 28 }] },
  { order: 7,  key: 'vayetzei',     he: 'וַיֵּצֵא',         translit: 'Vayetzei',     book: 1, range: { startCh: 28, startV: 10, endCh: 32, endV: 2 },
    keyVerses: [{ c: 28, v: 15 }, { c: 28, v: 16 }, { c: 28, v: 17 }, { c: 31, v: 49 }] },
  { order: 8,  key: 'vayishlach',   he: 'וַיִּשְׁלַח',      translit: 'Vayishlach',   book: 1, range: { startCh: 32, startV: 3,  endCh: 36, endV: 43 },
    keyVerses: [{ c: 32, v: 26 }, { c: 32, v: 28 }, { c: 35, v: 10 }, { c: 35, v: 11 }] },
  { order: 9,  key: 'vayeshev',     he: 'וַיֵּשֶׁב',        translit: 'Vayeshev',     book: 1, range: { startCh: 37, startV: 1,  endCh: 40, endV: 23 },
    keyVerses: [{ c: 37, v: 3 }, { c: 39, v: 2 }, { c: 39, v: 21 }, { c: 39, v: 23 }] },
  { order: 10, key: 'miketz',       he: 'מִקֵּץ',          translit: 'Miketz',       book: 1, range: { startCh: 41, startV: 1,  endCh: 44, endV: 17 },
    keyVerses: [{ c: 41, v: 16 }, { c: 41, v: 38 }, { c: 41, v: 40 }, { c: 41, v: 52 }] },
  { order: 11, key: 'vayigash',     he: 'וַיִּגַּשׁ',       translit: 'Vayigash',     book: 1, range: { startCh: 44, startV: 18, endCh: 47, endV: 27 },
    keyVerses: [{ c: 45, v: 5 }, { c: 45, v: 7 }, { c: 45, v: 8 }, { c: 46, v: 4 }] },
  { order: 12, key: 'vayechi',      he: 'וַיְחִי',          translit: 'Vayechi',      book: 1, range: { startCh: 47, startV: 28, endCh: 50, endV: 26 },
    keyVerses: [{ c: 48, v: 15 }, { c: 48, v: 16 }, { c: 49, v: 10 }, { c: 49, v: 18 }, { c: 50, v: 20 }] },

  // ── Exodus / 出埃及記 (book 2) — 11 portions ─────────────────────────────
  { order: 13, key: 'shemot',       he: 'שְׁמוֹת',         translit: 'Shemot',       book: 2, range: { startCh: 1,  startV: 1,  endCh: 6,  endV: 1 },
    keyVerses: [{ c: 2, v: 24 }, { c: 3, v: 6 }, { c: 3, v: 14 }, { c: 3, v: 15 }, { c: 4, v: 12 }] },
  { order: 14, key: 'vaera',        he: 'וָאֵרָא',          translit: 'Vaera',        book: 2, range: { startCh: 6,  startV: 2,  endCh: 9,  endV: 35 },
    keyVerses: [{ c: 6, v: 6 }, { c: 6, v: 7 }, { c: 7, v: 5 }, { c: 9, v: 16 }] },
  { order: 15, key: 'bo',           he: 'בֹּא',            translit: 'Bo',           book: 2, range: { startCh: 10, startV: 1,  endCh: 13, endV: 16 },
    keyVerses: [{ c: 12, v: 13 }, { c: 12, v: 14 }, { c: 13, v: 8 }, { c: 13, v: 9 }] },
  { order: 16, key: 'beshalach',    he: 'בְּשַׁלַּח',       translit: 'Beshalach',    book: 2, range: { startCh: 13, startV: 17, endCh: 17, endV: 16 },
    keyVerses: [{ c: 14, v: 14 }, { c: 15, v: 2 }, { c: 15, v: 11 }, { c: 15, v: 26 }, { c: 17, v: 15 }] },
  { order: 17, key: 'yitro',        he: 'יִתְרוֹ',          translit: 'Yitro',        book: 2, range: { startCh: 18, startV: 1,  endCh: 20, endV: 26 },
    keyVerses: [{ c: 19, v: 5 }, { c: 19, v: 6 }, { c: 20, v: 2 }, { c: 20, v: 3 }, { c: 20, v: 12 }] },
  { order: 18, key: 'mishpatim',    he: 'מִשְׁפָּטִים',     translit: 'Mishpatim',    book: 2, range: { startCh: 21, startV: 1,  endCh: 24, endV: 18 },
    keyVerses: [{ c: 23, v: 2 }, { c: 23, v: 9 }, { c: 23, v: 20 }, { c: 23, v: 25 }, { c: 24, v: 7 }] },
  { order: 19, key: 'terumah',      he: 'תְּרוּמָה',        translit: 'Terumah',      book: 2, range: { startCh: 25, startV: 1,  endCh: 27, endV: 19 },
    keyVerses: [{ c: 25, v: 2 }, { c: 25, v: 8 }, { c: 25, v: 22 }] },
  { order: 20, key: 'tetzaveh',     he: 'תְּצַוֶּה',        translit: 'Tetzaveh',     book: 2, range: { startCh: 27, startV: 20, endCh: 30, endV: 10 },
    keyVerses: [{ c: 28, v: 2 }, { c: 29, v: 45 }, { c: 29, v: 46 }] },
  { order: 21, key: 'ki-tisa',      he: 'כִּי תִשָּׂא',      translit: 'Ki Tisa',      book: 2, range: { startCh: 30, startV: 11, endCh: 34, endV: 35 },
    keyVerses: [{ c: 31, v: 16 }, { c: 33, v: 14 }, { c: 34, v: 6 }, { c: 34, v: 7 }, { c: 34, v: 14 }] },
  { order: 22, key: 'vayakhel',     he: 'וַיַּקְהֵל',       translit: 'Vayakhel',     book: 2, range: { startCh: 35, startV: 1,  endCh: 38, endV: 20 },
    keyVerses: [{ c: 35, v: 2 }, { c: 35, v: 5 }, { c: 35, v: 21 }, { c: 35, v: 29 }] },
  { order: 23, key: 'pekudei',      he: 'פְקוּדֵי',         translit: 'Pekudei',      book: 2, range: { startCh: 38, startV: 21, endCh: 40, endV: 38 },
    keyVerses: [{ c: 39, v: 43 }, { c: 40, v: 34 }, { c: 40, v: 38 }] },

  // ── Leviticus / 利未記 (book 3) — 10 portions ────────────────────────────
  { order: 24, key: 'vayikra',      he: 'וַיִּקְרָא',       translit: 'Vayikra',      book: 3, range: { startCh: 1,  startV: 1,  endCh: 6,  endV: 7 },
    keyVerses: [{ c: 1, v: 2 }, { c: 4, v: 35 }, { c: 5, v: 17 }] },
  { order: 25, key: 'tzav',         he: 'צַו',            translit: 'Tzav',         book: 3, range: { startCh: 6,  startV: 8,  endCh: 8,  endV: 36 },
    keyVerses: [{ c: 6, v: 13 }, { c: 8, v: 12 }, { c: 8, v: 35 }] },
  { order: 26, key: 'shemini',      he: 'שְׁמִינִי',        translit: 'Shemini',      book: 3, range: { startCh: 9,  startV: 1,  endCh: 11, endV: 47 },
    keyVerses: [{ c: 9, v: 6 }, { c: 10, v: 3 }, { c: 11, v: 44 }, { c: 11, v: 45 }] },
  { order: 27, key: 'tazria',       he: 'תַזְרִיעַ',        translit: 'Tazria',       book: 3, range: { startCh: 12, startV: 1,  endCh: 13, endV: 59 },
    keyVerses: [{ c: 12, v: 2 }, { c: 13, v: 45 }, { c: 13, v: 46 }] },
  { order: 28, key: 'metzora',      he: 'מְצֹרָע',          translit: 'Metzora',      book: 3, range: { startCh: 14, startV: 1,  endCh: 15, endV: 33 },
    keyVerses: [{ c: 14, v: 2 }, { c: 14, v: 34 }, { c: 15, v: 31 }] },
  { order: 29, key: 'acharei-mot',  he: 'אַחֲרֵי מוֹת',     translit: 'Acharei Mot',  book: 3, range: { startCh: 16, startV: 1,  endCh: 18, endV: 30 },
    keyVerses: [{ c: 16, v: 30 }, { c: 17, v: 11 }, { c: 18, v: 4 }, { c: 18, v: 5 }] },
  { order: 30, key: 'kedoshim',     he: 'קְדֹשִׁים',        translit: 'Kedoshim',     book: 3, range: { startCh: 19, startV: 1,  endCh: 20, endV: 27 },
    keyVerses: [{ c: 19, v: 2 }, { c: 19, v: 18 }, { c: 19, v: 34 }, { c: 20, v: 7 }, { c: 20, v: 26 }] },
  { order: 31, key: 'emor',         he: 'אֱמֹר',           translit: 'Emor',         book: 3, range: { startCh: 21, startV: 1,  endCh: 24, endV: 23 },
    keyVerses: [{ c: 22, v: 31 }, { c: 22, v: 32 }, { c: 23, v: 3 }, { c: 23, v: 22 }] },
  { order: 32, key: 'behar',        he: 'בְּהַר',           translit: 'Behar',        book: 3, range: { startCh: 25, startV: 1,  endCh: 26, endV: 2 },
    keyVerses: [{ c: 25, v: 10 }, { c: 25, v: 17 }, { c: 25, v: 23 }, { c: 25, v: 38 }] },
  { order: 33, key: 'bechukotai',   he: 'בְּחֻקֹּתַי',      translit: 'Bechukotai',   book: 3, range: { startCh: 26, startV: 3,  endCh: 27, endV: 34 },
    keyVerses: [{ c: 26, v: 3 }, { c: 26, v: 9 }, { c: 26, v: 11 }, { c: 26, v: 12 }, { c: 26, v: 13 }] },

  // ── Numbers / 民數記 (book 4) — 10 portions ──────────────────────────────
  { order: 34, key: 'bamidbar',     he: 'בְּמִדְבַּר',      translit: 'Bamidbar',     book: 4, range: { startCh: 1,  startV: 1,  endCh: 4,  endV: 20 },
    keyVerses: [{ c: 1, v: 2 }, { c: 2, v: 2 }, { c: 3, v: 13 }] },
  { order: 35, key: 'naso',         he: 'נָשֹׂא',           translit: 'Naso',         book: 4, range: { startCh: 4,  startV: 21, endCh: 7,  endV: 89 },
    keyVerses: [{ c: 6, v: 24 }, { c: 6, v: 25 }, { c: 6, v: 26 }, { c: 6, v: 27 }] },
  { order: 36, key: 'behaalotecha', he: 'בְּהַעֲלֹתְךָ',    translit: 'Behaalotecha', book: 4, range: { startCh: 8,  startV: 1,  endCh: 12, endV: 16 },
    keyVerses: [{ c: 9, v: 18 }, { c: 10, v: 35 }, { c: 10, v: 36 }, { c: 11, v: 23 }, { c: 12, v: 3 }] },
  { order: 37, key: 'shelach',      he: 'שְׁלַח',          translit: 'Shelach',      book: 4, range: { startCh: 13, startV: 1,  endCh: 15, endV: 41 },
    keyVerses: [{ c: 13, v: 30 }, { c: 14, v: 9 }, { c: 14, v: 18 }, { c: 15, v: 39 }, { c: 15, v: 41 }] },
  { order: 38, key: 'korach',       he: 'קֹרַח',           translit: 'Korach',       book: 4, range: { startCh: 16, startV: 1,  endCh: 18, endV: 32 },
    keyVerses: [{ c: 16, v: 5 }, { c: 16, v: 7 }, { c: 17, v: 5 }, { c: 18, v: 7 }] },
  { order: 39, key: 'chukat',       he: 'חֻקַּת',          translit: 'Chukat',       book: 4, range: { startCh: 19, startV: 1,  endCh: 22, endV: 1 },
    keyVerses: [{ c: 20, v: 12 }, { c: 21, v: 8 }, { c: 21, v: 9 }, { c: 21, v: 17 }] },
  { order: 40, key: 'balak',        he: 'בָּלָק',          translit: 'Balak',        book: 4, range: { startCh: 22, startV: 2,  endCh: 25, endV: 9 },
    keyVerses: [{ c: 23, v: 19 }, { c: 23, v: 21 }, { c: 24, v: 5 }, { c: 24, v: 9 }, { c: 24, v: 17 }] },
  { order: 41, key: 'pinchas',      he: 'פִּינְחָס',        translit: 'Pinchas',      book: 4, range: { startCh: 25, startV: 10, endCh: 29, endV: 40 },
    keyVerses: [{ c: 25, v: 12 }, { c: 25, v: 13 }, { c: 27, v: 16 }, { c: 27, v: 17 }, { c: 28, v: 2 }] },
  { order: 42, key: 'matot',        he: 'מַטּוֹת',          translit: 'Matot',        book: 4, range: { startCh: 30, startV: 1,  endCh: 32, endV: 42 },
    keyVerses: [{ c: 30, v: 2 }, { c: 32, v: 6 }, { c: 32, v: 23 }] },
  { order: 43, key: 'masei',        he: 'מַסְעֵי',          translit: 'Masei',        book: 4, range: { startCh: 33, startV: 1,  endCh: 36, endV: 13 },
    keyVerses: [{ c: 33, v: 2 }, { c: 33, v: 53 }, { c: 35, v: 33 }, { c: 35, v: 34 }] },

  // ── Deuteronomy / 申命記 (book 5) — 11 portions ──────────────────────────
  { order: 44, key: 'devarim',      he: 'דְּבָרִים',        translit: 'Devarim',      book: 5, range: { startCh: 1,  startV: 1,  endCh: 3,  endV: 22 },
    keyVerses: [{ c: 1, v: 11 }, { c: 1, v: 17 }, { c: 1, v: 21 }, { c: 1, v: 30 }, { c: 3, v: 22 }] },
  { order: 45, key: 'vaetchanan',   he: 'וָאֶתְחַנַּן',     translit: 'Vaetchanan',   book: 5, range: { startCh: 3,  startV: 23, endCh: 7,  endV: 11 },
    keyVerses: [{ c: 4, v: 29 }, { c: 5, v: 6 }, { c: 6, v: 4 }, { c: 6, v: 5 }, { c: 6, v: 7 }, { c: 7, v: 9 }] },
  { order: 46, key: 'eikev',        he: 'עֵקֶב',           translit: 'Eikev',        book: 5, range: { startCh: 7,  startV: 12, endCh: 11, endV: 25 },
    keyVerses: [{ c: 8, v: 3 }, { c: 8, v: 10 }, { c: 8, v: 18 }, { c: 10, v: 12 }, { c: 11, v: 13 }] },
  { order: 47, key: 'reeh',         he: 'רְאֵה',           translit: "Re'eh",        book: 5, range: { startCh: 11, startV: 26, endCh: 16, endV: 17 },
    keyVerses: [{ c: 11, v: 26 }, { c: 11, v: 27 }, { c: 11, v: 28 }, { c: 13, v: 4 }, { c: 15, v: 11 }] },
  { order: 48, key: 'shoftim',      he: 'שֹׁפְטִים',        translit: 'Shoftim',      book: 5, range: { startCh: 16, startV: 18, endCh: 21, endV: 9 },
    keyVerses: [{ c: 16, v: 20 }, { c: 18, v: 15 }, { c: 18, v: 18 }, { c: 20, v: 4 }] },
  { order: 49, key: 'ki-teitzei',   he: 'כִּי תֵצֵא',       translit: 'Ki Teitzei',   book: 5, range: { startCh: 21, startV: 10, endCh: 25, endV: 19 },
    keyVerses: [{ c: 22, v: 1 }, { c: 24, v: 19 }, { c: 25, v: 17 }, { c: 25, v: 19 }] },
  { order: 50, key: 'ki-tavo',      he: 'כִּי תָבוֹא',      translit: 'Ki Tavo',      book: 5, range: { startCh: 26, startV: 1,  endCh: 29, endV: 9 },
    keyVerses: [{ c: 26, v: 5 }, { c: 26, v: 11 }, { c: 28, v: 1 }, { c: 28, v: 6 }, { c: 28, v: 13 }] },
  { order: 51, key: 'nitzavim',     he: 'נִצָּבִים',        translit: 'Nitzavim',     book: 5, range: { startCh: 29, startV: 10, endCh: 30, endV: 20 },
    keyVerses: [{ c: 29, v: 29 }, { c: 30, v: 6 }, { c: 30, v: 11 }, { c: 30, v: 14 }, { c: 30, v: 19 }, { c: 30, v: 20 }] },
  { order: 52, key: 'vayelech',     he: 'וַיֵּלֶךְ',        translit: 'Vayelech',     book: 5, range: { startCh: 31, startV: 1,  endCh: 31, endV: 30 },
    keyVerses: [{ c: 31, v: 6 }, { c: 31, v: 7 }, { c: 31, v: 8 }, { c: 31, v: 12 }] },
  { order: 53, key: 'haazinu',      he: 'הַאֲזִינוּ',        translit: 'Haazinu',      book: 5, range: { startCh: 32, startV: 1,  endCh: 32, endV: 52 },
    keyVerses: [{ c: 32, v: 3 }, { c: 32, v: 4 }, { c: 32, v: 7 }, { c: 32, v: 39 }, { c: 32, v: 47 }] },
  { order: 54, key: 'vzot-haberachah', he: 'וְזֹאת הַבְּרָכָה', translit: "V'Zot HaBerachah", book: 5, range: { startCh: 33, startV: 1, endCh: 34, endV: 12 },
    keyVerses: [{ c: 33, v: 27 }, { c: 33, v: 29 }, { c: 34, v: 10 }] },
];

// Chinese (CUV) book names for the five books of the Torah, keyed by book id.
export const TORAH_BOOK_ZH = { 1: '創世記', 2: '出埃及記', 3: '利未記', 4: '民數記', 5: '申命記' };
// Short Chinese book abbreviations (for compact references like 創 1:1).
export const TORAH_BOOK_ZH_SHORT = { 1: '創', 2: '出', 3: '利', 4: '民', 5: '申' };
// English book names (used for English/Hebrew reference strings if needed).
export const TORAH_BOOK_EN = { 1: 'Genesis', 2: 'Exodus', 3: 'Leviticus', 4: 'Numbers', 5: 'Deuteronomy' };
// Hebrew book names.
export const TORAH_BOOK_HE = { 1: 'בראשית', 2: 'שמות', 3: 'ויקרא', 4: 'במדבר', 5: 'דברים' };

// Chinese name of each portion (the meaning of its opening Hebrew word), as used
// by hebrewjourney.org's 每週妥拉 titles — so the set titles carry a Chinese name,
// not only the Hebrew/transliteration. (vzot-haberachah is read on Simchat Torah,
// not in the weekly cycle, so its Chinese name below is our own rendering.)
export const PARASHA_ZH_TITLE = {
  bereshit: '起初', noach: '挪亞', 'lech-lecha': '你要離開', vayera: '耶和華顯現',
  'chayei-sarah': '撒拉的一生', toldot: '後代', vayetzei: '他離開', vayishlach: '他打發',
  vayeshev: '他住(安頓)在', miketz: '過了', vayigash: '他挨近', vayechi: '他住在',
  shemot: '名字', vaera: '我顯現', bo: '進去', beshalach: '他容去的時候', yitro: '葉忒羅',
  mishpatim: '典章', terumah: '禮物', tetzaveh: '你要吩咐', 'ki-tisa': '你要按',
  vayakhel: '他招聚', pekudei: '總數', vayikra: '他呼叫', tzav: '你要吩咐', shemini: '第八天',
  tazria: '她懷孕', metzora: '大痲瘋', 'acharei-mot': '死了之後', kedoshim: '你們要聖潔',
  emor: '告訴', behar: '在西乃山上', bechukotai: '我的律例', bamidbar: '在(西乃)曠野',
  naso: '數點', behaalotecha: '點(燈)的時候', shelach: '你打發人去', korach: '可拉',
  chukat: '律例', balak: '巴勒', pinchas: '非尼哈', matot: '各支派', masei: '所行的路程',
  devarim: '所說的話', vaetchanan: '我懇求', eikev: '果然聽從', reeh: '看哪', shoftim: '審判官',
  'ki-teitzei': '你出去的時候', 'ki-tavo': '你進去', nitzavim: '站在(神)面前', vayelech: '他去',
  haazinu: '側耳', 'vzot-haberachah': '這是祝福',
};

// Format a parasha's verse range for display, e.g. "創 1:1–6:8".
export function formatParashaRange(p, bookMap = TORAH_BOOK_ZH_SHORT) {
  const b = bookMap[p.book] || '';
  const { startCh, startV, endCh, endV } = p.range;
  return startCh === endCh
    ? `${b} ${startCh}:${startV}–${endV}`
    : `${b} ${startCh}:${startV}–${endCh}:${endV}`;
}

// Per-language parasha title (the meaning of the opening Hebrew word) for the
// 18 UI languages besides Traditional Chinese (which uses PARASHA_ZH_TITLE).
// Machine-drafted from the Chinese/English meanings; proper names (Noach,
// Yitro, Korach, Balak, Pinchas) use each language's conventional biblical
// spelling. See parashaTitle() for lookup with fallback.
export const PARASHA_TITLE_I18N = {
  bereshit: { en: 'In the Beginning', cuvs: '起初', fa: 'در آغاز', ar: 'في البدء', he: 'בְּרֵאשִׁית', ja: '初めに', ko: '태초에', es: 'En el principio', tr: 'Başlangıçta', de: 'Am Anfang', my: 'အစအဦး၌', vi: 'Lúc ban đầu', id: 'Pada mulanya', ms: 'Pada mulanya', pt: 'No princípio', fr: 'Au commencement', ru: 'В начале', hi: 'आदि में', km: 'នៅដើមដំបូង' },
  noach: { en: 'Noah', cuvs: '挪亚', fa: 'نوح', ar: 'نوح', he: 'נֹחַ', ja: 'ノア', ko: '노아', es: 'Noé', tr: 'Nuh', de: 'Noah', my: 'နောဧ', vi: 'Nô-ê', id: 'Nuh', ms: 'Nuh', pt: 'Noé', fr: 'Noé', ru: 'Ной', hi: 'नूह', km: 'ណូអេ' },
  'lech-lecha': { en: 'Go Forth', cuvs: '你要离开', fa: 'بیرون برو', ar: 'اذهب', he: 'לֵךְ־לְךָ', ja: '行きなさい', ko: '떠나라', es: 'Vete', tr: 'Git', de: 'Geh hinaus', my: 'ထွက်သွားလော့', vi: 'Hãy đi', id: 'Pergilah', ms: 'Pergilah', pt: 'Vai-te', fr: 'Va-t\'en', ru: 'Пойди', hi: 'चले जाओ', km: 'ចូរចេញទៅ' },
  vayera: { en: 'And He Appeared', cuvs: '耶和华显现', fa: 'و ظاهر شد', ar: 'فظهر', he: 'וַיֵּרָא', ja: '主は現れた', ko: '나타나셨다', es: 'Y se apareció', tr: 'Ve göründü', de: 'Und er erschien', my: 'ထင်ရှားတော်မူ၏', vi: 'Ngài hiện ra', id: 'Ia menampakkan diri', ms: 'Dia menampakkan diri', pt: 'E apareceu', fr: 'Et il apparut', ru: 'И явился', hi: 'और वह प्रकट हुआ', km: 'ហើយទ្រង់បានលេចមក' },
  'chayei-sarah': { en: 'Life of Sarah', cuvs: '撒拉的一生', fa: 'زندگی سارا', ar: 'حياة سارة', he: 'חַיֵּי שָׂרָה', ja: 'サラの生涯', ko: '사라의 생애', es: 'Vida de Sara', tr: 'Sara\'nın ömrü', de: 'Das Leben Saras', my: 'စာရာ၏ အသက်တာ', vi: 'Cuộc đời Sa-ra', id: 'Kehidupan Sara', ms: 'Kehidupan Sara', pt: 'A vida de Sara', fr: 'La vie de Sara', ru: 'Жизнь Сарры', hi: 'सारा का जीवन', km: 'ជីវិតរបស់សារ៉ា' },
  toldot: { en: 'Generations', cuvs: '后代', fa: 'نسل‌ها', ar: 'الأنساب', ja: '子孫', ko: '후손', he: 'תּוֹלְדֹת', es: 'Descendencia', tr: 'Soy', de: 'Nachkommen', my: 'အမျိုးအနွယ်', vi: 'Dòng dõi', id: 'Keturunan', ms: 'Keturunan', pt: 'Descendência', fr: 'Descendance', ru: 'Родословие', hi: 'वंशज', km: 'ពូជពង្ស' },
  vayetzei: { en: 'And He Went Out', cuvs: '他离开', fa: 'و بیرون رفت', ar: 'فخرج', he: 'וַיֵּצֵא', ja: '出て行った', ko: '떠나갔다', es: 'Y salió', tr: 'Ve çıktı', de: 'Und er ging hinaus', my: 'ထွက်သွား၏', vi: 'Ông ra đi', id: 'Ia keluar', ms: 'Dia keluar', pt: 'E saiu', fr: 'Et il sortit', ru: 'И вышел', hi: 'और वह निकला', km: 'ហើយគាត់បានចាកចេញ' },
  vayishlach: { en: 'And He Sent', cuvs: '他打发', fa: 'و فرستاد', ar: 'فأرسل', he: 'וַיִּשְׁלַח', ja: '遣わした', ko: '보냈다', es: 'Y envió', tr: 'Ve gönderdi', de: 'Und er sandte', my: 'စေလွှတ်၏', vi: 'Ông sai đi', id: 'Ia mengutus', ms: 'Dia mengutus', pt: 'E enviou', fr: 'Et il envoya', ru: 'И послал', hi: 'और उसने भेजा', km: 'ហើយគាត់បានចាត់ឲ្យទៅ' },
  vayeshev: { en: 'And He Settled', cuvs: '他住(安顿)在', fa: 'و ساکن شد (اقامت گزید)', ar: 'فأقام (استقر)', he: 'וַיֵּשֶׁב', ja: '住んだ(定住した)', ko: '거주하였다(정착)', es: 'Y habitó (se asentó)', tr: 'Ve yerleşti (oturdu)', de: 'Und er wohnte (ließ sich nieder)', my: 'နေထိုင်၏ (အခြေချ)', vi: 'Ông định cư (an cư)', id: 'Ia menetap (bermukim)', ms: 'Dia menetap (bermastautin)', pt: 'E habitou (assentou-se)', fr: 'Et il demeura (s\'établit)', ru: 'И поселился (обосновался)', hi: 'और वह बस गया (ठहर गया)', km: 'ហើយគាត់បានតាំងទីលំនៅ (រស់នៅ)' },
  miketz: { en: 'At the End', cuvs: '过了', fa: 'در پایان', ar: 'في النهاية', he: 'מִקֵּץ', ja: '終わりに', ko: '끝에', es: 'Al cabo', tr: 'Sonunda', de: 'Am Ende', my: 'ကုန်လွန်ပြီးနောက်', vi: 'Vào cuối', id: 'Pada akhir', ms: 'Pada akhir', pt: 'Ao fim', fr: 'Au bout', ru: 'По прошествии', hi: 'अंत में', km: 'នៅចុងបញ្ចប់' },
  vayigash: { en: 'And He Approached', cuvs: '他挨近', fa: 'و نزدیک شد', ar: 'فاقترب', he: 'וַיִּגַּשׁ', ja: '近づいた', ko: '가까이 나아갔다', es: 'Y se acercó', tr: 'Ve yaklaştı', de: 'Und er trat heran', my: 'အနီးသို့ချဉ်းကပ်၏', vi: 'Ông đến gần', id: 'Ia mendekat', ms: 'Dia menghampiri', pt: 'E se aproximou', fr: 'Et il s\'approcha', ru: 'И подошёл', hi: 'और वह निकट आया', km: 'ហើយគាត់បានចូលមកជិត' },
  vayechi: { en: 'And He Lived', cuvs: '他住在', fa: 'و زندگی کرد', ar: 'فعاش', he: 'וַיְחִי', ja: '生きた', ko: '살았다', es: 'Y vivió', tr: 'Ve yaşadı', de: 'Und er lebte', my: 'အသက်ရှင်နေထိုင်၏', vi: 'Ông sống', id: 'Ia hidup', ms: 'Dia hidup', pt: 'E viveu', fr: 'Et il vécut', ru: 'И жил', hi: 'और वह जीवित रहा', km: 'ហើយគាត់បានរស់នៅ' },
  shemot: { en: 'Names', cuvs: '名字', fa: 'نام‌ها', ar: 'الأسماء', he: 'שְׁמוֹת', ja: '名前', ko: '이름들', es: 'Nombres', tr: 'İsimler', de: 'Namen', my: 'နာမည်များ', vi: 'Các tên', id: 'Nama-nama', ms: 'Nama-nama', pt: 'Nomes', fr: 'Noms', ru: 'Имена', hi: 'नाम', km: 'ឈ្មោះ' },
  vaera: { en: 'And I Appeared', cuvs: '我显现', fa: 'و من ظاهر شدم', ar: 'وظهرتُ', he: 'וָאֵרָא', ja: 'わたしは現れた', ko: '내가 나타났다', es: 'Y me aparecí', tr: 'Ve göründüm', de: 'Und ich erschien', my: 'ငါထင်ရှားပြ၏', vi: 'Ta đã hiện ra', id: 'Aku menampakkan diri', ms: 'Aku menampakkan diri', pt: 'E eu apareci', fr: 'Et je suis apparu', ru: 'И Я явился', hi: 'और मैं प्रकट हुआ', km: 'ហើយយើងបានលេចមក' },
  bo: { en: 'Go In', cuvs: '进去', fa: 'داخل شو', ar: 'ادخل', he: 'בֹּא', ja: '入りなさい', ko: '들어가라', es: 'Entra', tr: 'Gir', de: 'Geh hinein', my: 'ဝင်လော့', vi: 'Hãy vào', id: 'Masuklah', ms: 'Masuklah', pt: 'Entra', fr: 'Entre', ru: 'Войди', hi: 'भीतर जा', km: 'ចូរចូលទៅ' },
  beshalach: { en: 'When He Let Go', cuvs: '他容去的时候', fa: 'هنگامی که رها کرد', ar: 'حين أطلق', he: 'בְּשַׁלַּח', ja: '去らせたとき', ko: '내보냈을 때', es: 'Cuando dejó ir', tr: 'Salıverince', de: 'Als er ziehen ließ', my: 'လွှတ်လိုက်သောအခါ', vi: 'Khi ông cho đi', id: 'Ketika ia melepas pergi', ms: 'Ketika dia melepaskan pergi', pt: 'Quando deixou ir', fr: 'Lorsqu\'il laissa partir', ru: 'Когда отпустил', hi: 'जब उसने जाने दिया', km: 'កាលគាត់បានឲ្យចេញទៅ' },
  yitro: { en: 'Jethro', cuvs: '叶忒罗', fa: 'يترون', ar: 'يثرون', he: 'יִתְרוֹ', ja: 'エテロ', ko: '이드로', es: 'Jetro', tr: 'Yitro', de: 'Jitro', my: 'ယေသရော', vi: 'Giê-trô', id: 'Yitro', ms: 'Yitro', pt: 'Jetro', fr: 'Jéthro', ru: 'Иофор', hi: 'यित्रो', km: 'យេត្រូ' },
  mishpatim: { en: 'Ordinances', cuvs: '典章', fa: 'احکام', ar: 'الأحكام', he: 'מִשְׁפָּטִים', ja: 'おきて', ko: '규례', es: 'Ordenanzas', tr: 'Hükümler', de: 'Rechtsordnungen', my: 'ပညတ်တရားများ', vi: 'Luật lệ', id: 'Peraturan', ms: 'Peraturan', pt: 'Ordenanças', fr: 'Ordonnances', ru: 'Законы', hi: 'नियम', km: 'ច្បាប់ទម្លាប់' },
  terumah: { en: 'Offering', cuvs: '礼物', fa: 'هدیه', ar: 'تقدمة', he: 'תְּרוּמָה', ja: 'ささげ物', ko: '예물', es: 'Ofrenda', tr: 'Sunu', de: 'Opfergabe', my: 'ပူဇော်သကာ', vi: 'Lễ vật', id: 'Persembahan', ms: 'Persembahan', pt: 'Oferta', fr: 'Offrande', ru: 'Приношение', hi: 'भेंट', km: 'តង្វាយ' },
  tetzaveh: { en: 'You Shall Command', cuvs: '你要吩咐', fa: 'امر کن', ar: 'وتأمر', he: 'תְּצַוֶּה', ja: '命じなさい', ko: '명령하라', es: 'Ordenarás', tr: 'Emredeceksin', de: 'Du sollst gebieten', my: 'မှာထားရမည်', vi: 'Ngươi sẽ truyền', id: 'Engkau harus memerintahkan', ms: 'Engkau hendaklah memerintahkan', pt: 'Ordenarás', fr: 'Tu ordonneras', ru: 'Прикажи', hi: 'तू आज्ञा देना', km: 'អ្នកត្រូវបញ្ជា' },
  'ki-tisa': { en: 'When You Take (a Census)', cuvs: '你要按(数点)', fa: 'هنگامی که بشماری (سرشماری)', ar: 'حين تُحصي (تعداد)', he: 'כִּי תִשָּׂא', ja: '数える(人口調査)とき', ko: '셀 때(인구 조사)', es: 'Cuando hagas el censo', tr: 'Sayım yapınca', de: 'Wenn du zählst (Volkszählung)', my: 'ရေတွက်(သန်းခေါင်စာရင်း)သောအခါ', vi: 'Khi ngươi kiểm tra (dân số)', id: 'Ketika engkau menghitung (sensus)', ms: 'Apabila engkau membilang (banci)', pt: 'Quando fizeres o censo', fr: 'Quand tu feras le recensement', ru: 'Когда будешь исчислять (перепись)', hi: 'जब तू गिनती करे (जनगणना)', km: 'ពេលអ្នករាប់ចំនួន (ជំរឿន)' },
  vayakhel: { en: 'And He Assembled', cuvs: '他招聚', fa: 'و گرد آورد', ar: 'فجمع', he: 'וַיַּקְהֵל', ja: '集めた', ko: '모았다', es: 'Y congregó', tr: 'Ve topladı', de: 'Und er versammelte', my: 'စုဝေးစေ၏', vi: 'Ông triệu tập', id: 'Ia mengumpulkan', ms: 'Dia menghimpunkan', pt: 'E reuniu', fr: 'Et il rassembla', ru: 'И собрал', hi: 'और उसने इकट्ठा किया', km: 'ហើយគាត់បានប្រមូលផ្តុំ' },
  pekudei: { en: 'Accounts', cuvs: '总数', fa: 'شمارش‌ها', ar: 'الحسابات', he: 'פְּקוּדֵי', ja: '総計', ko: '총계', es: 'Cuentas', tr: 'Hesaplar', de: 'Abrechnungen', my: 'စုစုပေါင်း', vi: 'Tổng số', id: 'Perhitungan', ms: 'Perhitungan', pt: 'Contas', fr: 'Comptes', ru: 'Исчисления', hi: 'लेखा', km: 'ចំនួនសរុប' },
  vayikra: { en: 'And He Called', cuvs: '他呼叫', fa: 'و خواند', ar: 'ونادى', he: 'וַיִּקְרָא', ja: '呼ばれた', ko: '부르셨다', es: 'Y llamó', tr: 'Ve çağırdı', de: 'Und er rief', my: 'ခေါ်တော်မူ၏', vi: 'Ngài gọi', id: 'Ia memanggil', ms: 'Dia memanggil', pt: 'E chamou', fr: 'Et il appela', ru: 'И воззвал', hi: 'और उसने पुकारा', km: 'ហើយទ្រង់បានហៅ' },
  tzav: { en: 'Command', cuvs: '你要吩咐', fa: 'فرمان بده', ar: 'مُرْ', he: 'צַו', ja: '命じよ', ko: '명하라', es: 'Manda', tr: 'Emret', de: 'Gebiete', my: 'မှာထားလော့', vi: 'Hãy truyền lệnh', id: 'Perintahkanlah', ms: 'Perintahkanlah', pt: 'Ordena', fr: 'Ordonne', ru: 'Заповедай', hi: 'आज्ञा दे', km: 'ចូរបញ្ជា' },
  shemini: { en: 'Eighth (Day)', cuvs: '第八天', fa: 'روز هشتم', ar: 'اليوم الثامن', he: 'שְּׁמִינִי', ja: '八日目', ko: '여덟째 (날)', es: 'Octavo (día)', tr: 'Sekizinci (gün)', de: 'Der achte (Tag)', my: 'အဋ္ဌမနေ့', vi: 'Ngày thứ tám', id: 'Hari kedelapan', ms: 'Hari kelapan', pt: 'Oitavo (dia)', fr: 'Le huitième (jour)', ru: 'Восьмой (день)', hi: 'आठवाँ (दिन)', km: 'ថ្ងៃទីប្រាំបី' },
  tazria: { en: 'She Conceives', cuvs: '她怀孕', fa: 'آبستن شود', ar: 'إذا حبلت', he: 'תַזְרִיעַ', ja: '身ごもる', ko: '임신하면', es: 'Cuando conciba', tr: 'Gebe kalınca', de: 'Wenn sie empfängt', my: 'ကိုယ်ဝန်ဆောင်သောအခါ', vi: 'Khi thụ thai', id: 'Apabila mengandung', ms: 'Apabila mengandung', pt: 'Quando conceber', fr: 'Lorsqu\'elle conçoit', ru: 'Когда зачнёт', hi: 'जब वह गर्भवती हो', km: 'ពេលនាងមានផ្ទៃពោះ' },
  metzora: { en: 'Leper', cuvs: '大麻风', fa: 'جذامی', ar: 'الأبرص', he: 'מְצֹרָע', ja: '重い皮膚病の人', ko: '나병 환자', es: 'El leproso', tr: 'Cüzamlı', de: 'Der Aussätzige', my: 'နူနာသည်', vi: 'Người phung', id: 'Orang kusta', ms: 'Orang kusta', pt: 'O leproso', fr: 'Le lépreux', ru: 'Прокажённый', hi: 'कोढ़ी', km: 'អ្នកឃ្លង់' },
  'acharei-mot': { en: 'After the Death', cuvs: '死了之后', fa: 'پس از مرگ', ar: 'بعد الموت', he: 'אַחֲרֵי מוֹת', ja: '死の後', ko: '죽은 후에', es: 'Después de la muerte', tr: 'Ölümünden sonra', de: 'Nach dem Tod', my: 'သေဆုံးပြီးနောက်', vi: 'Sau khi chết', id: 'Sesudah kematian', ms: 'Selepas kematian', pt: 'Depois da morte', fr: 'Après la mort', ru: 'После смерти', hi: 'मृत्यु के बाद', km: 'បន្ទាប់ពីការស្លាប់' },
  kedoshim: { en: 'You Shall Be Holy', cuvs: '你们要圣洁', fa: 'مقدّس باشید', ar: 'كونوا قديسين', he: 'קְדֹשִׁים', ja: '聖なる者であれ', ko: '거룩하라', es: 'Sed santos', tr: 'Kutsal olun', de: 'Seid heilig', my: 'သန့်ရှင်းကြလော့', vi: 'Hãy nên thánh', id: 'Kuduslah', ms: 'Hendaklah kamu kudus', pt: 'Sede santos', fr: 'Soyez saints', ru: 'Будьте святы', hi: 'पवित्र बनो', km: 'ចូរបរិសុទ្ធ' },
  emor: { en: 'Say', cuvs: '告诉', fa: 'بگو', ar: 'قُلْ', he: 'אֱמֹר', ja: '告げよ', ko: '말하라', es: 'Di', tr: 'Söyle', de: 'Sprich', my: 'ပြောကြားလော့', vi: 'Hãy nói', id: 'Katakanlah', ms: 'Katakanlah', pt: 'Dize', fr: 'Dis', ru: 'Скажи', hi: 'कह', km: 'ចូរប្រាប់' },
  behar: { en: 'On the Mount (Sinai)', cuvs: '在西乃山上', fa: 'در کوه (سینا)', ar: 'في جبل (سيناء)', he: 'בְּהַר', ja: '(シナイ)山で', ko: '(시내) 산에서', es: 'En el monte (Sinaí)', tr: 'Dağda (Sina)', de: 'Auf dem Berg (Sinai)', my: '(စိနာဲ) တောင်ပေါ်၌', vi: 'Trên núi (Si-nai)', id: 'Di gunung (Sinai)', ms: 'Di gunung (Sinai)', pt: 'No monte (Sinai)', fr: 'Sur la montagne (Sinaï)', ru: 'На горе (Синай)', hi: '(सीनै) पर्वत पर', km: 'នៅលើភ្នំ (ស៊ីណាយ)' },
  bechukotai: { en: 'My Statutes', cuvs: '我的律例', fa: 'فرایض من', ar: 'فرائضي', he: 'בְּחֻקֹּתַי', ja: 'わたしの掟', ko: '나의 규례', es: 'Mis estatutos', tr: 'Kurallarım', de: 'Meine Satzungen', my: 'ငါ၏ပညတ်များ', vi: 'Luật lệ Ta', id: 'Ketetapan-Ku', ms: 'Ketetapan-Ku', pt: 'Meus estatutos', fr: 'Mes statuts', ru: 'Мои уставы', hi: 'मेरी विधियाँ', km: 'បញ្ញត្តិរបស់យើង' },
  bamidbar: { en: 'In the Wilderness', cuvs: '在(西乃)旷野', fa: 'در بیابان (سینا)', ar: 'في برية (سيناء)', he: 'בְּמִדְבַּר', ja: '(シナイの)荒野で', ko: '(시내) 광야에서', es: 'En el desierto (de Sinaí)', tr: 'Çölde (Sina)', de: 'In der Wüste (Sinai)', my: '(စိနာဲ) တောကန္တာရ၌', vi: 'Trong hoang mạc (Si-nai)', id: 'Di padang gurun (Sinai)', ms: 'Di padang gurun (Sinai)', pt: 'No deserto (do Sinai)', fr: 'Dans le désert (du Sinaï)', ru: 'В пустыне (Синайской)', hi: '(सीनै के) जंगल में', km: 'នៅវាលរហោស្ថាន (ស៊ីណាយ)' },
  naso: { en: 'Take a Census', cuvs: '数点', fa: 'سرشماری کن', ar: 'أَحْصِ', he: 'נָשֹׂא', ja: '数えよ', ko: '계수하라', es: 'Haz el censo', tr: 'Say', de: 'Zähle', my: 'ရေတွက်လော့', vi: 'Hãy kiểm số', id: 'Hitunglah', ms: 'Hitunglah', pt: 'Faz o censo', fr: 'Fais le recensement', ru: 'Исчисли', hi: 'गिनती कर', km: 'ចូររាប់ចំនួន' },
  behaalotecha: { en: 'When You Light (the Lamps)', cuvs: '点(灯)的时候', fa: 'هنگام افروختن (چراغ‌ها)', ar: 'حين تُشعِل (السُّرُج)', he: 'בְּהַעֲלֹתְךָ', ja: '(ともしびを)ともすとき', ko: '(등불을) 켤 때', es: 'Cuando enciendas (las lámparas)', tr: '(Kandilleri) yakınca', de: 'Wenn du (die Lampen) anzündest', my: '(မီးခွက်) ထွန်းသောအခါ', vi: 'Khi thắp (đèn)', id: 'Ketika menyalakan (pelita)', ms: 'Apabila menyalakan (pelita)', pt: 'Quando acenderes (as lâmpadas)', fr: 'Quand tu allumeras (les lampes)', ru: 'Когда зажигаешь (светильники)', hi: 'जब तू (दीपक) जलाए', km: 'ពេលអ្នកបំភ្លឺ (ចង្កៀង)' },
  shelach: { en: 'Send Forth', cuvs: '你打发人去', fa: 'بفرست', ar: 'أرسِل', he: 'שְׁלַח', ja: '(人を)遣わせ', ko: '(사람을) 보내라', es: 'Envía', tr: 'Gönder', de: 'Sende aus', my: '(လူများကို) စေလွှတ်လော့', vi: 'Hãy sai (người đi)', id: 'Utuslah', ms: 'Utuslah', pt: 'Envia', fr: 'Envoie', ru: 'Пошли', hi: '(मनुष्यों को) भेज', km: 'ចូរចាត់ (មនុស្ស) ឲ្យទៅ' },
  korach: { en: 'Korah', cuvs: '可拉', fa: 'قُورَح', ar: 'قُورح', he: 'קֹרַח', ja: 'コラ', ko: '고라', es: 'Coré', tr: 'Korah', de: 'Korach', my: 'ကောရ', vi: 'Cô-rê', id: 'Korah', ms: 'Korah', pt: 'Coré', fr: 'Coré', ru: 'Корей', hi: 'कोरह', km: 'កូរេ' },
  chukat: { en: 'Statute', cuvs: '律例', fa: 'فریضه', ar: 'فريضة', he: 'חֻקַּת', ja: '掟', ko: '규례', es: 'Estatuto', tr: 'Kural', de: 'Satzung', my: 'ပညတ်', vi: 'Luật lệ', id: 'Ketetapan', ms: 'Ketetapan', pt: 'Estatuto', fr: 'Statut', ru: 'Устав', hi: 'विधि', km: 'បញ្ញត្តិ' },
  balak: { en: 'Balak', cuvs: '巴勒', fa: 'بالاق', ar: 'بالاق', he: 'בָּלָק', ja: 'バラク', ko: '발락', es: 'Balac', tr: 'Balak', de: 'Balak', my: 'ဗာလက်', vi: 'Ba-lác', id: 'Balak', ms: 'Balak', pt: 'Balaque', fr: 'Balak', ru: 'Валак', hi: 'बालाक', km: 'បាឡាក់' },
  pinchas: { en: 'Phinehas', cuvs: '非尼哈', fa: 'فينحاس', ar: 'فينحاس', he: 'פִּינְחָס', ja: 'ピネハス', ko: '비느하스', es: 'Finees', tr: 'Pinehas', de: 'Pinhas', my: 'ဖိနဟတ်', vi: 'Phi-nê-a', id: 'Pinehas', ms: 'Pinehas', pt: 'Fineias', fr: 'Phinées', ru: 'Финеес', hi: 'पीनहास', km: 'ភីនហាស' },
  matot: { en: 'Tribes', cuvs: '各支派', fa: 'قبایل', ar: 'الأسباط', he: 'מַטּוֹת', ja: '部族', ko: '지파들', es: 'Tribus', tr: 'Oymaklar', de: 'Stämme', my: 'အမျိုးအနွယ်များ', vi: 'Các chi phái', id: 'Suku-suku', ms: 'Suku-suku', pt: 'Tribos', fr: 'Tribus', ru: 'Колена', hi: 'गोत्र', km: 'កុលសម្ព័ន្ធនានា' },
  masei: { en: 'Journeys', cuvs: '所行的路程', fa: 'سفرها', ar: 'رحلات', he: 'מַסְעֵי', ja: '旅程', ko: '여정', es: 'Jornadas', tr: 'Yolculuklar', de: 'Wanderungen', my: 'ခရီးစဉ်များ', vi: 'Các chặng đường', id: 'Perjalanan', ms: 'Perjalanan', pt: 'Jornadas', fr: 'Étapes', ru: 'Переходы', hi: 'यात्राएँ', km: 'ដំណើរទាំងឡាយ' },
  devarim: { en: 'Words', cuvs: '所说的话', fa: 'سخنان', ar: 'الكلمات', he: 'דְּבָרִים', ja: '言葉', ko: '말씀', es: 'Palabras', tr: 'Sözler', de: 'Worte', my: 'စကားများ', vi: 'Những lời', id: 'Perkataan', ms: 'Perkataan', pt: 'Palavras', fr: 'Paroles', ru: 'Слова', hi: 'वचन', km: 'ពាក្យសម្ដី' },
  vaetchanan: { en: 'And I Pleaded', cuvs: '我恳求', fa: 'و التماس کردم', ar: 'فتضرّعتُ', he: 'וָאֶתְחַנַּן', ja: 'わたしは懇願した', ko: '내가 간구하였다', es: 'Y supliqué', tr: 'Ve yalvardım', de: 'Und ich flehte', my: 'ငါတောင်းပန်လျှောက်ထား၏', vi: 'Ta đã nài xin', id: 'Aku memohon', ms: 'Aku merayu', pt: 'E supliquei', fr: 'Et j\'implorai', ru: 'И умолял', hi: 'और मैंने विनती की', km: 'ហើយយើងបានអង្វរ' },
  eikev: { en: 'Because You Obey', cuvs: '果然听从', fa: 'چون اطاعت کنید', ar: 'لأنكم تطيعون', he: 'עֵקֶב', ja: '聞き従うなら', ko: '청종하면', es: 'Por cuanto obedeces', tr: 'İtaat edince', de: 'Weil ihr gehorcht', my: 'နားထောင်လျှင်', vi: 'Vì vâng lời', id: 'Karena menaati', ms: 'Kerana mentaati', pt: 'Porque obedeces', fr: 'Parce que vous obéissez', ru: 'За то, что послушаетесь', hi: 'क्योंकि तुम मानते हो', km: 'ដោយព្រោះការស្តាប់បង្គាប់' },
  reeh: { en: 'See', cuvs: '看哪', fa: 'ببین', ar: 'انظر', he: 'רְאֵה', ja: '見よ', ko: '보라', es: 'Mira', tr: 'Bak', de: 'Sieh', my: 'ကြည့်လော့', vi: 'Hãy xem', id: 'Lihatlah', ms: 'Lihatlah', pt: 'Vê', fr: 'Vois', ru: 'Смотри', hi: 'देख', km: 'មើល' },
  shoftim: { en: 'Judges', cuvs: '审判官', fa: 'داوران', ar: 'القضاة', he: 'שֹׁפְטִים', ja: '裁判官', ko: '재판관들', es: 'Jueces', tr: 'Hâkimler', de: 'Richter', my: 'တရားသူကြီးများ', vi: 'Các quan xét', id: 'Hakim-hakim', ms: 'Hakim-hakim', pt: 'Juízes', fr: 'Juges', ru: 'Судьи', hi: 'न्यायी', km: 'ចៅក្រម' },
  'ki-teitzei': { en: 'When You Go Out', cuvs: '你出去的时候', fa: 'هنگامی که بیرون روی', ar: 'حين تخرج', he: 'כִּי תֵצֵא', ja: 'あなたが出て行くとき', ko: '네가 나갈 때', es: 'Cuando salgas', tr: 'Çıktığında', de: 'Wenn du ausziehst', my: 'သင်ထွက်သွားသောအခါ', vi: 'Khi ngươi ra đi', id: 'Apabila engkau keluar', ms: 'Apabila engkau keluar', pt: 'Quando saíres', fr: 'Quand tu sortiras', ru: 'Когда выйдешь', hi: 'जब तू निकले', km: 'ពេលអ្នកចេញទៅ' },
  'ki-tavo': { en: 'When You Enter', cuvs: '你进去', fa: 'هنگامی که داخل شوی', ar: 'حين تدخل', he: 'כִּי תָבוֹא', ja: 'あなたが入るとき', ko: '네가 들어갈 때', es: 'Cuando entres', tr: 'Girdiğinde', de: 'Wenn du hineinkommst', my: 'သင်ဝင်ရောက်သောအခါ', vi: 'Khi ngươi vào', id: 'Apabila engkau masuk', ms: 'Apabila engkau masuk', pt: 'Quando entrares', fr: 'Quand tu entreras', ru: 'Когда войдёшь', hi: 'जब तू प्रवेश करे', km: 'ពេលអ្នកចូលទៅ' },
  nitzavim: { en: 'Standing (Before God)', cuvs: '站在(神)面前', fa: 'ایستادگان (در حضور خدا)', ar: 'واقفون (أمام الله)', he: 'נִצָּבִים', ja: '(神の前に)立つ者', ko: '(하나님 앞에) 서 있는 자', es: 'En pie (ante Dios)', tr: 'Duranlar (Tanrı\'nın önünde)', de: 'Stehend (vor Gott)', my: '(ဘုရားသခင့်ရှေ့) ရပ်နေသူများ', vi: 'Đang đứng (trước Đức Chúa Trời)', id: 'Berdiri (di hadapan Allah)', ms: 'Berdiri (di hadapan Tuhan)', pt: 'De pé (perante Deus)', fr: 'Debout (devant Dieu)', ru: 'Стоящие (пред Богом)', hi: 'खड़े (परमेश्वर के सामने)', km: 'ឈរ (នៅចំពោះព្រះ)' },
  vayelech: { en: 'And He Went', cuvs: '他去', fa: 'و رفت', ar: 'فذهب', he: 'וַיֵּלֶךְ', ja: '行った', ko: '갔다', es: 'Y fue', tr: 'Ve gitti', de: 'Und er ging', my: 'သွား၏', vi: 'Ông đi', id: 'Ia pergi', ms: 'Dia pergi', pt: 'E foi', fr: 'Et il alla', ru: 'И пошёл', hi: 'और वह गया', km: 'ហើយគាត់បានទៅ' },
  haazinu: { en: 'Give Ear', cuvs: '侧耳', fa: 'گوش فرا ده', ar: 'أصغوا', he: 'הַאֲזִינוּ', ja: '耳を傾けよ', ko: '귀를 기울이라', es: 'Prestad oído', tr: 'Kulak verin', de: 'Horcht auf', my: 'နားစွင့်ကြလော့', vi: 'Hãy lắng tai', id: 'Pasanglah telinga', ms: 'Pasanglah telinga', pt: 'Dai ouvidos', fr: 'Prêtez l\'oreille', ru: 'Внимайте', hi: 'कान लगाओ', km: 'ចូរផ្ទៀងត្រចៀកស្ដាប់' },
  'vzot-haberachah': { en: 'This Is the Blessing', cuvs: '这是祝福', fa: 'این است برکت', ar: 'هٰذه هي البركة', he: 'וְזֹאת הַבְּרָכָה', ja: 'これは祝福である', ko: '이것이 축복이라', es: 'Esta es la bendición', tr: 'İşte bereket', de: 'Dies ist der Segen', my: 'ဤသည်ကား ကောင်းချီးမင်္ဂလာ', vi: 'Đây là phước lành', id: 'Inilah berkat', ms: 'Inilah berkat', pt: 'Esta é a bênção', fr: 'Voici la bénédiction', ru: 'Вот благословение', hi: 'यह आशीर्वाद है', km: 'នេះជាពរជ័យ' }
};

// Localized parasha title for the UI language `lang`. Traditional Chinese uses
// PARASHA_ZH_TITLE; every other language uses PARASHA_TITLE_I18N, falling back
// to English and then the Chinese meaning.
export function parashaTitle(key, lang = 'zh') {
  if (lang === 'zh' || lang === 'cuv') return PARASHA_ZH_TITLE[key] || '';
  const row = PARASHA_TITLE_I18N[key];
  if (!row) return PARASHA_ZH_TITLE[key] || '';
  return row[lang] || row.en || PARASHA_ZH_TITLE[key] || '';
}
