// The little picture in front of each set in the 經文組 list: the set's own
// background, drawn small by /api/set-card-image (size=t192, CDN-cached).
// Sets without a background keep their icon (null here).
import { getSetBackgroundThumbUrl, getSetBackgroundUrl } from '../setBackgrounds.js';

const ASSET_ID_RX = /^a_[A-Za-z0-9]{6,20}$/;

export function setThumbUrl(set) {
  const bg = String(set?.background || '');
  // A theme with its own hand-cut square (經文書 covers) uses it as is.
  const ready = getSetBackgroundThumbUrl(bg);
  if (ready) return ready;
  const q = new URLSearchParams();
  if (bg.startsWith('custom:') && ASSET_ID_RX.test(bg.slice(7))) {
    q.set('bg', bg);
    // The picture lives under the set it was uploaded to (voiceSetId on copies).
    q.set('set', String(set.voiceSetId || set.id || ''));
  } else if (bg.startsWith('preset:') && getSetBackgroundUrl(bg)) {
    q.set('bg', bg);
  } else {
    return null;
  }
  q.set('size', 't192');
  return `/api/set-card-image?${q.toString()}`;
}
