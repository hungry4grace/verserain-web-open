// 讀經比賽海報 — preview, save and print the A4 poster for a contest (drawn by
// lib/contestPoster.js). The QR opens the contest's invitation page.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Download, Printer } from 'lucide-react';
import { Button, Modal, toast } from '../ui';
import { drawContestPoster } from '../lib/contestPoster.js';
import { printPosterCanvas, savePosterCanvas } from '../lib/posterFile.js';
import { contestDateRange } from '../lib/contestInvite.js';

function posterTexts(t, contest) {
  return {
    brand: t('經文雨', 'VerseRain'),
    brandSub: t('讀經比賽', 'Bible reading contest'),
    verses: `📖 ${t('經文：{s}（共 {n} 節）', 'Verses: {s} ({n} verses)').replace('{s}', contest.setTitle || '').replace('{n}', String(contest.totalVerses || (contest.verses || []).length))}`,
    dates: `🗓 ${contestDateRange(contest)}`,
    reward: contest.rewardDescription ? `🏆 ${contest.rewardDescription}` : '',
    scan: t('用手機掃描 QR code 報名', 'Scan the QR code to sign up'),
    fine: t('報名前需先登入經文雨並通過任意 3 節經文挑戰。獎勵由主辦單位頒發。', 'Sign in to VerseRain and pass any 3 verses before signing up. The reward is given by the organiser.'),
    site: 'www.verserain.com',
  };
}

export default function ContestPosterModal({ t, contest, url, onClose }) {
  const canvasRef = useRef(null);
  const tRef = useRef(t);
  useLayoutEffect(() => { tRef.current = t; });
  const [readyFor, setReadyFor] = useState(null);
  const ready = !!contest && readyFor === contest.id;

  useEffect(() => {
    let cancelled = false;
    if (!contest || !canvasRef.current) return undefined;
    const tt = tRef.current;
    drawContestPoster(canvasRef.current, contest, posterTexts(tt, contest), url)
      .then(() => { if (!cancelled) setReadyFor(contest.id); })
      .catch(() => { if (!cancelled) toast.error(tt('海報產生失敗，請再試一次', 'Could not make the poster — please try again')); });
    return () => { cancelled = true; };
  }, [contest, url]);

  const fileName = `verserain-${String(contest?.name || 'contest').replace(/[\\/:*?"<>|\s]+/g, '-')}.png`;
  return (
    <Modal
      open={!!contest}
      title={t('讀經比賽海報', 'Contest poster')}
      onClose={onClose}
      closeLabel={t('關閉', 'Close')}
      testId="contest-poster-modal"
      footer={(
        <>
          <Button variant="secondary" icon={<Download size={18} />} disabled={!ready} onClick={() => savePosterCanvas(canvasRef.current, { fileName, title: contest?.name })}>{t('儲存圖片', 'Save image')}</Button>
          <Button icon={<Printer size={18} />} disabled={!ready} onClick={() => printPosterCanvas(canvasRef.current, { fileName, onError: () => toast.error(t('無法列印，請先儲存圖片再列印', 'Could not print — save the image and print it instead')) })}>{t('列印', 'Print')}</Button>
        </>
      )}
    >
      <p className="contest-poster-hint">{t('印出來貼在教會公布欄，或放進週報。掃描 QR code 會打開這個比賽的報名頁。', 'Put it on the church notice board or in the bulletin. Scanning the QR code opens this contest’s sign-up page.')}</p>
      <canvas ref={canvasRef} data-testid="contest-poster-canvas" className="contest-poster-canvas" />
    </Modal>
  );
}
