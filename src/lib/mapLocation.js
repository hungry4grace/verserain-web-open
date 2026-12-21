// Put the current player on the world map (/api/submit-location).
// The IP lookup is cached for the page session; if every service fails the
// request still goes out without coordinates and the server places the dot
// from Vercel's IP geolocation, so a new account always shows up.
const GEO_SERVICES = [
  async () => {
    const d = await (await fetch('https://ipapi.co/json/')).json();
    if (d?.latitude && d?.longitude) return { latitude: d.latitude, longitude: d.longitude, country: d.country_name || d.country || '', city: d.city || '' };
    throw new Error('ipapi: no data');
  },
  async () => {
    const d = await (await fetch('https://get.geojs.io/v1/ip/geo.json')).json();
    if (d?.latitude && d?.longitude) return { latitude: d.latitude, longitude: d.longitude, country: d.country || '', city: d.city || '' };
    throw new Error('geojs: no data');
  },
];

let geoPromise = null;

export function lookupGeo() {
  if (!geoPromise) {
    geoPromise = (async () => {
      for (const svc of GEO_SERVICES) {
        try { return await svc(); } catch { /* next service */ }
      }
      return null;
    })().then((geo) => {
      if (!geo) geoPromise = null; // try again next time
      return geo;
    });
  }
  return geoPromise;
}

const stored = (key) => {
  try { return localStorage.getItem(key) || ''; } catch { return ''; }
};

export async function submitMapLocation({ name, score = 0, verseRef = '', roomId = null, city = '', country = '' } = {}) {
  if (!name) return;
  const geo = await lookupGeo();
  const customLat = stored('verserain_custom_lat');
  const customLng = stored('verserain_custom_lng');
  const body = {
    name,
    score,
    verseRef,
    roomId: roomId || null,
    city: city || stored('verserain_custom_city') || geo?.city || '',
    country: country || stored('verserain_custom_country') || geo?.country || '',
  };
  if (customLat && customLng) { body.lat = parseFloat(customLat); body.lng = parseFloat(customLng); }
  else if (geo) { body.lat = parseFloat(geo.latitude); body.lng = parseFloat(geo.longitude); }
  await postLocation(body);
}

// The spot the player chose on the map page, as the server last reported it
// ({ city, country } or null = automatic). Every submit refreshes it, so a pin
// set on another device shows up here too.
const PIN_KEY = 'verserain_map_pin';
export const MAP_PIN_EVENT = 'verserain:map-pin';
export function readMapPin() {
  try { return JSON.parse(localStorage.getItem(PIN_KEY) || 'null'); } catch { return null; }
}
function rememberPin(res) {
  if (!res || typeof res.pinned !== 'boolean') return;
  try {
    if (res.pinned) localStorage.setItem(PIN_KEY, JSON.stringify({ city: res.city || '', country: res.country || '' }));
    else localStorage.removeItem(PIN_KEY);
  } catch { /* storage off */ }
  try { window.dispatchEvent(new Event(MAP_PIN_EVENT)); } catch { /* no window */ }
}

async function postLocation(body) {
  try {
    const r = await fetch('/api/submit-location', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const res = r.ok ? await r.json().catch(() => null) : null;
    rememberPin(res);
    return res;
  } catch { return null; }
}

// Pin the player's dot to a spot they chose (現在地 or a typed city). The
// server rounds it to ~1 km and keeps it over later IP guesses.
export function pinMapLocation({ name, lat, lng, city = '', country = '' }) {
  if (!name || !Number.isFinite(lat) || !Number.isFinite(lng)) return Promise.resolve(null);
  return postLocation({ name, lat, lng, city, country, pin: true });
}

// Back to automatic: the IP guess (or Vercel's) places the dot again.
export async function unpinMapLocation({ name }) {
  if (!name) return null;
  const geo = await lookupGeo();
  const body = { name, unpin: true, city: geo?.city || '', country: geo?.country || '' };
  if (geo) { body.lat = parseFloat(geo.latitude); body.lng = parseFloat(geo.longitude); }
  return postLocation(body);
}
