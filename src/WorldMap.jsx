import React, { useCallback, useEffect, useMemo, useState } from 'react';
import WorldMap2D from './WorldMap2D';
import WorldMap3D from './WorldMap3D';

// Map places (merchants / churches / organisations) live here, in the wrapper
// that survives the 2D ↔ 3D toggle, so both maps share one fetch.
const PLACES_REFRESH_MS = 5 * 60 * 1000;

// placesVersion: bumped by the app after an admin approves / hides a marker
// or a charity pool, so the map refetches at once — with a query string, so
// the request skips the CDN copy of /api/places instead of re-reading it.
export default function WorldMap(props) {
  const placesVersion = Number(props.placesVersion) || 0;
  const [places, setPlaces] = useState([]);
  // Two independent map filters: 商家 (shops) and 教會／機構 (churches + orgs).
  // Fall back to the old single verseRain_mapPlaces flag so existing users keep
  // their on/off preference.
  const [showShops, setShowShops] = useState(() => {
    try { return (localStorage.getItem('verseRain_mapShops') ?? localStorage.getItem('verseRain_mapPlaces') ?? '1') !== '0'; } catch { return true; }
  });
  const [showFaith, setShowFaith] = useState(() => {
    try { return (localStorage.getItem('verseRain_mapFaith') ?? localStorage.getItem('verseRain_mapPlaces') ?? '1') !== '0'; } catch { return true; }
  });
  useEffect(() => {
    let cancelled = false;
    const load = (fresh) => fetch(fresh ? `/api/places?fresh=${fresh}` : '/api/places').then(r => (r.ok ? r.json() : { places: [] }))
      .then(d => { if (!cancelled) setPlaces(Array.isArray(d.places) ? d.places : []); })
      .catch(() => {});
    load(placesVersion > 0 ? `${placesVersion}-${Date.now()}` : '');
    const id = setInterval(() => load(''), PLACES_REFRESH_MS);
    // Coming back to the tab after a while: pick up markers approved meanwhile.
    const onVisible = () => { if (typeof document !== 'undefined' && document.visibilityState === 'visible') load(''); };
    if (typeof document !== 'undefined') document.addEventListener('visibilitychange', onVisible);
    return () => { cancelled = true; clearInterval(id); if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', onVisible); };
  }, [placesVersion]);
  const onToggleShops = useCallback(() => {
    setShowShops(v => { const n = !v; try { localStorage.setItem('verseRain_mapShops', n ? '1' : '0'); } catch { /* ignore */ } return n; });
  }, []);
  const onToggleFaith = useCallback(() => {
    setShowFaith(v => { const n = !v; try { localStorage.setItem('verseRain_mapFaith', n ? '1' : '0'); } catch { /* ignore */ } return n; });
  }, []);
  // Which kinds are currently shown, and whether the places layer is active at all.
  const visibleKinds = useMemo(() => ({ merchant: showShops, church: showFaith, org: showFaith }), [showShops, showFaith]);
  const placesMode = showShops || showFaith;
  const shared = { ...props, places, placesMode, visibleKinds, showShops, showFaith, onToggleShops, onToggleFaith };
  return props.currentMode === '3d'
    ? <WorldMap3D {...shared} />
    : <WorldMap2D {...shared} />;
}
