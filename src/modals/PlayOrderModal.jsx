// 播放方式: how a verse set is played back — moved out of App.jsx unchanged (UI/UX 第 4 階段).
import { pickableVersionOptions, PLAY_DURATION_OPTIONS, PLAY_FONT_OPTIONS, PLAY_INK_OPTIONS, PLAY_SPEED_OPTIONS, readAlongSupported, readHandOn } from '../lib/bible.js';
import { PRESET_BGM } from '../lib/audio.js';

export default function PlayOrderModal({ t, playSpeed = 1, setPlaySpeed, playOrderChooser, selectedPlayDuration, selectedPlayFont, selectedPlayInk, readHandChoice = null, chooseReadHand, readReference = true, chooseReadReference, setPlayDurationChoice, setPlayFontChoice, setPlayInkChoice, setPlayOrderChooser, setVoiceChoice, startContinuousPlay, voiceChoice, voiceOptions, version, bilingualSecondaryVersion, setBilingualSecondaryVersion, playBgmChoice, setPlayBgmChoice, playBgmVolumePct, setPlayBgmVolumePct }) {
  return (
    <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.6)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 1200, padding: '1rem' }} onClick={(e) => { if (e.target === e.currentTarget) setPlayOrderChooser(null); }}>
      <div style={{ background: '#fff', borderRadius: '14px', padding: '1.6rem 1.5rem', width: '100%', maxWidth: '380px', maxHeight: 'calc(100dvh - 2rem)', display: 'flex', flexDirection: 'column', boxShadow: '0 20px 40px rgba(0,0,0,0.25)', textAlign: 'center' }}>
        {/* paddingBottom, not a bottom margin on the last row: at the end of the
            scroll a child's end margin is cut off and the last row's buttons
            then touch 隨機/按序. */}
        <div style={{ overflowY: 'auto', minHeight: 0, flex: 1, paddingBottom: '1.1rem', WebkitOverflowScrolling: 'touch' }}>
        <h3 style={{ margin: '0 0 0.3rem', color: '#1e293b' }}>{t('播放方式', 'Play Mode')}</h3>
        <p style={{ margin: '0 0 1.2rem', color: '#64748b', fontSize: '0.9rem' }}>
          {playOrderChooser.singleVerse ? `${playOrderChooser.singleVerse.reference} · ` : ''}{playOrderChooser.title} · {selectedPlayDuration.minutes
            ? t('{n} 分鐘後停止', 'Stops after {n} min').replace('{n}', selectedPlayDuration.minutes)
            : t('無限循環播放', 'Loops forever')}
        </p>
        <div style={{ margin: '0 0 1.1rem', textAlign: 'left' }}>
          <div style={{ fontSize: '0.8rem', color: '#64748b', marginBottom: '0.5rem', fontWeight: 600 }}>
            ⏱️ {t('播放時間', 'Duration')}
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: '0.45rem' }}>
            {PLAY_DURATION_OPTIONS.map(option => {
              const active = option.value === selectedPlayDuration.value;
              const labelText = option.minutes
                ? t('{n}分', '{n}m').replace('{n}', option.minutes)
                : t('無限', '∞');
              return (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => setPlayDurationChoice(option.value)}
                  style={{
                    padding: '0.52rem 0.35rem',
                    borderRadius: '999px',
                    border: active ? '2px solid #2563eb' : '1px solid #cbd5e1',
                    background: active ? '#eff6ff' : '#fff',
                    color: active ? '#1d4ed8' : '#475569',
                    fontWeight: active ? 800 : 600,
                    fontSize: '0.82rem',
                    cursor: 'pointer',
                    whiteSpace: 'nowrap'
                  }}
                >
                  {labelText}
                </button>
              );
            })}
          </div>
        </div>
        <div style={{ margin: '0 0 1.1rem', textAlign: 'left' }}>
          <div style={{ fontSize: '0.8rem', color: '#64748b', marginBottom: '0.5rem', fontWeight: 600 }}>
            Aa {t('字體大小', 'Font size')}
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: '0.45rem' }}>
            {PLAY_FONT_OPTIONS.map(option => {
              const active = option.value === selectedPlayFont.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => setPlayFontChoice(option.value)}
                  style={{
                    padding: '0.52rem 0.35rem',
                    borderRadius: '999px',
                    border: active ? '2px solid #2563eb' : '1px solid #cbd5e1',
                    background: active ? '#eff6ff' : '#fff',
                    color: active ? '#1d4ed8' : '#475569',
                    fontWeight: active ? 800 : 600,
                    fontSize: '0.82rem',
                    cursor: 'pointer',
                    whiteSpace: 'nowrap'
                  }}
                >
                  {t(option.label, option.enLabel)}
                </button>
              );
            })}
          </div>
        </div>
        <div style={{ margin: '0 0 1.1rem', textAlign: 'left' }}>
          <div style={{ fontSize: '0.8rem', color: '#64748b', marginBottom: '0.5rem', fontWeight: 600 }}>
            🗣️ {t('語速', 'Reading speed')}
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: `repeat(${PLAY_SPEED_OPTIONS.length}, minmax(0, 1fr))`, gap: '0.4rem' }} data-testid="play-speed">
            {PLAY_SPEED_OPTIONS.map(speed => {
              const active = speed === playSpeed;
              return (
                <button
                  key={speed}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setPlaySpeed?.(speed)}
                  style={{
                    padding: '0.52rem 0.35rem',
                    borderRadius: '999px',
                    border: active ? '2px solid #2563eb' : '1px solid #cbd5e1',
                    background: active ? '#eff6ff' : '#fff',
                    color: active ? '#1d4ed8' : '#475569',
                    fontWeight: active ? 800 : 600,
                    fontSize: '0.82rem',
                    cursor: 'pointer',
                    whiteSpace: 'nowrap'
                  }}
                >
                  {speed}×
                </button>
              );
            })}
          </div>
        </div>
        <div style={{ margin: '0 0 1.1rem', textAlign: 'left' }}>
          <div style={{ fontSize: '0.8rem', color: '#64748b', marginBottom: '0.5rem', fontWeight: 600 }}>
            🎨 {t('字體顏色', 'Font color')}
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: '0.45rem' }}>
            {PLAY_INK_OPTIONS.map(option => {
              const active = option.value === selectedPlayInk.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => setPlayInkChoice(option.value)}
                  style={{
                    padding: '0.52rem 0.35rem',
                    borderRadius: '999px',
                    border: active ? '2px solid #2563eb' : '1px solid #cbd5e1',
                    background: active ? '#eff6ff' : '#fff',
                    color: active ? '#1d4ed8' : '#475569',
                    fontWeight: active ? 800 : 600,
                    fontSize: '0.82rem',
                    cursor: 'pointer',
                    whiteSpace: 'nowrap',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '0.35rem'
                  }}
                >
                  <span aria-hidden="true" style={{ width: 14, height: 14, borderRadius: '50%', background: option.swatch, border: '1px solid #94a3b8', flex: '0 0 auto' }} />
                  {t(option.label, option.enLabel)}
                </button>
              );
            })}
          </div>
        </div>
        {/* 小小手 — only for the versions the read-along is set up for. */}
        {readAlongSupported(version) && (
        <div style={{ margin: '0 0 1.1rem', textAlign: 'left' }}>
          <div style={{ fontSize: '0.8rem', color: '#64748b', marginBottom: '0.5rem', fontWeight: 600 }}>
            👆 {t('小小手', 'Pointing hand')}
            <span style={{ fontWeight: 400, marginLeft: '0.4rem' }}>{t('朗讀時指著正在唸的字', 'Points at the word being read')}</span>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '0.45rem' }} data-testid="play-read-hand">
            {[true, false].map(on => {
              const active = readHandOn(readHandChoice, version) === on;
              return (
                <button
                  key={on ? 'on' : 'off'}
                  type="button"
                  aria-pressed={active}
                  onClick={() => chooseReadHand?.(on)}
                  style={{
                    padding: '0.52rem 0.35rem',
                    borderRadius: '999px',
                    border: active ? '2px solid #2563eb' : '1px solid #cbd5e1',
                    background: active ? '#eff6ff' : '#fff',
                    color: active ? '#1d4ed8' : '#475569',
                    fontWeight: active ? 800 : 600,
                    fontSize: '0.82rem',
                    cursor: 'pointer',
                    whiteSpace: 'nowrap'
                  }}
                >
                  {on ? t('開', 'On') : t('關', 'Off')}
                </button>
              );
            })}
          </div>
        </div>
        )}
        <div style={{ margin: '0 0 1.1rem', textAlign: 'left' }}>
          <div style={{ fontSize: '0.8rem', color: '#64748b', marginBottom: '0.5rem', fontWeight: 600 }}>
            🌐 {t('第二語言', 'Second language')}
          </div>
          <select
            value={bilingualSecondaryVersion || ''}
            onChange={(event) => setBilingualSecondaryVersion(event.target.value)}
            style={{ width: '100%', padding: '0.52rem 0.6rem', borderRadius: '999px', border: bilingualSecondaryVersion ? '2px solid #2563eb' : '1px solid #cbd5e1', background: bilingualSecondaryVersion ? '#eff6ff' : '#fff', color: bilingualSecondaryVersion ? '#1d4ed8' : '#475569', fontWeight: bilingualSecondaryVersion ? 800 : 600, fontSize: '0.82rem', cursor: 'pointer' }}
          >
            <option value="">{t('沒有', 'None')}</option>
            {pickableVersionOptions(bilingualSecondaryVersion).filter(option => option.value !== version).map(option => (
              <option key={option.value} value={option.value}>{option.label}</option>
            ))}
          </select>
        </div>
        <div style={{ margin: '0 0 1.1rem', textAlign: 'left' }}>
          <div style={{ fontSize: '0.8rem', color: '#64748b', marginBottom: '0.5rem', fontWeight: 600 }}>
            🎵 {t('背景音樂', 'Background Music')}
          </div>
          <select
            value={playBgmChoice}
            onChange={(event) => setPlayBgmChoice(event.target.value)}
            style={{ width: '100%', padding: '0.52rem 0.6rem', borderRadius: '999px', border: playBgmChoice !== 'auto' ? '2px solid #2563eb' : '1px solid #cbd5e1', background: playBgmChoice !== 'auto' ? '#eff6ff' : '#fff', color: playBgmChoice !== 'auto' ? '#1d4ed8' : '#475569', fontWeight: playBgmChoice !== 'auto' ? 800 : 600, fontSize: '0.82rem', cursor: 'pointer' }}
          >
            <option value="auto">✨ {t('自動', 'Auto')}</option>
            <option value="none">🔇 {t('沒有', 'None')}</option>
            {PRESET_BGM.map(track => (
              <option key={track.id} value={`preset:${track.id}`}>{track.label}</option>
            ))}
          </select>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', marginTop: '0.55rem', opacity: playBgmChoice === 'none' ? 0.45 : 1 }}>
            <span style={{ fontSize: '0.8rem', color: '#64748b', fontWeight: 600, whiteSpace: 'nowrap' }}>🔊 {t('音量', 'Volume')}</span>
            <input
              type="range"
              min="0"
              max="100"
              step="1"
              value={playBgmVolumePct}
              disabled={playBgmChoice === 'none'}
              onChange={(event) => setPlayBgmVolumePct(Number(event.target.value))}
              style={{ flex: 1, cursor: playBgmChoice === 'none' ? 'default' : 'pointer' }}
            />
            <span style={{ fontSize: '0.8rem', color: '#475569', fontWeight: 700, minWidth: '2.6rem', textAlign: 'right' }}>{playBgmVolumePct}%</span>
          </div>
        </div>
        {voiceOptions && (voiceOptions.ownerHasVoice || voiceOptions.contributors.length > 0) && (() => {
          const pill = (active) => ({
            padding: '0.5rem 0.75rem', borderRadius: '999px', border: active ? '2px solid #8b5cf6' : '1px solid #cbd5e1',
            background: active ? '#f5f3ff' : '#fff', color: active ? '#6d28d9' : '#475569', fontWeight: active ? 700 : 500,
            fontSize: '0.85rem', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 5,
          });
          const isSel = (pred) => voiceChoice ? pred(voiceChoice) : false;
          return (
            <div style={{ margin: '0 0 1.1rem', textAlign: 'left' }}>
              <div style={{ fontSize: '0.8rem', color: '#64748b', marginBottom: '0.5rem', fontWeight: 600 }}>
                🔊 {t('聲音來源', 'Voice')}
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
                {/* Auto = current default (your own › author › TTS). */}
                <button onClick={() => setVoiceChoice(null)} style={pill(!voiceChoice)}>
                  ✨ {t('自動', 'Auto')}
                </button>
                <button onClick={() => setVoiceChoice({ type: 'tts' })} style={pill(isSel(v => v.type === 'tts'))}>
                  💻 {t('電腦語音', 'Computer voice')}
                </button>
                {voiceOptions.ownerHasVoice && (
                  <button onClick={() => setVoiceChoice({ type: 'owner' })} style={pill(isSel(v => v.type === 'owner'))}>
                    🎙️ {voiceOptions.ownerName ? t('作者:{n}', 'Author: {n}').replace('{n}', voiceOptions.ownerName) : t('作者錄音', 'Author')}
                  </button>
                )}
                {voiceOptions.contributors.map((c) => {
                  const mine = voiceOptions.mineId && c.ownerId === voiceOptions.mineId;
                  const active = isSel(v => v.type === 'personal' && v.ownerId === c.ownerId);
                  return (
                    <button key={c.ownerId} onClick={() => setVoiceChoice({ type: 'personal', ownerId: c.ownerId, label: c.recordedBy })} style={pill(active)}>
                      🎙️ {c.recordedBy || t('某人', 'Someone')}{mine ? ` ${t('(你)', '(you)')}` : ''}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })()}
        {/* 讀經文出處 — always the LAST row (瑞爸 2026-12-08: it was hidden inside
            the player's 朗讀設定 panel). Whether the computer voice says 「幾章幾節」
            before each verse — see src/lib/readAloudPrefs.js. Recordings never
            announce it, so this row only changes what the computer voice says. */}
        <div style={{ margin: 0, textAlign: 'left' }} data-testid="play-read-reference">
          <div style={{ fontSize: '0.8rem', color: '#64748b', marginBottom: '0.5rem', fontWeight: 600 }}>
            📖 {t('讀經文出處', 'Read the verse reference')}
            <span style={{ fontWeight: 400, marginLeft: '0.4rem' }}>{t('每節開始先唸幾章幾節', 'Say the chapter and verse before each verse')}</span>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '0.45rem' }}>
            {[true, false].map(on => {
              const active = readReference === on;
              return (
                <button
                  key={on ? 'on' : 'off'}
                  type="button"
                  aria-pressed={active}
                  onClick={() => chooseReadReference?.(on)}
                  style={{
                    padding: '0.52rem 0.35rem',
                    borderRadius: '999px',
                    border: active ? '2px solid #2563eb' : '1px solid #cbd5e1',
                    background: active ? '#eff6ff' : '#fff',
                    color: active ? '#1d4ed8' : '#475569',
                    fontWeight: active ? 800 : 600,
                    fontSize: '0.82rem',
                    cursor: 'pointer',
                    whiteSpace: 'nowrap'
                  }}
                >
                  {on ? t('開', 'On') : t('關', 'Off')}
                </button>
              );
            })}
          </div>
        </div>
        </div>
        {playOrderChooser.singleVerse ? (
          <button
            onClick={() => startContinuousPlay(playOrderChooser, 'single')}
            style={{ width: '100%', padding: '0.9rem 0.5rem', borderRadius: '10px', border: 'none', background: 'linear-gradient(135deg, #a78bfa, #8b5cf6)', color: '#fff', fontWeight: 'bold', fontSize: '1rem', cursor: 'pointer' }}
          >
            ▶️ {t('開始聆聽', 'Start listening')}
          </button>
        ) : (
        <div style={{ display: 'flex', gap: '0.8rem' }}>
          <button
            onClick={() => startContinuousPlay(playOrderChooser, 'random')}
            style={{ flex: 1, padding: '0.9rem 0.5rem', borderRadius: '10px', border: 'none', background: 'linear-gradient(135deg, #a78bfa, #8b5cf6)', color: '#fff', fontWeight: 'bold', fontSize: '1rem', cursor: 'pointer' }}
          >
            🔀 {t('隨機', 'Shuffle')}
          </button>
          <button
            onClick={() => startContinuousPlay(playOrderChooser, 'sequential')}
            style={{ flex: 1, padding: '0.9rem 0.5rem', borderRadius: '10px', border: 'none', background: 'linear-gradient(135deg, #60a5fa, #3b82f6)', color: '#fff', fontWeight: 'bold', fontSize: '1rem', cursor: 'pointer' }}
          >
            🔁 {t('按序', 'In Order')}
          </button>
        </div>
        )}
        <button onClick={() => setPlayOrderChooser(null)} style={{ marginTop: '0.9rem', background: 'transparent', border: 'none', color: '#94a3b8', cursor: 'pointer', fontSize: '0.9rem' }}>
          {t('取消', 'Cancel')}
        </button>
      </div>
    </div>
  );
}
