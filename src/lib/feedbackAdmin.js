// 「回饋列表」管理頁（pages/FeedbackAdminPage.jsx）用的小工具。

// userAgent → 簡短的裝置名稱，例如「iPhone · Safari」「Mac · Chrome」。
export function shortDevice(ua = '') {
  const s = String(ua);
  const os = /iPhone/.test(s) ? 'iPhone'
    : /iPad/.test(s) ? 'iPad'
      : /Android/.test(s) ? 'Android'
        : /Macintosh|Mac OS X/.test(s) ? 'Mac'
          : /Windows/.test(s) ? 'Windows'
            : /Linux/.test(s) ? 'Linux' : '';
  const browser = /Line\//.test(s) ? 'LINE'
    : /FBAN|FBAV|Instagram/.test(s) ? 'Facebook'
      : /Edg\//.test(s) ? 'Edge'
        : /(CriOS|Chrome)\//.test(s) ? 'Chrome'
          : /(FxiOS|Firefox)\//.test(s) ? 'Firefox'
            : /Safari\//.test(s) ? 'Safari' : '';
  return [os, browser].filter(Boolean).join(' · ') || '—';
}

// ISO 時間 → 台北時間「2026-11-27 16:05」。
export function taipeiTime(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Taipei', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false,
  }).formatToParts(d).map((x) => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day} ${p.hour === '24' ? '00' : p.hour}:${p.minute}`;
}

// 新的在上面。
export function newestFirst(items = []) {
  return [...items].sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
}
