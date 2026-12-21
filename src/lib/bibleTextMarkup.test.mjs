// Run: node --test src/lib/bibleTextMarkup.test.mjs
import assert from 'node:assert';
import { test } from 'node:test';
import { stripBollsMarkup, hebrewVerseNumeral, stripLeadingVerseNumeral, startsWithVerseNumeral, verseSpanFromKey, stripHebrewVerseMarkers, stripBracketNotes } from './bibleTextMarkup.js';

test("Strong's numbers are removed with their contents", () => {
  // Real bolls payload for Psalm 25:12 (KJV).
  const raw = 'What man<S>376</S> is he that feareth<S>3373</S> the LORD<S>3068</S>? him shall he teach<S>3384</S> in the way<S>1870</S> that he shall choose<S>977</S>.';
  assert.strictEqual(
    stripBollsMarkup(raw),
    'What man is he that feareth the LORD? him shall he teach in the way that he shall choose.'
  );
});

test('all Masoretic layout markers are stripped, including {ר}', () => {
  // Real bolls payload for Deuteronomy 32:3 (HAC): {ס}/{פ} were already
  // stripped, but the open-paragraph marker ships as {ר} and leaked to the
  // reader as a literal "{ר}" (regression found on the parasha player).
  const raw = 'כי שם יהוה אקרא\xa0 {ס}\xa0 הבו גדל לאלהינו\xa0 {ר}';
  // 短語斷行刻意保留的 caesura（雙空格）在 {ס} 拿掉後仍在 —— 見既有 caesura 測試。
  assert.strictEqual(stripBollsMarkup(raw), 'כי שם יהוה אקרא  הבו גדל לאלהינו');
});

test('the regression this guards: numbers must not survive as bare digits', () => {
  const out = stripBollsMarkup('the meek<S>6035</S> shall inherit<S>3423</S> the earth<S>776</S>.');
  assert.ok(!/\d/.test(out), `digits leaked: ${out}`);
  assert.strictEqual(out, 'the meek shall inherit the earth.');
});

test('translator notes appended after the verse are dropped', () => {
  assert.strictEqual(
    stripBollsMarkup('His soul shall dwell at ease; and his seed shall inherit the earth. dwell: Heb. lodge in goodness'),
    'His soul shall dwell at ease; and his seed shall inherit the earth.'
  );
  assert.strictEqual(
    stripBollsMarkup('He healeth the broken in heart, and bindeth up their wounds. wounds: Heb. griefs'),
    'He healeth the broken in heart, and bindeth up their wounds.'
  );
  assert.strictEqual(
    stripBollsMarkup('with his stripes we are healed. wounded: or, tormented stripes: Heb. bruise'),
    'with his stripes we are healed.'
  );
});

test('a real mid-verse colon is NOT treated as a note marker', () => {
  const text = 'he was bruised for our iniquities: the chastisement of our peace was upon him.';
  assert.strictEqual(stripBollsMarkup(text), text);
});

test('<i> keeps its contents — those are words of the verse', () => {
  assert.strictEqual(stripBollsMarkup('太初有<i>道</i>，道與神同在'), '太初有道，道與神同在');
});

test('<br> becomes a space; whitespace before punctuation is tidied', () => {
  assert.strictEqual(stripBollsMarkup('first line<br>second line'), 'first line second line');
  assert.strictEqual(stripBollsMarkup('a word <i></i> , and more'), 'a word, and more');
});

test('Hebrew caesura (a run of non-breaking spaces) survives as a double space', () => {
  // Real bolls HAC payload for Psalm 37:27 —   runs mark the Masoretic break.
  const raw = 'כז  סור מרע ועשה-טוב    ושכן לעולם';
  const out = stripBollsMarkup(raw);
  assert.strictEqual(out, 'כז  סור מרע ועשה-טוב  ושכן לעולם');
  assert.strictEqual(out.split(/\s{2,}/).length, 3, 'two structural gaps should remain detectable');
});

test('ordinary single spaces are never widened into a false boundary', () => {
  assert.strictEqual(stripBollsMarkup('יהוה רעי לא אחסר'), 'יהוה רעי לא אחסר');
  assert.strictEqual(stripBollsMarkup('Trust in the LORD'), 'Trust in the LORD');
});

test('empty / null input is safe', () => {
  for (const v of ['', null, undefined]) assert.strictEqual(stripBollsMarkup(v), '');
});

// ── Hebrew verse numerals ─────────────────────────────────────────────────

test('Hebrew numerals are formed correctly, including the טו/טז exceptions', () => {
  assert.strictEqual(hebrewVerseNumeral(1), 'א');
  assert.strictEqual(hebrewVerseNumeral(2), 'ב');
  assert.strictEqual(hebrewVerseNumeral(12), 'יב');
  // 15/16 are never written יה / יו — those spell the divine name.
  assert.strictEqual(hebrewVerseNumeral(15), 'טו');
  assert.strictEqual(hebrewVerseNumeral(16), 'טז');
  assert.strictEqual(hebrewVerseNumeral(29), 'כט');
  assert.strictEqual(hebrewVerseNumeral(119), 'קיט');
  for (const bad of [0, -1, 1.5, null, undefined, 'x']) assert.strictEqual(hebrewVerseNumeral(bad), '');
});

test('the leading verse marker is removed (Proverbs 2:1, the reported bug)', () => {
  const raw = 'א  בני אם-תקח אמרי    ומצותי תצפן אתך';
  const out = stripLeadingVerseNumeral(stripBollsMarkup(raw), 1);
  assert.strictEqual(out, 'בני אם-תקח אמרי  ומצותי תצפן אתך');
  assert.ok(!out.startsWith('א '), 'the marker must be gone');
});

test('Masoretic paragraph markers {ס}/{פ} are removed, words kept', () => {
  // Real bolls HAC Genesis 6 carries {ס} between verses 12 and 13.
  assert.strictEqual(stripBollsMarkup('ותמלא הארץ חמס {ס} ויאמר אלהים'), 'ותמלא הארץ חמס ויאמר אלהים');
  assert.strictEqual(stripBollsMarkup('אלה תולדת השמים {פ}'), 'אלה תולדת השמים');
});

test('loose strip removes the chapter-endpoint numeral (single-space form)', () => {
  // bolls get-text (whole chapter) separates the marker with ONE space,
  // unlike get-verse's non-breaking-space gap — Genesis 6:9 as shipped.
  const raw = 'ט אלה תולדת נח--נח איש צדיק תמים היה בדרתיו';
  assert.strictEqual(stripLeadingVerseNumeral(stripBollsMarkup(raw), 9), raw);
  assert.strictEqual(stripLeadingVerseNumeral(stripBollsMarkup(raw), 9, { loose: true }), 'אלה תולדת נח--נח איש צדיק תמים היה בדרתיו');
  // A different verse's numeral is never stripped, loose or not.
  assert.strictEqual(stripLeadingVerseNumeral('י ויולד נח', 9, { loose: true }), 'י ויולד נח');
});

test('a word-like numeral is kept when it is the actual first word', () => {
  // Psalm 119:31 really begins "לא דבקתי" — but as verse 31 the marker לא is
  // followed by the gap, while a genuine opening word is followed by one space.
  assert.strictEqual(stripLeadingVerseNumeral('לא  דבקתי בעדותיך', 31), 'דבקתי בעדותיך');
  assert.strictEqual(stripLeadingVerseNumeral('לא דבקתי בעדותיך', 31), 'לא דבקתי בעדותיך');
  // And never strip a numeral that is not this verse's own number.
  assert.strictEqual(stripLeadingVerseNumeral('כה  דבקה לעפר נפשי', 31), 'כה  דבקה לעפר נפשי');
});

test('CUV 或作 alternative-rendering notes are dropped', () => {
  // Real CUNP payload for Matthew 6:13.
  assert.strictEqual(
    stripBollsMarkup('不叫我們遇見試探；救我們脫離凶惡〔或作「脫離惡者」〕。'),
    '不叫我們遇見試探；救我們脫離凶惡。'
  );
  assert.strictEqual(stripBollsMarkup('愿你的国降临〔或译：来到〕。'), '愿你的国降临。');
});

test('a bare 〔…〕 goes too — in the source it is a gloss or a cross-reference', () => {
  // Of the 1,148 brackets in CUNP, 971 are 或作/原文作 notes, 112 psalm titles,
  // 29 speaker labels and the rest glosses like these.
  assert.strictEqual(stripBollsMarkup('亞比央〔又名「亞比雅」〕與他列祖同睡'), '亞比央與他列祖同睡');
  assert.strictEqual(stripBollsMarkup('古實人〔即「古實」，見以賽亞18:1〕'), '古實人');
});

test('non-Hebrew text is untouched', () => {
  assert.strictEqual(stripLeadingVerseNumeral('What man is he that feareth the LORD?', 12), 'What man is he that feareth the LORD?');
  assert.strictEqual(stripLeadingVerseNumeral('太初有道，道與神同在', 1), '太初有道，道與神同在');
});

test('startsWithVerseNumeral spots a passage that still carries its Hebrew verse numbers', () => {
  assert.equal(startsWithVerseNumeral('ט אלה תולדת נח נח איש צדיק י ויולד נח', 9), true);
  assert.equal(startsWithVerseNumeral('אלה תולדת נח', 9), false);
  assert.equal(startsWithVerseNumeral('טו ויהי', 15), true);
  assert.equal(startsWithVerseNumeral('ט אלה', 10), false);
  assert.equal(startsWithVerseNumeral('', 9), false);
});

test('verseSpanFromKey reads the verse range of a normalized reference', () => {
  assert.deepEqual(verseSpanFromKey('1|6:9-22'), { from: 9, to: 22 });
  assert.deepEqual(verseSpanFromKey('1|6:9'), { from: 9, to: 9 });
  assert.equal(verseSpanFromKey('1|6'), null);
  assert.equal(verseSpanFromKey(''), null);
});

test('whole-passage markers are stripped in verse order (stored parasha text)', () => {
  // Verbatim from the published parasha-noach-full-he set, Genesis 6:9–13.
  const raw = 'ט אלה תולדת נח--נח איש צדיק תמים היה בדרתיו את האלהים התהלך נח י ויולד נח שלשה בנים--את שם את חם ואת יפת יא ותשחת הארץ לפני האלהים ותמלא הארץ חמס {ס} יג ויאמר אלהים לנח';
  const out = stripHebrewVerseMarkers(raw, 9, 13);
  assert.strictEqual(out, 'אלה תולדת נח--נח איש צדיק תמים היה בדרתיו את האלהים התהלך נח ויולד נח שלשה בנים--את שם את חם ואת יפת ותשחת הארץ לפני האלהים ותמלא הארץ חמס ויאמר אלהים לנח');
  assert.ok(!/\{/.test(out));
});

test('sequential strip never eats a genuine numeral-shaped word mid-verse', () => {
  // לא ("not") inside verse 9 must survive while hunting verse 10's marker.
  const out = stripHebrewVerseMarkers('ט אלה לא דבר י ויולד נח', 9, 10);
  assert.strictEqual(out, 'אלה לא דבר ויולד נח');
  // Already-clean text and non-Hebrew text pass through untouched.
  assert.strictEqual(stripHebrewVerseMarkers('אלה תולדת נח איש צדיק', 9, 22), 'אלה תולדת נח איש צדיק');
  assert.strictEqual(stripHebrewVerseMarkers('In the beginning', 1, 3), 'In the beginning');
  assert.strictEqual(stripHebrewVerseMarkers('ט אלה', null, null), 'ט אלה');
});

test('〔…〕 is the publisher talking, not Scripture: removed from the text', () => {
  // who is speaking (Song of Songs)
  assert.equal(stripBracketNotes('所羅門的歌，是歌中的雅歌。〔新娘〕願他用口與我親嘴'), '所羅門的歌，是歌中的雅歌。願他用口與我親嘴');
  assert.equal(stripBracketNotes('〔耶路撒冷的眾女子〕你這女子中極美麗的'), '你這女子中極美麗的');
  assert.equal(stripBracketNotes('他敲門說：〔新郎〕我的妹子，我的佳偶'), '他敲門說：我的妹子，我的佳偶');
  // a psalm's title
  assert.equal(stripBracketNotes('〔大衛的詩，交與伶長。〕耶和華啊'), '耶和華啊');
  assert.equal(stripBracketNotes('〔大衛的詩。〕耶和華是我的牧者，我無欠缺。'), '耶和華是我的牧者，我無欠缺。');
  // translators' notes
  assert.equal(stripBracketNotes('救我們脫離凶惡〔或作「脫離惡者」〕。'), '救我們脫離凶惡。');
  assert.equal(stripBracketNotes('這是耶和華所做的〔原文作「本民」〕，在我們眼中看為希奇'), '這是耶和華所做的，在我們眼中看為希奇');
  assert.equal(stripBracketNotes('以馬內利〔就是神與我們同在的意思〕。'), '以馬內利。');
  // the 台語 source: a small bracket, or the opening one missing
  assert.equal(stripBracketNotes('﹝大衛的詩，交互樂官。〕耶和華啊，呣通責備我'), '耶和華啊，呣通責備我');
  assert.equal(stripBracketNotes('大衛的詩，交互樂官。用歕的樂器。〕耶和華啊，求你俯耳孔聽我的話'), '耶和華啊，求你俯耳孔聽我的話');
  // fetched text loses them too
  assert.equal(stripBollsMarkup('我的佳偶。〔新娘的兄弟〕我們有一小妹'), '我的佳偶。我們有一小妹');
  assert.equal(stripBollsMarkup('〔大衛的詩。〕 耶和華是我的牧者'), '耶和華是我的牧者');
});

test('a bracketed sentence that closes the verse is text and stays; a verse is never emptied', () => {
  const doxology = '悪からお救いください。〔国と力と栄えは、とこしえにあなたのものだからです。アーメン。〕';
  assert.equal(stripBracketNotes(doxology), doxology);
  assert.equal(stripBracketNotes('〔大衛的詩。〕'), '〔大衛的詩。〕');
  assert.equal(stripBracketNotes('耶和華是我的牧者'), '耶和華是我的牧者');
  assert.equal(stripBracketNotes(''), '');
});

test('Scripture\'s own asides survive — real CUNP payloads', () => {
  // The source repeats some asides in 〔…〕 next to the text itself; taking
  // the bracket out leaves the words where they belong.
  assert.equal(stripBollsMarkup('要尋求那造昴星和參星，使死蔭變為晨光，使白日變為黑夜，命海水來澆在地上的〔耶和華是他的名〕──耶和華是他的名；'),
    '要尋求那造昴星和參星，使死蔭變為晨光，使白日變為黑夜，命海水來澆在地上的──耶和華是他的名；'); // 摩 5:8
  assert.equal(stripBollsMarkup('盜賊若來在你那裏，或強盜夜間而來──〔你何竟被剪除〕你何竟被剪除──豈不偷竊直到夠了呢？'),
    '盜賊若來在你那裏，或強盜夜間而來──你何竟被剪除──豈不偷竊直到夠了呢？'); // 俄 5
  assert.equal(stripBollsMarkup('因為基督並不是進了人手所造的聖所（這不過是真聖所〔這不過是真聖所的影像〕的影像），乃是進了天堂'),
    '因為基督並不是進了人手所造的聖所（這不過是真聖所的影像），乃是進了天堂'); // 來 9:24
  assert.equal(stripBollsMarkup('並且利未人之地，〔這兩地在王地中間〕與歸城之地的東西兩邊延長之地（這兩地在王地中間），就是在猶大和便雅憫兩界中間'),
    '並且利未人之地，與歸城之地的東西兩邊延長之地（這兩地在王地中間），就是在猶大和便雅憫兩界中間'); // 結 48:22
  assert.equal(stripBollsMarkup('每人取贖銀五舍客勒（一舍客勒〔一舍客勒是二十季拉〕是二十季拉），'), '每人取贖銀五舍客勒（一舍客勒是二十季拉），'); // 民 3:47
  // An aside the source has ONLY in 〔…〕: it names the subject just mentioned.
  const gen = '於是所多瑪王、蛾摩拉王、押瑪王、洗扁王，和比拉王〔比拉就是瑣珥〕都出來，在西訂谷擺陣';
  assert.equal(stripBollsMarkup(gen), gen); // 創 14:8
  // …a translator's gloss does not.
  assert.equal(stripBollsMarkup('擒住約哈斯〔就是亞哈謝〕的孫子'), '擒住約哈斯的孫子'); // 代下 25:23
  assert.equal(stripBollsMarkup('示沙克〔就是巴比倫〕何竟被攻取？'), '示沙克何竟被攻取？'); // 耶 51:41
  assert.equal(stripBollsMarkup('給他起名叫以馬內利〔就是神與我們同在的意思〕。'), '給他起名叫以馬內利。'); // 賽 7:14
});

test('a verse some manuscripts add is kept whole', () => {
  const acts = '有古卷在此有〔保羅說了這話猶太人議論紛紛的就走了〕'; // 徒 28:29
  assert.equal(stripBollsMarkup(acts), acts);
  const matt = '〔有古卷在此有（人子來為要拯救失喪的人）〕'; // 太 18:11
  assert.equal(stripBollsMarkup(matt), matt);
});

// ─── Pointed Hebrew (WLC) ────────────────────────────────────────────────
import { plainPointedHebrew } from './bibleTextMarkup.js';

test('WLC: vowels stay, cantillation goes, athnach becomes the caesura', () => {
  // Real bolls WLC payload for Genesis 1:1.
  const raw = 'בְּרֵאשִׁ֖ית בָּרָ֣א אֱלֹהִ֑ים אֵ֥ת הַשָּׁמַ֖יִם וְאֵ֥ת הָאָֽרֶץ׃';
  assert.strictEqual(plainPointedHebrew(raw), 'בְּרֵאשִׁית בָּרָא אֱלֹהִים  אֵת הַשָּׁמַיִם וְאֵת הָאָרֶץ׃');
  assert.ok(!/[\u0591-\u05AF\u05BD]/u.test(stripBollsMarkup(raw)));
  // stripBollsMarkup keeps that double space for the phrase splitter.
  assert.ok(stripBollsMarkup(raw).includes('אֱלֹהִים  אֵת'));
});

test('WLC: only the qere (the word read aloud) is shown', () => {
  // Genesis 8:17 — ketiv הוצא, qere היצא.
  const raw = 'עַל־הָאָ֖רֶץ [הֹוצֵא כ] (הַיְצֵ֣א ק) אִתָּ֑ךְ וְשָֽׁרְצ֣וּ';
  assert.strictEqual(plainPointedHebrew(raw), 'עַל־הָאָרֶץ הַיְצֵא אִתָּךְ  וְשָׁרְצוּ');
  // Ruth 3:5 — a qere with no ketiv.
  assert.strictEqual(plainPointedHebrew('תֹּאמְרִ֥י (אֵלַ֖י ק) אֶֽעֱשֶֽׂה׃'), 'תֹּאמְרִי אֵלַי אֶעֱשֶׂה׃');
});

test('WLC: paseq, stray gaps and the space before sof pasuq are tidied', () => {
  // Deuteronomy 6:4 as bolls ships it.
  const raw = 'שְׁמַ֖ע  יִשְׂרָאֵ֑ל יְהוָ֥ה אֱלֹהֵ֖ינוּ יְהוָ֥ה ׀ אֶחָֽד ׃';
  assert.strictEqual(plainPointedHebrew(raw), 'שְׁמַע יִשְׂרָאֵל  יְהוָה אֱלֹהֵינוּ יְהוָה אֶחָד׃');
});

test('unaccented Hebrew (HAC / Delitzsch) keeps its spacing', () => {
  const hac = 'שמע ישראל\xa0 יהוה אלהינו יהוה אחד';
  assert.strictEqual(plainPointedHebrew(hac), hac);
  const dhnt = 'כִּי־אַהֲבָה רַבָּה אָהַב הָאֱלֹהִים';
  assert.strictEqual(plainPointedHebrew(dhnt), dhnt);
});

test('WLC: holam male moves onto the vav; a consonantal vav is untouched', () => {
  // Psalm 23:1 as bolls ships it.
  assert.strictEqual(plainPointedHebrew('מִזְמֹ֥ור לְדָוִ֑ד יְהוָ֥ה רֹ֝עִ֗י'), 'מִזְמוֹר לְדָוִד  יְהוָה רֹעִי');
  // shuruq (וּ) and a vav that carries its own vowel stay as they are.
  assert.strictEqual(plainPointedHebrew('שָׁמֹ֥ועַ וּ֝בָ֗א'), 'שָׁמוֹעַ וּבָא');
  assert.strictEqual(plainPointedHebrew('עָוֹ֑ן'), 'עָוֹן');
});

test("WLC: the bare פ / ס paragraph markers are dropped; doubled vowels are merged", () => {
  // Isaiah 40:31 ends with "׃  פ" in bolls' WLC.
  assert.strictEqual(plainPointedHebrew('יֵלְכ֖וּ וְלֹ֥א יִיעָֽפוּ׃  פ'), 'יֵלְכוּ וְלֹא יִיעָפוּ׃');
  assert.strictEqual(plainPointedHebrew('לֹ֥א רָעֽוּ׃    ס'), 'לֹא רָעוּ׃');
  // Delitzsch Hebrews 4:12 carries a doubled segol.
  assert.strictEqual(plainPointedHebrew('מִכָּל־חֶֶרֶב'), 'מִכָּל־חֶרֶב');
});

test('built-in Hebrew sets: every verse is pointed and free of cantillation', async () => {
  const { VERSE_SETS_HE } = await import('../verses_he.js');
  const verses = VERSE_SETS_HE.flatMap(s => s.verses);
  assert.ok(verses.length > 300);
  for (const v of verses) {
    assert.ok(/[\u05B0-\u05BC]/u.test(v.text), `no vowels: ${v.reference}`);
    assert.ok(!/[\u0591-\u05AF\u05BD]/u.test(v.text), `accents left: ${v.reference}`);
    assert.ok(!/(^|\s)[\u05E4\u05E1](\s|$)/u.test(v.text), `paragraph marker left: ${v.reference}`);
  }
});
