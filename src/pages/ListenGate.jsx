// The "tap to start" screen of a listening link (the tap unlocks audio on
// phones). For someone who isn't signed in, it also says who shared the set
// and mentions — quietly, under the main button — what signing in adds.
import { Volume2, XCircle } from 'lucide-react';
import { Button } from '../ui';
import useSharerName from '../lib/useSharerName.js';

export default function ListenGate({ t, title, sharedBy, isGuest, onStart, onStop, onSignIn }) {
  const sharer = useSharerName(isGuest ? sharedBy : null);
  return (
    <div className="continuous-rain-overlay listen-gate">
      <button type="button" className="continuous-rain-stop" onClick={onStop}>
        <XCircle size={24} /> {t('停止播放', 'Stop')}
      </button>
      <div className="listen-gate-wrap">
        <div className="hud-glass listen-gate-card">
          <div className="listen-gate-icon" aria-hidden="true">🌧️</div>
          {sharer && <p className="listen-gate-sharer">{t('{name} 分享給你', '{name} shared this with you').replace('{name}', sharer)}</p>}
          <h2 className="listen-gate-title">{title || t('經文組', 'Verse Set')}</h2>
          <p className="listen-gate-hint">{t('輕觸下方按鈕開始聆聽。', 'Tap to start listening.')}</p>
          <Button size="lg" block icon={<Volume2 size={20} />} onClick={onStart}>{t('開始聆聽', 'Start Listening')}</Button>
          {isGuest && (
            <p className="listen-gate-join">
              {t('登入後，聽經可以累積點數，到合作商家折抵。', 'Sign in and listening earns points you can use at partner shops.')}{' '}
              <button type="button" className="listen-gate-link" onClick={onSignIn}>{t('登入／申請帳號', 'Sign in / Sign up')}</button>
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
