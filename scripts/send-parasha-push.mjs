// Weekly 妥拉 (Parashat HaShavua) "this week's portion has begun" push —
// runs hourly from GitHub Actions (.github/workflows/parasha-weekly-push.yml).
//
// Same two transports, subscriber lists and dead-token cleanup as the daily
// morning push (scripts/send-morning-push.mjs); only the content and the gate
// differ:
//   - Content: this week's Torah portion, from src/lib/parasha.js.
//   - Gate:    each subscriber's LOCAL Sunday at their chosen hour (default 7).
//              The workflow fires hourly on Sat/Sun UTC so every timezone's
//              local Sunday morning is covered; the per-subscriber gate below
//              makes each one fire exactly once a week.
//   - Link:    /?parasha=thisweek  → opens the 妥拉 page on this week's portion.
//
// Env (see workflow): PARTYKIT_HOST, PARTYKIT_ADMIN_TOKEN, DAILY_VERSE_HOST,
//   VAPID_PUBLIC_KEY/PRIVATE_KEY/SUBJECT, APNS_TEAM_ID/KEY_ID/PRIVATE_KEY/
//   BUNDLE_ID/HOST. FORCE=1 ignores the Sunday+hour gate; DRY_RUN=1 sends nothing.

import webpush from 'web-push';
import http2 from 'node:http2';
import { SignJWT, importPKCS8 } from 'jose';
import { getCurrentParasha } from '../src/lib/parasha.js';
import { TORAH_BOOK_ZH, TORAH_BOOK_EN, TORAH_BOOK_HE, formatParashaRange } from '../src/data/parashiyot.js';

const host = process.env.PARTYKIT_HOST;
const adminToken = process.env.PARTYKIT_ADMIN_TOKEN;
const verseHost = process.env.DAILY_VERSE_HOST || 'https://www.verserain.com';
const force = process.env.FORCE === '1';
const dryRun = process.env.DRY_RUN === '1';

if (!host || !adminToken) {
  console.error('PARTYKIT_HOST and PARTYKIT_ADMIN_TOKEN are required.');
  process.exit(1);
}

const roomBase = `${host}/parties/main/global-auth-db`;

// This week's portion (same for everyone — it's keyed on the coming Shabbat).
const parasha = getCurrentParasha();
if (!parasha) {
  console.log('No Torah portion scheduled for this week (festival week or schedule gap) — nothing to send.');
  process.exit(0);
}
console.log(`This week's parasha: ${parasha.keys.join('+')} (Shabbat ${parasha.shabbat})`);

// ─── Gate: the subscriber's LOCAL Sunday at their chosen hour ──────────────
function matchesWeeklySlot(entry) {
  // Independent opt-in: only subscribers who turned the weekly 妥拉 push on.
  if (!entry.parashaPush) return false;
  if (force) return true;
  const tz = entry.timezone || 'Asia/Taipei';
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: tz, weekday: 'short', hour: 'numeric', hour12: false,
    }).formatToParts(new Date());
    const weekday = parts.find(p => p.type === 'weekday')?.value;
    const localHour = Number(parts.find(p => p.type === 'hour')?.value);
    const target = typeof entry.hour === 'number' ? entry.hour : 7;
    return weekday === 'Sun' && localHour === target;
  } catch {
    console.warn(`Bad timezone "${tz}", skipping:`, entry.playerName);
    return false;
  }
}

// ─── Message (localized lightly per the subscriber's bible version) ─────────
function portionLabel(bookMap) {
  const first = parasha.portions[0];
  const last = parasha.portions[parasha.portions.length - 1];
  const span = { book: first.book, range: { startCh: first.range.startCh, startV: first.range.startV, endCh: last.range.endCh, endV: last.range.endV } };
  return {
    translit: parasha.portions.map(p => p.translit).join('-'),
    he: parasha.portions.map(p => p.he).join('-'),
    range: formatParashaRange(span, bookMap),
  };
}
function buildMessage(version) {
  const url = `${verseHost}/?parasha=thisweek`;
  const tag = `verserain-parasha-${parasha.shabbat}`;
  if (version === 'he') {
    const { translit, he, range } = portionLabel(TORAH_BOOK_HE);
    return { title: '🌿 פרשת השבוע', body: `פרשת ${he} (${translit}, ${range}) מתחילה — הקישו כאן להאזין או לשנן.`, url, tag };
  }
  if (['cuv', 'cuvs', 'tw'].includes(version)) {
    const { translit, he, range } = portionLabel(TORAH_BOOK_ZH);
    return { title: '🌿 本週妥拉', body: `${translit} ${he}（${range}）開始了！點我聆聽或記憶。`, url, tag };
  }
  const { translit, range } = portionLabel(TORAH_BOOK_EN);
  return { title: '🌿 Weekly Torah Portion', body: `This week: ${translit} (${range}). Tap to listen or memorize.`, url, tag };
}

async function fetchList(path, key) {
  const res = await fetch(`${roomBase}${path}`, { headers: { 'x-admin-token': adminToken } });
  if (!res.ok) {
    console.error(`Failed to fetch ${path}:`, res.status, await res.text());
    return null;
  }
  const data = await res.json();
  return data[key] || [];
}

// ─── 1. Web Push ──────────────────────────────────────────────────────────
async function sendWebPush() {
  if (!process.env.VAPID_PUBLIC_KEY || !process.env.VAPID_PRIVATE_KEY) {
    console.log('Web Push: VAPID keys not set, skipping.');
    return;
  }
  webpush.setVapidDetails(
    process.env.VAPID_SUBJECT || 'mailto:hungry4grace@gmail.com',
    process.env.VAPID_PUBLIC_KEY,
    process.env.VAPID_PRIVATE_KEY,
  );

  const subscriptions = await fetchList('/push-subscriptions', 'subscriptions');
  if (!subscriptions) return;
  const matches = subscriptions.filter(matchesWeeklySlot);
  console.log(`Web Push: ${subscriptions.length} total, ${matches.length} match this slot.`);

  for (const sub of matches) {
    const msg = buildMessage(sub.version || 'cuv');
    if (dryRun) { console.log(`  [dry] web → ${sub.playerName}`); continue; }
    try {
      await webpush.sendNotification(sub.subscription, JSON.stringify(msg), { TTL: 24 * 60 * 60 });
      console.log(`  ✓ web → ${sub.playerName}`);
    } catch (err) {
      const code = err?.statusCode || 0;
      console.warn(`  ✗ web → ${sub.playerName} → ${code} ${err.body || err.message}`);
      if (code === 404 || code === 410) {
        await fetch(`${roomBase}/delete-push-subscription`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ endpoint: sub.subscription.endpoint }),
        }).catch(() => {});
      }
    }
  }
}

// ─── 2. APNs (native iOS app) ─────────────────────────────────────────────
async function sendAPNs() {
  const teamId = process.env.APNS_TEAM_ID;
  const keyId = process.env.APNS_KEY_ID;
  const privateKeyPem = process.env.APNS_PRIVATE_KEY;
  const bundleId = process.env.APNS_BUNDLE_ID || 'com.hopeofglory.verserain';
  const apnsHost = process.env.APNS_HOST || 'https://api.push.apple.com';

  if (!teamId || !keyId || !privateKeyPem) {
    console.log('APNs: APNS_TEAM_ID / APNS_KEY_ID / APNS_PRIVATE_KEY not set, skipping.');
    return;
  }

  const tokens = await fetchList('/apns-tokens', 'tokens');
  if (!tokens) return;
  const matches = tokens.filter(matchesWeeklySlot);
  console.log(`APNs: ${tokens.length} total, ${matches.length} match this slot.`);
  if (!matches.length) return;

  const key = await importPKCS8(privateKeyPem, 'ES256');
  const jwt = await new SignJWT({})
    .setProtectedHeader({ alg: 'ES256', kid: keyId })
    .setIssuedAt()
    .setIssuer(teamId)
    .sign(key);

  const client = http2.connect(apnsHost);
  client.on('error', (e) => console.error('APNs connection error:', e.message));

  const sendOne = (token, payload, collapseId) => new Promise((resolve) => {
    const req = client.request({
      ':method': 'POST',
      ':path': `/3/device/${token}`,
      authorization: `bearer ${jwt}`,
      'apns-topic': bundleId,
      'apns-push-type': 'alert',
      'apns-priority': '10',
      'apns-expiration': String(Math.floor(Date.now() / 1000) + 24 * 60 * 60),
      'apns-collapse-id': collapseId,
      'content-type': 'application/json',
    });
    let status = 0;
    let body = '';
    req.on('response', (headers) => { status = headers[':status']; });
    req.on('data', (chunk) => { body += chunk; });
    req.on('end', () => resolve({ status, body }));
    req.on('error', (e) => resolve({ status: 0, body: e.message }));
    req.setTimeout(10000, () => { req.close(); resolve({ status: 0, body: 'timeout' }); });
    req.end(JSON.stringify(payload));
  });

  for (const entry of matches) {
    const msg = buildMessage(entry.version || 'cuv');
    const payload = {
      aps: { alert: { title: msg.title, body: msg.body }, sound: 'default', 'thread-id': 'parasha' },
      url: msg.url,
    };
    if (dryRun) { console.log(`  [dry] apns → ${entry.playerName}`); continue; }
    const { status, body } = await sendOne(entry.token, payload, msg.tag);
    if (status === 200) {
      console.log(`  ✓ apns → ${entry.playerName}`);
    } else {
      console.warn(`  ✗ apns → ${entry.playerName} → ${status} ${body}`);
      let reason = '';
      try { reason = JSON.parse(body)?.reason || ''; } catch { /* not json */ }
      if (status === 410 || reason === 'BadDeviceToken' || reason === 'Unregistered') {
        await fetch(`${roomBase}/delete-apns-token`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ token: entry.token }),
        }).catch(() => {});
        console.log(`    cleaned up dead token for ${entry.playerName}`);
      }
    }
  }

  client.close();
}

// ─── Run ──────────────────────────────────────────────────────────────────
await sendWebPush();
await sendAPNs();
console.log('Done.');
