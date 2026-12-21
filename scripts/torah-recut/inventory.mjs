// Phase 1 (read only): list every ESV recording of the 54 weekly Torah portion
// sets and write inventory.json in the working folder.
// usage: node <repo>/scripts/torah-recut/inventory.mjs [workdir]
import fs from 'node:fs';
import path from 'node:path';
import { PARASHIYOT } from '../../src/data/parashiyot.js';

const HOST = 'https://verserain-party.verserain.workers.dev/parties/main/global-auth-db';
const UA = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Safari/537.36';
const dir = process.argv[2] || '.';
const BOOK_EN = { '創世記': 'Genesis', '出埃及記': 'Exodus', '利未記': 'Leviticus', '民數記': 'Numbers', '申命記': 'Deuteronomy' };

async function get(p) {
  for (let i = 0; i < 4; i++) {
    try {
      const r = await fetch(HOST + p, { headers: { 'User-Agent': UA } });
      if (r.ok) return r.json();
      throw new Error(`${r.status} ${p}`);
    } catch (e) { if (i === 3) throw e; await new Promise(r => setTimeout(r, 1000 * (i + 1))); }
  }
}
const slim = v => v && { voiceId: v.voiceId, voiceMime: v.voiceMime, voiceDur: v.voiceDur, recordedBy: v.recordedBy, at: v.at, source: v.source };

const out = [];
for (const p of PARASHIYOT) {
  const setId = `parasha-${p.key}-full`;
  const bucket = `${setId}@esv`;
  const set = (await get(`/custom-sets/get?ids=${encodeURIComponent(setId)}`)).sets?.[0];
  const author = (await get(`/sets/verse-voices?setId=${encodeURIComponent(bucket)}`)).voices || {};
  const latest = (await get(`/sets/voice-latest?setId=${encodeURIComponent(bucket)}`)).latest || {};
  for (const v of set?.verses || []) {
    const m = v.reference.match(/^(\S+)\s+(\d+):(\d+)(?:-(\d+))?$/);
    out.push({
      order: p.order, key: p.key, translit: p.translit, bucket, reference: v.reference,
      en: m ? `${BOOK_EN[m[1]]} ${m[2]}:${m[3]}${m[4] ? "-" + m[4] : ""}` : null,
      chapter: m ? +m[2] : null, startV: m ? +m[3] : null, endV: m ? +(m[4] || m[3]) : null, book: p.book,
      author: slim(author[v.reference]), latest: slim(latest[v.reference]),
    });
  }
  console.error(p.order, p.key, (set?.verses || []).length, 'sections');
}
fs.writeFileSync(path.join(dir, 'inventory.json'), JSON.stringify(out, null, 1));
