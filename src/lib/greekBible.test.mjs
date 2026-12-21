// 希臘文聖經（版本 'el'）：lib/greekBible.js 的規則，加上 public/greek-ot/ 靜態檔的完整性。
// node --test src/lib/greekBible.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  fetchGreekPassage, parseGreekKey, cleanGreekBollsText, greekBookName, greekBookIdFor,
  GREEK_BOOK_NAMES, GREEK_BOOK_ABBRS, GREEK_VERSION,
} from './greekBible.js';
import { normalizeVerseReferenceKey } from './verseRef.js';
import { BIBLE_BOOKS, getBookFullName, getBookAbbr } from '../bibleDictionary.js';
import { isTextLikelyForVersion, BIBLE_LANGUAGE_OPTIONS } from './bible.js';
import { getSpeechLangForVersion } from './speechLang.js';
import { stripBollsMarkup } from './bibleTextMarkup.js';
import { splitVersePhrases } from './phraseSplitter.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const OT_DIR = path.join(ROOT, 'public', 'greek-ot');

// 讀磁碟上的靜態檔當成 fetch（測試不開伺服器）；bolls 用一份固定的回應。
function fakeFetch({ bolls = null } = {}) {
  return async (url) => {
    const m = String(url).match(/^\/greek-ot\/(\d+)\.json$/);
    if (m) {
      const file = path.join(OT_DIR, `${m[1]}.json`);
      return { ok: fs.existsSync(file), json: async () => JSON.parse(fs.readFileSync(file, 'utf8')) };
    }
    if (bolls && /bolls\.life\/get-text\/SBLGNT\/43\/3\//.test(String(url))) return { ok: true, json: async () => bolls };
    return { ok: false, json: async () => null };
  };
}

const JOHN3 = [
  { verse: 15, text: 'ἵνα<S>2443</S><m>CONJ</m> πᾶς<S>3956</S><m>A-NSM</m> ὁ<S>3588</S><m>T-NSM</m> πιστεύων<S>4100</S><m>V-PPA-NSM</m><sup>[*]</sup> ἐν<S>1722</S><m>PREP</m> αὐτῷ<S>846</S><m>P-DSM</m> ἔχῃ<S>2192</S><m>V-PAI-3S</m> ζωὴν<S>2222</S><m>N-ASF</m> αἰώνιον<S>166</S><m>A-ASF</m>.' },
  { verse: 16, text: 'Οὕτως<S>3779</S><m>ADV</m> γὰρ<S>1063</S><m>CONJ</m> ἠγάπησεν<S>25</S><m>V-AAI-3S</m> ὁ<S>3588</S><m>T-NSM</m> θεὸς<S>2316</S><m>N-NSM</m> τὸν<S>3588</S><m>T-ASM</m> κόσμον,<S>2889</S><m>N-ASM</m> ὥστε τὸν ⸀υἱὸν ἔδωκεν.' },
  { verse: 17, text: 'οὐ<S>3756</S><m>PRT-N</m> γὰρ<S>1063</S><m>CONJ</m>' },
];

test('parseGreekKey：整章、單節、範圍、清單；看不懂的回 null', () => {
  assert.deepEqual(parseGreekKey('43|3'), { bookId: 43, chapter: 3, verses: null });
  assert.deepEqual(parseGreekKey('43|3:16'), { bookId: 43, chapter: 3, verses: [16] });
  assert.deepEqual(parseGreekKey('1|1:1-3'), { bookId: 1, chapter: 1, verses: [1, 2, 3] });
  assert.deepEqual(parseGreekKey('1|1:3,1,3'), { bookId: 1, chapter: 1, verses: [1, 3] });
  assert.equal(parseGreekKey('x|3:1'), null);
  assert.equal(parseGreekKey('99|3:1'), null);
  assert.equal(parseGreekKey('43|'), null);
  assert.equal(parseGreekKey('43|3:abc'), null);
});

test('cleanGreekBollsText：拿掉 Strong’s 編號、詞性、編輯記號，只留經文', () => {
  const out = cleanGreekBollsText(JOHN3[1].text);
  assert.equal(out, 'Οὕτως γὰρ ἠγάπησεν ὁ θεὸς τὸν κόσμον, ὥστε τὸν υἱὸν ἔδωκεν.');
  assert.equal(cleanGreekBollsText(JOHN3[0].text), 'ἵνα πᾶς ὁ πιστεύων ἐν αὐτῷ ἔχῃ ζωὴν αἰώνιον.');
  assert.doesNotMatch(out, /[A-Za-z<>*]|\u2E00-\u2E7F/u);
});

test('stripBollsMarkup：<m> 詞性標記的內容不是字，整個拿掉（其他版本不受影響）', () => {
  assert.equal(stripBollsMarkup('ἦν<S>1510</S><m>V-IAI-3S</m> ὁ<S>3588</S><m>T-NSM</m> λόγος'), 'ἦν ὁ λόγος');
  assert.equal(stripBollsMarkup('<i>God</i> so loved <S>25</S> the world').replace(/\s+/g, ' '), 'God so loved the world');
});

test('書卷名與縮寫：66 卷、不重複、對得上 bibleDictionary', () => {
  assert.equal(GREEK_BOOK_NAMES.length, 66);
  assert.equal(GREEK_BOOK_ABBRS.length, 66);
  assert.equal(new Set(GREEK_BOOK_NAMES).size, 66);
  assert.equal(greekBookName(1), 'Γένεσις');
  assert.equal(greekBookName(43), 'Κατὰ Ἰωάννην');
  assert.equal(greekBookName(66), 'Ἀποκάλυψις Ἰωάννου');
  assert.equal(greekBookName(0), '');
  assert.equal(greekBookName(67), '');
  const john = BIBLE_BOOKS.find((b) => b.id === 43);
  assert.equal(getBookFullName(john, 'el'), 'Κατὰ Ἰωάννην');
  assert.equal(getBookAbbr(john, 'el'), 'Ἰωάν.');
  // 其他版本的書卷名不變
  assert.equal(getBookFullName(john, 'kjv'), 'John');
  assert.equal(getBookAbbr(john, 'kjv'), 'Jn');
});

test('希臘文出處認得出書卷：Οὕτως 式的重音、氣息符號、句點都不影響', () => {
  assert.equal(greekBookIdFor('Κατὰ Ἰωάννην'), 43);
  assert.equal(greekBookIdFor('Κατα Ιωαννην'), 43);
  assert.equal(greekBookIdFor('Ματθ.'), 40);
  assert.equal(greekBookIdFor('Ψαλμ.'), 19);
  assert.equal(greekBookIdFor("Βασ. Α'"), 9);
  assert.equal(greekBookIdFor('Βασιλειῶν Δ′'), 12);
  assert.equal(greekBookIdFor('Ἀποκ.'), 66);
  assert.equal(greekBookIdFor('John'), null);
  // normalizeVerseReferenceKey：希臘文出處 → "書卷編號|章:節"
  assert.equal(normalizeVerseReferenceKey('Κατὰ Ἰωάννην 3:16'), '43|3:16');
  assert.equal(normalizeVerseReferenceKey('Ματθ. 19:14'), '40|19:14');
  assert.equal(normalizeVerseReferenceKey('Ψαλμ. 127:3'), '19|127:3');
  assert.equal(normalizeVerseReferenceKey('Ἠσ. 53:5'), '23|53:5');
  assert.equal(normalizeVerseReferenceKey('Γένεσις 1:1-2'), '1|1:1-2');
  assert.equal(normalizeVerseReferenceKey('Κατα Ιωαννην 3:16'), '43|3:16');
  // 其他語言的出處不變
  assert.equal(normalizeVerseReferenceKey('約翰福音 3:16'), '43|3:16');
  assert.equal(normalizeVerseReferenceKey('John 3:16'), '43|3:16');
});

test('版本清單、語音語言、文字檢查', () => {
  assert.equal(GREEK_VERSION, 'el');
  assert.ok(BIBLE_LANGUAGE_OPTIONS.some((o) => o.value === 'el' && o.label === 'Ελληνικά'));
  assert.equal(getSpeechLangForVersion('el'), 'el-GR');
  assert.equal(isTextLikelyForVersion('Οὕτως γὰρ ἠγάπησεν', 'el'), true);
  assert.equal(isTextLikelyForVersion('hello world', 'el'), false);
  assert.equal(isTextLikelyForVersion('神愛世人', 'el'), false);
});

test('fetchGreekPassage：舊約讀靜態檔、新約讀 bolls；整章用 ؛ 隔開、指定節用空格', async () => {
  const fetchImpl = fakeFetch({ bolls: JOHN3 });
  assert.equal(await fetchGreekPassage('43|3:16', { fetchImpl }), 'Οὕτως γὰρ ἠγάπησεν ὁ θεὸς τὸν κόσμον, ὥστε τὸν υἱὸν ἔδωκεν.');
  assert.equal(await fetchGreekPassage('43|3:16-17', { fetchImpl }), 'Οὕτως γὰρ ἠγάπησεν ὁ θεὸς τὸν κόσμον, ὥστε τὸν υἱὸν ἔδωκεν. οὐ γὰρ');
  // 第 14 節不存在（測試資料只有 15–17）：整章就是這三節
  const chapter = await fetchGreekPassage('43|3', { fetchImpl });
  assert.equal(chapter.split('؛ ').length, 3);
  // 舊約：創世記 1:1-2
  const gen = await fetchGreekPassage('1|1:1-2', { fetchImpl });
  assert.ok(gen.startsWith('ἐν ἀρχῇ ἐποίησεν ὁ θεὸς τὸν οὐρανὸν καὶ τὴν γῆν. ἡ δὲ γῆ ἦν'), gen);
  // 詩篇 23 篇（整章）：6 節，標題已拿掉
  const ps = await fetchGreekPassage('19|23', { fetchImpl });
  assert.equal(ps.split('؛ ').length, 6);
  assert.ok(ps.startsWith('Κύριος ποιμαίνει με'), ps.slice(0, 40));
  // 和合本有、七十士譯本沒對到的節（出 28:26 節號對不上）：單獨回 null，範圍裡只略過它
  assert.equal(await fetchGreekPassage('2|28:26', { fetchImpl }), null);
  assert.ok((await fetchGreekPassage('2|28:25-26', { fetchImpl })).length > 20);
  // Swete 拆成兩半的節（創 31:48a＋48b）已經併回一節
  assert.match(await fetchGreekPassage('1|31:48', { fetchImpl }), /Λαβάν/u);
  // 看不懂的 key、抓不到的檔
  assert.equal(await fetchGreekPassage('x|1:1', { fetchImpl }), null);
  assert.equal(await fetchGreekPassage('66|1:1', { fetchImpl }), null); // 啟示錄不從靜態檔來；這份假 bolls 只答約翰福音
});

test('整章文字 splitVersePhrases 切得出每一節', async () => {
  const ps = await fetchGreekPassage('19|23', { fetchImpl: fakeFetch() });
  assert.equal(ps.split('؛ ').length, 6);
  assert.ok(ps.startsWith('Κύριος ποιμαίνει'));
  assert.equal(splitVersePhrases(ps)[0].startsWith('Κύριος ποιμαίνει'), true);
});

test('public/greek-ot：39 卷、章節編號是英文的、沒有標記、沒有詩篇標題', () => {
  const files = fs.readdirSync(OT_DIR).filter((f) => f.endsWith('.json')).sort();
  assert.equal(files.length, 39);
  assert.equal(files[0], '01.json');
  assert.equal(files[38], '39.json');
  const chapterCounts = { 1: 50, 2: 40, 19: 150, 27: 12, 39: 4 };
  let total = 0;
  for (const [i, f] of files.entries()) {
    const data = JSON.parse(fs.readFileSync(path.join(OT_DIR, f), 'utf8'));
    const keys = Object.keys(data);
    assert.ok(keys.length > 0, `${f} 沒有經文`);
    total += keys.length;
    const chapters = new Set();
    for (const [k, v] of Object.entries(data)) {
      assert.match(k, /^\d+:\d+$/, `${f} ${k}`);
      chapters.add(Number(k.split(':')[0]));
      assert.match(v, /[\u0370-\u03FF\u1F00-\u1FFF]/u, `${f} ${k} 不是希臘文`);
      assert.doesNotMatch(v, /[<>A-Za-z\u2E00-\u2E7F]/u, `${f} ${k} 還有標記或拉丁字母`);
    }
    if (chapterCounts[i + 1]) assert.equal(Math.max(...chapters), chapterCounts[i + 1], `${f} 章數`);
  }
  assert.equal(total, 22913);
  const ps = JSON.parse(fs.readFileSync(path.join(OT_DIR, '19.json'), 'utf8'));
  assert.equal(ps['23:1'].slice(0, 19), 'Κύριος ποιμαίνει με');
  assert.equal(ps['103:1'].slice(0, 18), 'Εὐλόγει ἡ ψυχή μου');
  // 150 篇的第 1 節都不再以「Ψαλμὸς …」標題開頭
  for (let c = 1; c <= 150; c++) {
    assert.doesNotMatch(ps[`${c}:1`] || '', /^Ψαλμὸς τῷ Δαυείδ\. /u, `詩 ${c}:1`);
  }
  const gen = JSON.parse(fs.readFileSync(path.join(OT_DIR, '01.json'), 'utf8'));
  assert.ok(gen['1:1'].startsWith('ἐν ἀρχῇ ἐποίησεν ὁ θεὸς'), gen['1:1']);
  const joel = JSON.parse(fs.readFileSync(path.join(OT_DIR, '29.json'), 'utf8'));
  assert.match(joel['2:28'], /ἐκχεῶ ἀπὸ τοῦ πνεύματός μου/u);
  assert.match(joel['3:1'], /ἐπιστρέφω τὴν αἰμαλωσίαν|ἐπιστρέφω τὴν αἰχμαλωσίαν/u);
  const mal = JSON.parse(fs.readFileSync(path.join(OT_DIR, '39.json'), 'utf8'));
  assert.match(mal['4:1'], /ἡμέρα ἔρχεται καιομένη/u);
  const mic = JSON.parse(fs.readFileSync(path.join(OT_DIR, '33.json'), 'utf8'));
  assert.match(mic['5:2'], /Βηθλέεμ/u);
});
