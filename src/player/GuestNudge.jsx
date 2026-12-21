// A small card over the listen player for someone listening without an
// account: after a few verses, it says what today's listening would already
// be worth on an account. It never pauses or covers the reading's controls,
// and it shows once per shared set (see lib/guestListens.js).
import { X } from 'lucide-react';
import { Button, IconButton } from '../ui';
import { estimateListenPoints } from '../lib/guestListens.js';

export default function GuestNudge({ t, verses, onSignIn, onLater }) {
  const points = estimateListenPoints(verses);
  return (
    <div className="guest-nudge" role="status">
      <IconButton className="guest-nudge-close" label={t('稍後', 'Later')} onClick={onLater}><X size={18} /></IconButton>
      <p className="guest-nudge-text">
        {verses > 0
          ? t('你今天聽了 {n} 節經文。登入後，今天這些也算點數：大約 {x} 點。', 'You listened to {n} verses today. Sign in and today counts too: about {x} points.').replace('{n}', String(verses)).replace('{x}', points.toLocaleString())
          : t('登入後，聽經可以累積點數，還有自己的花園記錄每天的讀經。', 'Sign in to earn points for listening and keep your own garden of daily reading.')}
      </p>
      <div className="guest-nudge-actions">
        <Button size="sm" onClick={onSignIn}>{t('登入／申請帳號', 'Sign in / Sign up')}</Button>
        <Button size="sm" variant="text" onClick={onLater}>{t('稍後', 'Later')}</Button>
      </div>
    </div>
  );
}
