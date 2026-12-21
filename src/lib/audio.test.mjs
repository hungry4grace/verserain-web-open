import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isSupportedMusicFile, isSupportedReadingFile, normalizeAudioMime } from './audio.js';

test('normalizeAudioMime: m4a and mp3 aliases get the names browsers play', () => {
  assert.equal(normalizeAudioMime('audio/x-m4a'), 'audio/mp4');
  assert.equal(normalizeAudioMime('audio/m4a'), 'audio/mp4');
  assert.equal(normalizeAudioMime('', 'Healing.M4A'), 'audio/mp4');
  assert.equal(normalizeAudioMime('application/octet-stream', 'song.m4a'), 'audio/mp4');
  assert.equal(normalizeAudioMime('audio/mp3'), 'audio/mpeg');
  assert.equal(normalizeAudioMime('', 'song.mp3'), 'audio/mpeg');
  assert.equal(normalizeAudioMime('', 'reading.aac'), 'audio/aac');
  assert.equal(normalizeAudioMime('audio/mpeg'), 'audio/mpeg');
  assert.equal(normalizeAudioMime('audio/mp4; codecs=mp4a.40.2'), 'audio/mp4');
  assert.equal(normalizeAudioMime('audio/ogg'), 'audio/ogg');
  assert.equal(normalizeAudioMime(''), '');
});

test('isSupportedMusicFile: MP3, M4A and common audio yes; other files no', () => {
  const f = (name, type) => ({ name, type });
  assert.equal(isSupportedMusicFile(f('a.mp3', 'audio/mpeg')), true);
  assert.equal(isSupportedMusicFile(f('a.m4a', 'audio/x-m4a')), true);
  assert.equal(isSupportedMusicFile(f('a.m4a', '')), true);
  assert.equal(isSupportedMusicFile(f('a.aac', 'audio/aac')), true);
  assert.equal(isSupportedMusicFile(f('a.wav', 'audio/wav')), true);
  assert.equal(isSupportedMusicFile(f('notes.txt', 'text/plain')), false);
  assert.equal(isSupportedMusicFile(f('clip.mov', 'video/quicktime')), false);
  assert.equal(isSupportedMusicFile(f('x', '')), false);
  assert.equal(isSupportedMusicFile(null), false);
});

test('isSupportedReadingFile: MP3 and M4A/AAC only — WAV stays out (too large)', () => {
  const f = (name, type) => ({ name, type });
  assert.equal(isSupportedReadingFile(f('r.mp3', 'audio/mpeg')), true);
  assert.equal(isSupportedReadingFile(f('r.m4a', 'audio/x-m4a')), true);
  assert.equal(isSupportedReadingFile(f('r.m4a', '')), true);
  assert.equal(isSupportedReadingFile(f('r.aac', '')), true);
  assert.equal(isSupportedReadingFile(f('r.MP3', '')), true);
  assert.equal(isSupportedReadingFile(f('r.wav', 'audio/wav')), false);
  assert.equal(isSupportedReadingFile(f('r.ogg', 'audio/ogg')), false);
  assert.equal(isSupportedReadingFile(f('r.txt', 'text/plain')), false);
});

test("a set saved with the legacy 'none' plays like one whose author never chose", async () => {
  const { BGM_SILENT, PRESET_BGM, isPresetBgm, pickPresetBgmFile, presetBgmFor } = await import('./audio.js');
  assert.equal(isPresetBgm('none'), true, 'the editor shows it as the default shuffle');
  assert.equal(presetBgmFor('none').id, 'random');
  const files = PRESET_BGM.map((p) => p.file);
  for (let i = 0; i < 20; i++) assert.ok(files.includes(pickPresetBgmFile('none')));
  // The listener's own "no music" is a different value, so the two can't be confused.
  assert.notEqual(BGM_SILENT, 'none');
  assert.equal(isPresetBgm('custom:a_1'), false);
  assert.equal(isPresetBgm('youtube:abc'), false);
});

test("a set saved with a YouTube video as its music (option removed in v6.0.55) falls back to the default shuffle", async () => {
  const { PRESET_BGM, isPresetBgm, normalizeBgmChoice, pickPresetBgmFile, presetBgmFor } = await import('./audio.js');
  assert.equal(normalizeBgmChoice('youtube:M1YzHjvAubY'), '', 'the retired choice reads as "the author never chose"');
  assert.equal(isPresetBgm(normalizeBgmChoice('youtube:M1YzHjvAubY')), true, 'so the editor opens the set on 預設音樂');
  assert.equal(presetBgmFor(normalizeBgmChoice('youtube:M1YzHjvAubY')).id, 'random');
  const files = PRESET_BGM.map((p) => p.file);
  for (let i = 0; i < 20; i++) assert.ok(files.includes(pickPresetBgmFile(normalizeBgmChoice('youtube:M1YzHjvAubY'))), 'one of the preset tracks plays');
  // Every choice that still exists passes through untouched.
  for (const c of ['custom:a_9vtbgay9i0', 'preset:deer', 'preset:random', 'none', 'silent']) assert.equal(normalizeBgmChoice(c), c);
  assert.equal(normalizeBgmChoice(undefined), '');
  assert.equal(normalizeBgmChoice(null), '');
});
