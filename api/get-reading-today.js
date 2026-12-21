// 今天有多少人聽了經文 — a one-number read for the Today page's 一起讀經
// card: unique listeners (hashed emails) recorded today (Taipei day) by
// listen-credit. GET → { listensToday: n }. Failures return 0 rather than an
// error, so the card can still show the map players.
import { Redis } from '@upstash/redis';
import { listenGlobalKey } from './_lib/dailyPoints.js';
import { taipeiDay } from './_lib/points.js';

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Credentials', true);
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,OPTIONS');

  if (req.method === 'OPTIONS') { res.status(200).end(); return; }
  if (req.method !== 'GET') { res.status(405).json({ error: 'method_not_allowed' }); return; }

  const redisUrl = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
  const redisToken = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!redisUrl || !redisToken) return res.status(200).json({ listensToday: 0 });

  try {
    const redis = new Redis({ url: redisUrl, token: redisToken });
    const n = await redis.scard(listenGlobalKey(taipeiDay(new Date())));
    res.status(200).json({ listensToday: Number(n) || 0 });
  } catch {
    res.status(200).json({ listensToday: 0 });
  }
}
