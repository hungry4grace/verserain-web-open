// iOS wrapper-app detection — moved out of App.jsx (UI/UX 第 4 階段).

// Detect whether the page is running inside the VerseRain iOS WKWebView.
// We use three signals: a URL query marker the native app sets, the presence
// of a native bridge handler the Swift app injects, and a fallback UA sniff.
export function isInIosNativeApp() {
  if (typeof window === 'undefined') return false;
  try {
    if (new URL(window.location.href).searchParams.has('iosApp')) return true;
  } catch { /* ignore */ }
  if (window.webkit?.messageHandlers?.googleSignIn) return true;
  return false;
}

// Returns the iOS native app's version string ("3.6.1-build42") or null when
// we're not in the wrapper app. The app injects this via its homeURL's
// `?iosApp=` query, so query persistence matters — see WebView.swift.
export function getIosAppVersion() {
  if (typeof window === 'undefined') return null;
  try {
    return new URL(window.location.href).searchParams.get('iosApp') || null;
  } catch { return null; }
}

// Camera (getUserMedia) calls inside WKWebView crash the app immediately if
// the host bundle's Info.plist lacks NSCameraUsageDescription — there's no
// JS-side catch path because iOS kills the process before the prompt is
// shown. The description was added in app version 3.7.0, so for any older
// build we hide the QR scan affordance entirely and fall back to manual
// paste.
export function iosAppSupportsCamera() {
  const raw = getIosAppVersion();
  if (!raw) return true; // Not in the wrapper app — Safari handles its own permission prompt.
  const match = String(raw).match(/^(\d+)\.(\d+)\.(\d+)/);
  if (!match) return false;
  const [, mj, mn] = match.map(Number);
  return mj > 3 || (mj === 3 && mn >= 7);
}

// In-app browsers (LINE, Facebook, Instagram, WeChat …). Google refuses OAuth
// inside them ("disallowed_useragent"), so its sign-in window just stays
// blank. Returns the app's name, or null in a real browser.
export function inAppBrowserName(ua = typeof navigator !== 'undefined' ? navigator.userAgent : '') {
  const s = String(ua || '');
  if (/\bLine\/\d/i.test(s)) return 'line';
  if (/FBAN|FBAV|FB_IAB|FBIOS/.test(s)) return 'facebook';
  if (/Instagram/i.test(s)) return 'instagram';
  if (/Barcelona/.test(s)) return 'threads';
  if (/MicroMessenger/i.test(s)) return 'wechat';
  if (/KAKAOTALK/i.test(s)) return 'kakaotalk';
  if (/musical_ly|BytedanceWebview|TikTok/i.test(s)) return 'tiktok';
  return null;
}

// The link the page was opened with, before the app tidies the address bar
// (shared links are replaced with "/" once handled).
const LANDING_URL = typeof window !== 'undefined' ? window.location.href : '';

// True when this page was itself opened with openExternalBrowser=1 — i.e. we
// already asked LINE to hand it over and are somehow still inside LINE.
export function landedViaExternalBrowserFlag() {
  return /[?&]openExternalBrowser=1(&|$)/.test(LANDING_URL);
}

// LINE opens any URL carrying openExternalBrowser=1 in the phone's own
// browser (Safari / Chrome). Reopens the link the visitor arrived with.
export function openLandingInExternalBrowser() {
  try {
    const url = new URL(LANDING_URL || window.location.href);
    url.searchParams.set('openExternalBrowser', '1');
    window.location.href = url.toString();
  } catch { /* stay put */ }
}
