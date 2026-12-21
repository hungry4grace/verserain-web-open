// 取消訂閱 — the unsubscribe link in VerseRain's own emails (the comeback
// letter to old players). Each letter carries a link signed for its
// recipient:
//
//   /api/unsubscribe?u=<email, base64url>&t=<signature>&l=<letter language>
//
// GET shows a confirm page with one button (so mail scanners that open links
// can't unsubscribe anyone); POST unsubscribes. Gmail/Yahoo "one-click"
// unsubscribe (RFC 8058) POSTs to the same URL from the List-Unsubscribe
// header. The sender script downloads the list before every run with
// GET ?export=1 and Authorization: Bearer <UNSUBSCRIBE_SECRET>.
//
// UNSUBSCRIBE_SECRET signs the links. It is set in Vercel (and typed into the
// sender's terminal) — never committed.
//
// Tests: node --test api/_lib/unsubscribe.test.mjs

import { Buffer } from 'node:buffer';
import crypto from 'node:crypto';

export const UNSUB_KEY = 'email-unsubscribed'; // Redis hash: email → ISO time

export function normalizeEmail(email) {
  return String(email || '').trim().toLowerCase();
}

export function encodeEmail(email) {
  return Buffer.from(normalizeEmail(email), 'utf8').toString('base64url');
}

export function decodeEmail(u) {
  try {
    const email = normalizeEmail(Buffer.from(String(u || ''), 'base64url').toString('utf8'));
    return /^[^@\s]+@[^@\s]+$/.test(email) ? email : '';
  } catch {
    return '';
  }
}

export function signEmail(email, secret) {
  return crypto.createHmac('sha256', String(secret)).update(`unsub:${normalizeEmail(email)}`).digest('base64url').slice(0, 32);
}

function sameText(a, b) {
  const x = Buffer.from(String(a || ''));
  const y = Buffer.from(String(b || ''));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}

export function verifyEmailToken(email, token, secret) {
  if (!secret || !email || !token) return false;
  return sameText(signEmail(email, secret), token);
}

const TEXT = {
  en: {
    title: 'Unsubscribe',
    ask: 'Stop VerseRain emails to {email}?',
    button: 'Unsubscribe',
    done: 'Done. {email} will not get VerseRain emails any more.',
    bad: 'This unsubscribe link is not valid. Please reply to the email and write “unsubscribe”, and we will take you off the list.',
    off: 'Unsubscribing is not available right now. Please reply to the email and write “unsubscribe”.',
    error: 'Something went wrong. Please try again, or reply to the email and write “unsubscribe”.',
    home: 'Go to VerseRain',
  },
  'zh-Hant': {
    title: '取消訂閱',
    ask: '不再寄經文雨的信給 {email}？',
    button: '取消訂閱',
    done: '已取消。我們不會再寄經文雨的信給 {email}。',
    bad: '這個取消訂閱連結無效。請直接回信寫「取消訂閱」，我們會把你從名單中移除。',
    off: '現在無法取消訂閱。請直接回信寫「取消訂閱」。',
    error: '發生錯誤，請再試一次，或直接回信寫「取消訂閱」。',
    home: '前往經文雨',
  },
  'zh-Hans': {
    title: '退订',
    ask: '不再寄经文雨的信给 {email}？',
    button: '退订',
    done: '已退订。我们不会再寄经文雨的信给 {email}。',
    bad: '这个退订链接无效。请直接回信写「退订」，我们会把你从名单中移除。',
    off: '现在无法退订。请直接回信写「退订」。',
    error: '发生错误，请再试一次，或直接回信写「退订」。',
    home: '前往经文雨',
  },
  es: {
    title: 'Darse de baja',
    ask: '¿Dejar de enviar correos de VerseRain a {email}?',
    button: 'Darme de baja',
    done: 'Listo. {email} ya no recibirá correos de VerseRain.',
    bad: 'Este enlace no es válido. Responde al correo con la palabra «baja» y te quitaremos de la lista.',
    off: 'Ahora no es posible darse de baja aquí. Responde al correo con la palabra «baja».',
    error: 'Algo salió mal. Inténtalo de nuevo o responde al correo con la palabra «baja».',
    home: 'Ir a VerseRain',
  },
};

export function pickLang(l) {
  return Object.prototype.hasOwnProperty.call(TEXT, l) ? l : 'en';
}

function esc(s = '') {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

// state: 'ask' | 'done' | 'bad' | 'off' | 'error'
export function unsubscribePage({ lang, state, email = '', action = '' }) {
  const t = TEXT[pickLang(lang)];
  const line = esc(t[state] || t.error).replace('{email}', `<b>${esc(email)}</b>`);
  const form = state === 'ask'
    ? `<form method="post" action="${esc(action)}"><button type="submit">${esc(t.button)}</button></form>`
    : `<p><a href="https://www.verserain.com/">${esc(t.home)}</a></p>`;
  return `<!doctype html>
<html lang="${esc(pickLang(lang))}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>${esc(t.title)} · VerseRain</title>
<style>
body{margin:0;background:#f1f5f9;font-family:Arial,'Helvetica Neue','PingFang TC','Microsoft JhengHei',sans-serif;color:#1e293b}
main{max-width:480px;margin:48px auto;padding:28px;background:#fff;border-radius:12px;line-height:1.6}
h1{margin:0 0 12px;font-size:20px;color:#2563eb}
button{font:inherit;font-weight:bold;color:#fff;background:#2563eb;border:0;border-radius:8px;padding:10px 24px;cursor:pointer}
a{color:#2563eb}
</style>
</head>
<body><main><h1>VerseRain 🌧️</h1><p>${line}</p>${form}</main></body>
</html>`;
}

// The route's logic, apart from Vercel and Redis so it can be tested.
// req: { method, query, headers, url }. redis: { hset, hkeys } or null.
// Returns { status, type: 'html' | 'json' | 'text', body }.
export async function handleUnsubscribe(req, { redis, secret }) {
  const method = String(req.method || 'GET').toUpperCase();
  const q = req.query || {};
  const lang = pickLang(q.l);
  const page = (status, state, email) => ({ status, type: 'html', body: unsubscribePage({ lang, state, email, action: req.url || '' }) });

  if (q.export) {
    const auth = String((req.headers && (req.headers.authorization || req.headers.Authorization)) || '');
    const given = auth.toLowerCase().startsWith('bearer ') ? auth.slice(7).trim() : '';
    if (!secret || !sameText(given, secret)) return { status: 401, type: 'json', body: { error: 'unauthorized' } };
    if (!redis) return { status: 503, type: 'json', body: { error: 'storage not configured' } };
    const emails = ((await redis.hkeys(UNSUB_KEY)) || []).map(normalizeEmail).filter(Boolean).sort();
    return { status: 200, type: 'json', body: { count: emails.length, emails } };
  }

  if (method !== 'GET' && method !== 'POST') return { status: 405, type: 'text', body: 'Method not allowed' };
  if (!secret || !redis) return page(503, 'off');
  const email = decodeEmail(q.u);
  if (!email || !verifyEmailToken(email, q.t, secret)) return page(400, 'bad');
  if (method === 'GET') return page(200, 'ask', email);
  try {
    await redis.hset(UNSUB_KEY, { [email]: new Date().toISOString() });
  } catch {
    return page(500, 'error');
  }
  return page(200, 'done', email);
}
