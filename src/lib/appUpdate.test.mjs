import { test } from 'node:test';
import assert from 'node:assert/strict';
import { entryScriptFromHtml, isNewBuildLive } from './appUpdate.js';

const html = (hash) => `<html><head><script type="module" crossorigin src="/assets/index-${hash}.js"></script></head></html>`;
const doc = (hash) => ({ querySelectorAll: () => (hash ? [{ getAttribute: () => `/assets/index-${hash}.js` }] : []) });
const fetchHtml = (body, ok = true) => async () => ({ ok, text: async () => body });

test('reads the entry script from a built index.html', () => {
  assert.equal(entryScriptFromHtml(html('6ABGjqxA')), '/assets/index-6ABGjqxA.js');
  assert.equal(entryScriptFromHtml('<script type="module" src="/src/main.jsx"></script>'), '');
});

test('a new build is live only when both builds are known and differ', async () => {
  assert.equal(await isNewBuildLive({ doc: doc('aaa'), fetchImpl: fetchHtml(html('bbb')) }), true);
  assert.equal(await isNewBuildLive({ doc: doc('aaa'), fetchImpl: fetchHtml(html('aaa')) }), false);
  assert.equal(await isNewBuildLive({ doc: doc(''), fetchImpl: fetchHtml(html('bbb')) }), false); // dev server
  assert.equal(await isNewBuildLive({ doc: doc('aaa'), fetchImpl: fetchHtml('', false) }), false);
  assert.equal(await isNewBuildLive({ doc: doc('aaa'), fetchImpl: async () => { throw new Error('offline'); } }), false);
});
