// 每日經文 lookup from dailyverses.net's monthly archive (used by
// /api/daily-verse). Pure helpers + a lookup that takes fetch as a parameter,
// so it runs under `node --test`.
const VERSION_PATHS = {
  kjv: 'kjv',
  web: 'web',
  esv: 'esv',
  niv: '',
  cuv: 'tc',
  cuvs: 'tc',
  zh: 'tc',
  de: 'de',
  es: 'es'
};

function formatDate(date) {
  return date.toISOString().slice(0, 10);
}

function decodeHtml(value = '') {
  const decoded = String(value)
    // English Bibles print LORD in small caps: L<span …small-caps>ord</span>.
    .replace(/<span[^>]*small-caps[^>]*>([^<]*)<\/span>/gi, (_, rest) => rest.toUpperCase())
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&rsquo;/g, '’')
    .replace(/&lsquo;/g, '‘')
    .replace(/&rdquo;/g, '”')
    .replace(/&ldquo;/g, '“')
    .replace(/&mdash;/g, '—')
    .replace(/&ndash;/g, '–')
    .replace(/L ord/g, 'Lord')
    .replace(/\s+/g, ' ')
    .trim();
  return decoded
    .replace(/([\u3400-\u9fff])\s+(?=[\u3400-\u9fff])/g, '$1')
    .replace(/\s+([，。？！；：、])/g, '$1')
    .replace(/([（「『《])\s+/g, '$1')
    .trim();
}

export function buildDailyVersesUrl(date, version) {
  const mapped = VERSION_PATHS[String(version || '').toLowerCase()];
  const year = date.getUTCFullYear();
  const month = date.getUTCMonth() + 1;
  if (version === 'cuvs') {
    return `https://dailyverses.net/tc/${year}/${month}/cuvs`;
  }
  if (mapped === 'tc' || mapped === 'de' || mapped === 'es') {
    return `https://dailyverses.net/${mapped}/${year}/${month}`;
  }
  if (mapped) {
    return `https://dailyverses.net/${year}/${month}/${mapped}`;
  }
  return `https://dailyverses.net/${year}/${month}`;
}

export function parseArchive(html, year, month) {
  const entries = [];
  const sectionRegex = /<h2>\s*<a[^>]*href="([^"]+)"[^>]*>([^<]+)<\/a>\s*<\/h2>([\s\S]*?)(?=<h2>|<h1>|<h3>|<footer>|$)/gi;
  const monthIndex = new Date(Date.UTC(year, month - 1, 1)).getUTCMonth();

  let match;
  while ((match = sectionRegex.exec(html))) {
    const href = match[1];
    const heading = decodeHtml(match[2]);
    const section = match[3];
    const hrefDate = href.match(/\/(\d{4})\/(\d{1,2})\/(\d{1,2})(?:\/|$)/);
    const parsedDate = hrefDate
      ? new Date(Date.UTC(Number(hrefDate[1]), Number(hrefDate[2]) - 1, Number(hrefDate[3])))
      : new Date(`${heading} UTC`);
    if (Number.isNaN(parsedDate.getTime()) || parsedDate.getUTCMonth() !== monthIndex) continue;

    // The verse span can hold nested spans (small-caps LORD), so read up to
    // the reference block, not the first </span>.
    const textMatch = section.match(/<span[^>]*class="v[12]"[^>]*>([\s\S]*?)<\/span>\s*<div[^>]*class="vr"/i)
      || section.match(/<span[^>]*class="v[12]"[^>]*>([\s\S]*?)<\/span>/i);
    const refMatch = section.match(/<a[^>]*class="vc"[^>]*>([\s\S]*?)<\/a>/i)
      || section.match(/<a[^>]*href="\/[^"]*"[^>]*>([1-3]?\s?[A-Za-z][^<]*\s\d[^<]*)<\/a>/i);
    if (!refMatch) continue;

    const reference = decodeHtml(refMatch[1]);
    const beforeReference = textMatch
      ? textMatch[1]
      : section
        .slice(0, section.indexOf(refMatch[0]))
        .replace(/<a[^>]*>\s*<img[\s\S]*?<\/a>/gi, ' ')
        .replace(/<img[\s\S]*?>/gi, ' ');
    const text = decodeHtml(beforeReference);
    if (!text) continue;

    entries.push({
      date: formatDate(parsedDate),
      reference,
      text,
      sourceUrl: `https://dailyverses.net${refMatch[0].match(/href="([^"]+)"/)?.[1] || href}`
    });
  }

  return entries;
}


// The entry for `target` (YYYY-MM-DD), else the latest one before it.
export function pickEntry(entries, target) {
  const sorted = [...(entries || [])].sort((a, b) => a.date.localeCompare(b.date));
  const exact = sorted.find(entry => entry.date === target);
  if (exact) return { entry: exact, exact: true };
  const before = [...sorted].reverse().find(entry => entry.date <= target);
  return before ? { entry: before, exact: false } : null;
}

async function fetchMonth(date, version, fetchImpl) {
  const url = buildDailyVersesUrl(date, version);
  const response = await fetchImpl(url, { headers: { 'User-Agent': 'VerseRain/1.0 daily verse feature' } });
  if (!response.ok) return { url, entries: [], status: response.status };
  const html = await response.text();
  return { url, entries: parseArchive(html, date.getUTCFullYear(), date.getUTCMonth() + 1), status: response.status };
}

// dailyverses.net posts each day's verse around midday Taiwan time, so in the
// morning the day isn't there yet and we show the day before. On the 1st of a
// month "the day before" is in last month's archive: look there too, instead
// of finding nothing (which left every reader on a different local verse).
export async function lookupDailyVerse(requestedDate, version, fetchImpl = globalThis.fetch) {
  const target = formatDate(requestedDate);
  const current = await fetchMonth(requestedDate, version, fetchImpl);
  let picked = pickEntry(current.entries, target);
  let archiveUrl = current.url;
  if (!picked) {
    const prevMonth = new Date(Date.UTC(requestedDate.getUTCFullYear(), requestedDate.getUTCMonth(), 0));
    const previous = await fetchMonth(prevMonth, version, fetchImpl);
    picked = pickEntry(previous.entries, target);
    if (picked) archiveUrl = previous.url;
  }
  if (!picked) return { status: current.status === 200 ? 404 : current.status, target, archiveUrl };
  return { status: 200, target, archiveUrl, entry: picked.entry, exact: picked.exact };
}
