// GET/POST /api/unsubscribe — the signed unsubscribe link in VerseRain's
// emails. See api/_lib/unsubscribe.js.
import process from 'node:process';
import { Redis } from '@upstash/redis';
import { handleUnsubscribe } from './_lib/unsubscribe.js';

export default async function handler(req, res) {
  const redisUrl = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
  const redisToken = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
  const redis = redisUrl && redisToken ? new Redis({ url: redisUrl, token: redisToken }) : null;
  const secret = String(process.env.UNSUBSCRIBE_SECRET || '').trim();

  let out;
  try {
    out = await handleUnsubscribe(req, { redis, secret });
  } catch (error) {
    console.error('[unsubscribe]', error && error.message);
    out = { status: 500, type: 'json', body: { error: 'failed' } };
  }

  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Robots-Tag', 'noindex');
  if (out.type === 'html') {
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.status(out.status).send(out.body);
  } else if (out.type === 'json') {
    res.status(out.status).json(out.body);
  } else {
    res.status(out.status).send(out.body);
  }
}
