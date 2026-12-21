// 介面語言跟著帳號（瑞爸 2026-12-21）：iPhone App（WebView）和瀏覽器各存各的 localStorage，
// 同一個帳號在 App 是英文、在網頁是中文。登入後把介面語言也存在帳號上（api/ui-prefs.js）：
//   - 在設定裡改語言 → 存到這台裝置，也寫到帳號上；
//   - 登入、打開 App、從背景回來 → 讀帳號上的；帳號上的比這台裝置最後一次選的還新，就換過去。
// 這個功能上線前選的語言沒有時間記錄（verseRain_uiLang_at），不會被當成「剛選的」推上去——
// 不然先打開的那台舊設定（例如 App 的英文）會蓋掉其他裝置。要等有人在設定裡選一次，帳號上才有語言。
// 分享連結帶的 ?lang 只管這一次打開（routes.js initialUiLang），這時不套用帳號上的語言。
//
// Tests: node --test src/lib/useUiLangSync.test.mjs
import { useEffect, useRef, useState } from 'react';
import { SUPPORTED_UI_LANGS } from './routes.js';

export const UI_LANG_KEY = 'verseRain_uiLang';
export const UI_LANG_AT_KEY = 'verseRain_uiLang_at';
const RECHECK_MS = 60 * 1000;

// 'apply'＝換成帳號上的；'push'＝把這台裝置剛選的寫上去；null＝不用動。
export function uiLangAction({ local, localAt = 0, remote = '', remoteAt = 0 }) {
  const okRemote = SUPPORTED_UI_LANGS.includes(remote);
  if (okRemote && remoteAt > localAt && remote !== local) return 'apply';
  if (localAt > 0 && localAt > remoteAt && SUPPORTED_UI_LANGS.includes(local) && local !== remote) return 'push';
  return null;
}

const readAt = () => { try { return Number(localStorage.getItem(UI_LANG_AT_KEY)) || 0; } catch { return 0; } };
const store = (lang, at) => {
  try { localStorage.setItem(UI_LANG_KEY, lang); localStorage.setItem(UI_LANG_AT_KEY, String(at)); } catch { /* storage off */ }
};
const call = (body) => fetch('/api/ui-prefs', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
  .then((r) => (r.ok ? r.json() : null)).catch(() => null);

export default function useUiLangSync({ userEmail, sessionKey, uiLang, setUiLang }) {
  const [openedWithLinkLang] = useState(() => {
    try { return !!new URLSearchParams(window.location.search).get('lang'); } catch { return false; }
  });
  const choseHere = useRef(false); // 這次打開後自己在設定裡選過，就不再管連結的 ?lang
  const localOnly = useRef(false); // 這次打開後換過「只給這台裝置」的語言（班級平板、翻譯經文組）：先不跟帳號對
  const langRef = useRef(uiLang);
  useEffect(() => { langRef.current = uiLang; }, [uiLang]);
  const lastCheck = useRef(0);
  const signedIn = !!(userEmail && sessionKey);

  const push = (lang) => {
    if (!signedIn) return;
    call({ action: 'set', email: userEmail, sessionKey, uiLang: lang }).then((d) => {
      // 用伺服器的時間記下來，之後跟帳號比才準。
      if (d && d.uiLang === lang && d.at && langRef.current === lang) store(lang, d.at);
    });
  };

  const check = () => {
    if (!signedIn) return;
    lastCheck.current = Date.now();
    call({ action: 'get', email: userEmail, sessionKey }).then((d) => {
      if (!d || d.error || localOnly.current) return;
      const action = uiLangAction({ local: langRef.current, localAt: readAt(), remote: d.uiLang, remoteAt: d.at });
      if (action === 'apply' && (!openedWithLinkLang || choseHere.current)) { store(d.uiLang, d.at); setUiLang(d.uiLang); }
      else if (action === 'push') push(langRef.current);
    });
  };

  // 登入（或換帳號）時、從背景回來時（最多一分鐘一次）對一次帳號上的語言。
  useEffect(() => {
    check();
    const onVisible = () => { if (document.visibilityState === 'visible' && Date.now() - lastCheck.current > RECHECK_MS) check(); };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- re-run per account
  }, [userEmail, sessionKey]);

  // 選了語言：存在這台裝置，也寫到帳號上。{ sync: false }＝只換這台裝置（班級平板跟著老師、翻譯經文組）。
  return (lang, { sync = true } = {}) => {
    if (!sync) {
      localOnly.current = true;
      try { localStorage.setItem(UI_LANG_KEY, lang); } catch { /* storage off */ }
      setUiLang(lang);
      return;
    }
    localOnly.current = false;
    choseHere.current = true;
    langRef.current = lang;
    store(lang, Date.now());
    setUiLang(lang);
    push(lang);
  };
}
