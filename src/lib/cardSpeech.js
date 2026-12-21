// 字卡遊戲的朗讀：一次唸一張，新的請求蓋掉舊的，但「絕不 cancel() 還沒開始唸的那句」。
//
// 為什麼：Mac 上的 Chrome 只要 cancel() 一句已排進去、還沒發出 start 的語音，整個
// 語音引擎就會卡死（speaking 一直是 true、再也沒有聲音，要重開 Chrome 才好；見
// src/lib/audio.js initAudio 的註解）。字卡遊戲翻牌很快，原本每翻一張就 cancel()
// 上一句，玩到一半聲音就突然沒了。Safari 不會這樣。
//
// 做法：
// - 上一句已經開始唸 → 可以安全 cancel()，接著唸新的。
// - 上一句還沒開始 → 不碰它，記下「被蓋掉了」；等它 start 了再 cancel()（這時就安全），
//   或它自己結束，再唸最新的那句。中間又來的請求只留最後一個。
// - 某句一直不 start（引擎很慢或掉了）→ 時間到就當它結束、照樣往下，但不 cancel()。
//
// createCardSpeaker 不碰 window，方便測試；cardSpeaker() 回傳瀏覽器用的那一個。

import { ensureSpeechVoices, estimateSpeechDuration, getSpeechRateScale, noteMissingVoice, noteSpeechStart, pickSpeechVoice } from './speech.js';
import { toSpeechText } from './speechText.js';

export const CARD_START_TIMEOUT_MS = 3000;
export const CARD_RELAUNCH_DELAY_MS = 60;

export function createCardSpeaker({ synth, makeUtterance, prepare = async () => {}, timer = setTimeout, onSpeak = () => {}, hasVoice = () => true }) {
  let current = null; // { u, started, done, superseded, resolve }
  let waiting = null; // { text, lang, rate, resolve } — 等 current 讓位的最新請求

  const launch = (req) => {
    const u = makeUtterance(req.text, req.lang, req.rate);
    const entry = { u, started: false, done: false, superseded: false, resolve: req.resolve };
    current = entry;
    const finish = () => {
      if (entry.done) return;
      entry.done = true;
      u.onstart = null; u.onend = null; u.onerror = null;
      if (current === entry) current = null;
      entry.resolve();
      if (waiting && !current) launchSoon();
    };
    u.onstart = () => {
      entry.started = true;
      if (entry.superseded) { try { synth.cancel(); } catch { /* noop */ } finish(); return; }
      timer(finish, estimateSpeechDuration(req.text, req.lang) + 4000);
    };
    entry.finish = finish;
    u.onend = finish;
    u.onerror = finish;
    timer(() => { if (!entry.started) finish(); }, CARD_START_TIMEOUT_MS);
    try { if (synth.paused) synth.resume(); } catch { /* noop */ }
    onSpeak();
    try { synth.speak(u); } catch { finish(); }
    return entry;
  };

  // 蓋掉現在唸的（或排著的）那句；已開始的立刻停，還沒開始的等它開始再停。
  // 回傳 true 表示剛剛 cancel() 過。
  const supersede = () => {
    if (waiting) { waiting.resolve(); waiting = null; }
    const c = current;
    if (!c || c.done) return false;
    c.superseded = true;
    if (!c.started) return false;
    try { synth.cancel(); } catch { /* noop */ }
    // cancel() 通常會觸發 onerror；萬一沒有，下一輪也當它結束。
    timer(c.finish, 0);
    return true;
  };
  // cancel() 之後稍等一下再 speak()，Chrome / iOS 都比較穩。
  // 要唸的那句一律放在 waiting（只留最新的），到時再拿出來唸。
  let scheduled = false;
  const launchSoon = () => {
    if (scheduled) return;
    scheduled = true;
    timer(() => {
      scheduled = false;
      if (current && !current.done) return; // 它結束時會再叫 launchSoon
      const next = waiting;
      waiting = null;
      if (next) launch(next);
    }, CARD_RELAUNCH_DELAY_MS);
  };

  return {
    // 唸一句；這句唸完、被蓋掉或放棄時 resolve。
    // 裝置沒有這個語言的聲音（hasVoice 為 false）就不唸：交給系統的預設聲音會用錯的語言唸出來。
    say(text, lang, rate = 1) {
      return new Promise((resolve) => {
        const req = { text, lang, rate, resolve };
        Promise.resolve(prepare()).catch(() => {}).then(() => {
          let ok = true;
          try { ok = hasVoice(lang) !== false; } catch { ok = true; }
          if (!ok) { resolve(); return; }
          const cut = supersede();
          // 那句還佔著（還沒開始，或 cancel 還沒回來）、或剛 cancel 過 → 等一下再唸。
          if ((current && !current.done) || scheduled || cut) { waiting = req; if (!current || current.done) launchSoon(); }
          else launch(req);
        });
      });
    },
    stop() { supersede(); },
    // 測試用
    get state() { return { current, waiting }; },
  };
}

let shared = null;
export function cardSpeaker() {
  if (shared) return shared;
  if (typeof window === 'undefined' || !window.speechSynthesis) return null;
  const synth = window.speechSynthesis;
  shared = createCardSpeaker({
    synth,
    prepare: () => ensureSpeechVoices(),
    makeUtterance: (text, lang, rate) => {
      const u = new SpeechSynthesisUtterance(toSpeechText(text, lang));
      u.lang = lang;
      u.rate = rate * getSpeechRateScale();
      u.volume = 1;
      try { const v = pickSpeechVoice(lang); if (v) u.voice = v; noteMissingVoice(lang, synth.getVoices(), v); } catch { /* storage off */ }
      // Chrome 會回收沒人參照的 utterance，事件就不來了。
      window.__speech_utterances = window.__speech_utterances || [];
      window.__speech_utterances.push(u);
      if (window.__speech_utterances.length > 20) window.__speech_utterances.splice(0, window.__speech_utterances.length - 20);
      return u;
    },
    onSpeak: () => noteSpeechStart(),
    // 聲音清單還沒載入（空的）時沒辦法判斷，照樣唸；載入了卻找不到那個語言的聲音就不唸，
    // 並照舊提示一次「這台裝置沒有 X 語音」。
    hasVoice: (lang) => {
      const voices = synth.getVoices() || [];
      if (!voices.length) return true;
      const v = pickSpeechVoice(lang);
      if (!v) { try { noteMissingVoice(lang, voices, v); } catch { /* storage off */ } }
      return !!v;
    },
  });
  return shared;
}
