import { Redis } from '@upstash/redis';
import { readUiPrefs, saveUiPrefs } from './_lib/uiPrefs.js';
import { partyFetch } from './_lib/party.js';

// 介面語言跟著帳號（api/_lib/uiPrefs.js）。都用 POST（sessionKey 不放網址）。
//   POST { action:'get', email, sessionKey }          → { uiLang, at }
//   POST { action:'set', email, sessionKey, uiLang }  → { uiLang, at }
export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const redisUrl = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
  const redisToken = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!redisUrl || !redisToken) return res.status(200).json({ uiLang: '', at: 0, mocked: true });
  const redis = new Redis({ url: redisUrl, token: redisToken });
  const body = typeof req.body === 'string' ? (() => { try { return JSON.parse(req.body); } catch { return {}; } })() : (req.body || {});
  const deps = { sessionCheck: (b) => partyFetch('/session-check', b) };
  try {
    const out = body.action === 'set' ? await saveUiPrefs(redis, body, deps) : await readUiPrefs(redis, body, deps);
    return res.status(out.error === 'bad_request' ? 400 : 200).json(out);
  } catch (e) {
    console.error('ui-prefs failed', e);
    return res.status(500).json({ error: 'failed' });
  }
}
