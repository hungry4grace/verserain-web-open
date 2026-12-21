// 字卡遊戲核心邏輯。Run: node --test src/lib/flashcardMatch.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildDeck, isMatch, scoringLang, bestKey, loadBest, saveBest, formatMs, hintTarget, HINT_PENALTY_MS, cardLangTag, CARD_LANG_TAG } from './flashcardMatch.js';
import { WORD_LANGS, EXTRA_CARD_LANGS } from './passageWords.js';

const W = [
  { id: 'love', zhHant: '愛', zhHans: '爱', en: 'love', he: 'אָהַב' },
  { id: 'god', zhHant: '神', zhHans: '神', en: 'God', he: 'אֱלֹהִים' },
  { id: 'glory', zhHant: '榮耀', zhHans: '荣耀', en: 'glory', he: 'כָּבוֹד' },
];
const seq = (vals) => { let i = 0; return () => vals[i++ % vals.length]; };

test('buildDeck：每個詞一張主語言、一張第二語言，同 key，洗牌可注入', () => {
  const deck = buildDeck(W, 'zh', 'he', seq([0.1, 0.7, 0.3, 0.9, 0.5]));
  assert.equal(deck.length, 6);
  for (const w of W) {
    const two = deck.filter((c) => c.key === w.id);
    assert.equal(two.length, 2);
    assert.deepEqual(two.map((c) => c.side).sort(), ['base', 'pair']);
    assert.equal(two.find((c) => c.side === 'base').text, w.zhHant);
    assert.equal(two.find((c) => c.side === 'pair').text, w.he);
    assert.equal(two.find((c) => c.side === 'pair').lang, 'he');
  }
  const hans = buildDeck(W, 'en', 'zh', Math.random, 'hans');
  assert.equal(hans.find((c) => c.key === 'love' && c.side === 'pair').text, '爱');
});

test('buildDeck：主語言的牌都在前面（上面兩行），第二語言的都在後面（下面兩行），各自洗牌', () => {
  const six = [...W, ...W.map((w) => ({ ...w, id: `${w.id}2` }))];
  for (let k = 0; k < 20; k += 1) {
    const deck = buildDeck(six, 'zh', 'en');
    assert.deepEqual(deck.map((c) => c.side), [...Array(6).fill('base'), ...Array(6).fill('pair')]);
    assert.deepEqual(deck.slice(0, 6).map((c) => c.key).sort(), six.map((w) => w.id).sort());
    assert.deepEqual(deck.slice(6).map((c) => c.key).sort(), six.map((w) => w.id).sort());
  }
  // 兩邊各自洗：不會固定上下同一欄就是同一個詞
  const orders = new Set();
  for (let k = 0; k < 30; k += 1) { const d = buildDeck(six, 'zh', 'en'); orders.add(d.slice(0, 6).map((c, i) => (c.key === d[i + 6].key ? 1 : 0)).join('')); }
  assert.ok(orders.size > 1);
});

test('isMatch：同一個詞、一主一配才算', () => {
  const [a, b] = buildDeck(W.slice(0, 1), 'en', 'zh', () => 0.5);
  assert.ok(isMatch(a, b));
  assert.ok(!isMatch(a, a));
  const other = buildDeck(W.slice(1, 2), 'en', 'zh', () => 0.5)[0];
  assert.ok(!isMatch(a, other));
});

test('希伯來文倍率：主語言或第二語言任一邊是希伯來文', () => {
  assert.equal(scoringLang('he', 'zh'), 'he');
  assert.equal(scoringLang('en', 'he'), 'he');
  assert.equal(scoringLang('en', 'zh'), 'en');
});

test('最佳成績：依經文範圍＋主語言＋第二語言分開記', () => {
  const m = new Map();
  const s = { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, v) };
  assert.equal(loadBest(s, 'set1', 'zh', 'en'), null);
  saveBest(s, 'set1', 'zh', 'en', { ms: 30000, mistakes: 1, score: 4200 });
  assert.equal(loadBest(s, 'set1', 'zh', 'en').score, 4200);
  assert.equal(loadBest(s, 'set1', 'zh', 'he'), null);
  assert.notEqual(bestKey('set1', 'zh', 'en'), bestKey('set1', 'en', 'zh'));
  const broken = { getItem: () => { throw new Error('off'); }, setItem: () => { throw new Error('off'); } };
  assert.equal(loadBest(broken, 'x', 'zh', 'en'), null);
  saveBest(broken, 'x', 'zh', 'en', { score: 1 });
});

test('formatMs', () => {
  assert.strictEqual(formatMs(0), '0:00.0');
  assert.strictEqual(formatMs(5400), '0:05.4');
  assert.strictEqual(formatMs(5499), '0:05.4'); // 無條件捨去到 0.1 秒
  assert.strictEqual(formatMs(65000), '1:05.0');
  assert.strictEqual(formatMs(-1), '0:00.0');
});

import {
  targetSeconds, difficultyMultiplier, accuracy, streakMultiplier, timeBonus, computeScore, baseScoreForRun, PAIR_BASE,
} from './flashcardMatch.js';

test('目標時間平方表（5A）：12組是6組的4倍', () => {
  assert.strictEqual(targetSeconds(3), 15);
  assert.strictEqual(targetSeconds(6), 60);
  assert.strictEqual(targetSeconds(9), 135);
  assert.strictEqual(targetSeconds(12), 240);
  assert.strictEqual(targetSeconds(12) / targetSeconds(6), 4, '12組難度=6組4倍');
});

test('難度倍率：組數 × 語言（希伯來文 1.2）', () => {
  assert.strictEqual(difficultyMultiplier(6, 'en'), 1.5);
  assert.strictEqual(difficultyMultiplier(12, 'he'), 3); // 2.5 × 1.2
  assert.strictEqual(difficultyMultiplier(3, 'en'), 1);
});

test('準確率：翻錯稀釋不倒扣（沒配到時後一張留著，一次翻錯只多翻 1 張牌）', () => {
  assert.strictEqual(accuracy(6, 0), 1);
  assert.strictEqual(accuracy(6, 2), 12 / 14); // 12/(12+2)
  assert.strictEqual(accuracy(12, 3), 24 / 27); // 24/(24+3)
});

test('連擊倍率：+10%/對，封頂 ×2', () => {
  assert.strictEqual(streakMultiplier(1), 1);
  assert.strictEqual(streakMultiplier(2), 1.1);
  assert.strictEqual(streakMultiplier(11), 2);
  assert.strictEqual(streakMultiplier(50), 2, '封頂');
});

test('時間獎金：每快1秒50，慢了0', () => {
  assert.strictEqual(timeBonus(6, 35000), 1250); // 60-35=25秒
  assert.strictEqual(timeBonus(6, 90000), 0);
  assert.strictEqual(timeBonus(12, 150000), 4500); // 240-150=90秒
  assert.strictEqual(timeBonus(6, 35250), 1235); // 快 24.7 秒（每 0.1 秒 +5）
  assert.strictEqual(timeBonus(6, 59950), 0); // 快 0.05 秒：不滿 0.1 秒不算
});

test('結算：計劃書實例重現', () => {
  // 6組中英、35秒、零失誤＋全連擊：base=300×(1+1.1+1.2+1.3+1.4+1.5)=2250
  // → 2250×1×1.5=3375 + 1250(時間) + 500(完美) = 5125
  const r1 = computeScore({ pairs: 6, lang: 'en', ms: 35000, mistakes: 0, baseWithStreak: baseScoreForRun(6) });
  assert.strictEqual(r1.total, 5125);
  assert.strictEqual(r1.flawless, 500);
  // 6組中英、90秒、翻錯2次（無連擊保底）：base=1800 → 1800×(12/14)×1.5=2314。
  // （計劃書原例是 2025＝×0.75；2026-12-02 起沒配到時後一張留著，一次翻錯只多翻 1 張牌，
  //   準確率變 12/14。）
  const r2 = computeScore({ pairs: 6, lang: 'en', ms: 90000, mistakes: 2, baseWithStreak: 6 * PAIR_BASE });
  assert.strictEqual(r2.total, 2314);
  assert.strictEqual(r2.flawless, 0);
});

test('PAIR_BASE 每對 300（1A）', () => {
  assert.strictEqual(PAIR_BASE, 300);
});

// ── 最後一對自動翻開＋慶祝特效（瑞爸 2026-11-26 裁示）─────────────────────
import {
  unmatchedIndexes, isLastPairLeft, AUTO_REVEAL_MS, CHEER_Z_INDEX, cheerBurst, fireworks,
} from './flashcardMatch.js';

test('剩最後一對：配對成功後只剩 2 張而且是一對 → 該自動翻開', () => {
  const words = [{ id: 'word', zhHant: '道', en: 'the Word' }, { id: 'light', zhHant: '光', en: 'light' }, { id: 'love', zhHant: '愛', en: 'love' }];
  const deck = buildDeck(words, 'zh', 'en', () => 0.5);
  assert.deepStrictEqual(unmatchedIndexes(deck, []), [0, 1, 2, 3, 4, 5]);
  assert.strictEqual(isLastPairLeft(deck, []), false, '一開始 6 張，不是最後一對');
  // 配好第一對 → 還剩 4 張（兩對）→ 不自動翻開
  const idx = (side, key) => deck.findIndex((c) => c.side === side && c.key === key);
  const m1 = [idx('base', 'word'), idx('pair', 'word')];
  assert.strictEqual(unmatchedIndexes(deck, m1).length, 4);
  assert.strictEqual(isLastPairLeft(deck, m1), false, '還剩兩對 → 不自動翻開');
  // 配好第二對 → 剩 2 張而且是一對 → 自動翻開
  const m2 = [...m1, idx('base', 'light'), idx('pair', 'light')];
  assert.strictEqual(unmatchedIndexes(deck, m2).length, 2);
  assert.strictEqual(isLastPairLeft(deck, m2), true, '只剩一對 → 自動翻開');
  // 全部配完（0 張）→ 不算
  assert.strictEqual(isLastPairLeft(deck, deck.map((_, i) => i)), false, '配完了就沒東西可翻');
  // 缺參數不會炸
  assert.deepStrictEqual(unmatchedIndexes(null, null), []);
  assert.strictEqual(isLastPairLeft(null, null), false);
  // 翻開前停頓約半秒：看得到剛配好的一對、聽得到朗讀
  assert.strictEqual(AUTO_REVEAL_MS, 450);
});

test('歡呼火花：牌桌中央一小把、疊在遊戲面板上方；沒 confetti 就安靜跳過', () => {
  const shots = [];
  assert.strictEqual(cheerBurst((o) => shots.push(o)), true);
  assert.strictEqual(shots.length, 1);
  assert.strictEqual(shots[0].particleCount, 40, '一小把，不是煙火那種連發');
  assert.deepStrictEqual(shots[0].origin, { x: 0.5, y: 0.6 }, '牌桌中央');
  assert.ok(shots[0].zIndex > 1900, '要疊在 z-index 1900 的面板上方');
  assert.strictEqual(shots[0].zIndex, CHEER_Z_INDEX);
  assert.strictEqual('colors' in shots[0], false, '沒給顏色 → 用套件預設色');
  // 顏色從 CSS 讀出來傳入（CLEAN_FILES：色碼不進 JS）
  cheerBurst((o) => shots.push(o), ['c1', 'c2']);
  assert.deepStrictEqual(shots[1].colors, ['c1', 'c2']);
  // 沒 confetti、confetti 丟例外 → 不影響遊戲
  assert.strictEqual(cheerBurst(null), false);
  assert.strictEqual(cheerBurst(() => { throw new Error('boom'); }), false);
});

test('煙火：左右兩側連發、每 10 畫格一聲、到時間就停', () => {
  const shots = [];
  const sounds = [];
  let clock = 1000;
  const queue = [];
  let cancelled = null;
  fireworks((o) => shots.push(o), () => sounds.push(clock), ['c1'], {
    duration: 2000,
    now: () => clock,
    schedule: (fn) => { queue.push(fn); return queue.length; },
    cancel: (id) => { cancelled = id; },
  });
  // 每個畫格 16ms：2000ms 剛好 125 格
  for (let i = 0; i < 200 && queue.length; i += 1) {
    clock += 16;
    queue.shift()();
  }
  assert.deepStrictEqual([shots[0].angle, shots[1].angle], [60, 120], '左邊 60°、右邊 120°');
  assert.deepStrictEqual([shots[0].origin, shots[1].origin], [{ x: 0 }, { x: 1 }], '左右兩側');
  assert.strictEqual(shots[0].particleCount, 5);
  assert.strictEqual(shots[0].zIndex, CHEER_Z_INDEX);
  assert.deepStrictEqual(shots[0].colors, ['c1']);
  assert.strictEqual(shots.length, 250, '125 畫格 × 兩側');
  assert.strictEqual(sounds.length, 13, '第 0、10、…、120 畫格各一聲');
});

test('煙火：提前收掉後不再噴；沒 confetti／音效丟例外都不影響', () => {
  const shots = [];
  const queue = [];
  let cancelled = null;
  const stop = fireworks((o) => shots.push(o), null, [], {
    now: () => 0,
    schedule: (fn) => { queue.push(fn); return 7; },
    cancel: (id) => { cancelled = id; },
  });
  queue.shift()();
  queue.shift()();
  assert.strictEqual(shots.length, 4);
  assert.strictEqual(queue.length, 1, '還有一格排在瀏覽器裡');
  stop();
  assert.strictEqual(cancelled, 7, '取消排在瀏覽器裡的那一格');
  queue.shift()(); // 就算那一格還是被呼叫，stopped 也擋得住
  assert.strictEqual(shots.length, 4, '收掉後連已排的那格也不噴');
  assert.strictEqual(queue.length, 0, '也不會再排下一格');
  // 音效丟例外 → 煙火照放
  const shots2 = [];
  const q2 = [];
  fireworks((o) => shots2.push(o), () => { throw new Error('mute'); }, [], { now: () => 0, schedule: (fn) => { q2.push(fn); return 1; }, cancel: () => {} });
  q2.shift()();
  assert.strictEqual(shots2.length, 2);
  assert.strictEqual(typeof fireworks(null, null, [], {}), 'function');
});

test('hintTarget：剛好翻開一張還沒配對的牌，才回傳它另一半的位置', () => {
  const deck = buildDeck(W, 'zh', 'en', seq([0.1, 0.7, 0.3, 0.9, 0.5]));
  const partner = (i) => deck.findIndex((c, j) => j !== i && c.key === deck[i].key);
  assert.equal(HINT_PENALTY_MS, 10000);
  assert.equal(hintTarget(deck, []), -1);                 // 沒翻牌
  assert.equal(hintTarget(deck, [0]), partner(0));        // 翻了一張
  assert.equal(hintTarget(deck, [4]), partner(4));        // 下面那排也可以
  assert.equal(hintTarget(deck, [0, 1]), -1);             // 已經翻兩張（翻錯動畫中）
  assert.equal(hintTarget(deck, [0], [0, partner(0)]), -1); // 已配對的牌不算
  const other = deck.findIndex((c) => c.key !== deck[0].key);
  assert.equal(hintTarget(deck, [other], [0, partner(0)]), partner(other));
  assert.equal(hintTarget(null, [0]), -1);
});

test('cardLangTag：每一種會出牌的語言（主語言＋額外語言）都有自己的名稱，不是代碼、不空白、兩兩不同；沒列到的回代碼', () => {
  const codes = [...WORD_LANGS, ...EXTRA_CARD_LANGS];
  assert.ok(codes.length >= 18, `語言清單變少了？只有 ${codes.length}`);
  for (const code of codes) {
    const tag = cardLangTag(code);
    assert.ok(tag.trim(), `${code} 的語言名是空白`);
    assert.notEqual(tag, code, `${code} 沒有語言名（CARD_LANG_TAG 漏了）`);
  }
  // 同一桌只會有兩種語言，名稱不能一樣，否則背面分不出來。
  const tags = Object.values(CARD_LANG_TAG);
  assert.equal(new Set(tags).size, tags.length, '有兩個語言共用同一個名稱');
  // 用的是該語言自己的名稱，不是英文代碼的變化
  assert.equal(cardLangTag('zh'), '中文');
  assert.equal(cardLangTag('en'), 'English');
  assert.equal(cardLangTag('ko'), '한국어');
  // 沒列到的語言：回代碼而不是空白或 undefined
  assert.equal(cardLangTag('th'), 'th');
  assert.equal(cardLangTag(''), '');
  assert.equal(cardLangTag(undefined), '');
});

// ── 回味時刻的複習（瑞爸 2026-12-13）：配完以後點一張牌，先唸這張、配對的那張跳一下接著唸 ──
import { reviewPair, reviewId, REVIEW_HOP_MS, REVIEW_PRESS_MS, REVIEW_SILENT_HOP_DELAY_MS } from './flashcardMatch.js';
// rng 固定 0.5：上半＝[愛(主), 光(主)]、下半＝[愛(配), 光(配)]
const REVIEW_DECK = buildDeck([{ id: 'a', zh: '愛', en: 'love' }, { id: 'b', zh: '光', en: 'light' }], 'zh', 'en', () => 0.5, 'hant');

test('reviewPair：點上面的牌 → 先唸點的這張，再唸下面同一個詞的牌', () => {
  const p = reviewPair(REVIEW_DECK, 1, true);
  assert.equal(p.tapped, REVIEW_DECK[1]);
  assert.equal(p.mateIndex, 3);
  assert.equal(p.mate, REVIEW_DECK[3]);
  assert.equal(p.mate.key, 'b');
  assert.equal(p.mate.side, 'pair');
  assert.deepEqual(p.speak, [REVIEW_DECK[1], REVIEW_DECK[3]]);
});

test('reviewPair：點下面的牌也一樣——點的先、上面同一個詞的牌後', () => {
  const p = reviewPair(REVIEW_DECK, 2, true);
  assert.equal(p.tapped.side, 'pair');
  assert.equal(p.mateIndex, 0);
  assert.equal(p.mate.side, 'base');
  assert.equal(p.mate.key, 'a');
  assert.deepEqual(p.speak, [REVIEW_DECK[2], REVIEW_DECK[0]]);
  // 不會把同一邊的牌當成配對（同一個 side 不算）
  assert.notEqual(p.mate.side, p.tapped.side);
});

test('reviewPair：朗讀關掉時不唸（speak 是空的），但還是找得到配對的牌讓它跳一下', () => {
  const p = reviewPair(REVIEW_DECK, 0, false);
  assert.equal(p.tapped, REVIEW_DECK[0]);
  assert.equal(p.mate, REVIEW_DECK[2]);
  assert.deepEqual(p.speak, []);
});

test('reviewPair：沒有那張牌、或找不到配對 → null（呼叫的那邊什麼都不做）', () => {
  assert.equal(reviewPair(REVIEW_DECK, 9, true), null);
  assert.equal(reviewPair([], 0, true), null);
  assert.equal(reviewPair(null, 0, true), null);
  assert.equal(reviewPair([REVIEW_DECK[0]], 0, true), null);
});

test('reviewId：同一組的兩張 key 相同，要加上 side 才分得出是哪一邊', () => {
  assert.equal(reviewId(REVIEW_DECK[0]), 'base:a');
  assert.equal(reviewId(REVIEW_DECK[2]), 'pair:a');
  assert.notEqual(reviewId(REVIEW_DECK[0]), reviewId(REVIEW_DECK[2]));
  assert.notEqual(reviewId(REVIEW_DECK[0]), reviewId(REVIEW_DECK[1]));
});

test('複習的動畫時間：關掉朗讀時，配對的牌在點下去之後才跳；跳完才清掉', () => {
  assert.ok(REVIEW_SILENT_HOP_DELAY_MS > 0 && REVIEW_SILENT_HOP_DELAY_MS < REVIEW_HOP_MS, '等一下下才跳，不要比跳的時間還長');
  assert.ok(REVIEW_PRESS_MS > 0 && REVIEW_PRESS_MS <= REVIEW_HOP_MS);
});
