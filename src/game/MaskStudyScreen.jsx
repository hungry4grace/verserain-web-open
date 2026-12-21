// Study phase of 遮字背誦 (masked recall): the whole verse is shown and
// can be listened to once (timer paused) before the tiles get masked.
import { Button } from '../ui';
import { formatVerseReferenceForDisplay } from '../lib/verseDisplay.js';

export default function MaskStudyScreen({ t, activeVerse, phrases, onListen, onStart, onQuit }) {
  return (
    <div data-testid="mask-study" style={{ width: '100%', minHeight: '100dvh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '1.5rem 1rem', position: 'relative', zIndex: 1 }}>
      <div className="hud-glass" style={{ maxWidth: '640px', width: '100%', borderRadius: '24px', padding: '2rem', textAlign: 'center' }}>
        <div style={{ color: '#93c5fd', fontWeight: 'bold', letterSpacing: '1px', marginBottom: '0.5rem' }}>{t('遮字背誦', 'Masked Recall')}</div>
        <h2 style={{ color: '#fff', margin: '0 0 1rem', fontSize: '1.6rem' }}>{activeVerse ? formatVerseReferenceForDisplay(activeVerse.reference) : ''}</h2>
        <p style={{ color: '#cbd5e1', margin: '0 0 1rem' }}>{t('先看一遍，把它背起來', 'Read it once and memorise it')}</p>
        <div style={{ fontSize: '1.35rem', lineHeight: 1.7, color: '#fff', fontWeight: 'bold', marginBottom: '1.5rem' }}>
          {(phrases || []).map((phrase, idx) => (
            <span key={idx} style={{ color: idx % 2 === 0 ? '#93c5fd' : '#e2e8f0' }}>{phrase}{idx < phrases.length - 1 ? ' ' : ''}</span>
          ))}
        </div>
        <div style={{ display: 'flex', gap: '1rem', justifyContent: 'center', flexWrap: 'wrap' }}>
          <Button variant="secondary" size="lg" onClick={onListen}>🔊 {t('聽一次', 'Listen once')}</Button>
          <Button size="lg" data-testid="mask-start-recall" onClick={onStart}>{t('開始背誦', 'Start recalling')}</Button>
        </div>
        <div style={{ marginTop: '1rem' }}>
          <Button variant="ghost" onClick={onQuit}>{t('離開', 'Leave')}</Button>
        </div>
      </div>
    </div>
  );
}
