// node --test src/lib/speechWatchdog.test.mjs
// 朗讀的「聲音沒開口」處理。瑞爸在 Mac 上選希臘文，聽到的卻是英文聲音把希臘文
// 逐字母唸出來（「Greek small letter gamma」）：第一次用的希臘文聲音 1.2 秒內沒開始，
// 就被整個分頁拉黑，之後每一句都交給英文預設聲音。這裡咬住三件事：
//   1. 第一次用的聲音慢 → 同一個聲音再試一次，不拉黑；
//   2. 真的壞了 → 換同一個語言的別的聲音；沒有、而且預設聲音讀不了這種文字 → 不唸；
//   3. 裝置根本沒有這個語言的聲音 → 不排任何句子。
import { test } from 'node:test';
import assert from 'node:assert/strict';

const memory = () => {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), clear: () => m.clear() };
};
globalThis.localStorage = memory();

const melina = { name: 'Melina', lang: 'el-GR', voiceURI: 'com.apple.voice.compact.el-GR.Melina', localService: true };
const evan = { name: 'Evan (Enhanced)', lang: 'en-US', voiceURI: 'com.apple.voice.premium.en-US.Evan', localService: true };
const melina2 = { name: 'Alexia (Enhanced)', lang: 'el-GR', voiceURI: 'com.apple.voice.premium.el-GR.Alexia', localService: true };

// 假的語音引擎：speak() 只排隊；start／end 由測試觸發。
function makeEngine() {
  const engine = {
    voices: [melina, evan],
    queue: [], spoken: [], cancelled: 0, speaking: false, pending: false,
    getVoices() { return engine.voices; },
    speak(u) { engine.spoken.push(u); engine.queue.push(u); engine.pending = true; },
    cancel() { engine.cancelled += 1; engine.queue = []; engine.speaking = false; engine.pending = false; },
    resume() {},
    start(u = engine.queue[0]) { engine.queue = engine.queue.filter((x) => x !== u); engine.pending = engine.queue.length > 0; engine.speaking = true; if (u.onstart) u.onstart(); },
    end(u) { engine.speaking = false; if (u && u.onend) u.onend(); },
  };
  return engine;
}
globalThis.SpeechSynthesisUtterance = class { constructor(text) { this.text = text; } };

const flush = () => new Promise((r) => setImmediate(r));
// Node 的假時鐘：tick 裡面新排的計時器是從「這次 tick 的結束時間」算起，一次 tick 太大會讓剛排的
// speak() 留著沒觸發 → 每次只走 100 毫秒。
const advance = (t, ms) => { for (let left = ms; left > 0; left -= 100) t.mock.timers.tick(Math.min(100, left)); };
const JOHN = 'Οὕτως γὰρ ἠγάπησεν ὁ θεὸς τὸν κόσμον.';

async function boot(t) {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'] });
  globalThis.sessionStorage = memory();
  const engine = makeEngine();
  globalThis.window = { speechSynthesis: engine, location: { search: '' } };
  // 每個測試用一份新的模組（模組裡記著「這個分頁哪些聲音開過口」）。
  const speech = await import(`./speech.js?watchdog=${Math.random()}`);
  return { speech, engine };
}

test('第一次用希臘文聲音、3 秒內沒開始：同一個聲音再試一次，不拉黑，也不會冒出沒指定聲音的希臘文句', async (t) => {
  const { speech, engine } = await boot(t);
  const p = speech.speakTextTimed('Κατὰ Ἰωάννην 3:16', 1, 'el-GR');
  await flush(); advance(t, 60);
  assert.equal(engine.spoken.length, 1);
  assert.equal(engine.spoken[0].voice, melina);
  advance(t, 2990); // 3.05 秒還沒到：什麼都不做
  assert.equal(engine.spoken.length, 1);
  advance(t, 110); // 第一次用的等待到期 → 同一個聲音再排一次
  assert.equal(engine.spoken.length, 2);
  assert.equal(engine.spoken[1].voice, melina, 'second try with the SAME voice');
  assert.equal(engine.cancelled, 1);
  assert.equal(speech.isSuspectVoice(melina), false, 'not blacklisted on a slow first start');
  engine.start(engine.spoken[1]); // 第二次開口了
  advance(t, 400);
  engine.end(engine.spoken[1]);
  advance(t, 8000);
  await p;
  assert.equal(engine.spoken.filter((u) => u.lang === 'el-GR' && !u.voice).length, 0, 'never a voice-less Greek utterance (that is the English default voice spelling letters)');
  assert.equal(speech.hasVoiceStarted(melina), true);
});

test('同一個聲音兩次都沒開始：拉黑它；沒有別的希臘文聲音、英文預設聲音讀不了希臘文 → 不唸，流程照樣往下走', async (t) => {
  const { speech, engine } = await boot(t);
  const p = speech.speakTextTimed(JOHN, 1, 'el-GR');
  await flush(); advance(t, 60); advance(t, 3100);
  assert.equal(engine.spoken.length, 2);
  advance(t, 1300); // 第二次（一般 1.2 秒）也過了
  assert.equal(engine.spoken.length, 2, 'no third utterance: nothing on this device can read Greek');
  assert.equal(speech.isSuspectVoice(melina), true);
  advance(t, 8000);
  await p;
});

test('真的壞了、但還有別的希臘文聲音：換它唸', async (t) => {
  const { speech, engine } = await boot(t);
  engine.voices = [melina, melina2, evan];
  const p = speech.speakTextTimed(JOHN, 1, 'el-GR');
  await flush(); advance(t, 60); advance(t, 3100); advance(t, 1300);
  assert.equal(engine.spoken.length, 3);
  assert.equal(engine.spoken[2].voice, melina2);
  assert.equal(engine.spoken[2].lang, 'el-GR');
  engine.start(engine.spoken[2]); advance(t, 300); engine.end(engine.spoken[2]);
  advance(t, 8000);
  await p;
});

test('裝置根本沒有希臘文聲音：不排任何句子；拉丁字母的語言照舊交給預設聲音', async (t) => {
  const { speech, engine } = await boot(t);
  engine.voices = [evan];
  const p = speech.speakTextTimed(JOHN, 1, 'el-GR');
  await flush(); advance(t, 6000);
  await p;
  assert.equal(engine.spoken.length, 0, 'Greek text must not reach the English default voice');
  const q = speech.speakTextTimed('Car Dieu a tant aimé le monde.', 1, 'fr-FR');
  await flush(); advance(t, 60);
  assert.equal(engine.spoken.length, 1);
  assert.equal(engine.spoken[0].lang, 'fr-FR');
  assert.equal(engine.spoken[0].voice, undefined);
  engine.start(engine.spoken[0]); advance(t, 300); engine.end(engine.spoken[0]);
  advance(t, 6000);
  await q;
});

test('這個分頁已經開過口的聲音突然不開口：不再重試同一個聲音，直接換；讀得了的文字用預設聲音', async (t) => {
  const { speech, engine } = await boot(t);
  const first = speech.speakTextTimed('For God so loved the world.', 1, 'en-US');
  await flush(); advance(t, 60);
  engine.start(engine.spoken[0]); advance(t, 300); engine.end(engine.spoken[0]);
  advance(t, 6000);
  await first;
  const second = speech.speakTextTimed('For God so loved the world.', 1, 'en-US');
  await flush(); advance(t, 60);
  assert.equal(engine.spoken.length, 2);
  advance(t, 1300); // 一般 1.2 秒到期 → 直接放棄這個聲音
  assert.equal(engine.spoken.length, 3);
  assert.equal(engine.spoken[2].voice, undefined, 'English text → the default voice is fine');
  assert.equal(speech.isSuspectVoice(evan), true);
  advance(t, 8000);
  await second;
});

test('排在別句後面等著：別句還在唸的時候絕不取消它', async (t) => {
  const { speech, engine } = await boot(t);
  const other = { onstart: null, onend: null };
  engine.queue = [other]; engine.speaking = true;
  const p = speech.speakTextTimed(JOHN, 1, 'el-GR');
  await flush(); advance(t, 60);
  assert.equal(engine.spoken.length, 1);
  advance(t, 3100); advance(t, 1300);
  assert.equal(engine.cancelled, 0, 'waiting its turn — never cancelled');
  engine.speaking = false;
  engine.start(engine.spoken[0]); advance(t, 300); engine.end(engine.spoken[0]);
  advance(t, 8000);
  await p;
});

test('speakText（單句）：沒有希臘文聲音就直接結束、不排句子', async (t) => {
  const { speech, engine } = await boot(t);
  engine.voices = [evan];
  await speech.speakText(JOHN, 1, 'el-GR');
  assert.equal(engine.spoken.length, 0);
});
