// 跟著唸 (stage 1): a classroom child records themselves reading the verse
// and plays it straight back. The clip lives only in this component (an
// object URL) — nothing is uploaded, nothing is kept after closing, and no
// account is needed. Privacy-safe for shared Sunday-school tablets.
import { useEffect, useRef, useState } from 'react';
import { Button } from '../ui';

function pickMime() {
  if (typeof MediaRecorder === 'undefined') return '';
  for (const m of ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm', 'audio/ogg']) {
    if (MediaRecorder.isTypeSupported?.(m)) return m;
  }
  return '';
}

export default function StudentPracticeRecorder({ t, reference, onClose }) {
  const [phase, setPhase] = useState('ready'); // ready | recording | recorded | error
  const [seconds, setSeconds] = useState(0);
  const [clipUrl, setClipUrl] = useState('');
  const [error, setError] = useState('');
  const recRef = useRef(null);
  const streamRef = useRef(null);
  const chunksRef = useRef([]);
  const timerRef = useRef(null);
  const audioRef = useRef(null);

  const cleanup = () => {
    if (timerRef.current) clearInterval(timerRef.current);
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
  };
  useEffect(() => () => { cleanup(); if (clipUrl) URL.revokeObjectURL(clipUrl); }, [clipUrl]);

  const start = async () => {
    setError('');
    if (typeof MediaRecorder === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setPhase('error');
      setError(t('這台裝置不能錄音', 'This device cannot record'));
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      chunksRef.current = [];
      const mime = pickMime();
      const rec = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
      rec.ondataavailable = (e) => { if (e.data?.size) chunksRef.current.push(e.data); };
      rec.onstop = () => {
        cleanup();
        const blob = new Blob(chunksRef.current, { type: mime || 'audio/webm' });
        if (clipUrl) URL.revokeObjectURL(clipUrl);
        setClipUrl(URL.createObjectURL(blob));
        setPhase('recorded');
      };
      recRef.current = rec;
      rec.start();
      setSeconds(0);
      setPhase('recording');
      timerRef.current = setInterval(() => setSeconds((s) => s + 1), 1000);
    } catch {
      setPhase('error');
      setError(t('沒有麥克風權限，請跟老師說', 'Microphone is blocked — please tell your teacher'));
    }
  };

  const stop = () => { try { recRef.current?.stop(); } catch { /* already stopped */ } };

  return (
    <div style={{ position: 'fixed', left: 0, right: 0, bottom: 0, zIndex: 1500, display: 'flex', justifyContent: 'center', pointerEvents: 'none' }} data-testid="student-practice-recorder">
      <div style={{ background: 'var(--color-surface)', borderRadius: '16px 16px 0 0', padding: '0.55rem 0.8rem calc(0.55rem + env(safe-area-inset-bottom))', width: '100%', maxWidth: 640, boxShadow: '0 -6px 24px rgba(0,0,0,0.35)', pointerEvents: 'auto' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', justifyContent: 'center', flexWrap: 'wrap' }}>
          <span style={{ fontWeight: 900, whiteSpace: 'nowrap' }}>🎤 {reference}</span>
          {phase === 'ready' && (
            <Button data-testid="practice-start" onClick={start} style={{ minHeight: 52, fontSize: '1.1rem', borderRadius: 12, padding: '0.4rem 1.4rem' }}>● {t('開始錄音', 'Record')}</Button>
          )}
          {phase === 'recording' && (
            <>
              <span style={{ fontWeight: 900, color: 'var(--color-danger)', whiteSpace: 'nowrap' }}>🔴 {seconds}s</span>
              <Button data-testid="practice-stop" onClick={stop} style={{ minHeight: 52, fontSize: '1.1rem', borderRadius: 12, padding: '0.4rem 1.4rem' }}>■ {t('唸完了', 'Done')}</Button>
            </>
          )}
          {phase === 'recorded' && (
            <>
              <audio ref={audioRef} src={clipUrl} controls style={{ height: 40, flex: '1 1 180px', minWidth: 160 }} data-testid="practice-audio" />
              <Button variant="secondary" onClick={() => { setClipUrl(''); setPhase('ready'); }}>{t('再唸一次', 'Again')}</Button>
              <Button onClick={onClose}>{t('完成了', 'Done')}</Button>
            </>
          )}
          {phase !== 'recorded' && (
            <Button variant="text" onClick={() => { stop(); cleanup(); onClose?.(); }} aria-label={t('關閉', 'Close')}>✕</Button>
          )}
        </div>
        {phase === 'error'
          ? <div style={{ color: 'var(--color-danger)', fontWeight: 700, textAlign: 'center', marginTop: 4 }}>{error}</div>
          : phase !== 'recorded' && <div style={{ color: 'var(--color-text-2)', fontSize: '0.78rem', textAlign: 'center', marginTop: 2 }}>{t('看著上面的經文唸 · 錄音只留在這台平板', 'Read the verse above · recording stays on this tablet')}</div>}
      </div>
    </div>
  );
}
