// node --test src/lib/*.test.mjs
// 字卡朗讀：絕不 cancel() 還沒開始唸的那句（Mac Chrome 會整個卡死）。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createCardSpeaker, CARD_START_TIMEOUT_MS } from './cardSpeech.js';

// 假的語音引擎：speak() 只排隊，start/end 由測試手動觸發。
function fakeEngine() {
  const log = [];
  let queue = [];
  const timers = [];
  let now = 0;
  const synth = {
    paused: false,
    speak(u) { log.push(`speak:${u.text}`); queue.push(u); },
    cancel() {
      const head = queue[0];
      log.push(`cancel:${head ? `${head.text}${head.started ? '' : '(NOT STARTED)'}` : '-'}`);
      const q = queue; queue = [];
      q.forEach((u) => u.onerror && u.onerror({ error: 'interrupted' }));
    },
    resume() {},
  };
  const start = () => { const u = queue[0]; u.started = true; u.onstart && u.onstart(); };
  const end = () => { const u = queue.shift(); u.onend && u.onend(); };
  const timer = (fn, ms) => { timers.push({ at: now + ms, fn }); };
  const tick = async (ms) => {
    now += ms;
    for (;;) {
      timers.sort((a, b) => a.at - b.at);
      const t = timers[0];
      if (!t || t.at > now) break;
      timers.shift();
      t.fn();
      await Promise.resolve();
    }
    await new Promise((r) => setImmediate(r));
  };
  const speaker = createCardSpeaker({ synth, timer, makeUtterance: (text) => ({ text }) });
  return { log, synth, start, end, tick, speaker, queue: () => queue };
}
const flush = () => new Promise((r) => setImmediate(r));

test('a started card is cut off and the new one plays', async () => {
  const e = fakeEngine();
  const a = e.speaker.say('A', 'zh-TW'); await flush();
  e.start();
  const b = e.speaker.say('B', 'zh-TW'); await flush();
  await e.tick(100);
  await a;
  assert.deepEqual(e.log, ['speak:A', 'cancel:A', 'speak:B']);
  e.start(); e.end();
  await b;
});

test('a card that has not started yet is never cancelled; the newest waits for it', async () => {
  const e = fakeEngine();
  const a = e.speaker.say('A', 'zh-TW'); await flush();
  const b = e.speaker.say('B', 'zh-TW'); await flush(); // 很快翻下一張
  const c = e.speaker.say('C', 'zh-TW'); await flush(); // 又一張：B 直接放棄
  await b;
  assert.deepEqual(e.log, ['speak:A']);
  e.start(); // A 終於開始 → 現在才安全地停掉它
  await a;
  await e.tick(100);
  assert.deepEqual(e.log, ['speak:A', 'cancel:A', 'speak:C']);
  assert.ok(!e.log.some((l) => l.includes('NOT STARTED')));
  e.start(); e.end();
  await c;
});

test('stop() while a card is still queued waits for its start before cancelling', async () => {
  const e = fakeEngine();
  const a = e.speaker.say('A', 'he-IL'); await flush();
  e.speaker.stop();
  assert.deepEqual(e.log, ['speak:A']);
  e.start();
  await a;
  assert.deepEqual(e.log, ['speak:A', 'cancel:A']);
});

test('a card that never starts is given up on without cancel()', async () => {
  const e = fakeEngine();
  const a = e.speaker.say('A', 'zh-TW'); await flush();
  const b = e.speaker.say('B', 'zh-TW'); await flush();
  await e.tick(CARD_START_TIMEOUT_MS + 100);
  await a;
  await e.tick(100);
  assert.deepEqual(e.log, ['speak:A', 'speak:B']);
  assert.ok(!e.log.some((l) => l.startsWith('cancel')));
  b.then(() => {});
});

test('cards read one after another when nothing interrupts', async () => {
  const e = fakeEngine();
  const a = e.speaker.say('A', 'zh-TW'); await flush();
  e.start(); e.end(); await a;
  const b = e.speaker.say('B', 'en-US'); await flush();
  e.start(); e.end(); await b;
  assert.deepEqual(e.log, ['speak:A', 'speak:B']);
});

test('cards asked for during the short pause after a cancel keep their order', async () => {
  const e = fakeEngine();
  const a = e.speaker.say('A', 'zh-TW'); await flush();
  e.start();
  const b = e.speaker.say('B', 'zh-TW'); await flush(); // cancel A，B 等 60ms
  await a;
  const c = e.speaker.say('C', 'zh-TW'); await flush(); // 還在等的時候又翻一張
  await b;
  await e.tick(100);
  assert.deepEqual(e.log, ['speak:A', 'cancel:A', 'speak:C']);
  e.start(); e.end(); await c;
});

test('no voice for the language → nothing is spoken (no wrong-language reading), and the promise still resolves', async () => {
  const log = [];
  const synth = { paused: false, speak(u) { log.push(`speak:${u.text}`); }, cancel() { log.push('cancel'); }, resume() {} };
  const speaker = createCardSpeaker({
    synth,
    timer: (fn) => setTimeout(fn, 0),
    makeUtterance: (text) => ({ text }),
    hasVoice: (lang) => lang !== 'my-MM',
  });
  await speaker.say('ချစ်', 'my-MM');
  assert.deepEqual(log, []);
  const p = speaker.say('love', 'en-US');
  await flush();
  assert.deepEqual(log, ['speak:love']);
  speaker.stop();
  void p;
});
