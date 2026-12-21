// Student tablets stay open for a whole class (often all morning), so they
// would keep running an old build after a deploy. The running build's entry
// script is /assets/index-<hash>.js; if a fresh index.html names a different
// one, a newer build is live and the tablet can reload between rounds.

export function entryScriptFromHtml(html) {
  const m = String(html || '').match(/<script\b[^>]*\bsrc="([^"]*\/assets\/index-[^"]+\.js)"/);
  return m ? m[1] : '';
}

export function currentEntryScript(doc = globalThis.document) {
  try {
    const el = [...doc.querySelectorAll('script[src]')].find((s) => /\/assets\/index-[^/]+\.js$/.test(s.getAttribute('src') || ''));
    return el ? el.getAttribute('src') : '';
  } catch { return ''; }
}

// true only when both sides are known and differ (dev builds and network
// failures never trigger a reload).
export async function isNewBuildLive({ fetchImpl = globalThis.fetch, doc = globalThis.document } = {}) {
  const running = currentEntryScript(doc);
  if (!running) return false;
  try {
    const res = await fetchImpl(`/?build-check=${Date.now()}`, { cache: 'no-store' });
    if (!res.ok) return false;
    const live = entryScriptFromHtml(await res.text());
    return Boolean(live) && live !== running;
  } catch { return false; }
}
