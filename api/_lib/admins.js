// Admin whitelist for the Vercel API routes, configured via environment variable.
// Set ADMIN_EMAILS as a comma-separated list (e.g. "admin@example.com,owner@example.com").
// Keep in sync with ADMIN_EMAILS on the PartyServer / Cloudflare Worker.
export function parseAdminEmails(env = process.env) {
  return String(env?.ADMIN_EMAILS || '')
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
}

export const ADMIN_EMAILS = parseAdminEmails(process.env);

export function isAdminEmail(email, env = process.env) {
  const list = env && env !== process.env && 'ADMIN_EMAILS' in env
    ? parseAdminEmails(env)
    : ADMIN_EMAILS;
  return list.includes(String(email || '').trim().toLowerCase());
}

// The admin token as sent by the client: `x-admin-token` or `Authorization:
// Bearer …` (same two spellings PartyKit's isCustomSetWriteAuthorized takes).
export function adminTokenFrom(req) {
  const h = (req && req.headers) || {};
  const auth = String(h['authorization'] || h['Authorization'] || '');
  const bearer = auth.toLowerCase().startsWith('bearer ') ? auth.slice(7).trim() : '';
  return String(h['x-admin-token'] || bearer || '').trim();
}

// Gate for admin routes that can move money-backed rewards. The email whitelist
// alone is self-asserted (any caller can type an admin's address), so once
// ADMIN_TOKEN is configured the request must also carry it. Returns null when
// authorized, otherwise { status, error } for the route to send back.
// ADMIN_TOKEN unset → email-only, with a warning, so a first deploy never locks
// the admins out; production must set it.
export function requireAdmin(req, email, env = process.env) {
  if (!isAdminEmail(email, env)) return { status: 403, error: 'Forbidden' };
  const configured = String(env.ADMIN_TOKEN || '').trim();
  if (!configured) {
    console.warn('[admins] ADMIN_TOKEN is not set — admin routes are email-only');
    return null;
  }
  if (adminTokenFrom(req) !== configured) return { status: 401, error: 'admin token required' };
  return null;
}
