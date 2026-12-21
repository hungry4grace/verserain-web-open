// Shown once when someone who listened through a friend's link (without an
// account) leaves the player: what an account adds. Honest about the limits —
// points can be used at shops once the account has passed 3 verses
// (api/_lib/points.js).
import { Button, Modal } from '../ui';

export default function WhyJoinModal({ t, open, sharerName, verses, onSignUp, onSignIn, onClose }) {
  const items = [
    ['🎧', t('聽經就有點數', 'Points for listening'), t('每聽完一節 +100 點，每天第一次再加 1000～2000 點。點數可以到合作商家折抵（1000 點 = NT$1；通過 3 節挑戰後就可以用）。', '+100 points for each verse you listen to, plus 1,000–2,000 for your first visit each day. Use points for discounts at partner shops (1,000 points = NT$1, as soon as you have passed 3 verses).')],
    ['🌳', t('自己的花園', 'Your own garden'), t('每天的聆聽和挑戰都記下來，經文長成樹、結果子。換手機也不會不見，你剛剛的花園也會一起帶過去。', 'Every day of listening and challenges is kept; verses grow into trees and bear fruit. It follows you to any phone, and what you just did comes along too.')],
    ['📚', t('建立自己的經文組', 'Make your own verse sets'), t('把喜歡的經文整理成一組，分享給家人朋友。', 'Collect the verses you love and share them with family and friends.')],
    ['🎙️', t('用自己的聲音錄經文', 'Record the verses in your voice'), t('錄下你讀的經文，讓家人朋友聽到你的聲音。', 'Read the verses aloud so family and friends hear your voice.')],
    ['⭐', t('收藏與鼓勵', 'Favorites and encouragement'), t('收藏喜歡的經文組，也能收到朋友的鼓勵和留言。', 'Keep your favorite sets, and receive friends’ encouragement and comments.')],
  ];
  const footer = (
    <div className="why-join-actions">
      <Button block onClick={onSignUp}>{t('免費申請帳號', 'Sign up free')}</Button>
      <Button block variant="secondary" onClick={onSignIn}>{t('我已經有帳號，登入', 'I have an account — sign in')}</Button>
      <Button block variant="text" onClick={onClose}>{t('先不用', 'Not now')}</Button>
    </div>
  );
  return (
    <Modal open={open} title={t('喜歡嗎？登入經文雨', 'Enjoyed it? Join VerseRain')} onClose={onClose} closeLabel={t('關閉', 'Close')} footer={footer} testId="why-join-modal">
      {verses > 0 && (
        <p className="why-join-lead">{t('你今天聽了 {n} 節經文。今天登入的話，這些都會算進點數。', 'You listened to {n} verses today. Sign in today and they all count toward your points.').replace('{n}', String(verses))}</p>
      )}
      <ul className="why-join-list">
        {items.map(([icon, head, body]) => (
          <li key={head}>
            <span className="why-join-icon" aria-hidden="true">{icon}</span>
            <span><strong>{head}</strong><br />{body}</span>
          </li>
        ))}
      </ul>
      {sharerName && <p className="why-join-note">{t('{name} 也會因為邀請你而得到祝福。', '{name} is blessed for inviting you, too.').replace('{name}', sharerName)}</p>}
    </Modal>
  );
}
