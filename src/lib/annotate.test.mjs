// 注音／拼音 reading pipeline. Every case here is a reading that was wrong
// on screen at some point (or one a Taiwanese textbook marks differently
// from the mainland standard) — children read these annotations to learn
// pronunciation, so a regression teaches a mistake.
//
// Run: node --test src/lib/annotate.test.mjs

import assert from 'node:assert';
import { test, before } from 'node:test';
import * as pinyinPro from 'pinyin-pro';
import * as OpenCC from 'opencc-js';
import { _setModulesForTest, readingTokens, annotateText, pinyinNumToZhuyin, symToNum, splitTone } from './annotate.js';

before(() => { _setModulesForTest(pinyinPro, OpenCC.Converter({ from: 'tw', to: 'cn' })); });

const py = (text, mode = 'bpmf') => readingTokens(text, mode).map((t) => t.rt).filter(Boolean).join(' ');
const zy = (text) => annotateText(text, 'bpmf').map((t) => t.rt).filter(Boolean).join(' ');

test('helpers: tone split / numbered pinyin / zhuyin', () => {
  assert.deepStrictEqual(splitTone('lì'), ['li', 4]);
  assert.deepStrictEqual(splitTone('ma'), ['ma', 0]);
  assert.strictEqual(symToNum('lǜ'), 'lü4');
  assert.strictEqual(pinyinNumToZhuyin('li4'), 'ㄌㄧˋ');
  assert.strictEqual(pinyinNumToZhuyin('yai2'), 'ㄧㄞˊ');
  assert.strictEqual(pinyinNumToZhuyin('de0'), '˙ㄉㄜ');
});

test('美麗 reads lì (the on-screen bug): simplified-first lookup', () => {
  assert.strictEqual(py('當我們看見美麗的景色'), 'dāng wǒ men kàn jiàn měi lì de jǐng sè');
  assert.strictEqual(zy('美麗'), 'ㄇㄟˇ ㄌㄧˋ');
});

test('common traditional words no longer fall back to per-character defaults', () => {
  assert.strictEqual(py('因為'), 'yīn wèi');
  assert.strictEqual(py('亞洲'), 'yà zhōu');
  assert.strictEqual(py('高興'), 'gāo xìng');
  assert.strictEqual(py('音樂'), 'yīn yuè');
  assert.strictEqual(py('彈琴'), 'tán qín');
  assert.strictEqual(py('乾淨'), 'gān jìng');
  assert.strictEqual(py('什麼'), 'shén me');
  assert.strictEqual(py('幾歲'), 'jǐ suì');
  assert.strictEqual(py('無法親自處理許多事情'), 'wú fǎ qīn zì chǔ lǐ xǔ duō shì qíng');
});

test('merged simplified forms keep the traditional character reading', () => {
  assert.strictEqual(py('一隻小鳥'), 'yì zhī xiǎo niǎo');
  assert.strictEqual(py('能幹'), 'néng gàn');
  assert.strictEqual(py('餅乾'), 'bǐng gān');
  assert.strictEqual(py('頭髮'), 'tóu fǎ');          // 注音: 教育部 ㄈㄚˇ
  assert.strictEqual(py('頭髮', 'pinyin'), 'tóu fà'); // 拼音 keeps fà, never 發 fā
});

test('注音 uses 教育部 readings: no neutral tone in these words', () => {
  assert.strictEqual(py('喜歡'), 'xǐ huān');
  assert.strictEqual(py('衣服'), 'yī fú');
  assert.strictEqual(py('認識'), 'rèn shì');
  assert.strictEqual(py('聰明'), 'cōng míng');
  assert.strictEqual(py('耳朵'), 'ěr duǒ');
  assert.strictEqual(py('休息'), 'xiū xí');
  assert.strictEqual(py('朋友'), 'péng yǒu');
  // …but genuine neutral tones stay.
  assert.strictEqual(py('媽媽'), 'mā ma');
  assert.strictEqual(py('石頭'), 'shí tou');
  assert.strictEqual(py('鑰匙'), 'yào shi');
  assert.strictEqual(py('我們的'), 'wǒ men de');
});

test('注音 uses 教育部 readings: character-level tone differences', () => {
  assert.strictEqual(py('星期'), 'xīng qí');
  assert.strictEqual(py('微笑'), 'wéi xiào');
  assert.strictEqual(py('誰'), 'shéi');
  assert.strictEqual(py('垃圾袋'), 'lè sè dài');
  assert.strictEqual(py('法國'), 'fà guó');
  assert.strictEqual(py('方法'), 'fāng fǎ');
  assert.strictEqual(py('品質'), 'pǐn zhí');
  assert.strictEqual(py('友誼'), 'yǒu yí');
  assert.strictEqual(py('神蹟'), 'shén jī');
  assert.strictEqual(py('跌倒'), 'dié dǎo');
  assert.strictEqual(py('擁抱'), 'yǒng bào');
  assert.strictEqual(py('突然'), 'tú rán');
  assert.strictEqual(py('終究'), 'zhōng jiù');
  assert.strictEqual(py('消息'), 'xiāo xí');
});

test('注音: 一 and 不 are never neutralised (sandhi kept)', () => {
  assert.strictEqual(py('笑一笑'), 'xiào yī xiào');
  assert.strictEqual(py('累不累'), 'lèi bú lèi');
  assert.strictEqual(py('乖不乖'), 'guāi bù guāi');
  assert.strictEqual(py('一個'), 'yí gè'); // 教育部: 一個 ㄧˊ ㄍㄜˋ
});

test('拼音 modes keep the mainland standard', () => {
  assert.strictEqual(py('喜歡', 'pinyin'), 'xǐ huan');
  assert.strictEqual(py('星期', 'pinyin'), 'xīng qī');
  assert.strictEqual(py('美丽的景色', 'pinyin'), 'měi lì de jǐng sè');
});

test('non-CJK passes through unannotated, punctuation kept in place', () => {
  const toks = readingTokens('你好，Amy！', 'bpmf');
  assert.deepStrictEqual(toks.map((t) => t.ch).join(''), '你好，Amy！');
  assert.deepStrictEqual(toks.map((t) => !!t.rt), [true, true, false, false, false, false, false]);
});
