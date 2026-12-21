#!/usr/bin/env node
// Re'eh: rename the entry 申命記 13:1-17 → 申命記 13:1-18 (and its Hebrew twin
// דברים 13:1-17 → דברים 13:1-18) in the stored sets parasha-reeh-full and
// parasha-reeh-full-he.
//
// Why it was 1-17: build-parasha.mjs ends an open chapter at the last verse
// number bolls' CUNP has, and 和合本 prints English 13:17–18 as ONE verse
// (13:17). The text already holds all of 13:18 (Chinese: "…行耶和華──你神眼中
// 看為正的事…"; Hebrew: repoint-parasha-hebrew.mjs added WLC 13:19 = 13:18),
// so only the reference / title change. But with "1-17" the ESV reading of
// the section had no 13:18, and Melody's whole-chapter recording had no slot.
//
// Only that entry's reference and title change: the set is re-read and written
// back whole (POST /custom-sets replaces the stored document), so background,
// music, owner etc. are kept — the same way repoint-parasha-hebrew.mjs writes.
//
// usage: node scripts/torah-recut/fix-reeh-deut13.mjs [--publish]   (dry run by default)

import fs from 'node:fs';
import path from 'node:path';

const HERE = path.dirname(new URL(import.meta.url).pathname);
const HOST = 'https://verserain-party.verserain.workers.dev/parties/main/global-auth-db';
const HEADERS = {
  'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130 Safari/537.36',
  Origin: 'https://www.verserain.com',
  Referer: 'https://www.verserain.com/',
};
const PUBLISH = process.argv.includes('--publish');
// The set owner (same account repoint-parasha-hebrew.mjs writes with).
const OWNER = (/const OWNER = '([^']+)'/.exec(fs.readFileSync(path.join(HERE, '..', 'repoint-parasha-hebrew.mjs'), 'utf8')) || [])[1];

const FIXES = [
  { id: 'parasha-reeh-full', from: '申命記 13:1-17', to: '申命記 13:1-18', mustHave: '行耶和華──你神眼中看為正的事' },
  { id: 'parasha-reeh-full-he', from: 'דברים 13:1-17', to: 'דברים 13:1-18', mustHave: 'לַעֲשׂוֹת הַיָּשָׁר בְּעֵינֵי יְהוָה אֱלֹהֶיךָ' },
];

async function getSet(id) {
  const r = await fetch(`${HOST}/custom-sets/get?ids=${encodeURIComponent(id)}`, { headers: HEADERS });
  if (!r.ok) throw new Error(`HTTP ${r.status} reading ${id}`);
  return (await r.json()).sets?.[0];
}

let bad = 0;
for (const f of FIXES) {
  const set = await getSet(f.id);
  if (!set) { console.error(`${f.id}: not found`); bad++; continue; }
  const idx = set.verses.findIndex((v) => v.reference === f.from);
  if (idx < 0) {
    const done = set.verses.some((v) => v.reference === f.to);
    console.log(`${f.id}: ${done ? `already ${f.to}` : `no entry ${f.from} — skipped`}`);
    if (!done) bad++;
    continue;
  }
  const v = set.verses[idx];
  // Compare letters only (Hebrew points can be stored in another order).
  const bare = (t) => String(t).replace(/[\u0591-\u05C7\u05BE]/gu, '').replace(/\s+/g, ' ');
  if (!bare(v.text).includes(bare(f.mustHave))) { console.error(`${f.id}: ${f.from} text does not end with 13:18 — not changed`); bad++; continue; }
  const next = { ...v, reference: f.to, title: v.title === v.reference ? f.to : v.title };
  const verses = set.verses.map((x, i) => (i === idx ? next : x));
  const changed = Object.keys(set).filter((k) => k !== 'verses');
  console.log(`${f.id}[${idx}] ${f.from} → ${f.to}  (kept fields: ${changed.join(', ')}; ${set.verses.length} entries)`);
  if (!PUBLISH) continue;
  const body = { ...set, verses, adminEmail: OWNER };
  const res = await fetch(`${HOST}/custom-sets`, { method: 'POST', headers: { ...HEADERS, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) { console.error(`${f.id}: write rejected ${res.status} ${JSON.stringify(data)}`); process.exit(1); }
  const after = await getSet(f.id);
  const same = JSON.stringify({ ...after, verses: undefined }) === JSON.stringify({ ...set, verses: undefined });
  const okRef = after.verses[idx]?.reference === f.to && after.verses.length === set.verses.length
    && after.verses.every((x, i) => i === idx || JSON.stringify(x) === JSON.stringify(set.verses[i]));
  console.log(`  written; entry ${okRef ? 'OK' : 'MISMATCH'}, other set fields ${same ? 'unchanged' : 'CHANGED'}`);
  if (!okRef || !same) bad++;
}
if (!PUBLISH) console.log('\nDry run — re-run with --publish.');
process.exit(bad ? 2 : 0);
