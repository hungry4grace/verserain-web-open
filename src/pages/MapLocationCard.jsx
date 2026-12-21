// 「你在地圖上的位置」 on the map page. The dot is placed from the network (IP)
// by default, which can be far off (Okinawa → Tokyo), so the player can pin it:
// 📍 their current location (GPS, rounded to ~1 km by the server) or a typed
// city. The pin is kept on the server under their name, so it holds on every
// device until they switch back to automatic.
import { useEffect, useState } from 'react';
import { MapPin } from 'lucide-react';
import { Button, toast } from '../ui';
import { MAP_PIN_EVENT, pinMapLocation, readMapPin, unpinMapLocation } from '../lib/mapLocation.js';

const box = { margin: 'var(--space-3) var(--space-4)', padding: 'var(--space-3)', borderRadius: 10, border: '1px solid var(--color-border)', background: 'var(--color-surface-2)' };
const input = { flex: '1 1 180px', minWidth: 0, padding: '0.6rem 0.8rem', borderRadius: 10, border: '1px solid var(--color-border)', fontSize: 'var(--fs-body)', boxSizing: 'border-box' };
const row = { display: 'flex', flexWrap: 'wrap', gap: 'var(--space-2)', alignItems: 'center' };

export default function MapLocationCard({ t, playerName, uiLang }) {
  const [pin, setPin] = useState(readMapPin);
  const [busy, setBusy] = useState('');
  const [typing, setTyping] = useState(false);
  const [city, setCity] = useState('');

  useEffect(() => {
    const sync = () => setPin(readMapPin());
    window.addEventListener(MAP_PIN_EVENT, sync);
    return () => window.removeEventListener(MAP_PIN_EVENT, sync);
  }, []);

  if (!playerName) return null;

  const done = (res) => {
    if (!res) { toast.error(t('儲存失敗，請稍後再試', 'Could not save, try again later')); return false; }
    toast.success(t('已更新你在地圖上的位置（約 30 秒內顯示）', 'Your map location is updated (shows within ~30 s)'));
    return true;
  };

  const pinHere = () => {
    if (!navigator.geolocation) { toast.error(t('無法取得目前位置', 'Could not get your location')); return; }
    setBusy('gps');
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        done(await pinMapLocation({ name: playerName, lat: pos.coords.latitude, lng: pos.coords.longitude }));
        setBusy('');
      },
      () => { setBusy(''); toast.error(t('無法取得目前位置，請允許定位或改用輸入城市', 'Could not get your location — allow location access or type your city')); },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 600000 },
    );
  };

  const pinCity = async () => {
    const q = city.trim();
    if (!q) return;
    setBusy('city');
    try {
      const r = await fetch(`/api/geocode?q=${encodeURIComponent(q)}&lang=${encodeURIComponent(uiLang === 'en' ? 'en' : 'zh-TW')}`);
      const d = await r.json().catch(() => ({}));
      if (r.status === 429) { toast.error(t('查詢太頻繁，請稍後再試', 'Too many lookups, try again shortly')); return; }
      if (!r.ok || !Number.isFinite(d.lat)) { toast.error(t('找不到這個地點，請換個寫法（例如：沖縄県那覇市）', 'Place not found — try another spelling (e.g. Naha, Okinawa)')); return; }
      const parts = String(d.displayName || '').split(',').map((s) => s.trim()).filter(Boolean);
      if (done(await pinMapLocation({ name: playerName, lat: d.lat, lng: d.lng, city: q, country: parts.length > 1 ? parts[parts.length - 1] : '' }))) {
        setTyping(false); setCity('');
      }
    } catch { toast.error(t('定位失敗，請稍後再試', 'Geocoding failed, try again later')); }
    finally { setBusy(''); }
  };

  const backToAuto = async () => {
    setBusy('auto');
    if (await unpinMapLocation({ name: playerName })) toast.success(t('已改回依網路位置自動判斷', 'Back to automatic (from your network)'));
    else toast.error(t('儲存失敗，請稍後再試', 'Could not save, try again later'));
    setBusy('');
  };

  const where = pin
    ? (pin.city ? t('你在地圖上的位置：{city}', 'Your spot on the map: {city}').replace('{city}', pin.city) : t('你在地圖上的位置：你設定的目前位置（約 1 公里內）', 'Your spot on the map: the location you set (within ~1 km)'))
    : t('你在地圖上的位置：依網路位置自動判斷，可能不準', 'Your spot on the map: guessed from your network, may be off');

  return (
    <div style={box} data-testid="map-location-card">
      <div style={{ ...row, color: 'var(--color-text)', fontSize: 'var(--fs-small)', marginBottom: 'var(--space-2)' }}>
        <MapPin size={16} aria-hidden="true" /> <span data-testid="map-location-status">{where}</span>
      </div>
      <div style={row}>
        <Button size="sm" onClick={pinHere} loading={busy === 'gps'} disabled={!!busy} data-testid="map-location-gps">📍 {t('使用我目前的位置', 'Use my current location')}</Button>
        <Button size="sm" variant="secondary" onClick={() => setTyping((v) => !v)} disabled={!!busy}>{t('輸入城市', 'Type a city')}</Button>
        {pin && <Button size="sm" variant="text" onClick={backToAuto} loading={busy === 'auto'} disabled={!!busy} data-testid="map-location-auto">{t('改回自動', 'Back to automatic')}</Button>}
      </div>
      {typing && (
        <div style={{ ...row, marginTop: 'var(--space-2)' }}>
          <input style={input} value={city} onChange={(e) => setCity(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') pinCity(); }}
            placeholder={t('城市，例如：沖縄県那覇市', 'City, e.g. Naha, Okinawa')} data-testid="map-location-city" />
          <Button size="sm" onClick={pinCity} loading={busy === 'city'} disabled={!!busy || !city.trim()} data-testid="map-location-city-set">{t('設定', 'Set')}</Button>
        </div>
      )}
    </div>
  );
}
