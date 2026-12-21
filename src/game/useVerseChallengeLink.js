// 打開別人分享的經文雨／九宮格挑戰連結（?vchal=…，lib/verseChallenge.js）——統一結算頁第二階段（瑞爸 2026-12-20）。
// 流程和字卡連結一樣：還沒登入先開登入視窗（關掉不登入就放棄）→ 換成連結的聖經版本 → 從 /share-set 拿那一節
// → 查挑戰者這一節、這種模式的最高分 → 跳出「挑戰 小明」視窗，按「開始挑戰」才開局（開局要在點擊裡，iOS 才有聲音）。
// 開局後記住這個挑戰（同一節、同一模式再玩幾次都算）；成績送出後 report() 請伺服器比分數、超越了就通知對方。
import { useEffect, useRef, useState } from 'react';
import { toast } from '../ui/index.js';
import { PARTY_HOST } from '../lib/partyApi.js';
import { pathWithSharedLang } from '../lib/routes.js';
import { fetchSharedCardSet } from '../lib/wordCardShare.js';
import {
  fetchVerseChallenger, forgetVerseChallengeLink, matchesVerseChallenge, playModeForKind, reportVerseBeat, takeVerseChallengeLink,
} from '../lib/verseChallenge.js';

const storage = () => (typeof window === 'undefined' ? null : window.sessionStorage);

export default function useVerseChallengeLink({ t, userEmail, sessionKey, classroomChild, personalCode, showLoginModal, setShowLoginModal, version, setVersion, onStart }) {
  const [link] = useState(() => (typeof window === 'undefined' ? null : takeVerseChallengeLink(window.location.search, storage())));
  const [set, setSet] = useState(link ? undefined : null); // undefined＝還在拿；null＝沒有連結或處理完
  const [intro, setIntro] = useState(null); // { verse, kind, level, code, name, best, setId, version, lang }
  const [challenge, setChallenge] = useState(null);
  const challengeRef = useRef(null);
  const [note, setNote] = useState(null); // 伺服器對這一局的回應 { beaten, notified, … }
  const st = useRef({ versionApplied: false, opened: false, askedLogin: false, loginShown: null });
  const waitsForLogin = set !== null && !userEmail && !classroomChild;

  const finish = (result) => {
    st.current.opened = true;
    forgetVerseChallengeLink(storage());
    window.history.replaceState({}, document.title, pathWithSharedLang());
    setSet(null);
    if (result === 'login') toast.error(t('要先登入才能接受挑戰', 'Please sign in to accept the challenge'));
    else if (!result) toast.error(t('這個挑戰連結打不開，請對方再分享一次', 'This challenge link could not be opened. Ask your friend to share it again.'));
  };

  // 還沒登入：先開登入視窗；登入成功下面的 effect 就接著開，關掉不登入就放棄這個連結。
  useEffect(() => {
    const wasShown = st.current.loginShown;
    st.current.loginShown = showLoginModal;
    if (!waitsForLogin || showLoginModal) return;
    if (wasShown) { finish('login'); return; }
    if (st.current.askedLogin) return;
    st.current.askedLogin = true;
    setShowLoginModal('login');
    toast.info(t('請先登入，再接受挑戰', 'Sign in first to accept the challenge'));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- follows the login modal only
  }, [waitsForLogin, showLoginModal]);

  useEffect(() => {
    if (!link) return undefined;
    let alive = true;
    fetchSharedCardSet(link.setId, { host: PARTY_HOST }).then((s) => { if (alive) setSet(s || false); });
    return () => { alive = false; };
  }, [link]);

  useEffect(() => {
    const s = st.current;
    if (!link || set === undefined || set === null || s.opened || waitsForLogin) return undefined;
    if (link.version && link.version !== version && !s.versionApplied) {
      s.versionApplied = true;
      setVersion(link.version);
      return undefined;
    }
    const verse = set?.verses?.[0];
    if (!verse?.reference) { finish(false); return undefined; }
    s.opened = true;
    const code = link.ref && link.ref !== personalCode ? link.ref : '';
    const base = { verse, kind: link.kind, level: link.level, code, setId: set.id, version: link.version || version, lang: link.lang || '' };
    (code ? fetchVerseChallenger({ code, verseRef: verse.reference, kind: link.kind }) : Promise.resolve({ name: null, best: 0 }))
      .then((c) => setIntro({ ...base, name: c.name, best: c.best }))
      .finally(() => finish(true));
    return undefined;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- runs once the verse and the version are ready
  }, [link, set, version, waitsForLogin]);

  // 「開始挑戰」（在點擊裡）：記住挑戰、開局。
  const start = () => {
    const it = intro;
    setIntro(null);
    if (!it) return;
    const c = it.name ? { code: it.code, name: it.name, best: it.best, verseRef: it.verse.reference, kind: it.kind, setId: it.setId, level: it.level, version: it.version, lang: it.lang } : null;
    challengeRef.current = c;
    setChallenge(c);
    setNote(null);
    onStart(it.verse, { mode: playModeForKind(it.kind), difficulty: it.level });
  };
  const cancel = () => setIntro(null);
  const clear = () => { challengeRef.current = null; setChallenge(null); setNote(null); };

  // 成績送出後呼叫（submit-score 已經記下這一局）。同一節、同一模式、超越了才請伺服器通知。
  const report = ({ verseRef, playMode, score }) => {
    const c = challengeRef.current;
    setNote(null);
    if (!c || !matchesVerseChallenge(c, verseRef, playMode) || !(score > c.best) || !userEmail || !sessionKey) return;
    reportVerseBeat({
      email: userEmail, sessionKey, toCode: c.code, fromCode: personalCode, verseRef, mode: c.kind,
      set: c.setId, level: c.level, version: c.version, lang: c.lang,
    }).then((d) => { if (challengeRef.current === c) setNote(d); });
  };

  // 結算頁要顯示的挑戰：只有同一節、同一模式。
  const challengeFor = (verseRef, playMode) => (matchesVerseChallenge(challenge, verseRef, playMode) ? challenge : null);

  return { waitsForLogin, intro, start, cancel, clear, report, note, challengeFor };
}
