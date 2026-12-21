// Phase 1 (read only): download every served section recording listed in
// inventory.json (sec/<order>-<book>-<chapter>-<startV>.<ext>)
// (ESV text is fetched lazily by analyze.py.)
// usage: node <repo>/scripts/torah-recut/fetch.mjs [workdir]
import fs from 'node:fs';
import path from 'node:path';

const HOST = 'https://verserain-party.verserain.workers.dev/parties/main/global-auth-db';
const UA = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Safari/537.36';
const dir = process.argv[2] || '.';
const inv = JSON.parse(fs.readFileSync(path.join(dir, 'inventory.json'), 'utf8'));
fs.mkdirSync(path.join(dir, 'sec'), { recursive: true });

async function fetchRetry(url, opts = {}) {
  for (let i = 0; ; i++) {
    try {
      const r = await fetch(url, { ...opts, headers: { 'User-Agent': UA } });
      if (r.ok || r.status === 404) return r;
      throw new Error(`${r.status} ${url}`);
    } catch (e) { if (i === 3) throw e; await new Promise(r => setTimeout(r, 1500 * (i + 1))); }
  }
}

export const secName = s => `${String(s.order).padStart(2, '0')}-${s.book}-${String(s.chapter).padStart(2, '0')}-${String(s.startV).padStart(3, '0')}`;

for (const s of inv) {
  const v = s.latest;
  if (!v) continue;
  const ext = /mp4|m4a|aac/.test(v.voiceMime || '') ? 'm4a' : /mpeg|mp3/.test(v.voiceMime || '') ? 'mp3' : 'webm';
  const f = path.join(dir, 'sec', `${secName(s)}.${ext}`);
  s.file = path.relative(dir, f);
  if (fs.existsSync(f) && fs.statSync(f).size > 1000) continue;
  const r = await fetchRetry(`${HOST}/sets/voice-file?setId=${encodeURIComponent(s.bucket)}&voiceId=${encodeURIComponent(v.voiceId)}&mime=${encodeURIComponent(v.voiceMime || '')}`);
  if (!r.ok) { console.error('missing', s.reference, r.status); continue; }
  fs.writeFileSync(f, Buffer.from(await r.arrayBuffer()));
  console.error('got', f);
}
fs.writeFileSync(path.join(dir, 'inventory.json'), JSON.stringify(inv, null, 1));

