import { Redis } from '@upstash/redis';
import { readMatchGlobal, listMatchPairs, normalizePair } from './_lib/matchBoard.js';

// 全站字卡排行榜（「一起玩」頁，瑞爸 2026-12-03）：每一種語言配對一份榜。
// GET                 → { pairs: ['zh-en', 'zh-he', …] }   有人玩過的語言配對（切換鈕用）
// GET ?pair=zh-he     → { alltime, monthly, daily }         每列 { name, total, scopes }
// 成績由 api/match-scores.js 在上傳時一起記（api/_lib/matchBoard.js）。
export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' });

  const redisUrl = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
  const redisToken = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
  const q = req.query && req.query.pair;
  const pair = Array.isArray(q) ? q[0] : q;
  if (pair !== undefined && !normalizePair(pair)) return res.status(400).json({ error: 'bad_pair' });
  const empty = pair === undefined ? { pairs: [] } : { alltime: [], monthly: [], daily: [] };
  if (!redisUrl || !redisToken) return res.status(200).json(empty);
  try {
    const redis = new Redis({ url: redisUrl, token: redisToken });
    if (pair === undefined) return res.status(200).json({ pairs: await listMatchPairs(redis) });
    return res.status(200).json(await readMatchGlobal(redis, pair));
  } catch (e) {
    console.error('match-global read failed', e);
    return res.status(500).json({ error: 'read_failed' });
  }
}
