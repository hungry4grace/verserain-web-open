// 讀經比賽邀請頁 — what someone sees when they open a contest's invitation
// link (/cc?id=…), or tap 「查看詳情」 on a contest: the verse range, when it
// runs, the reward, how scoring works, who is in, and the one next step that
// fits them (sign in / pass 3 verses first / sign up / go play).
import { useState } from 'react';
import { Button, Modal } from '../ui';
import { contestDateRange, contestPhase } from '../lib/contestInvite.js';

export default function ContestInviteModal({
  t, open, contest, error, sharerName, signedIn, passedVerses, mine, busy, leaderboard,
  onSignIn, onJoin, onPractice, onPlay, onListen, onInvite, onClose,
}) {
  const [showVerses, setShowVerses] = useState(false);
  const phase = contest ? contestPhase(contest) : null;
  const verses = contest?.verses || [];
  const needsPasses = signedIn && !mine && (passedVerses || 0) < 3;

  let status = '';
  if (phase?.phase === 'upcoming') status = t('{n} 天後開始，現在就可以先報名', 'Starts in {n} days — you can sign up now').replace('{n}', String(phase.days));
  else if (phase?.phase === 'open') status = t('進行中，還剩 {n} 天', 'Running — {n} days left').replace('{n}', String(phase.days));
  else if (phase?.phase === 'ended') status = t('這個比賽已經結束', 'This contest has ended');

  let primary = null;
  if (contest && phase?.phase !== 'ended') {
    if (!signedIn) primary = <Button block onClick={onSignIn}>{t('登入後報名', 'Sign in to sign up')}</Button>;
    else if (mine) primary = phase?.phase === 'open'
      ? <Button block onClick={onPlay}>{t('前往挑戰', 'Go play')}</Button>
      : <Button block disabled>{t('已報名，比賽開始後就能挑戰', 'Signed up — play once it starts')}</Button>;
    else if (needsPasses) primary = <Button block onClick={onPractice}>{t('先去挑戰 3 節', 'Pass 3 verses first')}</Button>;
    else primary = <Button block loading={busy} onClick={onJoin}>{t('我要參加', 'I want to join')}</Button>;
  }
  const footer = contest ? (
    <div className="contest-invite-actions">
      {primary}
      <div className="contest-invite-row">
        <Button variant="secondary" onClick={onListen}>{t('先聽這組經文', 'Listen to the verses')}</Button>
        <Button variant="secondary" onClick={onInvite}>{t('邀請朋友', 'Invite friends')}</Button>
      </div>
    </div>
  ) : null;

  return (
    <Modal open={open} title={contest ? contest.name : t('讀經比賽', 'Reading contest')} onClose={onClose} closeLabel={t('關閉', 'Close')} footer={footer} testId="contest-invite-modal">
      {!contest ? (
        <p>{error ? t('找不到這個讀經比賽，可能已經下架了。', 'This reading contest could not be found — it may have been taken down.') : t('載入中…', 'Loading…')}</p>
      ) : (
        <div className="contest-invite">
          {sharerName && <p className="contest-invite-sharer">{t('{name} 邀請你參加', '{name} invites you to join').replace('{name}', sharerName)}</p>}
          {contest.orgPlaceName && <p className="contest-invite-org">⛪ {t('主辦：{name}', 'Organised by {name}').replace('{name}', contest.orgPlaceName)}</p>}
          {status && <p className={`contest-invite-status is-${phase.phase}`}>{status}</p>}
          {contest.description && <p className="contest-invite-desc">{contest.description}</p>}

          <section>
            <h4>📖 {t('經文範圍', 'Verses')}</h4>
            <p>{t('{s}，共 {n} 節', '{s}, {n} verses').replace('{s}', contest.setTitle || '').replace('{n}', String(verses.length))}</p>
            {verses.length > 0 && (
              <button type="button" className="contest-invite-link" onClick={() => setShowVerses(v => !v)}>
                {showVerses ? t('收起經文清單', 'Hide the list') : t('看全部經文', 'See every verse')}
              </button>
            )}
            {showVerses && <ol className="contest-invite-verses">{verses.map((v) => <li key={v}>{v}</li>)}</ol>}
          </section>

          <section>
            <h4>🗓 {t('比賽時間', 'When')}</h4>
            <p>{contestDateRange(contest)}{t('（台灣時間）', ' (Taiwan time)')}</p>
          </section>

          {contest.rewardDescription && (
            <section>
              <h4>🏆 {t('獎勵', 'Reward')}</h4>
              <p>{contest.rewardDescription}</p>
              <p className="contest-invite-note">{t('獎勵由主辦單位頒發。', 'The reward is given by the organiser.')}</p>
            </section>
          )}

          <section>
            <h4>✅ {t('怎麼參加', 'How to take part')}</h4>
            <ol className="contest-invite-steps">
              <li>{t('登入經文雨，並通過任意 3 節經文挑戰（報名資格）。', 'Sign in to VerseRain and pass any 3 verses (needed to sign up).')}</li>
              <li>{t('按「我要參加」報名；比賽開始前也可以先報名。', 'Tap “I want to join” — you can sign up before it starts.')}</li>
              <li>{t('比賽期間到「背經文挑戰」挑戰這組經文。每一節取你的最高分，各節加總就是你的總分；每一節都練到「已熟練」就可以申請完成認證。', 'During the contest, play this set in Memorise mode. Your best score on each verse counts, and the total is your score; get every verse to “mastered” to apply for certified completion.')}</li>
            </ol>
          </section>

          <section>
            <h4>👥 {t('目前 {n} 人報名', '{n} signed up so far').replace('{n}', String(contest.joined || 0))}</h4>
            {Array.isArray(leaderboard) && leaderboard.length > 0 && (
              <ol className="contest-invite-board">
                {leaderboard.slice(0, 10).map((row, i) => <li key={i}><span>#{i + 1} {row.who}</span><b>{Number(row.score || 0).toLocaleString()}</b></li>)}
              </ol>
            )}
          </section>

          {needsPasses && <p className="contest-invite-note">{t('你目前通過 {n} 節，再通過 {m} 節就可以報名。', 'You have passed {n} verses — {m} more and you can sign up.').replace('{n}', String(passedVerses || 0)).replace('{m}', String(3 - (passedVerses || 0)))}</p>}
        </div>
      )}
    </Modal>
  );
}
