// GET /cc?id=rc_…&ref=…  (rewritten to /api/contest-card)
// Link card for a reading-contest invitation (讀經比賽邀請). LINE / Facebook /
// WhatsApp previews read the OG tags below — the contest's name, organiser,
// verse set, dates and reward — and people are sent straight on to the app
// (/?contest=…), where the invitation page opens. ref = the inviter's
// referral code, carried through like every other share link.
import { Redis } from '@upstash/redis';
import { getContest, publicContest, contestCounters, hostListed } from './_lib/contests.js';
import { getPlace } from './_lib/places.js';
import { contestDateRange, CONTEST_PARAM_RE } from '../src/lib/contestInvite.js';

function esc(s = '') {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

const STRINGS = {
  zh: { htmlLang: 'zh-Hant', fallback: '經文雨讀經比賽', verses: '{n} 節', invite: '邀請你一起參加讀經比賽', open: '開啟經文雨報名 →' },
  cuvs: { htmlLang: 'zh-Hans', fallback: '经文雨读经比赛', verses: '{n} 节', invite: '邀请你一起参加读经比赛', open: '打开经文雨报名 →' },
  en: { htmlLang: 'en', fallback: 'VerseRain reading contest', verses: '{n} verses', invite: 'Join this Bible reading contest', open: 'Open VerseRain to sign up →' },
};

export default async function handler(req, res) {
  const host = req.headers['x-forwarded-host'] || req.headers.host || 'www.verserain.com';
  const origin = `https://${host}`;
  const q = req.query || {};
  const id = CONTEST_PARAM_RE.test(String(q.id || '')) ? String(q.id) : '';
  const lang = Object.prototype.hasOwnProperty.call(STRINGS, String(q.lang || '')) ? String(q.lang) : (q.lang ? 'en' : 'zh');
  const L = STRINGS[lang];

  let contest = null;
  const redisUrl = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
  const redisToken = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
  if (id && redisUrl && redisToken) {
    try {
      const redis = new Redis({ url: redisUrl, token: redisToken });
      const c = await getContest(redis, id);
      if (c && (c.status === 'approved' || c.status === 'closed') && hostListed(await getPlace(redis, c.orgPlaceId))) contest = publicContest(c, await contestCounters(redis, c.id));
    } catch { /* the preview degrades; the redirect still works */ }
  }

  const dest = new URL(`${origin}/`);
  if (id) dest.searchParams.set('contest', id);
  if (/^[A-HJ-NP-Za-km-z2-9]{10}$/.test(String(q.ref || ''))) dest.searchParams.set('ref', String(q.ref));
  if (q.lang) dest.searchParams.set('lang', lang);
  const destUrl = dest.toString();

  const ogTitle = contest
    ? `🏆 ${contest.name}${contest.orgPlaceName ? `｜${contest.orgPlaceName}` : ''}`
    : L.fallback;
  const parts = contest ? [
    `📖 ${contest.setTitle}（${L.verses.replace('{n}', String(contest.totalVerses))}）`,
    `🗓 ${contestDateRange(contest)}`,
    contest.rewardDescription ? `🎁 ${contest.rewardDescription}` : '',
  ].filter(Boolean) : [L.invite];
  const ogDesc = parts.join('｜').slice(0, 280);
  const ogImage = `${origin}/og-verserain.png`;
  const pageUrl = `${origin}${req.url || '/cc'}`;

  const html = `<!doctype html>
<html lang="${esc(L.htmlLang)}">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${esc(ogTitle)}</title>
<meta property="og:type" content="website" />
<meta property="og:site_name" content="VerseRain" />
<meta property="og:title" content="${esc(ogTitle)}" />
<meta property="og:description" content="${esc(ogDesc)}" />
<meta property="og:image" content="${esc(ogImage)}" />
<meta property="og:image:width" content="1200" />
<meta property="og:image:height" content="630" />
<meta property="og:url" content="${esc(pageUrl)}" />
<meta name="twitter:card" content="summary_large_image" />
<meta name="twitter:title" content="${esc(ogTitle)}" />
<meta name="twitter:description" content="${esc(ogDesc)}" />
<meta name="twitter:image" content="${esc(ogImage)}" />
<meta http-equiv="refresh" content="0; url=${esc(destUrl)}" />
<link rel="canonical" href="${esc(destUrl)}" />
<script>location.replace(${JSON.stringify(destUrl)});</script>
<style>
  body{margin:0;background:#0f172a;color:#e2e8f0;font-family:system-ui,-apple-system,"PingFang TC","Noto Sans TC",sans-serif;
       display:flex;min-height:100vh;align-items:center;justify-content:center;text-align:center;padding:24px}
  a{color:#93c5fd}
</style>
</head>
<body>
  <div>
    <h1 style="font-size:1.4rem;margin:0 0 .5rem">${esc(ogTitle)}</h1>
    <p style="color:#cbd5e1;max-width:32rem">${esc(ogDesc)}</p>
    <p style="margin-top:1.25rem"><a href="${esc(destUrl)}">${esc(L.open)}</a></p>
  </div>
</body>
</html>`;

  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=300');
  res.status(200).send(html);
}
