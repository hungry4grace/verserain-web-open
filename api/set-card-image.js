// GET /api/set-card-image?bg=<token>[&set=<setId>][&size=t192]
// The link-preview picture for a shared verse set — see api/_lib/setCardImage.js.
// The URL names the exact picture, so the response is cached for a year by
// the CDN: each card is drawn once. Anything wrong (unknown token, picture
// missing) sends the crawler to the plain VerseRain card instead.
/* global process, Buffer */
import { cardSourceUrl, renderCard, renderThumb } from './_lib/setCardImage.js';

const PARTY_BASE = (process.env.PARTY_BASE || 'https://verserain-party.verserain.workers.dev/parties/main/global-auth-db').replace(/\/+$/, '');

export default async function handler(req, res) {
  const host = req.headers['x-forwarded-host'] || req.headers.host || 'www.verserain.com';
  const origin = `https://${host}`;
  // t192 = the list/search thumbnail; plain `thumb` was its first, 96px form
  // (old cached URLs — both now draw the sharper size).
  const thumb = ['t192', 'thumb'].includes((req.query || {}).size);
  const fallback = () => {
    res.setHeader('Cache-Control', 'public, max-age=300');
    // A list thumbnail that can't be drawn: the row shows its icon instead.
    if (thumb) return res.status(404).send('');
    res.writeHead(302, { Location: `${origin}/og-verserain.png` });
    res.end();
  };
  const source = cardSourceUrl(req.query || {}, { origin, partyBase: PARTY_BASE });
  if (!source) return fallback();
  try {
    const r = await fetch(source, { headers: { 'User-Agent': 'Mozilla/5.0 VerseRainCard' }, signal: AbortSignal.timeout(6000) });
    if (!r.ok) return fallback();
    // Loaded here, not at the top: if the image library ever fails to load on
    // the server, the crawler still gets the plain card instead of an error.
    const { default: sharp } = await import('sharp');
    const input = Buffer.from(await r.arrayBuffer());
    const out = thumb ? await renderThumb(sharp, input) : await renderCard(sharp, input);
    res.setHeader('Content-Type', thumb ? 'image/webp' : 'image/jpeg');
    res.setHeader('Cache-Control', 'public, max-age=86400, s-maxage=31536000, immutable');
    return res.status(200).send(out);
  } catch {
    return fallback();
  }
}
