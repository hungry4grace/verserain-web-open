import process from 'node:process';
import { Buffer } from 'node:buffer';
import { Redis } from '@upstash/redis';
import {
  normalizeSubmission, senderKey, checkRate, saveFeedback, listFeedback, getShot, markFeedback, canReadFeedback,
} from './_lib/feedback.js';

// 使用者回報問題／許願（見 _lib/feedback.js）。
//   POST { action: 'submit', kind: 'bug'|'wish', text, contact?, shots?: [dataURL…], meta }
//        公開（含訪客）→ { success, id }；每台裝置一天 5 則、全站 300 則（429 rate_limited）
//   讀取／標記：x-feedback-token，或管理員（adminEmail ＋ X-Admin-Token）
//   GET  ?status=new|triaged&limit=        → { items }（不含截圖本體）
//   GET  ?id=<id>&shot=<0-2>               x-feedback-token → 圖片
//   POST { action: 'mark', ids, status, issue }   x-feedback-token → { updated }
export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'OPTIONS,GET,POST');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-Admin-Token');
  if (req.method === 'OPTIONS') { res.status(200).end(); return; }
  if (req.method !== 'GET' && req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const redisUrl = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
  const redisToken = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!redisUrl || !redisToken) return res.status(503).json({ error: 'storage unavailable' });

  try {
    const redis = new Redis({ url: redisUrl, token: redisToken });
    const body = req.method === 'POST' ? (typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {})) : {};

    if (req.method === 'POST' && body.action === 'submit') {
      const parsed = normalizeSubmission(body);
      if (parsed.error) return res.status(400).json({ error: parsed.error });
      const limited = await checkRate(redis, senderKey(body, req.headers?.['x-forwarded-for'] || req.socket?.remoteAddress));
      if (limited) return res.status(429).json({ error: limited });
      await saveFeedback(redis, parsed.item, parsed.shots);
      return res.status(200).json({ success: true, id: parsed.item.id });
    }

    // 以下只給每天的評估 session（FEEDBACK_TOKEN）或管理員（「回饋列表」頁）。
    const adminEmail = req.method === 'GET' ? req.query?.adminEmail : body.adminEmail;
    const denied = canReadFeedback(req, adminEmail);
    if (denied) return res.status(denied.status).json({ error: denied.error });
    res.setHeader('Cache-Control', 'no-store');

    if (req.method === 'GET') {
      const q = req.query || {};
      if (q.id) {
        const shot = await getShot(redis, q.id, q.shot);
        if (!shot) return res.status(404).json({ error: 'not found' });
        res.setHeader('Content-Type', shot.mime);
        return res.status(200).send(Buffer.from(shot.data, 'base64'));
      }
      const limit = Math.min(100, Math.max(1, Number(q.limit) || 50));
      const status = ['new', 'triaged'].includes(q.status) ? q.status : '';
      return res.status(200).json({ items: await listFeedback(redis, { status, limit }) });
    }

    if (body.action === 'mark') {
      const r = await markFeedback(redis, body.ids, { status: body.status || 'triaged', issue: body.issue ?? null });
      if (r.error) return res.status(400).json({ error: r.error });
      return res.status(200).json(r);
    }
    return res.status(400).json({ error: 'unknown action' });
  } catch (e) {
    console.error('[feedback]', e?.message || e);
    return res.status(500).json({ error: 'server error' });
  }
}
