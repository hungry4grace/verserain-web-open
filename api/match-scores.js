import { Redis } from '@upstash/redis';
import { normalizeScope, normalizeMatchSubmit, submitMatchScore, readMatchBoard, cardsRef } from './_lib/matchBoard.js';
import { creditAccount } from './_lib/creditGame.js';

// 字卡遊戲排行榜：GET ?scope=… 讀榜，POST { name, score, scope, pair[, email, sessionKey] }
// 上傳成績。每段經文的字卡排行榜和經文排行榜分開，但破紀錄多出來的分數會加進全站
// 累積總分排行榜（leaderboard_sum，依名字）；有登入（email + sessionKey）時也記到帳號的
// 累積點數／今日得分（source 'cards'，見 api/_lib/matchBoard.js、creditGame.js）。
export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.status(200).end();

  const redisUrl = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
  const redisToken = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
  const empty = { alltime: [], monthly: [], daily: [] };

  if (req.method === 'GET') {
    const scope = normalizeScope(req.query && req.query.scope);
    if (!scope) return res.status(400).json({ error: 'bad_scope' });
    if (!redisUrl || !redisToken) return res.status(200).json(empty);
    try {
      const redis = new Redis({ url: redisUrl, token: redisToken });
      return res.status(200).json(await readMatchBoard(redis, scope));
    } catch (e) {
      console.error('match-scores read failed', e);
      return res.status(500).json({ error: 'read_failed' });
    }
  }

  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  const body = typeof req.body === 'string' ? (() => { try { return JSON.parse(req.body); } catch { return {}; } })() : (req.body || {});
  const input = normalizeMatchSubmit(body);
  if (input.error) return res.status(400).json({ error: input.error });
  if (!redisUrl || !redisToken) return res.status(200).json({ success: true, mocked: true });
  try {
    const redis = new Redis({ url: redisUrl, token: redisToken });
    const { prevBest, ...updated } = await submitMatchScore(redis, input);
    let points = null;
    try {
      points = await creditAccount(redis, {
        email: body.email, sessionKey: body.sessionKey, playerName: input.name,
        verseRef: cardsRef(input.scope), score: input.score, fallbackBest: prevBest, source: 'cards',
      });
    } catch (e) { points = { error: e && e.message ? e.message : 'points_failed' }; }
    return res.status(200).json({ success: true, updated, points });
  } catch (e) {
    console.error('match-scores submit failed', e);
    return res.status(500).json({ error: 'submit_failed' });
  }
}
