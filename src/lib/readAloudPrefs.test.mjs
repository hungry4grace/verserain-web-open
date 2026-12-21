import test from 'node:test';
import assert from 'node:assert/strict';
import { READ_REFERENCE_KEY, readReferenceEnabled, shouldAnnounceReference, speedLabel, writeReferenceEnabled } from './readAloudPrefs.js';

function fakeStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    length: map.size,
    key: (i) => [...map.keys()][i] ?? null,
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => { map.set(k, String(v)); },
    removeItem: (k) => { map.delete(k); },
  };
}

test('讀經文出處 is on until the listener turns it off', () => {
  assert.equal(readReferenceEnabled(fakeStorage()), true);
  assert.equal(readReferenceEnabled(fakeStorage({ [READ_REFERENCE_KEY]: '0' })), false);
  assert.equal(readReferenceEnabled(fakeStorage({ [READ_REFERENCE_KEY]: '1' })), true);
  // A garbled value must not silence the reference for everyone.
  assert.equal(readReferenceEnabled(fakeStorage({ [READ_REFERENCE_KEY]: 'off' })), true);
  // No storage at all (private mode, SSR): still on.
  assert.equal(readReferenceEnabled(null), true);
});

test('turning it off is remembered, turning it back on too', () => {
  const storage = fakeStorage();
  writeReferenceEnabled(false, storage);
  assert.equal(storage.getItem(READ_REFERENCE_KEY), '0');
  assert.equal(readReferenceEnabled(storage), false);
  writeReferenceEnabled(true, storage);
  assert.equal(readReferenceEnabled(storage), true);
});

test('a storage that cannot write does not throw and the choice is simply not kept', () => {
  const broken = { length: 0, key: () => null, getItem: () => null };
  assert.doesNotThrow(() => writeReferenceEnabled(false, broken));
  assert.equal(readReferenceEnabled(broken), true);
});

test('the reference is announced only at the top of a fresh verse, and only while the switch is on', () => {
  assert.equal(shouldAnnounceReference({}), true);
  assert.equal(shouldAnnounceReference({ resumeAt: 0, quickStart: false, readReference: true }), true);
  // Switched off → never, not even at the top of a verse.
  assert.equal(shouldAnnounceReference({ readReference: false }), false);
  // Resuming mid-verse keeps the old behaviour (no second announcement).
  assert.equal(shouldAnnounceReference({ resumeAt: 2, readReference: true }), false);
  // A language swap restarts the verse without announcing.
  assert.equal(shouldAnnounceReference({ quickStart: true, readReference: true }), false);
  assert.equal(shouldAnnounceReference({ resumeAt: 1, quickStart: true, readReference: false }), false);
});

test('speed labels drop the trailing zeros', () => {
  assert.deepEqual([0.5, 0.75, 1, 1.25, 1.5].map(speedLabel), ['0.5×', '0.75×', '1×', '1.25×', '1.5×']);
  assert.equal(speedLabel('0.75'), '0.75×');
  assert.equal(speedLabel(undefined), '1×');
});
