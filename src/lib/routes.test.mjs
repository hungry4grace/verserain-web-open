// detectDeviceBibleVersion — first-visit Bible version from the phone's
// language, with the device time zone as a tiebreaker. Tests pass env.langs /
// env.timezone so they never depend on this machine's navigator or clock.
import test from 'node:test';
import assert from 'node:assert/strict';
import { detectDeviceBibleVersion, timeZoneBibleVersion, TIME_ZONE_VERSIONS, DEVICE_VERSION_CODES, HIDDEN_UI_LANGS, SUPPORTED_UI_LANGS, pickableUiLangs } from './routes.js';

test('Chinese script still decides 繁/簡 before the time zone is consulted', () => {
  assert.equal(detectDeviceBibleVersion({ langs: ['zh-TW'], timezone: 'America/New_York' }), 'cuv');
  assert.equal(detectDeviceBibleVersion({ langs: ['zh-Hant-HK'], timezone: 'America/New_York' }), 'cuv');
  assert.equal(detectDeviceBibleVersion({ langs: ['zh-CN'], timezone: 'Asia/Taipei' }), 'cuvs');
  assert.equal(detectDeviceBibleVersion({ langs: ['zh-Hans-SG'], timezone: 'Asia/Taipei' }), 'cuvs');
});

test('an English-set phone in a mapped zone opens that zone’s version', () => {
  assert.equal(detectDeviceBibleVersion({ langs: ['en-US'], timezone: 'Asia/Taipei' }), 'cuv');
  assert.equal(detectDeviceBibleVersion({ langs: ['en-GB'], timezone: 'Asia/Hong_Kong' }), 'cuv');
  assert.equal(detectDeviceBibleVersion({ langs: ['en-US'], timezone: 'Asia/Shanghai' }), 'cuvs');
  assert.equal(detectDeviceBibleVersion({ langs: ['en-US'], timezone: 'Asia/Seoul' }), 'ko');
  assert.equal(detectDeviceBibleVersion({ langs: ['en-US'], timezone: 'Asia/Tokyo' }), 'ja');
});

test('an English-set phone in an unmapped zone keeps KJV', () => {
  assert.equal(detectDeviceBibleVersion({ langs: ['en-US'], timezone: 'America/New_York' }), 'kjv');
  assert.equal(detectDeviceBibleVersion({ langs: ['en-US'], timezone: 'Europe/London' }), 'kjv');
  assert.equal(detectDeviceBibleVersion({ langs: ['en-US'], timezone: 'Australia/Sydney' }), 'kjv');
  assert.equal(detectDeviceBibleVersion({ langs: ['en-US'], timezone: '' }), 'kjv');
});

test('a phone whose language we do not ship falls back to the time zone', () => {
  assert.equal(detectDeviceBibleVersion({ langs: ['th-TH'], timezone: 'Asia/Taipei' }), 'cuv');
  assert.equal(detectDeviceBibleVersion({ langs: ['pl-PL'], timezone: 'Asia/Seoul' }), 'ko');
  assert.equal(detectDeviceBibleVersion({ langs: ['pl-PL'], timezone: 'Europe/Berlin' }), 'de');
  assert.equal(detectDeviceBibleVersion({ langs: ['pl-PL'], timezone: 'America/Chicago' }), 'cuv');
});

test('no usable language at all still falls back to the time zone, then 和合本', () => {
  assert.equal(detectDeviceBibleVersion({ langs: [], timezone: 'Asia/Tokyo' }), 'ja');
  assert.equal(detectDeviceBibleVersion({ langs: [], timezone: 'Africa/Nairobi' }), 'cuv');
});

test('a supported non-Chinese language still wins over the time zone', () => {
  assert.equal(detectDeviceBibleVersion({ langs: ['ko-KR'], timezone: 'Asia/Taipei' }), 'ko');
  assert.equal(detectDeviceBibleVersion({ langs: ['ja-JP'], timezone: 'Asia/Taipei' }), 'ja');
  assert.equal(detectDeviceBibleVersion({ langs: ['es-MX'], timezone: 'Asia/Taipei' }), 'es');
});

test('every mapped zone names a version the app actually ships', () => {
  const shipped = new Set(['cuv', 'cuvs', 'kjv', 'esv', 'niv', 'cuv-bpmf', 'cuv-pinyin', 'cuvs-pinyin', 'ja-njb', ...DEVICE_VERSION_CODES]);
  for (const [tz, v] of Object.entries(TIME_ZONE_VERSIONS)) {
    assert.ok(shipped.has(v), `${tz} maps to unknown version ${v}`);
    assert.match(tz, /^(Africa|America|Asia|Europe)\//, `${tz} is not a real IANA zone shape`);
  }
});

test('timeZoneBibleVersion reads the real clock but never throws', () => {
  assert.ok(['', ...Object.values(TIME_ZONE_VERSIONS)].includes(timeZoneBibleVersion()));
});

// Khmer has no Bible text yet, so it must never be picked for a new visitor.
test('a Khmer phone or a Phnom Penh time zone does not start in Khmer', () => {
  assert.equal(detectDeviceBibleVersion({ langs: ['km-KH'], timezone: 'Asia/Phnom_Penh' }), 'cuv');
  assert.equal(detectDeviceBibleVersion({ langs: ['en-US'], timezone: 'Asia/Phnom_Penh' }), 'kjv');
  assert.ok(!DEVICE_VERSION_CODES.includes('km'));
});

test('the UI language picker hides Khmer unless it is the current language', () => {
  assert.ok(!pickableUiLangs('zh').includes('km'));
  assert.ok(pickableUiLangs('km').includes('km'));
  for (const l of SUPPORTED_UI_LANGS) {
    if (!HIDDEN_UI_LANGS.includes(l)) assert.ok(pickableUiLangs('zh').includes(l), `${l} missing`);
  }
});
