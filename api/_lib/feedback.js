// 使用者回報問題／許願（瑞爸 2026-11-27）。App 裡的「回報問題／許願」視窗送到
// /api/feedback；每天一個 cloud session 照 .claude/skills/feedback-triage 讀新的
// 回饋、評估、開 GitHub Issue 給瑞爸決定。
//
// Redis：
//   feedback:<id>          { id, createdAt, kind, text, contact, playerName, personalCode,
//                            uiLang, version, appVersion, page, userAgent, viewport,
//                            shots, status: 'new'|'triaged', issue }
//   feedback:<id>:shot:<i> 截圖 dataURL（data:image/jpeg;base64,…）
//   feedback:ids           sorted set（score = 送出時間）
//   feedback:rl:<day>:<who> / feedback:rl:<day>:all   每日次數

import process from 'node:process';
import { taipeiDay } from './places.js';
import { requireAdmin } from './admins.js';

export const MAX_TEXT = 2000;
export const MIN_TEXT = 5;
export const MAX_SHOTS = 3;
export const MAX_SHOT_CHARS = 560000; // ≈ 400KB 的圖片轉成 base64
export const PER_SENDER_PER_DAY = 5;
export const ALL_PER_DAY = 300;
const KINDS = ['bug', 'wish'];
const SHOT_RE = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;
const EMAIL_RE = /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,}$/;

// 去掉控制字元（保留換行、tab）。
const stripControl = (str) => Array.from(str).filter((ch) => { const c = ch.charCodeAt(0); return c >= 32 || c === 9 || c === 10 || c === 13; }).join('');
const clip = (v, n) => stripControl(String(v == null ? '' : v)).trim().slice(0, n);

// 送出的內容 → { error } 或 { item, shots }。
export function normalizeSubmission(body = {}, now = Date.now(), makeId = randomId) {
  const kind = KINDS.includes(body.kind) ? body.kind : null;
  if (!kind) return { error: 'kind_invalid' };
  const text = clip(body.text, MAX_TEXT + 1);
  if (text.length < MIN_TEXT) return { error: 'text_too_short' };
  if (text.length > MAX_TEXT) return { error: 'text_too_long' };
  const shotsIn = Array.isArray(body.shots) ? body.shots : [];
  if (shotsIn.length > MAX_SHOTS) return { error: 'too_many_shots' };
  for (const s of shotsIn) {
    if (typeof s !== 'string' || s.length > MAX_SHOT_CHARS) return { error: 'shot_too_large' };
    if (!SHOT_RE.test(s)) return { error: 'shot_invalid' };
  }
  const contactRaw = clip(body.contact, 254);
  const contact = EMAIL_RE.test(contactRaw) ? contactRaw.toLowerCase() : '';
  const m = body.meta || {};
  const item = {
    id: makeId(now),
    createdAt: new Date(now).toISOString(),
    kind,
    text,
    contact,
    playerName: clip(m.playerName, 60),
    personalCode: /^[A-HJ-NP-Za-km-z2-9]{10}$/.test(String(m.personalCode || '')) ? m.personalCode : '',
    uiLang: clip(m.uiLang, 12),
    version: clip(m.version, 24),
    appVersion: clip(m.appVersion, 24),
    page: clip(m.page, 120),
    userAgent: clip(m.userAgent, 300),
    viewport: clip(m.viewport, 24),
    shots: shotsIn.length,
    status: 'new',
    issue: null,
  };
  return { item, shots: shotsIn };
}

export function randomId(now = Date.now()) {
  const rnd = Math.random().toString(36).slice(2, 8);
  return `fb_${now.toString(36)}${rnd}`;
}
const ID_RE = /^fb_[a-z0-9]{6,20}$/;
export const isFeedbackId = (id) => ID_RE.test(String(id || ''));

// 誰送的（每日次數用）：裝置 id 優先，其次 IP。
export function senderKey(body = {}, ip = '') {
  const dev = String(body?.meta?.deviceId || '').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 64);
  if (dev.length >= 8) return `d:${dev}`;
  const addr = String(ip || '').split(',')[0].trim().slice(0, 64);
  return addr ? `ip:${addr}` : 'anon';
}

// 次數超過就回 'rate_limited'（不計入），否則記一次、回 null。
export async function checkRate(redis, who, now = Date.now()) {
  const day = taipeiDay(now);
  const mine = `feedback:rl:${day}:${who}`;
  const all = `feedback:rl:${day}:all`;
  const [a, b] = await Promise.all([redis.incr(mine), redis.incr(all)]);
  await Promise.all([redis.expire(mine, 2 * 86400), redis.expire(all, 2 * 86400)]);
  if (Number(a) > PER_SENDER_PER_DAY || Number(b) > ALL_PER_DAY) return 'rate_limited';
  return null;
}

export async function saveFeedback(redis, item, shots = []) {
  await redis.set(`feedback:${item.id}`, item);
  await Promise.all(shots.map((s, i) => redis.set(`feedback:${item.id}:shot:${i}`, s)));
  await redis.zadd('feedback:ids', { score: Date.parse(item.createdAt), member: item.id });
}

// 依時間由舊到新；status 給了就只留那個狀態的。
export async function listFeedback(redis, { status = '', limit = 50 } = {}) {
  const ids = (await redis.zrange('feedback:ids', 0, -1)) || [];
  const items = [];
  for (const id of ids) {
    const it = await redis.get(`feedback:${id}`);
    if (!it || (status && it.status !== status)) continue;
    items.push(it);
    if (items.length >= limit) break;
  }
  return items;
}

export async function getShot(redis, id, i) {
  if (!isFeedbackId(id) || !/^[0-2]$/.test(String(i))) return null;
  const s = await redis.get(`feedback:${id}:shot:${i}`);
  const m = typeof s === 'string' ? /^data:(image\/(?:jpeg|png|webp));base64,(.+)$/.exec(s) : null;
  return m ? { mime: m[1], data: m[2] } : null;
}

export async function markFeedback(redis, ids = [], { status = 'triaged', issue = null } = {}) {
  if (!['new', 'triaged'].includes(status)) return { error: 'status_invalid' };
  const issueNo = issue == null ? null : Number(issue);
  if (issueNo != null && !(Number.isInteger(issueNo) && issueNo > 0)) return { error: 'issue_invalid' };
  let updated = 0;
  for (const id of (Array.isArray(ids) ? ids : []).slice(0, 100)) {
    if (!isFeedbackId(id)) continue;
    const it = await redis.get(`feedback:${id}`);
    if (!it) continue;
    await redis.set(`feedback:${id}`, { ...it, status, issue: issueNo ?? it.issue ?? null });
    updated += 1;
  }
  return { updated };
}

// 讀取／標記只認 x-feedback-token（權限比 ADMIN_TOKEN 小，只能碰回饋）。
// 沒設定 FEEDBACK_TOKEN → 一律拒絕（503），絕不開放。
export function feedbackAuth(req, env = process.env) {
  const configured = String(env.FEEDBACK_TOKEN || '').trim();
  if (!configured) return { status: 503, error: 'feedback reading is not configured' };
  const h = (req && req.headers) || {};
  const got = String(h['x-feedback-token'] || '').trim();
  if (!got || got.length !== configured.length || got !== configured) return { status: 401, error: 'feedback token required' };
  return null;
}

// 讀取／標記：每天評估的 session 用 x-feedback-token；App 的「回饋列表」管理頁用
// 管理員 email ＋ X-Admin-Token（跟獎勵管理同一套 requireAdmin）。任一通過就放行。
export function canReadFeedback(req, adminEmail, env = process.env) {
  const viaToken = feedbackAuth(req, env);
  if (!viaToken) return null;
  // 回饋含聯絡 email：ADMIN_TOKEN 沒設定時不接受「只有 email」的管理員。
  if (adminEmail && String(env.ADMIN_TOKEN || '').trim()) {
    const viaAdmin = requireAdmin(req, adminEmail, env);
    if (!viaAdmin) return null;
    return viaAdmin;
  }
  return viaToken;
}
