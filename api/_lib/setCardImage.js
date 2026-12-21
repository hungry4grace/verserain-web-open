// Link-preview picture for a shared verse set (/lc → og:image).
//
// LINE / Facebook show one picture next to a shared link. Instead of the same
// blue VerseRain card for every set, the preview shows the set's own
// background:
//   custom:<assetId>  the creator's uploaded picture (party /sets/asset-file)
//   preset:<id>       a built-in theme (public/set-backgrounds/*.svg, or a
//                     video theme's still poster)
//   (none)            today's daily-verse picture (public/dailyverse/day-DD.svg)
//                     — what the player itself shows behind such a set.
// Most backgrounds are tall phone pictures, so the card keeps the whole
// picture in the middle and fills the sides with a blurred copy of it.
import { getSetBackgroundUrl } from '../../src/setBackgrounds.js';

export const CARD_WIDTH = 1200;
export const CARD_HEIGHT = 630;

const SET_ID_RX = /^[A-Za-z0-9_@-]{1,80}$/;
const ASSET_ID_RX = /^a_[A-Za-z0-9]{6,20}$/;
const PRESET_ID_RX = /^[a-z0-9-]{1,40}$/;

// Day of the month in Taiwan time, 1–31 (the daily pictures rotate by it).
export function taipeiDayOfMonth(now = new Date()) {
  const d = Number(new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Taipei', day: 'numeric' }).format(now));
  return Math.min(31, Math.max(1, d || 1));
}

// The token naming which picture a set's card shows; it goes into the
// og:image URL, so a changed background (or a new day) is a new URL and
// never an old cached picture.
export function cardBackgroundToken(set, now = new Date()) {
  const bg = String(set?.background || '');
  if (bg.startsWith('custom:') && ASSET_ID_RX.test(bg.slice(7))) return bg;
  if (bg.startsWith('preset:') && getSetBackgroundUrl(bg)) return bg;
  return `day:${String(taipeiDayOfMonth(now)).padStart(2, '0')}`;
}

// Where the image endpoint fetches the picture from — built only from
// validated ids, so the endpoint is never an open proxy. null = not a valid
// request (the endpoint then falls back to the plain VerseRain card).
export function cardSourceUrl({ set = '', bg = '' } = {}, { origin, partyBase }) {
  const token = String(bg);
  if (token.startsWith('custom:')) {
    const assetId = token.slice(7);
    if (!SET_ID_RX.test(String(set)) || !ASSET_ID_RX.test(assetId)) return null;
    return `${partyBase}/sets/asset-file?setId=${encodeURIComponent(set)}&assetId=${encodeURIComponent(assetId)}`;
  }
  if (token.startsWith('preset:')) {
    if (!PRESET_ID_RX.test(token.slice(7))) return null;
    const path = getSetBackgroundUrl(token);
    return path ? `${origin}${path}` : null;
  }
  const m = token.match(/^day:(\d{2})$/);
  if (m && Number(m[1]) >= 1 && Number(m[1]) <= 31) return `${origin}/dailyverse/day-${m[1]}.svg`;
  return null;
}

// The og:image URL for a set (absolute). The picture's owner set is the one
// the creator uploaded it under (voiceSetId when the set is a copy).
export function cardImageUrl(set, { origin, now = new Date() }) {
  const token = cardBackgroundToken(set, now);
  const q = new URLSearchParams({ bg: token });
  if (token.startsWith('custom:')) q.set('set', String(set?.voiceSetId || set?.id || ''));
  return `${origin}/api/set-card-image?${q.toString()}`;
}

// picture bytes → 1200×630 JPEG: blurred cover behind, whole picture on top.
export async function renderCard(sharp, input) {
  // Default density: the vector pictures are drawn at their own 1600×900,
  // plenty for the card (a doubled density took seconds per picture).
  const src = sharp(input).rotate();
  const png = await src.png().toBuffer();
  const back = await sharp(png)
    .resize(CARD_WIDTH, CARD_HEIGHT, { fit: 'cover' })
    .blur(28)
    .modulate({ brightness: 0.72 })
    .toBuffer();
  const front = await sharp(png)
    .resize(CARD_WIDTH, CARD_HEIGHT, { fit: 'inside' })
    .toBuffer();
  return sharp(back)
    .composite([{ input: front, gravity: 'center' }])
    .jpeg({ quality: 80, mozjpeg: true })
    .toBuffer();
}

// The list thumbnail: a small square around the picture's most interesting
// part (sharp's attention crop), WebP — a few KB each.
// 192px: sharp on phone screens at up to 64px shown size (3× pixels).
export const THUMB_SIZE = 192;
export async function renderThumb(sharp, input) {
  return sharp(input)
    .rotate()
    .resize(THUMB_SIZE, THUMB_SIZE, { fit: 'cover', position: sharp.strategy.attention })
    .webp({ quality: 72 })
    .toBuffer();
}
