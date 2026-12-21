// Student home — what a child sees after tapping their name in the
// classroom. Deliberately separate from the teacher shell: no bottom nav,
// no account header, no browsing. Just: who am I, this week's verses,
// listen / play, my stars. 「離開」 (with a confirm, so a stray tap doesn't
// drop the child out) goes back to the name list; the tablet itself only
// leaves the class from there (「離開班級」) or when the teacher ends class.
import { useState } from 'react';
import { Button, confirmDialog } from '../ui';
import { annotationOptionsFor } from '../lib/lang.js';


export default function StudentHomePage({ t, name, avatar, setTitle, hasSet, completed = [], onListen, onPlay, onExit, onJoinRoom, joinError, stages = null, onListenStage, onPlayStage, version = '', onAnnotationVariant }) {
  const [roomCode, setRoomCode] = useState('');
  const [selectedStage, setSelectedStage] = useState(null);

  const leave = async () => {
    const ok = await confirmDialog({
      message: t('要離開嗎？會回到選名字的畫面。', 'Leave? You will go back to the name list.'),
      confirmLabel: t('離開', 'Leave'),
    });
    if (ok) onExit?.();
  };

  return (
    <div style={{ height: '100dvh', overflowY: 'auto', WebkitOverflowScrolling: 'touch', background: 'var(--color-success-soft)', padding: '1.2rem', paddingBottom: 'calc(1.2rem + env(safe-area-inset-bottom))', boxSizing: 'border-box', fontFamily: 'var(--app-font-family)', color: 'var(--color-text)' }}>
      <div style={{ maxWidth: 560, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        <div
          data-testid="student-name-card"
          style={{ position: 'relative', textAlign: 'center', padding: '1.2rem 1rem', borderRadius: 24, background: 'var(--color-surface)', boxShadow: '0 8px 24px rgba(21,128,61,0.15)', userSelect: 'none' }}
        >
          <Button variant="secondary" size="sm" data-testid="student-exit" onClick={leave} style={{ position: 'absolute', top: 10, right: 10 }}>🚪 {t('離開', 'Leave')}</Button>
          <div style={{ fontSize: '4.2rem', lineHeight: 1.1 }}>{avatar || '⭐'}</div>
          <div style={{ fontSize: '2.2rem', fontWeight: 900, color: 'var(--color-success-strong)' }}>{name}</div>
          <div style={{ color: 'var(--color-success-strong)', fontWeight: 700 }}>{t('嗨！這是你的經文時間', 'Hi! It is your verse time')}</div>
        </div>

        {(() => {
          const options = annotationOptionsFor(version);
          if (!options.length || !onAnnotationVariant) return null;
          return (
            <div style={{ display: 'flex', gap: '0.6rem', justifyContent: 'center', flexWrap: 'wrap' }}>
              {options.map((o) => (
                <Button
                  key={o.value}
                  data-testid={`student-annotation-${o.value}`}
                  variant={version === o.value ? 'primary' : 'secondary'}
                  onClick={() => onAnnotationVariant(o.value)}
                  style={{ minHeight: 60, fontSize: '1.15rem', borderRadius: 16, padding: '0.6rem 0.4rem', flex: '1 1 0', minWidth: 0, whiteSpace: 'nowrap' }}
                >
                  {o.value.endsWith('-bpmf') ? t('注音', 'Zhuyin') : o.value.endsWith('-pinyin') ? t('拼音', 'Pinyin') : t('無標注', 'No marks')}
                </Button>
              ))}
            </div>
          );
        })()}

        {stages && stages.length > 0 ? (() => {
          const currentIdx = stages.findIndex((s) => s.isCurrent);
          const allDone = stages.every((s) => s.complete);
          const selIdx = (selectedStage != null && stages[selectedStage]?.unlocked) ? selectedStage : (currentIdx >= 0 ? currentIdx : 0);
          const sel = stages[selIdx];
          return (
            <div style={{ background: 'var(--color-surface)', borderRadius: 24, padding: '1.2rem', boxShadow: '0 8px 24px rgba(15,23,42,0.10)', textAlign: 'center' }}>
              <div style={{ color: 'var(--color-text-2)', fontWeight: 700 }}>🗺️ {t('我的路', 'My path')}</div>
              {allDone && <div style={{ fontSize: '1.3rem', fontWeight: 900, marginTop: 6 }}>🎉 {t('全部完成！', 'All finished!')}</div>}
              <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'center', flexWrap: 'wrap', margin: '0.8rem 0 1rem' }}>
                {stages.map((s, i) => (
                  <Button
                    key={s.setId}
                    variant="secondary"
                    data-testid={`student-stage-${i}`}
                    disabled={!s.unlocked}
                    onClick={() => setSelectedStage(i)}
                    style={{
                      minWidth: 64, padding: '0.55rem 0.7rem', borderRadius: 16, fontWeight: 900, fontSize: '1rem',
                      border: i === selIdx ? '3px solid var(--color-success-strong)' : '2px solid var(--color-border)',
                      background: s.complete ? 'var(--color-success-soft)' : s.unlocked ? 'var(--color-surface)' : 'var(--color-bg)',
                      color: s.unlocked ? 'var(--color-text)' : 'var(--color-text-2)',
                      opacity: s.unlocked ? 1 : 0.65, cursor: s.unlocked ? 'pointer' : 'default',
                    }}
                  >
                    {s.complete ? '⭐' : s.unlocked ? '📖' : '🔒'} {t('第 {n} 關', 'Stage {n}').replace('{n}', i + 1)}
                  </Button>
                ))}
              </div>
              {sel && (
                <>
                  <div style={{ fontSize: '1.45rem', fontWeight: 900, overflowWrap: 'anywhere' }}>{sel.title || sel.setId}</div>
                  {sel.total > 0 && (
                    <div style={{ color: 'var(--color-text-2)', fontWeight: 700, margin: '0.25rem 0 0.9rem' }}>
                      {sel.complete ? `⭐ ${t('這一關完成了！', 'You finished this stage!')} ` : ''}{t('完成經文', 'Verses done')} {sel.doneCount}/{sel.total} {t('節', 'verses')}
                    </div>
                  )}
                  {!sel.unlocked && <div style={{ color: 'var(--color-text-2)', fontWeight: 700, marginBottom: '0.6rem' }}>{t('先完成前面那一關喔', 'Finish the stage before this one first')}</div>}
                  <div style={{ display: 'flex', gap: '0.8rem', justifyContent: 'center', flexWrap: 'wrap' }}>
                    <Button data-testid="student-listen" disabled={!sel.unlocked} onClick={() => onListenStage?.(sel)} style={{ minHeight: 72, fontSize: '1.4rem', borderRadius: 18, padding: '0.8rem 2rem', flex: '1 1 180px' }}>▶ {t('聆聽', 'Listen')}</Button>
                    <Button data-testid="student-play" variant="secondary" disabled={!sel.unlocked} onClick={() => onPlayStage?.(sel)} style={{ minHeight: 72, fontSize: '1.4rem', borderRadius: 18, padding: '0.8rem 2rem', flex: '1 1 180px' }}>🎮 {t('玩遊戲', 'Play')}</Button>
                  </div>
                </>
              )}
            </div>
          );
        })() : hasSet ? (
          <div style={{ background: 'var(--color-surface)', borderRadius: 24, padding: '1.2rem', boxShadow: '0 8px 24px rgba(15,23,42,0.10)', textAlign: 'center' }}>
            <div style={{ color: 'var(--color-text-2)', fontWeight: 700 }}>{t('本週經文', 'This week’s verses')}</div>
            <div style={{ fontSize: '1.45rem', fontWeight: 900, margin: '0.3rem 0 1rem', overflowWrap: 'anywhere' }}>{setTitle}</div>
            <div style={{ display: 'flex', gap: '0.8rem', justifyContent: 'center', flexWrap: 'wrap' }}>
              <Button data-testid="student-listen" onClick={onListen} style={{ minHeight: 72, fontSize: '1.4rem', borderRadius: 18, padding: '0.8rem 2rem', flex: '1 1 180px' }}>▶ {t('聆聽', 'Listen')}</Button>
              <Button data-testid="student-play" variant="secondary" onClick={onPlay} style={{ minHeight: 72, fontSize: '1.4rem', borderRadius: 18, padding: '0.8rem 2rem', flex: '1 1 180px' }}>🎮 {t('玩遊戲', 'Play')}</Button>
            </div>
          </div>
        ) : (
          <div style={{ background: 'var(--color-surface)', borderRadius: 24, padding: '1.2rem', textAlign: 'center', boxShadow: '0 8px 24px rgba(15,23,42,0.10)' }}>
            <div style={{ fontSize: '1.2rem', fontWeight: 800 }}>{t('老師還沒有指派經文', 'Your teacher has not assigned verses yet')}</div>
            <div style={{ color: 'var(--color-text-2)', marginTop: 6 }}>{t('請老師在「指派經文」幫你的程度加一組經文。', 'Ask your teacher to add a verse set for your level under “Assign verses”.')}</div>
          </div>
        )}

        <div style={{ background: 'var(--color-surface)', borderRadius: 24, padding: '1.2rem', boxShadow: '0 8px 24px rgba(15,23,42,0.10)', textAlign: 'center' }}>
          <div style={{ fontSize: '1.3rem', fontWeight: 900 }}>🎮 {t('跟大家一起玩', 'Play with everyone')}</div>
          <div style={{ color: 'var(--color-text-2)', marginTop: 4 }}>{t('輸入老師給的房間代碼', 'Enter the room code from your teacher')}</div>
          <div style={{ display: 'flex', gap: '0.6rem', justifyContent: 'center', marginTop: '0.8rem', flexWrap: 'wrap' }}>
            <input
              data-testid="student-room-code"
              value={roomCode}
              onChange={(e) => setRoomCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4))}
              placeholder="ABCD"
              autoCapitalize="characters"
              style={{ width: 150, padding: '0.7rem', borderRadius: 14, border: '2px solid var(--color-border)', fontSize: '1.5rem', fontWeight: 900, textAlign: 'center', letterSpacing: 4, textTransform: 'uppercase' }}
            />
            <Button data-testid="student-join-room" disabled={roomCode.length !== 4} onClick={() => onJoinRoom?.(roomCode)} style={{ minHeight: 60, fontSize: '1.25rem', borderRadius: 14, padding: '0.6rem 1.6rem' }}>{t('加入房間', 'Join room')}</Button>
          </div>
          {joinError && <div style={{ color: 'var(--color-danger)', fontWeight: 700, marginTop: 8 }}>{t('找不到這個房間，請跟老師確認代碼', 'Room not found — please check the code with your teacher')}</div>}
        </div>

        <div style={{ background: 'var(--color-surface)', borderRadius: 20, padding: '1rem 1.2rem', boxShadow: '0 4px 16px rgba(15,23,42,0.08)' }}>
          <div style={{ fontSize: '1.15rem', fontWeight: 900 }}>⭐ {t('完成經文', 'Verses done')} {completed.length} {t('節', 'verses')}</div>
          {completed.length > 0 ? (
            <div style={{ marginTop: 8, display: 'flex', flexDirection: 'column', gap: 4 }}>
              {completed.map((ref) => <div key={ref} style={{ color: 'var(--color-success-strong)', fontWeight: 700 }}>✅ {ref}</div>)}
            </div>
          ) : (
            <div style={{ color: 'var(--color-text-2)', marginTop: 6 }}>{t('完成一節經文，就得到一顆星星！', 'Finish a verse to earn a star!')}</div>
          )}
        </div>
      </div>
    </div>
  );
}

// Stays on screen while the child listens or plays, so everyone can see
// whose turn it is on the tablet.
export function StudentNameBadge({ name, avatar }) {
  if (!name) return null;
  return (
    <div
      data-testid="student-name-badge"
      className="notranslate"
      translate="no"
      style={{ position: 'fixed', top: 'calc(env(safe-area-inset-top, 0px) + 6px)', left: '50%', transform: 'translateX(-50%)', zIndex: 2147483000, pointerEvents: 'none', background: 'var(--color-surface)', color: 'var(--color-success-strong)', border: '2px solid var(--color-success-strong)', borderRadius: 999, padding: '0.2rem 0.9rem', fontSize: '1.15rem', fontWeight: 900, boxShadow: '0 4px 12px rgba(15,23,42,0.18)', whiteSpace: 'nowrap', maxWidth: '70vw', overflow: 'hidden', textOverflow: 'ellipsis', fontFamily: 'var(--app-font-family)' }}
    >
      {avatar || '⭐'} {name}
    </div>
  );
}
