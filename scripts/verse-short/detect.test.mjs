import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isYellow, isPale, findEvents } from './detect.mjs';

test('colours: the player\'s yellow and pale yellow; sea, sky, white and the pale-blue Chinese line are neither', () => {
  assert.ok(isYellow(253, 224, 71)); // #fde047 phrases already read
  assert.ok(isPale(254, 249, 195)); // #fef9c3 phrase being read
  assert.ok(!isYellow(254, 249, 195));
  for (const [r, g, b] of [[255, 255, 255], [219, 234, 254], [240, 215, 205], [40, 80, 120]]) {
    assert.ok(!isYellow(r, g, b) && !isPale(r, g, b), `${r},${g},${b}`);
  }
});

// Counts of a fake recording. script: phrase starts (with their size) and
// page flips. The phrase being read is pale and fades in (seen only once
// nearly opaque: `seen` s late); the earlier ones on the page are yellow.
function fakeCounts(script, { fps = 30, len, noise = 6, seen = 0.35, endAt = Infinity, seed = 3 } = {}) {
  let r = seed;
  const rnd = () => { r = (r * 1103515245 + 12345) % 2147483648; return r / 2147483648; };
  const yellow = [];
  const pale = [];
  for (let k = 0; k < Math.round(len * fps); k += 1) {
    const t = k / fps;
    let y = 0;
    let p = 0;
    let cur = null;
    for (const e of script) {
      if (e.t > t) break;
      if (e.flip) { y = 0; cur = null; continue; }
      if (cur) y += cur.ink;
      cur = e;
    }
    if (cur) { if (t >= endAt) y += cur.ink; else if (t - cur.t >= seen) p += cur.ink; }
    if (t >= endAt + 1) { y = 0; p = 0; }
    yellow.push(Math.max(0, Math.round(y + 30 + (rnd() - 0.5) * 2 * noise)));
    pale.push(Math.max(0, Math.round(p + 10 + (rnd() - 0.5) * 2 * noise)));
  }
  return { yellow, pale };
}

test('findEvents: phrases, page flips, the first phrase moved back by the fade delay, and the player stopping', () => {
  const script = [
    { t: 1.0, ink: 300 }, { t: 2.4, ink: 520 }, { t: 3.5, ink: 180 },
    { t: 5.0, flip: true }, { t: 5.06, ink: 410 }, { t: 6.8, ink: 260 },
    { t: 8.0, flip: true }, { t: 8.06, ink: 350 }, { t: 9.1, ink: 600 }, { t: 10.6, ink: 220 },
  ];
  // At 12.5 the player stops: the last phrase turns yellow, then the page clears.
  const { reveals, end, fadeDelay } = findEvents(fakeCounts(script, { len: 15, endAt: 12.5 }), 30);
  const want = [[1.0, true], [2.4, false], [3.5, false], [5.0, true], [6.8, false], [8.0, true], [9.1, false], [10.6, false]];
  assert.equal(reveals.length, want.length, JSON.stringify(reveals));
  reveals.forEach((r, i) => {
    assert.ok(Math.abs(r.t - want[i][0]) < 0.12, `phrase ${i + 1} at ${r.t} vs ${want[i][0]}`);
    assert.equal(r.newPage, want[i][1], `phrase ${i + 1} newPage`);
  });
  assert.ok(fadeDelay > 0.2 && fadeDelay < 0.5, `fadeDelay ${fadeDelay}`);
  assert.ok(end !== null && Math.abs(end - 13.5) < 0.15, `end ${end}`);
});

test('findEvents: small flickers (background, compression) are not phrases; short phrases are', () => {
  const script = [{ t: 1.0, ink: 300 }, { t: 2.4, ink: 120 }, { t: 3.5, ink: 400 }];
  const c = fakeCounts(script, { len: 6, noise: 10 });
  for (let k = 140; k < 170; k += 1) c.yellow[k] += 60; // 4.67 s: glare on the yellow
  for (let k = 50; k < 60; k += 1) c.pale[k] += 70; // 1.7 s: a bright wave behind pale text
  const { reveals } = findEvents(c, 30);
  assert.equal(reveals.length, 3, JSON.stringify(reveals));
});
