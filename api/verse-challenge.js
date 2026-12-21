import { Redis } from '@upstash/redis';
import { readVerseChallenger, reportVerseBeat } from './_lib/verseChallenge.js';
import { partyFetch } from './_lib/party.js';
import { sendReferralPush } from './_lib/webpush.js';
import { sendReferralApns } from './_lib/apns.js';

// 經文雨／九宮格的挑戰（api/_lib/verseChallenge.js）。
//   GET  ?code=<挑戰者代碼>&verseRef=<經文>&mode=square|rain → { name, best }：開局前顯示「挑戰 X 的 N 分」
//   POST { email, sessionKey, toCode, fromCode, verseRef, mode, set, level, version, lang }
//        → { beaten, notified, name, best, score }：成績送出後，同模式超越了就通知挑戰者
export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.status(200).end();

  const redisUrl = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
  const redisToken = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!redisUrl || !redisToken) return res.status(200).json({ name: null, best: 0, mocked: true });
  const redis = new Redis({ url: redisUrl, token: redisToken });

  try {
    if (req.method === 'GET') {
      const q = req.query || {};
      return res.status(200).json(await readVerseChallenger(redis, { code: String(q.code || ''), verseRef: String(q.verseRef || ''), mode: String(q.mode || '') }));
    }
    if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
    const body = typeof req.body === 'string' ? (() => { try { return JSON.parse(req.body); } catch { return {}; } })() : (req.body || {});
    const out = await reportVerseBeat(redis, body, {
      sessionCheck: (b) => partyFetch('/session-check', b),
      push: (code, msg) => Promise.all([
        sendReferralPush(code, msg).catch(() => {}),
        sendReferralApns(code, { title: msg.title, body: msg.body, url: msg.url, collapseId: msg.tag }).catch(() => {}),
      ]),
    });
    if (out.error) return res.status(out.error === 'bad_request' ? 400 : 200).json(out);
    return res.status(200).json(out);
  } catch (e) {
    console.error('verse-challenge failed', e);
    return res.status(500).json({ error: 'failed' });
  }
}
