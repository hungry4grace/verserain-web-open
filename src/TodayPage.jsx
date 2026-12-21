// TodayPage — the 今日 tab (UI/UX 第 2 階段). Opening the app lands here and
// shows one thing to do today instead of four equal tiles:
//   1. today's verse on the day's illustration, with 聆聽 / 挑戰這節
//   2. 繼續上次 — the verse set last listened to, if any
//   3. a next step that fits the player (log in → first tree → the garden)
//   4. 話語甘霖 — the daily player with its picker (每日經文 / 我的最愛 / 主題)
// 「使用手冊」sits next to the 今日 title (瑞爸 2026-11-27).
// A 歡迎回來 card sits on top for old players who came from the comeback email.
import { useEffect, useState } from 'react';
import { BookOpen, Headphones, Zap, CloudRain, Play, TreePine, LogIn, Scroll, Users, X } from 'lucide-react';
import { Button, IconButton } from './ui';
import { DAILY_RAIN_DROPS } from './player/rainConstants.js';
import { annotationOf } from './lib/lang.js';
import { fetchWhoIsReading } from './lib/whoIsReading.js';
import Annotated from './Annotated.jsx';

const card = {
  background: 'var(--color-surface)', border: '1px solid var(--color-border)',
  borderRadius: 'var(--radius-md)', padding: 'var(--space-4) var(--space-5)',
};
const label = { margin: 0, fontSize: 'var(--fs-small)', fontWeight: 700, color: 'var(--color-text-2)' };
// The nearer, bigger drops from the rain player, fewer and fainter (the CSS
// stops them in 長輩／省電 mode and for reduced motion).
const HERO_DROPS = DAILY_RAIN_DROPS.filter((d) => d.depth > 1).slice(0, 22);

export default function TodayPage({
  t, dateLocale, streak = 0,
  verse, verseLoading, bgUrls = [], onListen, onChallenge, onOpenRain, onOpenParasha,
  lastListen, onContinue,
  loggedIn, treesPlanted = 0, onLogin, onGarden, version, onOpenClassroom,
  onOpenMap, onInvite, friendNames = [], onOpenManual,
  comeback = null, // { playerName, onSignUp, onStart, onDismiss } — the 歡迎回來 card, or null.
  // Old accounts, sets and scores were not moved to the new app, so the card
  // promises none of them: it invites a fresh (free) sign-up.
}) {
  const dateText = new Date().toLocaleDateString(dateLocale || undefined, { month: 'long', day: 'numeric', weekday: 'long' });
  // 今天誰在讀: a soft presence card — hidden entirely when the fetch fails
  // or nobody is active, so it never shows a lonely zero.
  const [who, setWho] = useState(null);
  useEffect(() => {
    let cancelled = false;
    fetchWhoIsReading({ friends: friendNames })
      .then((d) => { if (!cancelled) setWho(d); })
      .catch(() => { /* best effort — no card today */ });
    return () => { cancelled = true; };
    // friendNames is a stable array from App's referral state; refetching on
    // every identity change is enough.
  }, [friendNames]);
  return (
    <div data-testid="today-page" style={{ maxWidth: 560, margin: '0 auto', padding: 'var(--space-4)', display: 'flex', flexDirection: 'column', gap: 'var(--space-4)', color: 'var(--color-text)' }}>
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 'var(--space-3)' }}>
        <div style={{ minWidth: 0 }}>
          <h1 style={{ margin: 0, fontSize: 'var(--fs-display)', lineHeight: 1.2 }}>{t('今日', 'Today')}</h1>
          <div style={{ color: 'var(--color-text-2)', fontSize: 'var(--fs-small)', marginTop: 2 }}>{dateText}</div>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 'var(--space-1)', flex: 'none' }}>
          {onOpenManual && (
            <Button variant="secondary" size="sm" icon={<BookOpen size={16} />} data-testid="today-manual" onClick={onOpenManual}>
              {t('使用手冊', 'User manual')}
            </Button>
          )}
          {streak > 0 && (
            <span data-testid="today-streak" style={{ background: 'var(--color-warning-soft)', color: 'var(--color-warning)', borderRadius: 'var(--radius-pill)', padding: 'var(--space-1) var(--space-3)', fontWeight: 800, fontSize: 'var(--fs-small)' }}>
              🔥 {t('連續 {n} 天', '{n}-day streak').replace('{n}', String(streak))}
            </span>
          )}
        </div>
      </div>

      {comeback && (
        <section data-testid="today-comeback" style={{ ...card, background: 'var(--color-primary-soft)', borderColor: 'transparent', display: 'flex', alignItems: 'flex-start', gap: 'var(--space-3)' }}>
          <span aria-hidden="true" style={{ fontSize: '2rem', lineHeight: 1 }}>🌧️</span>
          <div style={{ flex: 1, minWidth: 0 }}>
            <h2 style={{ margin: 0, fontSize: 'var(--fs-heading)' }}>
              {loggedIn && comeback.playerName
                ? t('歡迎回來，{name}！', 'Welcome back, {name}!').replace('{name}', comeback.playerName)
                : t('歡迎回來！', 'Welcome back!')}
            </h2>
            <div style={{ marginTop: 'var(--space-1)', lineHeight: 1.5 }}>
              {loggedIn
                ? t('從今天的經文開始，看看全新的經文雨吧！', 'Start with today’s verse and see the new VerseRain!')
                : t('我們把經文雨從頭重新打造了。免費申請帳號就能開始，可以用你以前的 Email。', 'We rebuilt VerseRain from the ground up. Sign up free to get started — you can use the same email as before.')}
            </div>
            <div style={{ marginTop: 'var(--space-3)' }}>
              {loggedIn
                ? <Button data-testid="today-comeback-start" icon={<Zap size={18} />} disabled={!verse} onClick={() => { onChallenge(); comeback.onStart(); }}>{t('挑戰今天的經文', 'Challenge today’s verse')}</Button>
                : <Button data-testid="today-comeback-signup" icon={<LogIn size={18} />} onClick={comeback.onSignUp}>{t('申請帳號', 'Sign Up')}</Button>}
            </div>
          </div>
          <IconButton label={t('關閉', 'Close')} data-testid="today-comeback-close" onClick={comeback.onDismiss}><X size={20} /></IconButton>
        </section>
      )}

      {/* 今天的經文: the day's illustration (the same one the daily player shows)
          behind a dark veil, so white text keeps ≥ 4.5:1 on any picture. The
          second URL is the generated gradient, underneath in case the first
          fails to load. */}
      <section
        data-testid="today-verse"
        className="today-hero"
        style={{ backgroundImage: bgUrls.map((u) => `url("${u}")`).join(', ') || undefined }}
      >
        <div className="today-hero__rain" aria-hidden="true">
          {HERO_DROPS.map((d, i) => (
            <span key={i} style={{ left: d.left, top: d.top, height: d.length, width: d.width, opacity: d.opacity, animationDuration: d.duration, animationDelay: d.delay, '--drift': d.drift }} />
          ))}
        </div>
        {onOpenParasha && (
          <Button
            variant="secondary"
            size="sm"
            icon={<Scroll size={16} />}
            onClick={onOpenParasha}
            style={{ position: 'absolute', top: 'var(--space-3)', right: 'var(--space-3)', zIndex: 1, whiteSpace: 'nowrap' }}
          >
            {t('每週妥拉', 'Weekly Torah Portion')}
          </Button>
        )}
        <div className="today-hero__body">
          <p className="today-hero__label">{t('今天的經文', "Today's verse")}</p>
          {verse ? (
            <>
              <blockquote className="today-hero__verse"><Annotated text={verse.text} mode={annotationOf(version)} /></blockquote>
              <div className="today-hero__ref">{verse.reference}</div>
              <div style={{ display: 'flex', gap: 'var(--space-2)', flexWrap: 'wrap', marginTop: 'var(--space-2)' }}>
                <Button icon={<Headphones size={20} />} onClick={onListen}>{t('聆聽', 'Listen')}</Button>
                <Button variant="secondary" icon={<Zap size={20} />} onClick={onChallenge}>{t('挑戰這節', 'Challenge this verse')}</Button>
              </div>
            </>
          ) : (
            <p style={{ margin: 0 }}>{verseLoading ? t('載入中…', 'Loading…') : t('今天的經文還沒準備好', "Today's verse isn't ready yet")}</p>
          )}
        </div>
      </section>

      {lastListen && (
        <section data-testid="today-continue" style={{ ...card, display: 'flex', alignItems: 'center', gap: 'var(--space-3)', flexWrap: 'wrap' }}>
          <div style={{ flex: '1 1 12rem', minWidth: 0 }}>
            <p style={label}>{t('繼續上次', 'Continue')}</p>
            <div style={{ fontWeight: 700, marginTop: 2, overflowWrap: 'anywhere' }}>{lastListen.title}</div>
            {lastListen.ref && <div style={{ color: 'var(--color-text-2)', fontSize: 'var(--fs-small)' }}>{t('上次聽到 {ref}', 'Last: {ref}').replace('{ref}', lastListen.ref)}</div>}
          </div>
          <Button variant="secondary" icon={<Play size={18} />} onClick={onContinue}>{t('繼續', 'Continue')}</Button>
        </section>
      )}

      {who && who.total24h > 0 && (
        <section data-testid="today-who" style={{ ...card, display: 'flex', alignItems: 'center', gap: 'var(--space-3)', flexWrap: 'wrap' }}>
          <Users size={26} color="var(--color-primary)" aria-hidden="true" style={{ flexShrink: 0 }} />
          <div style={{ flex: '1 1 12rem', minWidth: 0 }}>
            <p style={label}>{t('一起讀經', 'Reading together')}</p>
            <div style={{ marginTop: 2, lineHeight: 1.5 }}>
              {t('今天，全世界有 {n} 人和你一起讀經', 'Today, {n} people are reading with you worldwide').replace('{n}', String(who.total24h))}
              {who.liveNow > 0
                ? ' · ' + t('{k} 人正在線上一起玩', '{k} playing together right now').replace('{k}', String(who.liveNow))
                : ''}
            </div>
            {who.friends.length > 0 && (
              <div style={{ marginTop: 'var(--space-2)', display: 'flex', flexWrap: 'wrap', gap: 'var(--space-2)' }}>
                {who.friends.slice(0, 3).map((name) => (
                  <span key={name} style={{ background: 'var(--color-primary-soft)', borderRadius: 'var(--radius-pill)', padding: '2px var(--space-3)', fontSize: 'var(--fs-small)', fontWeight: 600 }}>
                    🌱 {t('你的夥伴 {name} 也在讀', 'Your friend {name} is reading too').replace('{name}', name)}
                  </span>
                ))}
              </div>
            )}
          </div>
          <div style={{ display: 'flex', gap: 'var(--space-2)', flexWrap: 'wrap' }}>
            <Button variant="secondary" size="sm" data-testid="today-who-map" onClick={onOpenMap}>{t('在地圖上看', 'See the map')}</Button>
            <Button variant="secondary" size="sm" data-testid="today-who-invite" onClick={onInvite}>{t('邀請朋友', 'Invite friends')}</Button>
          </div>
        </section>
      )}

      {onOpenClassroom && (
        <section data-testid="today-classroom" style={{ ...card, display: 'flex', alignItems: 'center', gap: 'var(--space-3)', flexWrap: 'wrap' }}>
          <div style={{ flex: '1 1 12rem', minWidth: 0 }}>
            <p style={label}>{t('課室', 'Classroom')}</p>
            <div style={{ fontWeight: 700, marginTop: 2 }}>{t('主日學老師：開課給全班一起玩', 'Sunday-school teachers: open a class for everyone')}</div>
          </div>
          <Button variant="secondary" onClick={onOpenClassroom}>{t('進入課室', 'Open classroom')}</Button>
        </section>
      )}

      <section data-testid="today-next" style={{ ...card, background: 'var(--color-success-soft)', borderColor: 'transparent', display: 'flex', alignItems: 'center', gap: 'var(--space-3)', flexWrap: 'wrap' }}>
        <div style={{ flex: '1 1 12rem', minWidth: 0 }}>
          <p style={{ ...label, color: 'var(--color-success-strong)' }}>{t('下一步', 'Next step')}</p>
          <div style={{ marginTop: 2, lineHeight: 1.5 }}>
            {!loggedIn
              ? t('登入後，成績和園子才會存進你的帳號。', 'Log in so your scores and garden are saved to your account.')
              : treesPlanted === 0
                ? t('挑戰今天這節經文，就會在園子種下第一棵樹 🌱', "Challenge today's verse to plant your first tree 🌱")
                : t('你的園子有 {n} 棵樹，去看看它們長得怎樣。', 'Your garden has {n} trees — go see how they are growing.').replace('{n}', String(treesPlanted))}
          </div>
        </div>
        {!loggedIn
          ? <Button variant="secondary" icon={<LogIn size={18} />} onClick={onLogin}>{t('登入', 'Log In')}</Button>
          : treesPlanted > 0 && <Button variant="secondary" icon={<TreePine size={18} />} onClick={onGarden}>{t('看園子', 'See garden')}</Button>}
      </section>

      <button type="button" className="ui-choice ui-choice--card" data-testid="today-rain" onClick={onOpenRain}>
        <CloudRain size={32} color="var(--color-primary)" aria-hidden="true" style={{ flexShrink: 0 }} />
        <span style={{ flex: 1, minWidth: 0 }}>
          <h2 style={{ margin: 0, fontSize: 'var(--fs-heading)' }}>{t('話語甘霖', 'Verse Rain')}</h2>
          <span style={{ display: 'block', color: 'var(--color-text-2)', fontSize: 'var(--fs-small)', fontWeight: 500, marginTop: 2 }}>
            {t('每日經文、我的最愛、主題經文，連續播放', 'Daily verses, favourites and topics, played back to back')}
          </span>
        </span>
      </button>
    </div>
  );
}
