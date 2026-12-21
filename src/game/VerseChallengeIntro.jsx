// 打開經文雨／九宮格挑戰連結後的第一個畫面（統一結算頁第二階段，瑞爸 2026-12-20）：
// 哪一節、哪種模式、難度幾，挑戰誰的幾分；按「開始挑戰」才開局（在點擊裡開局，iOS 才有聲音）。
import { Swords } from 'lucide-react';
import { Button, Modal } from '../ui/index.js';
import { formatVerseReferenceForDisplay } from '../lib/verseDisplay.js';
import { verseModeName } from '../lib/resultScreen.js';
import './resultScreen.css';

export default function VerseChallengeIntro({ t, intro, version, onStart, onCancel }) {
  const game = verseModeName(intro.kind, t);
  const line = intro.name && intro.best > 0
    ? t('{name} 拿了 {n} 分，換你挑戰！', '{name} scored {n} — your turn!').replace('{name}', intro.name).replace('{n}', intro.best)
    : intro.name
      ? t('{name} 邀你一起來背經文！', '{name} invites you to learn Bible verses!').replace('{name}', intro.name)
      : t('一起來背經文！', 'Come and learn Bible verses!');
  return (
    <Modal
      open
      onClose={onCancel}
      closeLabel={t('關閉', 'Close')}
      testId="verse-challenge-intro"
      title={<span className="mg-lb-title"><Swords size={20} /> {intro.name ? t('挑戰 {name}', 'Challenge {name}').replace('{name}', intro.name) : t('經文挑戰', 'Verse challenge')}</span>}
      footer={(
        <div className="rs-intro-actions">
          <Button variant="secondary" onClick={onCancel}>{t('取消', 'Cancel')}</Button>
          <Button icon={<Swords size={18} />} data-testid="verse-challenge-start" onClick={onStart}>{t('開始挑戰', 'Start the challenge')}</Button>
        </div>
      )}
    >
      <div className="rs-intro">
        <b>{formatVerseReferenceForDisplay(intro.verse.reference, intro.version || version)}</b>
        <span>{game}{intro.level > 0 ? ` · ${t('難度 {n}', 'Difficulty {n}').replace('{n}', String(intro.level))}` : ''}</span>
        <p data-testid="verse-challenge-line">🏆 {line}</p>
      </div>
    </Modal>
  );
}
