// 分享字卡遊戲的視窗（瑞爸 2026-12-09）：QR 碼、複製連結；手機另有「分享」直接傳到 LINE 等 App。
// share = { url, title, pairText, score, name }；score 只有從結算頁分享時才有。
// name＝分享的人的玩家名稱（瑞爸 2026-12-20）：訊息寫「大衛 拿了 3660 分」而不是「我拿了」，在群組裡、
// 被轉傳時才看得出是誰在挑戰（和連結預覽卡 api/_lib/wordCardLink.js 同一個說法）；沒有名字就用「我拿了」。
// 有成績時多一個「分享我的成績」開關（預設開；瑞爸 2026-12-10）：關掉就連結、QR 碼、訊息都不帶分數。
// kind: 'verse'（統一結算頁，瑞爸 2026-12-20）：經文雨／九宮格也用這個視窗分享成績；pairText 放遊戲名稱
// （「經文雨」），連結先是一般邀請連結（?ref=），挑戰連結是第二階段。
import { useState } from 'react';
import { Copy, Share2 } from 'lucide-react';
import QRCode from 'qrcode';
import { Button, Modal, alertDialog, toast } from '../ui/index.js';
import { shareUrlWithoutScore } from '../lib/wordCardShare.js';
import './flashcardSeq.css';

const drawQr = (url) => (canvas) => { if (canvas) QRCode.toCanvas(canvas, url, { width: 220, margin: 2 }); };

export default function WordCardShareModal({ t, share, onClose }) {
  const { title, pairText, score } = share;
  const verse = share.kind === 'verse';
  const name = String(share.name || '').trim().slice(0, 20);
  const [withScore, setWithScore] = useState(true);
  const showScore = score > 0 && withScore;
  const url = showScore ? share.url : shareUrlWithoutScore(share.url);
  const line = showScore
    ? (name
      ? t('{name} 拿了 {n} 分，換你挑戰！', '{name} scored {n} — your turn!').replace('{name}', name)
      : t('我拿了 {n} 分，換你挑戰！', 'I scored {n} — your turn!')).replace('{n}', score)
    : verse
      ? (name
        ? t('{name} 邀你一起來背經文！', '{name} invites you to learn Bible verses!').replace('{name}', name)
        : t('一起來背經文！', 'Come and learn Bible verses!'))
      : (name
        ? t('{name} 邀你一起來玩字卡遊戲！', '{name} invites you to play Word Cards!').replace('{name}', name)
        : t('一起來玩字卡遊戲！', 'Come and play Word Cards!'));
  const canShare = typeof navigator !== 'undefined' && !!navigator.share;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      toast.success(t('分享連結已複製到剪貼簿！', 'Share link copied!'));
    } catch {
      alertDialog({ title: t('分享連結', 'Share link'), message: url });
    }
  };
  const send = async () => {
    try {
      await navigator.share({ title: `${verse ? pairText : t('字卡遊戲', 'Word Cards')} · ${title}`, text: `${verse ? '🌧' : '🃏'} ${title}（${pairText}）${line}`, url });
    } catch (e) {
      if (e?.name !== 'AbortError') copy();
    }
  };
  return (
    <Modal
      open
      onClose={onClose}
      closeLabel={t('關閉', 'Close')}
      testId="sq-share-modal"
      title={verse ? t('分享成績', 'Share your score') : t('分享字卡遊戲', 'Share Word Cards')}
      footer={(
        <div className="sq-share-actions">
          <Button variant={canShare ? 'secondary' : 'primary'} icon={<Copy size={18} />} data-testid="sq-share-copy" onClick={copy}>{t('複製連結', 'Copy Link')}</Button>
          {canShare && <Button icon={<Share2 size={18} />} data-testid="sq-share-send" onClick={send}>{t('分享連結', 'Share link')}</Button>}
        </div>
      )}
    >
      <div className="sq-share">
        <b>{title}</b>
        <span>{pairText}</span>
        {score > 0 && (
          <div className="sq-share-toggle">
            <span>{t('分享我的成績', 'Share my score')}</span>
            <Button
              variant={withScore ? 'primary' : 'secondary'}
              size="sm"
              role="switch"
              aria-checked={withScore}
              data-testid="sq-share-with-score"
              onClick={() => setWithScore(!withScore)}
            >
              {withScore ? t('開', 'On') : t('關', 'Off')}
            </Button>
          </div>
        )}
        {showScore && <span className="sq-share-score" data-testid="sq-share-score">🏆 {line}</span>}
        <canvas ref={drawQr(url)} />
        <p>{verse
          ? t('掃描 QR 碼或打開連結，就能一起來背經文。', 'Scan the QR code or open the link to learn Bible verses together.')
          : t('掃描 QR 碼或打開連結，就能玩同一段經文、同樣的兩種語言。', 'Scan the QR code or open the link to play the same passage in the same two languages.')}</p>
      </div>
    </Modal>
  );
}
