// usage: run in a work dir — node <repo>/scripts/narration-cuts/torah/prep.mjs
// inventory of Melody's Torah ESV recordings + downloads + ESV chapter text (bolls)
import fs from 'node:fs';
import { PARASHIYOT } from '../../../src/data/parashiyot.js';
import { normalizeVerseReferenceKey } from '../../../src/lib/verseRef.js';
const H = 'https://verserain-party.verserain.workers.dev/parties/main/global-auth-db';
const UA = { 'User-Agent': 'Mozilla/5.0 (Macintosh) AppleWebKit/537.36 Chrome/120 Safari/537.36' };
const inv = [];
for (const p of PARASHIYOT) {
  const bucket = `parasha-${p.key}-full@esv`;
  const r = await (await fetch(`${H}/sets/verse-voices?setId=${encodeURIComponent(bucket)}`)).json();
  for (const [ref, v] of Object.entries(r.voices || {})) {
    const key = normalizeVerseReferenceKey(ref);
    const m = /^(\d+)\|(\d+):(\d+)-(\d+)$/.exec(key) || /^(\d+)\|(\d+):(\d+)$/.exec(key);
    if (!m) { console.error('odd ref', bucket, ref, key); continue; }
    const [book, ch, a] = [m[1], m[2], m[3]].map(Number); const b = Number(m[4] || m[3]);
    const id = `${book}-${String(ch).padStart(2, '0')}-${String(a).padStart(3, '0')}`;
    inv.push({ id, bucket, reference: ref, key, book, chapter: ch, from: a, to: b, voiceId: v.voiceId, voiceMime: v.voiceMime, voiceDur: v.voiceDur });
  }
}
fs.writeFileSync('inventory.json', JSON.stringify(inv, null, 1));
console.error('sections', inv.length);
const ids = new Set(); for (const s of inv) { if (ids.has(s.id)) console.error('dup', s.id); ids.add(s.id); }
// ESV chapters
const chs = [...new Set(inv.map(s => `${s.book}/${s.chapter}`))];
for (const c of chs) {
  const f = `esv/${c.replace('/', '-')}.json`;
  if (fs.existsSync(f)) continue;
  const rows = await (await fetch(`https://bolls.life/get-text/ESV/${c}/`)).json();
  fs.writeFileSync(f, JSON.stringify(rows.sort((x, y) => x.verse - y.verse).map(r => ({ v: r.verse, text: String(r.text).replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim() }))));
}
console.error('chapters', chs.length);
// audio
let i = 0;
await Promise.all(Array.from({ length: 4 }, async () => {
  while (i < inv.length) {
    const s = inv[i++];
    const f = `sec/${s.id}.mp3`;
    if (fs.existsSync(f) && fs.statSync(f).size > 1000) continue;
    if (!/mpeg|mp3/.test(s.voiceMime || '')) console.error('mime', s.id, s.voiceMime);
    const r = await fetch(`${H}/sets/voice-file?setId=${encodeURIComponent(s.bucket)}&voiceId=${s.voiceId}&mime=${encodeURIComponent(s.voiceMime || '')}`, { headers: UA });
    if (!r.ok) { console.error('missing', s.id, r.status); continue; }
    fs.writeFileSync(f, Buffer.from(await r.arrayBuffer()));
  }
}));
console.error('audio done');
