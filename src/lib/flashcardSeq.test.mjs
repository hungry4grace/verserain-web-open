// 字卡遊戲「先看牌、再限時配對」的核心邏輯。Run: node --test src/lib/flashcardSeq.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildSeqBoard, seqScore, heartsLeft, awaitingAnswer, seqBoardScope, formatClock,
  seqBestKey, loadSeqBest, saveSeqBest,
  levelForRank, clampLevel, startScoreFor, pickRoundForLevel, nextLevel, parseLevel, startLevelFor, shouldSaveLevel,
  levelKey, loadLevel, saveLevel, bestLevelForSet, levelScopeFor,
  retryKey, loadRetry, saveRetry, addRetry, roundWithRetry, adoptVerseLevel, loadLevelAdopting,
  START_SCORE, SCORE_PER_SEC, MISS_COST, HEARTS, HINT_PENALTY_MS, SEQ_PAIRS,
  LEVELS, PERFECT_STREAK_TO_RISE,
} from './flashcardSeq.js';

const W = [
  { id: 'love', zhHant: '愛', zhHans: '爱', en: 'love', he: 'אָהַב' },
  { id: 'god', zhHant: '神', zhHans: '神', en: 'God', he: 'אֱלֹהִים' },
  { id: 'glory', zhHant: '榮耀', zhHans: '荣耀', en: 'glory', he: 'כָּבוֹד' },
];
const SIX = [...W, ...W.map((w) => ({ ...w, id: `${w.id}2`, en: `${w.en}2`, he: `${w.he}2` }))];
const seq = (vals) => { let i = 0; return () => vals[i++ % vals.length]; };
const S = 1000;

test('buildSeqBoard：上面的牌是主語言、下面攤開的是第二語言，各一張、同 key、兩邊各自洗牌', () => {
  for (let k = 0; k < 20; k += 1) {
    const b = buildSeqBoard(SIX, 'zh', 'he', Math.random);
    assert.equal(b.top.length, SIX.length);
    assert.equal(b.bottom.length, SIX.length);
    assert.deepEqual(b.top.map((c) => c.key).sort(), SIX.map((w) => w.id).sort());
    assert.deepEqual(b.bottom.map((c) => c.key).sort(), SIX.map((w) => w.id).sort());
    for (const c of b.top) { assert.equal(c.side, 'base'); assert.equal(c.lang, 'zh'); }
    for (const c of b.bottom) { assert.equal(c.side, 'pair'); assert.equal(c.lang, 'he'); }
    for (const w of SIX) {
      assert.equal(b.top.find((c) => c.key === w.id).text, w.zhHant);
      assert.equal(b.bottom.find((c) => c.key === w.id).text, w.he);
    }
  }
  // 同一個詞不會正好上下同一欄（兩邊各自洗牌）
  const same = new Set();
  for (let k = 0; k < 30; k += 1) {
    const b = buildSeqBoard(SIX, 'zh', 'en');
    same.add(b.top.map((c, i) => (c.key === b.bottom[i].key ? 1 : 0)).join(''));
  }
  assert.ok(same.size > 1);
  // 簡體、空詞庫
  const hans = buildSeqBoard(W, 'en', 'zh', () => 0.5, 'hans');
  assert.equal(hans.bottom.find((c) => c.key === 'love').text, '爱');
  assert.deepEqual(buildSeqBoard(null, 'zh', 'en'), { top: [], bottom: [] });
  assert.equal(SEQ_PAIRS, 6);
});

test('buildSeqBoard：每張牌帶著詞的 Strong\'s 編號（strong），兩邊都有；詞沒有編號就是 null', () => {
  const words = [
    { id: 'father', zhHant: '父', zhHans: '父', en: 'father', he: 'אָב', strong: { he: 1, gr: 3962 } },
    { id: 'jesus', zhHant: '耶穌', zhHans: '耶稣', en: 'Jesus', he: 'יֵשׁוּעַ', strong: { gr: 2424 } },
    { id: 'x', zhHant: 'X', zhHans: 'X', en: 'x', he: 'אָב' }, // 還沒載入編號（w.strong 沒有）
  ];
  const b = buildSeqBoard(words, 'zh', 'he', () => 0.5);
  const card = (side, key) => b[side].find((c) => c.key === key);
  assert.deepEqual(card('top', 'father').strong, { he: 1, gr: 3962 });
  assert.deepEqual(card('bottom', 'father').strong, { he: 1, gr: 3962 });
  assert.deepEqual(card('bottom', 'jesus').strong, { gr: 2424 });
  assert.equal(card('bottom', 'x').strong, null);
  assert.equal(card('top', 'x').strong, null);
});

test('seqScore：起始 5000，每滿 0.1 秒 −10（＝每秒 −100，不滿 0.1 秒不扣），每點錯 1 次 −1000', () => {
  assert.equal(START_SCORE, 5000);
  assert.equal(SCORE_PER_SEC, 100);
  assert.equal(MISS_COST, 1000);
  assert.deepEqual(seqScore({ ms: 0, misses: 0 }), { total: 5000, start: 5000, playMs: 0, tenths: 0, timeCost: 0, hintCost: 0, missCost: 0, floored: false });
  const a = seqScore({ ms: 15999, misses: 0 });
  assert.equal(a.tenths, 159);
  assert.equal(a.timeCost, 1590);
  assert.equal(a.total, 3410);
  const b = seqScore({ ms: 25 * S, misses: 2 });
  assert.equal(b.timeCost, 2500);
  assert.equal(b.missCost, 2000);
  assert.equal(b.total, 5000 - 2500 - 2000);
  assert.equal(b.floored, false);
});

test('seqScore：最低 0 分，不會變負數（floored）', () => {
  // 20 秒＋點錯 3 次＝剛好 0
  const edge = seqScore({ ms: 20 * S, misses: 3 });
  assert.equal(edge.total, 0);
  assert.equal(edge.floored, false);
  // 50 秒就扣完
  const slow = seqScore({ ms: 50 * S, misses: 0 });
  assert.equal(slow.total, 0);
  assert.equal(slow.floored, false);
  const over = seqScore({ ms: 61 * S, misses: 4 });
  assert.equal(over.total, 0);
  assert.equal(over.floored, true);
  const neg = seqScore({ ms: -5, misses: -2 });
  assert.equal(neg.total, 5000);
});

test('seqScore：提示每次 +10 秒＝−1000，時間和提示在收據上分開列、加起來一樣', () => {
  const r = seqScore({ ms: 35 * S, misses: 1, hints: 2 });
  assert.equal(HINT_PENALTY_MS, 10000);
  assert.equal(r.hintCost, 2000);
  assert.equal(r.playMs, 15 * S);
  assert.equal(r.timeCost, 1500);
  assert.equal(r.missCost, 1000);
  assert.equal(r.total, 5000 - 1500 - 2000 - 1000);
  // 不滿 1 秒的尾數不因為提示而跑掉
  const f = seqScore({ ms: 2 * HINT_PENALTY_MS + 7450, misses: 0, hints: 2 });
  assert.equal(f.timeCost, 740);
  assert.equal(f.total, 5000 - 2000 - 740);
  // 提示也可能把分數壓到 0
  const z = seqScore({ ms: 5 * HINT_PENALTY_MS, misses: 0, hints: 5 });
  assert.equal(z.total, 0);
  assert.equal(z.floored, false);
  const z2 = seqScore({ ms: 6 * HINT_PENALTY_MS, misses: 0, hints: 6 });
  assert.equal(z2.total, 0);
  assert.equal(z2.floored, true);
});

test('formatClock：精準到 0.1 秒，只顯示已經扣分的時間（無條件捨去），跟分數對得起來', () => {
  assert.equal(formatClock(0), '0:00.0');
  assert.equal(formatClock(6726), '0:06.7'); // 6.72 秒：扣 6.7 秒的錢，就顯示 0:06.7（不是四捨五入的 0:06.8）
  assert.equal(formatClock(6799), '0:06.7');
  assert.equal(formatClock(59999), '0:59.9');
  assert.equal(formatClock(60000), '1:00.0');
  assert.equal(formatClock(75400), '1:15.4');
  assert.equal(formatClock(-3), '0:00.0');
  // 時鐘上的秒數 × 100 就是時間扣的分
  const r = seqScore({ ms: 6726, misses: 0 });
  assert.equal(r.tenths, 67);
  assert.equal(r.timeCost, 670);
  assert.equal(START_SCORE - r.timeCost, 5000 - Math.round(100 * Number(formatClock(r.playMs).split(':')[1])));
});

test('heartsLeft：3 顆心，每點錯 1 次少 1 顆，最少 0 顆', () => {
  assert.equal(HEARTS, 3);
  assert.deepEqual([0, 1, 2, 3, 7].map(heartsLeft), [3, 2, 1, 0, 0]);
  assert.equal(heartsLeft(-1), 3);
});

test('awaitingAnswer：翻開一張還沒配對時才能點；配好以後、還沒翻開時都不能', () => {
  assert.equal(awaitingAnswer(0, 0), false);
  assert.equal(awaitingAnswer(1, 0), true);
  assert.equal(awaitingAnswer(1, 1), false);
  assert.equal(awaitingAnswer(4, 3), true);
  assert.equal(awaitingAnswer(6, 6), false);
});

test('排行榜範圍加一代的標記：新舊分數不放在同一個榜', () => {
  assert.equal(seqBoardScope('set:gospel-of-john'), 'set:gospel-of-john#2');
  assert.equal(seqBoardScope('v:約翰福音 3:16'), 'v:約翰福音 3:16#2');
  assert.notEqual(seqBoardScope('set:gospel-of-john'), 'set:gospel-of-john');
});

test('本機最高分：新的鍵、存了讀得回來、壞資料回 null', () => {
  const store = new Map();
  const fake = { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, v) };
  assert.equal(seqBestKey('set:x', 'zh', 'en'), 'vr_wordcards_seq_best_set:x_zh>en');
  assert.equal(loadSeqBest(fake, 'set:x', 'zh', 'en'), null);
  saveSeqBest(fake, 'set:x', 'zh', 'en', { ms: 9000, mistakes: 1, score: 4000 });
  assert.deepEqual(loadSeqBest(fake, 'set:x', 'zh', 'en'), { ms: 9000, mistakes: 1, score: 4000 });
  store.set(seqBestKey('set:x', 'zh', 'he'), '{bad json');
  assert.equal(loadSeqBest(fake, 'set:x', 'zh', 'he'), null);
  assert.equal(loadSeqBest(null, 'set:x', 'zh', 'en'), null);
  assert.doesNotThrow(() => saveSeqBest(null, 'set:x', 'zh', 'en', { score: 1 }));
});

// ── 程度（簡易／中等／困難，瑞爸 2026-12-03）──────────────────────────
const mk = (id, rank, extra = {}) => ({ id, rank, cat: 'concept', pos: 'n', zhHant: `詞${id}`, zhHans: `词${id}`, en: `w${id}`, ...extra });
const EASY = [1, 2, 3, 4, 5, 6, 7, 8].map((r) => mk(`e${r}`, r));
const MID = [151, 152, 153, 154, 155, 156, 157, 158].map((r) => mk(`m${r}`, r));
const HARD = [401, 402, 403, 404, 405, 406, 407, 408].map((r) => mk(`h${r}`, r));
const POOL = [...EASY, ...MID, ...HARD];

test('程度：難易照詞的常見度排名分三級，分數起點 5000／6000／7000', () => {
  assert.deepEqual(LEVELS.map((l) => l.start), [5000, 6000, 7000]);
  assert.deepEqual([1, 150, 151, 400, 401, 1000, undefined, 0, 'x'].map(levelForRank), [0, 0, 1, 1, 2, 2, 1, 1, 1]);
  assert.deepEqual([-1, 0, 1, 2, 3, 2.7, 'x', undefined].map(clampLevel), [0, 0, 1, 2, 2, 2, 0, 0]);
  assert.deepEqual([0, 1, 2, 5].map(startScoreFor), [5000, 6000, 7000, 7000]);
  // 一樣的 5 秒、沒點錯：簡易 4500、中等 5500、困難 6500
  assert.deepEqual([0, 1, 2].map((lv) => seqScore({ ms: 5000, misses: 0, level: lv }).total), [4500, 5500, 6500]);
  assert.equal(seqScore({ ms: 5000, misses: 0, level: 1 }).start, 6000);
  // 中等 15 秒＋點錯 3 次＋提示 1 次：6000 − 1500 − 3000 − 1000 = 500；再慢就扣到 0
  const r = seqScore({ ms: 25000, misses: 3, hints: 1, level: 1 });
  assert.equal(r.total, 500);
  assert.equal(seqScore({ ms: 31000, misses: 3, hints: 1, level: 1 }).floored, true);
});

test('照程度選詞：簡易局都是前 150 名、中等局 151–400、困難局 401 名以後，每次 6 個不重複', () => {
  for (let k = 0; k < 30; k += 1) {
    for (const [lv, ok] of [[0, (r) => r <= 150], [1, (r) => r > 150 && r <= 400], [2, (r) => r > 400]]) {
      const round = pickRoundForLevel(POOL, [], 'zh', 'en', Math.random, 'hant', 6, lv);
      assert.equal(round.length, 6, `level ${lv}`);
      assert.equal(new Set(round.map((w) => w.id)).size, 6);
      assert.ok(round.every((w) => ok(w.rank)), `level ${lv} got ${round.map((w) => w.rank)}`);
    }
  }
  // 沒給程度＝簡易
  assert.ok(pickRoundForLevel(POOL, [], 'zh', 'en').every((w) => w.rank <= 150));
  // 空的
  assert.deepEqual(pickRoundForLevel([], [], 'zh', 'en', Math.random, 'hant', 6, 2), []);
  assert.deepEqual(pickRoundForLevel(null, null, 'zh', 'en'), []);
});

test('照程度選詞：這一級不夠 6 個時，跟相鄰的級借（困難 → 中等 → 簡易），經文自己的詞優先於補的詞', () => {
  // 經文只有 2 個困難詞、8 個中等詞：困難局＝2 困難＋4 中等，不會跑到簡易
  const round = pickRoundForLevel([...HARD.slice(0, 2), ...MID], [], 'zh', 'en', Math.random, 'hant', 6, 2);
  assert.equal(round.filter((w) => w.rank > 400).length, 2);
  assert.equal(round.filter((w) => w.rank > 150 && w.rank <= 400).length, 4);
  // 中等不足時先借簡易、不借困難
  const mid = pickRoundForLevel([...MID.slice(0, 2), ...EASY, ...HARD], [], 'zh', 'en', Math.random, 'hant', 6, 1);
  assert.equal(mid.filter((w) => w.rank > 150 && w.rank <= 400).length, 2);
  assert.equal(mid.filter((w) => w.rank <= 150).length, 4);
  // 簡易不足時借中等
  const easy = pickRoundForLevel([...EASY.slice(0, 3), ...MID], [], 'zh', 'en', Math.random, 'hant', 6, 0);
  assert.equal(easy.filter((w) => w.rank <= 150).length, 3);
  assert.equal(easy.filter((w) => w.rank > 150).length, 3);
  // 經文自己的詞優先：自己的有 6 個簡易詞，補的也是簡易詞 → 整局都是經文自己的
  const own = EASY.slice(0, 6);
  const fillEasy = [9, 10, 11, 12, 13, 14].map((r) => mk(`f${r}`, r));
  for (let k = 0; k < 10; k += 1) {
    const r = pickRoundForLevel(own, fillEasy, 'zh', 'en', Math.random, 'hant', 6, 0);
    assert.deepEqual(r.map((w) => w.id).sort(), own.map((w) => w.id).sort());
  }
  // 經文只有 2 個困難詞，補的詞有中等、簡易 → 困難局＝2 困難（自己的）＋4 中等（補的）
  const viaFill = pickRoundForLevel(HARD.slice(0, 2), [...EASY, ...MID], 'zh', 'en', Math.random, 'hant', 6, 2);
  assert.equal(viaFill.filter((w) => w.id.startsWith('h')).length, 2);
  assert.equal(viaFill.filter((w) => w.id.startsWith('m')).length, 4);
  assert.equal(viaFill.filter((w) => w.id.startsWith('e')).length, 0);
  // 兩張牌文字一樣（英文同字）→ 只出一張，不足就順延
  const dup = [mk('a', 1, { en: 'same' }), mk('b', 2, { en: 'same' })];
  const d = pickRoundForLevel([...dup, ...EASY.slice(2)], [], 'zh', 'en', () => 0.5, 'hant', 6, 0);
  assert.equal(new Set(d.map((w) => w.en)).size, d.length);
  assert.equal(d.length, 6);
  // 沒有排名的詞當中等
  assert.equal(pickRoundForLevel([mk('x', undefined), ...MID.slice(0, 5)], [], 'zh', 'en', () => 0.5, 'hant', 6, 1).some((w) => w.id === 'x'), true);
});

test('升級：同一級連續兩局全對才升一級、有錯留級並重算、不會降級', () => {
  assert.equal(PERFECT_STREAK_TO_RISE, 2);
  // 第一次全對只記一次，不升級
  assert.deepEqual(nextLevel(0, 0, true), { level: 0, perfect: 1, change: 'half' });
  // 連續第二次全對 → 升一級，次數歸零
  assert.deepEqual(nextLevel(0, 1, true), { level: 1, perfect: 0, change: 'up' });
  assert.deepEqual(nextLevel(1, 1, true), { level: 2, perfect: 0, change: 'up' });
  // 最高級全對維持
  assert.deepEqual(nextLevel(2, 0, true), { level: 2, perfect: 0, change: 'top' });
  assert.deepEqual(nextLevel(9, 1, true), { level: 2, perfect: 0, change: 'top' });
  // 有錯：留在原級、全對次數歸零；永遠不降級
  assert.deepEqual(nextLevel(1, 1, false), { level: 1, perfect: 0, change: 'stay' });
  assert.deepEqual(nextLevel(2, 0, false), { level: 2, perfect: 0, change: 'stay' });
  assert.deepEqual(nextLevel(0, 0, false), { level: 0, perfect: 0, change: 'stay' });
  // 一整段：全對 → 錯（重算）→ 全對 → 全對＝升中等 → 錯很多局都留在中等
  let s = { level: 0, perfect: 0 };
  s = nextLevel(s.level, s.perfect, true); assert.equal(s.change, 'half');
  s = nextLevel(s.level, s.perfect, false); assert.deepEqual(s, { level: 0, perfect: 0, change: 'stay' });
  s = nextLevel(s.level, s.perfect, true); assert.equal(s.level, 0);
  s = nextLevel(s.level, s.perfect, true); assert.deepEqual(s, { level: 1, perfect: 0, change: 'up' });
  for (let i = 0; i < 5; i += 1) { s = nextLevel(s.level, s.perfect, false); assert.equal(s.level, 1); }
  // 升級後第一局全對不會馬上再升
  s = nextLevel(s.level, s.perfect, true); assert.deepEqual(s, { level: 1, perfect: 1, change: 'half' });
  s = nextLevel(s.level, s.perfect, true); assert.deepEqual(s, { level: 2, perfect: 0, change: 'up' });
});

test('本機程度：新的鍵、存了讀得回來、壞資料回簡易', () => {
  const store = new Map();
  const fake = { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, v) };
  assert.equal(levelKey('set:x', 'zh', 'en'), 'vr_wordcards_seq_level_set:x_zh>en');
  assert.deepEqual(loadLevel(fake, 'set:x', 'zh', 'en'), { level: 0, perfect: 0 });
  saveLevel(fake, 'set:x', 'zh', 'en', { level: 2, perfect: 1 });
  assert.deepEqual(loadLevel(fake, 'set:x', 'zh', 'en'), { level: 2, perfect: 1 });
  // 超出範圍的值夾回 0–2；全對次數夾在 0–1（到 2 就已經升級了）
  assert.deepEqual(parseLevel({ level: 7, perfect: -2 }), { level: 2, perfect: 0 });
  assert.deepEqual(parseLevel({ level: 1, perfect: 5 }), { level: 1, perfect: 1 });
  // 舊紀錄的 streak（連續沒全對幾局）不沿用，程度照留
  assert.deepEqual(parseLevel({ level: 1, streak: 1 }), { level: 1, perfect: 0 });
  assert.deepEqual(parseLevel(null), { level: 0, perfect: 0 });
  store.set(levelKey('set:x', 'zh', 'he'), '{bad json');
  assert.deepEqual(loadLevel(fake, 'set:x', 'zh', 'he'), { level: 0, perfect: 0 });
  assert.deepEqual(loadLevel(null, 'set:x', 'zh', 'en'), { level: 0, perfect: 0 });
  assert.doesNotThrow(() => saveLevel(null, 'set:x', 'zh', 'en', { level: 1, perfect: 0 }));
});

test('園子樹右下角的字卡程度：同一經文組各語言配對取最高、還沒玩過＝簡易、沒有經文組＝不顯示', () => {
  const store = new Map();
  const fake = { get length() { return store.size; }, key: (i) => [...store.keys()][i] ?? null, getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)) };
  assert.equal(bestLevelForSet(fake, null), null);
  assert.equal(bestLevelForSet(fake, ''), null);
  assert.equal(bestLevelForSet(fake, 'gospel-of-john'), 0, '還沒玩過＝簡易');
  saveLevel(fake, 'set:gospel-of-john', 'zh', 'en', { level: 1, perfect: 0 });
  assert.equal(bestLevelForSet(fake, 'gospel-of-john'), 1);
  saveLevel(fake, 'set:gospel-of-john', 'zh', 'he', { level: 2, perfect: 0 });
  assert.equal(bestLevelForSet(fake, 'gospel-of-john'), 2, '取最高');
  saveLevel(fake, 'set:gospel-of-john', 'zh', 'ja', { level: 0, perfect: 1 });
  assert.equal(bestLevelForSet(fake, 'gospel-of-john'), 2, '低的不會拉下來');
  // 別組的不算；單節經文的範圍（v:…）不算
  saveLevel(fake, 'set:rain-verses', 'zh', 'en', { level: 2, perfect: 0 });
  saveLevel(fake, 'v:約書亞記 1:9', 'zh', 'en', { level: 2, perfect: 0 });
  assert.equal(bestLevelForSet(fake, 'gospel-of-john'), 2);
  assert.equal(bestLevelForSet(fake, 'rain-verses'), 2);
  // id 是另一個 id 加底線延伸的：set:foo_ 不可以吃到 set:foo_bar_zh>en
  store.set('vr_wordcards_seq_level_set:foo_bar_zh>en', JSON.stringify({ level: 2, perfect: 0 }));
  assert.equal(bestLevelForSet(fake, 'foo'), 0);
  assert.equal(bestLevelForSet(fake, 'foo_bar'), 2);
  // 壞資料跳過、超範圍夾回 0–2、沒有儲存＝簡易
  store.set('vr_wordcards_seq_level_set:gospel-of-john_kj>es', '{bad');
  assert.equal(bestLevelForSet(fake, 'gospel-of-john'), 2);
  store.set('vr_wordcards_seq_level_set:gospel-of-john_fr>de', JSON.stringify({ level: 9, perfect: 0 }));
  assert.equal(bestLevelForSet(fake, 'gospel-of-john'), 2);
  assert.equal(bestLevelForSet(null, 'gospel-of-john'), 0);
});

test('從園子的樹玩字卡：程度範圍用所屬經文組（levelScope）；那一節以前玩過的程度搬過去一次、不覆蓋', () => {
  assert.equal(levelScopeFor({ scope: 'v:約書亞記 1:9' }), 'v:約書亞記 1:9');
  assert.equal(levelScopeFor({ scope: 'v:約書亞記 1:9', levelScope: 'set:joshua' }), 'set:joshua');
  assert.equal(levelScopeFor(null), '');
  const store = new Map();
  const fake = { get length() { return store.size; }, key: (i) => [...store.keys()][i] ?? null, getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)) };
  const v = 'v:約書亞記 1:9';
  const s = 'set:joshua';
  // 兩邊都沒紀錄 → 簡易、不搬
  assert.deepEqual(loadLevelAdopting(fake, v, s, 'zh', 'en'), { level: 0, perfect: 0 });
  assert.equal(store.size, 0);
  // 那一節玩到中等、經文組還沒紀錄 → 搬過去一次
  saveLevel(fake, v, 'zh', 'en', { level: 1, perfect: 1 });
  assert.deepEqual(loadLevelAdopting(fake, v, s, 'zh', 'en'), { level: 1, perfect: 1 });
  assert.equal(store.get(levelKey(s, 'zh', 'en')), JSON.stringify({ level: 1, perfect: 1 }));
  // 經文組已經有紀錄 → 不覆蓋
  saveLevel(fake, s, 'zh', 'en', { level: 0, perfect: 1 });
  saveLevel(fake, v, 'zh', 'en', { level: 2, perfect: 0 });
  assert.deepEqual(loadLevelAdopting(fake, v, s, 'zh', 'en'), { level: 0, perfect: 1 });
  // 別種語言配對各自搬；同一個範圍不搬；沒有儲存不爆
  assert.deepEqual(loadLevelAdopting(fake, v, s, 'zh', 'he'), { level: 0, perfect: 0 });
  assert.equal(adoptVerseLevel(fake, s, s, 'zh', 'en'), false);
  assert.equal(adoptVerseLevel(null, v, s, 'zh', 'en'), false);
  store.set(levelKey(v, 'zh', 'ja'), '{bad');
  assert.equal(adoptVerseLevel(fake, v, s, 'zh', 'ja'), false);
});

test('錯的詞下一局再出現：記下、讀回、去重、最多 6 個；發牌時先上桌、撞字跳過', () => {
  const store = new Map();
  const fake = { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) };
  assert.equal(retryKey('set:john', 'zh', 'en'), 'vr_wordcards_seq_retry_set:john_zh>en');
  assert.deepEqual(loadRetry(fake, 'set:john', 'zh', 'en'), []);
  addRetry(fake, 'set:john', 'zh', 'en', 'love');
  addRetry(fake, 'set:john', 'zh', 'en', 'love');
  addRetry(fake, 'set:john', 'zh', 'en', 'son');
  assert.deepEqual(loadRetry(fake, 'set:john', 'zh', 'en'), ['love', 'son']);
  assert.deepEqual(loadRetry(fake, 'set:john', 'zh', 'he'), [], '每種語言配對分開記');
  saveRetry(fake, 'set:john', 'zh', 'en', ['a', 'b', 'c', 'd', 'e', 'f', 'g']);
  assert.equal(loadRetry(fake, 'set:john', 'zh', 'en').length, 6);
  saveRetry(fake, 'set:john', 'zh', 'en', []);
  assert.ok(!store.has(retryKey('set:john', 'zh', 'en')), '清空就拿掉');
  store.set(retryKey('x', 'zh', 'en'), '{bad');
  assert.deepEqual(loadRetry(fake, 'x', 'zh', 'en'), []);
  assert.deepEqual(loadRetry(null, 'x', 'zh', 'en'), []);
  assert.doesNotThrow(() => addRetry(null, 'x', 'zh', 'en', 'love'));

  const mk = (id, zh, en) => ({ id, rank: 1, zhHant: zh, zhHans: zh, en, he: id });
  const pool = [mk('a', '甲', 'a'), mk('b', '乙', 'b'), mk('c', '丙', 'c'), mk('d', '丁', 'd'), mk('e', '戊', 'e'), mk('f', '己', 'f'), mk('g', '庚', 'g'), mk('h', '辛', 'h')];
  const fill = [mk('z', '壬', 'z')];
  const round = pool.slice(0, 6);
  // 錯的 g（經文的詞）、z（補位詞）先上桌，剩下照原本的 round，還是 6 個
  const r = roundWithRetry([...round, pool[7]], ['g', 'z'], pool, fill, 'zh', 'en', 'hant', 6);
  assert.deepEqual(r.map((w) => w.id), ['g', 'z', 'a', 'b', 'c', 'd']);
  // 已經在 round 裡的不重複；找不到的 id 跳過；沒有要再練的就是原本的 round
  assert.deepEqual(roundWithRetry(round, ['b', 'nope'], pool, fill, 'zh', 'en', 'hant', 6).map((w) => w.id), ['b', 'a', 'c', 'd', 'e', 'f']);
  assert.equal(roundWithRetry(round, [], pool, fill, 'zh', 'en', 'hant', 6), round);
  // 卡片文字撞到（英文同字）：要再練的詞優先，撞到的那個 round 詞跳過
  const dup = mk('a2', '甲甲', 'a');
  assert.deepEqual(roundWithRetry(round, ['a2'], [...pool, dup], fill, 'zh', 'en', 'hant', 6).map((w) => w.id), ['a2', 'b', 'c', 'd', 'e', 'f']);
});

test('從分享連結進來：從簡易開始；還沒追上本機原本的程度就不寫回（不降級）', () => {
  const hard = { level: 2, perfect: 1 };
  assert.deepEqual(startLevelFor(true, hard), { level: 0, perfect: 0 });
  assert.deepEqual(startLevelFor(false, hard), { level: 2, perfect: 1 });
  assert.deepEqual(startLevelFor(false, null), { level: 0, perfect: 0 });
  // 連結局：簡易 → 中等，本機還是困難 → 不寫
  assert.equal(shouldSaveLevel(hard, { level: 1, perfect: 0 }), false);
  // 追到同一級或更高 → 寫
  assert.equal(shouldSaveLevel(hard, { level: 2, perfect: 0 }), true);
  assert.equal(shouldSaveLevel({ level: 1, perfect: 0 }, { level: 2, perfect: 0 }), true);
  // 本機沒有紀錄（新的人）→ 照常寫
  assert.equal(shouldSaveLevel(null, { level: 0, perfect: 1 }), true);
  // 平常的局：before 就是本機的程度，after 只升不降 → 一定寫
  const before = { level: 1, perfect: 1 };
  const after = nextLevel(before.level, before.perfect, false);
  assert.equal(shouldSaveLevel(before, after), true);
});
