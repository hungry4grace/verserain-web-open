// GET /vc?set=<id>&mode=square|rain&level=3&version=cuv[&score=2674]&lang=…&ref=…  (rewritten to /api/verse-challenge-link)
// A shared Verse Rain / Square challenge. Crawlers read the preview tags — the verse, the game, the
// difficulty and the sender's name and score — and people go straight on to /?vchal=…, where the same
// verse opens in the same mode and difficulty (src/lib/verseChallenge.js).
import { Redis } from '@upstash/redis';
import { cardImageUrl } from './_lib/setCardImage.js';
import { wordCardHtml } from './_lib/wordCardLink.js';
import { readVerseChallengeQuery, verseChallengePath, verseChallengePreview } from './_lib/verseChallengeLink.js';
import { fetchSharedCardSet } from '../src/lib/wordCardShare.js';

const PARTY_BASE = (process.env.PARTY_BASE || 'https://verserain-party.verserain.workers.dev/parties/main/global-auth-db').replace(/\/+$/, '');

// 分享的人的玩家名字：用連結的 ref（個人代碼）查 player_mapping。查不到、太慢或出錯就沒有名字。
async function senderName(ref) {
  const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!ref || !url || !token) return '';
  try {
    const name = await Promise.race([
      new Redis({ url, token }).hget('player_mapping', ref),
      new Promise((resolve) => { setTimeout(() => resolve(null), 1500); }),
    ]);
    return name ? String(name) : '';
  } catch {
    return '';
  }
}

export default async function handler(req, res) {
  const host = req.headers['x-forwarded-host'] || req.headers.host || 'www.verserain.com';
  const origin = `https://${host}`;
  const link = readVerseChallengeQuery(req.query);
  // The preview degrades when the verse can't be loaded; the link still works.
  const [set, sender] = await Promise.all([
    link.set ? fetchSharedCardSet(link.set, { host: PARTY_BASE, timeoutMs: 3500 }) : null,
    senderName(link.ref),
  ]);
  const html = wordCardHtml({
    preview: verseChallengePreview(link, String(set?.title || '').slice(0, 60), sender),
    destUrl: `${origin}${verseChallengePath(link)}`,
    pageUrl: `${origin}${req.url || '/vc'}`,
    image: set ? cardImageUrl(set, { origin }) : `${origin}/og-verserain.png`,
  });
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', set ? 'public, max-age=300' : 'no-store');
  res.status(200).send(html);
}
