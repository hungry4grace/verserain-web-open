// Where a player dot goes on the world map. The browser sends coordinates
// from an IP lookup (ipapi.co / geojs.io) when it has them; when every
// lookup failed (rate limits, in-app browsers, ad blockers) it sends none,
// and Vercel's own IP geolocation headers fill in the same city-level spot.
const header = (headers, name) => {
  const v = headers?.[name];
  return Array.isArray(v) ? v[0] : v;
};
const decode = (v) => {
  try { return decodeURIComponent(String(v || '')); } catch { return String(v || ''); }
};
const validCoord = (lat, lng) => Number.isFinite(lat) && Number.isFinite(lng)
  && Math.abs(lat) <= 90 && Math.abs(lng) <= 180;

export function resolveMapLocation(body = {}, headers = {}) {
  const lat = parseFloat(body.lat);
  const lng = parseFloat(body.lng);
  if (validCoord(lat, lng)) {
    return { lat, lng, country: body.country || '', city: body.city || '' };
  }
  const hLat = parseFloat(header(headers, 'x-vercel-ip-latitude'));
  const hLng = parseFloat(header(headers, 'x-vercel-ip-longitude'));
  if (!validCoord(hLat, hLng)) return null;
  return {
    lat: hLat,
    lng: hLng,
    country: body.country || decode(header(headers, 'x-vercel-ip-country')),
    city: body.city || decode(header(headers, 'x-vercel-ip-city')),
  };
}

// A spot the player chose on the map page (📍 現在地 / a typed city) is
// "pinned": it wins over every later IP guess from any device until they
// switch back to automatic. Pinned spots are rounded to 2 decimals (~1 km)
// so a GPS fix never puts a home address on the public map.
const round2 = (n) => Math.round(Number(n) * 100) / 100;
export function placeForRecord(existing, where, body = {}) {
  if (body.pin === true) {
    return { lat: round2(where.lat), lng: round2(where.lng), city: where.city || '', country: where.country || '', pinned: '1' };
  }
  const keep = existing && String(existing.pinned) === '1' && body.unpin !== true;
  if (keep && Number.isFinite(parseFloat(existing.lat)) && Number.isFinite(parseFloat(existing.lng))) {
    return { lat: parseFloat(existing.lat), lng: parseFloat(existing.lng), city: existing.city || '', country: existing.country || '', pinned: '1' };
  }
  return { lat: where.lat, lng: where.lng, city: where.city || '', country: where.country || '', pinned: '' };
}
