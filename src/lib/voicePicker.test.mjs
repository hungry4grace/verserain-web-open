import assert from 'node:assert';
import { voiceId, voiceMatchesSavedKey, dedupeVoices, buildVoiceOptions, fixedVoiceForLang, shouldHintMissingVoice, MISSING_VOICE_HINT_EVERY_MS, isCantoneseLang, voiceFitsLang, textScripts, defaultVoiceCanRead, voiceStartTimeoutMs, watchdogAction, VOICE_START_TIMEOUT_MS, VOICE_FIRST_USE_TIMEOUT_MS } from './voicePicker.js';

let passed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log('  ✓', name); }
  catch (e) { console.error('  ✗', name, '\n    ', e.message); process.exitCode = 1; }
}

// Simulate the Android case: several voices share the display name
// "Chinese Hong Kong" but have distinct voiceURIs.
const v = (name, lang, voiceURI, localService = true) => ({ name, lang, voiceURI, localService });

const hk1 = v('Chinese Hong Kong', 'zh-HK', 'com.apple.voice.hk.sinji');
const hk2 = v('Chinese Hong Kong', 'zh-HK', 'com.google.android.tts:hk-2');
const cn  = v('Chinese China', 'zh-CN', 'com.apple.voice.cn.tingting');
const dupCn = v('Chinese China', 'zh-CN', 'com.apple.voice.cn.tingting'); // exact dup

console.log('voice identity & dedupe:');

test('voiceId uses voiceURI when present', () => {
  assert.strictEqual(voiceId(hk1), 'uri:com.apple.voice.hk.sinji');
});

test('voiceId falls back to name__lang without voiceURI', () => {
  assert.strictEqual(voiceId({ name: 'X', lang: 'zh-TW' }), 'nl:X__zh-TW');
});

test('dedupe collapses exact duplicates, keeps distinct same-named voices', () => {
  const out = dedupeVoices([hk1, hk2, cn, dupCn]);
  assert.strictEqual(out.length, 3, 'hk1, hk2, cn — dupCn removed');
  assert.ok(out.includes(hk1) && out.includes(hk2) && out.includes(cn));
});

console.log('\nmatching saved selection:');

test('matches by new voiceId', () => {
  assert.strictEqual(voiceMatchesSavedKey(hk2, 'uri:com.google.android.tts:hk-2'), true);
  assert.strictEqual(voiceMatchesSavedKey(hk1, 'uri:com.google.android.tts:hk-2'), false);
});

test('SELECTING the 2nd same-named voice resolves to a DIFFERENT voice (core bug)', () => {
  const voices = [hk1, hk2];
  const pickedKey = voiceId(hk2);
  const found = voices.find(x => voiceMatchesSavedKey(x, pickedKey));
  assert.strictEqual(found, hk2, 'must resolve to hk2, not hk1');
});

test('legacy name__lang saved key still matches', () => {
  assert.strictEqual(voiceMatchesSavedKey(cn, 'Chinese China__zh-CN'), true);
});

console.log('\ndisplay options:');

test('no duplicate labels; same-named voices disambiguated', () => {
  const opts = buildVoiceOptions([hk1, hk2, cn], { cloudLabel: '☁️' });
  assert.strictEqual(opts.length, 3);
  const labels = opts.map(o => o.label);
  // The two HK voices must have DIFFERENT labels now.
  const hkLabels = labels.filter(l => l.startsWith('Chinese Hong Kong'));
  assert.strictEqual(new Set(hkLabels).size, 2, 'two HK voices get distinct labels');
  // Unique single-named voice keeps its plain name.
  assert.ok(labels.includes('Chinese China'));
  // ids are unique
  assert.strictEqual(new Set(opts.map(o => o.id)).size, 3);
});

test('cloud voices get the cloud label', () => {
  const cloud = v('Chinese Taiwan', 'zh-TW', 'cloud.tw', false);
  const opts = buildVoiceOptions([cloud], { cloudLabel: '☁️' });
  assert.ok(opts[0].label.includes('☁️'));
});

console.log(`\n${passed} assertions passed.`);

console.log('fixed voices:');
test('Chinese is fixed to Meijia, English to Evan (Enhanced), others fall back', () => {
  const list = [
    v('Tingting', 'zh-CN', 'uri:tingting'),
    v('Meijia', 'zh-TW', 'uri:meijia'),
    v('Samantha', 'en-US', 'uri:samantha'),
    v('Evan (Enhanced)', 'en-US', 'uri:evan-enhanced'),
  ];
  assert.strictEqual(fixedVoiceForLang(list, 'zh-TW')?.name, 'Meijia');
  assert.strictEqual(fixedVoiceForLang(list, 'en-US')?.name, 'Evan (Enhanced)');
  assert.strictEqual(fixedVoiceForLang(list, 'ja-JP'), null);
  assert.strictEqual(fixedVoiceForLang([], 'zh-TW'), null);
});

test('shouldHintMissingVoice: only when loaded, nothing picked/forced, and not shown lately', () => {
  const now = 10 * MISSING_VOICE_HINT_EVERY_MS;
  assert.strictEqual(shouldHintMissingVoice({ voicesLoaded: true, picked: null, override: null, now }), true);
  assert.strictEqual(shouldHintMissingVoice({ voicesLoaded: false, picked: null, override: null, now }), false);
  assert.strictEqual(shouldHintMissingVoice({ voicesLoaded: true, picked: { name: 'Majed' }, override: null, now }), false);
  assert.strictEqual(shouldHintMissingVoice({ voicesLoaded: true, picked: null, override: { name: 'x' }, now }), false);
  assert.strictEqual(shouldHintMissingVoice({ voicesLoaded: true, picked: null, override: null, lastShownAt: now - 1000, now }), false);
  assert.strictEqual(shouldHintMissingVoice({ voicesLoaded: true, picked: null, override: null, lastShownAt: now - MISSING_VOICE_HINT_EVERY_MS - 1, now }), true);
});

test('繁體（粵語） needs a Cantonese voice; Meijia is never forced on it', () => {
  for (const l of ['zh-HK', 'zh_HK', 'yue', 'yue-HK', 'zh-Hant-HK', 'zh-MO']) assert.strictEqual(isCantoneseLang(l), true, l);
  for (const l of ['zh-TW', 'zh-CN', 'zh', 'zh-Hant', 'en-US']) assert.strictEqual(isCantoneseLang(l), false, l);
  const meijia = v('Meijia', 'zh-TW', 'com.apple.voice.compact.zh-TW.Meijia');
  assert.strictEqual(voiceFitsLang(hk1, 'zh-HK'), true);
  assert.strictEqual(voiceFitsLang(v('Google 粵語', 'yue-HK', 'g-yue'), 'zh-HK'), true);
  assert.strictEqual(voiceFitsLang(meijia, 'zh-HK'), false);
  assert.strictEqual(voiceFitsLang(cn, 'zh-HK'), false);
  // Mandarin keeps the old prefix match (a zh-HK voice still counts as 中文).
  assert.strictEqual(voiceFitsLang(meijia, 'zh-TW'), true);
  assert.strictEqual(voiceFitsLang(cn, 'zh-TW'), true);
  assert.strictEqual(fixedVoiceForLang([meijia, hk1], 'zh-HK'), null);
  assert.strictEqual(fixedVoiceForLang([meijia, hk1], 'zh-TW'), meijia);
});

console.log('\ndefault voice vs. script:');
test('Greek text: an English or Chinese default voice cannot read it, a Greek one can', () => {
  const john = 'Οὕτως γὰρ ἠγάπησεν ὁ θεὸς τὸν κόσμον.';
  assert.strictEqual(defaultVoiceCanRead(john, 'en-US'), false);
  assert.strictEqual(defaultVoiceCanRead(john, 'zh-TW'), false);
  assert.strictEqual(defaultVoiceCanRead(john, 'el-GR'), true);
  // A Greek word inside a Chinese sentence still needs the Greek voice.
  assert.strictEqual(defaultVoiceCanRead('神愛世人（ἠγάπησεν）', 'zh-TW'), false);
  assert.strictEqual(defaultVoiceCanRead('Алма', 'en-US'), false);
});
test('text the default voice can read: own script, Latin letters, digits only', () => {
  assert.strictEqual(defaultVoiceCanRead('神愛世人，甚至將他的獨生子賜給他們', 'zh-TW'), true);
  assert.strictEqual(defaultVoiceCanRead('神愛世人 John 3:16', 'zh-TW'), true);
  assert.strictEqual(defaultVoiceCanRead('神愛世人', 'en-US'), false);
  assert.strictEqual(defaultVoiceCanRead('For God so loved the world', 'en-GB'), true);
  assert.strictEqual(defaultVoiceCanRead('3:16', 'en-US'), true);
  assert.strictEqual(defaultVoiceCanRead('主は羊飼い', 'ja-JP'), true);
  assert.strictEqual(defaultVoiceCanRead('Hüttenstraße', 'vi-VN'), true); // unlisted language → Latin only
  assert.deepStrictEqual([...textScripts('神 ἠγάπησεν A')].sort(), ['greek', 'han', 'latin']);
});

console.log('\nwatchdog timing:');
test('a voice that has not spoken yet in this tab gets the long window, then the normal one', () => {
  const melina = v('Melina', 'el-GR', 'com.apple.voice.compact.el-GR.Melina');
  assert.strictEqual(voiceStartTimeoutMs(melina, new Set()), VOICE_FIRST_USE_TIMEOUT_MS);
  assert.strictEqual(voiceStartTimeoutMs(melina, new Set([voiceId(melina)])), VOICE_START_TIMEOUT_MS);
  assert.ok(VOICE_FIRST_USE_TIMEOUT_MS > VOICE_START_TIMEOUT_MS);
});
test('watchdog: first use → same voice once more; after that (or a voice that worked before) → give up on it', () => {
  assert.strictEqual(watchdogAction({ voiceStartedBefore: false, retriedSameVoice: false }), 'respeak');
  assert.strictEqual(watchdogAction({ voiceStartedBefore: false, retriedSameVoice: true }), 'fallback');
  assert.strictEqual(watchdogAction({ voiceStartedBefore: true, retriedSameVoice: false }), 'fallback');
  assert.strictEqual(watchdogAction({ voiceStartedBefore: true, retriedSameVoice: true }), 'fallback');
});
